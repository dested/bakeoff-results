export class ApiError extends Error { constructor(public status: number, message: string, public body: any) { super(message); } }
let film: string | null = null;
export const setFilm = (id: string | null) => { film = id; };
export const inFilm = () => film != null;
/** Who this page is showing. Sent with everything, so that a page left open in another tab never acts as somebody else. */
let self: string | null = null, onOther: (id: string) => void = () => {};
export const setSelf = (id: string | null) => { self = id; };
export const onOtherPerson = (f: (id: string) => void) => { onOther = f; };
const who = (): Record<string, string> => ({ ...(film ? { 'x-film': film } : {}), ...(self ? { 'x-user': self } : {}) });

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method, credentials: 'same-origin',
      headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...who() },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch { throw new ApiError(0, 'The portal is not answering. What you typed is still here; try again in a moment.', null); }
  const data = await res.json().catch(() => null);
  if (data?.signedInAs) onOther(data.signedInAs);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'Something broke on our side. Nothing was saved.', data);
  return data as T;
}
export const get = <T = any>(path: string) => api<T>('GET', path);
export const post = <T = any>(path: string, body: unknown = {}) => api<T>('POST', path, body);
export const patch = <T = any>(path: string, body: unknown) => api<T>('PATCH', path, body);
export const del = <T = any>(path: string) => api<T>('DELETE', path, {});
/** Sends a file as it is. Says what went wrong like every other request. */
export async function upload<T = any>(path: string, file: File): Promise<T> {
  let res: Response;
  try { res = await fetch(`${path}?name=${encodeURIComponent(file.name)}`, { method: 'POST', body: file, headers: { 'content-type': 'application/octet-stream', ...who() } }); }
  catch { throw new ApiError(0, 'The portal is not answering. Try the file again in a moment.', null); }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? `${file.name} could not be saved.`, data);
  return data as T;
}
/** One key for each payment form that is opened: pressing the button twice pays once. */
export const newKey = () => crypto.randomUUID();
