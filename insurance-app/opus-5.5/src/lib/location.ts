// "Where did it happen?" filled in without asking. On a phone it uses GPS and
// a small map of the roads around Tamarack Lake that is kept in the app, so it
// works with no signal. In a browser (no GPS here) a stand-in position on the
// lake road is used.
import * as Location from 'expo-location';
import { isWeb } from './env';

export type Place = { label: string; detail: string; source: 'gps' | 'stand-in' | 'typed' | 'home'; coords?: { lat: number; lng: number } };

const LAKE_PLACES = [
  { name: 'Shore Road near Birch Hollow', lat: 46.3958, lng: -94.2861 },
  { name: 'County Road 12 at the public boat launch', lat: 46.4031, lng: -94.2655 },
  { name: 'Heron Point Road', lat: 46.3874, lng: -94.2712 },
  { name: 'Front Street, Pine Landing', lat: 46.3801, lng: -94.2954 },
  { name: 'Highway 6 by the Narrows bridge', lat: 46.4123, lng: -94.2499 },
  { name: 'Tamarack Lake public access, north shore', lat: 46.4176, lng: -94.2781 },
];

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

function nameFor(coords: { lat: number; lng: number }) {
  let best = LAKE_PLACES[0];
  let bestD = Infinity;
  for (const p of LAKE_PLACES) {
    const d = km(coords, p);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return bestD < 8 ? best.name : null;
}

function timeout<T>(ms: number): Promise<T | null> {
  return new Promise((r) => setTimeout(() => r(null), ms));
}

export const STAND_IN: Place = {
  label: 'Shore Road near Birch Hollow',
  detail: 'Pine Landing · about 2 miles from home',
  source: 'stand-in',
  coords: { lat: 46.3958, lng: -94.2861 },
};

export async function locate(): Promise<Place | null> {
  if (isWeb) {
    await timeout(700);
    return STAND_IN;
  }
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    let pos: Location.LocationObject | null = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      timeout<Location.LocationObject>(8000),
    ]);
    if (!pos) pos = await Location.getLastKnownPositionAsync();
    if (!pos) return null;
    const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    const lake = nameFor(coords);
    if (lake) return { label: lake, detail: 'From your phone\u2019s location', source: 'gps', coords };
    try {
      const r = await Promise.race([Location.reverseGeocodeAsync({ latitude: coords.lat, longitude: coords.lng }), timeout<Location.LocationGeocodedAddress[]>(4000)]);
      const a = r && r[0];
      if (a) {
        const label = [a.streetNumber && a.street ? `${a.streetNumber} ${a.street}` : a.street || a.name, a.city].filter(Boolean).join(', ');
        if (label) return { label, detail: 'From your phone\u2019s location', source: 'gps', coords };
      }
    } catch {}
    return { label: `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`, detail: 'GPS position. Your adjuster sees it on a map.', source: 'gps', coords };
  } catch {
    return null;
  }
}
