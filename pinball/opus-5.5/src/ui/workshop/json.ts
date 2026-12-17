/** A small JSON reader that remembers where everything is, so the workshop can jump to it and say what is wrong in plain words. */

export interface Node {
  kind: 'object' | 'array' | 'string' | 'number' | 'literal';
  start: number;
  end: number;
  value?: string | number | boolean | null;
  props?: { key: string; at: number; node: Node }[];
  items?: Node[];
}
export interface Parsed { root?: Node; error?: { at: number; message: string } }
class Bad { constructor(public at: number, public message: string) {} }

export function parse(text: string): Parsed {
  let i = 0, prevEnd = 0;
  const ws = () => { while (i < text.length && (text[i] === ' ' || text[i] === '\n' || text[i] === '\r' || text[i] === '\t')) i++; };
  const str = (): Node => {
    const start = i++;
    while (i < text.length && text[i] !== '"') { if (text[i] === '\\') i++; if (text[i] === '\n' || i >= text.length) break; i++; }
    if (text[i] !== '"') throw new Bad(start, 'This text has no closing quote.');
    i++;
    try { return { kind: 'string', start, end: i, value: JSON.parse(text.slice(start, i)) }; } catch { throw new Bad(start, 'There is a backslash or special character in this text that JSON does not allow.'); }
  };
  const word = () => /^[^\s,:[\]{}"]+/.exec(text.slice(i, i + 40))?.[0] ?? text[i];
  const stray = () => {
    if (i >= text.length) throw new Bad(Math.max(0, prevEnd - 1), 'It stops too early. A closing } or ] is missing at the end.');
    if (text.startsWith('//', i) || text.startsWith('/*', i)) throw new Bad(i, 'JSON cannot have comments. Take this one out.');
    if (text[i] === "'") throw new Bad(i, 'Use double quotes here, not single ones.');
  };
  const value = (): Node => {
    ws();
    stray();
    const c = text[i], start = i;
    if (c === '"') return done(str());
    if (c === '{') {
      const node: Node = { kind: 'object', start, end: start, props: [] };
      i++; ws();
      if (text[i] === '}') { i++; node.end = i; return done(node); }
      for (;;) {
        ws(); stray();
        if (text[i] === '}') throw new Bad(prevEnd, 'One comma too many before this }.');
        if (text[i] !== '"') throw new Bad(i, `Expected a "name" in quotes here, found ${word()}`);
        const k = str(); prevEnd = i;
        ws(); stray();
        if (text[i] !== ':') throw new Bad(k.start, `A colon is missing after "${k.value}".`);
        i++;
        node.props!.push({ key: k.value as string, at: k.start, node: value() });
        ws(); stray();
        if (text[i] === ',') { prevEnd = i++; continue; }
        if (text[i] === '}') { i++; node.end = i; return done(node); }
        throw new Bad(prevEnd - 1, text[i] === ']' ? 'This { is closed with a ]. It needs a }.' : 'A comma is missing after this.');
      }
    }
    if (c === '[') {
      const node: Node = { kind: 'array', start, end: start, items: [] };
      i++; ws();
      if (text[i] === ']') { i++; node.end = i; return done(node); }
      for (;;) {
        ws();
        if (text[i] === ']') throw new Bad(prevEnd, 'One comma too many before this ].');
        node.items!.push(value());
        ws(); stray();
        if (text[i] === ',') { prevEnd = i++; continue; }
        if (text[i] === ']') { i++; node.end = i; return done(node); }
        throw new Bad(prevEnd - 1, text[i] === '}' ? 'This [ is closed with a }. It needs a ].' : 'A comma is missing after this.');
      }
    }
    const n = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?(?![\w.])/.exec(text.slice(i, i + 40));
    if (n) { i += n[0].length; return done({ kind: 'number', start, end: i, value: +n[0] }); }
    for (const [w, v] of [['true', true], ['false', false], ['null', null]] as const) if (word() === w) { i += w.length; return done({ kind: 'literal', start, end: i, value: v }); }
    throw new Bad(i, c === ',' ? 'One comma too many here.' : `${word()} is not valid here. Text needs double quotes.`);
  };
  const done = (n: Node) => { prevEnd = n.end; return n; };
  try {
    const root = value();
    ws();
    if (i < text.length) throw new Bad(i, 'There is something left over after the end of the table.');
    return { root };
  } catch (e) {
    if (e instanceof Bad) return { error: { at: Math.min(e.at, Math.max(0, text.length - 1)), message: e.message } };
    throw e;
  }
}

export const get = (n: Node | undefined, key: string | number): Node | undefined => (typeof key === 'number' ? n?.items?.[key] : n?.props?.find((p) => p.key === key)?.node);
const text = (n?: Node) => (n?.kind === 'string' ? (n.value as string) : undefined);

export interface PartRef { type: string; id?: string; start: number; end: number }
export const partsOf = (root?: Node): PartRef[] =>
  (get(root, 'parts')?.items ?? []).filter((n) => n.kind === 'object').map((n) => ({ type: text(get(n, 'type')) ?? '?', id: text(get(n, 'id')), start: n.start, end: n.end }));

/** Finds the bit of the text a problem is about. `where` may be a path (parts[3].path, rules/2/if), a line number, or the id of a part. */
export function locate(src: string, root: Node | undefined, where: string, message = ''): { start: number; end: number } | null {
  const line = /\bline (\d+)/i.exec(where) ?? /\bline (\d+)/i.exec(message);
  if (line) {
    let at = 0;
    for (let n = +line[1]; n > 1 && at >= 0; n--) at = src.indexOf('\n', at) + 1;
    const nl = src.indexOf('\n', at);
    return { start: at, end: nl < 0 ? src.length : nl };
  }
  const pos = /\bposition (\d+)/i.exec(where + ' ' + message);
  if (pos) return { start: +pos[1], end: +pos[1] + 1 };
  if (!root) return null;
  // ids first: they are unambiguous, and "parts[3] (bumpL)" style strings contain one
  const ids = new Map<string, Node>();
  for (const list of ['parts', 'rules', 'art', 'backglass']) for (const n of get(root, list)?.items ?? []) { const id = text(get(n, 'id')); if (id && !ids.has(id)) ids.set(id, n); }
  // then the longest path that exists
  const walk = (s: string) => {
    let node: Node | undefined = root, best: { start: number; end: number } | null = null;
    for (const step of s.match(/[A-Za-z_$][\w$-]*|\d+/g) ?? []) {
      if (!node) break;
      if (node.items) { if (!/^\d+$/.test(step)) break; node = node.items[+step]; if (node) best = node; } else {
        const p: { key: string; at: number; node: Node } | undefined = node.props?.find((q) => q.key === step);
        if (!p) break;
        node = p.node; best = { start: p.at, end: p.node.end };
      }
    }
    return best;
  };
  const direct = walk(where.replace(/^[$.\s/]+/, ''));
  if (direct) return direct;
  for (const w of (where + ' ' + message).match(/[\w$-]+/g) ?? []) {
    const n = ids.get(w);
    if (!n) continue;
    const rest = where.slice(where.indexOf(w) + w.length).match(/[A-Za-z_]\w*/)?.[0], p = rest && n.props?.find((q) => q.key === rest);
    return p ? { start: p.at, end: p.node.end } : { start: n.start, end: n.end };
  }
  const single = /^rules?\D+(\d+)/i.exec(where), part = /^parts?\D+(\d+)/i.exec(where);
  return (single && get(get(root, 'rules'), +single[1])) || (part && get(get(root, 'parts'), +part[1])) || null;
}

/**
 * Takes a reply from Claude, prose, fences and all, and returns the table in it.
 * null when there is no whole table in there (then it is just an ordinary paste).
 */
export function extractTable(reply: string): string | null {
  const looks = (s: string) => /"parts"\s*:/.test(s) && /"(theme|name|id)"\s*:/.test(s);
  if (!looks(reply)) return null;
  const found: string[] = [];
  for (const m of reply.matchAll(/(```|~~~)[^\n]*\n([\s\S]*?)(?:\n[ \t]*\1|$)/g)) if (m[2].trimStart().startsWith('{')) found.push(m[2].trim());
  for (let at = reply.indexOf('{'); at >= 0; ) {
    const end = matching(reply, at);
    if (end > 0) found.push(reply.slice(at, end));
    at = reply.indexOf('{', end > 0 ? end : at + 1);
    if (end < 0 && found.length) break;
  }
  const tables = found.filter(looks).sort((a, b) => b.length - a.length);
  const good = tables.find((t) => { try { const v = JSON.parse(t); return v && typeof v === 'object' && !Array.isArray(v); } catch { return false; } });
  if (good) return tidy(good);
  // Nothing parses: hand over the best guess anyway so the editor can point at the mistake
  return tables[0] ?? reply.slice(reply.indexOf('{')).replace(/\n\s*```[\s\S]*$/, '').trim();
}
/** Minified JSON gets laid out; anything with line breaks in it is left the way its author wanted it. */
export function tidy(json: string): string {
  if (json.length / json.split('\n').length < 200) return json;
  try { return format(JSON.parse(json)); } catch { return json; }
}
function matching(s: string, at: number) {
  let depth = 0;
  for (let i = at; i < s.length; i++) {
    const c = s[i];
    if (c === '"') { for (i++; i < s.length && s[i] !== '"' && s[i] !== '\n'; i++) if (s[i] === '\\') i++; } else if (c === '{' || c === '[') depth++;
    else if ((c === '}' || c === ']') && --depth === 0) return i + 1;
  }
  return -1;
}

/** JSON laid out the way the table files are: one part per line while it fits. */
export function format(value: unknown, width = 128): string {
  const inline = (v: unknown): string => {
    if (Array.isArray(v)) return `[${v.map(inline).join(', ')}]`;
    if (v && typeof v === 'object') { const e = Object.entries(v).filter(([, x]) => x !== undefined); return e.length ? `{ ${e.map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(', ')} }` : '{}'; }
    return JSON.stringify(v) ?? 'null';
  };
  const go = (v: unknown, pad: string, used: number, open: boolean): string => {
    if (!v || typeof v !== 'object') return inline(v);
    const flat = inline(v);
    if (!open && pad.length + used + flat.length <= width) return flat;
    const next = pad + '  ';
    if (Array.isArray(v)) {
      if (!v.length) return '[]';
      // long runs of numbers and points are packed into lines, not stacked
      if (v.every((x) => typeof x !== 'object' || (Array.isArray(x) && x.every((y) => typeof y !== 'object')))) {
        const lines: string[] = [];
        let cur = '';
        for (const s of v.map(inline)) { if (cur && next.length + cur.length + s.length + 2 > width) { lines.push(cur + ','); cur = ''; } cur += (cur ? ', ' : '') + s; }
        return `[\n${[...lines, cur].map((l) => next + l).join('\n')}\n${pad}]`;
      }
      return `[\n${v.map((x) => next + go(x, next, 0, false)).join(',\n')}\n${pad}]`;
    }
    const entries = Object.entries(v).filter(([, x]) => x !== undefined);
    if (!entries.length) return '{}';
    return `{\n${entries.map(([k, x]) => { const key = `${JSON.stringify(k)}: `; return next + key + go(x, next, key.length, pad === '' && (k === 'parts' || k === 'rules') && Array.isArray(x) && x.length > 0); }).join(',\n')}\n${pad}}`;
  };
  return go(value, '', 0, true) + '\n';
}
