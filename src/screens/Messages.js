import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, Pressable, ScrollView, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { colors, border, thin, fonts } from '../theme';
import { Text, H3, Muted, Button, Brut, Badge, FadeIn, Spinner, ErrorMessage, Empty, StatusBadge } from '../components/ui';
import Icon from '../components/Icon';
import { Screen } from '../components/shell';
import { goTab } from '../nav';
import { listThreads, getThread, sendMessage, announceMessagesChanged } from '../api/messages';
import { categoryLabel, bookingServicesLabel } from '../api/marketplace';
import { formatCurrency, formatDate } from '../utils/priceCalc';
import { useAuth } from '../context/AuthContext';
import { toFriendlyMessage } from '../utils/errors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const THREAD_POLL_MS = 8000;
const LIST_POLL_MS = 20000;
const msgOf = (e) => (typeof e === 'string' ? e : toFriendlyMessage(e));

function timeLabel(value) {
  const d = new Date(value);
  if (d.toDateString() === new Date().toDateString()) return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
}

/* ------------------------------ Inbox ------------------------------ */
export function Messages({ navigation, tab }) {
  const { isVendor } = useAuth();
  const [threads, setThreads] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(() => {
    listThreads().then(setThreads).catch((e) => { setError(msgOf(e)); setThreads((t) => t || []); });
  }, []);
  useFocusEffect(useCallback(() => { load(); const t = setInterval(load, LIST_POLL_MS); return () => clearInterval(t); }, [load]));
  return (
    <Screen app={!!tab} tabs={!!tab} back={!tab} eyebrow="Inbox" title="Messages" subtitle="Every booking request has its own conversation with the vendor or customer." onRefresh={load} refreshing={false}>
      <ErrorMessage message={error} />
      {threads === null ? <Spinner label="Loading conversations…" /> : null}
      {threads && threads.length === 0 ? (
        <Empty emoji="💬" title="No conversations yet" body={isVendor ? 'When a customer sends you a booking request, you can chat with them here.' : 'Send a booking request to a vendor and you can chat with them here.'}
          action={!isVendor ? <Button title="Find a vendor" onPress={() => navigation.navigate('Browse')} /> : null} />
      ) : null}
      {(threads || []).map((t, i) => (
        <FadeIn key={t.bookingId} delay={Math.min(i, 6) * 50}>
          <Brut onPress={() => navigation.navigate('Chat', { bookingId: t.bookingId })} bg={t.unread ? colors.yellow : colors.white} offset={4} style={{ marginBottom: 6 }} contentStyle={{ padding: 12, flexDirection: 'row', gap: 12 }} testID={`thread-${t.bookingId}`}>
            <View style={{ width: 44, height: 44, borderRadius: 8, backgroundColor: colors.pink, borderWidth: border, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }}>
              <Text bold size={18}>{t.otherName?.charAt(0)?.toUpperCase() || '?'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text bold={!!t.unread} semi={!t.unread} numberOfLines={1} style={{ flex: 1 }}>{t.otherName}</Text>
                <Text size={11} color={colors.muted}>{timeLabel(t.lastActivity)}</Text>
              </View>
              <Text size={12} color={colors.muted} numberOfLines={1}>{bookingServicesLabel(t)} for {formatDate(t.eventDate)}{t.amount ? ` · ${formatCurrency(t.amount)}` : ''}</Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 2 }}>
                <Text size={13} numberOfLines={1} style={{ flex: 1 }} color={t.unread ? colors.ink : colors.muted}>{t.lastMessage ? `${t.lastMessage.mine ? 'You: ' : ''}${t.lastMessage.body}` : 'No messages yet'}</Text>
                {t.unread > 0 ? <View style={{ minWidth: 22, height: 22, paddingHorizontal: 5, borderRadius: 11, backgroundColor: colors.pink, borderWidth: 2, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' }}><Text bold size={11}>{t.unread}</Text></View> : null}
              </View>
            </View>
          </Brut>
        </FadeIn>
      ))}
    </Screen>
  );
}

/* ------------------------------ Conversation ------------------------------ */
export function Chat({ navigation, route }) {
  const { bookingId } = route.params;
  const insets = useSafeAreaInsets();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);
  const scrollRef = useRef(null);
  const lastCount = useRef(0);

  const load = useCallback((first = false) => {
    getThread(bookingId).then((d) => {
      setData(d);
      if (first || d.messages.length !== lastCount.current) announceMessagesChanged();
    }).catch((err) => { if (first) setError(msgOf(err)); });
  }, [bookingId]);
  useFocusEffect(useCallback(() => { load(true); const t = setInterval(() => load(false), THREAD_POLL_MS); return () => clearInterval(t); }, [load]));

  useEffect(() => {
    const count = data?.messages.length || 0;
    if (count !== lastCount.current) setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    lastCount.current = count;
  }, [data]);

  async function send() {
    const body = draft.trim();
    if (!body) return;
    setSending(true); setSendError(null);
    try {
      const m = await sendMessage(bookingId, body);
      setDraft('');
      setData((d) => ({ ...d, messages: [...d.messages, m] }));
    } catch (err) { setSendError(msgOf(err)); } finally { setSending(false); }
  }

  if (error) return <Screen back><ErrorMessage message={error} /><Button title="Back to messages" variant="light" onPress={() => navigation.navigate('Messages')} /></Screen>;
  if (!data) return <Screen back><Spinner label="Opening conversation…" /></Screen>;

  const { booking, messages } = data;
  const otherName = booking.myRole === 'vendor' ? booking.customerName : booking.vendorName;
  const readOnly = booking.myRole === 'admin';
  const goBooking = () => {
    if (booking.myRole === 'vendor') goTab('Listing', { tab: 'bookings' });
    else if (booking.myRole === 'customer') goTab('Requests');
    else navigation.navigate('AdminMarketplace');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={{ paddingTop: insets.top + 8, backgroundColor: colors.yellow, borderBottomWidth: border, borderColor: colors.line, paddingHorizontal: 14, paddingBottom: 12 }}>
        <View style={{ width: '100%', maxWidth: 760, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Messages'))} accessibilityLabel="Back to all conversations" testID="chat-back">
            <View style={{ width: 40, height: 40, backgroundColor: colors.white, borderWidth: border, borderColor: colors.line, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}><Icon name="back" size={20} stroke={3} /></View>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text bold size={17} numberOfLines={1}>{readOnly ? `${booking.customerName} and ${booking.vendorName}` : otherName}</Text>
            <Text size={12} numberOfLines={2}>{bookingServicesLabel(booking)} for {formatDate(booking.eventDate)}{booking.amount !== undefined && booking.amount !== null ? `, ${formatCurrency(booking.amount)}` : ''} · <Text semi size={12} onPress={goBooking}>View booking →</Text></Text>
          </View>
          <StatusBadge status={booking.status} />
        </View>
      </View>

      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={{ padding: 14, gap: 10, flexGrow: 1 }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: 760, alignSelf: 'center', gap: 10, flexGrow: 1 }}>
          {booking.message ? (
            <View style={{ alignSelf: 'center', backgroundColor: colors.white, borderWidth: thin, borderColor: colors.line, borderRadius: 8, padding: 10, maxWidth: 420 }}>
              <Text size={12} style={{ textAlign: 'center' }}><Text bold size={12}>Original request note: </Text>{booking.message}</Text>
            </View>
          ) : null}
          {messages.length === 0 ? <Muted style={{ textAlign: 'center', marginVertical: 30 }}>{readOnly ? 'No messages in this conversation.' : `Say hello to ${otherName} — ask a question or share details about your event.`}</Muted> : null}
          {messages.map((m) => {
            const mine = !readOnly && m.senderRole === booking.myRole;
            return (
              <FadeIn key={m.id} from={10} duration={250} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', alignItems: mine ? 'flex-end' : 'flex-start', maxWidth: '82%' }}>
                {readOnly ? <Text size={11} color={colors.muted} style={{ marginBottom: 2 }}>{m.senderName}</Text> : null}
                <View style={{ backgroundColor: mine ? colors.blue : colors.white, borderWidth: border, borderColor: colors.line, borderRadius: 10, borderBottomRightRadius: mine ? 2 : 10, borderBottomLeftRadius: mine ? 10 : 2, paddingHorizontal: 12, paddingVertical: 8 }}>
                  <Text color={mine ? colors.white : colors.ink} style={{ lineHeight: 21 }}>{m.body}</Text>
                </View>
                <Text size={10} color={colors.muted} style={{ marginTop: 2 }}>{timeLabel(m.createdAt)}{mine && m.read ? ' · Seen' : ''}</Text>
              </FadeIn>
            );
          })}
        </View>
      </ScrollView>

      {readOnly ? (
        <View style={{ borderTopWidth: border, borderColor: colors.line, padding: 14, paddingBottom: 14 + insets.bottom, backgroundColor: colors.white }}>
          <Text size={12} color={colors.muted}>Admins can read marketplace conversations but not post in them.</Text>
        </View>
      ) : (
        <View style={{ borderTopWidth: border, borderColor: colors.line, padding: 10, paddingBottom: 10 + insets.bottom, backgroundColor: colors.white }}>
          {sendError ? <ErrorMessage message={sendError} /> : null}
          <View style={{ width: '100%', maxWidth: 760, alignSelf: 'center', flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
            <View style={{ flex: 1, borderWidth: border, borderColor: colors.line, borderRadius: 8, backgroundColor: colors.white }}>
              <TextInput value={draft} onChangeText={setDraft} multiline maxLength={2000} placeholder={`Message ${otherName}`} placeholderTextColor="#8D897B" testID="chat-input"
                style={[{ fontFamily: fonts.medium, fontSize: 16, color: colors.ink, paddingHorizontal: 12, paddingVertical: 9, maxHeight: 120 }, Platform.OS === 'web' && { outlineStyle: 'none' }]} />
            </View>
            <Button title={sending ? '…' : 'Send'} variant="pink" onPress={send} disabled={sending || !draft.trim()} testID="chat-send" />
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}
