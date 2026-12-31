// Text shared by the homepage previews and the standalone How it works /
// Testimonials / FAQ pages, so it only ever has to be edited in one place.
const EMDASH = String.fromCharCode(0x2014);

/** Short 3-step summary shown on the homepage. */
export const steps = [
  { n: '01', title: 'Choose your event', desc: 'Browse upcoming halls and dates, or find a vendor for your own event.' },
  { n: '02', title: 'Pick your services', desc: 'Select catering, decor, music, transport, bridal room and photography together.' },
  { n: '03', title: 'Confirm & relax', desc: `One reservation, one confirmation ${EMDASH} we handle the coordination.` },
];

/** Full walkthrough on the How it works page. */
export const customerFlow = [
  { title: 'Find what you need', desc: 'Search vendors by service and area, or browse upcoming events with their venue and date. Every vendor has been reviewed by an admin before going live.' },
  { title: 'Send a request', desc: 'Pick the service and the date, add a note about your event, and send it. Vendors mark the days they are busy, so you only see dates they can actually do.' },
  { title: 'Chat and get a confirmation', desc: 'A private chat opens with the vendor straight away. Once they accept, your booking is confirmed and you are notified instantly.' },
  { title: 'Enjoy it, then review', desc: 'After the job is marked complete you can leave a rating and a review, which helps the next customer choose.' },
];

export const vendorFlow = [
  { title: 'Create your listing', desc: 'Add your business name, photos, location, and every service you offer. Each service can have its own price.' },
  { title: 'Get approved', desc: `An admin checks every new listing, usually within 24 hours. If something needs fixing, you get a written reason ${EMDASH} never a silent rejection.` },
  { title: 'Manage your bookings', desc: 'Accept or decline requests, chat with customers, block the days you are unavailable, and track every job from one dashboard.' },
];

/** Plain-language cancellation policy, shown on the How it works page. */
export const cancellationPolicy = [
  { who: 'Before the vendor approves', text: 'You can cancel your request yourself, any time, with one click.' },
  { who: 'After the vendor approves', text: 'The booking is a commitment on both sides, so only the vendor can cancel it. If your plans change, you can send the vendor an appeal explaining why, and they decide.' },
  { who: 'If the vendor cancels', text: 'You are notified straight away, with their reason, and you can book someone else.' },
];

export const testimonials = [
  { name: 'Ayesha & Bilal', quote: `We booked our entire walima in one sitting ${EMDASH} hall, catering and photography together. Zero back-and-forth with vendors.`, role: 'Married Oct 2025' },
  { name: 'Hina R.', quote: 'The bridal room booking alone saved our morning. Everything was ready exactly when we arrived.', role: 'Event Organiser' },
  { name: 'Usman T.', quote: 'Clear pricing, instant confirmation, and a dashboard that actually shows what I paid for. Excellent system.', role: 'Groom, Kotli' },
];

/** `group` decides which heading an entry sits under on the FAQ page. */
export const faqs = [
  { group: 'Booking', q: 'Can I book services without an event listed on RMS?', a: 'Every house service is tied to a specific event date and venue, so start by choosing the event, then add the services you need around it. Independent vendors can be booked directly from the Find vendors page, with no event needed.' },
  { group: 'Booking', q: 'Can I talk to a vendor before booking?', a: 'Yes. Send a booking request with a note, and a private chat with that vendor opens in Messages. Nothing is confirmed until the vendor accepts.' },
  { group: 'Booking', q: 'How do payments work?', a: 'For event reservations you get a single, itemised total across every service you select. For vendor bookings, the price is shown on the vendor\'s page and you settle it with them directly.' },
  { group: 'Cancelling', q: 'Can I cancel a booking request?', a: 'Yes, while the vendor has not yet answered. Open Requests and choose Cancel request. Once the vendor has approved it, only the vendor can cancel it.' },
  { group: 'Cancelling', q: 'What if my plans change after the vendor approves?', a: 'Open the booking in Requests and choose Appeal cancellation. Explain what changed and the vendor is notified. They can agree and cancel, or keep the booking and reply with a reason. You can send one appeal per booking, and you can always keep talking in Messages.' },
  { group: 'Cancelling', q: 'Can I change my event services after booking?', a: `Yes ${EMDASH} visit My Bookings to review, adjust or cancel an event reservation, subject to the venue's change window.` },
  { group: 'Vendors', q: 'How do I offer my services on RMS?', a: `Create a vendor account, add your business details, photos and location, tick every service you offer with its price, and submit it. An admin reviews every listing ${EMDASH} usually within 24 hours ${EMDASH} and once approved, customers can find you, message you and send booking requests.` },
  { group: 'Vendors', q: 'Can I offer more than one service?', a: 'Yes. Tick every service you provide, for example photography and cakes, and set a separate price and pricing unit for each. Customers choose which service they want when they send a request.' },
  { group: 'Vendors', q: 'Is there support for event organisers or vendors?', a: 'Admin accounts manage services, review reservations and vendor listings, and read the contact inbox from a dedicated dashboard. You can reach them any time from the Contact page.' },
];

export const vendorSteps = [
  { title: 'Create your listing', desc: 'Business name, the services you offer with a price for each, photos of your work and where you are on the map.' },
  { title: 'Get approved', desc: 'An admin checks every new listing, usually within 24 hours. If something needs fixing, you get a written reason.' },
  { title: 'Receive requests', desc: 'Accept or decline bookings, chat with customers, block days you are busy, and collect reviews from happy clients.' },
];
