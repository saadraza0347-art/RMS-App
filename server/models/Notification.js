import { createRepo } from '../db/repo.js';

/**
 * In-app notification for one user (the bell icon). `link` is a frontend path
 * the bell opens when the notification is clicked.
 */
export default createRepo('Notification', {
  collection: 'notifications',
  fields: ['userUid', 'type', 'title', 'body', 'link', 'read', 'createdAt'],
  required: ['userUid', 'title'],
  defaults: { type: 'info', body: '', link: '', read: false },
  timestamps: { updatedAt: false },
});
