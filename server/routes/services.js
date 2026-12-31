import { Router } from '../middleware/asyncRouter.js';
import { sendError } from '../middleware/errors.js';
import Service from '../models/Service.js';
import { requireAuth, requireAdmin } from '../middleware/requireAuth.js';

const router = Router();

export const SERVICE_CATEGORIES = [
  { key: 'food', label: 'Food Menu', unit: 'per guest' },
  { key: 'decoration', label: 'Decoration', unit: 'flat' },
  { key: 'band', label: 'Band / Music', unit: 'per hour' },
  { key: 'vehicle', label: 'Vehicle Renting', unit: 'per vehicle' },
  { key: 'bridalRoom', label: 'Bridal Room', unit: 'flat' },
  { key: 'photography', label: 'Photography', unit: 'per package' },
];

/** Service Selection REQ-3: predefined price list stored in the database. */
router.get('/', requireAuth, async (req, res) => {
  const activeOnly = req.query.activeOnly !== 'false';
  const filter = activeOnly ? { active: { $ne: false } } : {};
  const services = await Service.find(filter).sort({ category: 1, name: 1 });
  res.json(services);
});

/** Admin REQ-5: add a new service (name, description, price, image, category). BR-3. */
router.post('/', requireAuth, requireAdmin, async (req, res) => {
  try {
    const service = await Service.create({ ...req.body, active: true });
    res.status(201).json(service);
  } catch (err) {
    sendError(res, err);
  }
});

/** Admin REQ-6: update an existing service's price, description or availability. */
router.patch('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const updated = await Service.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true });
    if (!updated) return res.status(404).json({ error: 'Service not found.' });
    res.json(updated);
  } catch (err) {
    sendError(res, err);
  }
});

/**
 * Admin REQ-7: delete a service. It disappears from future selections, but
 * historical reservations keep a snapshot because each reservation stores a
 * copy of the chosen services at booking time.
 */
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  await Service.findByIdAndDelete(req.params.id);
  res.status(204).end();
});

export default router;
