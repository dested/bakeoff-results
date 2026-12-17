import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const WEB = Platform.OS === 'web';

export const storage = {
  async get<T>(key: string): Promise<T | null> {
    try {
      if (WEB) {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : null;
      }
      const raw = await SecureStore.getItemAsync(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },
  async set<T>(key: string, value: T): Promise<void> {
    try {
      if (WEB) {
        localStorage.setItem(key, JSON.stringify(value));
      } else {
        await SecureStore.setItemAsync(key, JSON.stringify(value));
      }
    } catch {
      // storage is a nicety, never a hard failure
    }
  },
};

export const COURT_STORAGE_KEY = 'court_v1';
