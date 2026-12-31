import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { auth } from '../firebase/config';
import { getUserProfile } from '../firebase/auth';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [profile, setProfile] = useState(null); // app users doc, holds `role`
  const [loading, setLoading] = useState(true);
  // A message for the login/sign-up screens, e.g. after an unfinished sign-up was signed out.
  const [notice, setNotice] = useState(null);
  // Where to send the user after they log in (replaces react-router's `state.from`).
  const pendingRedirect = useRef(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      // Resolve the role BEFORE exposing the user, so the app never mounts with an unknown role
      // (that caused a brief wrong screen / URL such as /Tabs/Events for vendors and admins).
      let p = null;
      if (user) {
        try {
          p = await getUserProfile(user.uid);
        } catch {
          // Signed in to Firebase but no RMS profile: the email was never verified
          // with a sign-up code. Sign out and ask them to sign up again.
          setNotice('We couldn\'t find a finished RMS account for this email. Please create your account again — we\'ll send a code to verify your email.');
          await signOut(auth).catch(() => {});
          return; // onAuthStateChanged fires again with `null`
        }
      }
      setProfile(p);
      setCurrentUser(user);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const isAdmin = profile?.role === 'admin';
  const isVendor = profile?.role === 'vendor';
  const isCustomer = profile?.role === 'customer' || (!!profile && !isAdmin && !isVendor);

  return (
    <AuthContext.Provider
      value={{ currentUser, profile, setProfile, isAdmin, isVendor, isCustomer, loading, pendingRedirect, notice, clearNotice: () => setNotice(null) }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
