import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, View } from 'react-native';
import { colors, shadows } from '../theme';
import { Text, FadeIn, Pop, Badge, Wiggle } from './ui';
import Icon, { Star } from './Icon';

/**
 * Looping product demo for the landing page (pure code animation, no video file):
 * search a vendor -> send a request -> vendor approves -> chat & review.
 */
const STEP_MS = 3600;
const STEPS = ['Search', 'Request', 'Approval', 'Chat & review'];

const Avatar = ({ letter, size = 36, dark }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: dark ? colors.ink : colors.grey, alignItems: 'center', justifyContent: 'center' }}>
    <Text bold size={size / 2.4} color={dark ? colors.white : colors.ink}>{letter}</Text>
  </View>
);

function StepSearch() {
  const rows = [['Z', 'Zainab Studio', 'Photography', 'Rs. 45,000'], ['L', 'Lens & Light', 'Photography', 'Rs. 38,000'], ['F', 'Frame Story', 'Photography', 'Rs. 52,000']];
  return (
    <View>
      <FadeIn from={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, backgroundColor: colors.paper }}>
        <Icon name="search" size={16} color={colors.muted} />
        <Text semi size={14} color={colors.muted}>Photography · Kotli</Text>
      </FadeIn>
      {rows.map(([l, n, c, p], i) => (
        <FadeIn key={n} delay={250 + i * 220} from={12} style={{ marginTop: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: i === 0 ? colors.ink : colors.line, borderRadius: 12, padding: 10, backgroundColor: colors.white }}>
            <Avatar letter={l} dark={i === 0} />
            <View style={{ flex: 1 }}>
              <Text bold size={14}>{n}</Text>
              <Text size={12} color={colors.muted}>{c} · from {p}</Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}><Star size={13} /><Text bold size={12}>{['4.9', '4.7', '4.8'][i]}</Text></View>
          </View>
        </FadeIn>
      ))}
    </View>
  );
}

function StepRequest() {
  const [sent, setSent] = useState(false);
  const press = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const t = setTimeout(() => {
      Animated.sequence([
        Animated.timing(press, { toValue: 1, duration: 120, useNativeDriver: true }),
        Animated.timing(press, { toValue: 0, duration: 160, useNativeDriver: true }),
      ]).start();
      setSent(true);
    }, 1900);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line
  const days = ['Fri', 'Sat', 'Sun', 'Mon'];
  return (
    <View>
      <FadeIn from={8} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Avatar letter="Z" dark />
        <View><Text bold size={15}>Zainab Studio</Text><Text size={12} color={colors.muted}>Photography · Kotli</Text></View>
      </FadeIn>
      <FadeIn delay={150} from={8} style={{ marginTop: 14 }}>
        <Text semi size={12} color={colors.muted} style={{ marginBottom: 6 }}>Pick a date</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {days.map((d, i) => (
            <Pop key={d} delay={250 + i * 90} style={{ flex: 1 }}>
              <View style={{ alignItems: 'center', paddingVertical: 8, borderRadius: 10, borderWidth: 1, borderColor: i === 1 ? colors.ink : colors.line, backgroundColor: i === 1 ? colors.ink : colors.white }}>
                <Text size={11} color={i === 1 ? '#D4D4DA' : colors.muted}>{d}</Text>
                <Text bold size={16} color={i === 1 ? colors.white : colors.ink}>{24 + i}</Text>
              </View>
            </Pop>
          ))}
        </View>
      </FadeIn>
      <FadeIn delay={700} from={8} style={{ marginTop: 14, flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderColor: colors.line, paddingTop: 12 }}>
        <Text size={13} color={colors.muted}>Wedding package</Text><Text bold size={14}>Rs. 45,000</Text>
      </FadeIn>
      <Animated.View style={{ marginTop: 14, transform: [{ scale: press.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] }) }] }}>
        <View style={{ backgroundColor: sent ? '#11693A' : colors.ink, borderRadius: 11, paddingVertical: 12, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8 }}>
          {sent ? <Icon name="check" size={16} color={colors.white} stroke={3} /> : null}
          <Text semi size={14} color={colors.white}>{sent ? 'Request sent' : 'Send request'}</Text>
        </View>
      </Animated.View>
    </View>
  );
}

function StepApproval() {
  const [done, setDone] = useState(false);
  useEffect(() => { const t = setTimeout(() => setDone(true), 1300); return () => clearTimeout(t); }, []);
  return (
    <View style={{ alignItems: 'center', paddingVertical: 8 }}>
      <Pop>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: done ? '#DCF5E4' : '#FFF4D6', alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={done ? 'check' : 'calendar'} size={32} color={done ? '#11693A' : '#8A5A00'} stroke={2.4} />
        </View>
      </Pop>
      <FadeIn delay={200} from={8} style={{ alignItems: 'center', marginTop: 14 }}>
        <Text bold size={18}>{done ? 'Booking accepted' : 'Waiting for the vendor'}</Text>
        <Text size={13} color={colors.muted} style={{ marginTop: 4, textAlign: 'center' }}>{done ? 'Zainab Studio confirmed 25 Oct' : 'Most vendors reply within a day'}</Text>
      </FadeIn>
      <View style={{ marginTop: 14 }}>
        {done ? <Pop><Badge bg="#DCF5E4" color="#11693A">Accepted</Badge></Pop> : <Badge bg="#FFF4D6" color="#8A5A00">Pending</Badge>}
      </View>
      <FadeIn delay={600} from={8} style={{ marginTop: 16, flexDirection: 'row', gap: 8 }}>
        <View style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 7 }}><Text semi size={12}>Message vendor</Text></View>
        <View style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 9, paddingHorizontal: 12, paddingVertical: 7 }}><Text semi size={12}>Cancel request</Text></View>
      </FadeIn>
    </View>
  );
}

function StepChat() {
  const [stars, setStars] = useState(0);
  useEffect(() => {
    const ids = [1, 2, 3, 4, 5].map((n) => setTimeout(() => setStars(n), 1600 + n * 220));
    return () => ids.forEach(clearTimeout);
  }, []);
  const bubble = (mine, text, delay) => (
    <FadeIn delay={delay} from={10} style={{ alignSelf: mine ? 'flex-end' : 'flex-start', marginBottom: 8, maxWidth: '82%' }}>
      <View style={{ backgroundColor: mine ? colors.ink : colors.grey, borderRadius: 14, borderBottomRightRadius: mine ? 4 : 14, borderBottomLeftRadius: mine ? 14 : 4, paddingHorizontal: 12, paddingVertical: 8 }}>
        <Text size={13} color={mine ? colors.white : colors.ink}>{text}</Text>
      </View>
    </FadeIn>
  );
  return (
    <View>
      {bubble(true, 'Hi! Can you cover the mehndi night too?', 0)}
      {bubble(false, 'Absolutely, I will add it to the package.', 700)}
      {bubble(true, 'Perfect, thank you!', 1300)}
      <FadeIn delay={1500} from={8} style={{ marginTop: 6, alignItems: 'center', borderTopWidth: 1, borderColor: colors.line, paddingTop: 12 }}>
        <Text semi size={12} color={colors.muted} style={{ marginBottom: 6 }}>Leave a review</Text>
        <View style={{ flexDirection: 'row', gap: 4 }}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={22} filled={n <= stars} />)}</View>
      </FadeIn>
    </View>
  );
}

const CONTENT = [StepSearch, StepRequest, StepApproval, StepChat];
const TITLES = ['Find the right vendor', 'Request your date', 'Vendor approves', 'Chat, then review'];

export default function HeroDemo() {
  const [step, setStep] = useState(0);
  const prog = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    prog.setValue(0);
    Animated.timing(prog, { toValue: 1, duration: STEP_MS, easing: Easing.linear, useNativeDriver: false }).start();
    const t = setTimeout(() => setStep((s) => (s + 1) % STEPS.length), STEP_MS);
    return () => clearTimeout(t);
  }, [step]); // eslint-disable-line
  const Body = CONTENT[step];
  return (
    <View style={{ width: '100%', maxWidth: 520, alignSelf: 'center' }}>
      <View style={{ backgroundColor: colors.white, borderRadius: 22, borderWidth: 1, borderColor: colors.line, boxShadow: shadows.lg, overflow: 'hidden' }}>
        {/* window chrome */}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, paddingVertical: 11, borderBottomWidth: 1, borderColor: colors.line, backgroundColor: colors.paper }}>
          {['#E4E4E9', '#E4E4E9', '#E4E4E9'].map((c, i) => <View key={i} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c }} />)}
          <View style={{ flex: 1, marginLeft: 10, backgroundColor: colors.white, borderRadius: 7, borderWidth: 1, borderColor: colors.line, paddingVertical: 4, paddingHorizontal: 10 }}>
            <Text size={11} color={colors.muted}>rms.app</Text>
          </View>
        </View>
        {/* progress */}
        <View style={{ height: 3, backgroundColor: colors.grey }}>
          <Animated.View style={{ height: 3, backgroundColor: colors.ink, width: prog.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }} />
        </View>
        <View style={{ padding: 20, minHeight: 330 }}>
          <Text semi size={12} color={colors.muted} style={{ textTransform: 'uppercase', letterSpacing: 1, marginBottom: 14 }}>{`Step ${step + 1} · ${TITLES[step]}`}</Text>
          <Body key={step} />
        </View>
        {/* step labels */}
        <View style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: colors.line }}>
          {STEPS.map((s, i) => (
            <View key={s} style={{ flex: 1, paddingVertical: 11, alignItems: 'center', backgroundColor: i === step ? colors.paper : colors.white }}>
              <Text semi={i !== step} bold={i === step} size={11} color={i === step ? colors.ink : '#9A9AA5'}>{s}</Text>
            </View>
          ))}
        </View>
      </View>
      {/* floating chips */}
      <Wiggle style={{ position: 'absolute', top: -14, right: -8 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.white, borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 7, boxShadow: shadows.md }}>
          <Star size={13} /><Text bold size={12}>4.9 rated vendors</Text>
        </View>
      </Wiggle>
      <Wiggle style={{ position: 'absolute', top: -16, left: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.ink, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, boxShadow: shadows.md }}>
          <Icon name="check" size={13} color={colors.white} stroke={3} /><Text bold size={12} color={colors.white}>Admin-approved</Text>
        </View>
      </Wiggle>
    </View>
  );
}
