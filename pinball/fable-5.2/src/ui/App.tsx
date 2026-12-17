import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Engine } from '../app/engine';
import { fontCss } from '../render/art';
import { commas } from '../sim/expr';
import { Workshop } from './Workshop';

const family = (n?: string) => fontCss(n, 10).replace(/^\S+ \S+ /, '');
const weight = (n?: string) => Number(fontCss(n, 10).split(' ')[0]);

export function App({ engine, film }: { engine: Engine; film: boolean }) {
  const s = useSyncExternalStore(engine.subscribe, engine.getSnap);
  const canvas = useRef<HTMLCanvasElement>(null);
  const booted = useRef(false);
  useEffect(() => { if (!booted.current) { booted.current = true; void engine.boot(canvas.current!, film); } }, [engine, film]);
  const t = s.tables[s.focus]?.spec;
  const c = t?.theme.colors;
  const game = s.mode === 'play' || s.mode === 'watch';
  return (
    <div className="relative h-full w-full overflow-hidden" style={{ ['--a' as string]: c?.accent ?? '#ffd27a', ['--p' as string]: c?.primary ?? '#12b5aa' }}>
      <canvas ref={canvas} className={`absolute inset-0 h-full w-full touch-none ${s.mode === 'film' ? 'cursor-none' : ''}`} />
      {s.mode === 'loading' && !film && <div className="absolute inset-x-0 bottom-12 text-center text-lg tracking-wide text-paper/60">Switching the machines on…</div>}
      {s.noGl && <div className="absolute inset-0 grid place-items-center p-8 text-center text-xl">{s.noGl}</div>}
      {s.mode === 'menu' && !s.noGl && <Menu engine={engine} />}
      {game && <Hud engine={engine} />}
      {game && !s.over && !s.paused && s.mode === 'play' && <Touch engine={engine} />}
      {s.mode !== 'film' && s.mode !== 'loading' && !s.workshop && <Corner engine={engine} />}
      {s.workshop && s.mode === 'menu' && <Workshop engine={engine} />}
      {s.toast && <div className={`rise absolute left-1/2 top-6 max-w-[80vw] -translate-x-1/2 rounded-md px-5 py-2.5 text-lg ${s.toast.bad ? 'bg-[#7d1f1a] text-white' : 'bg-paper text-ink'}`} role="status">{s.toast.text}</div>}
    </div>
  );
}

function Btn({ children, onClick, main, label, className = '' }: { children: ReactNode; onClick: () => void; main?: boolean; label?: string; className?: string }) {
  return <button aria-label={label} onClick={(e) => { onClick(); (e.currentTarget as HTMLButtonElement).blur(); }} className={`cursor-pointer rounded-md px-6 py-2.5 text-xl font-semibold transition-[background,transform] active:translate-y-px ${main ? 'bg-[var(--a)] text-ink hover:brightness-110' : 'bg-black/55 text-paper ring-1 ring-paper/25 hover:bg-black/75 hover:ring-paper/50'} ${className}`}>{children}</button>;
}

function Menu({ engine }: { engine: Engine }) {
  const s = useSyncExternalStore(engine.subscribe, engine.getSnap), t = s.tables[s.focus]?.spec; if (!t) return <div className="absolute inset-0 grid place-items-center text-xl">No tables in the tables folder yet.</div>;
  const best = engine.machine?.disp.best ?? 0;
  return (
    <>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-72 bg-gradient-to-t from-black/85 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-x-10 gap-y-5 p-6 sm:p-10">
        <div key={t.id} className="rise txt-shadow max-w-[46rem]">
          <h1 className="text-[clamp(2.6rem,6.2vw,5.6rem)] leading-[.95] text-[var(--a)]" style={{ fontFamily: family(t.theme.font?.title), fontWeight: weight(t.theme.font?.title) }}>{t.name}</h1>
          {t.tagline && <p className="mt-2 text-2xl font-medium text-paper/90">{t.tagline}</p>}
          {best > 0 && <p className="mt-1 text-lg tabular-nums text-paper/65">Best {commas(best)}</p>}
        </div>
        <div className={`flex flex-wrap gap-3 ${s.workshop ? 'invisible' : ''}`}>
          <Btn main onClick={() => engine.start()}>Play</Btn>
          <Btn onClick={() => engine.start(undefined, true)}>Watch it play</Btn>
          <Btn onClick={() => engine.set({ workshop: !s.workshop })}>Make a table</Btn>
        </div>
      </div>
      {s.tables.length > 1 && !s.workshop && ([[-1, 'left-4', 'Previous table', 'M15 4 7 12l8 8'], [1, 'right-4', 'Next table', 'M9 4l8 8-8 8']] as const).map(([d, pos, label, p]) => (
        <button key={d} aria-label={label} onClick={() => engine.focusTable(s.focus + d)} className={`absolute ${pos} top-1/2 -translate-y-1/2 cursor-pointer rounded-full bg-black/40 p-4 ring-1 ring-paper/20 hover:bg-black/70`}>
          <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={p} /></svg>
        </button>
      ))}
    </>
  );
}

function Hud({ engine }: { engine: Engine }) {
  const s = useSyncExternalStore(engine.subscribe, engine.getSnap), cv = useRef<HTMLCanvasElement>(null), [hint, setHint] = useState(true);
  useEffect(() => { let id = 0; const f = () => { id = requestAnimationFrame(f); const src = engine.machine?.disp.canvas, c = cv.current; if (src && c) { if (c.width !== src.width / 2) { c.width = src.width / 2; c.height = src.height / 2; } const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); } }; f(); return () => cancelAnimationFrame(id); }, [engine]);
  useEffect(() => { if (s.phase === 'play') { const t = setTimeout(() => setHint(false), 9000); return () => clearTimeout(t); } }, [s.phase]);
  const t = s.tables[s.focus].spec;
  return (
    <>
      <div className="pointer-events-none absolute left-4 top-4 w-[min(26vw,27rem)] min-w-60 sm:left-7 sm:top-7">
        <canvas ref={cv} className="w-full rounded-[5px] ring-1 ring-white/15" role="img" aria-label={`Score ${commas(s.score)}`} />
        <div className="txt-shadow mt-3 flex items-baseline justify-between gap-4 text-xl">
          <span className="font-medium text-paper/95">{s.goal?.text ?? ''}</span>
          <span className="shrink-0 tabular-nums text-paper/60">Ball {s.ball} of {s.ballsTotal}</span>
        </div>
        {s.goal?.progress != null && <div className="mt-1.5 h-[3px] w-full bg-white/15"><div className="h-full bg-[var(--a)]" style={{ width: `${s.goal.progress * 100}%` }} /></div>}
      </div>
      {s.mode === 'play' && (hint || s.paused) && !s.over && (
        <dl className="txt-shadow pointer-events-none absolute bottom-7 left-7 hidden grid-cols-[auto_auto] gap-x-4 gap-y-1 text-lg text-paper/75 sm:grid">
          {[['Space', 'hold and let go to plunge'], ['Z  or  ←', 'left flipper'], ['/  or  →', 'right flipper'], ['A  W  D', 'nudge the table'], ['C', 'camera'], ['P', 'pause']].map(([k, v]) => [<dt key={k} className="text-right font-semibold text-[var(--a)]">{k}</dt>, <dd key={v}>{v}</dd>])}
        </dl>
      )}
      {s.mode === 'watch' && <div className="absolute bottom-7 left-7 flex items-center gap-4"><Btn main onClick={() => engine.start()}>Take over with a new game</Btn><Btn onClick={() => engine.stop()}>Back</Btn></div>}
      {s.paused && <Panel title="Paused"><Btn main onClick={() => engine.pause(false)}>Resume</Btn><Btn onClick={() => engine.start()}>Restart</Btn><Btn onClick={() => engine.stop()}>Leave table</Btn></Panel>}
      {s.over && s.mode === 'play' && <Panel title={commas(s.score)} sub={s.score >= (engine.machine?.disp.best ?? 0) && s.score > 0 ? `Your best game on ${t.name}` : `Best ${commas(engine.machine?.disp.best ?? 0)}`}><Btn main onClick={() => engine.start()}>Play again</Btn><Btn onClick={() => engine.stop()}>Leave table</Btn></Panel>}
    </>
  );
}

function Panel({ title, sub, children }: { title: string; sub?: string; children: ReactNode }) {
  return <div className="rise absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-lg bg-ink/90 px-12 py-9 text-center ring-1 ring-paper/20"><h2 className="text-6xl font-bold tabular-nums text-[var(--a)]">{title}</h2>{sub && <p className="mt-1 text-xl text-paper/70">{sub}</p>}<div className="mt-6 flex justify-center gap-3">{children}</div></div>;
}

function Corner({ engine }: { engine: Engine }) {
  const s = useSyncExternalStore(engine.subscribe, engine.getSnap), off = s.muted || s.volume === 0, ib = 'cursor-pointer rounded-md bg-black/45 p-2.5 ring-1 ring-paper/20 hover:bg-black/75';
  const ic = (d: string) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
  const blur = (e: { currentTarget: HTMLElement }) => e.currentTarget.blur();
  return (
    <div className="absolute right-4 top-4 flex items-center gap-2 sm:right-7 sm:top-7">
      {(s.mode === 'play' || s.mode === 'watch') && <><button className={ib} aria-label="Change camera" title="Camera (C)" onClick={(e) => { engine.cycleView(); blur(e); }}>{ic('M3 8h4l2-3h6l2 3h4v11H3zM12 17a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7')}</button>{s.mode === 'play' && <button className={ib} aria-label="Pause" title="Pause (P)" onClick={(e) => { engine.pause(); blur(e); }}>{ic(s.paused ? 'M7 4l13 8-13 8z' : 'M8 5v14M16 5v14')}</button>}</>}
      <div className="group flex items-center rounded-md bg-black/45 ring-1 ring-paper/20 hover:bg-black/75">
        <input aria-label="Volume" type="range" min={0} max={1} step={0.02} value={s.muted ? 0 : s.volume} onChange={(e) => engine.setVolume(+e.target.value, false)} onPointerUp={blur} className="ml-0 w-0 opacity-0 transition-all group-hover:ml-3 group-hover:w-28 group-hover:opacity-100 focus:ml-3 focus:w-28 focus:opacity-100" style={{ accentColor: 'var(--a)' }} />
        <button className="cursor-pointer p-2.5" aria-label={off ? 'Sound on' : 'Sound off'} onClick={(e) => { engine.setVolume(s.volume || 0.9, !s.muted); blur(e); }}>{ic(off ? 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6' : 'M4 9v6h4l5 4V5L8 9zM17 8.5a5 5 0 0 1 0 7M19.5 6a8.5 8.5 0 0 1 0 12')}</button>
      </div>
    </div>
  );
}

/** Phones and tablets: left half, right half, and a plunger strip at the lower right. */
function Touch({ engine }: { engine: Engine }) {
  const [touch] = useState(() => matchMedia('(pointer: coarse)').matches); const s = useSyncExternalStore(engine.subscribe, engine.getSnap); if (!touch) return null;
  const pad = (b: 'left' | 'right' | 'plunge', cls: string) => <div className={`absolute touch-none ${cls}`} onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); engine.press(b, true); }} onPointerUp={() => engine.press(b, false)} onPointerCancel={() => engine.press(b, false)} />;
  return <>{pad('left', 'bottom-0 left-0 top-28 w-1/2')}{pad('right', 'bottom-0 right-0 top-28 w-1/2')}{s.phase === 'ready' && pad('plunge', 'bottom-0 right-0 h-1/3 w-1/3')}</>;
}
