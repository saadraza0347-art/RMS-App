import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Image, Platform, Pressable, TextInput, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { WebView } from 'react-native-webview';
import { colors, border, thin, categoryColor, fonts } from '../theme';
import { Text, Brut, Badge, Photo, Muted, FadeIn, Button, H3, Sheet } from './ui';
import Icon, { Star } from './Icon';
import { formatCurrency, formatDate } from '../utils/priceCalc';
import { categoryLabel, getOfferings, offeringFor, uploadImages } from '../api/marketplace';
import { imgUrl } from '../config';

export const toImageUrl = imgUrl;

export function CategoryTile({ category, size = 40 }) {
  return (
    <View style={{ width: size, height: size, backgroundColor: categoryColor[category] || colors.yellow, borderWidth: thin, borderColor: colors.line, borderRadius: 8, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={category || 'all'} size={size * 0.55} />
    </View>
  );
}

/** Vendor card: photo on top, details underneath, in a hard-shadow box. */
export function VendorCard({ vendor, category, onPress, index = 0 }) {
  const offerings = getOfferings(vendor);
  const shown = offeringFor(vendor, category);
  const others = offerings.length - 1;
  const distanceKm = vendor.distanceMeters != null ? (vendor.distanceMeters / 1000).toFixed(1) : null;
  return (
    <FadeIn delay={Math.min(index, 6) * 70}>
      <Brut onPress={onPress} style={{ marginBottom: 8 }} contentStyle={{ overflow: 'hidden' }} testID={`vendor-${vendor.id}`}>
        <View>
          <Photo
            uri={vendor.images?.[0]}
            style={{ height: 170, width: '100%', borderBottomWidth: border, borderColor: colors.line }}
            bg={categoryColor[shown?.category] || colors.yellow}
            fallback={<><Icon name={shown?.category || 'all'} size={40} /><Text bold size={12} style={{ marginTop: 4 }}>No photo yet</Text></>}
          />
          <Badge bg={colors.green} style={{ position: 'absolute', top: 10, left: 10 }}>Accepting bookings</Badge>
          {distanceKm ? <Badge bg={colors.ink} color={colors.white} style={{ position: 'absolute', top: 10, right: 10 }}>{distanceKm} km away</Badge> : null}
        </View>
        <View style={{ padding: 12 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text bold size={18} style={{ flex: 1 }} numberOfLines={1}>{vendor.businessName}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Star size={14} />
              <Text bold size={13}>{vendor.ratingCount ? vendor.ratingAvg.toFixed(1) : 'New'}</Text>
              {vendor.ratingCount > 0 ? <Muted style={{ fontSize: 12 }}>({vendor.ratingCount})</Muted> : null}
            </View>
          </View>
          {offerings.length > 0 ? <Muted numberOfLines={1}>{offerings.map((o) => categoryLabel(o.category)).join(' · ')}</Muted> : null}
          {vendor.turnaroundTime ? <Muted numberOfLines={1}>{vendor.turnaroundTime}</Muted> : null}
          {shown ? (
            <Text style={{ marginTop: 6 }}>
              <Text bold>{formatCurrency(shown.rate)}</Text>
              <Text color={colors.muted}> / {shown.rateUnit}</Text>
              {!category && others > 0 ? <Text color={colors.muted}> · +{others} more</Text> : null}
            </Text>
          ) : null}
        </View>
      </Brut>
    </FadeIn>
  );
}

export function EventCard({ event, onPress, index = 0 }) {
  const spotsLeft = Math.max(0, (event.capacity || 0) - (event.reservedCount || 0));
  const full = spotsLeft === 0;
  return (
    <FadeIn delay={Math.min(index, 6) * 70}>
      <Brut onPress={onPress} style={{ marginBottom: 8 }} contentStyle={{ overflow: 'hidden' }} testID={`event-${event.id}`}>
        <View>
          <Photo
            uri={event.imageUrl}
            style={{ height: 160, width: '100%', borderBottomWidth: border, borderColor: colors.line }}
            bg={colors.pink}
            fallback={<Text bold size={64}>{event.name?.charAt(0) || '?'}</Text>}
          />
          {full ? <Badge bg={colors.ink} color={colors.white} style={{ position: 'absolute', top: 10, right: 10 }}>Fully booked</Badge> : <Badge bg={colors.green} style={{ position: 'absolute', top: 10, right: 10 }}>Available</Badge>}
        </View>
        <View style={{ padding: 12 }}>
          <Text bold size={19}>{event.name}</Text>
          <Muted>{formatDate(event.date)}</Muted>
          <Muted numberOfLines={1}>{event.location}</Muted>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
            <Text><Text bold>{formatCurrency(event.price)}</Text><Text color={colors.muted}> base price</Text></Text>
            <Text color={colors.muted}>{spotsLeft} spots left</Text>
          </View>
        </View>
      </Brut>
    </FadeIn>
  );
}

/** Event → Services → Confirm progress. */
export function BookingStepper({ current }) {
  const steps = [['event', 'Event'], ['services', 'Services'], ['confirm', 'Confirm']];
  const idx = steps.findIndex(([k]) => k === current);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 18 }}>
      {steps.map(([k, label], i) => {
        const done = i < idx; const active = i === idx;
        return (
          <React.Fragment key={k}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: thin, borderColor: colors.line, backgroundColor: done ? colors.green : active ? colors.yellow : colors.white, alignItems: 'center', justifyContent: 'center' }}>
                {done ? <Icon name="check" size={14} stroke={3.5} /> : <Text bold size={12}>{i + 1}</Text>}
              </View>
              <Text bold size={13} style={{ opacity: active || done ? 1 : 0.5 }}>{label}</Text>
            </View>
            {i < steps.length - 1 ? <View style={{ flex: 1, height: 3, backgroundColor: done ? colors.green : colors.ink, opacity: done ? 1 : 0.2, marginHorizontal: 8 }} /> : null}
          </React.Fragment>
        );
      })}
    </View>
  );
}

/* ------------------------------ bill ------------------------------ */
const NOUNS = { 'per guest': ['guest', 'guests'], 'per hour': ['hour', 'hours'], 'per vehicle': ['vehicle', 'vehicles'], 'per package': ['package', 'packages'] };
function lineDetail(item) {
  const unit = item.rateUnit || item.unit;
  const rate = item.rate ?? item.price;
  if (rate === undefined || rate === null) return null;
  if (!NOUNS[unit]) return `${formatCurrency(rate)} flat`;
  const q = item.quantity || 1;
  return `${formatCurrency(rate)} × ${q} ${NOUNS[unit][q === 1 ? 0 : 1]}`;
}

/**
 * Itemised bill: one line per service (rate × quantity = subtotal), optional
 * extra rows (e.g. an event's base price) and the total.
 * items: [{ label, rate|price, rateUnit|unit, quantity, subtotal }]
 */
export function BillSummary({ items = [], total, extraRows = [], title = 'Bill', empty = 'No services selected yet.', bg = colors.white, testID }) {
  const rows = [...extraRows, ...items];
  return (
    <View testID={testID} style={{ backgroundColor: bg, borderWidth: thin, borderColor: colors.line, borderRadius: 10, padding: 14 }}>
      {title ? <Text bold size={12} color={colors.muted} style={{ textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>{title}</Text> : null}
      {rows.length === 0 ? <Muted style={{ paddingVertical: 6 }}>{empty}</Muted> : null}
      {rows.map((it, i) => {
        const detail = it.detail !== undefined ? it.detail : lineDetail(it);
        return (
          <View key={`${it.label}-${i}`} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, paddingVertical: 8, borderTopWidth: i === 0 ? 0 : thin, borderColor: colors.line }}>
            <View style={{ flex: 1 }}>
              <Text semi size={14}>{it.label}{it.name ? <Text size={14} color={colors.muted}> · {it.name}</Text> : null}</Text>
              {detail ? <Text size={12} color={colors.muted} style={{ marginTop: 2 }}>{detail}</Text> : null}
            </View>
            {it.subtotal !== undefined && it.subtotal !== null ? <Text semi size={14}>{formatCurrency(it.subtotal)}</Text> : null}
          </View>
        );
      })}
      {total !== undefined && total !== null ? (
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, paddingTop: 10, borderTopWidth: 2, borderColor: colors.ink }}>
          <Text bold size={15}>Total</Text>
          <Text bold size={20} testID={testID ? `${testID}-total` : undefined}>{formatCurrency(total)}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** − [ 12 ] + control for guests / hours / vehicles / packages. */
export function QuantityStepper({ value, onChange, label, min = 1, max = 100000, testID }) {
  const n = Number(value) || 0;
  const set = (v) => onChange(Math.max(min, Math.min(max, v)));
  const btn = (txt, onPress, disabled, id) => (
    <Pressable onPress={disabled ? undefined : onPress} accessibilityLabel={txt === '−' ? 'Decrease' : 'Increase'} testID={id}>
      <View style={{ width: 38, height: 38, borderRadius: 9, borderWidth: thin, borderColor: colors.line, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.4 : 1 }}>
        <Text bold size={18}>{txt}</Text>
      </View>
    </Pressable>
  );
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      {label ? <Text semi size={13} style={{ flex: 1, minWidth: 0 }}>{label}</Text> : null}
      {btn('−', () => set(n - 1), n <= min, testID ? `${testID}-minus` : undefined)}
      <View style={{ width: 76, height: 38, borderRadius: 9, borderWidth: thin, borderColor: colors.line, backgroundColor: colors.white, justifyContent: 'center' }}>
        <TextInput
          value={value === '' ? '' : String(value)}
          onChangeText={(t) => { const d = t.replace(/\D/g, ''); onChange(d === '' ? '' : Math.min(max, Number(d))); }}
          onBlur={() => { if (!(Number(value) >= min)) onChange(min); }}
          keyboardType="number-pad"
          style={[{ width: '100%', minWidth: 0, textAlign: 'center', fontFamily: fonts.semi, fontSize: 15, color: colors.ink, paddingHorizontal: 6, height: 38 }, Platform.OS === 'web' && { outlineStyle: 'none' }]}
          testID={testID}
        />
      </View>
      {btn('+', () => set(n + 1), n >= max, testID ? `${testID}-plus` : undefined)}
    </View>
  );
}

/* ------------------------------ image uploader (expo-image-picker) ------------------------------ */
export function ImageUploader({ images, onChange, max = 8 }) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  async function pick() {
    setError('');
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== 'granted' && Platform.OS !== 'web') { setError('Photo library permission is needed to add photos.'); return; }
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: Math.max(1, max - (images?.length || 0)), quality: 0.8 });
      if (res.canceled || !res.assets?.length) return;
      setUploading(true);
      const files = await Promise.all(res.assets.map(async (a, i) => {
        const name = a.fileName || `photo-${Date.now()}-${i}.jpg`;
        const type = a.mimeType || 'image/jpeg';
        if (Platform.OS === 'web') {
          const blob = await (await fetch(a.uri)).blob();
          return new File([blob], name, { type });
        }
        return { uri: a.uri, name, type };
      }));
      const urls = await uploadImages(files);
      onChange([...(images || []), ...urls].slice(0, max));
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {(images || []).map((src, idx) => (
          <View key={src + idx} style={{ width: 84, height: 84, borderWidth: border, borderColor: colors.line, borderRadius: 8, overflow: 'hidden' }}>
            <Image source={{ uri: imgUrl(src) }} style={{ width: '100%', height: '100%' }} />
            <Pressable onPress={() => onChange(images.filter((_, i) => i !== idx))} accessibilityLabel="Remove photo" style={{ position: 'absolute', top: 2, right: 2, width: 24, height: 24, backgroundColor: colors.red, borderWidth: 2, borderColor: colors.line, borderRadius: 12, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="close" size={12} color={colors.white} stroke={3.5} />
            </Pressable>
          </View>
        ))}
        {(images?.length || 0) < max ? (
          <Pressable onPress={pick} disabled={uploading} testID="add-photo">
            <View style={{ width: 84, height: 84, borderWidth: border, borderColor: colors.line, borderStyle: 'dashed', borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.white }}>
              <Text bold size={12} style={{ textAlign: 'center' }}>{uploading ? 'Uploading…' : '+ Add photo'}</Text>
            </View>
          </Pressable>
        ) : null}
      </View>
      {error ? <Text bold size={12} color={colors.red} style={{ marginTop: 8 }}>{error}</Text> : null}
      <Muted style={{ marginTop: 8, fontSize: 12 }}>Up to {max} photos of your work — this is often the first thing a customer notices.</Muted>
    </View>
  );
}

/* ------------------------------ availability calendar ------------------------------ */
export function toDayKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export function AvailabilityCalendar({ blocked, booked, onToggle }) {
  const today = useMemo(() => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; }, []);
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const cells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const dim = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const list = [];
    for (let i = 0; i < offset; i += 1) list.push(null);
    for (let d = 1; d <= dim; d += 1) list.push(new Date(cursor.getFullYear(), cursor.getMonth(), d));
    while (list.length % 7) list.push(null);
    return list;
  }, [cursor]);
  const isCurrent = cursor.getFullYear() === today.getFullYear() && cursor.getMonth() === today.getMonth();
  const label = cursor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const shift = (m) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + m, 1));
  const rows = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return (
    <Brut style={{ marginBottom: 8 }} contentStyle={{ padding: 14 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
        <Pressable disabled={isCurrent} onPress={() => shift(-1)} style={{ opacity: isCurrent ? 0.25 : 1 }} accessibilityLabel="Previous month"><View style={sq}><Icon name="back" size={18} stroke={3} /></View></Pressable>
        <Text bold size={19}>{label}</Text>
        <Pressable onPress={() => shift(1)} accessibilityLabel="Next month"><View style={sq}><Icon name="next" size={18} stroke={3} /></View></Pressable>
      </View>
      <View style={{ flexDirection: 'row', marginBottom: 6 }}>
        {WEEKDAYS.map((d) => <Text key={d} bold size={11} color={colors.muted} style={{ flex: 1, textAlign: 'center' }}>{d}</Text>)}
      </View>
      {rows.map((row, r) => (
        <View key={r} style={{ flexDirection: 'row' }}>
          {row.map((date, i) => {
            if (!date) return <View key={`b${i}`} style={{ flex: 1, aspectRatio: 1, margin: 2 }} />;
            const key = toDayKey(date);
            const past = date < today; const isBlocked = blocked.has(key); const jobs = booked.get(key) || 0;
            const isToday = date.getTime() === today.getTime();
            return (
              <Pressable key={key} disabled={past} onPress={() => onToggle(key)} testID={`day-${key}`} accessibilityLabel={`${key}${isBlocked ? ' unavailable' : ' available'}`} style={{ flex: 1, margin: 2 }}>
                <View style={{ aspectRatio: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center', borderWidth: isToday ? 3 : thin, borderColor: past ? 'transparent' : colors.ink, backgroundColor: past ? 'transparent' : isBlocked ? colors.ink : colors.white }}>
                  <Text bold size={13} color={past ? '#B5B5B5' : isBlocked ? colors.white : colors.ink} style={isBlocked ? { textDecorationLine: 'line-through' } : null}>{date.getDate()}</Text>
                  {jobs > 0 ? <View style={{ position: 'absolute', bottom: 3, width: 7, height: 7, borderRadius: 4, backgroundColor: isBlocked ? colors.yellow : colors.pink, borderWidth: 1, borderColor: colors.line }} /> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 12 }}>
        <Legend c={colors.white} t="Available" /><Legend c={colors.ink} t="Unavailable" /><Legend c={colors.pink} t="You have a booking" dot />
      </View>
    </Brut>
  );
}
const sq = { width: 36, height: 36, borderWidth: thin, borderColor: colors.line, borderRadius: 8, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' };
function Legend({ c, t, dot }) {
  return <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: dot ? 10 : 14, height: dot ? 10 : 14, borderRadius: dot ? 5 : 3, backgroundColor: c, borderWidth: thin, borderColor: colors.line }} /><Text size={12} color={colors.muted}>{t}</Text></View>;
}

/* ------------------------------ map (Leaflet / OpenStreetMap inside a WebView; iframe on web) ------------------------------ */
const FALLBACK_CENTER = [33.6844, 73.0479];
function mapHtml({ mode, center, markers, zoom }) {
  const c = center || (markers[0] ? [markers[0].lat, markers[0].lng] : FALLBACK_CENTER);
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html,body,#m{height:100%;margin:0}.leaflet-container{font-family:sans-serif}</style></head><body><div id="m"></div><script>
if(typeof L==='undefined'){document.body.innerHTML='<p style="font:600 14px sans-serif;padding:16px">Map could not load. Check your internet connection.</p>';throw new Error('leaflet missing');}
var mode=${JSON.stringify(mode)},markers=${JSON.stringify(markers)},center=${JSON.stringify(center || null)};
var map=L.map('m',{zoomControl:true}).setView(${JSON.stringify(c)},${zoom});
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'&copy; OpenStreetMap'}).addTo(map);
var icon=L.divIcon({className:'',html:'<div style="width:22px;height:22px;background:#111113;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35);border-radius:50% 50% 50% 0;transform:rotate(-45deg);box-shadow:3px 3px 0 #000"></div>',iconSize:[22,22],iconAnchor:[11,22]});
function send(o){var s=JSON.stringify(o);if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(s);else window.parent.postMessage(s,'*');}
var pin=null;
if(mode==='view'&&center)L.marker(center,{icon:icon}).addTo(map);
if(mode==='pick'){ if(center)pin=L.marker(center,{icon:icon}).addTo(map); map.on('click',function(e){ if(pin)pin.setLatLng(e.latlng);else pin=L.marker(e.latlng,{icon:icon}).addTo(map); send({type:'pick',lat:e.latlng.lat,lng:e.latlng.lng});}); }
if(mode==='browse'){ markers.forEach(function(m){var mk=L.marker([m.lat,m.lng],{icon:icon}).addTo(map); mk.on('click',function(){send({type:'marker',id:m.id});}); if(m.label)mk.bindTooltip(m.label);}); }
window.addEventListener('message',function(e){try{var d=JSON.parse(e.data);if(d.type==='center'&&d.center){map.setView(d.center,map.getZoom());if(mode==='pick'){if(pin)pin.setLatLng(d.center);else pin=L.marker(d.center,{icon:icon}).addTo(map);}}}catch(x){}});
document.addEventListener('message',function(e){window.dispatchEvent(new MessageEvent('message',{data:e.data}));});
</script></body></html>`;
}
export function LocationMap({ mode = 'view', center, markers = [], onPick, onMarkerPress, height = 240, zoom = 13 }) {
  const first = useRef(true);
  const ref = useRef(null);
  const html = useMemo(() => mapHtml({ mode, center, markers, zoom }), [mode, markers.length, zoom]); // eslint-disable-line
  const centerKey = center ? `${center[0]},${center[1]}` : '';
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    if (!center) return;
    const msg = JSON.stringify({ type: 'center', center });
    if (Platform.OS === 'web') ref.current?.contentWindow?.postMessage(msg, '*');
    else ref.current?.injectJavaScript?.(`window.dispatchEvent(new MessageEvent('message',{data:${JSON.stringify(msg)}}));true;`);
  }, [centerKey]); // eslint-disable-line
  const handle = (raw) => {
    try {
      const d = JSON.parse(raw);
      if (d.type === 'pick') onPick && onPick(d.lat, d.lng);
      if (d.type === 'marker') onMarkerPress && onMarkerPress(d.id);
    } catch { /* ignore */ }
  };
  useEffect(() => {
    if (Platform.OS !== 'web') return undefined;
    const fn = (e) => { if (e.source === ref.current?.contentWindow && typeof e.data === 'string') handle(e.data); };
    window.addEventListener('message', fn);
    return () => window.removeEventListener('message', fn);
  }); // eslint-disable-line
  return (
    <View style={{ height, borderWidth: border, borderColor: colors.line, borderRadius: 8, overflow: 'hidden', marginBottom: 14, backgroundColor: colors.grey }}>
      {Platform.OS === 'web' ? (
        React.createElement('iframe', { ref, srcDoc: html, style: { border: 0, width: '100%', height: '100%' }, title: 'map' })
      ) : (
        <WebView ref={ref} originWhitelist={['*']} source={{ html }} onMessage={(e) => handle(e.nativeEvent.data)} javaScriptEnabled domStorageEnabled nestedScrollEnabled scrollEnabled={false} />
      )}
    </View>
  );
}

/* ------------------------------ date picker (calendar sheet) ------------------------------ */
/**
 * Replaces <input type="date">. Value is "YYYY-MM-DD". `min` = earliest selectable day (YYYY-MM-DD).
 */
export function DatePicker({ label, value, onChange, min, placeholder = 'Select a date', error, testID }) {
  const [open, setOpen] = useState(false);
  const today = useMemo(() => { const t = new Date(); t.setHours(0, 0, 0, 0); return t; }, []);
  const initial = value ? new Date(`${value}T00:00:00`) : today;
  const [cursor, setCursor] = useState(new Date(initial.getFullYear(), initial.getMonth(), 1));
  const minDate = min ? new Date(`${min}T00:00:00`) : null;
  const cells = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const dim = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const list = [];
    for (let i = 0; i < offset; i += 1) list.push(null);
    for (let d = 1; d <= dim; d += 1) list.push(new Date(cursor.getFullYear(), cursor.getMonth(), d));
    while (list.length % 7) list.push(null);
    return list;
  }, [cursor]);
  const rows = []; for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  const shift = (m) => setCursor((c) => new Date(c.getFullYear(), c.getMonth() + m, 1));
  const pretty = value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
  return (
    <View style={{ marginBottom: 16 }}>
      {label ? <Text bold size={13} style={{ marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.8 }}>{label}</Text> : null}
      <Pressable onPress={() => setOpen(true)} testID={testID}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.white, borderWidth: border, borderColor: error ? colors.red : colors.line, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 12 }}>
          <Icon name="calendar" size={20} />
          <Text bold={!!value} color={value ? colors.ink : '#888888'} size={16}>{pretty || placeholder}</Text>
        </View>
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={label || 'Select a date'}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <Pressable onPress={() => shift(-1)}><View style={sq}><Icon name="back" size={18} stroke={3} /></View></Pressable>
          <Text bold size={19}>{cursor.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</Text>
          <Pressable onPress={() => shift(1)}><View style={sq}><Icon name="next" size={18} stroke={3} /></View></Pressable>
        </View>
        <View style={{ flexDirection: 'row', marginBottom: 6 }}>
          {WEEKDAYS.map((d) => <Text key={d} bold size={11} color={colors.muted} style={{ flex: 1, textAlign: 'center' }}>{d}</Text>)}
        </View>
        {rows.map((row, r) => (
          <View key={r} style={{ flexDirection: 'row' }}>
            {row.map((date, i) => {
              if (!date) return <View key={`b${i}`} style={{ flex: 1, aspectRatio: 1, margin: 2 }} />;
              const key = toDayKey(date);
              const disabled = minDate && date < minDate;
              const sel = key === value;
              return (
                <Pressable key={key} disabled={disabled} onPress={() => { onChange(key); setOpen(false); }} style={{ flex: 1, margin: 2 }} testID={`pick-${key}`}>
                  <View style={{ aspectRatio: 1, borderRadius: 6, alignItems: 'center', justifyContent: 'center', borderWidth: disabled ? 0 : thin, borderColor: colors.line, backgroundColor: sel ? colors.yellow : disabled ? 'transparent' : colors.white }}>
                    <Text bold size={13} color={disabled ? '#B5B5B5' : colors.ink}>{date.getDate()}</Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
        <View style={{ height: 20 }} />
      </Sheet>
    </View>
  );
}

/** Pick images from the library and upload them; returns the uploaded URLs (used for single-image fields such as event covers). */
export async function pickAndUpload(limit = 1) {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (perm.status !== 'granted' && Platform.OS !== 'web') throw new Error('Photo library permission is needed to add photos.');
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: limit > 1, selectionLimit: limit, quality: 0.8 });
  if (res.canceled || !res.assets?.length) return [];
  const files = await Promise.all(res.assets.map(async (a, i) => {
    const name = a.fileName || `photo-${Date.now()}-${i}.jpg`;
    const type = a.mimeType || 'image/jpeg';
    if (Platform.OS === 'web') { const blob = await (await fetch(a.uri)).blob(); return new File([blob], name, { type }); }
    return { uri: a.uri, name, type };
  }));
  return uploadImages(files);
}
