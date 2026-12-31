import React, { useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { signInWithCustomToken } from 'firebase/auth';
import { auth } from '../firebase/config';
import { api } from '../api/client';
import { loginUser, registerUser, requestSignupCode, resetPassword } from '../firebase/auth';
import { colors, border, fonts } from '../theme';
import { Text, H2, Muted, Field, Button, Brut, Badge, Spinner, FadeIn, Wiggle, Pop, TextLink } from '../components/ui';
import { Screen, BrandMark, useLayout } from '../components/shell';
import Icon from '../components/Icon';
import { toFriendlyMessage } from '../utils/errors';
import { useAuth } from '../context/AuthContext';

function ErrorBox({ error }) {
  if (!error) return null;
  return (
    <View style={{ backgroundColor: colors.red, borderWidth: border, borderColor: colors.line, borderRadius: 8, padding: 12, marginBottom: 14 }} accessibilityRole="alert">
      <Text bold color={colors.white}>{typeof error === 'string' ? error : toFriendlyMessage(error)}</Text>
    </View>
  );
}
const Link = ({ children, onPress, color = colors.ink }) => <TextLink onPress={onPress} color={color}>{children}</TextLink>;

function HomeButton({ navigation }) {
  const [hover, setHover] = React.useState(false);
  return (
    <Pressable onPress={() => navigation.navigate('Splash')} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)} accessibilityLabel="Back to home" testID="home-btn" style={{ alignSelf: 'flex-start' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: hover ? colors.grey : colors.white, borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 9, boxShadow: '0 1px 2px rgba(16,24,40,0.06)' }}>
        <Icon name="back" size={16} stroke={2.4} /><Text semi size={14}>Home</Text>
      </View>
    </Pressable>
  );
}

function AuthShell({ eyebrow, title, subtitle, children, navigation }) {
  const L = useLayout();
  const form = (
    <View style={{ width: '100%', maxWidth: 480, alignSelf: 'center' }}>
      <FadeIn>
        <Text bold size={34} style={{ lineHeight: 40, letterSpacing: -0.9 }}>{title}</Text>
        {subtitle ? <Muted style={{ marginTop: 8, marginBottom: 24, lineHeight: 24, fontSize: 16 }}>{subtitle}</Muted> : <View style={{ height: 24 }} />}
      </FadeIn>
      <FadeIn delay={120}>
        <Brut radiusPx={20} style={{ marginBottom: 12 }} contentStyle={{ padding: 26 }}>{children}</Brut>
      </FadeIn>
    </View>
  );
  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
        <HomeButton navigation={navigation} />
        <BrandMark />
      </View>
      {L.wide ? (
        <View style={{ flexDirection: 'row', gap: 56, alignItems: 'stretch', minHeight: 560 }}>
          <FadeIn from={20} style={{ flex: 1 }}>
            <View style={{ flex: 1, backgroundColor: colors.ink, borderRadius: 28, padding: 48, justifyContent: 'space-between', overflow: 'hidden' }}>
              <View>
                <Badge bg="#26262B" color="#D4D4DA">{eyebrow}</Badge>
                <Text bold size={38} color={colors.white} style={{ lineHeight: 44, letterSpacing: -1, marginTop: 20 }}>Plan every celebration in one place.</Text>
                <Text size={17} color="#B5B5BE" style={{ marginTop: 14, lineHeight: 27 }}>Find vendors, send a request, chat and review, all from one account.</Text>
              </View>
              <View style={{ gap: 16, marginTop: 40 }}>
                {['Admin-approved vendors only', 'Clear, upfront pricing', 'Chat with vendors before you book'].map((t, i) => (
                  <FadeIn key={t} delay={300 + i * 150} from={12}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: '#26262B', alignItems: 'center', justifyContent: 'center' }}><Icon name="check" size={14} color={colors.white} stroke={3} /></View>
                      <Text semi size={15} color="#E4E4E9">{t}</Text>
                    </View>
                  </FadeIn>
                ))}
              </View>
            </View>
          </FadeIn>
          <View style={{ flex: 1, justifyContent: 'center' }}>{form}</View>
        </View>
      ) : (
        <>
          <Badge bg={colors.grey} style={{ marginBottom: 12 }}>{eyebrow}</Badge>
          {form}
        </>
      )}
    </Screen>
  );
}

export function Login({ navigation, route }) {
  const { pendingRedirect, notice, clearNotice } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const from = route.params?.from;
  // An unfinished sign-up gets signed straight back out with a notice; stop the spinner.
  useEffect(() => { if (notice) setSubmitting(false); }, [notice]);
  async function submit() {
    setError(null);
    clearNotice();
    if (!email.trim() || !password) { setError('Please enter your email and password.'); return; }
    setSubmitting(true);
    try {
      if (from) pendingRedirect.current = from;
      await loginUser(email.trim(), password);
      // The navigator swaps to the signed-in stack automatically once Firebase reports the user.
    } catch (err) {
      pendingRedirect.current = null;
      setError(err);
      setSubmitting(false);
    }
  }
  return (
    <AuthShell navigation={navigation} eyebrow="Welcome back" title="Log in to RMS" subtitle={from ? 'Log in to continue where you left off.' : 'Log in to manage your events and reservations.'}>
      <NoticeBox tone="warn">{notice}</NoticeBox>
      <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" autoComplete="email" testID="email" />
      <Field label="Password" value={password} onChangeText={setPassword} placeholder="••••••••" secureTextEntry autoComplete="current-password" testID="password" onSubmitEditing={submit} />
      <ErrorBox error={error} />
      <Button title={submitting ? 'Logging in…' : 'Log in'} onPress={submit} loading={submitting} full testID="login-btn" />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 18 }}>
        <Link onPress={() => navigation.navigate('ForgotPassword')}>Forgot password?</Link>
        <Link onPress={() => navigation.navigate('Register', { from })}>Create account</Link>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 6, marginTop: 22, flexWrap: 'wrap' }}>
        <Link onPress={() => navigation.navigate('AdminSetup')}>First-time admin setup</Link>
      </View>
    </AuthShell>
  );
}

function NoticeBox({ children, tone = 'info' }) {
  if (!children) return null;
  const warn = tone === 'warn';
  return (
    <View style={{ backgroundColor: warn ? '#FFF7E6' : colors.grey, borderWidth: 1, borderColor: warn ? '#F5D9A0' : colors.line, borderRadius: 10, padding: 12, marginBottom: 14 }}>
      <Text size={14} color={warn ? '#5C4511' : colors.ink} style={{ lineHeight: 20 }}>{children}</Text>
    </View>
  );
}

/** Seconds left on a countdown that ticks once a second; 0 when done. */
function useCountdown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return undefined;
    const t = setTimeout(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return [left, setLeft];
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function Register({ navigation, route }) {
  const { pendingRedirect, notice, clearNotice } = useAuth();
  const initialRole = route.params?.role === 'vendor' ? 'vendor' : 'customer';
  const from = route.params?.from;
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', role: initialRole });
  const [step, setStep] = useState('details'); // 'details' -> 'verify'
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(null); // { email, delivered, at }
  const [resendIn, setResendIn] = useCountdown();
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const email = form.email.trim().toLowerCase();

  useEffect(() => { if (route.params?.role) update('role', route.params.role === 'vendor' ? 'vendor' : 'customer'); }, [route.params?.role]);
  useEffect(() => () => clearNotice(), []); // eslint-disable-line

  async function sendCode() {
    const res = await requestSignupCode({ email, name: form.name.trim() });
    setSent({ email, delivered: res.delivered, at: Date.now(), expiresInSec: res.expiresInSec });
    setResendIn(res.resendInSec || 60);
    setCode('');
  }

  async function submitDetails() {
    setError(null);
    clearNotice();
    if (!form.name.trim() || !email || !form.phone.trim() || !form.password) { setError('Please fill in every field.'); return; }
    if (!EMAIL_RE.test(email)) { setError('Please enter a valid email address.'); return; }
    if (form.password.length < 6) { setError('Password must be at least 6 characters long.'); return; }
    // Came back to fix a detail but kept the same email? The code we sent is still good.
    if (sent?.email === email && Date.now() - sent.at < (sent.expiresInSec || 600) * 1000 - 30000) { setStep('verify'); return; }
    setSubmitting(true);
    try {
      await sendCode();
      setStep('verify');
    } catch (err) {
      setError(err);
    } finally { setSubmitting(false); }
  }

  async function verify(value = code) {
    setError(null);
    const digits = value.replace(/\D/g, '');
    if (digits.length !== 6) { setError('Enter the 6-digit code from the email.'); return; }
    setSubmitting(true);
    try {
      if (from && form.role !== 'vendor') pendingRedirect.current = from;
      await registerUser({ ...form, email, name: form.name.trim(), phone: form.phone.trim(), code: digits });
      // Signed in: the navigator swaps to the right home screen (customer or vendor) by itself.
    } catch (err) {
      pendingRedirect.current = null;
      if (err.data?.expired) { setCode(''); setResendIn(0); }
      setError(err);
      setSubmitting(false);
    }
  }

  async function resend() {
    setError(null);
    setResending(true);
    try { await sendCode(); } catch (err) {
      if (err.data?.resendInSec) setResendIn(err.data.resendInSec);
      setError(err);
    } finally { setResending(false); }
  }

  function onCodeChange(v) {
    const digits = v.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && !submitting) verify(digits);
  }

  if (step === 'verify') {
    return (
      <AuthShell navigation={navigation} eyebrow="Verify your email" title="Enter your code" subtitle={`We sent a 6-digit code to ${sent?.email || email}. It's valid for 10 minutes.`}>
        {sent && !sent.delivered ? (
          <NoticeBox tone="warn">Email sending isn't set up on the server yet, so the code was printed in the terminal where you ran npm start. Add your SMTP details to server/.env to send real emails.</NoticeBox>
        ) : (
          <NoticeBox>Can't find it? Check your spam or promotions folder.</NoticeBox>
        )}
        <Field
          label="Verification code"
          value={code}
          onChangeText={onCodeChange}
          placeholder="••••••"
          keyboardType="number-pad"
          maxLength={6}
          autoFocus
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          inputStyle={{ fontSize: 26, letterSpacing: 10, textAlign: 'center', fontFamily: fonts.bold, minWidth: 0, width: '100%' }}
          testID="otp-code"
          onSubmitEditing={() => verify()}
        />
        <ErrorBox error={error} />
        <Button title={submitting ? 'Creating your account…' : form.role === 'vendor' ? 'Verify & create vendor account' : 'Verify & create account'} onPress={() => verify()} loading={submitting} disabled={code.length !== 6} full testID="verify-btn" />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 18, flexWrap: 'wrap', gap: 10 }}>
          <Link onPress={() => { setError(null); setStep('details'); }}>Change details</Link>
          {resendIn > 0 ? (
            <Muted>Resend code in {resendIn}s</Muted>
          ) : (
            <Link onPress={resending ? undefined : resend}>{resending ? 'Sending…' : 'Resend code'}</Link>
          )}
        </View>
      </AuthShell>
    );
  }

  return (
    <AuthShell navigation={navigation} eyebrow="Join RMS" title="Create your account" subtitle="A few details, then we'll email you a code to verify your address.">
      <NoticeBox tone="warn">{notice}</NoticeBox>
      <Text semi size={13} style={{ marginBottom: 8 }}>I am signing up as a</Text>
      <View style={{ flexDirection: 'row', gap: 12, marginBottom: 18 }}>
        {[{ key: 'customer', label: 'Customer', hint: 'Book vendors', c: colors.pink }, { key: 'vendor', label: 'Vendor', hint: 'Offer a service', c: colors.yellow }].map((o) => (
          <Pressable key={o.key} style={{ flex: 1 }} onPress={() => update('role', o.key)} testID={`role-${o.key}`}>
            <View style={{ backgroundColor: form.role === o.key ? colors.ink : colors.white, borderWidth: 1, borderColor: form.role === o.key ? colors.ink : colors.line, borderRadius: 12, padding: 14 }}>
              <Text bold size={16} color={form.role === o.key ? colors.white : colors.ink}>{o.label}</Text>
              <Text size={13} color={form.role === o.key ? '#C9C9D1' : colors.muted}>{o.hint}</Text>
            </View>
          </Pressable>
        ))}
      </View>
      <Field label={form.role === 'vendor' ? 'Your full name' : 'Full name'} value={form.name} onChangeText={(v) => update('name', v)} placeholder="Your name" autoComplete="name" testID="name" />
      <Field label="Email" value={form.email} onChangeText={(v) => update('email', v)} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" autoComplete="email" hint="We'll send a verification code here." testID="email" />
      <Field label="Phone number" value={form.phone} onChangeText={(v) => update('phone', v)} placeholder="03xx-xxxxxxx" keyboardType="phone-pad" autoComplete="tel" testID="phone" />
      <Field label="Password" value={form.password} onChangeText={(v) => update('password', v)} placeholder="At least 6 characters" secureTextEntry autoComplete="new-password" testID="password" onSubmitEditing={submitDetails} />
      <ErrorBox error={error} />
      <Button title={submitting ? 'Sending code…' : 'Continue — send verification code'} onPress={submitDetails} loading={submitting} full testID="register-btn" />
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 18, flexWrap: 'wrap' }}>
        <Text>Already have an account?</Text><Link onPress={() => navigation.navigate('Login', { from })}>Log in</Link>
      </View>
    </AuthShell>
  );
}

export function ForgotPassword({ navigation }) {
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  async function submit() {
    setError(null);
    if (!email.trim()) { setError('Please enter your email.'); return; }
    setSubmitting(true);
    try { await resetPassword(email.trim()); setSent(true); } catch (err) { setError(err); } finally { setSubmitting(false); }
  }
  return (
    <AuthShell navigation={navigation} eyebrow="Account recovery" title="Reset your password" subtitle="Enter your email and we'll send you a reset link.">
      {sent ? (
        <Pop><View style={{ backgroundColor: colors.green, borderWidth: border, borderColor: colors.line, borderRadius: 8, padding: 14 }}><Text bold>If an account exists for that email, a reset link is on its way.</Text></View></Pop>
      ) : (
        <>
          <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" testID="email" />
          <ErrorBox error={error} />
          <Button title={submitting ? 'Sending…' : 'Send reset link'} onPress={submit} loading={submitting} full testID="reset-btn" />
        </>
      )}
      <View style={{ marginTop: 18, gap: 14 }}>
        <Link onPress={() => navigation.navigate('Login')}>Back to log in</Link>
      </View>
    </AuthShell>
  );
}

export function AdminSetup({ navigation }) {
  const [status, setStatus] = useState('checking');
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    api.get('/admin-setup/status')
      .then((res) => setStatus(res.adminExists ? 'taken' : 'available'))
      .catch((err) => { setError(err); setStatus('taken'); }); // fail closed
  }, []);
  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  async function submit() {
    setError(null);
    setSubmitting(true);
    try {
      const { customToken } = await api.post('/admin-setup', form);
      await signInWithCustomToken(auth, customToken);
    } catch (err) { setError(err); setSubmitting(false); }
  }
  return (
    <AuthShell navigation={navigation} eyebrow="One-time setup" title="Create the admin account" subtitle="This works exactly once. As soon as an admin account exists, this page stops accepting new ones.">
      {status === 'checking' ? <Spinner label="Checking setup status…" /> : null}
      {status === 'taken' ? (
        <>
          <ErrorBox error={error} />
          <View style={{ backgroundColor: colors.grey, borderWidth: border, borderColor: colors.line, borderRadius: 8, padding: 14 }}>
            <Text>An admin account already exists, so this one-time setup is no longer available. </Text>
            <Link onPress={() => navigation.navigate('Login')}>Log in instead</Link>
          </View>
        </>
      ) : null}
      {status === 'available' ? (
        <>
          <Field label="Full name" value={form.name} onChangeText={(v) => update('name', v)} placeholder="Your name" />
          <Field label="Email" value={form.email} onChangeText={(v) => update('email', v)} placeholder="admin@example.com" autoCapitalize="none" keyboardType="email-address" />
          <Field label="Password" value={form.password} onChangeText={(v) => update('password', v)} placeholder="At least 6 characters" secureTextEntry />
          <ErrorBox error={error} />
          <Button title={submitting ? 'Creating admin account…' : 'Create admin account & log in'} onPress={submit} loading={submitting} full />
        </>
      ) : null}
          </AuthShell>
  );
}
