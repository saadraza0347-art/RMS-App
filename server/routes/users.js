import { Router } from '../middleware/asyncRouter.js';
import { sendError } from '../middleware/errors.js';
import User from '../models/User.js';
import Reservation from '../models/Reservation.js';
import { requireAuth, requireLogin, requireAdmin } from '../middleware/requireAuth.js';

const router = Router();

/**
 * Legacy profile creation, kept for older clients. New sign-ups go through
 * /api/auth/signup/* (email code first, then the account). This route only
 * accepts logins whose email Firebase reports as verified, so it can't be
 * used to skip the verification code. Admin promotion stays a manual,
 * out-of-band DB change only (Security REQ-5).
 */
router.post('/me', requireLogin, async (req, res) => {
  try {
    const { name, phone, role } = req.body;
    const existing = await User.findOne({ uid: req.firebaseUser.uid });
    if (existing) return res.status(200).json(existing);
    if (!req.firebaseUser.email_verified) {
      return res.status(403).json({ error: 'Please verify your email with the signup code before creating a profile.' });
    }

    // A person can choose to sign up as a "customer" or a "vendor" — but
    // never "admin", which stays a manual, out-of-band DB change only.
    const safeRole = role === 'vendor' ? 'vendor' : 'customer';

    const user = await User.create({
      uid: req.firebaseUser.uid,
      name,
      email: req.firebaseUser.email,
      phone: phone || '',
      role: safeRole,
      emailVerified: true,
    });
    res.status(201).json(user);
  } catch (err) {
    sendError(res, err);
  }
});

/** REQ-4: fetch the logged-in user's own profile (also carries `role`). */
router.get('/me', requireLogin, async (req, res) => {
  if (!req.userProfile) return res.status(404).json({ error: 'Profile not found.', code: 'profile-missing' });
  res.json(req.userProfile);
});

/** REQ-4: view and edit profile (name, phone only — email is not editable). */
router.patch('/me', requireAuth, async (req, res) => {
  try {
    const { name, phone } = req.body;
    const updated = await User.findOneAndUpdate(
      { uid: req.firebaseUser.uid },
      { $set: { name, phone } },
      { new: true }
    );
    if (!updated) return res.status(404).json({ error: 'Profile not found.' });
    res.json(updated);
  } catch (err) {
    sendError(res, err);
  }
});

/** Admin REQ-8: view all registered users. */
router.get('/', requireAuth, requireAdmin, async (_req, res) => {
  const users = await User.find().sort({ createdAt: -1 });
  res.json(users);
});

/**
 * Admin REQ-8 + Business Rule BR-2: delete a user, but only if they have no
 * pending reservations. `:id` is the document id (what the frontend
 * gets back as `user.id`), not the Firebase uid.
 */
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ error: 'User not found.' });

    const pending = await Reservation.exists({ userId: target.uid, status: 'pending' });
    if (pending) {
      return res.status(409).json({ error: 'This user has pending reservations. Cancel or resolve them before deleting.' });
    }
    await User.deleteOne({ _id: target._id });
    res.status(204).end();
  } catch (err) {
    sendError(res, err);
  }
});

export default router;
