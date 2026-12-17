import { Platform } from 'react-native';
import * as ExpoLocation from 'expo-location';

export interface DetectedLocation {
  label: string;
  coordsLabel: string;
  fromFallback: boolean;
}

export const LAKE_QUICK_LOCATIONS = [
  'County Rd 12, near Birch Point — Cedar Bay',
  '418 Birch Point Rd, Cedar Bay (Home)',
  'Cedar Lake — Loon Point Launch',
  'MN-371 South near Pine River Bridge',
];

const FALLBACK_LAKE_LOCATION: DetectedLocation = {
  label: 'County Rd 12, near Birch Point — Cedar Bay',
  coordsLabel: '47.3418° N, 94.1842° W',
  fromFallback: true,
};

export async function detectIncidentLocation(isOffline: boolean): Promise<DetectedLocation> {
  // Never make remote reverse-geocoding network requests; keep everything 100% local/offline-safe.
  if (Platform.OS === 'web' || isOffline) {
    return FALLBACK_LAKE_LOCATION;
  }

  try {
    const { status } = await ExpoLocation.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return FALLBACK_LAKE_LOCATION;
    }

    const pos = await Promise.race([
      ExpoLocation.getCurrentPositionAsync({ accuracy: ExpoLocation.Accuracy.Balanced }),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 2500)),
    ]);

    if (!pos) {
      return FALLBACK_LAKE_LOCATION;
    }

    const lat = pos.coords.latitude.toFixed(4);
    const lon = Math.abs(pos.coords.longitude).toFixed(4);
    return {
      label: `Near Cedar Bay (${lat}° N, ${lon}° W)`,
      coordsLabel: `${lat}° N, ${lon}° W`,
      fromFallback: false,
    };
  } catch {
    return FALLBACK_LAKE_LOCATION;
  }
}
