import { createRepo } from '../db/repo.js';

/** A message from the public "Contact us" form. */
export default createRepo('ContactMessage', {
  collection: 'contactMessages',
  fields: ['name', 'email', 'subject', 'message', 'status', 'createdAt', 'updatedAt'],
  required: ['name', 'email', 'message'],
  defaults: { subject: '', status: 'new' },
  enums: { status: ['new', 'resolved'] },
  timestamps: { updatedAt: true },
});
