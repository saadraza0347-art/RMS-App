import { createRepo } from '../db/repo.js';

export default createRepo('Service', {
  collection: 'services',
  fields: ['category', 'name', 'description', 'price', 'imageUrl', 'active', 'createdAt'],
  required: ['category', 'name', 'price'],
  defaults: { description: '', imageUrl: '', active: true },
  casts: { price: 'number' },
  enums: { category: ['food', 'decoration', 'band', 'vehicle', 'bridalRoom', 'photography', 'makeup', 'cake', 'planning'] },
  timestamps: { updatedAt: false },
});
