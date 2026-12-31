import { Router } from '../middleware/asyncRouter.js';
import multer from 'multer';
import { createHash } from 'crypto';
import { requireAuth } from '../middleware/requireAuth.js';
import { sendError } from '../middleware/errors.js';

const ALLOWED_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']);

// Images are kept in memory for a moment, then uploaded to Cloudinary.
// Nothing is written to the server's disk, so restarts and new instances don't lose photos.
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 8 }, // 5MB per image, 8 images max
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_TYPES.has(String(file.mimetype).toLowerCase())) {
      const err = new Error('Only image files (jpg, png, webp, gif) are allowed.');
      err.status = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

const router = Router();

/** Signs Cloudinary upload parameters (SHA-1 of the sorted params + API secret). */
function signParams(params, apiSecret) {
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  return createHash('sha1').update(toSign + apiSecret).digest('hex');
}

/** Uploads one image buffer to Cloudinary and returns its public https URL. */
async function uploadToCloudinary(file) {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const key = process.env.CLOUDINARY_API_KEY;
  const secret = process.env.CLOUDINARY_API_SECRET;
  if (!cloud || !key || !secret) {
    throw Object.assign(new Error('Image storage is not configured.'), { status: 503 });
  }
  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'rms';
  const signature = signParams({ folder, timestamp }, secret);

  const form = new FormData();
  form.append('file', new Blob([file.buffer], { type: file.mimetype }), file.originalname || 'image');
  form.append('api_key', key);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.secure_url) {
    console.error('Cloudinary upload failed:', data.error?.message || res.status);
    throw new Error('Image upload failed.');
  }
  return data.secure_url;
}

/**
 * Vendor image uploads (portfolio photos on their listing). Returns the
 * public image URLs to save onto the vendor profile or event/service.
 */
router.post('/', requireAuth, (req, res, next) => {
  upload.array('images', 8)(req, res, (err) => {
    if (err) {
      err.status = err.status || 400;
      if (err.code === 'LIMIT_FILE_SIZE') err.message = 'Each image must be 5MB or smaller.';
      return next(err);
    }
    next();
  });
}, async (req, res) => {
  try {
    const urls = [];
    for (const f of req.files || []) {
      urls.push(await uploadToCloudinary(f));
    }
    res.status(201).json({ urls });
  } catch (err) {
    sendError(res, err);
  }
});

export default router;