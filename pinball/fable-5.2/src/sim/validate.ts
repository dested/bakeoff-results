// Friendly checks on a table file. Every message says where the problem is and what to do.
import type { TableSpec } from './spec';

const ID = /^[A-Za-z_]\w*$/;
const TYPES: Record<string, string[]> = {
  wall: [], post: ['at'], bumper: ['at'], sling: ['a', 'b', 'back'], flipper: ['at', 'side'], target: ['at', 'facing'], drops: ['at', 'facing', 'count'],
  rollover: ['at'], spinner: ['at', 'heading'], gate: ['a', 'b', 'heading'], kicker: ['at', 'eject'], ramp: ['path'], magnet: ['at'], light: ['at'], flasher: ['at'], prop: ['at', 'parts'],
};

export function validateTable(t: any): string[] {
  const e: string[] = [];
  if (!t || typeof t !== 'object') return ['the file must hold one JSON object'];
  if (typeof t.id !== 'string' || !/^[a-z0-9-]+$/.test(t.id)) e.push('id: lowercase letters, digits and dashes, same as the file name');
  if (typeof t.name !== 'string') e.push('name: missing');
  const c = t.theme?.colors;
  if (!c) e.push('theme.colors: missing (base, primary, secondary, accent)');
  else for (const k of ['base', 'primary', 'secondary', 'accent']) if (typeof c[k] !== 'string') e.push(`theme.colors.${k}: missing`);
  if (!Array.isArray(t.elements)) { e.push('elements: must be a list'); return e; }
  const [W, H] = t.size ?? [520, 1080];
  const num = (v: any) => typeof v === 'number' && Number.isFinite(v);
  const pt = (w: string, p: any, n = 2) => { if (!Array.isArray(p) || p.length < n || !p.slice(0, n).every(num)) { e.push(`${w}: expected [${['x', 'y', 'z'].slice(0, n).join(', ')}], got ${JSON.stringify(p)}`); return; } if (p[0] < -60 || p[0] > W + 60 || p[1] < -60 || p[1] > H + 60) e.push(`${w}: [${p}] is outside the table (${W}×${H})`); };
  const seen = new Set<string>();
  t.elements.forEach((q: any, i: number) => {
    const w = `elements[${i}]${q?.id ? ` "${q.id}"` : ''} (${q?.type})`;
    const need = TYPES[q?.type]; if (!need) { e.push(`${w}: unknown type. Use one of ${Object.keys(TYPES).join(', ')}`); return; }
    for (const k of need) if (q[k] === undefined) e.push(`${w}: "${k}" is missing`);
    if (q.id !== undefined) { if (!ID.test(q.id)) e.push(`${w}: ids are letters, digits and underscore`); if (seen.has(q.id)) e.push(`${w}: id used twice`); seen.add(q.id); }
    if (q.at !== undefined) pt(`${w}.at`, q.at, q.type === 'prop' ? 3 : 2);
    for (const k of ['a', 'b', 'back']) if (TYPES[q.type].includes(k) && q[k] !== undefined) pt(`${w}.${k}`, q[k]);
    if (q.path !== undefined) { if (!Array.isArray(q.path) || q.path.length < 2) e.push(`${w}.path: needs at least two points`); else q.path.forEach((p: any, k: number) => pt(`${w}.path[${k}]`, p, q.type === 'ramp' ? 3 : 2)); }
    if (q.type === 'wall' && !q.path && !q.arc) e.push(`${w}: needs "path" or "arc"`);
    if (q.type === 'ramp' && Array.isArray(q.path) && q.path.length > 1 && (q.width ?? 40) < 32) e.push(`${w}: width ${q.width} is too narrow, the ball is 27 mm`);
    if (q.type === 'ramp' && Array.isArray(q.path)) for (const p of q.path) if (p[2] > 78) e.push(`${w}: z ${p[2]} pushes the ball into the glass (it sits at 108 and the ball is 27 high; keep floors at 75 or below)`);
    if (q.type === 'drops' && !(q.count >= 1 && q.count <= 8)) e.push(`${w}.count: 1 to 8`);
    if (q.type === 'kicker' && q.eject && (!num(q.eject.heading) || !num(q.eject.speed))) e.push(`${w}.eject: needs heading and speed`);
    if (q.type === 'flipper' && !['left', 'right'].includes(q.side)) e.push(`${w}.side: "left" or "right"`);
  });
  if (!t.rules || !Array.isArray(t.rules.on)) e.push('rules.on: must be a list of { "on": event, "do": [actions] }');
  return e;
}
export function isTable(t: any): t is TableSpec { return validateTable(t).length === 0; }
