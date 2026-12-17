/** A tiny, safe expression language for rules: numbers, vars, + - * / %, comparisons, && || !, ?:, and a few functions. */
export interface Scope {
  get(name: string): number;
  call(fn: string, arg: string): number;
  rand(): number;
}
export type Compiled = (s: Scope) => number;

const cache = new Map<string, Compiled>();
const MATH: Record<string, (...a: number[]) => number> = { min: Math.min, max: Math.max, floor: Math.floor, round: Math.round, abs: Math.abs };
const LOOKUP = new Set(['lit', 'down', 'count', 'blinking']);

export function compileExpr(src: number | string | boolean | undefined, dflt = 1): Compiled {
  if (src === undefined) return () => dflt;
  if (typeof src === 'number') return () => src;
  if (typeof src === 'boolean') return () => (src ? 1 : 0);
  let f = cache.get(src);
  if (!f) { f = parse(src); cache.set(src, f); }
  return f;
}

function parse(src: string): Compiled {
  const toks = src.match(/\d+\.?\d*|[A-Za-z_][\w.]*|\|\||&&|[=!<>]=|[-+*/%()<>!?:,]|\S/g) ?? [];
  let i = 0;
  const peek = () => toks[i], eat = (t?: string) => { if (t !== undefined && toks[i] !== t) throw new Error(`expected "${t}" in "${src}"`); return toks[i++]; };
  const bin = (ops: Record<string, (a: number, b: number) => number>, next: () => Compiled) => (): Compiled => {
    let a = next();
    while (peek() !== undefined && Object.prototype.hasOwnProperty.call(ops, peek()!)) { const op = ops[eat()!], l = a, r = next(); a = (s) => op(l(s), r(s)); }
    return a;
  };
  const prim = (): Compiled => {
    const t = eat();
    if (t === undefined) throw new Error(`unfinished expression "${src}"`);
    if (t === '(') { const e = tern(); eat(')'); return e; }
    if (t === '!') { const e = prim(); return (s) => (e(s) ? 0 : 1); }
    if (t === '-') { const e = prim(); return (s) => -e(s); }
    if (/^\d/.test(t)) { const n = parseFloat(t); return () => n; }
    if (/^[A-Za-z_]/.test(t)) {
      if (t === 'true') return () => 1; if (t === 'false') return () => 0;
      if (peek() === '(') {
        eat('(');
        if (LOOKUP.has(t)) { const id = eat()!; eat(')'); return (s) => s.call(t, id); }
        const args: Compiled[] = []; while (peek() !== ')') { args.push(tern()); if (peek() === ',') eat(','); else break; } eat(')');
        if (t === 'rand') return (s) => { const a = args[0]?.(s) ?? 0, b = args[1]?.(s) ?? 1; return Math.floor(a + s.rand() * (b - a + 1)); };
        const m = MATH[t]; if (!m) throw new Error(`unknown function "${t}" in "${src}"`);
        return (s) => m(...args.map((a) => a(s)));
      }
      return (s) => s.get(t);
    }
    throw new Error(`unexpected "${t}" in "${src}"`);
  };
  const mul = bin({ '*': (a, b) => a * b, '/': (a, b) => (b ? a / b : 0), '%': (a, b) => (b ? a % b : 0) }, prim);
  const add = bin({ '+': (a, b) => a + b, '-': (a, b) => a - b }, mul);
  const cmp = bin({ '<': (a, b) => +(a < b), '>': (a, b) => +(a > b), '<=': (a, b) => +(a <= b), '>=': (a, b) => +(a >= b), '==': (a, b) => +(a === b), '!=': (a, b) => +(a !== b) }, add);
  const and = bin({ '&&': (a, b) => (a && b ? 1 : 0) }, cmp);
  const or = bin({ '||': (a, b) => (a || b ? 1 : 0) }, and);
  const tern = (): Compiled => { const c = or(); if (peek() !== '?') return c; eat('?'); const a = tern(); eat(':'); const b = tern(); return (s) => (c(s) ? a(s) : b(s)); };
  const e = tern();
  if (i < toks.length) throw new Error(`unexpected "${toks[i]}" in "${src}"`);
  return e;
}
export function checkExpr(src: unknown): string | null {
  if (typeof src !== 'string') return null;
  try { parse(src); return null; } catch (e) { return (e as Error).message; }
}
