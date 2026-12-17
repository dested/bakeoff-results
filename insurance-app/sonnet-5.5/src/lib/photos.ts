import { Platform } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Asset } from 'expo-asset';
import { uid } from './format';

export interface LocalPhoto {
  id: string;
  dataUrl: string;
}

export interface SamplePhoto {
  key: string;
  title: string;
  source: number;
  kinds: string[];
}

/* eslint-disable @typescript-eslint/no-require-imports */
export const SAMPLES: SamplePhoto[] = [
  { key: 'deer-road-night', title: 'Deer on the road at night', source: require('../../assets/samples/deer-road-night.jpg'), kinds: ['animal', 'crash'] },
  { key: 'car-front-damage', title: 'Front bumper and headlight', source: require('../../assets/samples/car-front-damage.jpg'), kinds: ['animal', 'crash'] },
  { key: 'car-plate', title: 'Number plate', source: require('../../assets/samples/car-plate.jpg'), kinds: ['crash', 'theft'] },
  { key: 'ceiling-stain', title: 'Ceiling water stain', source: require('../../assets/samples/ceiling-stain.jpg'), kinds: ['home', 'storm'] },
  { key: 'laundry-floor', title: 'Laundry room floor', source: require('../../assets/samples/laundry-floor.jpg'), kinds: ['home'] },
  { key: 'plumber-invoice', title: "Plumber's invoice", source: require('../../assets/samples/plumber-invoice.jpg'), kinds: ['home', 'document'] },
  { key: 'boat-propeller', title: 'Propeller and motor', source: require('../../assets/samples/boat-propeller.jpg'), kinds: ['boat'] },
];

export function sampleUri(s: SamplePhoto): string {
  return Asset.fromModule(s.source).uri;
}

function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });
}

/** Shrink a picked photo so it can be kept on the phone and sent over a weak connection. */
export async function compress(uri: string): Promise<string> {
  try {
    const out = await ImageManipulator.manipulateAsync(uri, [{ resize: { width: 1280 } }], {
      compress: 0.6,
      format: ImageManipulator.SaveFormat.JPEG,
      base64: true,
    });
    if (out.base64) return `data:image/jpeg;base64,${out.base64}`;
    return out.uri;
  } catch {
    if (Platform.OS === 'web' && uri.startsWith('data:')) return uri;
    throw new Error('Could not read that photo');
  }
}

export async function sampleToPhoto(s: SamplePhoto): Promise<LocalPhoto> {
  const uri = sampleUri(s);
  if (Platform.OS === 'web') {
    const res = await fetch(uri);
    const blob = await res.blob();
    return { id: uid('p'), dataUrl: await blobToDataUrl(blob) };
  }
  return { id: uid('p'), dataUrl: await compress(uri) };
}

/** Phone camera (native). Returns null if cancelled or not allowed. */
export async function takePhotoNative(): Promise<LocalPhoto | null> {
  const perm = await ImagePicker.requestCameraPermissionsAsync();
  if (!perm.granted) throw new Error('camera-denied');
  const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.7 });
  if (res.canceled || !res.assets?.[0]) return null;
  return { id: uid('p'), dataUrl: await compress(res.assets[0].uri) };
}

export async function chooseFromLibrary(multiple = true): Promise<LocalPhoto[]> {
  const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: multiple, quality: 0.7, selectionLimit: 6 });
  if (res.canceled) return [];
  const out: LocalPhoto[] = [];
  for (const a of res.assets) out.push({ id: uid('p'), dataUrl: await compress(a.uri) });
  return out;
}
