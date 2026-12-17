/**
 * Photos in a browser. "Take a photo" opens the stand-in camera (see
 * src/standin): the real camera if the browser has one it will share, and a
 * painted practice view if it doesn't, so it is never a dead end.
 */
import { openStandInCamera } from '../standin/controller';
import { isFilm } from './store';

export interface Shot {
  dataUrl: string;
  alt?: string;
}
export type SceneHint = 'car' | 'home' | 'boat' | 'paper' | 'other';

export async function takePhotos(hint: SceneHint): Promise<Shot[] | null> {
  // A phone's browser on a plain http address won't hand its camera to a web
  // page, but it will open the phone's own camera app for a file input. That is
  // the real camera, so use it.
  try {
    const noLive = !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia;
    const isPhone = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    if (!isFilm && noLive && isPhone) return await pickPhotos({ capture: true });
  } catch {}
  return openStandInCamera(hint);
}

function shrinkFile(file: File): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const max = 1400;
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * k));
        canvas.height = Math.max(1, Math.round(img.height * k));
        canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.7));
      } catch {
        resolve(null);
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    img.src = url;
  });
}

export function pickPhotos(opts: { capture?: boolean } = {}): Promise<Shot[]> {
  return new Promise((resolve) => {
    try {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      if (opts.capture) input.setAttribute('capture', 'environment');
      else input.multiple = true;
      input.style.position = 'fixed';
      input.style.left = '-1000px';
      document.body.appendChild(input);
      let settled = false;
      const done = (shots: Shot[]) => {
        if (settled) return;
        settled = true;
        input.remove();
        resolve(shots);
      };
      input.onchange = async () => {
        const shots: Shot[] = [];
        for (const f of Array.from(input.files || []).slice(0, 6)) {
          const dataUrl = await shrinkFile(f);
          if (dataUrl) shots.push({ dataUrl, alt: f.name });
        }
        done(shots);
      };
      // If the chooser is closed without picking, the window gets focus back.
      input.addEventListener('cancel', () => done([]));
      input.click();
    } catch {
      resolve([]);
    }
  });
}

export const cameraTakesSeveral = true;
