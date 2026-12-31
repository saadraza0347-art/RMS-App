import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Pressable, Modal, Image, ScrollView } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, border, thin, categoryColor } from '../theme';
import { Text, H2, H3, Muted, Field, Button, Brut, Badge, FadeIn, Pop, Spinner, ErrorMessage, Card, Empty, Chip, StarRating, Photo, Picker } from '../components/ui';
import Icon from '../components/Icon';
import { Page, Grid, useToast } from '../components/shell';
import { goTab } from '../nav';
import { VendorCard, LocationMap, DatePicker, toImageUrl, BillSummary, QuantityStepper } from '../components/cards';
import { listVendors, getVendor, listVendorReviews, createServiceBooking, VENDOR_CATEGORIES, getOfferings, offeringFor, categoryLabel, buildVendorBill, bookingItems, hasQuantity, quantityLabel } from '../api/marketplace';
import { useGeolocation, geocodeAddress } from '../utils/location';
import { formatCurrency } from '../utils/priceCalc';
import { useAuth } from '../context/AuthContext';
import { toFriendlyMessage } from '../utils/errors';

const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'rating', label: 'Highest rated' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
];
const ALL = 'all';
const msg = (e) => (typeof e === 'string' ? e : toFriendlyMessage(e));

/* ------------------------------ Browse ------------------------------ */
export function BrowseVendors({ navigation, route, tab }) {
  const paramCategory = route.params?.category;
  const validParam = paramCategory === ALL || VENDOR_CATEGORIES.some((c) => c.key === paramCategory) ? paramCategory : null;
  const [category, setCategoryState] = useState(validParam || ALL);
  const { coords: myCoords, status: geoStatus } = useGeolocation();
  const [searchCoords, setSearchCoords] = useState(null);
  const nearParam = route.params?.near || '';
  const [addressQuery, setAddressQuery] = useState(nearParam);
  const [nameQuery, setNameQuery] = useState('');
  const [sort, setSort] = useState('recommended');
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const activeCoords = searchCoords || myCoords;

  useEffect(() => { setCategoryState(validParam || ALL); }, [validParam]);
  const setCategory = (next) => { setCategoryState(next); setVendors([]); };

  useEffect(() => {
    if (!category) return;
    setLoading(true); setError(null);
    listVendors({ category: category === ALL ? undefined : category, lat: activeCoords?.lat, lng: activeCoords?.lng })
      .then(setVendors).catch((e) => setError(msg(e))).finally(() => setLoading(false));
  }, [category, activeCoords?.lat, activeCoords?.lng]); // eslint-disable-line

  async function searchLocation(query = addressQuery) {
    try { const r = await geocodeAddress(query); if (r) setSearchCoords({ lat: r.lat, lng: r.lng }); } catch { /* ignore */ }
  }
  useEffect(() => { if (nearParam) searchLocation(nearParam); }, []); // eslint-disable-line

  const filterCat = category && category !== ALL ? category : undefined;
  const visibleVendors = useMemo(() => {
    let list = vendors;
    const q = nameQuery.trim().toLowerCase();
    if (q) list = list.filter((v) => v.businessName?.toLowerCase().includes(q));
    list = [...list];
    if (sort === 'rating') list.sort((a, b) => (b.ratingAvg || 0) - (a.ratingAvg || 0));
    else if (sort === 'price-asc') list.sort((a, b) => (offeringFor(a, filterCat)?.rate || 0) - (offeringFor(b, filterCat)?.rate || 0));
    else if (sort === 'price-desc') list.sort((a, b) => (offeringFor(b, filterCat)?.rate || 0) - (offeringFor(a, filterCat)?.rate || 0));
    return list;
  }, [vendors, nameQuery, sort, filterCat]);
  const markers = useMemo(() => visibleVendors.filter((v) => v.location?.coordinates?.length === 2).map((v) => ({ id: v.id, lat: v.location.coordinates[1], lng: v.location.coordinates[0], label: v.businessName })), [visibleVendors]);
  const open = (id) => navigation.navigate('VendorDetail', { vendorId: id });

  if (!category) {
    return (
      <Page tab={tab} eyebrow="Find a vendor" title="What service do you need?" subtitle="Pick a category to see vendors near you.">
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
          <Field value={nameQuery} onChangeText={setNameQuery} placeholder="Search all vendors by name" style={{ flex: 1 }} onSubmitEditing={() => setCategory(ALL)} testID="browse-name" />
          <Button title="Search" small onPress={() => setCategory(ALL)} style={{ marginTop: 6 }} />
        </View>
        <Grid>{VENDOR_CATEGORIES.map((c, i) => (
          <FadeIn key={c.key} delay={i * 45}>
            <Card onPress={() => setCategory(c.key)} bg={colors.white} style={{ marginBottom: 10 }} testID={`cat-${c.key}`}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <View style={{ width: 52, height: 52, backgroundColor: categoryColor[c.key], borderWidth: border, borderColor: colors.line, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}><Icon name={c.key} size={26} /></View>
                <View style={{ flex: 1 }}><H3>{c.label}</H3><Muted>Priced {c.unit}</Muted></View>
                <Icon name="next" size={20} stroke={3} />
              </View>
            </Card>
          </FadeIn>
        ))}</Grid>
        <FadeIn delay={VENDOR_CATEGORIES.length * 45}>
          <Card onPress={() => setCategory(ALL)} bg={colors.ink} testID="cat-all">
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ width: 52, height: 52, backgroundColor: colors.yellow, borderWidth: border, borderColor: colors.white, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}><Icon name="all" size={26} /></View>
              <View style={{ flex: 1 }}><H3 color={colors.white}>All vendors</H3><Text color="#CFCBBB" size={14}>Every category, one list</Text></View>
              <Icon name="next" size={20} stroke={3} color={colors.white} />
            </View>
          </Card>
        </FadeIn>
      </Page>
    );
  }

  return (
    <Page tab={tab} title={category === ALL ? 'All services' : VENDOR_CATEGORIES.find((c) => c.key === category)?.label}
      eyebrow="Offered by vendors" subtitle={activeCoords ? 'Every service offered by approved vendors, nearest first.' : geoStatus === 'locating' ? 'Finding your location…' : 'Enable location, or search an area, to sort by distance.'}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }} testID="category-chips">
        <Chip testID="cat-all" label="All services" icon="all" active={category === ALL} onPress={() => setCategory(ALL)} />
        {VENDOR_CATEGORIES.map((c) => <Chip key={c.key} testID={`cat-${c.key}`} label={c.label} icon={c.key} active={category === c.key} onPress={() => setCategory(c.key)} />)}
      </View>
      <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
        <Field value={addressQuery} onChangeText={setAddressQuery} placeholder="Search a city or area" style={{ flex: 1 }} onSubmitEditing={() => searchLocation()} testID="browse-area" />
        <Button title="Search" small onPress={() => searchLocation()} style={{ marginTop: 6 }} />
      </View>
      <Field value={nameQuery} onChangeText={setNameQuery} placeholder="Search vendors by name" testID="browse-name2" />
      <Picker label="Sort" options={SORT_OPTIONS} value={sort} onChange={setSort} />
      <ErrorMessage message={error} />
      <LocationMap mode="browse" markers={markers} center={activeCoords ? [activeCoords.lat, activeCoords.lng] : markers[0] ? [markers[0].lat, markers[0].lng] : undefined} height={300} zoom={12} onMarkerPress={open} />
      {markers.length === 0 && !loading ? <Muted style={{ marginBottom: 12 }}>No vendor locations to show on the map yet.</Muted> : null}
      {loading ? <Spinner label="Finding vendors…" /> : null}
      {!loading && vendors.length === 0 ? <Empty emoji="🏪" title={category === ALL ? 'No approved vendors yet. Please check back soon.' : 'No approved vendors in this category yet. Please check back soon.'} /> : null}
      {!loading && vendors.length > 0 && visibleVendors.length === 0 ? <Empty emoji="🔍" title={`No vendors match "${nameQuery}".`} body="Try a different search." /> : null}
      <Grid>{visibleVendors.map((v, i) => <VendorCard key={v.id} vendor={v} category={filterCat} index={i} onPress={() => open(v.id)} />)}</Grid>
    </Page>
  );
}

/* ------------------------------ Vendor detail ------------------------------ */
function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function VendorDetail({ navigation, route }) {
  const { vendorId } = route.params;
  const [vendor, setVendor] = useState(undefined);
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState(null);
  const [lightbox, setLightbox] = useState(null);
  useEffect(() => {
    getVendor(vendorId).then(setVendor).catch((e) => { setError(msg(e)); setVendor(null); });
    listVendorReviews(vendorId).then(setReviews).catch(() => {});
  }, [vendorId]);

  if (vendor === undefined) return <Page><Spinner label="Loading vendor…" /></Page>;
  if (!vendor) {
    return (
      <Page>
        <ErrorMessage message={error} />
        <Text style={{ textAlign: 'center' }}>This vendor couldn't be found.</Text>
        <Button title="Back to browse" variant="light" onPress={() => navigation.navigate('Browse')} style={{ alignSelf: 'center', marginTop: 12 }} />
      </Page>
    );
  }
  const coords = vendor.location?.coordinates?.length === 2 ? [vendor.location.coordinates[1], vendor.location.coordinates[0]] : null;
  return (
    <Page>
      <FadeIn>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          {getOfferings(vendor).map((o, i) => <Badge key={o.category} bg={[colors.yellow, colors.pink, colors.green, colors.blue][i % 4]} color={[colors.ink, colors.ink, colors.ink, colors.white][i % 4]}>{categoryLabel(o.category)}</Badge>)}
        </View>
        <Text bold size={32} style={{ lineHeight: 36, letterSpacing: -1 }}>{vendor.businessName}</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 8, flexWrap: 'wrap' }}>
          <StarRating value={vendor.ratingAvg} count={vendor.ratingCount} />
          {vendor.turnaroundTime ? <Muted>· {vendor.turnaroundTime}</Muted> : null}
        </View>
      </FadeIn>

      {vendor.images?.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 16 }}>
          {vendor.images.map((src, i) => (
            <Pressable key={i} onPress={() => setLightbox(i)} style={{ width: '31%' }} testID={`photo-${i}`}>
              <Image source={{ uri: toImageUrl(src) }} style={{ width: '100%', aspectRatio: 1, borderWidth: border, borderColor: colors.line, borderRadius: 8 }} />
            </Pressable>
          ))}
        </View>
      ) : null}

      {vendor.description ? <Text style={{ marginTop: 16, lineHeight: 23 }} size={16}>{vendor.description}</Text> : null}

      {/* booking card */}
      <Brut bg={colors.yellow} style={{ marginTop: 20, marginBottom: 10 }} contentStyle={{ padding: 16 }}>
        <ServicePrices vendor={vendor} />
        <BookingForm vendor={vendor} navigation={navigation} />
      </Brut>

      {coords ? (
        <View style={{ marginTop: 16 }}>
          <H3 style={{ marginBottom: 8 }}>Location</H3>
          <LocationMap mode="view" center={coords} height={220} />
          {vendor.address ? <Muted style={{ marginTop: -6 }}>{vendor.address}</Muted> : null}
        </View>
      ) : null}

      <View style={{ marginTop: 20 }}>
        <H3 style={{ marginBottom: 10 }}>Reviews</H3>
        {reviews.length === 0 ? <Muted>No reviews yet.</Muted> : null}
        {reviews.map((r) => (
          <Card key={r.id} style={{ marginBottom: 10 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text bold>{r.customerName}</Text><StarRating value={r.rating} size={14} /></View>
            {r.comment ? <Muted style={{ marginTop: 6 }}>{r.comment}</Muted> : null}
          </Card>
        ))}
      </View>

      <Modal visible={lightbox !== null} transparent animationType="fade" onRequestClose={() => setLightbox(null)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center', padding: 16 }}>
          <Pressable onPress={() => setLightbox(null)} accessibilityLabel="Close photo viewer" style={{ position: 'absolute', top: 50, right: 20, zIndex: 2 }}>
            <View style={{ width: 44, height: 44, backgroundColor: colors.yellow, borderWidth: border, borderColor: colors.line, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}><Icon name="close" size={22} stroke={3} /></View>
          </Pressable>
          {lightbox !== null ? <Image source={{ uri: toImageUrl(vendor.images[lightbox]) }} resizeMode="contain" style={{ width: '100%', height: '75%' }} /> : null}
          {vendor.images?.length > 1 && lightbox !== null ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20, marginTop: 16 }}>
              <Pressable onPress={() => setLightbox((i) => (i - 1 + vendor.images.length) % vendor.images.length)} accessibilityLabel="Previous photo"><View style={lbBtn}><Icon name="back" size={22} stroke={3} /></View></Pressable>
              <Text bold color={colors.white}>{lightbox + 1} / {vendor.images.length}</Text>
              <Pressable onPress={() => setLightbox((i) => (i + 1) % vendor.images.length)} accessibilityLabel="Next photo"><View style={lbBtn}><Icon name="next" size={22} stroke={3} /></View></Pressable>
            </View>
          ) : null}
        </View>
      </Modal>
    </Page>
  );
}
const lbBtn = { width: 44, height: 44, backgroundColor: colors.white, borderWidth: border, borderColor: colors.line, borderRadius: 10, alignItems: 'center', justifyContent: 'center' };

function ServicePrices({ vendor }) {
  const offerings = getOfferings(vendor);
  if (offerings.length === 1) {
    const o = offerings[0];
    return <Text bold size={30}>{formatCurrency(o.rate)} <Text size={15} color={colors.ink}>/ {o.rateUnit}</Text></Text>;
  }
  return (
    <View>
      <Text bold size={12} style={{ textTransform: 'uppercase', marginBottom: 6 }}>Services & prices</Text>
      {offerings.map((o) => (
        <View key={o.category} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', paddingVertical: 8, borderTopWidth: thin, borderColor: colors.line, gap: 8 }}>
          <Text bold style={{ flex: 1 }}>{categoryLabel(o.category)}</Text>
          <Text><Text bold>{formatCurrency(o.rate)}</Text> / {o.rateUnit}</Text>
        </View>
      ))}
    </View>
  );
}

function BookingForm({ vendor, navigation }) {
  const { currentUser, profile, pendingRedirect } = useAuth();
  if (!currentUser) {
    const from = { name: 'VendorDetail', params: { vendorId: vendor.id } };
    return (
      <View style={{ marginTop: 14, gap: 12 }}>
        <Text>Log in or create a free account to request a booking and chat with {vendor.businessName}.</Text>
        <Button title="Log in to book" variant="dark" full onPress={() => navigation.navigate('Login', { from })} testID="login-to-book" />
        <Button title="Create an account" variant="light" full onPress={() => navigation.navigate('Register', { from })} />
      </View>
    );
  }
  if (profile?.uid && profile.uid === vendor.uid) {
    return <View style={{ marginTop: 14, backgroundColor: colors.white, borderWidth: thin, borderColor: colors.line, borderRadius: 8, padding: 12 }}><Text bold>This is your own listing — this is how customers see it.</Text></View>;
  }
  return <BookingRequestForm vendor={vendor} navigation={navigation} />;
}

function BookingRequestForm({ vendor, navigation }) {
  const offerings = getOfferings(vendor);
  // Ticked services and how many of each: { [category]: quantity }. The first one starts ticked.
  const [picked, setPicked] = useState(() => (offerings[0] ? { [offerings[0].category]: 1 } : {}));
  const [eventDate, setEventDate] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(null);
  const toast = useToast();
  const blocked = vendor.blockedDates || [];
  const dateUnavailable = eventDate && blocked.includes(eventDate);
  const allUpcomingBlocked = blocked.filter((d) => d >= todayKey());
  const upcomingBlocked = allUpcomingBlocked.slice(0, 6);
  const bill = useMemo(() => buildVendorBill(vendor, picked), [vendor, picked]);

  const toggle = (category) => setPicked((p) => {
    const next = { ...p };
    if (next[category] !== undefined) delete next[category]; else next[category] = 1;
    return next;
  });
  const setQty = (category, q) => setPicked((p) => ({ ...p, [category]: q }));

  async function submit() {
    setError(null);
    if (bill.items.length === 0) { setError('Please choose at least one service.'); return; }
    if (!eventDate) { setError('Please choose an event date.'); return; }
    setSubmitting(true);
    try {
      const booking = await createServiceBooking({
        vendorId: vendor.id,
        eventDate,
        message,
        items: bill.items.map((i) => ({ category: i.category, quantity: i.quantity })),
      });
      setSent(booking);
      toast.success(`Request sent to ${vendor.businessName}.`);
    } catch (err) {
      setError(msg(err));
      toast.error('Could not send your request. Please try again.');
    } finally { setSubmitting(false); }
  }

  if (sent) {
    return (
      <Pop><View style={{ marginTop: 14, gap: 12 }}>
        <View style={{ backgroundColor: colors.green, borderWidth: border, borderColor: colors.line, borderRadius: 8, padding: 12 }}>
          <Text bold>Request sent — {vendor.businessName} will accept or decline it soon. Check "Requests" for updates.</Text>
        </View>
        <BillSummary title="Your bill" items={bookingItems(sent)} total={sent.totalAmount} testID="sent-bill" />
        <Button title={`Message ${vendor.businessName}`} variant="dark" full onPress={() => navigation.navigate('Chat', { bookingId: sent.id })} testID="message-vendor" />
        <View style={{ alignItems: 'center', marginTop: 6 }}><Button title="View my requests" variant="light" small onPress={() => goTab('Requests')} /></View>
      </View></Pop>
    );
  }
  return (
    <View style={{ marginTop: 14 }}>
      <Text bold size={13} style={{ marginBottom: 8, textTransform: 'uppercase' }}>{offerings.length > 1 ? 'Choose the services you need' : 'Service'}</Text>
      {offerings.map((o) => {
        const on = picked[o.category] !== undefined;
        return (
          <View key={o.category} style={{ marginBottom: 8, backgroundColor: colors.white, borderWidth: border, borderColor: on ? colors.ink : colors.line, borderRadius: 8, overflow: 'hidden' }}>
            <Pressable onPress={() => toggle(o.category)} testID={`svc-${o.category}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, backgroundColor: on ? colors.ink : colors.white }}>
                <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: on ? colors.white : colors.muted, backgroundColor: on ? colors.white : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                  {on ? <Icon name="check" size={14} stroke={3.5} color={colors.ink} /> : null}
                </View>
                <Icon name={o.category} size={20} color={on ? colors.white : colors.ink} />
                <Text bold style={{ flex: 1 }} color={on ? colors.white : colors.ink}>{categoryLabel(o.category)}</Text>
                <Text size={13} color={on ? colors.white : colors.ink}>{formatCurrency(o.rate)} / {o.rateUnit}</Text>
              </View>
            </Pressable>
            {on && hasQuantity(o.rateUnit) ? (
              <View style={{ padding: 10, borderTopWidth: thin, borderColor: colors.line }}>
                <QuantityStepper label={quantityLabel(o.rateUnit)} value={picked[o.category]} onChange={(q) => setQty(o.category, q)} testID={`qty-${o.category}`} />
              </View>
            ) : null}
          </View>
        );
      })}

      <View style={{ marginTop: 6, marginBottom: 14 }}>
        <BillSummary title="Your bill" items={bill.items} total={bill.items.length ? bill.totalAmount : undefined} empty="Tick at least one service to see your total." testID="live-bill" />
      </View>

      <DatePicker label="Event date" value={eventDate} onChange={setEventDate} min={todayKey()} error={dateUnavailable} testID="event-date" />
      {dateUnavailable ? <Text bold size={12} color={colors.red} style={{ marginTop: -8, marginBottom: 12 }}>{vendor.businessName} isn't available on this day. Please pick another date.</Text>
        : upcomingBlocked.length > 0 ? <Text size={12} style={{ marginTop: -8, marginBottom: 12 }}>Unavailable: {upcomingBlocked.map((d) => new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })).join(', ')}{allUpcomingBlocked.length > upcomingBlocked.length ? ' and more' : ''}</Text> : null}
      <Field label="Message (optional)" value={message} onChangeText={setMessage} multiline placeholder="Tell them a bit about your event…" testID="booking-message" />
      <ErrorMessage message={error} />
      <Button title={submitting ? 'Sending…' : bill.items.length ? `Request booking · ${formatCurrency(bill.totalAmount)}` : 'Request booking'} variant="dark" full loading={submitting} disabled={!!dateUnavailable || bill.items.length === 0} onPress={submit} testID="request-booking" />
      <Muted style={{ marginTop: 8, fontSize: 12, textAlign: 'center' }}>Worked out from {vendor.businessName}'s listed rates. The same bill is sent with your request.</Muted>
    </View>
  );
}
