import React, { useEffect, useRef, useState } from 'react';
import {
  Animated, Easing, Pressable, Text as RNText, TextInput, View, StyleSheet, ActivityIndicator, Platform, Modal, ScrollView, Image,
} from 'react-native';
import { colors, fonts, border, thin, radius, shadows, statusStyle } from '../theme';
import Icon, { Star } from './Icon';
import { imgUrl } from '../config';

/* ------------------------------ typography ------------------------------ */
const scaleSize = (n) => (n <= 20 ? Math.round(n * 1.1) : Math.round(n * 1.04));
export function Text({ style, bold, semi, size = 15, color = colors.ink, children, ...rest }) {
  return (
    <RNText
      {...rest}
      style={[{ fontFamily: bold ? fonts.bold : semi ? fonts.semi : fonts.regular, fontSize: scaleSize(size), color }, style]}
    >
      {children}
    </RNText>
  );
}
export const H1 = (p) => <Text bold size={34} {...p} style={[{ lineHeight: 40, letterSpacing: -0.8 }, p.style]} />;
export const H2 = (p) => <Text bold size={24} {...p} style={[{ lineHeight: 28, letterSpacing: -0.5 }, p.style]} />;
export const H3 = (p) => <Text bold size={18} {...p} style={[{ lineHeight: 22 }, p.style]} />;
export const Muted = (p) => <Text color={colors.muted} size={14} {...p} />;
export function Eyebrow({ children, color = colors.muted, style }) {
  return <Text semi size={12} color={color} style={[{ textTransform: 'uppercase', letterSpacing: 1.2 }, style]}>{children}</Text>;
}

/* ------------------------------ animations ------------------------------ */
/** Soft fade + rise. `delay` lets lists stagger their entrance. */
export function FadeIn({ children, delay = 0, from = 16, style, duration = 480 }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []); // eslint-disable-line
  return (
    <Animated.View style={[{ opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }, style]}>
      {children}
    </Animated.View>
  );
}
/** Gentle scale-in. */
export function Pop({ children, delay = 0, style }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, delay, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, []); // eslint-disable-line
  return <Animated.View style={[{ transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) }], opacity: v }, style]}>{children}</Animated.View>;
}
/** Slow, subtle floating motion. */
export function Wiggle({ children, style }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []); // eslint-disable-line
  return <Animated.View style={[{ transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -6] }) }] }, style]}>{children}</Animated.View>;
}
/** Slow horizontal ticker strip. */
export function Marquee({ items }) {
  const x = useRef(new Animated.Value(0)).current;
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!w) return undefined;
    x.setValue(0);
    const loop = Animated.loop(Animated.timing(x, { toValue: -w, duration: w * 38, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [w]); // eslint-disable-line
  const row = items.map((t, i) => (
    <View key={i} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <Text semi size={12} color={colors.muted} style={{ marginHorizontal: 18, textTransform: 'uppercase', letterSpacing: 1.4 }}>{t}</Text>
      <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#C4C4CC' }} />
    </View>
  ));
  return (
    <View style={{ backgroundColor: colors.white, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line, paddingVertical: 14, overflow: 'hidden' }}>
      <Animated.View style={{ flexDirection: 'row', transform: [{ translateX: x }] }}>
        <View style={{ flexDirection: 'row' }} onLayout={(e) => setW(e.nativeEvent.layout.width)}>{row}</View>
        <View style={{ flexDirection: 'row' }}>{row}</View>
        <View style={{ flexDirection: 'row' }}>{row}</View>
      </Animated.View>
    </View>
  );
}

/** Clean inline link: no underline, darkens on hover. */
export function TextLink({ children, onPress, color = colors.ink, size = 15, muted, style, testID }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable onPress={onPress} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)} testID={testID} accessibilityRole="link">
      <Text semi size={size} color={muted ? colors.muted : color} style={[{ opacity: hover ? 0.6 : 1 }, style]}>{children}</Text>
    </Pressable>
  );
}

/* ------------------------------ brutal surfaces ------------------------------ */
/**
 * The core neo-brutalism primitive: a bordered box with a hard black offset shadow.
 * When pressable it "sinks" into its shadow on press.
 */
/**
 * The core surface: a rounded, hairline-bordered card with a soft shadow.
 * When pressable it lifts on hover (web) and gently presses in on touch.
 * (Name kept from the old theme so every screen picks up the new look.)
 */
export function Brut({ children, bg = colors.white, shadow = 'md', onPress, disabled, style, contentStyle, radiusPx = radius, borderW = border, testID, accessibilityLabel, offset }) {
  const press = useRef(new Animated.Value(0)).current;
  const [hover, setHover] = useState(false);
  const to = (val) => Animated.spring(press, { toValue: val, friction: 8, tension: 280, useNativeDriver: true }).start();
  const dark = bg === colors.ink || bg === colors.blue || bg === colors.red;
  const body = (
    <Animated.View
      style={[
        {
          backgroundColor: bg,
          borderWidth: borderW,
          borderColor: dark ? bg : colors.line,
          borderRadius: radiusPx,
          boxShadow: onPress && hover ? shadows.lg : shadows[shadow] || shadows.md,
          transform: [{ scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.98] }) }, { translateY: onPress && hover ? -2 : 0 }],
        },
        contentStyle,
      ]}
    >
      {children}
    </Animated.View>
  );
  if (!onPress) return <View style={style}>{body}</View>;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => to(1)}
      onPressOut={() => to(0)}
      onHoverIn={() => setHover(true)}
      onHoverOut={() => setHover(false)}
      style={[style, disabled && { opacity: 0.5 }]}
    >
      {body}
    </Pressable>
  );
}

export function Card({ children, bg = colors.white, style, onPress, pad = 16, ...rest }) {
  return (
    <Brut bg={bg} onPress={onPress} style={[{ marginBottom: 6 }, style]} contentStyle={{ padding: pad }} {...rest}>
      {children}
    </Brut>
  );
}

const BTN = {
  primary: { bg: colors.ink, fg: colors.white },
  dark: { bg: colors.ink, fg: colors.white },
  blue: { bg: colors.ink, fg: colors.white },
  danger: { bg: colors.red, fg: colors.white },
  light: { bg: colors.white, fg: colors.ink },
  pink: { bg: colors.white, fg: colors.ink },
  green: { bg: colors.white, fg: colors.ink },
};
export function Button({ title, onPress, variant = 'primary', loading, disabled, small, full, icon, style, testID }) {
  const v = BTN[variant] || BTN.primary;
  return (
    <Brut
      testID={testID}
      bg={v.bg}
      shadow={v.bg === colors.white ? 'sm' : 'sm'}
      onPress={loading || disabled ? undefined : onPress}
      disabled={disabled}
      radiusPx={small ? 9 : 11}
      style={[full && { alignSelf: 'stretch' }, { alignSelf: full ? 'stretch' : 'flex-start' }, (disabled || loading) && { opacity: 0.55 }, style]}
      contentStyle={{ paddingVertical: small ? 8 : 13, paddingHorizontal: small ? 14 : 20, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
    >
      {loading ? <ActivityIndicator color={v.fg} /> : icon ? <Icon name={icon} size={small ? 16 : 18} color={v.fg} /> : null}
      <Text semi size={small ? 13 : 15} color={v.fg}>{title}</Text>
    </Brut>
  );
}

/** Small pill label. */
export function Badge({ children, bg = colors.grey, color = colors.ink, style }) {
  return (
    <View style={[{ alignSelf: 'flex-start', backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }, style]}>
      <Text semi size={11} color={color} style={{ letterSpacing: 0.4 }}>{children}</Text>
    </View>
  );
}

export function Chip({ label, active, onPress, icon, testID }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable onPress={onPress} testID={testID} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)} style={{ marginRight: 8, marginBottom: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: active ? colors.ink : hover ? colors.grey : colors.white, borderWidth: 1, borderColor: active ? colors.ink : colors.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 }}>
        {icon ? <Icon name={icon} size={15} color={active ? colors.white : colors.ink} /> : null}
        <Text semi size={13} color={active ? colors.white : colors.ink}>{label}</Text>
      </View>
    </Pressable>
  );
}

/** Segmented tab switcher (used where web pages have tabs). */
export function Segmented({ options, value, onChange }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, marginBottom: 14 }} contentContainerStyle={{ paddingRight: 8, paddingBottom: 6 }}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable key={o.value} onPress={() => onChange(o.value)} style={{ marginRight: 8 }} testID={`seg-${o.value}`}>
            <View style={{ backgroundColor: active ? colors.ink : colors.white, borderWidth: 1, borderColor: active ? colors.ink : colors.line, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 6, boxShadow: active ? '0 4px 12px rgba(17,17,19,0.16)' : '0 1px 2px rgba(17,17,19,0.05)' }}>
              <Text bold size={13} color={active ? colors.white : colors.ink}>{o.label}</Text>
              {o.badge ? (
                <View style={{ backgroundColor: colors.red, borderRadius: 10, minWidth: 20, height: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5 }}>
                  <Text bold size={11} color={colors.white}>{o.badge}</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/* ------------------------------ form controls ------------------------------ */
export function Field({ label, error, hint, multiline, style, inputStyle, right, ...rest }) {
  const [focus, setFocus] = useState(false);
  return (
    <View style={[{ marginBottom: 16 }, style]}>
      {label ? <Text semi size={13} style={{ marginBottom: 6 }}>{label}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.white, borderWidth: 1, borderColor: error ? colors.red : focus ? colors.ink : colors.line, borderRadius: 10, boxShadow: focus ? '0 0 0 3px rgba(17,17,19,0.08)' : shadows.sm }}>
        <TextInput
          {...rest}
          multiline={multiline}
          onFocus={(e) => { setFocus(true); rest.onFocus && rest.onFocus(e); }}
          onBlur={(e) => { setFocus(false); rest.onBlur && rest.onBlur(e); }}
          placeholderTextColor="#9A9AA5"
          style={[{ flex: 1, fontFamily: fonts.regular, fontSize: 15, color: colors.ink, paddingHorizontal: 14, paddingVertical: 12, minHeight: multiline ? 100 : undefined, textAlignVertical: multiline ? 'top' : 'center' }, Platform.OS === 'web' && { outlineStyle: 'none' }, inputStyle]}
        />
        {right}
      </View>
      {hint && !error ? <Muted style={{ marginTop: 6, fontSize: 12 }}>{hint}</Muted> : null}
      {error ? <Text semi size={12} color={colors.red} style={{ marginTop: 6 }}>{error}</Text> : null}
    </View>
  );
}

/** Simple option picker (dropdown replacement): a row of chips. */
export function Picker({ label, options, value, onChange }) {
  return (
    <View style={{ marginBottom: 12 }}>
      {label ? <Text semi size={13} style={{ marginBottom: 8 }}>{label}</Text> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {options.map((o) => <Chip key={String(o.value)} label={o.label} active={o.value === value} onPress={() => onChange(o.value)} />)}
      </View>
    </View>
  );
}

export function Toggle({ label, value, onChange }) {
  return (
    <Pressable onPress={() => onChange(!value)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 }}>
      <View style={{ width: 24, height: 24, borderWidth: 1.5, borderColor: value ? colors.ink : '#C4C4CC', borderRadius: 7, backgroundColor: value ? colors.ink : colors.white, alignItems: 'center', justifyContent: 'center' }}>
        {value ? <Icon name="check" size={16} stroke={3.5} color={colors.white} /> : null}
      </View>
      <Text bold size={15} style={{ flex: 1 }}>{label}</Text>
    </Pressable>
  );
}

/* ------------------------------ feedback ------------------------------ */
export function Spinner({ label }) {
  const r = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.timing(r, { toValue: 1, duration: 800, easing: Easing.linear, useNativeDriver: true }));
    l.start();
    return () => l.stop();
  }, []); // eslint-disable-line
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40 }}>
      <Animated.View style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 3, borderColor: colors.line, borderTopColor: colors.ink, transform: [{ rotate: r.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }} />
      {label ? <Text semi color={colors.muted} style={{ marginTop: 14 }}>{label}</Text> : null}
    </View>
  );
}

export function ErrorMessage({ message, onRetry }) {
  if (!message) return null;
  return (
    <View style={{ backgroundColor: '#FEF3F2', borderWidth: 1, borderColor: '#FECDCA', borderRadius: 10, padding: 12, marginBottom: 14 }}>
      <Text semi color="#B42318">{message}</Text>
      {onRetry ? <Text semi color="#B42318" style={{ marginTop: 6 }} onPress={onRetry}>Try again</Text> : null}
    </View>
  );
}

export function Empty({ title, body, action, emoji = '∅' }) {
  return (
    <FadeIn>
      <View style={{ alignItems: 'center', paddingVertical: 36, paddingHorizontal: 12 }}>
        <View style={{ width: 72, height: 72, borderRadius: 22, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 14px rgba(17,17,19,0.06)' }}>
          <Text size={30}>{emoji}</Text>
        </View>
        <H3 style={{ marginTop: 14, textAlign: 'center' }}>{title}</H3>
        {body ? <Muted style={{ textAlign: 'center', marginTop: 6 }}>{body}</Muted> : null}
        {action ? <View style={{ marginTop: 14 }}>{action}</View> : null}
      </View>
    </FadeIn>
  );
}

export function StatusBadge({ status }) {
  const st = statusStyle[status] || statusStyle.cancelled;
  return <Badge bg={st.bg} color={st.fg}>{String(status).replace(/^./, (c) => c.toUpperCase())}</Badge>;
}

export function StarRating({ value = 0, count, onChange, size = 18 }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable key={n} disabled={!onChange} onPress={() => onChange && onChange(n)} style={{ marginRight: 2 }}>
          <Star size={size} filled={n <= Math.round(value)} color={colors.ink} />
        </Pressable>
      ))}
      {count !== undefined ? <Text size={12} color={colors.muted} style={{ marginLeft: 6 }}>{value ? value.toFixed(1) : 'New'} {count > 0 ? `(${count})` : ''}</Text> : null}
    </View>
  );
}

/** Image that falls back to a coloured placeholder. */
export function Photo({ uri, style, fallback, bg = colors.grey }) {
  const [broken, setBroken] = useState(false);
  const u = imgUrl(uri);
  if (!u || broken) return <View style={[{ backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }, style]}>{fallback}</View>;
  return <Image source={{ uri: u }} onError={() => setBroken(true)} style={[{ backgroundColor: bg }, style]} resizeMode="cover" />;
}

/* ------------------------------ modal sheet ------------------------------ */
export function Sheet({ visible, onClose, title, children }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(17,17,19,0.45)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: colors.paper, borderTopWidth: 1, borderColor: colors.line, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '88%', padding: 18 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <H2 style={{ flex: 1 }}>{title}</H2>
            <Pressable onPress={onClose} accessibilityLabel="Close"><Icon name="close" size={26} stroke={3} /></Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">{children}</ScrollView>
        </View>
      </View>
    </Modal>
  );
}
