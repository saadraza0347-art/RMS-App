import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Platform, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer } from '@react-navigation/native';
import { navigationRef, afterLogout } from './src/nav';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useFonts, Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold } from '@expo-google-fonts/inter';

import { AuthProvider, useAuth } from './src/context/AuthContext';
import { ToastProvider, TabBar, goToPath, useLayout } from './src/components/shell';
import { colors } from './src/theme';
import { Spinner } from './src/components/ui';

import { Login, Register, ForgotPassword, AdminSetup } from './src/screens/Auth';
import { Splash, Services, HowItWorks, Testimonials, FAQ, About, Contact, Terms, Privacy } from './src/screens/Public';
import { Dashboard, EventDetails, ServiceSelection, BookingConfirmation, MyBookings } from './src/screens/Events';
import { BrowseVendors, VendorDetail } from './src/screens/Vendors';
import { MyServiceBookings, Profile, Notifications } from './src/screens/Account';
import { Messages, Chat } from './src/screens/Messages';
import { VendorHome } from './src/screens/Vendor';
import { AdminHome, AdminReservations, AdminVendors, AdminMarketplace, AdminEvents, AdminServices, AdminUsers, AdminSchedule, AdminInbox } from './src/screens/Admin';

const Stack = createNativeStackNavigator();
const Tabs = createBottomTabNavigator();

const screenOptions = { headerShown: false, animation: 'slide_from_right', contentStyle: { backgroundColor: colors.paper } };

// Tab wrappers (same screens, rendered with the app header + tab bar padding)
const BookingsTab = (p) => <MyBookings {...p} tab />;
const RequestsTab = (p) => <MyServiceBookings {...p} tab />;
const FindTab = (p) => <BrowseVendors {...p} tab />;
const MessagesTab = (p) => <Messages {...p} tab />;

function CustomerTabs() {
  const { wide } = useLayout();
  return (
    <Tabs.Navigator tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, tabBarPosition: wide ? "top" : "bottom" }} initialRouteName="Find">
      <Tabs.Screen name="Find" component={FindTab} />
      <Tabs.Screen name="Events" component={Dashboard} />
      <Tabs.Screen name="Bookings" component={BookingsTab} />
      <Tabs.Screen name="Requests" component={RequestsTab} />
      <Tabs.Screen name="Profile" component={Profile} />
    </Tabs.Navigator>
  );
}
function VendorTabs() {
  const { wide } = useLayout();
  return (
    <Tabs.Navigator tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, tabBarPosition: wide ? "top" : "bottom" }} initialRouteName="Listing">
      <Tabs.Screen name="Listing" component={VendorHome} />
      <Tabs.Screen name="MessagesTab" component={MessagesTab} />
      <Tabs.Screen name="Profile" component={Profile} />
    </Tabs.Navigator>
  );
}
function AdminTabs() {
  const { wide } = useLayout();
  return (
    <Tabs.Navigator tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false, tabBarPosition: wide ? "top" : "bottom" }} initialRouteName="Admin">
      <Tabs.Screen name="Admin" component={AdminHome} />
      <Tabs.Screen name="Events" component={Dashboard} />
      <Tabs.Screen name="Find" component={FindTab} />
      <Tabs.Screen name="MessagesTab" component={MessagesTab} />
      <Tabs.Screen name="Profile" component={Profile} />
    </Tabs.Navigator>
  );
}

/** Content pages that exist both for visitors and for logged-in users. */
function contentScreens() {
  return [
    <Stack.Screen key="Browse" name="Browse" component={BrowseVendors} />,
    <Stack.Screen key="VendorDetail" name="VendorDetail" component={VendorDetail} />,
    <Stack.Screen key="Services" name="Services" component={Services} />,
    <Stack.Screen key="HowItWorks" name="HowItWorks" component={HowItWorks} />,
    <Stack.Screen key="Testimonials" name="Testimonials" component={Testimonials} />,
    <Stack.Screen key="FAQ" name="FAQ" component={FAQ} />,
    <Stack.Screen key="About" name="About" component={About} />,
    <Stack.Screen key="Contact" name="Contact" component={Contact} />,
    <Stack.Screen key="Terms" name="Terms" component={Terms} />,
    <Stack.Screen key="Privacy" name="Privacy" component={Privacy} />,
  ];
}

function PublicStack() {
  // e.g. "Offer your services" while signed in as a customer: log out, then open vendor sign-up.
  useEffect(() => {
    const target = afterLogout.current;
    if (!target) return undefined;
    afterLogout.current = null;
    const t = setTimeout(() => { if (navigationRef.isReady()) navigationRef.navigate(target.name, target.params); }, 50);
    return () => clearTimeout(t);
  }, []);
  return (
    <Stack.Navigator screenOptions={screenOptions} initialRouteName="Splash">
      <Stack.Screen name="Splash" component={Splash} />
      <Stack.Screen name="Login" component={Login} />
      <Stack.Screen name="Register" component={Register} />
      <Stack.Screen name="ForgotPassword" component={ForgotPassword} />
      <Stack.Screen name="AdminSetup" component={AdminSetup} />
      {contentScreens()}
    </Stack.Navigator>
  );
}

function AppStack() {
  const { isAdmin, isVendor, pendingRedirect } = useAuth();
  const Home = isAdmin ? AdminTabs : isVendor ? VendorTabs : CustomerTabs;
  // After logging in from "Log in to book" etc., continue where the user left off.
  useEffect(() => {
    const target = pendingRedirect.current;
    if (!target) return;
    pendingRedirect.current = null;
    if (isVendor || isAdmin) return; // vendors always start on "My services", never on a marketing page
    const t = setTimeout(() => {
      if (navigationRef.isReady()) navigationRef.navigate(target.name, target.params);
    }, 50);
    return () => clearTimeout(t);
  }, []); // eslint-disable-line
  return (
    <Stack.Navigator screenOptions={screenOptions} initialRouteName="Tabs">
      <Stack.Screen name="Tabs" component={Home} />
      <Stack.Screen name="EventDetails" component={EventDetails} />
      <Stack.Screen name="ServiceSelection" component={ServiceSelection} />
      <Stack.Screen name="BookingConfirmation" component={BookingConfirmation} />
      <Stack.Screen name="MyBookings" component={MyBookings} />
      <Stack.Screen name="MyServiceBookings" component={MyServiceBookings} />
      <Stack.Screen name="Messages" component={Messages} />
      <Stack.Screen name="Chat" component={Chat} />
      <Stack.Screen name="Notifications" component={Notifications} />
      {contentScreens()}
      {isAdmin ? (
        <>
          <Stack.Screen name="AdminReservations" component={AdminReservations} />
          <Stack.Screen name="AdminVendors" component={AdminVendors} />
          <Stack.Screen name="AdminMarketplace" component={AdminMarketplace} />
          <Stack.Screen name="AdminEvents" component={AdminEvents} />
          <Stack.Screen name="AdminServices" component={AdminServices} />
          <Stack.Screen name="AdminUsers" component={AdminUsers} />
          <Stack.Screen name="AdminSchedule" component={AdminSchedule} />
          <Stack.Screen name="AdminInbox" component={AdminInbox} />
        </>
      ) : null}
    </Stack.Navigator>
  );
}

function Root() {
  const { currentUser, loading, profile } = useAuth();
  if (loading) {
    return <View style={{ flex: 1, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' }}><Spinner label="Loading…" /></View>;
  }
  // key forces a clean navigator when the role (or login state) changes
  return currentUser ? <AppStack key={`app-${profile?.role || 'x'}`} /> : <PublicStack key="public" />;
}

// URLs for the web/desktop build (Expo web); native builds use the in-app navigation only.
const linking = Platform.OS === 'web' ? {
  prefixes: [],
  config: { screens: { Splash: '', Login: 'login', Register: 'register', ForgotPassword: 'forgot-password', AdminSetup: 'admin-setup', Browse: 'browse', VendorDetail: 'vendors/:vendorId', Services: 'services', HowItWorks: 'how-it-works', Testimonials: 'testimonials', FAQ: 'faq', About: 'about', Contact: 'contact', Terms: 'terms', Privacy: 'privacy', EventDetails: 'events/:eventId', Chat: 'messages/:bookingId', Notifications: 'notifications', Tabs: { path: 'app', screens: { Events: 'dashboard', Find: 'find', Bookings: 'bookings', Requests: 'requests', Profile: 'profile', Listing: 'my-services', MessagesTab: 'inbox', Admin: 'admin' } } } },
} : undefined;

export default function App() {
  const [fontsLoaded] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  if (!fontsLoaded) return <View style={{ flex: 1, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.ink} size="large" /></View>;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <AuthProvider>
        <ToastProvider>
          <NavigationContainer ref={navigationRef} linking={linking} documentTitle={{ formatter: () => 'RMS — Reservation Management System' }}>
            <Root />
          </NavigationContainer>
        </ToastProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
