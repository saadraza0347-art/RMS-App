import React, { useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { colors, border, thin, categoryColor } from '../theme';
import { Text, H2, H3, Muted, Eyebrow, Field, Button, Brut, Badge, FadeIn, Wiggle, Pop, Marquee, Chip, Spinner, ErrorMessage, Card } from '../components/ui';
import Icon, { Star } from '../components/Icon';
import { PublicScreen, Page, Grid, useLayout, useSiteActions } from '../components/shell';
import { goTab } from '../nav';
import HeroDemo from '../components/HeroDemo';
import { VendorCard } from '../components/cards';
import { listVendors, VENDOR_CATEGORIES } from '../api/marketplace';
import { sendContactMessage } from '../api/contact';
import { steps, testimonials, faqs, vendorSteps, customerFlow, vendorFlow, cancellationPolicy } from '../content/siteContent';
import { LEGAL } from '../content/legal';
import { useAuth } from '../context/AuthContext';
import { toFriendlyMessage } from '../utils/errors';

const EMDASH = String.fromCharCode(0x2014);
const SERVICES = [
  { key: 'food', title: 'Catering', desc: 'Curated menus for every guest count, from intimate mehndis to grand receptions, priced clearly per guest.' },
  { key: 'decoration', title: 'Decoration', desc: 'Stage, mandap and hall styling in themes that match your palette and story.' },
  { key: 'band', title: 'Music & DJ', desc: 'Live bands, DJs and sound systems booked with the venue, in sync, on time.' },
  { key: 'vehicle', title: 'Transport', desc: 'Bridal cars, guest shuttles and baraat convoys reserved without the phone calls.' },
  { key: 'bridalRoom', title: 'Bridal Room', desc: 'A private, well-appointed room for hair, makeup and quiet moments before the big walk.' },
  { key: 'photography', title: 'Photography', desc: 'Photographers and videographers who capture the celebration, not just the moment.' },
  { key: 'makeup', title: 'Makeup & Mehndi', desc: 'Bridal makeup artists and mehndi designers, booked alongside everything else.' },
  { key: 'cake', title: 'Cakes & Desserts', desc: 'Custom cakes and dessert tables designed around your theme and guest count.' },
  { key: 'planning', title: 'Event Planning', desc: 'A dedicated planner to coordinate every vendor so nothing falls through the cracks.' },
];
const HOME_DESCS = {
  food: 'Curated menus for every guest count, from intimate mehndis to grand receptions.',
};

function SectionTitle({ eyebrow, title, sub, center }) {
  return (
    <FadeIn style={{ marginTop: 64, marginBottom: 26, alignItems: center ? 'center' : 'flex-start' }}>
      <Eyebrow style={{ marginBottom: 10 }}>{eyebrow}</Eyebrow>
      <Text bold size={34} style={{ lineHeight: 40, letterSpacing: -0.9, textAlign: center ? 'center' : 'left' }}>{title}</Text>
      {sub ? <Muted style={{ marginTop: 10, lineHeight: 24, fontSize: 16, maxWidth: 640, textAlign: center ? 'center' : 'left' }}>{sub}</Muted> : null}
    </FadeIn>
  );
}
function CtaBlock({ title, body, nav, a, b }) {
  const act = useSiteActions();
  // Visitors are asked to sign up; signed-in users get buttons that make sense for their role.
  const primary = act.loggedIn
    ? (act.role === 'vendor' ? ['Go to my listing', () => goTab('Listing')] : act.role === 'admin' ? ['Open admin dashboard', () => goTab('Admin')] : ['Browse vendors', () => nav.navigate('Browse')])
    : [(a && a[0]) || 'Create your account', () => nav.navigate((a && a[1]) || 'Register')];
  const secondary = act.loggedIn
    ? (act.role === 'customer' ? ['My bookings', () => goTab('Bookings')] : ['Messages', () => goTab('MessagesTab')])
    : [(b && b[0]) || 'Log in', () => nav.navigate((b && b[1]) || 'Login')];
  return (
    <FadeIn style={{ marginTop: 56 }}>
      <View style={{ backgroundColor: colors.ink, borderRadius: 24, paddingVertical: 44, paddingHorizontal: 28, alignItems: 'center' }}>
        <Text bold size={30} color={colors.white} style={{ lineHeight: 37, textAlign: 'center', letterSpacing: -0.8, maxWidth: 640 }}>{title}</Text>
        <Text size={16} color="#C9C9D1" style={{ marginTop: 12, lineHeight: 24, textAlign: 'center', maxWidth: 560 }}>{body}</Text>
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 26, flexWrap: 'wrap', justifyContent: 'center' }}>
          <Button title={primary[0]} variant="light" onPress={primary[1]} />
          <Button title={secondary[0]} variant="dark" onPress={secondary[1]} style={{ borderWidth: 1, borderColor: '#3A3A40' }} />
        </View>
      </View>
    </FadeIn>
  );
}

/* ------------------------------ Home ------------------------------ */
export function Splash({ navigation }) {
  const L = useLayout();
  const act = useSiteActions();
  const [category, setCategory] = useState('all');
  const [where, setWhere] = useState('');
  const [vendors, setVendors] = useState([]);
  const [openFaq, setOpenFaq] = useState(null);
  useEffect(() => {
    let active = true;
    listVendors().then((list) => {
      if (!active) return;
      setVendors([...list].sort((a, b) => (b.ratingAvg || 0) - (a.ratingAvg || 0) || (b.ratingCount || 0) - (a.ratingCount || 0)).slice(0, 3));
    }).catch(() => {});
    return () => { active = false; };
  }, []);
  const search = () => navigation.navigate('Browse', { category, near: where.trim() || undefined });
  return (
    <PublicScreen>
      {/* Hero */}
      <View style={{ flexDirection: L.wide ? 'row' : 'column', alignItems: L.wide ? 'center' : 'stretch', gap: L.wide ? 56 : 36, marginTop: L.wide ? 28 : 10 }}>
        <FadeIn style={{ flex: L.wide ? 1 : undefined }}>
          <Badge bg={colors.grey} style={{ marginBottom: 18 }}>Reservation Management System</Badge>
          <Text bold size={L.wide ? 50 : 40} style={{ lineHeight: L.wide ? 57 : 46, letterSpacing: -1.6 }}>
            Every part of your celebration, <Text bold size={L.wide ? 50 : 40} color="#8A8A95">reserved in one place.</Text>
          </Text>
          <Text size={19} color={colors.muted} style={{ marginTop: 20, lineHeight: 29, maxWidth: 560 }}>
            {`Find trusted vendors for catering, decor, music, transport, the bridal room and photography ${EMDASH} and book them without a single phone call.`}
          </Text>
          <View style={{ flexDirection: 'row', gap: 12, marginTop: 30, flexWrap: 'wrap' }}>
            <Button title="Create free account" icon="arrow" onPress={() => navigation.navigate('Register')} testID="hero-register" style={{ paddingHorizontal: 6 }} />
            <Button title="Log in" variant="light" onPress={() => navigation.navigate('Login')} testID="hero-login" style={{ paddingHorizontal: 6 }} />
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 22, marginTop: 28 }}>
            {['Free to join', 'Admin-approved vendors', 'Clear pricing'].map((t) => (
              <View key={t} style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}><Icon name="check" size={16} stroke={2.6} /><Text semi size={14} color="#3F3F46">{t}</Text></View>
            ))}
          </View>
        </FadeIn>
        <FadeIn delay={200} from={30} style={{ flex: L.wide ? 1 : undefined, paddingTop: 14 }}>
          <HeroDemo />
        </FadeIn>
      </View>

      {/* Search */}
      <FadeIn delay={300} style={{ marginTop: L.wide ? 56 : 44 }}>
        <Brut bg={colors.white} radiusPx={20} contentStyle={{ padding: L.wide ? 26 : 18 }}>
          <Text bold size={20} style={{ marginBottom: 4 }}>Find a vendor</Text>
          <Muted style={{ marginBottom: 16 }}>Choose a service and area to see who is available near you.</Muted>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            <Chip label="Any service" active={category === 'all'} onPress={() => setCategory('all')} />
            {VENDOR_CATEGORIES.map((c) => <Chip key={c.key} label={c.label} active={category === c.key} onPress={() => setCategory(c.key)} icon={c.key} />)}
          </View>
          <View style={{ flexDirection: L.wide ? 'row' : 'column', gap: 12, alignItems: L.wide ? 'flex-end' : 'stretch', marginTop: 8 }}>
            <Field label="Where" value={where} onChangeText={setWhere} placeholder="City or area, e.g. Kotli" style={{ flex: 1, marginBottom: L.wide ? 0 : 6 }} testID="hero-where" />
            <Button title="Search vendors" icon="search" onPress={search} full={!L.wide} testID="hero-search" />
          </View>
        </Brut>
      </FadeIn>

      {/* Stats strip */}
      <FadeIn delay={400} style={{ marginTop: 44 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.line, paddingVertical: 26 }}>
          {[['9', 'service categories'], ['1', 'place for everything'], ['24/7', 'online booking'], ['100%', 'admin-reviewed vendors']].map(([v, l], i) => (
            <View key={l} style={{ width: L.wide ? '25%' : '50%', alignItems: 'center', paddingVertical: L.wide ? 0 : 10, borderLeftWidth: L.wide && i > 0 ? 1 : 0, borderColor: colors.line }}>
              <Text bold size={34} style={{ letterSpacing: -1 }}>{v}</Text>
              <Text size={14} color={colors.muted} style={{ marginTop: 2 }}>{l}</Text>
            </View>
          ))}
        </View>
      </FadeIn>

      {/* Ticker (full bleed) */}
      <View style={{ marginTop: 44, marginHorizontal: -L.gutter }}>
        <Marquee items={['Catering', 'Decoration', 'Music & DJ', 'Transport', 'Bridal Room', 'Photography', 'Makeup & Mehndi', 'Cakes', 'Event Planning']} />
      </View>

      {/* Services */}
      <SectionTitle eyebrow="What you can book" title="Services for every celebration" sub={`Mix and match exactly what your event needs ${EMDASH} each category is priced clearly and confirmed instantly.`} />
      <Grid gap={18}>{SERVICES.slice(0, 6).map((s, i) => (
        <FadeIn key={s.key} delay={i * 60} style={{ marginBottom: 18 }}>
          <Card onPress={() => navigation.navigate('Browse', { category: s.key })} bg={colors.white} pad={22} style={{ marginBottom: 0 }}>
            <View style={{ width: 52, height: 52, backgroundColor: colors.grey, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}><Icon name={s.key} size={26} /></View>
            <Text bold size={20}>{s.title}</Text>
            <Muted style={{ marginTop: 6, lineHeight: 23, fontSize: 15 }}>{s.desc}</Muted>
            <Text semi size={14} style={{ marginTop: 14 }}>Browse vendors →</Text>
          </Card>
        </FadeIn>
      ))}</Grid>
      <View style={{ marginTop: 6 }}><Button title="See all service categories" variant="light" onPress={() => navigation.navigate('Services')} /></View>

      {/* Featured vendors */}
      {vendors.length > 0 ? (
        <>
          <SectionTitle eyebrow="On RMS now" title="Vendors customers rate highly" sub="Every vendor here was reviewed by an admin before going live." />
          <Grid gap={18}>{vendors.map((v, i) => <VendorCard key={v.id} vendor={v} index={i} onPress={() => navigation.navigate('VendorDetail', { vendorId: v.id })} />)}</Grid>
          <Button title="Browse all vendors" variant="light" onPress={() => navigation.navigate('Browse')} style={{ marginTop: 8 }} />
        </>
      ) : null}

      {/* How it works */}
      <SectionTitle eyebrow="Simple by design" title="How RMS works" sub="From search to confirmed booking in a few clear steps." />
      <Grid gap={18}>{steps.map((s, i) => (
        <FadeIn key={s.n} delay={i * 100} style={{ marginBottom: 18 }}>
          <Card pad={24} style={{ marginBottom: 0 }}>
            <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}><Text bold size={18} color={colors.white}>{s.n}</Text></View>
            <Text bold size={20}>{s.title}</Text>
            <Muted style={{ marginTop: 6, lineHeight: 23, fontSize: 15 }}>{s.desc}</Muted>
          </Card>
        </FadeIn>
      ))}</Grid>
      <Button title="See the full walkthrough" variant="light" onPress={() => navigation.navigate('HowItWorks')} style={{ marginTop: 8 }} />

      {/* For vendors */}
      <View style={{ marginTop: 64, backgroundColor: colors.white, borderRadius: 24, borderWidth: 1, borderColor: colors.line, padding: L.wide ? 44 : 24, flexDirection: L.wide ? 'row' : 'column', gap: L.wide ? 56 : 28, boxShadow: '0 1px 3px rgba(16,24,40,0.06)' }}>
        <View style={{ flex: L.wide ? 1 : undefined }}>
          <Eyebrow style={{ marginBottom: 10 }}>For service providers</Eyebrow>
          <Text bold size={32} style={{ lineHeight: 38, letterSpacing: -0.8 }}>Offer your services on RMS</Text>
          <Muted style={{ marginTop: 12, lineHeight: 25, fontSize: 16 }}>Caterers, decorators, photographers, bridal car owners, makeup artists, bakers and planners: put your business in front of people who are planning an event right now, and manage every booking from one dashboard.</Muted>
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap', marginTop: 24 }}>
            <Button title="Create a vendor account" onPress={act.offerServices} />
            <Button title="See current vendors" variant="light" onPress={() => navigation.navigate('Browse')} />
          </View>
          <Muted style={{ marginTop: 12, fontSize: 13 }}>Free to list. You set your own prices.</Muted>
        </View>
        <View style={{ flex: L.wide ? 1 : undefined, gap: 18 }}>
          {vendorSteps.map((s, i) => (
            <View key={s.title} style={{ flexDirection: 'row', gap: 14 }}>
              <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.grey, alignItems: 'center', justifyContent: 'center' }}><Text bold size={15}>{i + 1}</Text></View>
              <View style={{ flex: 1 }}><Text bold size={17}>{s.title}</Text><Muted style={{ marginTop: 3, lineHeight: 22, fontSize: 15 }}>{s.desc}</Muted></View>
            </View>
          ))}
        </View>
      </View>

      {/* Testimonials */}
      <SectionTitle eyebrow="Loved by couples & organisers" title="What people are saying" />
      <Grid gap={18}>{testimonials.map((t, i) => (
        <FadeIn key={t.name} delay={i * 80} style={{ marginBottom: 18 }}>
          <Card pad={24} style={{ marginBottom: 0 }}>
            <View style={{ flexDirection: 'row', gap: 3, marginBottom: 14 }}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={16} />)}</View>
            <Text size={16} style={{ lineHeight: 25 }}>{t.quote}</Text>
            <View style={{ borderTopWidth: 1, borderColor: colors.line, marginTop: 18, paddingTop: 14 }}><Text bold size={15}>{t.name}</Text><Muted style={{ fontSize: 13 }}>{t.role}</Muted></View>
          </Card>
        </FadeIn>
      ))}</Grid>
      <Button title="Read more stories" variant="light" onPress={() => navigation.navigate('Testimonials')} style={{ marginTop: 8 }} />

      {/* FAQ */}
      <SectionTitle eyebrow="Good to know" title="Frequently asked questions" />
      <View style={{ width: '100%', maxWidth: 860 }}>
        {faqs.slice(0, 5).map((f) => <Accordion key={f.q} q={f.q} a={f.a} open={openFaq === f.q} onToggle={() => setOpenFaq(openFaq === f.q ? null : f.q)} />)}
        <Button title="See all questions" variant="light" onPress={() => navigation.navigate('FAQ')} style={{ marginTop: 6 }} />
      </View>

      <CtaBlock nav={navigation} title="Start planning your celebration today" body="Create a free account and reserve your event with every service you need, in one simple checkout." />
    </PublicScreen>
  );
}

function Accordion({ q, a, open, onToggle }) {
  const [hover, setHover] = useState(false);
  return (
    <Pressable onPress={onToggle} onHoverIn={() => setHover(true)} onHoverOut={() => setHover(false)} style={{ marginBottom: 12 }}>
      <View style={{ backgroundColor: open || hover ? colors.white : colors.white, borderWidth: 1, borderColor: open ? colors.ink : colors.line, borderRadius: 14, paddingHorizontal: 20, paddingVertical: 18, boxShadow: open || hover ? '0 4px 14px rgba(16,24,40,0.08)' : '0 1px 2px rgba(16,24,40,0.04)' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Text semi size={16} style={{ flex: 1 }}>{q}</Text>
          <View style={{ transform: [{ rotate: open ? '45deg' : '0deg' }] }}><Icon name="plus" size={20} stroke={2.2} /></View>
        </View>
        {open ? <Text size={15} color={colors.muted} style={{ marginTop: 10, lineHeight: 24 }}>{a}</Text> : null}
      </View>
    </Pressable>
  );
}

/* ------------------------------ Services ------------------------------ */
export function Services({ navigation }) {
  return (
    <Page eyebrow="Every category, one platform" title="Services you can book on RMS" subtitle="Nine categories of vendors, each verified and approved before they ever appear here. Mix and match exactly what your event needs.">
      <Grid gap={18}>{SERVICES.map((s, i) => (
        <FadeIn key={s.key} delay={i * 50} style={{ marginBottom: 18 }}>
          <Card pad={24} style={{ marginBottom: 0 }}>
            <View style={{ width: 52, height: 52, backgroundColor: colors.grey, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}><Icon name={s.key} size={26} /></View>
            <Text bold size={20}>{s.title}</Text>
            <Muted style={{ marginTop: 6, lineHeight: 23, fontSize: 15 }}>{s.desc}</Muted>
            <Button small title={`Find ${s.title.toLowerCase()} vendors`} variant="light" onPress={() => navigation.navigate('Browse', { category: s.key })} style={{ marginTop: 16 }} />
          </Card>
        </FadeIn>
      ))}</Grid>
      <CtaBlock nav={navigation} title="Ready to find your vendors?" body="Create a free account to browse approved vendors near you and book in a few clicks." />
    </Page>
  );
}

/* ------------------------------ How it works ------------------------------ */
function Flow({ title, intro, items, cta }) {
  return (
    <View style={{ flex: 1 }}>
      <Text bold size={26} style={{ letterSpacing: -0.5 }}>{title}</Text>
      <Muted style={{ marginTop: 6, lineHeight: 24, fontSize: 16, marginBottom: 22 }}>{intro}</Muted>
      {items.map((s, i) => (
        <FadeIn key={s.title} delay={i * 80} style={{ flexDirection: 'row', gap: 14, marginBottom: 18 }}>
          <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' }}><Text bold size={14} color={colors.white}>{i + 1}</Text></View>
          <View style={{ flex: 1 }}><Text bold size={17}>{s.title}</Text><Muted style={{ marginTop: 3, lineHeight: 23, fontSize: 15 }}>{s.desc}</Muted></View>
        </FadeIn>
      ))}
      <View style={{ marginTop: 6 }}>{cta}</View>
    </View>
  );
}
export function HowItWorks({ navigation }) {
  const L = useLayout();
  const act = useSiteActions();
  return (
    <Page eyebrow="How it works" title="Booking an event shouldn't take a dozen phone calls" subtitle="RMS puts venues, vendors, prices, availability and conversations in one place. Here is how it works for the people who book, and for the people who get booked.">
      <View style={{ flexDirection: L.wide ? 'row' : 'column', gap: L.wide ? 24 : 18, marginTop: 8 }}>
        <Card pad={28} style={{ flex: 1, marginBottom: 0 }}>
          <Flow title="For customers" intro="From first search to final review, everything stays in one place." items={customerFlow} cta={<Button title="Find vendors" onPress={() => navigation.navigate('Browse')} />} />
        </Card>
        <Card pad={28} style={{ flex: 1, marginBottom: 0 }}>
          <Flow title="For vendors" intro="List what you do, set your own prices, and let customers come to you." items={vendorFlow} cta={<Button title={act.role === 'vendor' ? 'Go to my listing' : 'Offer your services'} variant="light" onPress={act.offerServices} />} />
        </Card>
      </View>
      <SectionTitle eyebrow="Fair for everyone" title="If your plans change" sub="You stay in control until a vendor commits, and vendors can rely on a booking once they have." />
      <Grid gap={18}>{cancellationPolicy.map((p) => (
        <Card key={p.who} pad={24} style={{ marginBottom: 18 }}>
          <Text bold size={18}>{p.who}</Text>
          <Muted style={{ marginTop: 8, lineHeight: 23, fontSize: 15 }}>{p.text}</Muted>
        </Card>
      ))}</Grid>
      <CtaBlock nav={navigation} title="Ready to plan your event?" body="Create a free account and send your first request in minutes." b={['Read the FAQ', 'FAQ']} />
    </Page>
  );
}

/* ------------------------------ Testimonials ------------------------------ */
export function Testimonials({ navigation }) {
  return (
    <Page eyebrow="Testimonials" title="What people are saying" subtitle="Couples, organisers and families who planned their events on RMS.">
      <Grid gap={18}>{testimonials.map((t, i) => (
        <FadeIn key={t.name} delay={i * 100} style={{ marginBottom: 18 }}>
          <Card pad={26} style={{ marginBottom: 0 }}>
            <View style={{ flexDirection: 'row', gap: 3, marginBottom: 14 }}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={17} />)}</View>
            <Text size={17} style={{ lineHeight: 27 }}>{t.quote}</Text>
            <View style={{ borderTopWidth: 1, borderColor: colors.line, marginTop: 20, paddingTop: 14, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.grey, alignItems: 'center', justifyContent: 'center' }}><Text bold size={15}>{t.name.charAt(0)}</Text></View>
              <View><Text bold size={15}>{t.name}</Text><Muted style={{ fontSize: 13 }}>{t.role}</Muted></View>
            </View>
          </Card>
        </FadeIn>
      ))}</Grid>
      <View style={{ backgroundColor: colors.ink, borderRadius: 24, padding: 32, marginTop: 24, alignItems: 'center' }}>
        <Text bold size={26} color={colors.white} style={{ textAlign: 'center', letterSpacing: -0.6 }}>Planning something of your own?</Text>
        <Text size={16} color="#C9C9D1" style={{ marginTop: 8, textAlign: 'center' }}>Browse trusted vendors near you, or see how booking works.</Text>
        <View style={{ flexDirection: 'row', gap: 12, marginTop: 22, flexWrap: 'wrap', justifyContent: 'center' }}>
          <Button title="Find vendors" variant="light" onPress={() => navigation.navigate('Browse')} />
          <Button title="How it works" variant="dark" onPress={() => navigation.navigate('HowItWorks')} style={{ borderWidth: 1, borderColor: '#3A3A40' }} />
        </View>
      </View>
    </Page>
  );
}

/* ------------------------------ FAQ ------------------------------ */
export function FAQ({ navigation }) {
  const [open, setOpen] = useState(null);
  return (
    <Page eyebrow="FAQ" title="Frequently asked questions" subtitle="Quick answers about booking, cancelling and listing your services.">
      <View style={{ width: '100%', maxWidth: 860 }}>
        {['Booking', 'Cancelling', 'Vendors'].map((g) => (
          <View key={g} style={{ marginTop: 18 }}>
            <Text bold size={22} style={{ marginBottom: 12 }}>{g}</Text>
            {faqs.filter((f) => f.group === g).map((f) => <Accordion key={f.q} q={f.q} a={f.a} open={open === f.q} onToggle={() => setOpen(open === f.q ? null : f.q)} />)}
          </View>
        ))}
      </View>
      <Card pad={26} style={{ marginTop: 32, maxWidth: 860 }}>
        <Text bold size={20}>Still have a question?</Text>
        <Muted style={{ marginTop: 6, lineHeight: 24, fontSize: 15 }}>Send us a message and we'll reply by email, usually within one working day.</Muted>
        <Button title="Contact us" onPress={() => navigation.navigate('Contact')} style={{ marginTop: 16 }} />
      </Card>
    </Page>
  );
}

/* ------------------------------ About ------------------------------ */
const ROLES = [
  { title: 'Customers', icon: 'user', desc: 'Reserve a listed event with the services around it, or find an independent vendor near you, request a booking, chat with them and leave a review.' },
  { title: 'Vendors', icon: 'home', desc: 'Caterers, decorators, photographers, drivers, makeup artists and planners list their service with photos, prices and a map location, then manage requests and their calendar.' },
  { title: 'Admins', icon: 'shield', desc: 'Review every vendor before they go live, manage events and the service catalogue, confirm reservations and keep an eye on every marketplace booking.' },
];
export function About({ navigation }) {
  const act = useSiteActions();
  return (
    <Page eyebrow="About us" title="About RMS" subtitle="One platform for planning events, from the first search to the final review.">
      <View style={{ width: '100%', maxWidth: 820 }}>
        <Text size={17} style={{ lineHeight: 28 }}>Planning a wedding, mehndi or company function in Pakistan usually means a dozen phone calls: one for the hall, one for the caterer, one for the decorator, another for cars and photography. Prices are unclear, availability is a guess, and nothing is written down in one place.</Text>
        <Text size={17} style={{ lineHeight: 28, marginTop: 14 }}>{`RMS ${EMDASH} the Reservation Management System ${EMDASH} puts all of that on one platform. Service providers list what they offer and when they're available; customers compare, ask questions and book in one place; and every booking has a clear status from request to completion.`}</Text>
        <Text size={17} style={{ lineHeight: 28, marginTop: 14 }}>It was built as a Final Year Project at the University of Kotli, Azad Jammu & Kashmir.</Text>
      </View>
      <SectionTitle eyebrow="Who it's for" title="Built for three kinds of people" />
      <Grid gap={18}>{ROLES.map((r) => (
        <Card key={r.title} pad={26} style={{ marginBottom: 18 }}>
          <View style={{ width: 48, height: 48, borderRadius: 14, backgroundColor: colors.grey, alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}><Icon name={r.icon} size={24} /></View>
          <Text bold size={20}>{r.title}</Text>
          <Muted style={{ marginTop: 8, lineHeight: 24, fontSize: 15 }}>{r.desc}</Muted>
        </Card>
      ))}</Grid>
      <SectionTitle eyebrow="Trust" title="How we keep it trustworthy" />
      <Grid gap={18} cols={2}>{[
        ['Every vendor is reviewed', 'A listing only appears in search after an admin approves it, and rejected listings always come with a written reason.'],
        ['Reviews come from real bookings', 'A customer can only review a vendor after that vendor marks their booking completed.'],
        ['Prices are fixed at request time', 'If a vendor changes their rate later, bookings already made keep the price that was agreed.'],
        ['No double booking', "Event seats are reserved atomically, and vendors can block days they're not available."],
      ].map(([b, t]) => (
        <View key={b} style={{ flexDirection: 'row', gap: 14, marginBottom: 22 }}>
          <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center', marginTop: 2 }}><Icon name="check" size={14} color={colors.white} stroke={3} /></View>
          <View style={{ flex: 1 }}><Text bold size={17}>{b}</Text><Muted style={{ marginTop: 4, lineHeight: 23, fontSize: 15 }}>{t}</Muted></View>
        </View>
      ))}</Grid>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 8, flexWrap: 'wrap' }}>
        <Button title="Find vendors" onPress={() => navigation.navigate('Browse')} />
        <Button title={act.role === 'vendor' && act.loggedIn ? 'Go to my listing' : 'Offer your services'} variant="light" onPress={act.offerServices} testID="about-offer" />
        <Button title="Contact us" variant="light" onPress={() => navigation.navigate('Contact')} />
      </View>
    </Page>
  );
}

/* ------------------------------ Contact ------------------------------ */
export function Contact({ navigation }) {
  const { profile } = useAuth();
  const [form, setForm] = useState({ name: profile?.name || '', email: profile?.email || '', subject: '', message: '' });
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);
  const update = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  async function submit() {
    setError(null);
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) { setError('Please fill in your name, email and message.'); return; }
    setSending(true);
    try { await sendContactMessage(form); setSent(true); } catch (err) { setError(toFriendlyMessage(err)); } finally { setSending(false); }
  }
  const L = useLayout();
  const info = [['pin', 'Address', 'University of Kotli, Azad Jammu & Kashmir, Pakistan'], ['chat', 'Email', 'hello@rms.app'], ['bell', 'Phone', '+92 300 1234567']];
  return (
    <Page eyebrow="Get in touch" title="Contact us" subtitle="Questions about a booking, listing your business, or anything else — send us a message and we'll reply by email, usually within one working day.">
      <View style={{ flexDirection: L.wide ? 'row' : 'column', gap: L.wide ? 28 : 18, alignItems: 'flex-start' }}>
        <View style={{ flex: L.wide ? 4 : undefined, width: L.wide ? undefined : '100%', gap: 14 }}>
          {info.map(([ic, label, value]) => (
            <Card key={label} pad={20} style={{ marginBottom: 0 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.grey, alignItems: 'center', justifyContent: 'center' }}><Icon name={ic} size={21} /></View>
                <View style={{ flex: 1 }}><Muted style={{ fontSize: 13 }}>{label}</Muted><Text semi size={15} style={{ marginTop: 2 }}>{value}</Text></View>
              </View>
            </Card>
          ))}
          <Muted style={{ fontSize: 13, lineHeight: 20 }}>Already booked something? The quickest way to reach a vendor is the Messages page in your account.</Muted>
        </View>
        <Card pad={28} style={{ flex: L.wide ? 6 : undefined, width: L.wide ? undefined : '100%', marginBottom: 0 }}>
          {sent ? (
            <Pop><View style={{ paddingVertical: 24, alignItems: 'center' }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: '#DCF5E4', alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}><Icon name="check" size={30} color="#11693A" stroke={2.6} /></View>
              <H2>Message sent</H2>
              <Muted style={{ marginTop: 6, textAlign: 'center' }}>Thanks, {form.name.split(' ')[0]}. We'll reply to {form.email}.</Muted>
              <Button title="Send another message" variant="light" style={{ marginTop: 18 }} onPress={() => { setSent(false); update('subject', ''); update('message', ''); }} />
            </View></Pop>
          ) : (
            <>
              <View style={{ flexDirection: L.wide ? 'row' : 'column', gap: L.wide ? 16 : 0 }}>
                <Field label="Your name" value={form.name} onChangeText={(v) => update('name', v)} autoComplete="name" style={{ flex: 1 }} />
                <Field label="Email" value={form.email} onChangeText={(v) => update('email', v)} autoCapitalize="none" keyboardType="email-address" style={{ flex: 1 }} />
              </View>
              <Field label="Subject (optional)" value={form.subject} onChangeText={(v) => update('subject', v)} maxLength={200} />
              <Field label="Message" value={form.message} onChangeText={(v) => update('message', v)} multiline maxLength={4000} />
              <ErrorMessage message={error} />
              <Button title={sending ? 'Sending…' : 'Send message'} onPress={submit} loading={sending} full testID="contact-send" />
            </>
          )}
        </Card>
      </View>
    </Page>
  );
}

/* ------------------------------ Terms / Privacy ------------------------------ */
function Legal({ doc }) {
  return (
    <Page eyebrow="Legal" title={doc.title} subtitle={`Last updated ${doc.updated}`}>
      <View style={{ width: '100%', maxWidth: 820 }}>
        <Text size={16} color="#3F3F46" style={{ lineHeight: 26 }}>{doc.intro}</Text>
        {doc.sections.map((s) => (
          <View key={s.h} style={{ marginTop: 30 }}>
            <Text bold size={21} style={{ marginBottom: 8, letterSpacing: -0.3 }}>{s.h}</Text>
            {s.p ? <Text size={16} color="#3F3F46" style={{ lineHeight: 26 }}>{s.p}</Text> : null}
            {(s.items || []).map((it, i) => (
              <View key={i} style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}>
                <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.ink, marginTop: 11 }} />
                <Text size={16} color="#3F3F46" style={{ flex: 1, lineHeight: 26 }}>{it.b ? <Text bold color={colors.ink}>{it.b}</Text> : null}{it.t}</Text>
              </View>
            ))}
          </View>
        ))}
      </View>
    </Page>
  );
}
export const Terms = () => <Legal doc={LEGAL.terms} />;
export const Privacy = () => <Legal doc={LEGAL.privacy} />;
