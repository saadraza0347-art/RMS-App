import { Router } from '../middleware/asyncRouter.js';
import { sendError } from '../middleware/errors.js';
import Event from '../models/Event.js';
import Reservation from '../models/Reservation.js';
import { requireAuth, requireAdmin } from '../middleware/requireAuth.js';

const router = Router();

/** Event Reservation REQ-1: list events (name, date, location, thumbnail). */
router.get('/', requireAuth, async (_req, res) => {
  const events = await Event.find().sort({ date: 1 });
  res.json(events);
});

/** Event Reservation REQ-2: full event detail. */
router.get('/:id', requireAuth, async (req, res) => {
  const event = await Event.findById(req.params.id);
  if (!event) return res.status(404).json({ error: 'Event not found.' });
  res.json(event);
});

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  try {
    const event = await Event.create({ ...req.body, reservedCount: 0 });
    res.status(201).json(event);
  } catch (err) {
    sendError(res, err);
  }
});

router.patch('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    // reservedCount is managed by the reservation logic only — never by hand.
    const { reservedCount, ...changes } = req.body || {};
    if (changes.capacity !== undefined) {
      const current = await Event.findById(req.params.id).select('reservedCount');
      if (current && Number(changes.capacity) < current.reservedCount) {
        return res.status(409).json({
          error: `Capacity can't be lower than the ${current.reservedCount} seat(s) already reserved.`,
        });
      }
    }
    req.body = changes;
    const updated = await Event.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true });
    if (!updated) return res.status(404).json({ error: 'Event not found.' });
    res.json(updated);
  } catch (err) {
    sendError(res, err);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    // Same idea as BR-2 for users: don't delete something people are still booked into.
    const active = await Reservation.exists({ eventId: req.params.id, status: { $ne: 'cancelled' } });
    if (active) {
      return res.status(409).json({
        error: 'This event still has active reservations. Cancel them first (Admin → All Reservations), then delete it.',
      });
    }
    await Event.findByIdAndDelete(req.params.id);
    res.status(204).end();
  } catch (err) {
    sendError(res, err);
  }
});

export default router;
