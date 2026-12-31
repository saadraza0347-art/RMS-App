import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Alert, Animated, Easing, Linking, Platform, Pressable, ScrollView, View, RefreshControl, KeyboardAvoidingView, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { goTab, afterLogout } from '../nav';
import Svg, { Path, Circle } from 'react-native-svg';
import { colors, border, thin, radius } from '../theme';
import { Text, H2, FadeIn, Brut, Badge, Button, Sheet } from './ui';
import Icon from './Icon';
import { useAuth } from '../context/AuthContext';
import { logoutUser } from '../firebase/auth';
import { getUnreadMessageCount, onMessagesChanged } from '../api/messages';
import { listNotifications } from '../api/notifications';

/* ------------------------------ responsive layout ------------------------------ */
/** wide = laptop/desktop/tablet width: top navigation bar, 1180px content and multi-column grids. */
export function useLayout() {
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  return { width, wide, maxW: wide ? 1180 : 760, cols: width >= 1300 ? 3 : wide ? 2 : 1, gutter: wide ? 28 : 16 };
}
/** Lays children out in 1 column on phones and 2-3 columns on wide screens. */
export function Grid({ children, cols, gap = 16, style }) {
  const L = useLayout();
  const n = cols ? Math.min(cols, L.cols) : L.cols;
  const items = React.Children.toArray(children).filter(Boolean);
  if (n <= 1) return <View style={style}>{items}</View>;
  return (
    <View style={[{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -gap / 2 }, style]}>
      {items.map((c, i) => <View key={c.key ?? i} style={{ width: `${100 / n}%`, paddingHorizontal: gap / 2 }}>{c}</View>)}
    </View>
  );
}

/* ------------------------------ confirm / links ------------------------------ */
export function confirmAsync(title, message) {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(message ? `${title}\n\n${message}` : title));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'No', style: 'cancel', onPress: () => resolve(false) },
      { text: 'Yes', style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) })
  );
}
export const openUrl = (url) => Linking.openURL(url).catch(() => {});

/* ------------------------------ toasts ------------------------------ */
const ToastContext = createContext(null);
let idCounter = 0;
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef({});
  const dismiss = useCallback((id) => {
    setToasts((t) => t.filter((x) => x.id !== id));
    clearTimeout(timers.current[id]);
    delete timers.current[id];
  }, []);
  const push = useCallback((message, { type = 'info', duration = 4200 } = {}) => {
    const id = ++idCounter;
    setToasts((t) => [...t.slice(-2), { id, message, type }]);
    timers.current[id] = setTimeout(() => dismiss(id), duration);
    return id;
  }, [dismiss]);
  const api = useRef({}).current;
  api.push = push; api.dismiss = dismiss;
  api.success = (m, o) => push(m, { ...o, type: 'success' });
  api.error = (m, o) => push(m, { ...o, type: 'error' });
  api.info = (m, o) => push(m, { ...o, type: 'info' });
  const insets = useSafeAreaInsets();
  return (
    <ToastContext.Provider value={api}>
      {children}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 14, right: 14, top: insets.top + 8, zIndex: 999, alignItems: 'center' }}>
        {toasts.map((t) => <ToastItem key={t.id} toast={t} onDismiss={() => dismiss(t.id)} />)}
      </View>
    </ToastContext.Provider>
  );
}
export function useToast() {
  const c = useContext(ToastContext);
  if (!c) throw new Error('useToast must be used within ToastProvider');
  return c;
}
function ToastItem({ toast, onDismiss }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.spring(v, { toValue: 1, friction: 6, tension: 140, useNativeDriver: true }).start(); }, []); // eslint-disable-line
  const bg = toast.type === 'error' ? colors.red : colors.ink;
  const fg = colors.white;
  return (
    <Animated.View style={{ width: '100%', maxWidth: 520, marginBottom: 8, opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [-40, 0] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }}>
      <Brut bg={bg} onPress={onDismiss} shadow="lg" contentStyle={{ padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name={toast.type === 'error' ? 'close' : 'check'} size={20} stroke={3} color={fg} />
        <Text bold size={14} color={fg} style={{ flex: 1 }}>{toast.message}</Text>
      </Brut>
    </Animated.View>
  );
}

/* ------------------------------ brand ------------------------------ */
export function BrandMark({ light }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <View style={{ width: 34, height: 34, backgroundColor: colors.ink, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.white} strokeWidth={2.4}>
          <Path d="M12 21s7-6.2 7-11.2A7 7 0 0 0 5 9.8C5 14.8 12 21 12 21Z" strokeLinejoin="round" />
          <Circle cx="12" cy="9.8" r="2.4" fill={colors.white} stroke="none" />
        </Svg>
      </View>
      <Text bold size={22} color={light ? colors.white : colors.ink} style={{ letterSpacing: -0.6 }}>RMS</Text>
    </View>
  );
}

/* ------------------------------ link resolver (web path -> screen) ------------------------------ */
export function goToPath(navigation, path) {
  if (!path) return;
  const [p] = path.split('?');
  const parts = p.split('/').filter(Boolean);
  const nav = (name, params) => navigation.navigate(name, params);
  if (!parts.length) return goTab(undefined);
  switch (parts[0]) {
    case 'dashboard': return goTab('Events');
    case 'my-bookings': return goTab('Bookings');
    case 'my-service-bookings': return goTab('Requests');
    case 'messages': return parts[1] ? nav('Chat', { bookingId: parts[1] }) : nav('Messages');
    case 'vendor': return goTab('Listing');
    case 'vendors': return nav('VendorDetail', { vendorId: parts[1] });
    case 'events': return nav('EventDetails', { eventId: parts[1] });
    case 'profile': return goTab('Profile');
    case 'admin': {
      const map = { reservations: 'AdminReservations', vendors: 'AdminVendors', marketplace: 'AdminMarketplace', events: 'AdminEvents', services: 'AdminServices', users: 'AdminUsers', schedule: 'AdminSchedule', inbox: 'AdminInbox' };
      return parts[1] && map[parts[1]] ? nav(map[parts[1]]) : goTab('Admin');
    }
    default: return goTab(undefined);
  }
}

/* ------------------------------ unread counters (30s polling like the web app) ------------------------------ */
export function useUnreadMessages(enabled = true) {
  const [count, setCount] = useState(0);
  const refresh = useCallback(() => { getUnreadMessageCount().then(setCount).catch(() => {}); }, []);
  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    const timer = setInterval(refresh, 30000);
    const off = onMessagesChanged(refresh);
    return () => { clearInterval(timer); off(); };
  }, [enabled, refresh]);
  return count;
}
export function useUnreadNotifications(enabled = true) {
  const [count, setCount] = useState(0);
  const refresh = useCallback(() => { listNotifications().then((d) => setCount(d.unreadCount)).catch(() => {}); }, []);
  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    const timer = setInterval(refresh, 30000);
    const off = onMessagesChanged(refresh);
    return () => { clearInterval(timer); off(); };
  }, [enabled, refresh]);
  return count;
}

function CountDot({ count }) {
  if (!count) return null;
  return (
    <View style={{ position: 'absolute', top: -6, right: -6, minWidth: 20, height: 20, paddingHorizontal: 4, backgroundColor: colors.red, borderWidth: 2, borderColor: colors.white, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }}>
      <Text bold size={10} color={colors.white}>{count > 9 ? '9+' : count}</Text>
    </View>
  );
}

/** Quiet, professional back control: square icon button with a label, soft hover. */
export function BackButton({ onPress, label = 'Back' }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable onPress={onPress} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)} accessibilityRole="button" accessibilityLabel={label} style={{ alignSelf: 'flex-start', marginBottom: 16 }} testID="back">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: hover ? colors.ink : colors.white, borderWidth: 1, borderColor: hover ? colors.ink : colors.line, alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 2px rgba(17,17,19,0.06)' }}>
          <Icon name="back" size={16} stroke={2.4} color={hover ? colors.white : colors.ink} />
        </View>
        <Text semi size={14} color={hover ? colors.ink : colors.muted}>{label}</Text>
      </View>
    </Pressable>
  );
}

/** Logged-in top bar: brand, messages icon (customer/admin) with unread badge, notification bell. */
export function AppHeader({ showMessages = true }) {
  const navigation = useNavigation();
  const { currentUser, isVendor } = useAuth();
  const unreadMsgs = useUnreadMessages(!!currentUser);
  const unreadNotes = useUnreadNotifications(!!currentUser);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 14 }}>
      <Pressable onPress={() => goTab(undefined)}><BrandMark /></Pressable>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        {showMessages && !isVendor ? (
          <Pressable onPress={() => navigation.navigate('Messages')} accessibilityLabel="Messages" testID="hdr-messages">
            <View style={iconBtn}><Icon name="chat" size={20} /><CountDot count={unreadMsgs} /></View>
          </Pressable>
        ) : null}
        <Pressable onPress={() => navigation.navigate('Notifications')} accessibilityLabel="Notifications" testID="hdr-bell">
          <View style={iconBtn}><Icon name="bell" size={20} /><CountDot count={unreadNotes} /></View>
        </Pressable>
        <LogoutButton compact />
      </View>
    </View>
  );
}
/** Log out, always reachable from the top bar. */
function LogoutButton({ compact }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable onPress={() => logoutUser()} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)} accessibilityRole="button" accessibilityLabel="Log out" testID="logout">
      <View style={compact ? iconBtn : { height: 40, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, backgroundColor: hover ? colors.ink : colors.white, borderWidth: 1, borderColor: hover ? colors.ink : colors.line, borderRadius: 12 }}>
        <Icon name="logout" size={18} color={!compact && hover ? colors.white : colors.ink} />
        {compact ? null : <Text semi size={14} color={hover ? colors.white : colors.ink}>Log out</Text>}
      </View>
    </Pressable>
  );
}
const iconBtn = { width: 40, height: 40, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 12, alignItems: 'center', justifyContent: 'center' };

/* ------------------------------ Screen ------------------------------ */
/**
 * Page container. `back` shows a back chip, `app` shows the logged-in header,
 * `bottomPad` leaves room for the tab bar. Content is capped at 760px and centred so the same
 * screens also look right on a desktop browser/window (Expo web).
 */
export function Screen({ title, eyebrow, subtitle, back, app, children, scroll = true, onRefresh, refreshing, tabs, right, bg = colors.paper, noPad, header }) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { currentUser } = useAuth();
  const L = useLayout();
  const topNav = L.wide && !!currentUser && !app && !tabs;
  const inner = (
    <View style={{ width: '100%', maxWidth: L.maxW, alignSelf: 'center', paddingHorizontal: noPad ? 0 : L.gutter }}>
      {app && !L.wide ? <AppHeader /> : null}
      {back ? <BackButton onPress={() => (navigation.canGoBack() ? navigation.goBack() : currentUser ? goTab(undefined) : navigation.navigate('Splash'))} /> : null}
      {header}
      {title ? (
        <FadeIn style={{ marginBottom: 16 }}>
          {eyebrow ? <Badge bg={colors.pink} style={{ marginBottom: 8 }}>{eyebrow}</Badge> : null}
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
            <Text bold size={30} style={{ flex: 1, lineHeight: 36, letterSpacing: -0.7 }}>{title}</Text>
            {right}
          </View>
          {subtitle ? <Text color={colors.muted} style={{ marginTop: 6, lineHeight: 21 }}>{subtitle}</Text> : null}
        </FadeIn>
      ) : null}
      {children}
    </View>
  );
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {topNav ? <StandaloneTopNav /> : null}
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: (L.wide ? 0 : insets.top) + (L.wide ? 28 : 12), paddingBottom: (tabs && !L.wide ? 110 : 40) + insets.bottom }}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.ink} /> : undefined}
        >
          {inner}
        </ScrollView>
      ) : (
        <View style={{ flex: 1, paddingTop: (L.wide ? 0 : insets.top) + (L.wide ? 24 : 12) }}>{inner}</View>
      )}
    </KeyboardAvoidingView>
  );
}

/* ------------------------------ bottom tab bar ------------------------------ */
const TAB_META = {
  Events: { label: 'Events', icon: 'home', color: colors.yellow },
  Find: { label: 'Services', icon: 'search', color: colors.pink },
  Bookings: { label: 'Bookings', icon: 'bookings', color: colors.purple },
  Requests: { label: 'Requests', icon: 'requests', color: colors.green },
  MessagesTab: { label: 'Messages', icon: 'chat', color: colors.orange },
  Profile: { label: 'Profile', icon: 'user', color: colors.purple },
  Listing: { label: 'My Services', icon: 'home', color: colors.yellow },
  Admin: { label: 'Admin', icon: 'shield', color: colors.green },
};
function TopNavBar({ routes, activeName, onNavigate, unread }) {
  const insets = useSafeAreaInsets();
  const nav = useNavigation();
  const { isVendor, currentUser } = useAuth();
  const unreadNotes = useUnreadNotifications(!!currentUser);
  const L = useLayout();
  return (
    <View style={{ backgroundColor: colors.white, borderBottomWidth: 1, borderColor: colors.line, paddingTop: insets.top + 14, paddingBottom: 14 }}>
      <View style={{ width: '100%', maxWidth: L.maxW, alignSelf: 'center', paddingHorizontal: L.gutter, flexDirection: 'row', alignItems: 'center', gap: 24 }}>
        <Pressable onPress={() => goTab(undefined)}><BrandMark /></Pressable>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          {routes.map((name) => {
            const meta = TAB_META[name] || { label: name, icon: 'all' };
            const focused = activeName === name;
            return (
              <Pressable key={name} testID={`tab-${name}`} accessibilityRole="button" accessibilityLabel={meta.label} onPress={() => { if (!focused) onNavigate(name); }}>
                <TopNavItem focused={focused} meta={meta} badge={name === 'MessagesTab' ? unread : 0} />
              </Pressable>
            );
          })}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {!isVendor ? (
            <Pressable onPress={() => nav.navigate('Messages')} accessibilityLabel="Messages" testID="hdr-messages">
              <View style={iconBtn}><Icon name="chat" size={20} /><CountDot count={unread} /></View>
            </Pressable>
          ) : null}
          <Pressable onPress={() => nav.navigate('Notifications')} accessibilityLabel="Notifications" testID="hdr-bell">
            <View style={iconBtn}><Icon name="bell" size={20} /><CountDot count={unreadNotes} /></View>
          </Pressable>
          <LogoutButton />
        </View>
      </View>
    </View>
  );
}
const ROLE_TABS = {
  customer: ['Find', 'Events', 'Bookings', 'Requests', 'Profile'],
  vendor: ['Listing', 'MessagesTab', 'Profile'],
  admin: ['Admin', 'Events', 'Find', 'MessagesTab', 'Profile'],
};
/** Same top bar, for signed-in pages that sit on top of the tabs (About, Contact, event details...). */
function StandaloneTopNav() {
  const { isAdmin, isVendor } = useAuth();
  const unread = useUnreadMessages(true);
  const role = isAdmin ? 'admin' : isVendor ? 'vendor' : 'customer';
  return <TopNavBar routes={ROLE_TABS[role]} activeName={null} onNavigate={(name) => goTab(name)} unread={unread} />;
}
function TopNavItem({ focused, meta, badge }) {
  const [hover, setHover] = useState(false);
  const v = useRef(new Animated.Value(focused ? 1 : 0)).current;
  useEffect(() => { Animated.spring(v, { toValue: focused ? 1 : 0, friction: 6, tension: 200, useNativeDriver: true }).start(); }, [focused]); // eslint-disable-line
  return (
    <Animated.View
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      style={{ transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.02] }) }, { translateY: hover && !focused ? -1 : 0 }], flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: focused ? colors.ink : colors.white, borderWidth: 1, borderColor: focused ? colors.ink : colors.line, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10, boxShadow: focused ? '0 4px 12px rgba(17,17,19,0.18)' : hover ? '0 4px 12px rgba(17,17,19,0.10)' : '0 1px 2px rgba(17,17,19,0.05)' }}
    >
      <Icon name={meta.icon} size={17} color={focused ? colors.white : colors.ink} />
      <Text semi size={14} color={focused ? colors.white : colors.ink}>{meta.label}</Text>
      <CountDot count={badge} />
    </Animated.View>
  );
}
export function TabBar({ state, navigation }) {
  const insets = useSafeAreaInsets();
  const unread = useUnreadMessages(true);
  const L = useLayout();
  if (L.wide) return <TopNavBar routes={state.routes.map((r) => r.name)} activeName={state.routes[state.index]?.name} onNavigate={(n) => navigation.navigate(n)} unread={unread} />;
  return (
    <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.white, borderTopWidth: 1, borderColor: colors.line, paddingBottom: Math.max(insets.bottom, 6), paddingTop: 8, flexDirection: 'row', justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', width: '100%', maxWidth: 760 }}>
        {state.routes.map((route, i) => {
          const meta = TAB_META[route.name] || { label: route.name, icon: 'all', color: colors.yellow };
          const focused = state.index === i;
          return (
            <Pressable key={route.key} style={{ flex: 1, alignItems: 'center' }} testID={`tab-${route.name}`} accessibilityRole="button" accessibilityLabel={meta.label} onPress={() => { if (!focused) navigation.navigate(route.name); }}>
              <TabItem focused={focused} meta={meta} badge={route.name === 'MessagesTab' ? unread : 0} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
function TabItem({ focused, meta, badge }) {
  const v = useRef(new Animated.Value(focused ? 1 : 0)).current;
  useEffect(() => { Animated.spring(v, { toValue: focused ? 1 : 0, friction: 5, tension: 180, useNativeDriver: true }).start(); }, [focused]); // eslint-disable-line
  return (
    <View style={{ alignItems: 'center' }}>
      <Animated.View style={{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -2] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }) }] }}>
        <View style={{ width: 46, height: 32, borderRadius: 16, backgroundColor: focused ? colors.ink : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={meta.icon} size={20} stroke={2} color={focused ? colors.white : colors.muted} />
          <CountDot count={badge} />
        </View>
      </Animated.View>
      <Text semi size={10} color={focused ? colors.ink : colors.muted} style={{ marginTop: 3 }}>{meta.label}</Text>
    </View>
  );
}

/* ------------------------------ public header + footer ------------------------------ */
const PUBLIC_LINKS = [
  ['Find vendors', 'Browse'], ['Services', 'Services'], ['How it works', 'HowItWorks'], ['Testimonials', 'Testimonials'], ['FAQ', 'FAQ'], ['About', 'About'], ['Contact', 'Contact'],
];
export function PublicHeader() {
  const navigation = useNavigation();
  const [open, setOpen] = useState(false);
  const L = useLayout();
  if (L.wide) {
    return (
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 18, gap: 16 }}>
        <Pressable onPress={() => navigation.navigate('Splash')}><BrandMark /></Pressable>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end', flex: 1 }}>
          {PUBLIC_LINKS.map(([label, route]) => <PublicLink key={route} label={label} onPress={() => navigation.navigate(route)} />)}
          <View style={{ width: 8 }} />
          <Button title="Log in" variant="light" small onPress={() => navigation.navigate('Login')} />
          <View style={{ width: 4 }} />
          <Button title="Get started" small onPress={() => navigation.navigate('Register')} />
        </View>
      </View>
    );
  }
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 14 }}>
        <Pressable onPress={() => navigation.navigate('Splash')}><BrandMark /></Pressable>
        <Pressable onPress={() => setOpen(true)} accessibilityLabel="Open menu" testID="menu-btn">
          <View style={iconBtn}><Icon name="menu" size={22} stroke={2.6} /></View>
        </Pressable>
      </View>
      <Sheet visible={open} onClose={() => setOpen(false)} title="Menu">
        {PUBLIC_LINKS.map(([label, route]) => (
          <Pressable key={route} onPress={() => { setOpen(false); navigation.navigate(route); }} style={{ paddingVertical: 14, borderBottomWidth: thin, borderColor: colors.line }}>
            <Text bold size={20}>{label}</Text>
          </Pressable>
        ))}
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 20, marginBottom: 20 }}>
          <Button title="Log in" variant="light" onPress={() => { setOpen(false); navigation.navigate('Login'); }} />
          <Button title="Get started" onPress={() => { setOpen(false); navigation.navigate('Register'); }} />
        </View>
      </Sheet>
    </>
  );
}
function PublicLink({ label, onPress }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable onPress={onPress} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)}>
      <View style={{ paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: hover ? colors.grey : 'transparent' }}>
        <Text semi size={14} color={hover ? colors.ink : '#3F3F46'}>{label}</Text>
      </View>
    </Pressable>
  );
}
export function Footer() {
  const lay = useLayout();
  const navigation = useNavigation();
  const L = ({ t, to, params }) => (
    <Pressable onPress={() => navigation.navigate(to, params)} style={{ paddingVertical: 5 }}><Text semi color={colors.white} size={14}>{t}</Text></Pressable>
  );
  return (
    <View style={{ backgroundColor: colors.ink, marginTop: 48, paddingVertical: lay.wide ? 40 : 28 }}>
      <View style={{ width: '100%', maxWidth: lay.maxW, alignSelf: 'center', paddingHorizontal: lay.gutter }}>
        <BrandMark light />
        <Text color="#CFCFCF" style={{ marginTop: 10, lineHeight: 20 }}>The easiest way to plan an event: find trusted vendors, send a request and chat, all in one place.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 24, gap: lay.wide ? 72 : 28 }}>
          <View>
            <Text bold color={colors.yellow} size={12} style={{ textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 6 }}>Explore</Text>
            <L t="Home" to="Splash" /><L t="Find vendors" to="Browse" /><L t="Services" to="Services" /><L t="How it works" to="HowItWorks" /><L t="Testimonials" to="Testimonials" /><L t="FAQ" to="FAQ" /><L t="About" to="About" />
          </View>
          <View>
            <Text bold color={colors.pink} size={12} style={{ textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 6 }}>Account</Text>
            <L t="Log in" to="Login" /><L t="Create account" to="Register" /><L t="Offer your services" to="Register" params={{ role: 'vendor' }} /><L t="Reset password" to="ForgotPassword" />
          </View>
          <View>
            <Text bold color={colors.green} size={12} style={{ textTransform: 'uppercase', letterSpacing: 1.5, marginBottom: 6 }}>Contact</Text>
            <Pressable onPress={() => openUrl('mailto:hello@rms.app')} style={{ paddingVertical: 5 }}><Text semi color={colors.white}>hello@rms.app</Text></Pressable>
            <Pressable onPress={() => openUrl('tel:+923001234567')} style={{ paddingVertical: 5 }}><Text semi color={colors.white}>+92 300 1234567</Text></Pressable>
            <L t="Send us a message" to="Contact" />
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 18, marginTop: 22, borderTopWidth: 2, borderColor: '#2A2A2E', paddingTop: 14 }}>
          <Text color="#9A9A9A" size={12}>© {new Date().getFullYear()} RMS</Text>
          <Pressable onPress={() => navigation.navigate('Terms')}><Text color="#CFCFCF" size={12}>Terms</Text></Pressable>
          <Pressable onPress={() => navigation.navigate('Privacy')}><Text color="#CFCFCF" size={12}>Privacy</Text></Pressable>
        </View>
      </View>
    </View>
  );
}

/** Public pages (logged out): header + content + footer, same as the website. */
export function PublicScreen({ title, eyebrow, subtitle, children, footer = true, back = false }) {
  const insets = useSafeAreaInsets();
  const L = useLayout();
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + (L.wide ? 20 : 12) }} keyboardShouldPersistTaps="handled">
        <View style={{ width: '100%', maxWidth: L.maxW, alignSelf: 'center', paddingHorizontal: L.gutter }}>
          <PublicHeader />
          {title ? (
            <FadeIn style={{ marginTop: L.wide ? 28 : 16, marginBottom: 20 }}>
              {eyebrow ? <Badge bg={colors.pink} style={{ marginBottom: 8 }}>{eyebrow}</Badge> : null}
              <Text bold size={34} style={{ lineHeight: 40, letterSpacing: -0.9 }}>{title}</Text>
              {subtitle ? <Text color={colors.muted} style={{ marginTop: 6, lineHeight: 21 }}>{subtitle}</Text> : null}
            </FadeIn>
          ) : null}
          {children}
        </View>
        {footer ? <Footer /> : null}
      </ScrollView>
    </View>
  );
}

/** Works for both visitors (public header/footer) and logged-in users (app screen with back button). */
export function Page({ children, tab, ...props }) {
  const { currentUser, loading } = useAuth();
  if (!loading && currentUser) return tab ? <Screen app tabs {...props}>{children}</Screen> : <Screen back {...props}>{children}</Screen>;
  return <PublicScreen {...props}>{children}</PublicScreen>;
}


/* ------------------------------ auth-aware site actions ------------------------------ */
/**
 * Marketing buttons ("Create account", "Offer your services"...) appear on pages that both visitors and
 * signed-in users can open. This hook makes each one do the sensible thing in either state.
 */
export function useSiteActions() {
  const navigation = useNavigation();
  const { currentUser, isVendor, isAdmin } = useAuth();
  const toast = useToast();
  const loggedIn = !!currentUser;
  const role = isAdmin ? 'admin' : isVendor ? 'vendor' : 'customer';
  return {
    loggedIn,
    role,
    register: () => navigation.navigate('Register'),
    login: () => navigation.navigate('Login'),
    offerServices: async () => {
      if (!loggedIn) return navigation.navigate('Register', { role: 'vendor' });
      if (isVendor) return goTab('Listing', { tab: 'profile' });
      if (isAdmin) { toast.info('Admins review vendors. Use a separate account to offer services.'); return undefined; }
      const ok = await confirmAsync('Offer your services?', 'You are signed in as a customer. To list a service you need a vendor account. Log out and create one now?');
      if (ok) { afterLogout.current = { name: 'Register', params: { role: 'vendor' } }; await logoutUser(); }
      return undefined;
    },
  };
}
