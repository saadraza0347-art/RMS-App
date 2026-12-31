import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Pressable, Image } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, border, thin, categoryColor } from '../theme';
import { Text, H2, H3, Muted, Field, Button, Brut, Badge, FadeIn, Pop, Spinner, ErrorMessage, Card, Empty, StatusBadge, StarRating, Segmented, Picker, Photo } from '../components/ui';
import Icon from '../components/Icon';
import { Screen, useToast, confirmAsync, openUrl } from '../components/shell';
import { DatePicker, pickAndUpload, toImageUrl } from '../components/cards';
import {
  listPendingVendors, listApprovedVendors, approveVendor, rejectVendor, removeVendor, listAllServiceBookings, getOfferings, categoryLabel, VENDOR_CATEGORIES, bookingServicesLabel,
} from '../api/marketplace';
import {
  listEvents, createEvent, updateEvent, deleteEvent, listServices, createService, updateService, deleteService, listAllReservations, setReservationStatus,
  listUsers, deleteUser, getConfirmedSchedule, SERVICE_CATEGORIES,
} from '../api/db';
import { listContactMessages, setContactMessageStatus } from '../api/contact';
import { formatCurrency, formatDate, formatDateTime } from '../utils/priceCalc';
import { toFriendlyMessage } from '../utils/errors';

const msg = (e) => (typeof e === 'string' ? e : toFriendlyMessage(e));
const hoursSince = (d) => (Date.now() - new Date(d).getTime()) / 3600000;

/* ------------------------------ bar chart ------------------------------ */
function BarChart({ data, height = 180 }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  const palette = [colors.yellow, colors.pink, colors.blue, colors.green, colors.orange, colors.purple];
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height }}>
      {data.map((d, i) => (
        <View key={d.label} style={{ flex: 1, height: '100%', justifyContent: 'flex-end', alignItems: 'center' }}>
          <Text bold size={12}>{d.value}</Text>
          <FadeIn from={0} delay={i * 80} style={{ width: '100%', maxWidth: 56, height: `${Math.max((d.value / max) * 100, 2)}%`, maxHeight: height - 44, backgroundColor: palette[i % palette.length], borderWidth: 2, borderColor: colors.line, marginTop: 4 }}><View /></FadeIn>
          <Text size={10} numberOfLines={1} style={{ marginTop: 4, textAlign: 'center' }}>{d.label}</Text>
        </View>
      ))}
    </View>
  );
}

/* ------------------------------ Admin home (menu + overview) ------------------------------ */
const SECTIONS = [
  { to: 'AdminReservations', label: 'Reservations', icon: 'bookings', c: colors.white },
  { to: 'AdminVendors', label: 'Vendors', icon: 'user', c: colors.white, badge: 'pending' },
  { to: 'AdminMarketplace', label: 'Marketplace', icon: 'requests', c: colors.white },
  { to: 'AdminEvents', label: 'Events', icon: 'calendar', c: colors.white },
  { to: 'AdminServices', label: 'Services', icon: 'all', c: colors.white },
  { to: 'AdminUsers', label: 'Users', icon: 'shield', c: colors.white },
  { to: 'AdminSchedule', label: 'Schedule', icon: 'calendar', c: colors.white },
  { to: 'AdminInbox', label: 'Inbox', icon: 'chat', c: colors.white, badge: 'contact' },
  { to: 'MyBookings', label: 'My bookings', icon: 'bookings', c: colors.white },
  { to: 'MyServiceBookings', label: 'My requests', icon: 'requests', c: colors.white },
];

export function AdminHome({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [pending, setPending] = useState([]);
  const [approved, setApproved] = useState([]);
  const [events, setEvents] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [serviceBookings, setServiceBookings] = useState([]);
  const [contactNew, setContactNew] = useState(0);

  const load = useCallback(() => {
    listAllServiceBookings().then(setServiceBookings).catch(() => {});
    listContactMessages().then((l) => setContactNew(l.filter((m) => m.status === 'new').length)).catch(() => {});
    Promise.all([listPendingVendors(), listApprovedVendors(), listEvents(), listAllReservations()])
      .then(([p, a, e, r]) => { setPending(p); setApproved(a); setEvents(e); setReservations(r); })
      .catch((e) => setError(msg(e))).finally(() => setLoading(false));
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const overdueCount = pending.filter((v) => hoursSince(v.createdAt) > 24).length;
  const revenue = reservations.reduce((s, r) => s + (r.totalPrice || 0), 0);
  const categoryData = VENDOR_CATEGORIES.map((c) => ({ label: c.label.split(' ')[0], value: approved.filter((v) => getOfferings(v).some((o) => o.category === c.key)).length })).filter((d) => d.value > 0);
  const badge = (k) => (k === 'pending' ? pending.length : k === 'contact' ? contactNew : 0);

  const Stat = ({ label, value, to, bg = colors.white }) => (
    <Pop style={{ width: '48%' }}>
      <Brut bg={bg} offset={4} onPress={to ? () => navigation.navigate(to) : undefined} style={{ marginBottom: 4 }} contentStyle={{ padding: 12 }}>
        <Text bold size={10} style={{ textTransform: 'uppercase' }}>{label}</Text>
        <Text bold size={24} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      </Brut>
    </Pop>
  );

  return (
    <Screen app tabs eyebrow="Admin" title="Dashboard" onRefresh={load} refreshing={loading}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
        {SECTIONS.map((s, i) => (
          <FadeIn key={s.to} delay={i * 40} style={{ width: '48%' }}>
            <Brut bg={s.c} offset={4} onPress={() => navigation.navigate(s.to)} testID={`admin-${s.to}`} style={{ marginBottom: 4 }} contentStyle={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Icon name={s.icon} size={20} />
              <Text bold size={14} style={{ flex: 1 }}>{s.label}</Text>
              {badge(s.badge) > 0 ? <View style={{ minWidth: 22, height: 22, paddingHorizontal: 5, borderRadius: 11, backgroundColor: colors.red, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }}><Text bold size={11} color={colors.white}>{badge(s.badge)}</Text></View> : null}
            </Brut>
          </FadeIn>
        ))}
      </View>

      {loading ? <Spinner label="Loading overview…" /> : null}
      <ErrorMessage message={error} />
      {!loading && !error ? (
        <>
          <Card onPress={() => navigation.navigate('AdminVendors')} bg={pending.length > 0 ? colors.pink : colors.white} style={{ marginBottom: 16 }} testID="vendor-approvals-card">
            <Text bold size={11} style={{ textTransform: 'uppercase', letterSpacing: 1 }}>Vendor approvals</Text>
            <Text bold size={22} style={{ marginTop: 4 }}>{pending.length === 0 ? 'No pending requests' : `${pending.length} vendor${pending.length === 1 ? '' : 's'} waiting for review`}</Text>
            {overdueCount > 0 ? <Text bold color={colors.red} style={{ marginTop: 4 }}>{overdueCount} past the 24-hour review window</Text> : null}
            <Text bold style={{ marginTop: 8 }}>Review now →</Text>
          </Card>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
            <Stat label="Active vendors" value={approved.length} bg={colors.white} />
            <Stat label="Events listed" value={events.length} to="AdminEvents" bg={colors.white} />
            <Stat label="Total reservations" value={reservations.length} bg={colors.white} />
            <Stat label="Reservation revenue" value={formatCurrency(revenue)} bg={colors.white} />
          </View>
          <Text bold size={12} color={colors.muted} style={{ textTransform: 'uppercase', letterSpacing: 1, marginTop: 20, marginBottom: 10 }}>Marketplace</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 }}>
            <Stat label="Vendor bookings" value={serviceBookings.length} to="AdminMarketplace" />
            <Stat label="Awaiting vendors" value={serviceBookings.filter((b) => b.status === 'pending').length} to="AdminMarketplace" />
            <Stat label="Completed jobs" value={serviceBookings.filter((b) => b.status === 'completed').length} to="AdminMarketplace" />
            <Stat label="New contact messages" value={contactNew} to="AdminInbox" />
          </View>
          <Card style={{ marginTop: 20 }}>
            <H3>Approved vendors by category</H3>
            <Muted style={{ marginBottom: 14 }}>Where your vendor base is concentrated right now.</Muted>
            {categoryData.length === 0 ? <Muted>No approved vendors yet.</Muted> : <BarChart data={categoryData} />}
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

/* ------------------------------ Reservations ------------------------------ */
export function AdminReservations() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const toast = useToast();
  const load = useCallback(async () => {
    setLoading(true);
    try { setReservations(await listAllReservations()); } catch (err) { setError(msg(err)); } finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const filtered = useMemo(() => reservations.filter((r) => {
    if (filter !== 'all' && r.status !== filter) return false;
    if (dateFilter && new Date(r.eventDate).toISOString().slice(0, 10) !== dateFilter) return false;
    return true;
  }), [reservations, filter, dateFilter]);
  async function updateStatus(id, status) {
    setUpdatingId(id);
    try { await setReservationStatus(id, status); await load(); toast.success(`Reservation marked ${status}.`); }
    catch (err) { setError(msg(err)); toast.error('Could not update this reservation.'); }
    finally { setUpdatingId(null); }
  }
  return (
    <Screen back title="Reservations" eyebrow="Admin" onRefresh={load} refreshing={loading}>
      <Segmented options={['all', 'pending', 'confirmed', 'cancelled'].map((f) => ({ value: f, label: f[0].toUpperCase() + f.slice(1) }))} value={filter} onChange={setFilter} />
      <DatePicker label="Filter by event date" value={dateFilter} onChange={setDateFilter} placeholder="Any date" testID="res-date" />
      {dateFilter ? <Pressable onPress={() => setDateFilter('')} style={{ marginTop: -8, marginBottom: 14 }}><Text semi size={13}>Clear date ✕</Text></Pressable> : null}
      {loading && reservations.length === 0 ? <Spinner label="Loading reservations…" /> : null}
      <ErrorMessage message={error} />
      {!loading && filtered.length === 0 ? <Empty emoji="🗂" title="No reservations match these filters." /> : null}
      {filtered.map((r, i) => (
        <FadeIn key={r.id} delay={Math.min(i, 6) * 40}>
          <Card style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flex: 1 }}><H3>{r.eventName}</H3><Muted>{formatDateTime(r.eventDate)}</Muted></View>
              <StatusBadge status={r.status} />
            </View>
            <Text bold size={18} style={{ marginTop: 8 }}>{formatCurrency(r.totalPrice)}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
              {r.status !== 'confirmed' ? <Button small variant="green" title="Confirm" disabled={updatingId === r.id} onPress={() => updateStatus(r.id, 'confirmed')} testID={`confirm-${r.id}`} /> : null}
              {r.status !== 'cancelled' ? <Button small variant="danger" title="Cancel" disabled={updatingId === r.id} onPress={() => updateStatus(r.id, 'cancelled')} testID={`cancel-${r.id}`} /> : null}
            </View>
          </Card>
        </FadeIn>
      ))}
    </Screen>
  );
}

/* ------------------------------ Vendor approvals ------------------------------ */
export function AdminVendors() {
  const [tab, setTab] = useState('pending');
  const [pending, setPending] = useState([]);
  const [approved, setApproved] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const load = useCallback(() => {
    setLoading(true);
    Promise.all([listPendingVendors(), listApprovedVendors()]).then(([p, a]) => { setPending(p); setApproved(a); }).catch((e) => setError(msg(e))).finally(() => setLoading(false));
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return (
    <Screen back eyebrow="Admin" title="Vendors" onRefresh={load} refreshing={loading}>
      <Segmented options={[{ value: 'pending', label: `Pending (${pending.length})` }, { value: 'approved', label: `Approved (${approved.length})` }]} value={tab} onChange={setTab} />
      {loading && pending.length + approved.length === 0 ? <Spinner label="Loading vendors…" /> : null}
      <ErrorMessage message={error} />
      {tab === 'pending' ? (
        <>
          {!loading && pending.length === 0 ? <Empty emoji="✅" title="No pending applications." /> : null}
          {pending.map((v) => <PendingCard key={v.id} vendor={v} onDone={load} />)}
        </>
      ) : (
        <>
          {!loading && approved.length === 0 ? <Empty emoji="🏪" title="No approved vendors yet." /> : null}
          {approved.map((v) => <ApprovedCard key={v.id} vendor={v} onDone={load} />)}
        </>
      )}
    </Screen>
  );
}
function PendingCard({ vendor, onDone }) {
  const [showReject, setShowReject] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const toast = useToast();
  const hours = hoursSince(vendor.createdAt);
  const overdue = hours > 24;
  async function approve() {
    setBusy(true);
    try { await approveVendor(vendor.id); onDone(); toast.success(`${vendor.businessName} approved and is now live.`); }
    catch (err) { setError(msg(err)); toast.error('Could not approve this vendor.'); } finally { setBusy(false); }
  }
  async function reject() {
    if (!feedback.trim()) return;
    setBusy(true);
    try { await rejectVendor(vendor.id, feedback); onDone(); toast.success(`${vendor.businessName} rejected.`); }
    catch (err) { setError(msg(err)); toast.error('Could not reject this vendor.'); } finally { setBusy(false); }
  }
  return (
    <Card style={{ marginBottom: 12 }}>
      <H3>{vendor.businessName}</H3>
      <Badge bg={overdue ? colors.red : colors.grey} color={overdue ? colors.white : colors.ink} style={{ marginVertical: 6 }}>{overdue ? `${Math.floor(hours)}h — past 24h SLA` : `Waiting ${Math.floor(hours)}h of 24h`}</Badge>
      {getOfferings(vendor).map((o) => <Text key={o.category} size={13} color={colors.muted}>• {categoryLabel(o.category)} — {formatCurrency(o.rate)} / {o.rateUnit}</Text>)}
      {vendor.description ? <Muted style={{ marginTop: 6 }}>{vendor.description}</Muted> : null}
      <ErrorMessage message={error} />
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
        <Button small variant="green" title="Approve" disabled={busy} onPress={approve} testID={`approve-${vendor.id}`} />
        <Button small variant="light" title="Reject" disabled={busy} onPress={() => setShowReject((s) => !s)} testID={`reject-${vendor.id}`} />
      </View>
      {showReject ? (
        <View style={{ marginTop: 12 }}>
          <Field value={feedback} onChangeText={setFeedback} placeholder="Reason for rejecting (shown to the vendor)" testID="reject-reason" />
          <Button small variant="danger" title="Send rejection" disabled={busy || !feedback.trim()} onPress={reject} testID="send-rejection" />
        </View>
      ) : null}
    </Card>
  );
}
function ApprovedCard({ vendor, onDone }) {
  const [showRemove, setShowRemove] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const toast = useToast();
  async function remove() {
    if (!feedback.trim()) return;
    setBusy(true);
    try { await removeVendor(vendor.id, feedback); onDone(); toast.success(`${vendor.businessName} removed.`); }
    catch (err) { setError(msg(err)); toast.error('Could not remove this vendor.'); } finally { setBusy(false); }
  }
  return (
    <Card style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <H3>{vendor.businessName}</H3>
          {getOfferings(vendor).map((o) => <Text key={o.category} size={13} color={colors.muted}>• {categoryLabel(o.category)} — {formatCurrency(o.rate)} / {o.rateUnit}</Text>)}
          <View style={{ marginTop: 6 }}><StarRating value={vendor.ratingAvg} count={vendor.ratingCount} size={13} /></View>
        </View>
        <Button small variant="danger" title="Remove" onPress={() => setShowRemove((s) => !s)} testID={`remove-${vendor.id}`} />
      </View>
      <ErrorMessage message={error} />
      {showRemove ? (
        <View style={{ marginTop: 12 }}>
          <Field value={feedback} onChangeText={setFeedback} placeholder="Reason for removal (kept on record)" />
          <Button small variant="dark" title="Confirm removal" disabled={busy || !feedback.trim()} onPress={remove} />
        </View>
      ) : null}
    </Card>
  );
}

/* ------------------------------ Marketplace bookings ------------------------------ */
export function AdminMarketplace({ navigation }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');
  const [query, setQuery] = useState('');
  const load = useCallback(() => { listAllServiceBookings().then(setBookings).catch((e) => setError(msg(e))).finally(() => setLoading(false)); }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter((b) => {
      if (filter !== 'all' && b.status !== filter) return false;
      if (!q) return true;
      return b.customerName?.toLowerCase().includes(q) || b.vendorId?.businessName?.toLowerCase().includes(q);
    });
  }, [bookings, filter, query]);
  const counts = useMemo(() => { const c = { all: bookings.length }; for (const b of bookings) c[b.status] = (c[b.status] || 0) + 1; return c; }, [bookings]);
  const Stat = ({ label, value, hint, bg }) => (
    <Brut bg={bg} offset={4} style={{ marginBottom: 6 }} contentStyle={{ padding: 12 }}>
      <Text bold size={11} style={{ textTransform: 'uppercase' }}>{label}</Text><Text bold size={26}>{value}</Text><Text size={11}>{hint}</Text>
    </Brut>
  );
  return (
    <Screen back eyebrow="Admin" title="Marketplace bookings" onRefresh={load} refreshing={loading}>
      <Stat label="Booking requests" value={bookings.length} hint="All time, every status" bg={colors.white} />
      <Stat label="Waiting on vendors" value={counts.pending || 0} hint="Not yet accepted or declined" bg={colors.white} />
      <Stat label="Completed jobs" value={counts.completed || 0} hint="Marked done by the vendor" bg={colors.white} />
      <Stat label="Booked value" value={formatCurrency(bookings.filter((b) => ['accepted', 'completed'].includes(b.status)).reduce((s, b) => s + (b.totalAmount || 0), 0))} hint="Total of accepted + completed bills" bg={colors.white} />
      <View style={{ height: 8 }} />
      <Segmented options={['all', 'pending', 'accepted', 'completed', 'rejected', 'cancelled'].map((f) => ({ value: f, label: `${f[0].toUpperCase() + f.slice(1)}${counts[f] ? ` (${counts[f]})` : ''}` }))} value={filter} onChange={setFilter} />
      <Field value={query} onChangeText={setQuery} placeholder="Search customer or vendor" testID="mkt-search" />
      {loading && bookings.length === 0 ? <Spinner label="Loading bookings…" /> : null}
      <ErrorMessage message={error} />
      {!loading && filtered.length === 0 ? <Empty emoji="🗂" title="No bookings match these filters." /> : null}
      {filtered.map((b, i) => (
        <FadeIn key={b.id} delay={Math.min(i, 6) * 40}>
          <Card style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flex: 1 }}>
                <H3>{b.vendorId?.businessName || 'Removed vendor'}</H3>
                <Muted>{bookingServicesLabel(b)}</Muted>
                <Text style={{ marginTop: 4 }}>Customer: <Text bold>{b.customerName}</Text></Text>
                <Muted>{formatDate(b.eventDate)}</Muted>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <StatusBadge status={b.status} />
                {b.totalAmount !== undefined && b.totalAmount !== null ? <Text bold size={15}>{formatCurrency(b.totalAmount)}</Text> : null}
                {b.status === 'cancelled' && b.cancelledBy ? <Text size={11} color={colors.muted}>by {b.cancelledBy}</Text> : null}
                {b.appeal ? <Text size={11} bold>Appeal {b.appeal.status}</Text> : null}
              </View>
            </View>
            <Button small variant="light" title="Read chat" icon="chat" onPress={() => navigation.navigate('Chat', { bookingId: b.id })} style={{ marginTop: 10 }} testID={`readchat-${b.id}`} />
          </Card>
        </FadeIn>
      ))}
    </Screen>
  );
}

/* ------------------------------ Events CRUD ------------------------------ */
const emptyEvent = { name: '', description: '', date: '', time: '18:00', location: '', capacity: '', price: '', imageUrl: '' };
const pad = (n) => String(n).padStart(2, '0');
function splitLocal(value) {
  if (!value) return { date: '', time: '18:00' };
  const d = new Date(value);
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}
export function AdminEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(emptyEvent);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showPast, setShowPast] = useState(false);
  const toast = useToast();
  const load = useCallback(async () => {
    setLoading(true);
    try { setEvents(await listEvents()); } catch (err) { setError(msg(err)); } finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  function startEdit(ev) {
    setEditingId(ev.id); setError(null);
    const { date, time } = splitLocal(ev.date);
    setForm({ name: ev.name || '', description: ev.description || '', date, time, location: ev.location || '', capacity: String(ev.capacity ?? ''), price: String(ev.price ?? ''), imageUrl: ev.imageUrl || '' });
  }
  const resetForm = () => { setEditingId(null); setForm(emptyEvent); };
  async function handleImage() {
    setUploading(true);
    try { const [url] = await pickAndUpload(1); if (url) update('imageUrl', toImageUrl(url)); }
    catch (err) { toast.error(err.message || 'Image upload failed.'); } finally { setUploading(false); }
  }
  async function submit() {
    setError(null);
    if (!form.name.trim() || !form.date || !form.location.trim() || !form.capacity || form.price === '') { setError('Please fill in the name, date, location, capacity and price.'); return; }
    if (!/^\d{1,2}:\d{2}$/.test(form.time)) { setError('Time must look like 18:30.'); return; }
    setSaving(true);
    try {
      const { time, date, ...rest } = form;
      const payload = { ...rest, date: new Date(`${date}T${time.padStart(5, '0')}`).toISOString(), capacity: Number(form.capacity), price: Number(form.price) };
      if (editingId) { await updateEvent(editingId, payload); toast.success(`"${payload.name}" updated.`); }
      else { await createEvent(payload); toast.success(`"${payload.name}" is now open for booking.`); }
      resetForm(); await load();
    } catch (err) { setError(msg(err)); toast.error('Could not save this event.'); } finally { setSaving(false); }
  }
  async function handleDelete(ev) {
    if (!(await confirmAsync(`Delete "${ev.name}"? This can't be undone.`))) return;
    try { await deleteEvent(ev.id); if (editingId === ev.id) resetForm(); await load(); toast.success(`"${ev.name}" deleted.`); }
    catch (err) { toast.error(err.message || 'Could not delete this event.'); }
  }
  const now = new Date();
  const upcoming = events.filter((e) => new Date(e.date) >= now);
  const past = events.filter((e) => new Date(e.date) < now).reverse();
  const visible = showPast ? past : upcoming;
  return (
    <Screen back eyebrow="Admin" title="Events" onRefresh={load} refreshing={loading}>
      <Card bg={editingId ? colors.yellow : colors.white} style={{ marginBottom: 18 }}>
        <H3 style={{ marginBottom: 12 }}>{editingId ? 'Edit event' : 'Add event'}</H3>
        <Field label="Name" value={form.name} onChangeText={(v) => update('name', v)} placeholder="e.g. Ayesha & Bilal — Walima" testID="ev-name" />
        <Field label="Description" value={form.description} onChangeText={(v) => update('description', v)} multiline testID="ev-desc" />
        <DatePicker label="Date" value={form.date} onChange={(v) => update('date', v)} testID="ev-date" />
        <Field label="Time (24h, e.g. 18:30)" value={form.time} onChangeText={(v) => update('time', v)} keyboardType="numbers-and-punctuation" maxLength={5} testID="ev-time" />
        <Field label="Venue / location" value={form.location} onChangeText={(v) => update('location', v)} placeholder="e.g. Grand Marquee, Kotli" testID="ev-loc" />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Field label="Capacity" value={String(form.capacity)} onChangeText={(v) => update('capacity', v.replace(/\D/g, ''))} keyboardType="number-pad" style={{ flex: 1 }} testID="ev-cap" />
          <Field label="Base price (Rs.)" value={String(form.price)} onChangeText={(v) => update('price', v.replace(/[^0-9.]/g, ''))} keyboardType="numeric" style={{ flex: 1 }} testID="ev-price" />
        </View>
        <Text bold size={13} style={{ marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.8 }}>Cover image (optional)</Text>
        {form.imageUrl ? (
          <View style={{ marginBottom: 14 }}>
            <Image source={{ uri: toImageUrl(form.imageUrl) }} style={{ width: '100%', aspectRatio: 16 / 9, borderWidth: border, borderColor: colors.line, borderRadius: 8 }} />
            <Button small variant="danger" title="Remove" onPress={() => update('imageUrl', '')} style={{ marginTop: 8 }} />
          </View>
        ) : (
          <Pressable onPress={handleImage} disabled={uploading} style={{ marginBottom: 14 }} testID="ev-upload">
            <View style={{ aspectRatio: 16 / 9, borderWidth: border, borderStyle: 'dashed', borderColor: colors.line, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white }}>
              <Text bold>{uploading ? 'Uploading…' : '+ Upload a photo'}</Text>
            </View>
          </Pressable>
        )}
        <ErrorMessage message={error} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button title={saving ? 'Saving…' : editingId ? 'Save changes' : 'Add event'} loading={saving} disabled={uploading} onPress={submit} testID="ev-save" />
          {editingId ? <Button title="Cancel" variant="light" onPress={resetForm} /> : null}
        </View>
      </Card>

      <Segmented options={[{ value: 'up', label: `Upcoming (${upcoming.length})` }, { value: 'past', label: `Past (${past.length})` }]} value={showPast ? 'past' : 'up'} onChange={(v) => setShowPast(v === 'past')} />
      {loading && events.length === 0 ? <Spinner label="Loading events…" /> : null}
      {!loading && visible.length === 0 ? <Empty emoji="📅" title={showPast ? 'No past events.' : 'No upcoming events.'} body={showPast ? undefined : 'Add one and customers can start reserving it.'} /> : null}
      {visible.map((ev, i) => {
        const filled = ev.capacity ? Math.round(((ev.reservedCount || 0) / ev.capacity) * 100) : 0;
        return (
          <FadeIn key={ev.id} delay={Math.min(i, 6) * 40}>
            <Card bg={editingId === ev.id ? colors.yellow : colors.white} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <Photo uri={ev.imageUrl} style={{ width: 76, height: 76, borderWidth: thin, borderColor: colors.line, borderRadius: 8 }} bg={colors.white} fallback={<Text bold size={26}>{ev.name?.charAt(0)}</Text>} />
                <View style={{ flex: 1 }}>
                  <Text bold size={16} numberOfLines={1}>{ev.name}</Text>
                  <Muted style={{ fontSize: 12 }}>{formatDateTime(ev.date)} · {ev.location}</Muted>
                  <View style={{ height: 8, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.line, marginTop: 6 }}><View style={{ height: '100%', width: `${Math.min(100, filled)}%`, backgroundColor: colors.green }} /></View>
                  <Text size={12} style={{ marginTop: 3 }}>{ev.reservedCount || 0} / {ev.capacity} reserved</Text>
                  <Text bold>{formatCurrency(ev.price)}</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
                <Button small variant="light" title="Edit" onPress={() => startEdit(ev)} testID={`edit-${ev.id}`} />
                <Button small variant="danger" title="Delete" onPress={() => handleDelete(ev)} testID={`delete-${ev.id}`} />
              </View>
            </Card>
          </FadeIn>
        );
      })}
    </Screen>
  );
}

/* ------------------------------ Services CRUD ------------------------------ */
const emptyService = { category: SERVICE_CATEGORIES[0].key, name: '', description: '', price: '', imageUrl: '' };
export function AdminServices() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [form, setForm] = useState(emptyService);
  const [editingId, setEditingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const load = useCallback(async () => {
    setLoading(true);
    try { setServices(await listServices(false)); } catch (err) { setError(msg(err)); } finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const startEdit = (s) => { setEditingId(s.id); setForm({ category: s.category, name: s.name, description: s.description || '', price: String(s.price), imageUrl: s.imageUrl || '' }); };
  const resetForm = () => { setEditingId(null); setForm(emptyService); };
  async function submit() {
    setError(null);
    if (!form.name.trim() || form.price === '') { setError('Please enter a name and a price.'); return; }
    setSaving(true);
    try {
      const payload = { ...form, price: Number(form.price) };
      if (editingId) { await updateService(editingId, payload); toast.success(`"${payload.name}" updated.`); }
      else { await createService(payload); toast.success(`"${payload.name}" added.`); }
      resetForm(); await load();
    } catch (err) { setError(msg(err)); toast.error('Could not save this service.'); } finally { setSaving(false); }
  }
  async function toggleActive(s) {
    try { const nowActive = s.active === false; await updateService(s.id, { active: nowActive }); await load(); toast.success(`"${s.name}" ${nowActive ? 'activated' : 'deactivated'}.`); }
    catch (err) { setError(msg(err)); toast.error('Could not update this service.'); }
  }
  async function handleDelete(s) {
    if (!(await confirmAsync(`Delete "${s.name}"? Past reservations keep their own copy of this service.`))) return;
    try { await deleteService(s.id); await load(); toast.success(`"${s.name}" deleted.`); }
    catch (err) { setError(msg(err)); toast.error('Could not delete this service.'); }
  }
  return (
    <Screen back eyebrow="Admin" title="Services" onRefresh={load} refreshing={loading}>
      <Card bg={editingId ? colors.yellow : colors.white} style={{ marginBottom: 18 }}>
        <H3 style={{ marginBottom: 12 }}>{editingId ? 'Edit service' : 'Add service'}</H3>
        <Picker label="Category" options={SERVICE_CATEGORIES.map((c) => ({ value: c.key, label: c.label }))} value={form.category} onChange={(v) => setForm({ ...form, category: v })} />
        <Field label="Name" value={form.name} onChangeText={(v) => setForm({ ...form, name: v })} testID="svc-name" />
        <Field label="Description" value={form.description} onChangeText={(v) => setForm({ ...form, description: v })} multiline />
        <Field label="Price (Rs.)" value={String(form.price)} onChangeText={(v) => setForm({ ...form, price: v.replace(/[^0-9.]/g, '') })} keyboardType="numeric" testID="svc-price" />
        <Field label="Image URL (optional)" value={form.imageUrl} onChangeText={(v) => setForm({ ...form, imageUrl: v })} autoCapitalize="none" />
        <ErrorMessage message={error} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Button title={saving ? 'Saving…' : editingId ? 'Save changes' : 'Add service'} loading={saving} onPress={submit} testID="svc-save" />
          {editingId ? <Button title="Cancel" variant="light" onPress={resetForm} /> : null}
        </View>
      </Card>
      {loading && services.length === 0 ? <Spinner label="Loading services…" /> : null}
      {SERVICE_CATEGORIES.map((cat) => {
        const items = services.filter((s) => s.category === cat.key);
        if (!items.length) return null;
        return (
          <View key={cat.key} style={{ marginBottom: 10 }}>
            <Badge bg={categoryColor[cat.key]} style={{ marginBottom: 8 }}>{cat.label}</Badge>
            {items.map((s) => (
              <Card key={s.id} style={{ marginBottom: 8, opacity: s.active === false ? 0.55 : 1 }} pad={12}>
                <Text bold>{s.name}</Text>
                <Muted style={{ fontSize: 12 }}>{formatCurrency(s.price)} · {cat.unit}</Muted>
                <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                  <Button small variant="light" title={s.active === false ? 'Activate' : 'Deactivate'} onPress={() => toggleActive(s)} />
                  <Button small variant="primary" title="Edit" onPress={() => startEdit(s)} testID={`edit-${s.id}`} />
                  <Button small variant="danger" title="Delete" onPress={() => handleDelete(s)} testID={`delete-${s.id}`} />
                </View>
              </Card>
            ))}
          </View>
        );
      })}
      {!loading && services.length === 0 ? <Empty emoji="🧩" title="No services yet. Add the first one." /> : null}
    </Screen>
  );
}

/* ------------------------------ Users ------------------------------ */
export function AdminUsers() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const toast = useToast();
  const load = useCallback(async () => {
    setLoading(true);
    try { setUsers(await listUsers()); } catch (err) { setError(msg(err)); } finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  async function handleDelete(u) {
    if (!(await confirmAsync(`Delete ${u.name}'s account? This cannot be undone.`))) return;
    setDeletingId(u.id); setError(null);
    try { await deleteUser(u.id); await load(); toast.success(`${u.name}'s account deleted.`); }
    catch (err) { setError(msg(err)); toast.error('Could not delete this account.'); } finally { setDeletingId(null); }
  }
  return (
    <Screen back eyebrow="Admin" title="Users" onRefresh={load} refreshing={loading}>
      {loading && users.length === 0 ? <Spinner label="Loading users…" /> : null}
      <ErrorMessage message={error} />
      {users.map((u, i) => (
        <FadeIn key={u.id} delay={Math.min(i, 6) * 40}>
          <Card style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <View style={{ flex: 1 }}><H3>{u.name}</H3><Muted>{u.email}</Muted><Muted>{u.phone}</Muted></View>
              <Badge bg={u.role === 'admin' ? colors.purple : u.role === 'vendor' ? colors.green : colors.blue} color={u.role === 'customer' ? colors.white : colors.ink}>{u.role}</Badge>
            </View>
            {u.role !== 'admin' ? <Button small variant="danger" title={deletingId === u.id ? 'Deleting…' : 'Delete'} disabled={deletingId === u.id} onPress={() => handleDelete(u)} style={{ marginTop: 10 }} testID={`deluser-${u.id}`} /> : null}
          </Card>
        </FadeIn>
      ))}
      {!loading && users.length === 0 ? <Empty emoji="👥" title="No registered users yet." /> : null}
    </Screen>
  );
}

/* ------------------------------ Schedule ------------------------------ */
export function AdminSchedule() {
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const load = useCallback(() => { getConfirmedSchedule().then(setGroups).catch((e) => setError(msg(e))).finally(() => setLoading(false)); }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return (
    <Screen back eyebrow="Admin" title="Schedule" onRefresh={load} refreshing={loading}>
      {loading ? <Spinner label="Loading schedule…" /> : null}
      <ErrorMessage message={error} />
      {!loading && groups.length === 0 && !error ? <Empty emoji="🗓" title="No confirmed reservations yet." /> : null}
      {groups.map((g, i) => (
        <FadeIn key={g.eventId} delay={Math.min(i, 6) * 50}>
          <Card style={{ marginBottom: 12 }}>
            <H2>{g.eventName}</H2>
            <Muted style={{ marginBottom: 10 }}>{formatDateTime(g.eventDate)}</Muted>
            {g.reservations.map((r) => (
              <View key={r.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8, borderTopWidth: thin, borderColor: colors.line }}>
                <Text>{r.services?.length || 0} service{r.services?.length === 1 ? '' : 's'} booked</Text>
                <Text bold>{formatCurrency(r.totalPrice)}</Text>
              </View>
            ))}
            <Muted style={{ marginTop: 8, fontSize: 12 }}>{g.reservations.length} confirmed reservation(s)</Muted>
          </Card>
        </FadeIn>
      ))}
    </Screen>
  );
}

/* ------------------------------ Contact inbox ------------------------------ */
export function AdminInbox() {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('new');
  const [busyId, setBusyId] = useState(null);
  const toast = useToast();
  const load = useCallback(() => { listContactMessages().then(setMessages).catch((e) => setError(msg(e))).finally(() => setLoading(false)); }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  const visible = useMemo(() => messages.filter((m) => filter === 'all' || m.status === filter), [messages, filter]);
  const newCount = messages.filter((m) => m.status === 'new').length;
  async function setStatus(m, status) {
    setBusyId(m.id);
    try { const u = await setContactMessageStatus(m.id, status); setMessages((l) => l.map((x) => (x.id === m.id ? { ...x, status: u.status } : x))); toast.success(status === 'resolved' ? 'Marked as resolved.' : 'Moved back to new.'); }
    catch (err) { toast.error(err.message || 'Could not update this message.'); } finally { setBusyId(null); }
  }
  return (
    <Screen back eyebrow="Admin" title="Inbox" onRefresh={load} refreshing={loading}>
      <Segmented options={[{ value: 'new', label: `New (${newCount})` }, { value: 'resolved', label: 'Resolved' }, { value: 'all', label: 'All' }]} value={filter} onChange={setFilter} />
      {loading ? <Spinner label="Loading messages…" /> : null}
      <ErrorMessage message={error} />
      {!loading && visible.length === 0 ? <Empty emoji="📭" title={filter === 'new' ? 'No new messages.' : 'No messages here.'} body={filter === 'new' ? 'Anything sent from the Contact page shows up here.' : undefined} /> : null}
      {visible.map((m, i) => (
        <FadeIn key={m.id} delay={Math.min(i, 6) * 40}>
          <Card bg={m.status === 'new' ? '#E4E4E4' : colors.white} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text bold size={16} style={{ flex: 1 }}>{m.subject || 'No subject'}</Text>
              <Text size={11} color={colors.muted}>{formatDateTime(m.createdAt)}</Text>
            </View>
            <Muted>{m.name} &lt;{m.email}&gt;</Muted>
            <Text style={{ marginTop: 10, lineHeight: 21 }}>{m.message}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              <Button small variant="light" title="Reply by email" onPress={() => openUrl(`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject || 'Your message to RMS'}`)}`)} />
              {m.status === 'new'
                ? <Button small variant="green" title="Mark resolved" disabled={busyId === m.id} onPress={() => setStatus(m, 'resolved')} testID={`resolve-${m.id}`} />
                : <Button small variant="light" title="Move back to new" disabled={busyId === m.id} onPress={() => setStatus(m, 'new')} />}
            </View>
          </Card>
        </FadeIn>
      ))}
    </Screen>
  );
}
