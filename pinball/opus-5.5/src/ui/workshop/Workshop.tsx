import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useApp, type Problem, type TableReport } from '../../app/store';
import type { TableDef } from '../../engine/types';
import { act, FitName, useKeydown, useUi } from '../bits';
import { fontOf, num } from '../theme';
import { Editor, type EditorHandle } from './Editor';
import { extractTable, format, get, locate, parse, partsOf, tidy, type PartRef, type Parsed } from './json';

const IDEAS = ['A haunted greenhouse where the plants eat the ball', 'Add a third flipper halfway up on the left', 'Make it meaner'];

// ---------------------------------------------------------------- the draft outlives the screen, and a reload
interface Draft { id: string; text: string; /** what the text was when loaded or last saved */ clean: string; /** the table in the store this grew from */ base: string; request: string }
const STORE = 'foundry.draft';
let draft: Draft | null = null;
try { draft = JSON.parse(localStorage.getItem(STORE) ?? 'null') as Draft | null; } catch { /* private window, or an old format */ }
if (draft && (typeof draft.text !== 'string' || typeof draft.clean !== 'string')) draft = null;
const keep = () => { try { localStorage.setItem(STORE, JSON.stringify(draft)); } catch { /* full or private */ } };
const asTable = (p: Parsed, text: string): TableDef | null => { if (!p.root || p.root.kind !== 'object') return null; try { return JSON.parse(text) as TableDef; } catch { return null; } };
const inStore = (id: string) => useApp.getState().tables.find((t) => t.id === id);
function loadDraft(t: TableDef): Draft { const text = format(t); return { id: t.id, text, clean: text, base: JSON.stringify(t), request: draft?.request ?? '' }; }

interface Listed extends Problem { at: { start: number; end: number } | null; line: number }

export function Workshop() {
  const currentId = useApp((s) => s.currentId), tables = useApp((s) => s.tables), localIds = useApp((s) => s.localIds);
  const shown = useUi((s) => s.draft);
  const editor = useRef<EditorHandle>(null), timer = useRef(0), panel = useRef<HTMLDivElement>(null), file = useRef<HTMLInputElement>(null);
  const [initial] = useState(() => {
    const t = inStore(currentId);
    if (t && (!draft || (draft.id !== t.id) || (draft.text === draft.clean && draft.base !== JSON.stringify(t)))) draft = loadDraft(t);
    return draft?.text ?? '';
  });
  const [state, setState] = useState<'live' | 'typing' | 'bad'>('live'), [problems, setProblems] = useState<Listed[]>([]), [parts, setParts] = useState<PartRef[]>([]), [lineCount, setLineCount] = useState(0);
  const [report, setReport] = useState<TableReport['sim'] | 'running' | null>(null), [note, setNote] = useState(''), [onDisk, setOnDisk] = useState<TableDef | null>(null), [dirty, setDirty] = useState(() => !!draft && draft.text !== draft.clean);
  const [dropping, setDropping] = useState(false);

  const say = (s: string) => setNote(s);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 4500); return () => clearTimeout(t); }, [note]);

  // ---- text -> machine
  const run = useCallback((): TableDef | null => {
    clearTimeout(timer.current);
    if (!draft) return null;
    const text = draft.text, parsed = parse(text), lineOf = (at: number) => { let n = 0; for (let i = text.indexOf('\n'); i >= 0 && i < at; i = text.indexOf('\n', i + 1)) n++; return n; };
    setLineCount(text.split('\n').length);
    keep();
    if (parsed.error) {
      const { at, message } = parsed.error;
      setProblems([{ level: 'error', where: '', message: text.trim() ? message : 'Nothing here yet. Paste a table, or open a file.', at: { start: at, end: at + 1 }, line: lineOf(at) }]);
      setState('bad');
      return null;
    }
    const table = asTable(parsed, text);
    setParts(partsOf(parsed.root));
    if (typeof table?.id === 'string' && table.id && table.id !== draft.id) { draft.id = table.id; const was = inStore(table.id); draft.base = was ? JSON.stringify(was) : ''; }
    const got = act().tryTable(text);
    setProblems(got.problems.map((p) => { const at = locate(text, parsed.root, p.where, p.message); return { ...p, at, line: at ? lineOf(at.start) : -1 }; }).sort((a, b) => +(a.level === 'warning') - +(b.level === 'warning')));
    setState(got.ok ? 'live' : 'bad');
    if (got.ok && table) useUi.setState({ draft: table });
    return got.ok ? table : null;
  }, []);
  useEffect(() => { run(); return () => { clearTimeout(timer.current); useUi.setState({ draft: null }); }; }, [run]);

  const changed = (text: string) => {
    if (!draft) draft = { id: currentId, text, clean: '', base: '', request: '' };
    if (text === draft.text) return;
    draft.text = text;
    setDirty(text !== draft.clean);
    setState('typing');
    setReport((r) => (r === 'running' ? r : null));
    clearTimeout(timer.current);
    timer.current = window.setTimeout(run, 400);
  };
  const load = (t: TableDef) => { draft = loadDraft(t); editor.current?.set(draft.text); setDirty(false); setReport(null); setOnDisk(null); run(); };

  // ---- machine -> text: another table was picked, or the file changed under us
  useEffect(() => {
    const t = inStore(currentId);
    if (!t) return;
    if (!draft || draft.id !== t.id) { load(t); return; }
    const sig = JSON.stringify(t);
    if (sig === draft.base) return;
    draft.base = sig;
    if (JSON.stringify(asTable(parse(draft.text), draft.text)) === sig) return; // that was us
    if (draft.text === draft.clean) { load(t); say('The file changed, so this is the new version.'); } else setOnDisk(t);
  }, [currentId, tables]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- getting JSON in
  const take = (text: string, from: string) => {
    const table = extractTable(text) ?? (text.trim().startsWith('{') ? tidy(text.trim()) : null);
    if (!table) { say(`There is no whole table in ${from}.`); return; }
    editor.current?.set(table, true);
    run();
    say(`Took the table from ${from}.`);
  };
  const open = (f?: File | null) => { if (f) f.text().then((t) => take(t, f.name), () => say(`Could not read ${f.name}.`)); };
  const pasteReply = async () => {
    try { take(await navigator.clipboard.readText(), 'the clipboard'); } catch { editor.current?.focus(); say('Press Ctrl+V to paste it here.'); }
  };
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const t = e.clipboardData?.getData('text/plain');
      if (t && extractTable(t)) { e.preventDefault(); take(t, 'the clipboard'); }
    };
    const over = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) { e.preventDefault(); setDropping(true); } };
    const leave = (e: DragEvent) => { if (!e.relatedTarget) setDropping(false); };
    const drop = (e: DragEvent) => { e.preventDefault(); setDropping(false); open(e.dataTransfer?.files[0]); };
    window.addEventListener('paste', paste); window.addEventListener('dragover', over); window.addEventListener('dragleave', leave); window.addEventListener('drop', drop);
    return () => { window.removeEventListener('paste', paste); window.removeEventListener('dragover', over); window.removeEventListener('dragleave', leave); window.removeEventListener('drop', drop); };
  }, []);

  // ---- getting JSON out
  const ok = state !== 'bad' && !problems.some((p) => p.level === 'error');
  const play = () => { if (run()) { act().blip('ok'); act().play(); } };
  const test = async () => {
    if (!run()) return;
    const text = draft!.text;
    setReport('running');
    try { const r = await act().testTable(text); setReport(r.sim ?? null); if (!r.sim) say('The test could not run.'); } catch { setReport(null); say('The test could not run.'); }
  };
  const save = () => {
    if (!run()) { say('Fix the errors first, then save.'); return; }
    const r = act().saveTable(draft!.text);
    if (!r.ok) { say(r.problems[0]?.message ?? 'It could not be saved.'); return; }
    draft!.clean = draft!.text;
    setDirty(false); keep(); act().blip('ok');
    say('Saved in this browser. Download it to keep the file.');
  };
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([draft!.text], { type: 'application/json' }));
    a.download = `${draft!.id || 'table'}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    say(`Put ${a.download} in the tables folder to make it part of the game.`);
  };
  const duplicate = () => {
    const text = draft!.text, { root } = parse(text), id = get(root, 'id'), name = get(root, 'name');
    if (!root || !id) { say('Fix the errors first, then duplicate.'); return; }
    const base = String(id.value).replace(/-\d+$/, ''), taken = new Set(tables.map((t) => t.id));
    let n = 2;
    while (taken.has(`${base}-${n}`)) n++;
    const edits = [{ node: id, to: `${base}-${n}` }, ...(name ? [{ node: name, to: `${String(name.value).replace(/ \d+$/, '')} ${n}` }] : [])].sort((a, b) => b.node.start - a.node.start);
    let out = text;
    for (const e of edits) out = out.slice(0, e.node.start) + JSON.stringify(e.to) + out.slice(e.node.end);
    editor.current?.set(out, true);
    run();
    say(`This is now a copy called ${edits.find((e) => e.node === name)?.to ?? `${base}-${n}`}. Save it to keep it.`);
  };

  const revert = () => {
    const t = draft && inStore(draft.id);
    if (!t) return;
    const next = loadDraft(t);
    editor.current?.set(next.text, true);
    draft = next;
    setDirty(false); setOnDisk(null); run();
    say('Back to the saved table. Ctrl+Z brings your changes back.');
  };

  const jump = (at: { start: number; end: number } | null) => { if (at) editor.current?.jump(at.start, at.end); };
  const jumpId = (id: string) => { const p = parts.find((x) => x.id === id); if (p) jump(p); };
  const marks = useMemo(() => { const m = new Map<number, 'error' | 'warning'>(); for (const p of problems) if (p.line >= 0 && m.get(p.line) !== 'error') m.set(p.line, p.level); return m; }, [problems]);

  useKeydown((e) => { if (e.key === 'Escape' && !useUi.getState().settings) { act().blip('back'); act().toMenu(); } });
  const title = shown ?? tables.find((t) => t.id === currentId);
  const errors = problems.filter((p) => p.level === 'error').length;

  return (
    <div
      ref={panel}
      // Typing must never reach the flippers. Esc still gets out, unless something in here used it.
      onKeyDown={(e) => {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); save(); }
        e.stopPropagation();
        if (e.key === 'Escape') { if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) e.target.blur(); else { act().blip('back'); act().toMenu(); } }
      }}
      onKeyUp={(e) => e.stopPropagation()}
      className="pointer-events-auto absolute inset-y-0 left-0 flex w-[41%] min-w-[30rem] animate-slip bench flex-col gap-3.5 py-6 pr-8 pl-7 short:gap-2.5 short:py-4 phone:w-full phone:min-w-0 phone:overflow-y-auto phone:p-3"
    >
      <header className="flex items-end justify-between gap-6">
        <div className="min-w-0 flex-1">{title && <FitName text={title.name ?? 'Untitled'} font={fontOf(title)} max={3.1} className="text-paper" />}</div>
        <div className="flex shrink-0 items-center gap-5 pb-1 text-[1.1rem] font-medium">
          <label className="relative text-paper/80 transition-colors hover:text-lit">
            <span className="underline underline-offset-4">Other tables</span>
            <select aria-label="Other tables" value={currentId} onChange={(e) => act().openWorkshop(e.target.value)} className="absolute inset-0 w-full opacity-0">
              {tables.map((t) => <option key={t.id} value={t.id} className="text-black">{t.name}</option>)}
            </select>
          </label>
          <button onClick={() => { act().blip('back'); act().toMenu(); }} className="bakelite caps h-9 px-4">Menu</button>
        </div>
      </header>

      <Request draftText={() => draft?.text ?? ''} problems={problems} onPaste={pasteReply} say={say} />

      {/* the listing */}
      <section className="card flex min-h-0 flex-1 flex-col overflow-hidden phone:min-h-[24rem] phone:shrink-0">
        <div className="stock flex items-center gap-4 border-b border-ink/40 px-3.5 py-1.5 text-[1.05rem] font-medium">
          <span className="truncate font-semibold">{draft?.id ?? 'table'}.json{dirty && <span className="font-medium text-ink/65"> (not saved)</span>}</span>
          <span className={`whitespace-nowrap ${state === 'bad' ? 'font-semibold text-accent-ink' : 'text-ink/65'}`} role="status">
            {state === 'typing' ? 'Reading' : state === 'bad' ? `${errors || 1} ${errors > 1 ? 'problems' : 'problem'}` : 'On the machine now'}
          </span>
          <span className="flex-1" />
          <span className="whitespace-nowrap text-ink/65 tabular-nums phone:hidden">{lineCount} {lineCount === 1 ? 'line' : 'lines'}</span>
          <button onClick={() => editor.current?.find()} className="underline underline-offset-4 transition-colors hover:text-accent-ink">Find</button>
        </div>
        <Parts parts={parts} onJump={jump} />
        <div className="relative flex min-h-0 flex-1">
          <Editor ref={editor} initial={initial} onChange={changed} onPasteTable={() => { run(); say('Took the table out of what you pasted.'); }} marks={marks} />
          {note && <p role="status" key={note} className="pointer-events-none absolute right-4 bottom-4 max-w-[85%] animate-rise rounded-sm bg-ink px-4 py-2 text-[1.15rem] leading-snug font-medium text-paper shadow-[0_0.5rem_1.2rem_#0008]">{note}</p>}
        </div>
        {onDisk && (
          <Strip>
            <span className="flex-1">The file changed while you were editing.</span>
            <button className="font-semibold underline underline-offset-4 hover:text-lit" onClick={() => load(onDisk)}>Use the file</button>
            <button className="font-semibold underline underline-offset-4 hover:text-lit" onClick={() => setOnDisk(null)}>Keep mine</button>
          </Strip>
        )}
        {problems.length > 0 && (
          <ul className="stock scroll-paper max-h-[8.6rem] shrink-0 overflow-y-auto border-t-[0.13rem] border-ink py-1 text-[1.1rem] leading-snug font-medium">
            {problems.map((p, i) => (
              <li key={i}>
                <button disabled={!p.at} onClick={() => jump(p.at)} className="flex w-full gap-3 px-3.5 py-0.5 text-left transition-colors enabled:hover:bg-ink/10">
                  <span className={`w-[4.4rem] shrink-0 font-semibold ${p.level === 'error' ? 'text-accent-ink' : 'text-ink/65'}`}>{p.line >= 0 ? `Line ${p.line + 1}` : p.level === 'error' ? 'Error' : 'Note'}</span>
                  <span className="select-text">{p.where && <span className="text-ink/65">{p.where}: </span>}{p.message}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {report && <Report sim={report} onId={jumpId} onClose={() => setReport(null)} />}
      </section>

      <footer className="flex flex-col gap-3 short:gap-2.5">
        <div className="grid grid-cols-[1.25fr_1fr_0.8fr] gap-3">
          <button className="enamel h-14 text-[1.7rem] leading-none font-bold tracking-[0.06em] short:h-12" disabled={!ok} onClick={play}>PLAY IT</button>
          <button className="bakelite caps text-[1.15rem]" disabled={!ok || report === 'running'} onClick={test}>{report === 'running' ? 'Playing 20 games' : 'Test 20 games'}</button>
          <button className="bakelite caps text-[1.15rem]" disabled={!ok} onClick={save}>Save</button>
        </div>
        <div className="flex h-6 items-center gap-5 text-[1.1rem] font-medium whitespace-nowrap text-paper/80">
          <TextButton onClick={download}>Download .json</TextButton>
          <TextButton onClick={() => file.current?.click()}>Open .json</TextButton>
          <TextButton onClick={duplicate}>Duplicate as new</TextButton>
          {dirty && draft && inStore(draft.id) && <TextButton onClick={revert}>Undo all</TextButton>}
          <span className="flex-1" />
          {localIds.includes(currentId) && <Remove key={currentId} onRemove={() => { const id = currentId; draft = null; act().deleteLocal(id); say('Removed from this browser.'); }} />}
          <input ref={file} type="file" accept=".json,application/json,text/plain" hidden onChange={(e) => { open(e.target.files?.[0]); e.target.value = ''; }} />
        </div>
      </footer>

      {dropping && (
        <div className="pointer-events-none absolute inset-3 grid animate-appear place-items-center rounded-sm border-[0.2rem] border-dashed border-lit bg-night/85">
          <p className="text-[2rem] font-semibold">Drop the table here</p>
        </div>
      )}
    </div>
  );
}

const TextButton = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => <button onClick={onClick} className="underline decoration-paper/35 underline-offset-4 transition-colors hover:text-lit hover:decoration-lit">{children}</button>;
const Strip = ({ children }: { children: ReactNode }) => <div className="flex shrink-0 items-baseline gap-5 bg-ink px-3.5 py-2 text-[1.1rem] font-medium text-paper">{children}</div>;

function Remove({ onRemove }: { onRemove: () => void }) {
  const [sure, setSure] = useState(false);
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 3000); return () => clearTimeout(t); }, [sure]);
  return <button onClick={() => (sure ? onRemove() : setSure(true))} className={`underline underline-offset-4 transition-colors ${sure ? 'text-lit' : 'decoration-paper/35 hover:text-lit'}`}>{sure ? 'Really delete it?' : 'Delete'}</button>;
}

// ---------------------------------------------------------------- asking
async function copy(text: string) {
  try { await navigator.clipboard.writeText(text); return true; } catch {
    const t = document.createElement('textarea'), back = document.activeElement as HTMLElement | null;
    t.value = text;
    t.style.cssText = 'position:fixed;left:-999px;top:0';
    document.body.append(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* no luck */ }
    t.remove();
    back?.focus({ preventScroll: true });
    return ok;
  }
}

function Request({ draftText, problems, onPaste, say }: { draftText: () => string; problems: Problem[]; onPaste: () => void; say: (s: string) => void }) {
  const [text, setText] = useState(draft?.request ?? ''), [fresh, setFresh] = useState(false), [copied, setCopied] = useState(false);
  const box = useRef<HTMLTextAreaElement>(null), wrong = problems.filter((p) => p.level === 'error');
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 6000); return () => clearTimeout(t); }, [copied]);
  const write = (s: string) => { setText(s); if (draft) { draft.request = s; keep(); } };
  const send = async (request: string, json?: string) => {
    act().blip('ok');
    if (await copy(act().promptFor(request, json))) setCopied(true); else say('The browser would not copy it. Try again with the page in focus.');
  };
  return (
    <section className="stock card shrink-0 px-5 pt-4 pb-4 short:px-4 short:pt-3 short:pb-3">
      <div className="flex items-baseline justify-between gap-4 phone:flex-col phone:gap-2">
        <label htmlFor="ask" className="text-[1.45rem] leading-none font-semibold whitespace-nowrap short:text-[1.35rem] phone:whitespace-normal">Describe a table, or a change to this one</label>
        <div role="radiogroup" aria-label="What to make" className="flex shrink-0 gap-4 text-[1.1rem] font-medium">
          {([[false, 'This table'], [true, 'New table']] as const).map(([v, label]) => (
            <button key={label} role="radio" aria-checked={fresh === v} onClick={() => setFresh(v)} className="group flex items-center gap-1.5 transition-colors hover:text-accent-ink">
              <span className="grid size-[1.05rem] place-items-center border-[0.1rem] border-current">{fresh === v && <svg viewBox="0 0 12 12" className="size-[0.95rem]"><path d="M1.5 1.5l9 9M10.5 1.5l-9 9" stroke="var(--accent-ink)" strokeWidth="2.6" /></svg>}</span>{label}
            </button>
          ))}
        </div>
      </div>
      <textarea
        id="ask" ref={box} rows={2} value={text} onChange={(e) => write(e.target.value)} spellCheck
        onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && text.trim()) { e.preventDefault(); void send(text.trim(), fresh ? undefined : draftText()); } }}
        className="scroll-paper mt-1.5 block w-full resize-none bg-transparent text-[1.3rem] leading-[2rem] font-medium text-ink select-text caret-accent-ink"
        style={{ backgroundImage: 'linear-gradient(transparent calc(2rem - 1px), color-mix(in oklab, var(--ink) 45%, transparent) 0)', backgroundSize: '100% 2rem', backgroundAttachment: 'local' }}
      />
      <div className="scroll-none mt-2 flex gap-1.5 overflow-x-auto py-px text-[1.02rem] whitespace-nowrap max-2xl:mask-r-from-92% phone:flex-wrap phone:mask-none leading-tight font-medium">
        {IDEAS.map((s, i) => <button key={s} onClick={() => { write(s); setFresh(i === 0); box.current?.focus(); }} className="print shrink-0 px-2 py-1 text-left">{s}</button>)}
      </div>
      <div className="mt-3 flex items-stretch gap-3 short:mt-2.5 phone:flex-wrap">
        <button disabled={!text.trim()} onClick={() => send(text.trim(), fresh ? undefined : draftText())} className={`caps h-11 px-5 text-[1.15rem] whitespace-nowrap ${copied ? 'print' : 'print-solid'}`}>{copied ? 'Copied' : 'Copy prompt for Claude'}</button>
        <button onClick={onPaste} className={`caps h-11 px-5 text-[1.15rem] whitespace-nowrap ${copied ? 'print-solid' : 'print'}`}>Paste the reply</button>
        {wrong.length > 0 && (
          <button onClick={() => send(`This table has problems. Fix them and change nothing else.\n${wrong.map((p) => `- ${p.where ? p.where + ': ' : ''}${p.message}`).join('\n')}`, draftText())}
            className="ml-auto text-[1.1rem] leading-tight font-semibold text-accent-ink underline underline-offset-4 hover:text-ink">Copy a prompt that fixes the {wrong.length > 1 ? 'problems' : 'problem'}</button>
        )}
      </div>
      <p className="mt-2.5 text-[1.08rem] leading-snug font-medium text-pretty text-ink/75 short:mt-2">
        Copy the prompt, give it to Claude, paste what comes back. Or open this folder in Claude Code and just ask: it edits <span className="font-semibold">tables/*.json</span> and the game reloads.
      </p>
    </section>
  );
}

// ---------------------------------------------------------------- parts and test results
function Parts({ parts, onJump }: { parts: PartRef[]; onJump: (p: PartRef) => void }) {
  const [at, setAt] = useState<{ type: string; i: number } | null>(null);
  const types = useMemo(() => { const m = new Map<string, PartRef[]>(); for (const p of parts) m.set(p.type, [...(m.get(p.type) ?? []), p]); return [...m].sort((a, b) => b[1].length - a[1].length); }, [parts]);
  if (!types.length) return null;
  return (
    <div className="stock scroll-none flex shrink-0 gap-1.5 overflow-x-auto border-b border-ink/40 px-3.5 py-1.5" role="group" aria-label="Parts">
      {types.map(([type, list]) => {
        const here = at?.type === type ? at.i : -1;
        return (
          <button key={type} title={`Show the next ${type}`} onClick={() => { const i = (here + 1) % list.length; setAt({ type, i }); onJump(list[i]); }} aria-pressed={here >= 0}
            className="print flex shrink-0 items-baseline gap-1.5 px-2 py-0.5 text-[1.02rem] leading-tight font-medium">
            {type}<span className="font-bold tabular-nums">{here >= 0 ? `${here + 1}/${list.length}` : list.length}</span>
          </button>
        );
      })}
    </div>
  );
}

function Report({ sim, onId, onClose }: { sim: NonNullable<TableReport['sim']> | 'running'; onId: (id: string) => void; onClose: () => void }) {
  if (sim === 'running') return <Strip><span className="lamp animate-lamp self-center" />The machine is playing 20 games against itself.</Strip>;
  const { games, medianScore, medianBallSeconds: secs, escaped, stuck, neverHit } = sim;
  const verdict = escaped ? 'Balls get out. Look for a gap in the outer walls.' : stuck ? 'Balls get stuck. Look for a pocket with no way down.' : secs < 12 ? 'It works, but a ball does not last long.' : secs > 90 ? 'It works, but a ball lasts very long.' : 'It plays well.';
  const cells: [string, string, boolean][] = [['Median score', num(medianScore), false], ['Time per ball', `${Math.round(secs)} s`, false], ['Balls escaped', String(escaped), escaped > 0], ['Balls stuck', String(stuck), stuck > 0]];
  return (
    <div className="stock shrink-0 animate-appear border-t-[0.13rem] border-ink px-3.5 pt-2 pb-2.5">
      <div className="flex items-baseline justify-between text-[1.15rem] font-semibold"><span>{games} games. {verdict}</span><button onClick={onClose} className="text-[1.05rem] font-medium underline underline-offset-4 hover:text-accent-ink">Close</button></div>
      <dl className="mt-1.5 grid grid-cols-4 border-y border-ink/50">
        {cells.map(([k, v, bad]) => (
          <div key={k} className="flex flex-col-reverse border-l border-ink/50 py-1.5 pl-3 first:border-0 first:pl-0"><dt className="text-[1rem] leading-none font-medium text-ink/75">{k}</dt><dd className={`text-[1.6rem] leading-none font-bold tabular-nums ${bad ? 'text-accent-ink' : ''}`}>{v}</dd></div>
        ))}
      </dl>
      {neverHit.length > 0 ? (
        <p className="mt-1.5 max-h-12 overflow-hidden text-[1.08rem] leading-snug font-medium">Never hit: {neverHit.slice(0, 14).map((id, i) => <span key={id}>{i > 0 && ', '}<button onClick={() => onId(id)} className="font-semibold underline decoration-ink/40 underline-offset-[0.2em] hover:text-accent-ink">{id}</button></span>)}{neverHit.length > 14 && ` and ${neverHit.length - 14} more`}</p>
      ) : <p className="mt-1.5 text-[1.08rem] font-medium">Every part got hit at least once.</p>}
    </div>
  );
}
