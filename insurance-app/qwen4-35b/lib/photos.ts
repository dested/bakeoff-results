import { Platform } from 'react-native';
import type { Photo } from './types';
import { uuid } from './store';

const MAX = 3;
const MAX_DIM = 900;

async function downscaleWeb(file: File): Promise<Photo | null> {
  try {
    const dataUrl: string = await new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result));
      fr.onerror = reject;
      fr.readAsDataURL(file);
    });
    const img: HTMLImageElement = await new Promise((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = dataUrl;
    });
    const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { id: uuid(), uri: dataUrl, name: file.name };
    ctx.drawImage(img, 0, 0, w, h);
    return { id: uuid(), uri: canvas.toDataURL('image/jpeg', 0.72), name: file.name };
  } catch {
    return null;
  }
}

export async function pickPhotos(): Promise<Photo[]> {
  if (Platform.OS === 'web' && typeof document !== 'undefined') {
    return new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.multiple = true;
      input.style.display = 'none';
      document.body.appendChild(input);
      input.addEventListener('change', async () => {
        const files = Array.from(input.files || []).slice(0, MAX);
        const photos = (await Promise.all(files.map(downscaleWeb))).filter(
          (p): p is Photo => !!p
        );
        document.body.removeChild(input);
        resolve(photos);
      });
      input.addEventListener('cancel', () => {
        document.body.removeChild(input);
        resolve([]);
      });
      input.click();
    });
  }
  // Native: use the device picker/camera (Expo Go compatible)
  try {
    const ImagePicker = await import('expo-image-picker');
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return [];
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX,
      quality: 0.7,
    });
    if (res.canceled) return [];
    return res.assets.slice(0, MAX).map((a) => ({
      id: uuid(),
      uri: a.uri,
      name: a.fileName ?? undefined,
    }));
  } catch {
    return [];
  }
}