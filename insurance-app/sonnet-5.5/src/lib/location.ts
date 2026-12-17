import { Platform } from 'react-native';
import * as Location from 'expo-location';
import { getState } from './store';

export interface Place {
  text: string;
  lat?: number;
  lng?: number;
  standIn?: boolean;
}

// A browser (or a headless one) can't always share a position. Rather than a dead end, use a stand-in spot on the lake road.
const STAND_IN: Place = { text: 'Route 9, near the Anselm Road turnoff (mile 41) [demo location]', lat: 46.9137, lng: -94.3571, standIn: true };

function webPosition(timeoutMs: number): Promise<GeolocationPosition | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) return resolve(null);
    const t = setTimeout(() => resolve(null), timeoutMs);
    try {
      navigator.geolocation.getCurrentPosition(
        (p) => {
          clearTimeout(t);
          resolve(p);
        },
        () => {
          clearTimeout(t);
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 }
      );
    } catch {
      clearTimeout(t);
      resolve(null);
    }
  });
}

export async function whereAmI(): Promise<Place> {
  if (Platform.OS === 'web') {
    if (getState().film) {
      await new Promise((r) => setTimeout(r, 900));
      return { ...STAND_IN, text: STAND_IN.text.replace(' [demo location]', '') };
    }
    const p = await webPosition(3500);
    if (p) {
      const lat = p.coords.latitude;
      const lng = p.coords.longitude;
      return { text: `Shared from your device (${lat.toFixed(4)}, ${lng.toFixed(4)})`, lat, lng };
    }
    return STAND_IN;
  }
  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) throw new Error('denied');
    const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
    const { latitude: lat, longitude: lng } = pos.coords;
    let text = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    try {
      const [a] = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
      if (a) {
        const street = [a.streetNumber, a.street].filter(Boolean).join(' ') || a.name || '';
        const parts = [street, a.city].filter(Boolean);
        if (parts.length) text = parts.join(', ');
      }
    } catch {}
    return { text, lat, lng };
  } catch {
    throw new Error('We could not find you. Please type where you are.');
  }
}
