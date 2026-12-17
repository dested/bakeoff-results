// Native: AsyncStorage (Expo Go includes it). Web: see kv.web.ts
import AsyncStorage from '@react-native-async-storage/async-storage';

export async function kvGet<T>(key: string): Promise<T | undefined> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw == null ? undefined : (JSON.parse(raw) as T);
  } catch {
    return undefined;
  }
}
export async function kvSet(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
export async function kvDel(key: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch {}
}
/** tiny synchronous mirror — native has none; callers must tolerate undefined */
export function syncGet(_key: string): string | undefined {
  return undefined;
}
export function syncSet(_key: string, _v: string): void {}

export async function kvKeys(prefix: string): Promise<string[]> {
  try {
    const all = await AsyncStorage.getAllKeys();
    return all.filter((k) => k.startsWith(prefix));
  } catch {
    return [];
  }
}
export function syncDel(_key: string): void {}
export function syncKeys(_prefix: string): string[] {
  return [];
}
