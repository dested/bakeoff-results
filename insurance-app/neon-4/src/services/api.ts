import { Platform } from 'react-native';
import Constants from 'expo-constants';

export class OfflineError extends Error {
  public readonly isOffline = true;
  constructor(message = 'No signal right now — saved safely on your phone.') {
    super(message);
    this.name = 'OfflineError';
  }
}

let apiCutoffChecker: () => boolean = () => false;
let sessionIdHeader: string | null = null;

export function setApiCutoffChecker(fn: () => boolean) {
  apiCutoffChecker = fn;
}

export function setApiSessionId(sessionId: string | null) {
  sessionIdHeader = sessionId;
}

export function getApiBaseUrl(): string {
  if (Platform.OS === 'web') {
    return '';
  }
  const explicit = process.env.EXPO_PUBLIC_API_URL;
  if (explicit) return explicit.replace(/\/+$/, '');

  // On Expo Go running on an iPhone over LAN, derive the dev machine's IP from hostUri
  const hostUri =
    Constants.expoConfig?.hostUri ||
    (Constants as unknown as { manifest2?: { extra?: { expoGo?: { debuggerHost?: string } } } })
      .manifest2?.extra?.expoGo?.debuggerHost;
  if (hostUri) {
    const host = hostUri.split(':')[0];
    if (host) {
      return `http://${host}:3000`;
    }
  }
  return 'http://127.0.0.1:3000';
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    body?: unknown;
    timeoutMs?: number;
  } = {}
): Promise<{ status: number; data: T }> {
  if (apiCutoffChecker()) {
    throw new OfflineError();
  }

  const base = getApiBaseUrl();
  const url = `${base}${path}`;
  const headers: Record<string, string> = {
    Accept: 'application/json',
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (sessionIdHeader) {
    headers['X-Session-Id'] = sessionIdHeader;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeout = setTimeout(() => {
    controller?.abort();
  }, options.timeoutMs ?? 8000);

  try {
    const res = await fetch(url, {
      method: options.method || 'GET',
      headers,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      signal: controller?.signal,
    });
    const text = await res.text();
    let data: unknown = {};
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        data = { raw: text };
      }
    }
    return { status: res.status, data: data as T };
  } catch (err) {
    if (apiCutoffChecker()) {
      throw new OfflineError();
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
