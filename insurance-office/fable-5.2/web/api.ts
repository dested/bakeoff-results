// Talking to the server. Every refusal comes back as words that can be shown as they are.
export class ApiError extends Error {
  status: number; body: any;
  constructor(status: number, body: any) { super(body?.error ?? 'The server did not answer.'); this.status = status; this.body = body; }
}
let film = '';
export function useFilm(id: string) { film = id; }
export function isFilm() { return film !== ''; }

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method, credentials: 'same-origin', headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(film ? { 'x-film': film } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  } catch { throw new ApiError(0, { error: "The portal can't be reached. Nothing was saved; try again in a moment." }); }
  const data = await res.json().catch(() => null);
  if (!res.ok) { if (res.status === 401 && path !== '/api/me') window.dispatchEvent(new Event('signed-out')); throw new ApiError(res.status, data); }
  return data as T;
}
export const get = <T,>(p: string) => call<T>('GET', p);
export const post = <T,>(p: string, b: unknown = {}) => call<T>('POST', p, b);
export const patch = <T,>(p: string, b: unknown) => call<T>('PATCH', p, b);
export async function upload<T>(p: string, file: File): Promise<T> {
  let res: Response; try { res = await fetch(`${p}?name=${encodeURIComponent(file.name)}`, { method: 'POST', credentials: 'same-origin', headers: film ? { 'x-film': film } : {}, body: file }); } catch { throw new ApiError(0, { error: "The portal can't be reached. Nothing was saved; try again in a moment." }); }
  const data = await res.json().catch(() => null); if (!res.ok) throw new ApiError(res.status, data); return data as T;
}
export const del = <T,>(p: string) => call<T>('DELETE', p);
export const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);
export const tabId = newKey();
export function eventSource(claim: string | null): EventSource {
  const q = new URLSearchParams({ tab: tabId }); if (claim) q.set('claim', claim); if (film) q.set('film', film);
  return new EventSource(`/api/events?${q}`);
}
