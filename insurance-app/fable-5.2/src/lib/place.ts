/** Where the phone is, so the person doesn't have to type it. */
import * as Location from 'expo-location';

export interface FoundPlace {
  text: string;
  coords: { lat: number; lon: number };
}

function timeout<T>(p: Promise<T>, ms: number): Promise<T | null> {
  return Promise.race([p, new Promise<null>((r) => setTimeout(() => r(null), ms))]);
}

function coordWords(lat: number, lon: number) {
  return `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'W'}`;
}

/**
 * ask: false = only if the phone has already been allowed to share where it is
 * (no pop-up in the middle of a claim); true = the person pressed "where I am
 * now", so the phone may ask them.
 */
export async function findPlace(opts: { ask?: boolean } = {}): Promise<FoundPlace | null> {
  try {
    let perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted && opts.ask && perm.canAskAgain !== false) perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return null;
    const last = await Location.getLastKnownPositionAsync({ maxAge: 120000 }).catch(() => null);
    const pos = last ?? (await timeout(Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), 8000));
    if (!pos) return null;
    const { latitude: lat, longitude: lon } = pos.coords;
    let text = `GPS ${coordWords(lat, lon)}`;
    // Turning GPS into a street name needs a connection; without one the numbers are enough.
    const named = await timeout(Location.reverseGeocodeAsync({ latitude: lat, longitude: lon }).catch(() => null), 2500);
    const a = named && named[0];
    if (a) {
      const street = [a.streetNumber, a.street].filter(Boolean).join(' ') || a.name || '';
      const town = a.city || a.subregion || a.region || '';
      const words = [street && `Near ${street}`, town].filter(Boolean).join(', ');
      if (words) text = words;
    }
    return { text, coords: { lat, lon } };
  } catch {
    return null;
  }
}
