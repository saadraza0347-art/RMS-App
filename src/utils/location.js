import { useEffect, useState } from 'react';
import * as Location from 'expo-location';

/** Asks the device for the user's coordinates once, on mount (expo-location). */
export function useGeolocation() {
  const [coords, setCoords] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | locating | granted | denied | unsupported

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        setStatus('locating');
        const { status: perm } = await Location.requestForegroundPermissionsAsync();
        if (perm !== 'granted') { alive && setStatus('denied'); return; }
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        if (!alive) return;
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setStatus('granted');
      } catch {
        alive && setStatus('denied');
      }
    })();
    return () => { alive = false; };
  }, []);

  return { coords, status };
}

/**
 * Free-text address -> coordinates, using OpenStreetMap's Nominatim search
 * (no API key needed). Used for the "search a city/area" box when someone
 * doesn't want to rely on their live GPS location.
 */
export async function geocodeAddress(query) {
  if (!query?.trim()) return null;
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const results = await res.json();
  if (!results?.length) return null;
  return { lat: Number(results[0].lat), lng: Number(results[0].lon), display: results[0].display_name };
}

/** Coordinates -> a readable address, for after someone picks a point on the map. */
export async function reverseGeocode(lat, lng) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`;
  const res = await fetch(url);
  if (!res.ok) return '';
  const data = await res.json();
  return data?.display_name || '';
}

/** Straight-line distance in km between two lat/lng points (Haversine formula). */
export function distanceKm(a, b) {
  if (!a || !b) return null;
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLng / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
