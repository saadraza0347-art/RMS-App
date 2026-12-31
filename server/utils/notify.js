import Notification from '../models/Notification.js';
import User from '../models/User.js';

/**
 * Creates an in-app notification. Deliberately never throws: a
 * notification is a side effect of some other action (accepting a
 * booking, approving a vendor...), and a hiccup writing it must never make
 * that main action fail or roll back.
 */
export async function notify(userUid, { type = 'info', title, body = '', link = '' }) {
  if (!userUid || !title) return;
  try {
    await Notification.create({ userUid, type, title, body, link });
  } catch (err) {
    console.error('[notify] could not create notification:', err.message);
  }
}

/** Sends the same notification to every admin account. */
export async function notifyAdmins(payload) {
  try {
    const admins = await User.find({ role: 'admin' }).select('uid');
    await Promise.all(admins.map((a) => notify(a.uid, payload)));
  } catch (err) {
    console.error('[notify] could not notify admins:', err.message);
  }
}

/** "2026-10-19..." -> "19 Oct 2026" for notification text (dates are stored as midnight UTC). */
export function prettyDate(value) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** 25000 -> "Rs. 25,000", matching the frontend's formatCurrency. */
export function prettyAmount(amount) {
  return `Rs. ${Number(amount || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}
