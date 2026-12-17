/**
 * Small key-value storage that survives the app being killed.
 * Native: AsyncStorage. (The web version in kv.web.ts is synchronous, on localStorage.)
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const kvIsSync = false;

export function kvGetSync(_key: string): string | null {
  return null;
}

export async function kvGet(key: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

/** Like kvGet, but a failed read is an error, not "nothing there". */
export function kvRead(key: string): Promise<string | null> {
  return AsyncStorage.getItem(key);
}

export async function kvSet(key: string, value: string): Promise<boolean> {
  try {
    await AsyncStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

export async function kvRemove(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {}
}

/** Photos are big; they get a key each. */
export async function blobGet(key: string): Promise<string | null> {
  return kvGet('photo:' + key);
}
export async function blobSet(key: string, value: string): Promise<boolean> {
  return kvSet('photo:' + key, value);
}
export async function blobRemove(key: string): Promise<void> {
  return kvRemove('photo:' + key);
}
