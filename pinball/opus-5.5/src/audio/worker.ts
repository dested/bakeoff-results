/** Renders samples off the main thread */
import { renderKey } from './render';
const ctx = self as unknown as { onmessage: (e: MessageEvent<string[]>) => void; postMessage(m: unknown, t?: Transferable[]): void };
ctx.onmessage = e => {
  for (const key of e.data) {
    try { const s = renderKey(key); ctx.postMessage({ key, s }, s.ch.map(c => c.buffer)); } catch { ctx.postMessage({ key }); }
  }
};
