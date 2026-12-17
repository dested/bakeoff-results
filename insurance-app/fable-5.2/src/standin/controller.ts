/** Lets any screen ask for the stand-in camera, which is mounted once at the root (web only). */
export interface Shot {
  dataUrl: string;
  alt?: string;
}
export type SceneHint = 'car' | 'home' | 'boat' | 'paper' | 'other';

export interface CameraRequest {
  hint: SceneHint;
  resolve: (shots: Shot[] | null) => void;
}

let current: CameraRequest | null = null;
const listeners = new Set<() => void>();

export function openStandInCamera(hint: SceneHint): Promise<Shot[] | null> {
  return new Promise((resolve) => {
    if (current) current.resolve([]);
    current = { hint, resolve };
    listeners.forEach((l) => l());
  });
}

export function closeStandInCamera(shots: Shot[] | null) {
  const c = current;
  current = null;
  listeners.forEach((l) => l());
  c?.resolve(shots);
}

export function subscribeCamera(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function currentCameraRequest() {
  return current;
}
