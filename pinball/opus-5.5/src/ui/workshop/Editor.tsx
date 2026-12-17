import { memo, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react';
import { flushSync } from 'react-dom';
import { extractTable } from './json';

export interface EditorHandle {
  /** Replace everything. `undoable` for things the person did, so Ctrl+Z brings the old text back. */
  set(text: string, undoable?: boolean): void;
  jump(start: number, end?: number): void;
  find(): void;
  focus(): void;
}
interface Props {
  ref: Ref<EditorHandle>;
  initial: string;
  onChange: (text: string) => void;
  /** Called instead of onChange's caller guessing: a whole table was pasted */
  onPasteTable: () => void;
  /** 0-based line numbers with something wrong */
  marks: Map<number, 'error' | 'warning'>;
}

interface Snap { text: string; a: number; b: number }

const OVERSCAN = 24, PAD = 8;

/** A textarea you can see through, with the visible lines drawn underneath it. Only those are in the DOM, so length costs nothing. */
export function Editor({ ref, initial, onChange, onPasteTable, marks }: Props) {
  const ta = useRef<HTMLTextAreaElement>(null), paper = useRef<HTMLDivElement>(null), gutter = useRef<HTMLDivElement>(null), findBox = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(initial), [first, setFirst] = useState(0), [rows, setRows] = useState(60), [caretLine, setCaretLine] = useState(0);
  const [flash, setFlash] = useState<{ from: number; to: number; n: number } | null>(null);
  const [query, setQuery] = useState<string | null>(null), [hit, setHit] = useState(0);
  const [type, setType] = useState({ size: 13, line: 20 });
  const lines = useMemo(() => text.split('\n'), [text]);
  const starts = useMemo(() => { const s = [0]; for (let i = 0; i < lines.length; i++) s.push(s[i] + lines[i].length + 1); return s; }, [lines]);
  const lineAt = useCallback((at: number) => { let a = 0, b = starts.length - 2; while (a < b) { const m = (a + b + 1) >> 1; if (starts[m] <= at) a = m; else b = m - 1; } return a; }, [starts]);

  // ---- keep the drawing under the textarea
  const sync = () => {
    const el = ta.current!, top = Math.max(0, Math.floor((el.scrollTop - PAD) / type.line) - OVERSCAN);
    paper.current!.style.transform = `translate(${-el.scrollLeft}px, ${-el.scrollTop}px)`;
    gutter.current!.style.transform = `translateY(${-el.scrollTop}px)`;
    // redraw in steps, not for every pixel
    setFirst((f) => (Math.abs(f - top) >= OVERSCAN / 2 || top === 0 ? top : f));
  };
  useLayoutEffect(() => {
    const el = ta.current!;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), size = Math.max(12, Math.round(rem * 0.81)), line = Math.round(size * 1.55);
      setType((t) => (t.size === size ? t : { size, line }));
      setRows(Math.ceil(el.clientHeight / line) + OVERSCAN * 2);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useLayoutEffect(sync, [type, text]);
  // Our own undo history: the browser's only survives edits made through execCommand, which takes half a minute on a 2000-line paste
  const history = useRef({ past: [] as Snap[], future: [] as Snap[], now: { text: initial, a: 0, b: 0 } as Snap, at: 0 });
  const changed = (joined = false) => {
    const el = ta.current!, v = el.value, h = history.current, t = performance.now();
    if (v === h.now.text) return;
    if (!joined || t - h.at > 700) { h.past.push(h.now); if (h.past.length > 200) h.past.shift(); }
    h.at = joined ? t : 0;
    h.future = [];
    h.now = { text: v, a: el.selectionStart, b: el.selectionEnd };
    setText(v); onChange(v);
  };
  const travel = (from: Snap[], to: Snap[]) => {
    const s = from.pop(), h = history.current, el = ta.current!;
    if (!s) return;
    to.push({ ...h.now, a: el.selectionStart, b: el.selectionEnd });
    h.now = s; h.at = 0;
    el.value = s.text;
    setText(s.text); onChange(s.text);
    const line = s.text.slice(0, s.a).split('\n').length - 1, y = PAD + line * type.line;
    el.setSelectionRange(s.a, s.b);
    if (y < el.scrollTop || y > el.scrollTop + el.clientHeight - type.line * 2) el.scrollTop = Math.max(0, y - el.clientHeight / 2);
  };
  const undo = () => travel(history.current.past, history.current.future), redo = () => travel(history.current.future, history.current.past);
  useEffect(() => {
    // the browser's own undo, from the menu or a shake
    const el = ta.current!, on = (e: InputEvent) => { if (e.inputType === 'historyUndo') { e.preventDefault(); undo(); } else if (e.inputType === 'historyRedo') { e.preventDefault(); redo(); } };
    el.addEventListener('beforeinput', on);
    return () => el.removeEventListener('beforeinput', on);
  });
  const caret = () => { const el = ta.current; if (el) setCaretLine(lineAt(el.selectionDirection === 'backward' ? el.selectionStart : el.selectionEnd)); };
  useEffect(() => {
    const on = () => { if (document.activeElement === ta.current) caret(); };
    document.addEventListener('selectionchange', on);
    return () => document.removeEventListener('selectionchange', on);
  }, [lineAt]);

  const insert = (s: string) => {
    const el = ta.current!, before = el.scrollLeft;
    el.setRangeText(s, el.selectionStart, el.selectionEnd, 'end');
    if (s.startsWith('\n')) el.scrollLeft = 0; else el.scrollLeft = before;
    const line = el.value.slice(0, el.selectionEnd).split('\n').length, y = PAD + line * type.line;
    if (y > el.scrollTop + el.clientHeight - type.line) el.scrollTop = y - el.clientHeight + type.line * 2;
    changed();
  };

  const reveal = (start: number, end: number, focus: boolean) => {
    const el = ta.current!, a = lineAt(start), b = lineAt(Math.max(start, end - 1));
    if (focus) el.focus({ preventScroll: true });
    el.setSelectionRange(start, focus ? start : end);
    const tall = (b - a + 1) * type.line, room = el.clientHeight;
    el.scrollTop = Math.max(0, PAD + a * type.line - (tall < room * 0.7 ? (room - tall) / 2 : type.line * 2));
    const col = (start - starts[a]) * type.size * 0.602;
    el.scrollLeft = col > el.clientWidth * 0.9 ? col - el.clientWidth * 0.7 : 0;
    setCaretLine(a);
    sync();
    return { from: a, to: b };
  };

  useImperativeHandle(ref, () => ({
    set(next, undoable) {
      const el = ta.current!;
      el.value = next;
      el.setSelectionRange(0, 0);
      el.scrollTop = el.scrollLeft = 0;
      setCaretLine(0);
      changed();
      if (!undoable) history.current = { past: [], future: [], now: { text: next, a: 0, b: 0 }, at: 0 };
      sync();
    },
    jump(start, end = start + 1) { const r = reveal(start, end, true); setFlash((f) => ({ ...r, n: (f?.n ?? 0) + 1 })); },
    find: openFind,
    focus() { ta.current?.focus(); },
  }));

  // ---- find
  const hits = useMemo(() => {
    const out: number[] = [];
    if (!query) return out;
    const hay = text.toLowerCase(), q = query.toLowerCase();
    for (let at = hay.indexOf(q); at >= 0 && out.length < 5000; at = hay.indexOf(q, at + q.length)) out.push(at);
    return out;
  }, [query, text]);
  function openFind() {
    const el = ta.current!, sel = el.value.slice(el.selectionStart, el.selectionEnd);
    flushSync(() => setQuery((q) => (sel && !sel.includes('\n') && sel.length < 60 ? sel : q ?? '')));
    findBox.current?.select();
  }
  const goHit = (i: number) => { if (!hits.length) return; const n = (i + hits.length) % hits.length; setHit(n); reveal(hits[n], hits[n] + query!.length, false); };
  useEffect(() => {
    if (!query || !hits.length) return;
    const from = ta.current!.selectionStart, n = hits.findIndex((h) => h >= from);
    goHit(n < 0 ? 0 : n);
  }, [query]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- keys
  const onKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    const el = e.currentTarget, { selectionStart: a, selectionEnd: b, value: v } = el;
    const z = (e.ctrlKey || e.metaKey) && !e.altKey ? e.key.toLowerCase() : '';
    if (z === 'z' || z === 'y') { e.preventDefault(); if (z === 'y' || e.shiftKey) redo(); else undo(); } else if (e.key === 'Tab') {
      e.preventDefault();
      const from = v.lastIndexOf('\n', a - 1) + 1;
      if (a === b && !e.shiftKey) return insert('  ');
      const to = b > a && v[b - 1] === '\n' ? b - 1 : b, end = v.indexOf('\n', to) < 0 ? v.length : v.indexOf('\n', to), block = v.slice(from, end);
      const next = e.shiftKey ? block.replace(/^ {1,2}|^\t/gm, '') : block.replace(/^(?=.)/gm, '  ');
      if (next === block) return;
      el.setSelectionRange(from, end);
      insert(next);
      if (a === b) { const c = Math.max(from, a - (block.length - next.length)); el.setSelectionRange(c, c); } else el.setSelectionRange(from, from + next.length);
    } else if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
      const before = v.slice(v.lastIndexOf('\n', a - 1) + 1, a), pad = /^[ \t]*/.exec(before)![0], opens = /[[{]\s*$/.test(before), closes = /^\s*[\]}]/.test(v.slice(b));
      e.preventDefault();
      insert('\n' + pad + (opens ? '  ' : '') + (opens && closes ? '\n' + pad : ''));
      if (opens && closes) { const c = a + 1 + pad.length + 2; el.setSelectionRange(c, c); }
    } else if (e.key === 'Escape') {
      // the second Esc leaves the editor (and then Tab moves on as usual)
      e.stopPropagation();
      if (query !== null) setQuery(null); else el.blur();
    }
  };

  const last = Math.min(lines.length, first + rows);
  const numbers = useMemo(() => Array.from({ length: Math.max(0, last - first) }, (_, i) => {
    const n = first + i, mark = marks.get(n);
    return <div key={n} className={`absolute inset-x-0 pr-2.5 ${mark === 'error' ? 'bg-accent-ink font-bold text-paper' : mark ? 'bg-lit font-bold text-ink' : n === caretLine ? 'text-ink' : ''}`} style={{ top: PAD + n * type.line }}>{n + 1}</div>;
  }), [first, last, marks, caretLine, type]);
  const visible = lines.slice(first, last), now = hits[hit];
  const longest = useMemo(() => lines.reduce((m, l) => Math.max(m, l.length), 0), [lines]);
  const font = { fontSize: type.size, lineHeight: `${type.line}px` };
  const digits = Math.max(3, String(lines.length).length);

  return (
    <div className="listing relative flex min-h-0 flex-1 overflow-hidden font-mono" onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') { e.preventDefault(); openFind(); } }}>
      <div className="relative shrink-0 overflow-hidden border-r border-ink/25 bg-[#e9dcb9] text-right text-ink/55 select-none" style={{ ...font, width: `calc(${digits}ch + 1.6rem)` }} aria-hidden>
        <div ref={gutter} className="absolute inset-x-0 top-0">
          {numbers}
        </div>
      </div>
      <div className="relative min-w-0 flex-1 overflow-hidden">
        <div ref={paper} className="pointer-events-none absolute top-0 left-0 whitespace-pre" style={{ ...font, height: PAD * 2 + lines.length * type.line, width: `max(100%, calc(${longest}ch + 2rem))` }} aria-hidden>
          {flash && <div key={flash.n} className="absolute inset-x-0 animate-[appear_900ms_ease-in_reverse_both] bg-lit/60" style={{ top: PAD + flash.from * type.line, height: (flash.to - flash.from + 1) * type.line }} />}
          {visible.map((l, i) => {
            const n = first + i;
            return <Line key={n} text={l} top={PAD + n * type.line} band={n % 4 < 2} caret={n === caretLine} bad={marks.get(n) === 'error'}
              query={query && l.toLowerCase().includes(query.toLowerCase()) ? query : ''} now={now !== undefined && now >= starts[n] && now < starts[n + 1] ? now - starts[n] : -1} />;
          })}
        </div>
        <textarea
          ref={ta} defaultValue={initial} wrap="off" spellCheck={false} autoCapitalize="off" autoCorrect="off" autoComplete="off" aria-label="Table JSON"
          onInput={(e) => changed((e.nativeEvent as InputEvent).inputType === 'insertText' || (e.nativeEvent as InputEvent).inputType === 'deleteContentBackward')} onScroll={sync} onKeyDown={onKey}
          onPaste={(e) => {
            const table = extractTable(e.clipboardData.getData('text/plain'));
            if (!table) return;
            e.preventDefault();
            e.stopPropagation();
            const el = e.currentTarget;
            el.value = table; el.setSelectionRange(0, 0); el.scrollTop = el.scrollLeft = 0;
            changed(); sync();
            onPasteTable();
          }}
          className="scroll-paper absolute inset-0 size-full resize-none overflow-auto border-0 bg-transparent pl-3 whitespace-pre text-transparent caret-ink"
          style={{ ...font, paddingTop: PAD, paddingBottom: PAD }}
        />
        {query !== null && (
          <div className="stock absolute top-2 right-4 flex animate-appear items-center gap-1 rounded-sm px-2 py-1.5 font-sans text-[1.05rem] font-medium shadow-[0_0_0_1px_var(--ink),0_0.5rem_1rem_#0006]">
            <input ref={findBox} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find" aria-label="Find in the JSON"
              onKeyDown={(e) => {
                if (e.key === 'Enter') { e.preventDefault(); goHit(hit + (e.shiftKey ? -1 : 1)); }
                if (e.key === 'Escape') { e.stopPropagation(); setQuery(null); ta.current!.focus({ preventScroll: true }); }
              }}
              className="w-40 border-b border-ink/50 bg-transparent px-1 text-ink select-text placeholder:text-ink/45 focus:border-ink focus-visible:outline-none" />
            <span className="w-16 text-right tabular-nums text-ink/70">{query ? (hits.length ? `${Math.min(hit, hits.length - 1) + 1} of ${hits.length}` : 'none') : ''}</span>
            <button aria-label="Previous" onClick={() => goHit(hit - 1)} className="px-1.5 hover:text-accent-ink"><Tri /></button>
            <button aria-label="Next" onClick={() => goHit(hit + 1)} className="px-1.5 hover:text-accent-ink"><Tri down /></button>
            <button onClick={() => setQuery(null)} className="px-1 font-semibold hover:text-accent-ink">Close</button>
          </div>
        )}
      </div>
    </div>
  );
}
const Tri = ({ down }: { down?: boolean }) => <svg viewBox="0 0 20 12" className={`w-3 ${down ? 'rotate-180' : ''}`}><path d="M10 0 20 12H0z" fill="currentColor" /></svg>;

const TOKEN = /("(?:[^"\\]|\\.)*"?)(\s*:)?|(-?\d[\d.eE+-]*)|(\btrue\b|\bfalse\b|\bnull\b)|([{}[\],:]+)/g;
const Line = memo(function Line({ text, top, band, caret, bad, query, now }: { text: string; top: number; band: boolean; caret: boolean; bad: boolean; query: string; now: number }) {
  const out: ReactNode[] = [];
  let at = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > at) out.push(text.slice(at, m.index));
    at = m.index + m[0].length;
    const hex = !m[2] && m[1] && /^"(#[0-9a-f]{6}|#[0-9a-f]{3})"$/i.exec(m[1]);
    if (m[1]) {
      // colours get a stripe of themselves underneath
      out.push(<span key={m.index} className={m[2] ? 'tk-key' : 'tk-str'} style={hex ? { boxShadow: `inset 0 -0.22em ${hex[1]}` } : undefined}>{m[1]}</span>);
      if (m[2]) out.push(<span key={m.index + 'c'} className="tk-p">{m[2]}</span>);
    } else out.push(<span key={m.index} className={m[3] ? 'tk-num' : m[4] ? 'tk-lit' : 'tk-p'}>{m[0]}</span>);
  }
  if (at < text.length) out.push(text.slice(at));
  const marks: ReactNode[] = [];
  if (query) {
    const hay = text.toLowerCase(), q = query.toLowerCase();
    let p = 0;
    for (let i = hay.indexOf(q); i >= 0; i = hay.indexOf(q, i + q.length)) { marks.push(text.slice(p, i), <mark key={i} className={i === now ? 'now' : ''}>{text.slice(i, i + q.length)}</mark>); p = i + q.length; }
    marks.push(text.slice(p));
  }
  return (
    <div className={`absolute inset-x-0 pl-3 ${bad ? 'bg-accent-ink/15' : band ? 'bg-second-ink/7' : ''} ${caret ? 'in-focus-within:bg-lit/30' : ''}`} style={{ top }}>
      {text ? out : ' '}
      {query && <span className="absolute inset-y-0 left-3 text-transparent">{marks}</span>}
    </div>
  );
});
