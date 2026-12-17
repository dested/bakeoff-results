// Taking photos. On a phone: the real camera (or the photo library if the
// camera isn't allowed). In a browser: the app's own camera screen, which uses
// a webcam if there is one and otherwise a stand-in viewfinder.
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { isWeb } from './env';
import { paintScene } from './scene';

export type ShotKind = 'car' | 'house-water' | 'label' | 'boat' | 'generic';

let pending: ((uris: string[]) => void) | null = null;

/** Is a screen waiting for this camera's photos? (Not after a reload.) */
export function cameraHasReceiver() {
  return !!pending;
}

export function finishCamera(uris: string[]) {
  const p = pending;
  pending = null;
  p?.(uris);
}

async function nativeCamera(): Promise<string[]> {
  try {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (perm.granted) {
      const r = await ImagePicker.launchCameraAsync({ quality: 0.35, base64: true, exif: false });
      if (r.canceled) return [];
      return r.assets.filter((a) => a.base64).map((a) => `data:image/jpeg;base64,${a.base64}`);
    }
  } catch {}
  return pickFromLibrary();
}

export async function pickFromLibrary(): Promise<string[]> {
  if (isWeb) return pickWebFiles();
  try {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.35, base64: true, allowsMultipleSelection: true, selectionLimit: 6 });
    if (r.canceled) return [];
    return r.assets.filter((a) => a.base64).map((a) => `data:image/jpeg;base64,${a.base64}`);
  } catch {
    return [];
  }
}

/** Shrinks a picture so it fits on the phone and sends quickly. */
export function shrinkDataUrl(src: string, max = 1024, quality = 0.72): Promise<string> {
  return new Promise((resolve) => {
    const img = new (window as any).Image() as HTMLImageElement;
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * s);
      cv.height = Math.round(img.height * s);
      cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height);
      resolve(cv.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

function pickWebFiles(): Promise<string[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.onchange = async () => {
      const files = Array.from(input.files || []).slice(0, 6);
      const out: string[] = [];
      for (const f of files) {
        const url = await new Promise<string>((r) => {
          const fr = new FileReader();
          fr.onload = () => r(String(fr.result));
          fr.readAsDataURL(f);
        });
        out.push(await shrinkDataUrl(url));
      }
      resolve(out);
    };
    input.click();
  });
}

/** Opens the camera. Resolves with the photos taken (as JPEG data URLs). */
export function takePhotos(kind: ShotKind = 'generic', title?: string): Promise<string[]> {
  if (!isWeb) return nativeCamera();
  finishCamera([]);
  return new Promise((resolve) => {
    pending = resolve;
    router.push({ pathname: '/camera', params: { kind, title: title ?? '' } });
  });
}

/** Browser stand-in camera: draw its views ahead of time, while the person reads, so it opens at once. */
export function prewarmCamera(kind: ShotKind) {
  if (!isWeb || typeof document === 'undefined') return;
  const run = (shot: number) => {
    try {
      const cv = document.createElement('canvas');
      cv.width = 720;
      cv.height = 960;
      const ctx = cv.getContext('2d');
      if (ctx) paintScene(ctx, 720, 960, kind, 0, shot);
    } catch {}
  };
  const idle = (window as any).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 200));
  idle(() => {
    run(0);
    idle(() => run(1));
  });
}
