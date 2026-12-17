import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { Engine } from '../app/engine';
import { compileLayout } from '../sim/layout';
import { Program } from '../sim/game';
import { flapGame } from '../sim/headless';
import { planSvg } from '../sim/plan';
import { validateTable } from '../sim/validate';
import type { TableSpec } from '../sim/spec';

type Tab = 'ask' | 'json' | 'plan';

export function Workshop({ engine }: { engine: Engine }) {
  const s = useSyncExternalStore(engine.subscribe, engine.getSnap), spec = s.tables[s.focus]?.spec;
  const [tab, setTab] = useState<Tab>('ask'), [text, setText] = useState(''), [theme, setTheme] = useState(''), [copied, setCopied] = useState(false), [report, setReport] = useState(''), [busy, setBusy] = useState(false);
  const file = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (spec) { setText(pretty(spec)); setReport(''); } }, [spec]);
  const parsed = useMemo(() => {
    let t: TableSpec; try { t = JSON.parse(text); } catch (e) { return { t: null, P: null, problems: [String((e as Error).message)] }; }
    const problems = validateTable(t); try { const P = new Program(compileLayout(t)); return { t, P, problems: [...problems, ...P.errors, ...P.L.warnings.map((w) => 'Note: ' + w)] }; } catch (e) { return { t, P: null, problems: problems.length ? problems : [String((e as Error).message)] }; }
  }, [text]);
  const svg = useMemo(() => (tab === 'plan' && parsed.P ? planSvg(parsed.P.L) : ''), [tab, parsed]);
  if (!spec) return null;
  const changed = parsed.t && JSON.stringify(parsed.t) !== JSON.stringify(spec), bad = !parsed.P || parsed.problems.some((p) => !p.startsWith('Note'));
  const save = async (t: TableSpec) => { const r = await fetch(`/tables/${t.id}.json`, { method: 'PUT', body: JSON.stringify(t) }); const j = await r.json().catch(() => ({})); if (!r.ok) engine.toast(j.error ?? 'Could not save', true); else setReport('Saved to tables/' + t.id + '.json'); };
  const copyAs = () => { const t = structuredClone(spec); let n = 2; while (s.tables.some((q) => q.spec.id === `${spec.id}-${n}`)) n++; t.id = `${spec.id}-${n}`; t.name = `${spec.name} ${n}`; void save(t); };
  const test = async () => { if (!parsed.P) return; setBusy(true); const N = 20; let secs = 0, esc = 0, stuck = 0, drained = 0; const sc: number[] = []; for (let i = 1; i <= N; i++) { const g = flapGame(parsed.P, i, 3, 900); secs += g.seconds; esc += g.world.escaped; stuck += g.world.rescues; drained += g.drained; sc.push(g.score); setReport(`Playing game ${i} of ${N}…`); await new Promise((r) => setTimeout(r)); } sc.sort((a, b) => a - b); setReport(`${N} games with flapping flippers: ${(secs / Math.max(1, drained)).toFixed(0)} s per ball, median score ${sc[N >> 1].toLocaleString('en')}, ${esc} escaped, ${stuck} stuck.`); setBusy(false); };
  const cmd = `claude "Make me a pinball table about ${theme.trim().replace(/["\\$`]/g, '') || 'a haunted lighthouse'}"`;
  const b = 'cursor-pointer rounded-md px-4 py-2 text-lg font-semibold disabled:cursor-default disabled:opacity-40';
  return (
    <aside className="rise absolute bottom-0 right-0 top-0 flex w-full max-w-[38rem] flex-col bg-ink/95 ring-1 ring-paper/15 select-text" aria-label="Make a table">
      <header className="flex items-center gap-1 px-6 pt-5">
        {([['ask', 'Ask Claude'], ['json', spec.name + ' as JSON'], ['plan', 'Blueprint']] as const).map(([k, l]) => <button key={k} onClick={() => setTab(k)} className={`cursor-pointer border-b-2 px-3 py-2 text-lg font-semibold ${tab === k ? 'border-[var(--a)] text-[var(--a)]' : 'border-transparent text-paper/65 hover:text-paper'}`}>{l}</button>)}
        <button aria-label="Close" onClick={() => engine.set({ workshop: false })} className="ml-auto cursor-pointer px-3 py-1 text-4xl leading-none text-paper/70 hover:text-paper">×</button>
      </header>
      {tab === 'ask' && <div className="flex-1 overflow-y-auto px-6 py-6 text-xl leading-snug">
        <label htmlFor="theme" className="text-3xl font-semibold">Make me a pinball table about…</label>
        <input id="theme" autoFocus value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="a haunted lighthouse" className="mt-4 w-full rounded-md bg-black/60 px-4 py-3 text-2xl ring-1 ring-paper/25 placeholder:text-paper/35" />
        <p className="mt-7 text-paper/80">Run this in the project folder:</p>
        <div className="mt-2 flex items-start gap-3 rounded-md bg-black/60 p-4 ring-1 ring-paper/15"><code className="flex-1 break-words font-code text-[15px] leading-relaxed text-[var(--a)]">{cmd}</code><button className={`${b} bg-[var(--a)] text-ink`} onClick={() => { void navigator.clipboard?.writeText(cmd).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }); }}>{copied ? 'Copied' : 'Copy'}</button></div>
        <p className="mt-7 text-paper/80">The folder teaches Claude how to lay out shots, write rules, draw the art, and test the table with hundreds of simulated balls. Leave this page open. The new machine rolls into the arcade when the file is saved, and every later edit shows up the same way.</p>
        <p className="mt-4 text-paper/80">It works for changes too: “add a third flipper to {spec.name}”, “make the outlanes meaner”, “the bumpers should sing”.</p>
        <button className={`${b} mt-7 ring-1 ring-paper/30 hover:bg-white/10`} onClick={copyAs}>Copy {spec.name} and start from that</button>
      </div>}
      {tab === 'json' && <>
        <textarea ref={file} aria-label="Table JSON" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} className="m-6 mb-3 flex-1 resize-none whitespace-pre rounded-md bg-black/60 p-4 font-code text-[13px] leading-[1.55] ring-1 ring-paper/15" />
        <div className="max-h-32 overflow-y-auto px-6 text-base">{parsed.problems.length ? parsed.problems.slice(0, 8).map((p, i) => <p key={i} className={p.startsWith('Note') ? 'text-paper/60' : 'text-[#ff9d8a]'}>{p}</p>) : <p className="text-paper/60">{report || 'No problems found.'}</p>}</div>
        <footer className="flex gap-3 px-6 py-5"><button className={`${b} bg-[var(--a)] text-ink`} disabled={bad || !changed} onClick={() => void save(parsed.t!)}>Save and rebuild</button><button className={`${b} ring-1 ring-paper/30 hover:bg-white/10`} disabled={!parsed.P || busy} onClick={() => void test()}>Test 20 games</button><button className={`${b} text-paper/70 hover:text-paper`} disabled={!changed} onClick={() => setText(pretty(spec))}>Undo changes</button></footer>
      </>}
      {tab === 'plan' && <div className="flex-1 overflow-y-auto p-6"><div className="plan mx-auto max-w-[30rem]" dangerouslySetInnerHTML={{ __html: svg }} /></div>}
    </aside>
  );
}

/** One element, light or rule per line. */
function pretty(t: TableSpec): string {
  const line = (v: unknown) => JSON.stringify(v).replace(/([,:{])(?=["[{\d-])/g, '$1 ').replace(/^\{ /, '{ ');
  const safe = (v: unknown) => { const l = line(v); try { return JSON.stringify(JSON.parse(l)) === JSON.stringify(v) ? l : JSON.stringify(v); } catch { return JSON.stringify(v); } };
  const list = (a: unknown[], pad: string) => '[\n' + a.map((q) => pad + '  ' + safe(q)).join(',\n') + '\n' + pad + ']';
  const { elements, rules, ...rest } = t; const head = JSON.stringify(rest, null, 2).slice(2, -2), { on, goals, ...r } = rules ?? { on: [] };
  return `{\n${head},\n  "elements": ${list(elements ?? [], '  ')},\n  "rules": {\n${Object.entries(r).map(([k, v]) => `    ${JSON.stringify(k)}: ${safe(v)},\n`).join('')}${goals ? `    "goals": ${list(goals, '    ')},\n` : ''}    "on": ${list(on ?? [], '    ')}\n  }\n}\n`;
}
