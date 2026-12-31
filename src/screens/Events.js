import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Pressable } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, border, thin } from '../theme';
import { Text, H2, H3, Muted, Field, Button, Brut, Badge, FadeIn, Pop, Spinner, ErrorMessage, Card, Empty, StatusBadge, Photo } from '../components/ui';
import Icon from '../components/Icon';
import { Screen, Grid, useToast } from '../components/shell';
import { goTab } from '../nav';
import { EventCard, BookingStepper, BillSummary, QuantityStepper } from '../components/cards';
import { listEvents, getEvent, listServices, createReservation, listUserReservations, cancelReservation, SERVICE_CATEGORIES } from '../api/db';
import { calculateTotal, formatCurrency, formatDate, formatDateTime } from '../utils/priceCalc';
import { useAuth } from '../context/AuthContext';
import { toFriendlyMessage } from '../utils/errors';

const msg = (e) => (typeof e === 'string' ? e : toFriendlyMessage(e));

/* ------------------------------ Dashboard (Events tab) ------------------------------ */
export function Dashboard({ navigation }) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [query, setQuery] = useState('');
  const { profile } = useAuth();

  const load = useCallback(() => {
    let active = true;
    listEvents().then((d) => active && setEvents(d)).catch((e) => active && setError(msg(e))).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);
  useEffect(load, [load]);

  const upcoming = events.filter((e) => new Date(e.date) >= new Date(new Date().toDateString()));
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return upcoming;
    return upcoming.filter((e) => e.name?.toLowerCase().includes(q) || e.location?.toLowerCase().includes(q));
  }, [upcoming, query]); // eslint-disable-line

  return (
    <Screen app tabs eyebrow="Your dashboard" title={profile?.name ? `Welcome back, ${profile.name.split(' ')[0]}` : 'Upcoming events'} subtitle="Pick an event to reserve and add your services.">
      <Badge bg={colors.green} style={{ marginBottom: 14 }}>{upcoming.length} event{upcoming.length === 1 ? '' : 's'} open for booking</Badge>
      {!loading && upcoming.length > 0 ? <Field value={query} onChangeText={setQuery} placeholder="Search events by name or location" testID="event-search" /> : null}
      {loading ? <Spinner label="Loading events…" /> : null}
      <ErrorMessage message={error} />
      {!loading && !error && upcoming.length === 0 ? <Empty emoji="🎟" title="Nothing open for booking yet" body="No events are open for booking right now. Please check back soon, or contact us if you'd like to list one." /> : null}
      {!loading && upcoming.length > 0 && filtered.length === 0 ? <Empty emoji="🔍" title={`No events match "${query}"`} body="Try a different search." /> : null}
      <Grid>{filtered.map((event, i) => <EventCard key={event.id} event={event} index={i} onPress={() => navigation.navigate('EventDetails', { eventId: event.id })} />)}</Grid>
    </Screen>
  );
}

/* ------------------------------ Event details ------------------------------ */
export function EventDetails({ navigation, route }) {
  const { eventId } = route.params;
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useEffect(() => {
    let active = true;
    getEvent(eventId).then((d) => { if (!active) return; if (!d) setError('This event could not be found.'); else setEvent(d); }).catch((e) => active && setError(msg(e))).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [eventId]);
  if (loading) return <Screen back><Spinner label="Loading event…" /></Screen>;
  if (error) return <Screen back><ErrorMessage message={error} /></Screen>;
  if (!event) return null;
  const spotsLeft = Math.max(0, (event.capacity || 0) - (event.reservedCount || 0));
  const full = spotsLeft === 0;
  return (
    <Screen back>
      <BookingStepper current="event" />
      <FadeIn>
        <Brut contentStyle={{ overflow: 'hidden' }} style={{ marginBottom: 16 }}>
          <Photo uri={event.imageUrl} style={{ height: 210, width: '100%' }} bg={colors.pink} fallback={<Text bold size={72}>{event.name?.charAt(0)}</Text>} />
        </Brut>
      </FadeIn>
      <FadeIn delay={100}>
        <Text bold size={30} style={{ lineHeight: 34, letterSpacing: -0.8 }}>{event.name}</Text>
        <Muted style={{ marginTop: 4 }}>{formatDate(event.date)} · {event.location}</Muted>
        <Text style={{ marginTop: 14, lineHeight: 23 }}>{event.description}</Text>
      </FadeIn>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 18 }}>
        {[['Capacity', event.capacity, colors.blue], ['Spots left', spotsLeft, colors.green], ['Base price', formatCurrency(event.price), colors.yellow]].map(([l, v, c], i) => (
          <Pop key={l} delay={150 + i * 80} style={{ flex: 1 }}>
            <Brut bg={c} offset={4} contentStyle={{ padding: 10 }}>
              <Text bold size={10} color={c === colors.blue ? colors.white : colors.ink} style={{ textTransform: 'uppercase' }}>{l}</Text>
              <Text bold size={16} color={c === colors.blue ? colors.white : colors.ink} style={{ marginTop: 2 }}>{v}</Text>
            </Brut>
          </Pop>
        ))}
      </View>
      <View style={{ marginTop: 24 }}>
        {full ? (
          <View style={{ backgroundColor: colors.grey, borderWidth: border, borderColor: colors.line, borderRadius: 8, padding: 14 }}><Text bold>This event has reached full capacity. Please check other events.</Text></View>
        ) : (
          <Button title="Select services" icon="arrow" full onPress={() => navigation.navigate('ServiceSelection', { eventId: event.id })} testID="select-services" />
        )}
      </View>
    </Screen>
  );
}

/* ------------------------------ Service selection ------------------------------ */
function ServiceSection({ category, options, selection, onChange }) {
  const [open, setOpen] = useState(false);
  function selectOption(option) {
    if (selection?.optionId === option.id) { onChange(null); return; }
    onChange({ optionId: option.id, name: option.name, category: category.key, categoryLabel: category.label, price: option.price, unit: category.unit, quantity: 1, subtotal: option.price });
  }
  function changeQuantity(qty) {
    // '' while the box is being retyped; counts as 1 in the bill until a number is entered.
    const quantity = qty === '' ? '' : Math.max(1, Math.floor(Number(qty)) || 1);
    onChange({ ...selection, quantity, subtotal: selection.price * (Number(quantity) || 1) });
  }
  const qtyLabel = { 'per guest': 'Number of guests', 'per hour': 'Number of hours', 'per vehicle': 'Number of vehicles', 'per package': 'Number of packages' }[category.unit];
  return (
    <Brut style={{ marginBottom: 10 }} bg={selection ? '#EDEDED' : colors.white}>
      <Pressable onPress={() => setOpen((o) => !o)} testID={`svc-${category.key}`} style={{ padding: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Icon name={category.key} size={22} />
          <Text bold size={16}>{category.label}</Text>
          {selection ? <Badge bg={colors.green}>{selection.name}</Badge> : null}
        </View>
        {selection ? <Text bold color={colors.ink}>{formatCurrency(selection.subtotal)}</Text> : null}
        <View style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}><Icon name="next" size={18} stroke={3} /></View>
      </Pressable>
      {open ? (
        <View style={{ borderTopWidth: thin, borderColor: colors.line, padding: 12, gap: 10 }}>
          {options.length === 0 ? <Muted>No options available yet for this category.</Muted> : null}
          {options.map((o) => {
            const sel = selection?.optionId === o.id;
            return (
              <Pressable key={o.id} onPress={() => selectOption(o)} testID={`opt-${o.id}`}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderWidth: thin, borderColor: colors.line, borderRadius: 8, padding: 10, backgroundColor: sel ? colors.yellow : colors.white }}>
                  <View style={{ flex: 1 }}><Text bold>{o.name}</Text><Muted style={{ fontSize: 12 }}>{formatCurrency(o.price)} · {category.unit}</Muted></View>
                  {sel ? <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={14} color={colors.white} stroke={3.5} /></View> : null}
                </View>
              </Pressable>
            );
          })}
          {selection && qtyLabel ? (
            <QuantityStepper label={qtyLabel} value={selection.quantity} onChange={changeQuantity} testID={`qty-${category.key}`} />
          ) : null}
        </View>
      ) : null}
    </Brut>
  );
}

export function ServiceSelection({ navigation, route }) {
  const { eventId } = route.params;
  const [event, setEvent] = useState(null);
  const [services, setServices] = useState([]);
  const [selections, setSelections] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  useEffect(() => {
    let active = true;
    Promise.all([getEvent(eventId), listServices()]).then(([ev, sv]) => {
      if (!active) return;
      if (!ev) { setError('This event could not be found.'); return; }
      setEvent(ev); setServices(sv);
    }).catch((e) => active && setError(msg(e))).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [eventId]);
  const selectedList = useMemo(() => Object.values(selections).filter(Boolean), [selections]);
  const total = useMemo(() => calculateTotal(event?.price, selectedList), [event, selectedList]);
  if (loading) return <Screen back><Spinner label="Loading services…" /></Screen>;
  if (error) return <Screen back><ErrorMessage message={error} /></Screen>;
  return (
    <View style={{ flex: 1 }}>
      <Screen back title="Select services" subtitle={`For ${event?.name}. Choose any of the services below — all optional.`}>
        <BookingStepper current="services" />
        {SERVICE_CATEGORIES.map((category) => (
          <ServiceSection key={category.key} category={category} options={services.filter((s) => s.category === category.key)} selection={selections[category.key]} onChange={(v) => setSelections((s) => ({ ...s, [category.key]: v }))} />
        ))}
        <View style={{ height: 90 }} />
      </Screen>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.yellow, borderTopWidth: border, borderColor: colors.line, padding: 14, paddingBottom: 22, alignItems: 'center' }}>
        <View style={{ width: '100%', maxWidth: 760, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View><Text bold size={11} style={{ textTransform: 'uppercase' }}>Total</Text><Text bold size={24}>{formatCurrency(total)}</Text></View>
          <Button title="Continue" variant="dark" icon="arrow" onPress={() => navigation.navigate('BookingConfirmation', { eventId, services: selectedList.map((x) => ({ ...x, quantity: Number(x.quantity) || 1 })), total })} testID="continue" />
        </View>
      </View>
    </View>
  );
}

/* ------------------------------ Booking confirmation ------------------------------ */
export function BookingConfirmation({ navigation, route }) {
  const { eventId, services = [], total = 0 } = route.params;
  const { currentUser } = useAuth();
  const toast = useToast();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    let active = true;
    getEvent(eventId).then((d) => active && setEvent(d)).catch((e) => active && setError(msg(e))).finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [eventId]);
  async function confirm() {
    setSubmitting(true); setError(null);
    try {
      const reservationId = await createReservation({ userId: currentUser.uid, eventId, services, totalPrice: total });
      goTab('Bookings', { justBooked: reservationId });
      toast.success("Booking confirmed — you'll find it in My Bookings.");
    } catch (err) {
      setError(msg(err));
      toast.error('Could not confirm your booking. Please try again.');
    } finally { setSubmitting(false); }
  }
  if (loading) return <Screen back><Spinner label="Preparing your summary…" /></Screen>;
  return (
    <Screen back title="Confirm your booking" subtitle="Review everything before you confirm.">
      <BookingStepper current="confirm" />
      <Card style={{ marginBottom: 10 }} bg={colors.white}>
        <Text bold size={11} style={{ textTransform: 'uppercase' }} color={colors.muted}>Event</Text>
        <H2>{event?.name}</H2>
        <Muted>{formatDate(event?.date)} · {event?.location}</Muted>
      </Card>
      <View style={{ marginBottom: 14 }}>
        <BillSummary
          title="Your bill"
          extraRows={[{ label: 'Event base price', detail: event?.name, subtotal: Number(event?.price) || 0 }]}
          items={services.map((s) => ({ ...s, label: s.categoryLabel }))}
          total={total}
          testID="reservation-bill"
        />
        {services.length === 0 ? <Muted style={{ marginTop: 8, fontSize: 12 }}>No additional services selected.</Muted> : null}
      </View>
      <ErrorMessage message={error} />
      <Button title={submitting ? 'Confirming…' : 'Confirm booking'} variant="green" full loading={submitting} onPress={confirm} testID="confirm-booking" />
    </Screen>
  );
}

/* ------------------------------ My bookings ------------------------------ */
export function MyBookings({ navigation, tab }) {
  const { currentUser } = useAuth();
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const toast = useToast();
  const load = useCallback(async () => {
    setLoading(true);
    try { setReservations(await listUserReservations(currentUser.uid)); } catch (err) { setError(msg(err)); } finally { setLoading(false); }
  }, [currentUser]);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  async function handleCancel(r) {
    setActionError(null); setCancellingId(r.id);
    try { await cancelReservation(r); await load(); toast.success('Booking cancelled.'); }
    catch (err) { setActionError(msg(err)); toast.error('Could not cancel this booking. Please try again.'); }
    finally { setCancellingId(null); }
  }
  const body = (
    <>
      {loading ? <Spinner label="Loading your bookings…" /> : null}
      <ErrorMessage message={error} />
      <ErrorMessage message={actionError} />
      {!loading && reservations.length === 0 ? <Empty emoji="🎫" title="You haven't reserved anything yet." action={<Button title="Browse events" onPress={() => goTab('Events')} />} /> : null}
      <Grid>{reservations.map((r, i) => (
        <FadeIn key={r.id} delay={Math.min(i, 5) * 60}>
          <Card style={{ marginBottom: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1 }}><H3>{r.eventName}</H3><Muted>{formatDateTime(r.eventDate)}</Muted></View>
              <StatusBadge status={r.status} />
            </View>
            {r.services?.length > 0 || r.eventPrice !== undefined ? (
              <View style={{ marginTop: 12 }}>
                <BillSummary
                  title="Bill"
                  extraRows={r.eventPrice !== undefined && r.eventPrice !== null ? [{ label: 'Event base price', detail: null, subtotal: r.eventPrice }] : []}
                  items={(r.services || []).map((s) => ({ ...s, label: s.categoryLabel || SERVICE_CATEGORIES.find((c) => c.key === s.category)?.label || s.category }))}
                />
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 12, borderTopWidth: thin, borderColor: colors.line }}>
              <Text bold size={18}>{formatCurrency(r.totalPrice)}</Text>
              {r.status === 'pending' || r.status === 'confirmed' ? (
                <Button small variant="danger" title={cancellingId === r.id ? 'Cancelling…' : 'Cancel booking'} disabled={cancellingId === r.id} onPress={() => handleCancel(r)} testID={`cancel-${r.id}`} />
              ) : null}
            </View>
          </Card>
        </FadeIn>
      ))}</Grid>
    </>
  );
  return <Screen app={!!tab} tabs={!!tab} back={!tab} eyebrow={tab ? 'Event reservations' : undefined} title="My bookings" subtitle="Your event reservations and their status." onRefresh={load} refreshing={loading}>{body}</Screen>;
}
