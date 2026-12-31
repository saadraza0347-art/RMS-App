import { Router } from '../middleware/asyncRouter.js';
import { sendError } from '../middleware/errors.js';
import ContactMessage from '../models/ContactMessage.js';
import { requireAuth, requireAdmin } from '../middleware/requireAuth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import { notifyAdmins } from '../utils/notify.js';

const router = Router();

const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  message: "You've sent several messages already. Please wait a while before sending another.",
});

/** Public "Contact us" form — no account needed. */
router.post('/', contactLimiter, async (req, res) => {
  try {
    const { name, email, subject, message } = req.body || {};
    if (!name?.trim() || !email?.trim() || !message?.trim()) {
      return res.status(400).json({ error: 'Please fill in your name, email and message.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const saved = await ContactMessage.create({
      name: name.trim(),
      email: email.trim(),
      subject: (subject || '').trim(),
      message: message.trim(),
    });
    await notifyAdmins({
      type: 'info',
      title: 'New contact message',
      body: `${saved.name}: ${saved.subject || saved.message.slice(0, 60)}`,
      link: '/admin/inbox',
    });
    res.status(201).json({ ok: true, message: "Thanks — we've received your message and will reply by email." });
  } catch (err) {
    sendError(res, err);
  }
});

/** Admin: every contact message, newest first. */
router.get('/', requireAuth, requireAdmin, async (_req, res) => {
  const messages = await ContactMessage.find().sort({ createdAt: -1 }).limit(500);
  res.json(messages);
});

/** Admin: mark a message resolved (or reopen it). */
router.patch('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const status = req.body?.status === 'new' ? 'new' : 'resolved';
    const updated = await ContactMessage.findByIdAndUpdate(req.params.id, { $set: { status } }, { new: true });
    if (!updated) return res.status(404).json({ error: 'Message not found.' });
    res.json(updated);
  } catch (err) {
    sendError(res, err);
  }
});

export default router;
