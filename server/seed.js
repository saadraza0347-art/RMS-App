/**
 * Seeds Firestore with sample events and the service categories, so the
 * app has something to show right after setup.
 *
 * Usage:
 *   1. Make sure server/serviceAccountKey.json (or FIREBASE_* in server/.env)
 *      points at the Firebase project that has Firestore enabled.
 *   2. Run: npm run seed
 *
 * To promote a user to admin afterwards (Security REQ-5 — manual only):
 *   npm run seed:admin -- someone@example.com
 */
import 'dotenv/config';
import Event from './models/Event.js';
import Service from './models/Service.js';
import User from './models/User.js';
import VendorProfile from './models/VendorProfile.js';
import { firebaseAuth } from './firebaseAdmin.js';


function daysFromNow(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  d.setHours(18, 0, 0, 0);
  return d;
}

const events = [
  {
    name: 'Aiman & Bilal — Wedding Reception',
    description: 'An elegant evening reception for 300 guests with a full banquet hall.',
    date: daysFromNow(14),
    location: 'Grand Marquee, Kotli',
    capacity: 300,
    price: 50000,
    imageUrl: '',
  },
  {
    name: 'Zainab — Mehndi Night',
    description: 'A vibrant mehndi celebration with stage, lighting and traditional decor.',
    date: daysFromNow(21),
    location: 'Riverside Lawn, Kotli',
    capacity: 200,
    price: 35000,
    imageUrl: '',
  },
  {
    name: 'Kotli Business Summit',
    description: 'A corporate conference with catering and AV support for 150 attendees.',
    date: daysFromNow(30),
    location: 'University of Kotli Auditorium',
    capacity: 150,
    price: 20000,
    imageUrl: '',
  },
];

const services = [
  { category: 'food', name: 'Standard Buffet', description: 'Two main courses, rice, salad, dessert.', price: 1800 },
  { category: 'food', name: 'Premium Buffet', description: 'Four main courses, live counters, dessert bar.', price: 3200 },
  { category: 'decoration', name: 'Classic Floral Theme', description: 'Stage, walkway and table floral decor.', price: 45000 },
  { category: 'decoration', name: 'Royal Gold Theme', description: 'Premium drapery, gold accents, centerpiece arrangements.', price: 85000 },
  { category: 'band', name: 'Live Band', description: 'A 5-piece live band with sound system.', price: 15000 },
  { category: 'band', name: 'DJ & Sound', description: 'DJ set with dance-floor lighting.', price: 9000 },
  { category: 'vehicle', name: 'Decorated Sedan', description: 'Flower-decorated sedan with driver.', price: 12000 },
  { category: 'vehicle', name: 'Luxury SUV', description: 'Decorated SUV with driver, up to 6 hours.', price: 25000 },
  { category: 'bridalRoom', name: 'Standard Bridal Room', description: 'Private room with mirror lighting and seating.', price: 18000 },
  { category: 'bridalRoom', name: 'Deluxe Bridal Suite', description: 'Private suite with makeup area and lounge.', price: 32000 },
  { category: 'photography', name: 'Photo Package', description: '4-hour coverage, 200 edited photos.', price: 20000 },
  { category: 'photography', name: 'Photo + Video Package', description: 'Full-day coverage, cinematic highlight reel.', price: 45000 },
];

// Demo vendors so the marketplace isn't empty on first run. These use
// placeholder uids (not real Firebase accounts) — they're only meant to
// populate the customer browse view; they can't be logged into or managed.
// Coordinates are scattered around Kotli, AJK.
const vendors = [
  {
    uid: 'seed-vendor-catering-1',
    businessName: "Zafar's Catering Co.",
    category: 'food',
    description: 'Traditional and continental menus for weddings and corporate events, serving up to 500 guests.',
    rate: 2200,
    rateUnit: 'per guest',
    turnaroundTime: 'Confirm 5 days ahead',
    address: 'Main Bazaar, Kotli, AJK',
    location: { type: 'Point', coordinates: [73.9047, 33.5232] },
    status: 'approved',
  },
  {
    uid: 'seed-vendor-decor-1',
    businessName: 'Royal Events Decor',
    category: 'decoration',
    description: 'Stage, mandap and hall styling with floral and drapery themes.',
    rate: 60000,
    rateUnit: 'flat',
    turnaroundTime: 'Setup within 1 day',
    address: 'Chaprote Road, Kotli, AJK',
    location: { type: 'Point', coordinates: [73.9102, 33.5265] },
    status: 'approved',
  },
  {
    uid: 'seed-vendor-photo-1',
    businessName: 'Aiman Photography Studio',
    category: 'photography',
    description: 'Full-day wedding photography and cinematic videography.',
    rate: 30000,
    rateUnit: 'per package',
    turnaroundTime: 'Edited photos within 2 weeks',
    address: 'University Road, Kotli, AJK',
    location: { type: 'Point', coordinates: [73.8985, 33.5198] },
    status: 'approved',
  },
  {
    uid: 'seed-vendor-transport-1',
    businessName: 'Kotli Bridal Cars',
    category: 'vehicle',
    description: 'Decorated bridal cars and guest shuttles with experienced drivers.',
    rate: 15000,
    rateUnit: 'per vehicle',
    turnaroundTime: 'Available on request',
    address: 'GT Road, Kotli, AJK',
    location: { type: 'Point', coordinates: [73.9010, 33.5301] },
    status: 'approved',
  },
];

async function seed() {
  console.log('Seeding events…');
  for (const e of events) await Event.create({ ...e, reservedCount: 0 });

  console.log('Seeding services…');
  for (const s of services) await Service.create({ ...s, active: true });

  console.log('Seeding demo vendors…');
  for (const v of vendors) {
    const { location, ...rest } = v;
    await VendorProfile.create({ ...rest, offerings: [{ category: v.category, rate: v.rate, rateUnit: v.rateUnit }], location });
  }

  console.log(`Done. Added ${events.length} events, ${services.length} services and ${vendors.length} demo vendors.`);
}

async function makeAdmin(email) {
  const fbUser = await firebaseAuth.getUserByEmail(email); // confirms the account exists in Firebase Auth
  const updated = await User.findOneAndUpdate({ uid: fbUser.uid }, { $set: { role: 'admin' } }, { new: true });
  if (!updated) {
    console.error(`No app profile found for uid ${fbUser.uid}. Make sure the user has registered/logged in at least once first.`);
  } else {
    console.log(`${email} is now an admin.`);
  }
}

const args = process.argv.slice(2);
const adminFlagIndex = args.indexOf('--make-admin');

if (adminFlagIndex !== -1 && args[adminFlagIndex + 1]) {
  makeAdmin(args[adminFlagIndex + 1]).then(() => process.exit(0));
} else {
  seed().then(() => process.exit(0));
}
