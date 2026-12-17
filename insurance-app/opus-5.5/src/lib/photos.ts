// Photos taken for a claim are kept on the phone (as small JPEG data URLs)
// until the claim has been sent.
import { getItem, removeItem, setItem } from './storage';
import { uid } from './store';

const mem = new Map<string, string>();

export async function savePhoto(dataUrl: string): Promise<string> {
  const id = uid('ph');
  mem.set(id, dataUrl);
  await setItem('photo:' + id, dataUrl);
  return id;
}

export function photoUri(id: string): string | null {
  if (id.startsWith('http') || id.startsWith('/api/')) return id;
  return mem.get(id) ?? getItem('photo:' + id);
}

export function dropPhoto(id: string) {
  mem.delete(id);
  removeItem('photo:' + id);
}
