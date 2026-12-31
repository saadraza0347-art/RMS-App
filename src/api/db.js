// Data layer for the app. Same function names/signatures as the old
// `src/firebase/firestore.js` (so pages didn't need to change their logic),
// but every function now calls our own Express + Firestore API instead of
// talking to Firestore directly. Authentication is unaffected — it's still
// Firebase Auth (see src/firebase/auth.js).
import { api } from './client';

// The UI (unchanged from the Firestore version) expects every record to have
// an `.id` field. The API returns `_id` (the Firestore document id), so we normalize
// every response at this boundary — nothing downstream needs to know the database
// is involved.
function normalizeDoc(doc) {
  if (!doc || typeof doc !== 'object') return doc;
  const { _id, ...rest } = doc;
  return _id ? { id: _id, ...rest } : doc;
}
function normalizeList(list) {
  return (list || []).map(normalizeDoc);
}

/* ------------------------------------------------------------------ */
/*  Service Selection — the six fixed categories (REQ-1, Feature 4.3)  */
/* ------------------------------------------------------------------ */
export const SERVICE_CATEGORIES = [
  { key: 'food', label: 'Food Menu', unit: 'per guest' },
  { key: 'decoration', label: 'Decoration', unit: 'flat' },
  { key: 'band', label: 'Band / Music', unit: 'per hour' },
  { key: 'vehicle', label: 'Vehicle Renting', unit: 'per vehicle' },
  { key: 'bridalRoom', label: 'Bridal Room', unit: 'flat' },
  { key: 'photography', label: 'Photography', unit: 'per package' },
  { key: 'makeup', label: 'Makeup & Mehndi', unit: 'per package' },
  { key: 'cake', label: 'Cakes & Desserts', unit: 'flat' },
  { key: 'planning', label: 'Event Planning', unit: 'flat' },
];

/* ------------------------------------ Events ----------------------------------- */

/** Event Reservation REQ-1: list events (name, date, location, thumbnail). */
export async function listEvents() {
  return normalizeList(await api.get('/events'));
}

/** Event Reservation REQ-2: full event detail. */
export async function getEvent(eventId) {
  try {
    return normalizeDoc(await api.get(`/events/${eventId}`));
  } catch {
    return null;
  }
}

export async function createEvent(data) {
  return normalizeDoc(await api.post('/events', data));
}

export async function updateEvent(eventId, data) {
  await api.patch(`/events/${eventId}`, data);
}

export async function deleteEvent(eventId) {
  await api.delete(`/events/${eventId}`);
}

/* ----------------------------------- Services ---------------------------------- */

/** Service Selection REQ-3: predefined price list stored in the database. */
export async function listServices(activeOnly = true) {
  return normalizeList(await api.get(`/services?activeOnly=${activeOnly}`));
}

/** Admin REQ-5: add a new service (name, description, price, image, category). BR-3. */
export async function createService(data) {
  return normalizeDoc(await api.post('/services', data));
}

/** Admin REQ-6: update an existing service's price, description or availability. */
export async function updateService(serviceId, data) {
  await api.patch(`/services/${serviceId}`, data);
}

/**
 * Admin REQ-7: delete a service. It disappears from future selections, but
 * historical reservations keep a snapshot because each reservation stores a
 * copy of the chosen services at booking time (see createReservation below).
 */
export async function deleteService(serviceId) {
  await api.delete(`/services/${serviceId}`);
}

/* --------------------------------- Reservations -------------------------------- */

/**
 * Event Reservation REQ-3 / REQ-4 and Business Rule BR-4: the backend checks
 * capacity and creates the reservation atomically (a single conditional
 * database update) so two users cannot both take the last slot.
 *
 * Service Selection REQ-5: `services` may be an empty array — only the event
 * itself is mandatory.
 */
export async function createReservation({ eventId, services, totalPrice }) {
  const reservation = await api.post('/reservations', { eventId, services, totalPrice });
  return reservation._id;
}

/** My Bookings: reservations belonging to the logged-in user. */
export async function listUserReservations() {
  return normalizeList(await api.get('/reservations/me'));
}

/** Admin REQ-3: all reservations. */
export async function listAllReservations() {
  return normalizeList(await api.get('/reservations'));
}

/**
 * Event Reservation REQ-5 and Business Rule BR-1: cancel a pending/confirmed
 * reservation, but not within 24 hours of the event start time.
 */
export async function cancelReservation(reservation, minHoursBeforeEvent = 24) {
  await api.patch(`/reservations/${reservation.id}/cancel`, { minHoursBeforeEvent });
}

/**
 * Event Reservation REQ-6: modify a reservation's selected services, only
 * allowed if the event is not within 24 hours (configurable).
 */
export async function modifyReservation(reservation, { services, totalPrice }, minHoursBeforeEvent = 24) {
  await api.patch(`/reservations/${reservation.id}`, { services, totalPrice, minHoursBeforeEvent });
}

/** Admin REQ-4: confirm or cancel any reservation. */
export async function setReservationStatus(reservationId, status) {
  await api.patch(`/reservations/${reservationId}/status`, { status });
}

/* ------------------------------------ Users ------------------------------------ */

/** Admin REQ-8: view all registered users. */
export async function listUsers() {
  return normalizeList(await api.get('/users'));
}

/**
 * Admin REQ-8 + Business Rule BR-2: delete a user, but only if they have no
 * pending reservations. Confirmed/cancelled reservations are left as history.
 */
export async function deleteUser(userId) {
  await api.delete(`/users/${userId}`);
}

/** Admin REQ-9: weekly schedule of confirmed reservations, grouped by event. */
export async function getConfirmedSchedule() {
  const groups = await api.get('/reservations/schedule/confirmed');
  return groups.map((g) => ({ ...g, reservations: normalizeList(g.reservations) }));
}
