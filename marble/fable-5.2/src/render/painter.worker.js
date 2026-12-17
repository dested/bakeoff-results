import { paintWare, paintSky } from './paint.js';
import { LOOKS } from './looks.js';
let c, m;
export function job({ what, S, place, variant, W, H }) {
  const mk = (w, h) => (typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }));
  if (what === 'sky') { const k = mk(W, H), x = k.getContext('2d', { willReadFrequently: true }); paintSky(x, W, H, place); const d = x.getImageData(0, 0, W, H).data, m = parseInt(LOOKS[place].mid.slice(1), 16); for (let i = 0; i < d.length; i += 4) if (!d[i + 3]) { d[i] = m >> 16; d[i + 1] = (m >> 8) & 255; d[i + 2] = m & 255; } return d; }
  if (!c || c.width !== S) { c = mk(S, S); m = mk(S, S); }
  const cx = c.getContext('2d', { willReadFrequently: true }), mx = m.getContext('2d', { willReadFrequently: true }); paintWare(cx, mx, S, place, variant);
  const d = cx.getImageData(0, 0, S, S).data, g = mx.getImageData(0, 0, S, S).data; for (let i = 0; i < d.length; i += 4) d[i + 3] = 255 - g[i]; return d;
}
if (typeof WorkerGlobalScope !== 'undefined') self.onmessage = (e) => { const d = job(e.data); self.postMessage({ id: e.data.id, data: d }, [d.buffer]); };
