// What she has met, and what the grown-up chose. Stays on this device.
const KEY = 'unicorn.v1';
export function loadSave(fresh) {
  const d = { day: 1, friends: [], hats: {}, seen: [], foods: [], button: false, vol: 0.9, mus: 0.8, len: 1, calm: false };
  if (!fresh) try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === 'object') for (const k in d) if (s[k] !== null && typeof s[k] === typeof d[k] && Array.isArray(s[k]) === Array.isArray(d[k])) d[k] = s[k]; } catch { }
  const o = { ...d, frozen: !!fresh }; Object.defineProperty(o, 'write', { value() { if (o.frozen) return; try { const s = {}; for (const k in d) s[k] = o[k]; localStorage.setItem(KEY, JSON.stringify(s)); } catch { } } });
  Object.defineProperty(o, 'forget', { value() { Object.assign(o, { day: 1, friends: [], hats: {}, seen: [], foods: [], button: false }); o.write(); } }); return o;
}
