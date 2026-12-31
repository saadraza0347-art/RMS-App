import { Router } from '../middleware/asyncRouter.js';
import { sendError } from '../middleware/errors.js';
import Event from '../models/Event.js';
import Reservation from '../models/Reservation.js';
import { requireAuth, requireAdmin } from '../middleware/requireAuth.js';
import { notify } from '../utils/notify.js';
import { priceReservation } from '../utils/pricing.js';
import { db, runTransaction, withId, toPlain, isValidId, FieldValue, stripUndefined } from '../db/repo.js';

const router = Router();

function hoursUntil(eventDate) {
  return (new Date(eventDate).getTime() - Date.now()) / (1000 * 60 * 60);
}

/**
 * Event Reservation REQ-3 / REQ-4 and Business Rule BR-4: checks capacity and
 * creates the reservation in ONE Firestore transaction. Two users can't both
 * take the last seat, because the transaction re-reads the event and retries
 * on conflict.
 */
router.post('/', requireAuth, async (req, res) => {
  const { eventId, services } = req.body;
  try {
    if (!isValidId(eventId)) return res.status(404).json({ error: 'Event not found.' });
    const event = await Event.findById(eventId).select('price');
    if (!event) return res.status(404).json({ error: 'Event not found.' });

    // The bill (event base price + every chosen service x quantity) is worked
    // out here from the stored prices; the total the app sends is ignored.
    const bill = await priceReservation(event, services);

    const eventRef = db().collection('events').doc(eventId);
    const reservationRef = Reservation.newRef();

    const outcome = await runTransaction(async (t) => {
      const snap = await t.get(eventRef);
      if (!snap.exists) return { error: 404 };
      const current = withId(snap);
      if ((current.reservedCount || 0) >= (current.capacity || 0)) return { error: 409 };

      const data = Reservation.prepareCreate({
        userId: req.firebaseUser.uid,
        eventId,
        eventName: current.name,
        eventDate: current.date,
        services: bill.services,
        eventPrice: bill.eventPrice,
        servicesTotal: bill.servicesTotal,
        totalPrice: bill.totalPrice,
        status: 'pending',
      });
      t.update(eventRef, { reservedCount: FieldValue.increment(1) });
      t.set(reservationRef, stripUndefined(data));
      return { ok: true, data };
    });

    if (outcome.error === 404) return res.status(404).json({ error: 'Event not found.' });
    if (outcome.error === 409) return res.status(409).json({ error: 'This event is fully booked.' });

    res.status(201).json({ ...toPlain(outcome.data), _id: reservationRef.id, id: reservationRef.id });
  } catch (err) {
    sendError(res, err);
  }
});

/** My Bookings: reservations belonging to the logged-in user. */
router.get('/me', requireAuth, async (req, res) => {
  const reservations = await Reservation.find({ userId: req.firebaseUser.uid }).sort({ createdAt: -1 });
  res.json(reservations);
});

/** Admin REQ-3: all reservations. */
router.get('/', requireAuth, requireAdmin, async (_req, res) => {
  const reservations = await Reservation.find().sort({ createdAt: -1 });
  res.json(reservations);
});

/** Admin REQ-9: weekly schedule of confirmed reservations, grouped by event. */
router.get('/schedule/confirmed', requireAuth, requireAdmin, async (_req, res) => {
  const reservations = await Reservation.find({ status: 'confirmed' }).sort({ eventDate: 1 });
  const grouped = {};
  for (const r of reservations) {
    const key = String(r.eventId);
    if (!grouped[key]) grouped[key] = { eventName: r.eventName, eventDate: r.eventDate, reservations: [] };
    grouped[key].reservations.push(r);
  }
  res.json(Object.entries(grouped).map(([eventId, data]) => ({ eventId, ...data })));
});

/**
 * Event Reservation REQ-5 and Business Rule BR-1: cancel a pending/confirmed
 * reservation, but not within 24 hours of the event start time.
 */
router.patch('/:id/cancel', requireAuth, async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) return res.status(404).json({ error: 'Reservation not found.' });
    if (reservation.userId !== req.firebaseUser.uid && req.userProfile?.role !== 'admin') {
      return res.status(403).json({ error: 'Not your reservation.' });
    }

    const minHours = Number(req.body?.minHoursBeforeEvent ?? 24);
    if (hoursUntil(reservation.eventDate) < minHours) {
      return res.status(409).json({ error: `Reservations cannot be cancelled within ${minHours} hours of the event.` });
    }

    const updated = await Reservation.findByIdAndUpdate(reservation._id, { $set: { status: 'cancelled' } });
    await Event.findByIdAndUpdate(reservation.eventId, { $inc: { reservedCount: -1 } });
    // Guard against ever going negative (e.g. if it was already 0).
    await Event.updateOne({ _id: reservation.eventId, reservedCount: { $lt: 0 } }, { $set: { reservedCount: 0 } });

    res.json(updated);
  } catch (err) {
    sendError(res, err);
  }
});

/**
 * Event Reservation REQ-6: modify a reservation's selected services, only
 * allowed if the event is not within 24 hours (configurable).
 */
router.patch('/:id', requireAuth, async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) return res.status(404).json({ error: 'Reservation not found.' });
    if (reservation.userId !== req.firebaseUser.uid && req.userProfile?.role !== 'admin') {
      return res.status(403).json({ error: 'Not your reservation.' });
    }

    const minHours = Number(req.body?.minHoursBeforeEvent ?? 24);
    if (hoursUntil(reservation.eventDate) < minHours) {
      return res.status(409).json({ error: `Reservations cannot be modified within ${minHours} hours of the event.` });
    }

    const changes = {};
    if (req.body.services !== undefined) {
      const event = await Event.findById(reservation.eventId).select('price');
      if (!event) return res.status(404).json({ error: 'The event for this reservation no longer exists.' });
      const bill = await priceReservation(event, req.body.services);
      changes.services = bill.services;
      changes.eventPrice = bill.eventPrice;
      changes.servicesTotal = bill.servicesTotal;
      changes.totalPrice = bill.totalPrice;
    }
    const updated = await Reservation.findByIdAndUpdate(reservation._id, { $set: changes });
    res.json(updated);
  } catch (err) {
    sendError(res, err);
  }
});

/** Admin REQ-4: confirm or cancel any reservation. */
router.patch('/:id/status', requireAuth, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['pending', 'confirmed', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }
    const reservation = await Reservation.findById(req.params.id);
    if (!reservation) return res.status(404).json({ error: 'Reservation not found.' });
    const previous = reservation.status;
    const updated = await Reservation.findByIdAndUpdate(reservation._id, { $set: { status } });

    // Keep the event's seat count honest when an admin cancels (frees a
    // seat) or un-cancels (takes one back).
    if (previous !== 'cancelled' && status === 'cancelled') {
      await Event.findByIdAndUpdate(reservation.eventId, { $inc: { reservedCount: -1 } });
      await Event.updateOne({ _id: reservation.eventId, reservedCount: { $lt: 0 } }, { $set: { reservedCount: 0 } });
    } else if (previous === 'cancelled' && status !== 'cancelled') {
      await Event.findByIdAndUpdate(reservation.eventId, { $inc: { reservedCount: 1 } });
    }

    if (previous !== status) {
      await notify(reservation.userId, {
        type: 'reservation',
        title: status === 'confirmed' ? 'Reservation confirmed' : status === 'cancelled' ? 'Reservation cancelled' : 'Reservation updated',
        body: `Your reservation for ${reservation.eventName} is now ${status}.`,
        link: '/my-bookings',
      });
    }

    res.json(updated);
  } catch (err) {
    sendError(res, err);
  }
});

export default router;
