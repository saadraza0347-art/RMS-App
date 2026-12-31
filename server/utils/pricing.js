/**
 * The one place bills are worked out. The app shows a live total while the
 * customer picks services, but the server always recalculates it from the
 * prices stored in the database, so a tampered request can't change the price.
 */
import Service from '../models/Service.js';
import { isValidId } from '../db/repo.js';

/** Rate units where the customer chooses how many (guests, hours, vehicles, packages). */
export const QUANTITY_UNITS = ['per guest', 'per hour', 'per vehicle', 'per package'];
const MAX_QUANTITY = 100000;

/** Vendor marketplace labels (same as VENDOR_CATEGORIES in src/api/marketplace.js). */
export const VENDOR_CATEGORY_LABELS = {
  food: 'Catering', decoration: 'Decoration', band: 'Music & DJ', vehicle: 'Transport', bridalRoom: 'Bridal Room',
  photography: 'Photography', makeup: 'Makeup & Mehndi', cake: 'Cakes & Desserts', planning: 'Event Planning',
};

/** House services sold with events (same as SERVICE_CATEGORIES in src/api/db.js). */
export const SERVICE_CATEGORY_INFO = {
  food: { label: 'Food Menu', unit: 'per guest' },
  decoration: { label: 'Decoration', unit: 'flat' },
  band: { label: 'Band / Music', unit: 'per hour' },
  vehicle: { label: 'Vehicle Renting', unit: 'per vehicle' },
  bridalRoom: { label: 'Bridal Room', unit: 'flat' },
  photography: { label: 'Photography', unit: 'per package' },
  makeup: { label: 'Makeup & Mehndi', unit: 'per package' },
  cake: { label: 'Cakes & Desserts', unit: 'flat' },
  planning: { label: 'Event Planning', unit: 'flat' },
};

export const round2 = (n) => Math.round(Number(n || 0) * 100) / 100;
export const formatRs = (n) => `Rs. ${Number(n || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;

/** Quantity for a line: 1 for flat prices, otherwise a whole number from 1 up. */
export function quantityFor(rateUnit, requested) {
  if (!QUANTITY_UNITS.includes(rateUnit)) return 1;
  const n = Math.floor(Number(requested));
  if (!Number.isFinite(n) || n < 1) return 1;
  return Math.min(n, MAX_QUANTITY);
}

export class PricingError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

/** A vendor's services, also for listings saved before multi-service support. */
export function vendorOfferings(vendor) {
  if (vendor.offerings?.length) return vendor.offerings;
  return [{ category: vendor.category, rate: vendor.rate, rateUnit: vendor.rateUnit || 'flat' }];
}

/**
 * Bill for a marketplace booking.
 * `requested` = [{ category, quantity }, ...] chosen by the customer.
 * Returns { items, totalAmount } using the vendor's current prices.
 */
export function priceVendorBooking(vendor, requested) {
  const offerings = vendorOfferings(vendor);
  const seen = new Set();
  const items = [];
  for (const r of requested) {
    const offering = offerings.find((o) => o.category === r?.category);
    if (!offering) throw new PricingError(`${vendor.businessName} doesn't offer that service.`);
    if (seen.has(offering.category)) continue;
    seen.add(offering.category);
    const quantity = quantityFor(offering.rateUnit, r.quantity);
    items.push({
      category: offering.category,
      label: VENDOR_CATEGORY_LABELS[offering.category] || offering.category,
      rate: offering.rate,
      rateUnit: offering.rateUnit || 'flat',
      quantity,
      subtotal: round2(offering.rate * quantity),
    });
  }
  if (!items.length) throw new PricingError('Please choose at least one service.');
  return { items, totalAmount: round2(items.reduce((sum, i) => sum + i.subtotal, 0)) };
}

/**
 * Bill for an event reservation: the event's base price plus every chosen
 * house service (price from the Service collection x quantity).
 * Returns { services, eventPrice, servicesTotal, totalPrice }.
 */
export async function priceReservation(event, requested = []) {
  const list = Array.isArray(requested) ? requested : [];
  const ids = list.map((s) => String(s?.optionId || s?.serviceId || '')).filter((id) => isValidId(id));
  const docs = ids.length ? await Service.find({ _id: { $in: ids }, active: { $ne: false } }) : [];
  const byId = new Map(docs.map((d) => [String(d._id), d]));

  const seen = new Set();
  const services = [];
  for (const s of list) {
    const id = String(s?.optionId || s?.serviceId || '');
    const doc = byId.get(id);
    if (!doc) throw new PricingError('One of the services you picked is no longer available. Please go back and choose again.');
    if (seen.has(id)) continue;
    seen.add(id);
    const info = SERVICE_CATEGORY_INFO[doc.category] || { label: doc.category, unit: 'flat' };
    const quantity = quantityFor(info.unit, s.quantity);
    services.push({
      serviceId: id,
      optionId: id,
      category: doc.category,
      categoryLabel: info.label,
      unit: info.unit,
      name: doc.name,
      price: doc.price,
      quantity,
      subtotal: round2(doc.price * quantity),
    });
  }
  const eventPrice = round2(event.price);
  const servicesTotal = round2(services.reduce((sum, s) => sum + s.subtotal, 0));
  return { services, eventPrice, servicesTotal, totalPrice: round2(eventPrice + servicesTotal) };
}
