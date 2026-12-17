// A small, safe expression language for table rules: numbers, names, + - * / %,
// comparisons, && || !, a ? b : c, and a few functions. Compiled to closures once.

export interface Scope<C> {
  /** Resolve a name like "depth" or "lit.lockLeft" to a getter. Return null if unknown. */
  name(id: string): ((c: C) => number) | null;
  rand(c: C): number;
}
export type Fn<C> = (c: C) => number;

export class ExprError extends Error {}

type Tok = { t: 'num' | 'id' | 'op' | 'end'; v: string };

function lex(src: string): Tok[] {
  const out: Tok[] = [];
  const re = /\s*(?:(\d+\.?\d*(?:e\d+)?|\.\d+)|([A-Za-z_][\w]*(?:\.[\w]+)*)|(&&|\|\||[<>=!]=|[-+*/%<>!?:(),]))/y;
  let i = 0;
  while (i < src.length) {
    re.lastIndex = i;
    const m = re.exec(src);
    if (!m) { if (!src.slice(i).trim()) break; throw new ExprError(`can't read "${src.slice(i)}" in "${src}"`); }
    i = re.lastIndex;
    if (m[1] !== undefined) out.push({ t: 'num', v: m[1] });
    else if (m[2] !== undefined) out.push({ t: 'id', v: m[2] });
    else out.push({ t: 'op', v: m[3] });
  }
  out.push({ t: 'end', v: '' });
  return out;
}

const PREC: Record<string, number> = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };

export function compileExpr<C>(src: number | string, scope: Scope<C>): Fn<C> {
  if (typeof src === 'number') return () => src;
  if (typeof src !== 'string') throw new ExprError(`expected a number or an expression, got ${JSON.stringify(src)}`);
  const toks = lex(src); let p = 0;
  const peek = () => toks[p], take = () => toks[p++];
  const want = (v: string) => { const t = take(); if (t.v !== v) throw new ExprError(`expected "${v}" but found "${t.v || 'the end'}" in "${src}"`); };

  function unary(): Fn<C> {
    const t = take();
    if (t.t === 'num') { const n = Number(t.v); return () => n; }
    if (t.v === '-') { const a = unary(); return (c) => -a(c); }
    if (t.v === '+') return unary();
    if (t.v === '!') { const a = unary(); return (c) => (a(c) ? 0 : 1); }
    if (t.v === '(') { const a = tern(); want(')'); return a; }
    if (t.t === 'id') {
      if (peek().v === '(') {
        take(); const args: Fn<C>[] = [];
        if (peek().v !== ')') { args.push(tern()); while (peek().v === ',') { take(); args.push(tern()); } }
        want(')');
        const [a, b, d] = args; const need = (n: number) => { if (args.length !== n) throw new ExprError(`${t.v}() takes ${n} argument(s) in "${src}"`); };
        switch (t.v) {
          case 'min': need(2); return (c) => Math.min(a(c), b(c));
          case 'max': need(2); return (c) => Math.max(a(c), b(c));
          case 'clamp': need(3); return (c) => Math.max(b(c), Math.min(d(c), a(c)));
          case 'floor': need(1); return (c) => Math.floor(a(c));
          case 'round': need(1); return (c) => Math.round(a(c));
          case 'abs': need(1); return (c) => Math.abs(a(c));
          case 'rand': need(2); return (c) => { const lo = Math.ceil(a(c)), hi = Math.floor(b(c)); return lo + Math.floor(scope.rand(c) * (hi - lo + 1)); };
          case 'chance': need(1); return (c) => (scope.rand(c) < a(c) ? 1 : 0);
        }
        throw new ExprError(`unknown function ${t.v}() in "${src}"`);
      }
      if (t.v === 'true') return () => 1;
      if (t.v === 'false') return () => 0;
      const f = scope.name(t.v);
      if (!f) throw new ExprError(`unknown name "${t.v}" in "${src}"`);
      return f;
    }
    throw new ExprError(`unexpected "${t.v || 'end'}" in "${src}"`);
  }
  function bin(min: number): Fn<C> {
    let a = unary();
    for (;;) {
      const op = peek().v, pr = peek().t === 'op' ? PREC[op] : undefined;
      if (pr === undefined || pr < min) return a;
      take(); const l = a, r = bin(pr + 1);
      switch (op) {
        case '||': a = (c) => l(c) || r(c); break;
        case '&&': a = (c) => (l(c) ? r(c) : 0); break;
        case '==': a = (c) => (l(c) === r(c) ? 1 : 0); break;
        case '!=': a = (c) => (l(c) !== r(c) ? 1 : 0); break;
        case '<': a = (c) => (l(c) < r(c) ? 1 : 0); break;
        case '>': a = (c) => (l(c) > r(c) ? 1 : 0); break;
        case '<=': a = (c) => (l(c) <= r(c) ? 1 : 0); break;
        case '>=': a = (c) => (l(c) >= r(c) ? 1 : 0); break;
        case '+': a = (c) => l(c) + r(c); break;
        case '-': a = (c) => l(c) - r(c); break;
        case '*': a = (c) => l(c) * r(c); break;
        case '/': a = (c) => { const d = r(c); return d ? l(c) / d : 0; }; break;
        case '%': a = (c) => { const d = r(c); return d ? l(c) % d : 0; }; break;
      }
    }
  }
  function tern(): Fn<C> {
    const a = bin(1);
    if (peek().v !== '?') return a;
    take(); const x = tern(); want(':'); const y = tern();
    return (c) => (a(c) ? x(c) : y(c));
  }
  const f = tern();
  if (peek().t !== 'end') throw new ExprError(`unexpected "${peek().v}" in "${src}"`);
  return f;
}

export function commas(n: number): string {
  const s = String(Math.abs(Math.round(n))); let out = '';
  for (let i = 0; i < s.length; i++) { if (i && (s.length - i) % 3 === 0) out += ','; out += s[i]; }
  return (n < 0 ? '-' : '') + out;
}

/** "DEPTH {depth} M" → closure that fills in the numbers. */
export function compileText<C>(src: string, scope: Scope<C>): (c: C) => string {
  const parts = String(src).split(/\{([^}]*)\}/);
  const fns = parts.map((s, i) => (i % 2 ? compileExpr(s, scope) : null));
  return (c) => parts.map((s, i) => (fns[i] ? commas(fns[i]!(c)) : s)).join('');
}
