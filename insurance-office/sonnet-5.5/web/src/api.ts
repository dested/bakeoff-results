import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

let sandbox: string | null = null;
export const setSandbox = (id: string | null) => {
  sandbox = id;
};
export const inSandbox = () => sandbox !== null;

/** This tab's own session, kept across reloads of the tab and not shared with other tabs. */
export const tabSession = {
  get: (): string | null => {
    try {
      return sessionStorage.getItem("hp:session");
    } catch {
      return null;
    }
  },
  set(token: string | null) {
    if (sandbox) return; // the film leaves no trace
    try {
      if (token) sessionStorage.setItem("hp:session", token);
      else sessionStorage.removeItem("hp:session");
    } catch {
      /* without storage the shared cookie is used */
    }
  },
};

export class ApiError extends Error {
  constructor(public status: number, message: string, public data: any) {
    super(message);
  }
}

/** Which session or practice morning a request belongs to. */
function identity(path = ""): Record<string, string> {
  if (sandbox) return { "x-sandbox": sandbox };
  const token = tabSession.get();
  if (token) return { "x-session": token };
  return path === "/api/boot" ? { "x-new-tab": "1" } : {};
}

/** Attachments travel as themselves. */
export async function upload(claimId: string, file: File) {
  const res = await fetch(`/api/claims/${claimId}/files`, {
    method: "POST",
    headers: { ...identity(), "x-file-name": encodeURIComponent(file.name), "content-type": "application/octet-stream" },
    body: file,
  });
  if (!res.ok) throw new ApiError(res.status, (await res.json().catch(() => null))?.error ?? "That didn't upload.", null);
}

export async function fileUrl(id: number): Promise<string> {
  const res = await fetch(`/api/files/${id}`, { headers: identity() });
  if (!res.ok) throw new ApiError(res.status, (await res.json().catch(() => null))?.error ?? "That didn't open.", null);
  return URL.createObjectURL(await res.blob());
}

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = identity(path);
  if (body !== undefined) headers["content-type"] = "application/json";
  let res: Response;
  try {
    res = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch {
    throw new ApiError(0, "Can't reach the server. Nothing was saved.", null);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && path !== "/api/session" && !path.startsWith("/api/boot")) onSignedOut?.();
    throw new ApiError(res.status, data?.error ?? "Something went wrong.", data);
  }
  return data as T;
}

let onSignedOut: (() => void) | null = null;
export const whenSignedOut = (fn: () => void) => {
  onSignedOut = fn;
};

// ---- a single "something changed" counter; open views reload when it moves ----
let stamp = 0;
const listeners = new Set<() => void>();
export function changed() {
  stamp++;
  listeners.forEach((l) => l());
}
const useStamp = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => stamp,
  );

const cache = new Map<string, unknown>();
export const dropCache = () => cache.clear();

/** Fetch something before it is asked for, so that opening it is instant. */
const wanted = new Set<string>();
export async function prefetch(path: string) {
  if (cache.has(path) || wanted.has(path)) return;
  wanted.add(path);
  try {
    cache.set(path, await api("GET", path));
  } catch {
    /* opening it will say what is wrong */
  }
  wanted.delete(path);
}
export const peekAt = (claimId: string) => void prefetch(`/api/claims/${claimId}/full`);

/** Ask again now and then, and when the window is come back to: other people are working too. */
export function useRefresh(reload: () => void, every = 20_000) {
  useEffect(() => {
    const tick = () => document.visibilityState === "visible" && reload();
    const t = setInterval(tick, every);
    window.addEventListener("focus", tick);
    return () => {
      clearInterval(t);
      window.removeEventListener("focus", tick);
    };
  }, [reload, every]);
}

/**
 * Fetch on mount and after any change. The last answer stays on screen while the
 * new one is fetched, so going back to a page never shows it empty.
 */
export function useData<T>(path: string | null) {
  const s = useStamp();
  const [state, setState] = useState<{ path: string | null; data: T | null; error: ApiError | null }>(() => ({
    path,
    data: path ? ((cache.get(path) as T) ?? null) : null,
    error: null,
  }));
  const seq = useRef(0);
  const load = useCallback(async () => {
    if (!path) return;
    const mine = ++seq.current;
    try {
      const data = await api<T>("GET", path);
      cache.set(path, data);
      if (mine === seq.current) setState({ path, data, error: null });
    } catch (error) {
      const e = error as ApiError;
      const passing = e.status === 0 || e.status >= 500;
      // the network hiccupping must not wipe a screen, and what somebody was typing on it
      if (mine === seq.current) setState((was) => (passing && was.path === path && was.data ? was : { path, data: null, error: e }));
    }
  }, [path]);
  useEffect(() => {
    void load();
  }, [load, s]);
  const stale = state.path !== path;
  return {
    data: stale ? ((path ? (cache.get(path) as T) : null) ?? null) : state.data,
    error: stale ? null : state.error,
    reload: load,
  };
}

/** A save that is already on its way is not sent again by a second press. */
export function useOnce() {
  const busy = useRef(false);
  return useCallback(async (work: () => unknown) => {
    if (busy.current) return;
    busy.current = true;
    try {
      await work();
    } finally {
      busy.current = false;
    }
  }, []);
}
