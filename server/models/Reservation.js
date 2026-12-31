import { createRepo } from '../db/repo.js';

/**
 * An event reservation. `services` are snapshots taken at booking time, so
 * later edits or deletes of a service don't change old reservations.
 */
export default createRepo('Reservation', {
  collection: 'reservations',
  fields: ['userId', 'eventId', 'eventName', 'eventDate', 'services', 'eventPrice', 'servicesTotal', 'totalPrice', 'status', 'createdAt', 'updatedAt'],
  required: ['userId', 'eventId', 'eventName', 'eventDate', 'totalPrice'],
  defaults: { services: [], status: 'pending' },
  casts: { eventDate: 'date', eventPrice: 'number', servicesTotal: 'number', totalPrice: 'number' },
  enums: { status: ['pending', 'confirmed', 'cancelled'] },
  refs: { eventId: 'Event' },
  timestamps: { updatedAt: true },
});
