// The portal's calendar. The old program was emptied on the evening of December 1, 2026, so the
// portal opens on the morning of December 2 and counts from that day until it is told to follow the
// real calendar: ./run --port 4100 --today real
export interface Clock { today(): string; now(): string; after(last: string | null): void }

const pad = (n: number) => String(n).padStart(2, '0');
const stamp = (ms: number) => new Date(ms).toISOString().slice(0, 19);
const local = () => { const d = new Date(); return Date.parse(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}Z`); };

/** Time of day is the computer's. It never runs backwards: not past midnight, and not after a restart (see after). */
export function clockAt(setting: string): Clock {
  if (setting === 'real') {
    let last = ''; const now = () => { const t = stamp(local()); if (t > last) last = t; return last; };
    return { today: () => stamp(local()).slice(0, 10), now, after: (l) => { if (l && l > last) last = l; } };
  }
  const t0 = performance.now(); let start = Date.parse(`${setting}T${stamp(local()).slice(11)}Z`);
  return { today: () => setting, now: () => stamp(start + performance.now() - t0), after: (l) => { if (l) start = Math.max(start, Date.parse(l + 'Z') + 1000); } };
}

/** For the film: the same morning, every time. */
export function filmClock(dayIso: string, startMinutes: number): Clock {
  const t0 = performance.now(); const start = Date.parse(`${dayIso}T00:00:00Z`) + startMinutes * 60000;
  return { today: () => dayIso, now: () => stamp(start + performance.now() - t0), after: () => {} };
}
