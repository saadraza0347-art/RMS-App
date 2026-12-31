import React, { useCallback, useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, border, thin } from '../theme';
import { Text, H2, H3, Muted, Field, Button, Brut, Badge, FadeIn, Pop, Spinner, ErrorMessage, Card, Empty, StatusBadge, StarRating } from '../components/ui';
import Icon from '../components/Icon';
import { Screen, Grid, useToast, confirmAsync, goToPath } from '../components/shell';
import { myServiceBookings, cancelServiceBooking, appealServiceBooking, createReview, categoryLabel, bookingItems, bookingServicesLabel } from '../api/marketplace';
import { BillSummary } from '../components/cards';
import { listNotifications, markNotificationRead, markAllNotificationsRead } from '../api/notifications';
import { announceMessagesChanged } from '../api/messages';
import { updateUserProfile, changePassword, logoutUser } from '../firebase/auth';
import { formatDate } from '../utils/priceCalc';
import { useAuth } from '../context/AuthContext';
import { toFriendlyMessage } from '../utils/errors';

const msg = (e) => (typeof e === 'string' ? e : toFriendlyMessage(e));

/* ------------------------------ My service bookings (Requests) ------------------------------ */
export function MyServiceBookings({ navigation, tab }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const load = useCallback(() => {
    setLoading(true);
    myServiceBookings().then(setBookings).catch((e) => setError(msg(e))).finally(() => setLoading(false));
  }, []);
  useFocusEffect(useCallback(() => { load(); }, [load]));
  return (
    <Screen app={!!tab} tabs={!!tab} back={!tab} eyebrow="Your requests" title="Service bookings" subtitle="Every request you've sent to a vendor, and its current status." onRefresh={load} refreshing={loading}>
      {loading && bookings.length === 0 ? <Spinner label="Loading your bookings…" /> : null}
      <ErrorMessage message={error} />
      {!loading && bookings.length === 0 ? <Empty emoji="📭" title="No service bookings yet." action={<Button title="Browse vendors" onPress={() => navigation.navigate('Browse')} />} /> : null}
      <Grid>{bookings.map((b, i) => <BookingRow key={b.id} booking={b} index={i} navigation={navigation} onReviewed={load} />)}</Grid>
    </Screen>
  );
}

function BookingRow({ booking, index, navigation, onReviewed }) {
  const [showReview, setShowReview] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [appealing, setAppealing] = useState(false);
  const [reason, setReason] = useState('');
  const [sending, setSending] = useState(false);
  const [appealError, setAppealError] = useState(null);
  const toast = useToast();
  const vendorName = booking.vendorId?.businessName;
  const appeal = booking.appeal;
  const canCancel = booking.status === 'pending';
  const canAppeal = booking.status === 'accepted' && !appeal;

  async function handleCancel() {
    if (!(await confirmAsync(`Cancel your request${vendorName ? ` with ${vendorName}` : ''}?`))) return;
    setCancelling(true);
    try { await cancelServiceBooking(booking.id); toast.success('Request cancelled.'); onReviewed(); }
    catch (err) { toast.error(err.message || 'Could not cancel this request.'); }
    finally { setCancelling(false); }
  }
  async function sendAppeal() {
    setSending(true); setAppealError(null);
    try { await appealServiceBooking(booking.id, reason); toast.success('Appeal sent to the vendor.'); setAppealing(false); setReason(''); onReviewed(); }
    catch (err) { setAppealError(msg(err)); }
    finally { setSending(false); }
  }
  return (
    <FadeIn delay={Math.min(index, 5) * 60}>
      <Card style={{ marginBottom: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 10 }}>
          <View style={{ flex: 1 }}>
            {vendorName ? (
              <Pressable onPress={() => navigation.navigate('VendorDetail', { vendorId: booking.vendorId._id })}><H3>{vendorName}</H3></Pressable>
            ) : <H3>{bookingServicesLabel(booking)} booking</H3>}
            <Muted>{vendorName ? `${bookingServicesLabel(booking)} for ` : ''}{formatDate(booking.eventDate)}</Muted>
          </View>
          <StatusBadge status={booking.status} />
        </View>
        {booking.totalAmount !== undefined && booking.totalAmount !== null ? (
          <View style={{ marginTop: 12 }}><BillSummary title="Bill" items={bookingItems(booking)} total={booking.totalAmount} testID={`bill-${booking.id}`} /></View>
        ) : null}

        {booking.status === 'accepted' && !appeal ? <Muted style={{ marginTop: 10, fontSize: 12 }}>{vendorName || 'The vendor'} has approved this booking, so only they can cancel it now. If you can no longer go ahead, send them an appeal.</Muted> : null}
        {booking.status === 'cancelled' ? <Muted style={{ marginTop: 10, fontSize: 12 }}>{booking.cancelledBy === 'vendor' ? `${vendorName || 'The vendor'} cancelled this booking.${booking.cancelReason ? ` Reason: ${booking.cancelReason}` : ''}` : 'You cancelled this request.'}</Muted> : null}

        {appeal ? (
          <View style={{ marginTop: 12, backgroundColor: appeal.status === 'granted' ? colors.pink : appeal.status === 'declined' ? colors.green : colors.yellow, borderWidth: thin, borderColor: colors.line, borderRadius: 8, padding: 12 }}>
            <Text bold>
              {appeal.status === 'open' && 'Appeal sent — waiting for the vendor'}
              {appeal.status === 'granted' && 'Appeal granted — the vendor cancelled this booking'}
              {appeal.status === 'declined' && 'Appeal declined — your booking is still on'}
            </Text>
            <Text style={{ marginTop: 4 }}>Your reason: “{appeal.reason}”</Text>
            {appeal.response ? <Text style={{ marginTop: 6 }}>Vendor's reply: “{appeal.response}”</Text> : null}
            {appeal.status === 'declined' ? <Text size={12} style={{ marginTop: 6 }}>You can still talk to the vendor through Messages.</Text> : null}
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 14, alignItems: 'center' }}>
          {booking.status === 'completed' && !showReview ? <Button small variant="green" title="Leave a review" onPress={() => setShowReview(true)} testID={`review-${booking.id}`} /> : null}
          <Button small variant="light" title="Message vendor" icon="chat" onPress={() => navigation.navigate('Chat', { bookingId: booking.id })} testID={`msg-${booking.id}`} />
          {canAppeal && !appealing ? <Button small variant="pink" title="Appeal cancellation" onPress={() => setAppealing(true)} testID={`appeal-${booking.id}`} /> : null}
          {canCancel ? <Button small variant="danger" title={cancelling ? 'Cancelling…' : 'Cancel request'} disabled={cancelling} onPress={handleCancel} testID={`cancel-${booking.id}`} /> : null}
        </View>

        {appealing ? (
          <View style={{ marginTop: 14, borderTopWidth: thin, borderColor: colors.line, paddingTop: 14 }}>
            <Field label="Why do you need to cancel?" value={reason} onChangeText={setReason} multiline maxLength={1000} placeholder="Explain what has changed. The vendor will read this and decide. You can send one appeal per booking." testID="appeal-reason" />
            <ErrorMessage message={appealError} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button small title={sending ? 'Sending…' : 'Send appeal'} loading={sending} disabled={reason.trim().length < 10} onPress={sendAppeal} testID="send-appeal" />
              <Button small variant="light" title="Never mind" onPress={() => { setAppealing(false); setAppealError(null); }} />
            </View>
          </View>
        ) : null}

        {showReview ? <ReviewForm bookingId={booking.id} onDone={() => { setShowReview(false); onReviewed(); }} /> : null}
      </Card>
    </FadeIn>
  );
}

function ReviewForm({ bookingId, onDone }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const toast = useToast();
  async function submit() {
    setSubmitting(true); setError(null);
    try { await createReview({ bookingId, rating, comment }); onDone(); toast.success('Review submitted — thank you!'); }
    catch (err) { setError(msg(err)); toast.error('Could not submit your review. Please try again.'); }
    finally { setSubmitting(false); }
  }
  return (
    <View style={{ marginTop: 14, borderTopWidth: thin, borderColor: colors.line, paddingTop: 14 }}>
      <View style={{ marginBottom: 12 }}><StarRating value={rating} onChange={setRating} size={30} /></View>
      <Field value={comment} onChangeText={setComment} multiline placeholder="How was your experience?" testID="review-comment" />
      <ErrorMessage message={error} />
      <Button small title={submitting ? 'Submitting…' : 'Submit review'} loading={submitting} onPress={submit} testID="submit-review" />
    </View>
  );
}

/* ------------------------------ Profile ------------------------------ */
export function Profile({ navigation }) {
  const { currentUser, profile, setProfile } = useAuth();
  const toast = useToast();
  const [name, setName] = useState(profile?.name || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  async function save() {
    setSaving(true); setError(null); setSaved(false);
    try {
      await updateUserProfile(currentUser.uid, { name, phone });
      setProfile((p) => ({ ...p, name, phone }));
      setEditing(false); setSaved(true);
      toast.success('Profile updated.');
    } catch (err) { setError(msg(err)); toast.error('Could not save your changes. Please try again.'); }
    finally { setSaving(false); }
  }
  return (
    <Screen app tabs eyebrow="Account" title="Your profile" subtitle={profile?.role === 'admin' ? 'Administrator account' : profile?.role === 'vendor' ? 'Vendor account' : 'Regular account'}>
      {saved ? <Pop><View style={{ backgroundColor: colors.green, borderWidth: border, borderColor: colors.line, borderRadius: 8, padding: 12, marginBottom: 14 }}><Text bold>Profile updated.</Text></View></Pop> : null}
      <Card style={{ marginBottom: 12 }}>
        <Field label="Full name" value={name} onChangeText={setName} editable={editing} inputStyle={!editing && { backgroundColor: colors.grey }} testID="profile-name" />
        <Field label="Email" value={currentUser?.email || ''} editable={false} hint="Email cannot be changed." inputStyle={{ backgroundColor: colors.grey }} />
        <Field label="Phone number" value={phone} onChangeText={setPhone} editable={editing} keyboardType="phone-pad" inputStyle={!editing && { backgroundColor: colors.grey }} testID="profile-phone" />
        <ErrorMessage message={error} />
        {editing ? (
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Button title={saving ? 'Saving…' : 'Save changes'} loading={saving} onPress={save} testID="save-profile" />
            <Button title="Cancel" variant="light" onPress={() => { setEditing(false); setName(profile?.name || ''); setPhone(profile?.phone || ''); }} />
          </View>
        ) : <Button title="Edit profile" variant="light" onPress={() => setEditing(true)} testID="edit-profile" />}
      </Card>
      <ChangePasswordForm />
      <Text bold size={12} color={colors.muted} style={{ textTransform: 'uppercase', letterSpacing: 1.2, marginTop: 22, marginBottom: 10 }}>Help &amp; information</Text>
      <Card pad={0} style={{ marginBottom: 6 }}>
        {[['About RMS', 'About'], ['How it works', 'HowItWorks'], ['FAQ', 'FAQ'], ['Contact us', 'Contact'], ['Terms of service', 'Terms'], ['Privacy policy', 'Privacy']].map(([t, r], i, arr) => (
          <InfoRow key={r} label={t} last={i === arr.length - 1} onPress={() => navigation.navigate(r)} />
        ))}
      </Card>
    </Screen>
  );
}

function InfoRow({ label, onPress, last }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable onPress={onPress} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 15, backgroundColor: hover ? colors.grey : 'transparent', borderBottomWidth: last ? 0 : 1, borderColor: colors.line }}>
        <Text semi size={15}>{label}</Text>
        <Icon name="next" size={16} stroke={2.4} color={colors.muted} />
      </View>
    </Pressable>
  );
}

function ChangePasswordForm() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ current: '', next: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  async function submit() {
    setError(null);
    if (form.next !== form.confirm) { setError("The new passwords don't match."); return; }
    setSaving(true);
    try { await changePassword(form.current, form.next); toast.success('Password changed.'); setForm({ current: '', next: '', confirm: '' }); setOpen(false); }
    catch (err) { setError(msg(err)); }
    finally { setSaving(false); }
  }
  if (!open) {
    return (
      <Card bg={colors.white}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}><Text bold>Password</Text><Text size={12}>Change the password you use to log in</Text></View>
          <Button small variant="dark" title="Change" onPress={() => setOpen(true)} testID="change-password" />
        </View>
      </Card>
    );
  }
  return (
    <Card>
      <H3 style={{ marginBottom: 12 }}>Change password</H3>
      <Field label="Current password" value={form.current} onChangeText={(v) => update('current', v)} secureTextEntry testID="pw-current" />
      <Field label="New password" value={form.next} onChangeText={(v) => update('next', v)} secureTextEntry placeholder="At least 6 characters" testID="pw-new" />
      <Field label="Confirm new password" value={form.confirm} onChangeText={(v) => update('confirm', v)} secureTextEntry testID="pw-confirm" />
      <ErrorMessage message={error} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Button title={saving ? 'Saving…' : 'Change password'} loading={saving} onPress={submit} testID="pw-save" />
        <Button title="Cancel" variant="light" onPress={() => { setOpen(false); setError(null); setForm({ current: '', next: '', confirm: '' }); }} />
      </View>
    </Card>
  );
}

/* ------------------------------ Notifications (the bell) ------------------------------ */
function timeAgo(value) {
  const seconds = Math.max(1, Math.floor((Date.now() - new Date(value).getTime()) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}
export function Notifications({ navigation }) {
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const [loading, setLoading] = useState(true);
  const refresh = useCallback(() => {
    listNotifications().then(({ items: list, unreadCount }) => { setItems(list); setUnread(unreadCount); }).catch(() => {}).finally(() => setLoading(false));
  }, []);
  useFocusEffect(useCallback(() => { refresh(); const t = setInterval(refresh, 30000); return () => clearInterval(t); }, [refresh]));
  function openItem(n) {
    if (!n.read) {
      setItems((l) => l.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      markNotificationRead(n.id).then(announceMessagesChanged).catch(() => {});
    }
    if (n.link) goToPath(navigation, n.link);
  }
  function readAll() {
    setItems((l) => l.map((x) => ({ ...x, read: true })));
    setUnread(0);
    markAllNotificationsRead().then(announceMessagesChanged).catch(() => {});
  }
  return (
    <Screen back title="Notifications" onRefresh={refresh} refreshing={loading}
      right={unread > 0 ? <Button small variant="light" title="Mark all read" onPress={readAll} testID="mark-all" /> : null}>
      {loading ? <Spinner /> : null}
      {!loading && items.length === 0 ? <Empty emoji="🔔" title="Nothing yet." body="Updates about your bookings and messages will show up here." /> : null}
      {items.map((n, i) => (
        <FadeIn key={n.id} delay={Math.min(i, 6) * 40}>
          <Brut onPress={() => openItem(n)} bg={n.read ? colors.white : colors.yellow} offset={4} style={{ marginBottom: 6 }} contentStyle={{ padding: 12, flexDirection: 'row', gap: 10 }} testID={`note-${n.id}`}>
            <View style={{ width: 12, height: 12, borderRadius: 6, marginTop: 5, backgroundColor: n.read ? 'transparent' : colors.pink, borderWidth: n.read ? 0 : 2, borderColor: colors.line }} />
            <View style={{ flex: 1 }}>
              <Text bold>{n.title}</Text>
              {n.body ? <Text size={13} style={{ marginTop: 2 }} numberOfLines={3}>{n.body}</Text> : null}
              <Text size={11} color={colors.muted} style={{ marginTop: 4 }}>{timeAgo(n.createdAt)}</Text>
            </View>
          </Brut>
        </FadeIn>
      ))}
    </Screen>
  );
}
