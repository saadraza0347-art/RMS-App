import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Pressable } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useFocusEffect } from '@react-navigation/native';
import { colors, border, thin, categoryColor } from '../theme';
import { Text, H2, H3, Muted, Field, Button, Brut, Badge, FadeIn, Pop, Spinner, ErrorMessage, Card, Empty, StatusBadge, StarRating, Segmented, Picker } from '../components/ui';
import Icon from '../components/Icon';
import { Screen, useToast, useLayout } from '../components/shell';
import { ImageUploader, LocationMap, AvailabilityCalendar, toDayKey, BillSummary } from '../components/cards';
import {
  getMyVendorProfile, submitVendorProfile, incomingServiceBookings, acceptServiceBooking, rejectServiceBooking, completeServiceBooking,
  listVendorReviews, saveAvailability, getOfferings, categoryLabel, vendorCancelServiceBooking, declineServiceAppeal, VENDOR_CATEGORIES, bookingItems, bookingServicesLabel,
} from '../api/marketplace';
import { useGeolocation, geocodeAddress, reverseGeocode } from '../utils/location';
import { formatCurrency, formatDate } from '../utils/priceCalc';
import { useAuth } from '../context/AuthContext';
import { WEB_URL } from '../config';
import { toFriendlyMessage } from '../utils/errors';

const msg = (e) => (typeof e === 'string' ? e : toFriendlyMessage(e));
const TABS = [
  { value: 'profile', label: 'My services' },
  { value: 'overview', label: 'Overview' },
  { value: 'bookings', label: 'Booking requests' },
  { value: 'availability', label: 'Availability' },
  { value: 'reviews', label: 'Reviews' },
];
const STATUS_META = {
  pending: { label: 'Pending review', bg: colors.yellow, fg: colors.ink },
  approved: { label: 'Approved & live', bg: colors.green, fg: colors.ink },
  rejected: { label: 'Changes needed', bg: colors.red, fg: colors.white },
};
const UNITS = [
  { value: 'flat', label: 'Flat rate' }, { value: 'per guest', label: 'Per guest' }, { value: 'per hour', label: 'Per hour' },
  { value: 'per vehicle', label: 'Per vehicle' }, { value: 'per package', label: 'Per package' },
];

const STATUS_DOT = { pending: '#F59E0B', approved: '#22C55E', rejected: '#EF4444' };
function VendorHero({ vendor, st, navigation }) {
  const L = useLayout();
  const initial = (vendor.businessName || '?').trim().charAt(0).toUpperCase();
  const offerings = getOfferings(vendor);
  return (
    <FadeIn>
      <View style={{ backgroundColor: colors.ink, borderRadius: 20, padding: L.wide ? 28 : 20, marginBottom: 18, overflow: 'hidden', boxShadow: '0 12px 32px rgba(17,17,19,0.22)' }}>
        <View style={{ position: 'absolute', right: -60, top: -60, width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(255,255,255,0.05)' }} />
        <View style={{ position: 'absolute', right: 60, bottom: -90, width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(255,255,255,0.04)' }} />
        <View style={{ flexDirection: L.wide ? 'row' : 'column', alignItems: L.wide ? 'center' : 'flex-start', justifyContent: 'space-between', gap: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, flex: 1 }}>
            <View style={{ width: L.wide ? 64 : 54, height: L.wide ? 64 : 54, borderRadius: 18, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' }}>
              <Text bold size={26}>{initial}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text semi size={12} color="#A1A1AA" style={{ textTransform: 'uppercase', letterSpacing: 1.4 }}>Vendor dashboard</Text>
              <Text bold size={L.wide ? 30 : 24} color={colors.white} style={{ letterSpacing: -0.6, marginTop: 2 }} numberOfLines={2}>{vendor.businessName}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 8 }}>
                {st ? (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: 'rgba(255,255,255,0.10)', borderRadius: 999, paddingHorizontal: 11, paddingVertical: 5 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: STATUS_DOT[vendor.status] || '#A1A1AA' }} />
                    <Text semi size={12} color={colors.white}>{st.label}</Text>
                  </View>
                ) : null}
                <Text size={13} color="#D4D4D8">{offerings.length} service{offerings.length === 1 ? '' : 's'} offered</Text>
                {vendor.ratingCount > 0 ? <Text size={13} color="#D4D4D8">★ {Number(vendor.ratingAvg || 0).toFixed(1)} ({vendor.ratingCount})</Text> : null}
              </View>
            </View>
          </View>
          {vendor.status === 'approved' ? (
            <Pressable onPress={() => navigation.navigate('VendorDetail', { vendorId: vendor.id })} accessibilityRole="button" testID="see-public">
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.white, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 11 }}>
                <Text bold size={14}>View public page</Text><Icon name="next" size={15} stroke={2.6} />
              </View>
            </Pressable>
          ) : null}
        </View>
      </View>
    </FadeIn>
  );
}

export function VendorHome({ navigation, route }) {
  const { profile } = useAuth();
  const [vendor, setVendor] = useState(undefined);
  const [error, setError] = useState(null);
  const paramTab = route.params?.tab;
  const [tab, setTab] = useState(TABS.some((t) => t.value === paramTab) ? paramTab : 'profile');
  useEffect(() => { if (TABS.some((t) => t.value === paramTab)) setTab(paramTab); }, [paramTab]);
  useEffect(() => {
    let active = true;
    getMyVendorProfile().then((v) => { if (!active) return; setVendor(v); }).catch((e) => active && setError(msg(e)));
    return () => { active = false; };
  }, []);

  if (profile && profile.role !== 'vendor') return <Screen app tabs><Muted style={{ textAlign: 'center', marginTop: 40 }}>This page is only for vendor accounts.</Muted></Screen>;
  if (vendor === undefined && !error) return <Screen app tabs><Spinner label="Loading your vendor profile…" /></Screen>;

  const st = vendor ? STATUS_META[vendor.status] : null;
  return (
    <Screen app tabs eyebrow={vendor ? undefined : 'Welcome to RMS'} title={vendor ? undefined : 'Choose the services you offer'} subtitle={vendor ? undefined : 'Pick one or more services, set a price for each and add your location. An admin reviews every listing before it goes live.'}>
      {vendor ? <VendorHero vendor={vendor} st={st} navigation={navigation} /> : null}
      <ErrorMessage message={error} />
      {vendor?.status === 'rejected' ? (
        <Card bg={colors.red} style={{ marginBottom: 14 }}>
          <Text bold color={colors.white}>Admin feedback</Text>
          <Text color={colors.white} style={{ marginTop: 4 }}>{vendor.feedback}</Text>
          <Text size={12} color={colors.white} style={{ marginTop: 8 }}>Update your listing below and resubmit — it will go back into the review queue.</Text>
        </Card>
      ) : null}
      {vendor?.status === 'pending' ? <Card bg={colors.white} style={{ marginBottom: 14 }}><Text bold>Your listing is waiting for admin review. Applications are typically reviewed within 24 hours.</Text></Card> : null}
      {vendor?.status === 'approved' ? <Segmented options={TABS} value={tab} onChange={setTab} /> : null}

      {(!vendor || vendor.status !== 'approved' || tab === 'profile') ? <VendorProfileForm existing={vendor} onSaved={setVendor} /> : null}
      {vendor?.status === 'approved' && tab === 'overview' ? <VendorOverview vendor={vendor} onOpenTab={setTab} navigation={navigation} /> : null}
      {vendor?.status === 'approved' && tab === 'bookings' ? <VendorBookings navigation={navigation} /> : null}
      {vendor?.status === 'approved' && tab === 'availability' ? <VendorAvailability vendor={vendor} onSaved={setVendor} /> : null}
      {vendor?.status === 'approved' && tab === 'reviews' ? <VendorReviews vendorId={vendor.id} vendor={vendor} /> : null}
    </Screen>
  );
}

/* ------------------------------ listing form ------------------------------ */
function VendorProfileForm({ existing, onSaved }) {
  const [offerings, setOfferings] = useState(() => getOfferings(existing).map((o) => ({ category: o.category, rate: o.rate ?? '', rateUnit: o.rateUnit || 'flat' })));
  const [form, setForm] = useState({ businessName: existing?.businessName || '', description: existing?.description || '', turnaroundTime: existing?.turnaroundTime || '', address: existing?.address || '' });
  const [images, setImages] = useState(existing?.images || []);
  const [coords, setCoords] = useState(existing?.location?.coordinates?.length === 2 ? { lat: existing.location.coordinates[1], lng: existing.location.coordinates[0] } : null);
  const { coords: myCoords } = useGeolocation();
  const [addressQuery, setAddressQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const toast = useToast();
  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  useEffect(() => {
    if (!coords && myCoords) {
      setCoords(myCoords);
      reverseGeocode(myCoords.lat, myCoords.lng).then((a) => { if (a) update('address', a); }).catch(() => {});
    }
  }, [myCoords]); // eslint-disable-line

  const isOffered = (key) => offerings.some((o) => o.category === key);
  const toggleService = (cat) => setOfferings((list) => (list.some((o) => o.category === cat.key) ? list.filter((o) => o.category !== cat.key) : [...list, { category: cat.key, rate: '', rateUnit: cat.unit }]));
  const updateOffering = (key, field, value) => setOfferings((list) => list.map((o) => (o.category === key ? { ...o, [field]: value } : o)));

  async function useMyLocation() {
    if (!myCoords) return;
    setCoords(myCoords);
    try { const a = await reverseGeocode(myCoords.lat, myCoords.lng); if (a) update('address', a); } catch { /* ignore */ }
  }
  async function searchAddress() {
    try { const r = await geocodeAddress(addressQuery); if (r) { setCoords({ lat: r.lat, lng: r.lng }); update('address', r.display); } } catch { /* ignore */ }
  }

  async function submit() {
    setError(null);
    if (!form.businessName.trim()) { setError('Please enter your business name.'); return; }
    if (offerings.length === 0) { setError('Please choose at least one service you offer.'); return; }
    if (offerings.some((o) => o.rate === '' || Number(o.rate) < 0)) { setError('Enter a price for every service you ticked.'); return; }
    if (!coords) { setError('Please set your location on the map below so customers can find you — tap anywhere on it to drop a pin.'); return; }
    setSaving(true);
    try {
      const savedV = await submitVendorProfile({ ...form, offerings: offerings.map((o) => ({ ...o, rate: Number(o.rate) })), images, lat: coords.lat, lng: coords.lng });
      onSaved(savedV);
      setSaved(true); setTimeout(() => setSaved(false), 2500);
      toast.success(existing?.status === 'approved' ? 'Listing updated.' : 'Submitted for review.');
    } catch (err) { setError(msg(err)); toast.error('Could not save your listing. Please try again.'); }
    finally { setSaving(false); }
  }

  return (
    <Card>
      <Text bold size={13} style={{ textTransform: 'uppercase', letterSpacing: 0.8 }}>Choose the services you offer</Text>
      <Muted style={{ marginBottom: 10, marginTop: 2 }}>Select one or more. Each service you pick gets its own price, and customers will see all of them.</Muted>
      {VENDOR_CATEGORIES.map((c) => {
        const on = isOffered(c.key);
        return (
          <Pressable key={c.key} onPress={() => toggleService(c)} style={{ marginBottom: 8 }} accessibilityState={{ selected: on }} testID={`offer-${c.key}`}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: border, borderColor: colors.line, borderRadius: 8, padding: 10, backgroundColor: on ? colors.ink : colors.white }}>
              <Icon name={c.key} size={20} color={on ? colors.white : colors.ink} />
              <Text bold style={{ flex: 1 }} color={on ? colors.white : colors.ink}>{c.label}</Text>
              <View style={{ width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: on ? colors.yellow : colors.ink, backgroundColor: on ? colors.yellow : colors.white, alignItems: 'center', justifyContent: 'center' }}>{on ? <Icon name="check" size={12} stroke={4} /> : null}</View>
            </View>
          </Pressable>
        );
      })}
      {offerings.map((o) => {
        const cat = VENDOR_CATEGORIES.find((c) => c.key === o.category);
        return (
          <View key={o.category} style={{ backgroundColor: categoryColor[o.category], borderWidth: border, borderColor: colors.line, borderRadius: 8, padding: 12, marginTop: 8, marginBottom: 6 }}>
            <Text bold style={{ marginBottom: 8 }}>{cat?.label} pricing</Text>
            <Field label="Price (Rs.)" value={String(o.rate)} onChangeText={(v) => updateOffering(o.category, 'rate', v.replace(/[^0-9.]/g, ''))} keyboardType="numeric" placeholder="e.g. 5000" testID={`rate-${o.category}`} />
            <Picker label="Pricing unit" options={UNITS} value={o.rateUnit} onChange={(v) => updateOffering(o.category, 'rateUnit', v)} />
          </View>
        );
      })}
      <View style={{ height: 14 }} />
      <Field label="Business name" value={form.businessName} onChangeText={(v) => update('businessName', v)} placeholder="e.g. Zainab's Bridal Studio" testID="biz-name" />
      <View style={{ height: 14 }} />
      <Field label="Description" value={form.description} onChangeText={(v) => update('description', v)} multiline placeholder="What you offer, your style, what makes you stand out…" />
      <Field label="Turnaround time" value={form.turnaroundTime} onChangeText={(v) => update('turnaroundTime', v)} placeholder="e.g. Ready within 3 days" />
      <Text bold size={13} style={{ marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.8 }}>Portfolio photos</Text>
      <ImageUploader images={images} onChange={setImages} />
      <Text bold size={13} style={{ marginTop: 18, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.8 }}>Location</Text>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <Field value={addressQuery} onChangeText={setAddressQuery} placeholder="Search your city or area" style={{ flex: 1, marginBottom: 10 }} onSubmitEditing={searchAddress} testID="loc-search" />
        <Button small title="Search" onPress={searchAddress} style={{ marginTop: 6 }} />
      </View>
      {myCoords ? <Button small variant="light" title="Use my location" icon="pin" onPress={useMyLocation} style={{ marginBottom: 12 }} /> : null}
      <View style={!coords ? { borderWidth: 3, borderColor: colors.red, borderRadius: 10, padding: 2 } : null}>
        <LocationMap mode="pick" center={coords ? [coords.lat, coords.lng] : undefined} height={260}
          onPick={async (lat, lng) => { setCoords({ lat, lng }); try { const a = await reverseGeocode(lat, lng); if (a) update('address', a); } catch { /* ignore */ } }} />
      </View>
      <Text size={12} bold={!coords} color={!coords ? colors.red : colors.muted}>{!coords ? 'Required — tap on the map to set your exact location before you can submit.' : 'Tap elsewhere on the map any time to move your pin, or search / use your current location above.'}</Text>
      {form.address ? <Muted style={{ marginTop: 6 }}>{form.address}</Muted> : null}

      {existing?.status === 'approved' ? (
        <View style={{ backgroundColor: colors.yellow, borderWidth: thin, borderColor: colors.line, borderRadius: 8, padding: 10, marginTop: 16 }}>
          <Text size={12}>Saving changes sends your listing back to an admin for a quick re-review. Until it's approved again, it's hidden from customers. To change only the days you're available, use the Availability tab instead — that never needs a review.</Text>
        </View>
      ) : null}
      <View style={{ height: 16 }} />
      <ErrorMessage message={error} />
      {saved ? <Text bold style={{ marginBottom: 10 }}>Saved — {existing?.status === 'approved' ? 'your listing is updated.' : 'submitted for review.'}</Text> : null}
      <Button title={saving ? 'Saving…' : existing ? 'Save changes' : 'Submit for review'} loading={saving} onPress={submit} testID="save-listing" />
    </Card>
  );
}

/* ------------------------------ booking requests ------------------------------ */
function VendorBookings({ navigation }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const toast = useToast();
  const load = useCallback(() => {
    setLoading(true);
    incomingServiceBookings().then(setBookings).catch((e) => setError(msg(e))).finally(() => setLoading(false));
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  async function act(id, fn, ok) {
    setBusyId(id);
    try { await fn(id); load(); if (ok) toast.success(ok); }
    catch (err) { setError(msg(err)); toast.error('Could not update this booking.'); }
    finally { setBusyId(null); }
  }
  if (loading && bookings.length === 0) return <Spinner label="Loading booking requests…" />;
  return (
    <View>
      <ErrorMessage message={error} />
      {bookings.length === 0 ? <Empty emoji="📬" title="No booking requests yet." /> : null}
      {bookings.map((b, i) => <VendorBookingRow key={b.id} booking={b} index={i} busy={busyId === b.id} onAct={act} onChanged={load} navigation={navigation} />)}
    </View>
  );
}

function VendorBookingRow({ booking: b, index, busy, onAct, onChanged, navigation }) {
  const [mode, setMode] = useState(null);
  const [text, setText] = useState('');
  const [working, setWorking] = useState(false);
  const [error, setError] = useState(null);
  const toast = useToast();
  const appealOpen = b.appeal?.status === 'open';
  const close = () => { setMode(null); setText(''); setError(null); };
  async function submit() {
    setWorking(true); setError(null);
    try {
      if (mode === 'cancel') { await vendorCancelServiceBooking(b.id, text); toast.success('Booking cancelled. The customer has been told.'); }
      else { await declineServiceAppeal(b.id, text); toast.success('Appeal declined. The booking stays confirmed.'); }
      close(); onChanged();
    } catch (err) { setError(msg(err)); } finally { setWorking(false); }
  }
  return (
    <FadeIn delay={Math.min(index, 5) * 60}>
      <Card style={{ marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <H3>{b.customerName}</H3>
            <Muted>{bookingServicesLabel(b)} · {formatDate(b.eventDate)}</Muted>
            {b.message ? <Muted style={{ marginTop: 4, fontStyle: 'italic' }}>“{b.message}”</Muted> : null}
            {b.status === 'cancelled' ? <Muted style={{ marginTop: 4, fontSize: 12 }}>{b.cancelledBy === 'vendor' ? 'You cancelled this booking.' : 'The customer withdrew this request.'}{b.cancelReason ? ` Reason: ${b.cancelReason}` : ''}</Muted> : null}
          </View>
          <StatusBadge status={b.status} />
        </View>
        {b.totalAmount !== undefined && b.totalAmount !== null ? (
          <View style={{ marginTop: 12 }}><BillSummary title="Customer's bill" items={bookingItems(b)} total={b.totalAmount} testID={`vbill-${b.id}`} /></View>
        ) : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14 }}>
          {b.status === 'pending' ? (
            <>
              <Button small variant="green" title="Accept" disabled={busy} onPress={() => onAct(b.id, acceptServiceBooking, 'Booking accepted.')} testID={`accept-${b.id}`} />
              <Button small variant="light" title="Reject" disabled={busy} onPress={() => onAct(b.id, rejectServiceBooking, 'Booking rejected.')} testID={`reject-${b.id}`} />
            </>
          ) : null}
          {b.status === 'accepted' ? (
            <>
              <Button small variant="blue" title="Mark completed" disabled={busy} onPress={() => onAct(b.id, completeServiceBooking, 'Booking marked completed.')} testID={`complete-${b.id}`} />
              {!appealOpen && mode !== 'cancel' ? <Button small variant="danger" title="Cancel booking" onPress={() => setMode('cancel')} testID={`vcancel-${b.id}`} /> : null}
            </>
          ) : null}
          <Button small variant="light" title="Message" icon="chat" onPress={() => navigation.navigate('Chat', { bookingId: b.id })} />
        </View>

        {appealOpen && mode === null ? (
          <View style={{ marginTop: 14, backgroundColor: colors.yellow, borderWidth: border, borderColor: colors.line, borderRadius: 8, padding: 12 }}>
            <Text bold>Customer appeal — they'd like to cancel</Text>
            <Text style={{ marginTop: 6 }}>“{b.appeal.reason}”</Text>
            <Text size={12} style={{ marginTop: 8 }}>Only you can cancel an approved booking. Choose what to do:</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
              <Button small variant="dark" title="Agree & cancel booking" onPress={() => setMode('cancel')} testID={`agree-${b.id}`} />
              <Button small variant="light" title="Keep booking & reply" onPress={() => setMode('decline')} testID={`keep-${b.id}`} />
            </View>
          </View>
        ) : null}
        {b.appeal && !appealOpen ? <Muted style={{ marginTop: 12, fontSize: 12 }}>Customer appeal {b.appeal.status === 'granted' ? 'granted — booking cancelled' : 'declined — booking kept'}{b.appeal.response ? `. You replied: “${b.appeal.response}”` : '.'}</Muted> : null}

        {mode ? (
          <View style={{ marginTop: 14, borderTopWidth: thin, borderColor: colors.line, paddingTop: 14 }}>
            <Field label={mode === 'cancel' ? 'Cancel this booking?' : 'Reply to the customer'} value={text} onChangeText={setText} multiline maxLength={500} placeholder={mode === 'cancel' ? 'Reason for the customer (optional)' : 'Why the booking has to stay (optional)'} testID="vb-text" />
            <ErrorMessage message={error} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button small variant={mode === 'cancel' ? 'danger' : 'dark'} title={working ? 'Saving…' : mode === 'cancel' ? 'Yes, cancel booking' : 'Send reply'} loading={working} onPress={submit} testID="vb-submit" />
              <Button small variant="light" title="Cancel" onPress={close} />
            </View>
          </View>
        ) : null}
      </Card>
    </FadeIn>
  );
}

/* ------------------------------ reviews ------------------------------ */
function VendorReviews({ vendorId, vendor }) {
  const [reviews, setReviews] = useState([]);
  useEffect(() => { listVendorReviews(vendorId).then(setReviews).catch(() => {}); }, [vendorId]);
  return (
    <View>
      <View style={{ marginBottom: 14 }}><StarRating value={vendor.ratingAvg} count={vendor.ratingCount} /></View>
      {reviews.length === 0 ? <Empty emoji="⭐" title="No reviews yet." /> : null}
      {reviews.map((r) => (
        <Card key={r.id} style={{ marginBottom: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text bold>{r.customerName}</Text><StarRating value={r.rating} size={14} /></View>
          {r.comment ? <Muted style={{ marginTop: 6 }}>{r.comment}</Muted> : null}
        </Card>
      ))}
    </View>
  );
}

/* ------------------------------ overview ------------------------------ */
function OverviewStat({ label, value, hint, icon }) {
  return (
    <Brut shadow="sm" style={{ flex: 1 }} contentStyle={{ padding: 18 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Text semi size={12} color={colors.muted} style={{ textTransform: 'uppercase', letterSpacing: 0.9 }}>{label}</Text>
        <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: colors.grey, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={17} /></View>
      </View>
      <Text bold size={34} style={{ marginTop: 10, letterSpacing: -1 }}>{value}</Text>
      <Text size={12} color={colors.muted} style={{ marginTop: 2 }}>{hint || ' '}</Text>
    </Brut>
  );
}
function QuickAction({ icon, title, sub, onPress, testID }) {
  return (
    <Brut shadow="sm" onPress={onPress} testID={testID} style={{ flex: 1 }} contentStyle={{ padding: 16 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={19} color={colors.white} /></View>
        <View style={{ flex: 1 }}><Text bold size={15}>{title}</Text><Text size={12} color={colors.muted}>{sub}</Text></View>
        <Icon name="next" size={16} stroke={2.4} color={colors.muted} />
      </View>
    </Brut>
  );
}
function DateTile({ date }) {
  const d = new Date(date);
  return (
    <View style={{ width: 52, borderRadius: 12, backgroundColor: colors.grey, alignItems: 'center', paddingVertical: 7 }}>
      <Text bold size={11} color={colors.muted} style={{ textTransform: 'uppercase' }}>{d.toLocaleDateString('en-GB', { month: 'short' })}</Text>
      <Text bold size={20} style={{ lineHeight: 24 }}>{d.getDate()}</Text>
    </View>
  );
}
function SectionHead({ title, action, onAction }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
      <H3>{title}</H3>
      {action ? <Pressable onPress={onAction}><Text semi size={13} color={colors.muted}>{action}</Text></Pressable> : null}
    </View>
  );
}
function VendorOverview({ vendor, onOpenTab, navigation }) {
  const L = useLayout();
  const [bookings, setBookings] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(false);
  useFocusEffect(useCallback(() => {
    incomingServiceBookings().then(setBookings).catch((e) => { setError(msg(e)); setBookings([]); });
  }, []));
  if (bookings === null) return <Spinner label="Loading your overview…" />;
  const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
  const pending = bookings.filter((b) => b.status === 'pending');
  const upcoming = bookings.filter((b) => b.status === 'accepted' && new Date(b.eventDate) >= todayStart).sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));
  const completed = bookings.filter((b) => b.status === 'completed');
  const decided = bookings.filter((b) => ['accepted', 'completed', 'rejected'].includes(b.status));
  const acceptRate = decided.length ? Math.round((decided.filter((b) => b.status !== 'rejected').length / decided.length) * 100) : null;
  const publicUrl = `${WEB_URL}/vendors/${vendor.id}`;
  const blockedCount = (vendor.blockedDates || []).filter((d) => d >= toDayKey(new Date())).length;
  async function copyLink() { try { await Clipboard.setStringAsync(publicUrl); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* ignore */ } }
  const row = { flexDirection: 'row', gap: 14 };
  return (
    <View>
      <ErrorMessage message={error} />
      {pending.length > 0 ? (
        <Pressable onPress={() => onOpenTab('bookings')} testID="pending-banner" style={{ marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#FFF7E6', borderWidth: 1, borderColor: '#F5D9A0', borderRadius: 16, padding: 16 }}>
            <View style={{ width: 42, height: 42, borderRadius: 12, backgroundColor: '#F59E0B', alignItems: 'center', justifyContent: 'center' }}><Icon name="bell" size={20} color={colors.white} /></View>
            <View style={{ flex: 1 }}>
              <Text bold size={16}>{pending.length} booking request{pending.length === 1 ? '' : 's'} waiting for your answer</Text>
              <Text size={13} color="#6B5A2E">Open booking requests to accept or reject.</Text>
            </View>
            <Icon name="next" size={18} stroke={2.6} />
          </View>
        </Pressable>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
        {[
          ['New requests', pending.length, 'requests', 'Waiting for you'],
          ['Upcoming jobs', upcoming.length, 'calendar', 'Accepted bookings'],
          ['Completed', completed.length, 'check', 'Finished jobs'],
          ['Acceptance rate', acceptRate === null ? '—' : `${acceptRate}%`, 'shield', "Of requests you've answered"],
        ].map(([label, value, icon, hint]) => (
          <View key={label} style={{ flexBasis: L.wide ? '23%' : '47%', flexGrow: 1, minWidth: L.wide ? 200 : 140, display: 'flex' }}>
            <OverviewStat label={label} value={value} icon={icon} hint={hint} />
          </View>
        ))}
      </View>

      <Text bold size={12} color={colors.muted} style={{ textTransform: 'uppercase', letterSpacing: 1.2, marginTop: 24, marginBottom: 10 }}>Quick actions</Text>
      <View style={{ flexDirection: L.wide ? 'row' : 'column', gap: 12 }}>
        <QuickAction icon="plus" title="Edit my services" sub="Services, prices, photos" onPress={() => onOpenTab('profile')} />
        <QuickAction icon="calendar" title="Availability" sub={blockedCount ? `${blockedCount} day${blockedCount === 1 ? '' : 's'} blocked` : 'Open every day'} onPress={() => onOpenTab('availability')} />
        <QuickAction icon="bookings" title="Booking requests" sub="Accept, reject, chat" onPress={() => onOpenTab('bookings')} />
      </View>

      <View style={{ flexDirection: L.wide ? 'row' : 'column', gap: 16, marginTop: 24, alignItems: 'flex-start' }}>
        <View style={{ flex: L.wide ? 3 : undefined, width: L.wide ? undefined : '100%' }}>
          <Card pad={20}>
            <SectionHead title="Coming up" action="All bookings →" onAction={() => onOpenTab('bookings')} />
            {upcoming.length === 0 ? (
              <View style={{ alignItems: 'center', paddingVertical: 22 }}>
                <View style={{ width: 46, height: 46, borderRadius: 14, backgroundColor: colors.grey, alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}><Icon name="calendar" size={22} color={colors.muted} /></View>
                <Text bold>No jobs coming up yet</Text>
                <Muted style={{ textAlign: 'center', marginTop: 2 }}>Accepted bookings will show up here.</Muted>
              </View>
            ) : upcoming.slice(0, 5).map((b, i) => (
              <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 12, borderTopWidth: i === 0 ? 0 : thin, borderColor: colors.line }}>
                <DateTile date={b.eventDate} />
                <View style={{ flex: 1 }}><Text bold numberOfLines={1}>{b.customerName}</Text><Muted style={{ fontSize: 13 }}>{bookingServicesLabel(b)} · {formatDate(b.eventDate)}{b.totalAmount ? ` · ${formatCurrency(b.totalAmount)}` : ''}</Muted></View>
                <Button small variant="light" title="Message" icon="chat" onPress={() => navigation.navigate('Chat', { bookingId: b.id })} />
              </View>
            ))}
          </Card>
        </View>
        <View style={{ flex: L.wide ? 2 : undefined, width: L.wide ? undefined : '100%' }}>
          <Card pad={20}>
            <H3>Your public page</H3>
            <Text size={13} color={colors.muted} style={{ marginTop: 4, lineHeight: 19 }}>Share this link on WhatsApp, Instagram or your business card.</Text>
            <Field value={publicUrl} editable={false} style={{ marginTop: 12, marginBottom: 10 }} inputStyle={{ fontSize: 12 }} />
            <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
              <Button small variant="dark" title={copied ? 'Copied' : 'Copy link'} onPress={copyLink} testID="copy-link" />
              <Button small variant="light" title="See it as a customer" onPress={() => navigation.navigate('VendorDetail', { vendorId: vendor.id })} />
            </View>
          </Card>
          <Card pad={20} style={{ marginTop: 12 }}>
            <Text semi size={12} color={colors.muted} style={{ textTransform: 'uppercase', letterSpacing: 0.9, marginBottom: 8 }}>Your rating</Text>
            <StarRating value={vendor.ratingAvg} count={vendor.ratingCount} size={18} />
            <Pressable onPress={() => onOpenTab('reviews')} style={{ marginTop: 10 }}><Text semi size={13} color={colors.muted}>Read reviews →</Text></Pressable>
          </Card>
        </View>
      </View>
    </View>
  );
}

/* ------------------------------ availability ------------------------------ */
function VendorAvailability({ vendor, onSaved }) {
  const [blocked, setBlocked] = useState(() => new Set(vendor.blockedDates || []));
  const [bookings, setBookings] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const toast = useToast();
  useEffect(() => { incomingServiceBookings().then(setBookings).catch(() => {}); }, []);
  const booked = useMemo(() => {
    const map = new Map();
    for (const b of bookings) {
      if (b.status !== 'accepted') continue;
      const key = new Date(b.eventDate).toISOString().slice(0, 10);
      map.set(key, (map.get(key) || 0) + 1);
    }
    return map;
  }, [bookings]);
  const original = useMemo(() => [...(vendor.blockedDates || [])].sort().join(','), [vendor.blockedDates]);
  const dirty = original !== [...blocked].sort().join(',');
  const toggle = (key) => setBlocked((prev) => { const n = new Set(prev); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  async function save() {
    setSaving(true); setError(null);
    try { const u = await saveAvailability([...blocked]); onSaved(u); setBlocked(new Set(u.blockedDates || [])); toast.success('Availability saved.'); }
    catch (err) { setError(msg(err)); toast.error('Could not save your availability.'); }
    finally { setSaving(false); }
  }
  const upcomingBlocked = [...blocked].filter((d) => d >= toDayKey(new Date())).sort();
  return (
    <View>
      <AvailabilityCalendar blocked={blocked} booked={booked} onToggle={toggle} />
      <H3 style={{ marginTop: 12 }}>When can customers book you?</H3>
      <Muted style={{ marginTop: 4, lineHeight: 20 }}>Tap a day to mark it unavailable — for holidays, or when you're already fully booked. Customers can't send requests for those days. Tap it again to open it back up.</Muted>
      <Text bold size={12} color={colors.muted} style={{ marginTop: 14, marginBottom: 6 }}>Unavailable days ({upcomingBlocked.length})</Text>
      {upcomingBlocked.length === 0 ? <Muted>None — you're open every day.</Muted> : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {upcomingBlocked.map((d) => (
            <Pressable key={d} onPress={() => toggle(d)} accessibilityLabel={`Make ${d} available again`}>
              <View style={{ backgroundColor: colors.ink, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 6 }}>
                <Text bold size={12} color={colors.white}>{new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} ×</Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
      <View style={{ height: 14 }} />
      <ErrorMessage message={error} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <Button title={saving ? 'Saving…' : 'Save availability'} disabled={!dirty || saving} loading={saving} onPress={save} testID="save-availability" />
        {dirty ? <Pressable onPress={() => setBlocked(new Set(vendor.blockedDates || []))}><Text semi>Discard changes</Text></Pressable> : null}
        {dirty ? <Badge bg={colors.white}>Unsaved changes</Badge> : null}
      </View>
    </View>
  );
}
