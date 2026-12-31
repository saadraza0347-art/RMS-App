// Central runtime config. Values come from .env (EXPO_PUBLIC_* are inlined by Expo at build time).
import { Platform } from 'react-native';
import Constants from 'expo-constants';

const ENV_API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:5000/api';
const LOCAL_HOST = /^(https?:\/\/)(localhost|127\.0\.0\.1)(?=[:/]|$)/i;

/**
 * The machine running `npm start`, as the device sees it. On a phone in Expo
 * Go this is your PC's Wi-Fi IP (taken from the Metro URL it scanned); in a
 * browser it's whatever host the page was opened from.
 */
function devMachineHost() {
  if (Platform.OS === 'web') {
    return typeof window !== 'undefined' ? window.location.hostname : null;
  }
  const hostUri = Constants.expoConfig?.hostUri || Constants.expoGoConfig?.debuggerHost || '';
  const host = hostUri.split(':')[0];
  // Tunnel URLs (exp.direct / ngrok) don't expose port 5000, so leave those alone.
  if (!host || /exp\.direct$|ngrok/i.test(host)) return null;
  return host;
}

/**
 * If .env points the API at "localhost", a phone would look for the API on
 * itself and fail. In that case we swap in the dev machine's address, so the
 * same .env works on the laptop browser AND on a phone without editing it.
 * Any non-localhost URL (a real server, a LAN IP you typed) is used as-is.
 */
function resolveApiUrl() {
  if (!LOCAL_HOST.test(ENV_API_URL)) return ENV_API_URL;
  const host = devMachineHost();
  if (!host || host === 'localhost' || host === '127.0.0.1') return ENV_API_URL;
  return ENV_API_URL.replace(LOCAL_HOST, `$1${host}`);
}

export const API_URL = resolveApiUrl();
// The server serves uploaded images from /uploads (outside the /api prefix).
export const SERVER_URL = API_URL.replace(/\/api\/?$/, '');
export const imgUrl = (u) => (!u ? null : /^https?:/.test(u) ? u : `${SERVER_URL}${u.startsWith('/') ? '' : '/'}${u}`);
// Public website origin, used to build the shareable "your public page" link on the vendor overview.
export const WEB_URL = process.env.EXPO_PUBLIC_WEB_URL || 'http://localhost:5173';
