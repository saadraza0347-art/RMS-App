import { api } from './client';

function normalizeDoc(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  const { _id, ...rest } = doc;
  return _id ? { id: _id, ...rest } : doc;
}

/** Public "Contact us" form — works without an account. */
export async function sendContactMessage({ name, email, subject, message }) {
  return api.post('/contact', { name, email, subject, message });
}

/** Admin inbox. */
export async function listContactMessages() {
  return ((await api.get('/contact')) || []).map(normalizeDoc);
}

export async function setContactMessageStatus(id, status) {
  return normalizeDoc(await api.patch(`/contact/${id}`, { status }));
}
