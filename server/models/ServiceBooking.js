import { createRepo } from '../db/repo.js';

/**
 * A customer's booking request to a vendor. Distinct from `Reservation`
 * (which books an event and its house services). The vendor accepts or
 * rejects it, and once completed the customer may leave a review.
 */
export default createRepo('ServiceBooking', {
  collection: 'serviceBookings',
  fields: [
    'customerUid', 'customerName', 'vendorId', 'vendorUid', 'category', 'items', 'totalAmount',
    'eventDate', 'message', 'status', 'cancelledBy', 'cancelReason', 'appeal', 'createdAt', 'updatedAt',
  ],
  required: ['customerUid', 'customerName', 'vendorId', 'vendorUid', 'category', 'eventDate'],
  defaults: { items: [], message: '', status: 'pending', cancelReason: '' },
  casts: { eventDate: 'date', totalAmount: 'number' },
  enums: {
    status: ['pending', 'accepted', 'rejected', 'completed', 'cancelled'],
    cancelledBy: ['customer', 'vendor'],
  },
  refs: { vendorId: 'VendorProfile' },
  timestamps: { updatedAt: true },
});
