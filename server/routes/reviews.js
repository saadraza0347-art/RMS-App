import { Router } from '../middleware/asyncRouter.js';
import { sendError } from '../middleware/errors.js';
import Review from '../models/Review.js';
import ServiceBooking from '../models/ServiceBooking.js';
import VendorProfile from '../models/VendorProfile.js';
import { requireAuth } from '../middleware/requireAuth.js';
import { notify } from '../utils/notify.js';

const router = Router();

/** Customer: leave a review, only for a booking of theirs that's completed. */
router.post('/', requireAuth, async (req, res) => {
  try {
    const { bookingId, rating, comment } = req.body;
    if (!bookingId || !rating) return res.status(400).json({ error: 'A booking and rating are required.' });

    const booking = await ServiceBooking.findById(bookingId);
    if (!booking || booking.customerUid !== req.firebaseUser.uid) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    if (booking.status !== 'completed') {
      return res.status(409).json({ error: 'You can only review a completed booking.' });
    }
    const existing = await Review.findOne({ bookingId });
    if (existing) return res.status(409).json({ error: 'This booking has already been reviewed.' });

    const review = await Review.create({
      bookingId,
      vendorId: booking.vendorId,
      customerUid: req.firebaseUser.uid,
      customerName: req.userProfile?.name || 'A customer',
      rating: Math.max(1, Math.min(5, Number(rating))),
      comment: comment || '',
    });

    // Keep the vendor's aggregate rating up to date.
    const all = await Review.find({ vendorId: booking.vendorId });
    if (all.length) {
      const avg = all.reduce((sum, r) => sum + r.rating, 0) / all.length;
      await VendorProfile.findByIdAndUpdate(booking.vendorId, {
        $set: { ratingAvg: Math.round(avg * 10) / 10, ratingCount: all.length },
      });
    }

    await notify(booking.vendorUid, {
      type: 'review',
      title: `New ${review.rating}-star review`,
      body: `${review.customerName} reviewed your service.`,
      link: '/vendor?tab=reviews',
    });

    res.status(201).json(review);
  } catch (err) {
    sendError(res, err);
  }
});

/** Public: reviews for a given vendor, newest first. */
router.get('/vendor/:vendorId', async (req, res) => {
  const reviews = await Review.find({ vendorId: req.params.vendorId }).sort({ createdAt: -1 });
  res.json(reviews);
});

export default router;
