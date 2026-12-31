import { createRepo } from '../db/repo.js';

/**
 * A vendor's business listing. Starts "pending" and must be approved by an
 * admin before it's visible to customers. `location` is a GeoJSON-style
 * point: { type: 'Point', coordinates: [lng, lat] }, or null if not given.
 */
const CATEGORY_KEYS = ['food', 'decoration', 'band', 'vehicle', 'bridalRoom', 'photography', 'makeup', 'cake', 'planning'];
const RATE_UNITS = ['per guest', 'per hour', 'flat', 'per vehicle', 'per package'];

export default createRepo('VendorProfile', {
  collection: 'vendorProfiles',
  fields: [
    'uid', 'businessName', 'category', 'offerings', 'description', 'rate', 'rateUnit', 'turnaroundTime',
    'images', 'location', 'address', 'status', 'feedback', 'blockedDates', 'ratingAvg', 'ratingCount',
    'createdAt', 'updatedAt',
  ],
  required: ['uid', 'businessName', 'category', 'rate'],
  defaults: {
    offerings: [], description: '', rateUnit: 'flat', turnaroundTime: '', images: [], location: null,
    address: '', status: 'pending', feedback: '', blockedDates: [], ratingAvg: 0, ratingCount: 0,
  },
  casts: { rate: 'number', ratingAvg: 'number', ratingCount: 'number' },
  enums: {
    category: CATEGORY_KEYS,
    rateUnit: RATE_UNITS,
    status: ['pending', 'approved', 'rejected'],
  },
  timestamps: { updatedAt: true },
});
