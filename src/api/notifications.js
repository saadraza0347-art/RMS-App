import { api } from './client';

function normalizeDoc(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  const { _id, ...rest } = doc;
  return _id ? { id: _id, ...rest } : doc;
}

/** Latest notifications for the logged-in user, plus the unread count for the bell badge. */
export async function listNotifications() {
  const data = await api.get('/notifications');
  return { items: (data?.items || []).map(normalizeDoc), unreadCount: data?.unreadCount || 0 };
}

export async function markNotificationRead(id) {
  return normalizeDoc(await api.patch(`/notifications/${id}/read`));
}

export async function markAllNotificationsRead() {
  await api.patch('/notifications/read-all');
}
