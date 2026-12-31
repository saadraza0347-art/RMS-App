import { Router } from '../middleware/asyncRouter.js';
import { sendError } from '../middleware/errors.js';
import Notification from '../models/Notification.js';
import { requireAuth } from '../middleware/requireAuth.js';

const router = Router();

/** The logged-in user's latest notifications plus how many are unread (drives the bell badge). */
router.get('/', requireAuth, async (req, res) => {
  const uid = req.authUser.uid;
  const [items, unreadCount] = await Promise.all([
    Notification.find({ userUid: uid }).sort({ createdAt: -1 }).limit(30),
    Notification.countDocuments({ userUid: uid, read: false }),
  ]);
  res.json({ items, unreadCount });
});

/** Mark every notification as read ("Mark all as read"). */
router.patch('/read-all', requireAuth, async (req, res) => {
  await Notification.updateMany({ userUid: req.authUser.uid, read: false }, { $set: { read: true } });
  res.json({ ok: true });
});

/** Mark one notification as read (when it's clicked). */
router.patch('/:id/read', requireAuth, async (req, res) => {
  try {
    const n = await Notification.findOneAndUpdate(
      { _id: req.params.id, userUid: req.authUser.uid },
      { $set: { read: true } },
      { new: true }
    );
    if (!n) return res.status(404).json({ error: 'Notification not found.' });
    res.json(n);
  } catch (err) {
    sendError(res, err);
  }
});

export default router;
