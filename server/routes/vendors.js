import { Router } from '../middleware/asyncRouter.js';
import { sendError } from '../middleware/errors.js';
import VendorProfile from '../models/VendorProfile.js';
import { requireAuth, requireAdmin, requireVendor } from '../middleware/requireAuth.js';
import { notify, notifyAdmins } from '../utils/notify.js';

const router = Router();

const CATEGORY_KEYS = ['food', 'decoration', 'band', 'vehicle', 'bridalRoom', 'photography', 'makeup', 'cake', 'planning'];
const RATE_UNITS = ['per guest', 'per hour', 'flat', 'per vehicle', 'per package'];

/**
 * Always return a vendor with a usable `offerings` list. Listings created
 * before multi-service support only have category/rate/rateUnit, so those
 * become a one-item list on the way out — no database migration needed.
 */
function withOfferings(doc) {
  const v = doc?.toObject ? doc.toObject() : doc;
  if (!v) return v;
  if (!v.offerings?.length) {
    v.offerings = [{ category: v.category, rate: v.rate, rateUnit: v.rateUnit || 'flat' }];
  }
  return v;
}

/** Reads and validates the services a vendor submitted (also accepts the old single category/rate shape). */
function parseOfferings(body) {
  let list = Array.isArray(body.offerings) ? body.offerings : [];
  if (!list.length && body.category && body.rate !== undefined && body.rate !== null) {
    list = [{ category: body.category, rate: body.rate, rateUnit: body.rateUnit }];
  }
  const seen = new Set();
  const out = [];
  for (const o of list) {
    if (!CATEGORY_KEYS.includes(o?.category) || seen.has(o.category)) continue;
    const rate = Number(o.rate);
    if (o.rate === '' || o.rate === null || !Number.isFinite(rate) || rate < 0) {
      throw Object.assign(new Error('Enter a valid rate for every service you offer.'), { status: 400 });
    }
    seen.add(o.category);
    out.push({ category: o.category, rate, rateUnit: RATE_UNITS.includes(o.rateUnit) ? o.rateUnit : 'flat' });
  }
  return out;
}

/** Straight-line distance in metres between two { lat, lng } points. */
function haversineMeters(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Match vendors that offer `category` as ANY of their services. */
const categoryFilter = (category) => (category ? { $or: [{ category }, { 'offerings.category': category }] } : {});

/* --------------------------- Vendor: own profile --------------------------- */

/** The logged-in vendor's own listing, whatever its status. */
router.get('/me', requireAuth, requireVendor, async (req, res) => {
  const profile = await VendorProfile.findOne({ uid: req.firebaseUser.uid });
  res.json(profile ? withOfferings(profile) : null);
});

/**
 * Create or resubmit a vendor listing. Submitting always (re)sets status to
 * "pending" and clears any old feedback, so admins see it as a fresh
 * request — including after a rejection is fixed and resubmitted.
 */
router.post('/me', requireAuth, requireVendor, async (req, res) => {
  try {
    const { businessName, description, turnaroundTime, images, address, lat, lng } = req.body;
    const offerings = parseOfferings(req.body);

    if (!businessName || offerings.length === 0) {
      return res.status(400).json({ error: 'Business name and at least one service with a rate are required.' });
    }

    const payload = {
      businessName,
      offerings,
      // The first service doubles as the "main" one shown on cards and used by older records.
      category: offerings[0].category,
      rate: offerings[0].rate,
      rateUnit: offerings[0].rateUnit,
      description: description || '',
      turnaroundTime: turnaroundTime || '',
      images: Array.isArray(images) ? images.slice(0, 8) : [],
      address: address || '',
      status: 'pending',
      feedback: '',
    };
    if (lat !== undefined && lng !== undefined && lat !== null && lng !== null) {
      payload.location = { type: 'Point', coordinates: [Number(lng), Number(lat)] };
    }

    const profile = await VendorProfile.findOneAndUpdate(
      { uid: req.firebaseUser.uid },
      { $set: payload, $setOnInsert: { uid: req.firebaseUser.uid } },
      { new: true, upsert: true }
    );

    await notifyAdmins({
      type: 'vendor',
      title: 'Vendor listing to review',
      body: `${profile.businessName} submitted their listing for approval.`,
      link: '/admin/vendors',
    });

    res.status(201).json(withOfferings(profile));
  } catch (err) {
    sendError(res, err);
  }
});

/**
 * Vendor: replace the list of days they're unavailable. Kept separate from
 * POST /me on purpose — changing your calendar is routine and shouldn't
 * send the whole listing back into the admin review queue.
 */
router.put('/me/availability', requireAuth, requireVendor, async (req, res) => {
  try {
    const { blockedDates } = req.body;
    if (!Array.isArray(blockedDates)) {
      return res.status(400).json({ error: 'blockedDates must be a list of dates.' });
    }
    const today = new Date().toISOString().slice(0, 10);
    const clean = [...new Set(blockedDates.map(String))]
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d) && d >= today) // drop malformed and past days
      .sort()
      .slice(0, 366);

    const profile = await VendorProfile.findOneAndUpdate(
      { uid: req.firebaseUser.uid },
      { $set: { blockedDates: clean } },
      { new: true }
    );
    if (!profile) return res.status(404).json({ error: 'Create your listing first.' });
    res.json(profile);
  } catch (err) {
    sendError(res, err);
  }
});

/* -------------------------------- Public browse -------------------------------- */

/**
 * Public list of approved vendors. Pass `category` to filter, and
 * `lat`/`lng` to sort by distance (nearest first) — this powers the "nearby by default" customer view.
 */
router.get('/', async (req, res) => {
  try {
    const { category, lat, lng } = req.query;

    const filter = { status: 'approved', ...categoryFilter(category) };

    if (lat !== undefined && lng !== undefined) {
      // Nearest first. Distance is worked out here (haversine), since Firestore has no geo query.
      const origin = { lat: Number(lat), lng: Number(lng) };
      const vendors = await VendorProfile.find(filter);
      const withDistance = vendors.map((v) => {
        const c = v.location?.coordinates;
        const hasPoint = Array.isArray(c) && c.length === 2 && Number.isFinite(c[0]) && Number.isFinite(c[1]);
        return {
          ...v,
          distanceMeters: hasPoint ? Math.round(haversineMeters(origin, { lat: c[1], lng: c[0] })) : null,
        };
      });
      const FAR = 1e15; // vendors without a location go last
      withDistance.sort((a, b) => (a.distanceMeters ?? FAR) - (b.distanceMeters ?? FAR));
      return res.json(withDistance.map(withOfferings));
    }

    const vendors = await VendorProfile.find(filter).sort({ createdAt: -1 });
    res.json(vendors.map(withOfferings));
  } catch (err) {
    sendError(res, err);
  }
});

/** Public: a single approved vendor's detail page. */
router.get('/:id', async (req, res) => {
  const vendor = await VendorProfile.findById(req.params.id);
  if (!vendor || vendor.status !== 'approved') {
    return res.status(404).json({ error: 'Vendor not found.' });
  }
  res.json(withOfferings(vendor));
});

/* ---------------------------------- Admin ---------------------------------- */

/** Admin: every pending application, oldest first (so the 24h SLA is visible). */
router.get('/admin/pending', requireAuth, requireAdmin, async (_req, res) => {
  const vendors = await VendorProfile.find({ status: 'pending' }).sort({ createdAt: 1 });
  res.json(vendors.map(withOfferings));
});

/** Admin: every currently-approved vendor, for the "remove" management view. */
router.get('/admin/approved', requireAuth, requireAdmin, async (_req, res) => {
  const vendors = await VendorProfile.find({ status: 'approved' }).sort({ businessName: 1 });
  res.json(vendors.map(withOfferings));
});

router.patch('/:id/approve', requireAuth, requireAdmin, async (req, res) => {
  const vendor = await VendorProfile.findByIdAndUpdate(
    req.params.id,
    { $set: { status: 'approved', feedback: '' } },
    { new: true }
  );
  if (!vendor) return res.status(404).json({ error: 'Vendor not found.' });
  await notify(vendor.uid, {
    type: 'vendor',
    title: 'Your listing is live',
    body: `${vendor.businessName} was approved and customers can now find and book you.`,
    link: '/vendor',
  });
  res.json(vendor);
});

router.patch('/:id/reject', requireAuth, requireAdmin, async (req, res) => {
  const { feedback } = req.body;
  if (!feedback) return res.status(400).json({ error: 'Feedback is required when rejecting a vendor.' });
  const vendor = await VendorProfile.findByIdAndUpdate(
    req.params.id,
    { $set: { status: 'rejected', feedback } },
    { new: true }
  );
  if (!vendor) return res.status(404).json({ error: 'Vendor not found.' });
  await notify(vendor.uid, {
    type: 'vendor',
    title: 'Changes needed on your listing',
    body: feedback,
    link: '/vendor',
  });
  res.json(vendor);
});

/** Admin: remove a previously-approved vendor, with a required reason. */
router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  const { feedback } = req.body;
  if (!feedback) return res.status(400).json({ error: 'Feedback is required when removing a vendor.' });
  const vendor = await VendorProfile.findByIdAndUpdate(
    req.params.id,
    { $set: { status: 'rejected', feedback: `Removed by admin: ${feedback}` } },
    { new: true }
  );
  if (!vendor) return res.status(404).json({ error: 'Vendor not found.' });
  await notify(vendor.uid, {
    type: 'vendor',
    title: 'Your listing was removed',
    body: feedback,
    link: '/vendor',
  });
  res.status(200).json(vendor);
});

export default router;
