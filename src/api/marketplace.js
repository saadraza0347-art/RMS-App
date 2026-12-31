import { api } from './client';
import { auth } from '../firebase/config';
import { API_URL } from '../config';

function normalizeDoc(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  const { _id, ...rest } = doc;
  return _id ? { id: _id, ...rest } : doc;
}
function normalizeList(list) {
  return (list || []).map(normalizeDoc);
}

/** The six bookable categories, shared between the vendor's own listing form and the customer browse cards. */
export const VENDOR_CATEGORIES = [
  { key: 'food', label: 'Catering', unit: 'per guest' },
  { key: 'decoration', label: 'Decoration', unit: 'flat' },
  { key: 'band', label: 'Music & DJ', unit: 'per hour' },
  { key: 'vehicle', label: 'Transport', unit: 'per vehicle' },
  { key: 'bridalRoom', label: 'Bridal Room', unit: 'flat' },
  { key: 'photography', label: 'Photography', unit: 'per package' },
  { key: 'makeup', label: 'Makeup & Mehndi', unit: 'per package' },
  { key: 'cake', label: 'Cakes & Desserts', unit: 'flat' },
  { key: 'planning', label: 'Event Planning', unit: 'flat' },
];

/* ------------------------------- Vendor: own listing ------------------------------ */

export async function getMyVendorProfile() {
  return normalizeDoc(await api.get('/vendors/me'));
}

export async function submitVendorProfile(payload) {
  return normalizeDoc(await api.post('/vendors/me', payload));
}

/* ---------------------------------- Public browse ---------------------------------- */

export async function listVendors({ category, lat, lng } = {}) {
  const params = new URLSearchParams();
  if (category) params.set('category', category);
  if (lat !== undefined && lng !== undefined) {
    params.set('lat', lat);
    params.set('lng', lng);
  }
  const qs = params.toString();
  return normalizeList(await api.get(`/vendors${qs ? `?${qs}` : ''}`));
}

export async function getVendor(id) {
  return normalizeDoc(await api.get(`/vendors/${id}`));
}

/* -------------------------------------- Admin -------------------------------------- */

export async function listPendingVendors() {
  return normalizeList(await api.get('/vendors/admin/pending'));
}
export async function listApprovedVendors() {
  return normalizeList(await api.get('/vendors/admin/approved'));
}
export async function approveVendor(id) {
  return normalizeDoc(await api.patch(`/vendors/${id}/approve`));
}
export async function rejectVendor(id, feedback) {
  return normalizeDoc(await api.patch(`/vendors/${id}/reject`, { feedback }));
}
export async function removeVendor(id, feedback) {
  return normalizeDoc(await api.delete(`/vendors/${id}`, { feedback }));
}

/* ---------------------------------- Service bookings -------------------------------- */

export async function createServiceBooking(payload) {
  return normalizeDoc(await api.post('/service-bookings', payload));
}
export async function myServiceBookings() {
  return normalizeList(await api.get('/service-bookings/mine'));
}
export async function incomingServiceBookings() {
  return normalizeList(await api.get('/service-bookings/incoming'));
}
export async function acceptServiceBooking(id) {
  return normalizeDoc(await api.patch(`/service-bookings/${id}/accept`));
}
export async function rejectServiceBooking(id) {
  return normalizeDoc(await api.patch(`/service-bookings/${id}/reject`));
}
export async function completeServiceBooking(id) {
  return normalizeDoc(await api.patch(`/service-bookings/${id}/complete`));
}
/** Customer: cancel a request that is still PENDING (once approved, only the vendor can cancel). */
export async function cancelServiceBooking(id) {
  return normalizeDoc(await api.patch(`/service-bookings/${id}/cancel`));
}
/** Customer: appeal an APPROVED booking — a written request asking the vendor to cancel it. */
export async function appealServiceBooking(id, reason) {
  return normalizeDoc(await api.post(`/service-bookings/${id}/appeal`, { reason }));
}
/** Vendor: cancel a booking they had approved (optionally telling the customer why). */
export async function vendorCancelServiceBooking(id, reason = '') {
  return normalizeDoc(await api.patch(`/service-bookings/${id}/vendor-cancel`, { reason }));
}
/** Vendor: turn down a customer's appeal; the booking stays approved. */
export async function declineServiceAppeal(id, response = '') {
  return normalizeDoc(await api.patch(`/service-bookings/${id}/appeal/decline`, { response }));
}
/** Admin: every marketplace booking on the platform. */
export async function listAllServiceBookings() {
  return normalizeList(await api.get('/service-bookings'));
}

/* -------------------------------------- Availability -------------------------------------- */

/** Vendor: replace their list of unavailable days ("YYYY-MM-DD" strings). */
export async function saveAvailability(blockedDates) {
  return normalizeDoc(await api.put('/vendors/me/availability', { blockedDates }));
}

/**
 * Every service a vendor offers, each with its own price. Listings saved
 * before multi-service support only have category/rate/rateUnit, so those
 * become a one-item list (the server does the same).
 */
export function getOfferings(vendor) {
  if (vendor?.offerings?.length) return vendor.offerings;
  if (!vendor?.category) return [];
  return [{ category: vendor.category, rate: vendor.rate, rateUnit: vendor.rateUnit || 'flat' }];
}

/** The offering for `category`, or the vendor's first one when no category is given / it isn't offered. */
export function offeringFor(vendor, category) {
  const list = getOfferings(vendor);
  return list.find((o) => o.category === category) || list[0];
}

/** Label for a category key, e.g. "bridalRoom" -> "Bridal Room". */
export function categoryLabel(key) {
  return VENDOR_CATEGORIES.find((c) => c.key === key)?.label || key;
}

/* ----------------------------------------- Bills ---------------------------------------- */

/** Rate units where the customer chooses how many, and what to call them. */
const QUANTITY_NOUNS = { 'per guest': ['guest', 'guests'], 'per hour': ['hour', 'hours'], 'per vehicle': ['vehicle', 'vehicles'], 'per package': ['package', 'packages'] };
export const hasQuantity = (rateUnit) => Boolean(QUANTITY_NOUNS[rateUnit]);
/** "Number of guests", "Number of hours", ... */
export const quantityLabel = (rateUnit) => `Number of ${(QUANTITY_NOUNS[rateUnit] || ['item', 'items'])[1]}`;
export const quantityNoun = (rateUnit, n) => (QUANTITY_NOUNS[rateUnit] || ['', ''])[n === 1 ? 0 : 1];

/** Same rule as the server: whole numbers from 1 up for per-unit prices, always 1 for flat prices. */
export function cleanQuantity(rateUnit, value) {
  if (!hasQuantity(rateUnit)) return 1;
  const n = Math.floor(Number(value));
  return Number.isFinite(n) && n >= 1 ? Math.min(n, 100000) : 1;
}

/**
 * Live bill for the services a customer has ticked on a vendor's page.
 * `picked` = { [category]: quantity }. The server recalculates this when the
 * request is sent, using the same prices, so what you see is what's saved.
 */
export function buildVendorBill(vendor, picked) {
  const items = getOfferings(vendor)
    .filter((o) => picked[o.category] !== undefined)
    .map((o) => {
      const quantity = cleanQuantity(o.rateUnit, picked[o.category]);
      return { category: o.category, label: categoryLabel(o.category), rate: Number(o.rate) || 0, rateUnit: o.rateUnit || 'flat', quantity, subtotal: Math.round((Number(o.rate) || 0) * quantity * 100) / 100 };
    });
  return { items, totalAmount: Math.round(items.reduce((s, i) => s + i.subtotal, 0) * 100) / 100 };
}

/** The bill lines on a saved booking (older bookings only have `category`). */
export function bookingItems(booking) {
  if (booking?.items?.length) return booking.items;
  return booking?.category ? [{ category: booking.category, label: categoryLabel(booking.category) }] : [];
}

/** "Catering, Photography" for headings and lists. */
export function bookingServicesLabel(booking) {
  if (booking?.services?.length) return booking.services.join(', ');
  return bookingItems(booking).map((i) => i.label || categoryLabel(i.category)).join(', ');
}

/* --------------------------------------- Reviews -------------------------------------- */

export async function createReview(payload) {
  return normalizeDoc(await api.post('/reviews', payload));
}
export async function listVendorReviews(vendorId) {
  return normalizeList(await api.get(`/reviews/vendor/${vendorId}`));
}

/* --------------------------------------- Uploads --------------------------------------- */

/** Uploads image files and returns their public /uploads/... URLs. */
export async function uploadImages(files) {
  const form = new FormData();
  [...files].forEach((f) => form.append('images', f)); // f = { uri, name, type }

  const user = auth.currentUser;
  const headers = {};
  if (user) headers.Authorization = `Bearer ${await user.getIdToken()}`;

  const BASE_URL = API_URL;
  const res = await fetch(`${BASE_URL}/uploads`, { method: 'POST', headers, body: form });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error(data?.error || 'Image upload failed.');
  return data.urls;
}
