// Customer <-> vendor chat. Every conversation belongs to one marketplace
// booking (see server/routes/messages.js).
import { api } from './client';

function normalizeDoc(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  const { _id, ...rest } = doc;
  return _id ? { id: _id, ...rest } : doc;
}

/** Inbox: one entry per booking, with last message + unread count. */
export async function listThreads() {
  return (await api.get('/messages/threads')) || [];
}

/** One conversation (also marks the other person's messages as read). */
export async function getThread(bookingId) {
  const data = await api.get(`/messages/${bookingId}`);
  return { booking: data.booking, messages: (data.messages || []).map(normalizeDoc) };
}

export async function sendMessage(bookingId, body) {
  return normalizeDoc(await api.post(`/messages/${bookingId}`, { body }));
}

export async function getUnreadMessageCount() {
  const data = await api.get('/messages/unread-count');
  return data?.count || 0;
}

const listeners = new Set();
export function onMessagesChanged(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function announceMessagesChanged() { listeners.forEach((f) => f()); }
