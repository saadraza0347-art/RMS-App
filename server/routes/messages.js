import { Router } from '../middleware/asyncRouter.js';
import { sendError } from '../middleware/errors.js';
import Message from '../models/Message.js';
import ServiceBooking from '../models/ServiceBooking.js';
import VendorProfile from '../models/VendorProfile.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { notify } from '../utils/notify.js';

const router = Router();

/**
 * Customer ↔ vendor chat. Every conversation belongs to one marketplace
 * ServiceBooking, so only that booking's customer and vendor (or an admin,
 * read-only) can see it. This is how a customer "approaches" a vendor
 * beyond the one-off message attached to the original request.
 */

async function loadBookingFor(req, res) {
  const booking = await ServiceBooking.findById(req.params.bookingId);
  if (!booking) {
    res.status(404).json({ error: 'Conversation not found.' });
    return null;
  }
  const uid = req.authUser.uid;
  const isParticipant = booking.customerUid === uid || booking.vendorUid === uid;
  if (!isParticipant && req.userProfile?.role !== 'admin') {
    res.status(403).json({ error: 'You are not part of this conversation.' });
    return null;
  }
  return booking;
}

/** Total unread messages for the logged-in user (navbar badge). */
router.get('/unread-count', requireAuth, async (req, res) => {
  const count = await Message.countDocuments({ recipientUid: req.authUser.uid, read: false });
  res.json({ count });
});

/**
 * Inbox: one entry per booking the user is part of (as customer or as
 * vendor), with the other person's name, the last message and an unread
 * count — newest activity first.
 */
router.get('/threads', requireAuth, async (req, res) => {
  try {
    const uid = req.authUser.uid;
    const bookings = await ServiceBooking.find({ $or: [{ customerUid: uid }, { vendorUid: uid }] })
      .sort({ updatedAt: -1 })
      .limit(100)
      .populate('vendorId', 'businessName images');

    const ids = bookings.map((b) => b._id);
    const messages = await Message.find({ bookingId: { $in: ids } }).sort({ createdAt: -1 });

    const lastByBooking = new Map();
    const unreadByBooking = new Map();
    for (const m of messages) {
      const key = String(m.bookingId);
      if (!lastByBooking.has(key)) lastByBooking.set(key, m);
      if (m.recipientUid === uid && !m.read) unreadByBooking.set(key, (unreadByBooking.get(key) || 0) + 1);
    }

    const threads = bookings.map((b) => {
      const key = String(b._id);
      const iAmVendor = b.vendorUid === uid;
      const last = lastByBooking.get(key);
      return {
        bookingId: b._id,
        otherName: iAmVendor ? b.customerName : b.vendorId?.businessName || 'Vendor',
        myRole: iAmVendor ? 'vendor' : 'customer',
        category: b.category,
        services: (b.items || []).map((i) => i.label),
        amount: b.totalAmount,
        eventDate: b.eventDate,
        status: b.status,
        lastMessage: last ? { body: last.body, createdAt: last.createdAt, mine: last.senderUid === uid } : null,
        lastActivity: last ? last.createdAt : b.createdAt,
        unread: unreadByBooking.get(key) || 0,
      };
    });
    threads.sort((a, b) => new Date(b.lastActivity) - new Date(a.lastActivity));
    res.json(threads);
  } catch (err) {
    sendError(res, err);
  }
});

/** One conversation. Opening it marks the other person's messages as read. */
router.get('/:bookingId', requireAuth, async (req, res) => {
  try {
    const booking = await loadBookingFor(req, res);
    if (!booking) return;

    await Message.updateMany(
      { bookingId: booking._id, recipientUid: req.authUser.uid, read: false },
      { $set: { read: true } }
    );
    const messages = await Message.find({ bookingId: booking._id }).sort({ createdAt: 1 }).limit(500);
    const vendor = await VendorProfile.findById(booking.vendorId).select('businessName');

    res.json({
      booking: {
        id: booking._id,
        customerName: booking.customerName,
        vendorName: vendor?.businessName || 'Vendor',
        category: booking.category,
        services: (booking.items || []).map((i) => i.label),
        items: booking.items || [],
        amount: booking.totalAmount,
        eventDate: booking.eventDate,
        status: booking.status,
        message: booking.message,
        myRole: booking.vendorUid === req.authUser.uid ? 'vendor' : booking.customerUid === req.authUser.uid ? 'customer' : 'admin',
      },
      messages,
    });
  } catch (err) {
    sendError(res, err);
  }
});

/** Send a message in a conversation (customer or vendor of that booking only). */
router.post('/:bookingId', requireAuth, async (req, res) => {
  try {
    const booking = await loadBookingFor(req, res);
    if (!booking) return;

    const uid = req.authUser.uid;
    const iAmCustomer = booking.customerUid === uid;
    const iAmVendor = booking.vendorUid === uid;
    if (!iAmCustomer && !iAmVendor) {
      return res.status(403).json({ error: 'Only the customer and the vendor can send messages here.' });
    }

    const body = String(req.body?.body || '').trim();
    if (!body) return res.status(400).json({ error: 'Type a message first.' });
    if (body.length > 2000) return res.status(400).json({ error: 'Messages can be at most 2000 characters.' });

    let senderName = req.userProfile?.name || 'User';
    if (iAmVendor) {
      const vendor = await VendorProfile.findById(booking.vendorId).select('businessName');
      senderName = vendor?.businessName || senderName;
    }

    const recipientUid = iAmCustomer ? booking.vendorUid : booking.customerUid;
    const message = await Message.create({
      bookingId: booking._id,
      senderUid: uid,
      senderName,
      senderRole: iAmCustomer ? 'customer' : 'vendor',
      recipientUid,
      body,
    });

    // Touch the booking so the inbox sorts this conversation to the top.
    await ServiceBooking.updateOne({ _id: booking._id }, { $set: { updatedAt: new Date() } });

    await notify(recipientUid, {
      type: 'message',
      title: `New message from ${senderName}`,
      body: body.length > 90 ? `${body.slice(0, 90)}…` : body,
      link: `/messages/${booking._id}`,
    });

    res.status(201).json(message);
  } catch (err) {
    sendError(res, err);
  }
});

export default router;
