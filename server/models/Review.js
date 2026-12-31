import { createRepo } from '../db/repo.js';

export default createRepo('Review', {
  collection: 'reviews',
  fields: ['bookingId', 'vendorId', 'customerUid', 'customerName', 'rating', 'comment', 'createdAt'],
  required: ['bookingId', 'vendorId', 'customerUid', 'customerName', 'rating'],
  defaults: { comment: '' },
  casts: { rating: 'number' },
  refs: { vendorId: 'VendorProfile' },
  timestamps: { updatedAt: false },
});
