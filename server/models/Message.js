import { createRepo } from '../db/repo.js';

/**
 * One chat message in the conversation attached to a ServiceBooking. A thread
 * is "all messages with this bookingId"; unread means `read: false` for the
 * recipient.
 */
export default createRepo('Message', {
  collection: 'messages',
  fields: ['bookingId', 'senderUid', 'senderName', 'senderRole', 'recipientUid', 'body', 'read', 'createdAt'],
  required: ['bookingId', 'senderUid', 'senderName', 'senderRole', 'recipientUid', 'body'],
  defaults: { read: false },
  enums: { senderRole: ['customer', 'vendor', 'admin'] },
  timestamps: { updatedAt: false },
});
