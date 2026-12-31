/**
 * Service Selection REQ-3: subtotal for one selected service, based on its
 * stored price and the quantity the user picked (e.g. number of guests/hours).
 */
export function serviceSubtotal(service, quantity = 1) {
  const qty = Number(quantity) > 0 ? Number(quantity) : 1;
  return Math.round(service.price * qty * 100) / 100;
}

/**
 * Service Selection REQ-4: cumulative total = event base price + every
 * selected service's subtotal.
 */
export function calculateTotal(eventPrice, selectedServices) {
  const servicesTotal = selectedServices.reduce((sum, s) => sum + s.subtotal, 0);
  return Math.round((Number(eventPrice || 0) + servicesTotal) * 100) / 100;
}

export function formatCurrency(amount) {
  return `Rs. ${Number(amount || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 })}`;
}

export function formatDate(value) {
  const date = value?.toDate ? value.toDate() : new Date(value);
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(value) {
  const date = value?.toDate ? value.toDate() : new Date(value);
  return date.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
