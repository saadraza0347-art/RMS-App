import { createRepo } from '../db/repo.js';

export default createRepo('Event', {
  collection: 'events',
  fields: ['name', 'description', 'date', 'location', 'capacity', 'reservedCount', 'price', 'imageUrl', 'createdAt'],
  required: ['name', 'date', 'location', 'capacity', 'price'],
  defaults: { description: '', reservedCount: 0, imageUrl: '' },
  casts: { date: 'date', capacity: 'number', reservedCount: 'number', price: 'number' },
  timestamps: { updatedAt: false },
});
