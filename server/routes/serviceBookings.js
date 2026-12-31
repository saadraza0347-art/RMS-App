import { Router } from '../middleware/asyncRouter.js';
import { sendError } from '../middleware/errors.js';
import ServiceBooking from '../models/ServiceBooking.js';
import VendorProfile from '../models/VendorProfile.js';
import { requireAuth, requireVendor, requireAdmin } from '../middleware/requireAuth.js';
import { notify, notifyAdmins, prettyDate } from '../utils/notify.js';
import { priceVendorBooking, vendorOfferings, formatRs } from '../utils/pricing.js';

const router = Router();

/** "2026-11-05T00:00:00.000Z" or a Date -> "2026-11-05" (the format VendorProfile.blockedDates uses). */
function dayKey(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

/** Customer: send a booking request (one or more services, with a server-priced bill) to an approved vendor. */
router.post('/', requireAuth, async (req, res) => {
  try {
    const { vendorId, eventDate, message, category, items } = req.body;
    if (!vendorId || !eventDate) {
      return res.status(400).json({ error: 'A vendor and event date are required.' });
    }
    const vendor = await VendorProfile.findById(vendorId);
    if (!vendor || vendor.status !== 'approved') {
      return res.status(404).json({ error: 'Vendor not found or not currently accepting bookings.' });
    }
    if (vendor.uid === req.firebaseUser.uid) {
      return res.status(400).json({ error: "You can't book your own listing." });
    }

    // Added: no bookings in the past, and none on a day the vendor has
    // blocked on their availability calendar.
    const requestedDay = dayKey(eventDate);
    if (!requestedDay) return res.status(400).json({ error: 'Please choose a valid event date.' });
    const today = new Date().toISOString().slice(0, 10);
    if (requestedDay < today) {
      return res.status(400).json({ error: 'The event date must be today or later.' });
    }
    if ((vendor.blockedDates || []).includes(requestedDay)) {
      return res.status(409).json({ error: `${vendor.businessName} is not available on that date. Please pick another day.` });
    }

    // A vendor can offer several services; the customer picks one or more, with a
    // quantity where the price is per guest/hour/vehicle/package. Older clients
    // send a single `category` instead of `items`.
    const requested = Array.isArray(items) && items.length
      ? items.slice(0, 20)
      : [{ category: category || vendorOfferings(vendor)[0]?.category, quantity: 1 }];
    const bill = priceVendorBooking(vendor, requested);

    const booking = await ServiceBooking.create({
      customerUid: req.firebaseUser.uid,
      customerName: req.userProfile?.name || req.firebaseUser.email,
      vendorId: vendor._id,
      vendorUid: vendor.uid,
      category: bill.items[0].category,
      items: bill.items,
      totalAmount: bill.totalAmount,
      eventDate,
      message: String(message || '').slice(0, 2000),
    });

    await notify(vendor.uid, {
      type: 'booking',
      title: 'New booking request',
      body: `${booking.customerName} requested ${bill.items.map((i) => i.label).join(', ')} for ${prettyDate(requestedDay)} — total ${formatRs(bill.totalAmount)}.`,
      link: '/vendor?tab=bookings',
    });

    res.status(201).json(booking);
  } catch (err) {
    sendError(res, err);
  }
});

/** Customer: my own outgoing booking requests (with the vendor's name, for display). */
router.get('/mine', requireAuth, async (req, res) => {
  const bookings = await ServiceBooking.find({ customerUid: req.firebaseUser.uid })
    .sort({ createdAt: -1 })
    .populate('vendorId', 'businessName category images');
  res.json(bookings);
});

/** Vendor: booking requests customers have sent to me. */
router.get('/incoming', requireAuth, requireVendor, async (req, res) => {
  const bookings = await ServiceBooking.find({ vendorUid: req.firebaseUser.uid }).sort({ createdAt: -1 });
  res.json(bookings);
});

/** Admin: every marketplace booking on the platform (oversight view). */
router.get('/', requireAuth, requireAdmin, async (_req, res) => {
  const bookings = await ServiceBooking.find()
    .sort({ createdAt: -1 })
    .populate('vendorId', 'businessName category');
  res.json(bookings);
});

/*
 * Note for later: if a "GET /:id" route is ever added to this file, it must
 * be declared AFTER the fixed paths above ("/mine", "/incoming"). Express
 * matches routes in order, so "/:id" first would treat "/incoming" as a
 * booking id and break the vendor's booking list.
 */

const STATUS_NOTICES = {
  accepted: { title: 'Booking accepted', verb: 'accepted your booking request' },
  rejected: { title: 'Booking declined', verb: 'declined your booking request' },
  completed: { title: 'Booking completed', verb: 'marked your booking as completed — you can now leave a review' },
};

async function setStatus(req, res, allowedFrom, nextStatus, ownerField) {
  try {
    const booking = await ServiceBooking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking[ownerField] !== req.firebaseUser.uid) {
      return res.status(403).json({ error: 'You can only manage your own bookings.' });
    }
    if (!allowedFrom.includes(booking.status)) {
      return res.status(409).json({ error: `Cannot move a "${booking.status}" booking to "${nextStatus}".` });
    }
    const updated = await ServiceBooking.findByIdAndUpdate(booking._id, { $set: { status: nextStatus } });

    const notice = STATUS_NOTICES[nextStatus];
    if (notice) {
      const vendor = await VendorProfile.findById(booking.vendorId).select('businessName');
      await notify(booking.customerUid, {
        type: 'booking',
        title: notice.title,
        body: `${vendor?.businessName || 'The vendor'} ${notice.verb}.`,
        link: '/my-service-bookings',
      });
    }

    res.json(updated);
  } catch (err) {
    sendError(res, err);
  }
}

/** Vendor: accept a pending request. */
router.patch('/:id/accept', requireAuth, requireVendor, (req, res) =>
  setStatus(req, res, ['pending'], 'accepted', 'vendorUid')
);

/** Vendor: reject a pending request. */
router.patch('/:id/reject', requireAuth, requireVendor, (req, res) =>
  setStatus(req, res, ['pending'], 'rejected', 'vendorUid')
);

/** Vendor: mark an accepted job as completed (unlocks the customer's review). */
router.patch('/:id/complete', requireAuth, requireVendor, (req, res) =>
  setStatus(req, res, ['accepted'], 'completed', 'vendorUid')
);

/**
 * Customer: cancel a request that is still PENDING. Once the vendor has
 * accepted it, only the vendor can cancel — the customer can send an appeal
 * instead (see POST /:id/appeal below).
 */
router.patch('/:id/cancel', requireAuth, async (req, res) => {
  try {
    const booking = await ServiceBooking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.customerUid !== req.firebaseUser.uid) {
      return res.status(403).json({ error: 'You can only cancel your own bookings.' });
    }
    if (booking.status === 'accepted') {
      return res.status(409).json({
        error: 'The vendor has already approved this booking, so only the vendor can cancel it now. You can send them an appeal instead.',
      });
    }
    if (booking.status !== 'pending') {
      return res.status(409).json({ error: `A "${booking.status}" booking can't be cancelled.` });
    }
    const updated = await ServiceBooking.findByIdAndUpdate(booking._id, {
      $set: { status: 'cancelled', cancelledBy: 'customer' },
    });

    await notify(booking.vendorUid, {
      type: 'booking',
      title: 'Booking request withdrawn',
      body: `${booking.customerName} withdrew their request for ${prettyDate(booking.eventDate)}.`,
      link: '/vendor?tab=bookings',
    });

    res.json(updated);
  } catch (err) {
    sendError(res, err);
  }
});

/** Vendor: cancel a booking they had accepted. Also settles any open appeal as "granted". */
router.patch('/:id/vendor-cancel', requireAuth, requireVendor, async (req, res) => {
  try {
    const booking = await ServiceBooking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.vendorUid !== req.firebaseUser.uid) {
      return res.status(403).json({ error: 'You can only manage your own bookings.' });
    }
    if (booking.status !== 'accepted') {
      return res.status(409).json({ error: `Only an accepted booking can be cancelled (this one is "${booking.status}").` });
    }
    const reason = String(req.body?.reason || '').trim().slice(0, 500);

    const patch = { status: 'cancelled', cancelledBy: 'vendor', cancelReason: reason };
    if (booking.appeal?.status === 'open') {
      patch.appeal = { ...booking.appeal, status: 'granted', resolvedAt: new Date() };
    }
    const updated = await ServiceBooking.findByIdAndUpdate(booking._id, { $set: patch });

    const vendor = await VendorProfile.findById(booking.vendorId).select('businessName');
    await notify(booking.customerUid, {
      type: 'booking',
      title: 'Booking cancelled by the vendor',
      body: `${vendor?.businessName || 'The vendor'} cancelled your booking for ${prettyDate(booking.eventDate)}.${reason ? ` Reason: ${reason}` : ''}`,
      link: '/my-service-bookings',
    });

    res.json(updated);
  } catch (err) {
    sendError(res, err);
  }
});

/** Customer: appeal an ACCEPTED booking (the only way to ask out of it). One appeal per booking. */
router.post('/:id/appeal', requireAuth, async (req, res) => {
  try {
    const booking = await ServiceBooking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.customerUid !== req.firebaseUser.uid) {
      return res.status(403).json({ error: 'You can only appeal your own bookings.' });
    }
    if (booking.status === 'pending') {
      return res.status(409).json({ error: "This request hasn't been approved yet, so you can simply cancel it." });
    }
    if (booking.status !== 'accepted') {
      return res.status(409).json({ error: `A "${booking.status}" booking can't be appealed.` });
    }
    if (booking.appeal) {
      return res.status(409).json({
        error:
          booking.appeal.status === 'open'
            ? 'You have already sent an appeal. The vendor has been notified and will reply soon.'
            : 'The vendor has already answered your appeal. You can still message them about this booking.',
      });
    }
    const reason = String(req.body?.reason || '').trim();
    if (reason.length < 10) {
      return res.status(400).json({ error: 'Please explain why you need to cancel (at least 10 characters).' });
    }
    if (reason.length > 1000) return res.status(400).json({ error: 'Please keep your appeal under 1000 characters.' });

    const updated = await ServiceBooking.findByIdAndUpdate(booking._id, {
      $set: { appeal: { reason, status: 'open', response: '', createdAt: new Date(), resolvedAt: null } },
    });

    await notify(booking.vendorUid, {
      type: 'booking',
      title: 'Cancellation appeal received',
      body: `${booking.customerName} asked to cancel their booking for ${prettyDate(booking.eventDate)}.`,
      link: '/vendor?tab=bookings',
    });
    await notifyAdmins({
      type: 'booking',
      title: 'Customer appeal on an approved booking',
      body: `${booking.customerName} appealed a booking for ${prettyDate(booking.eventDate)}.`,
      link: '/admin/marketplace',
    });

    res.status(201).json(updated);
  } catch (err) {
    sendError(res, err);
  }
});

/** Vendor: turn down an appeal. The booking stays accepted. */
router.patch('/:id/appeal/decline', requireAuth, requireVendor, async (req, res) => {
  try {
    const booking = await ServiceBooking.findById(req.params.id);
    if (!booking) return res.status(404).json({ error: 'Booking not found.' });
    if (booking.vendorUid !== req.firebaseUser.uid) {
      return res.status(403).json({ error: 'You can only manage your own bookings.' });
    }
    if (booking.appeal?.status !== 'open') {
      return res.status(409).json({ error: 'There is no open appeal on this booking.' });
    }
    const appeal = {
      ...booking.appeal,
      status: 'declined',
      response: String(req.body?.response || '').trim().slice(0, 500),
      resolvedAt: new Date(),
    };
    const updated = await ServiceBooking.findByIdAndUpdate(booking._id, { $set: { appeal } });

    const vendor = await VendorProfile.findById(booking.vendorId).select('businessName');
    await notify(booking.customerUid, {
      type: 'booking',
      title: 'Your appeal was declined',
      body: `${vendor?.businessName || 'The vendor'} kept your booking for ${prettyDate(booking.eventDate)}.${appeal.response ? ` They said: ${appeal.response}` : ''}`,
      link: '/my-service-bookings',
    });

    res.json(updated);
  } catch (err) {
    sendError(res, err);
  }
});

export default router;
