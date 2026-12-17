import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app/store';
import { act, Key, Reels, useDialogFocus, useKeydown, useTable, useUi, walkButtons } from './bits';
import { fontOf, keyName, num } from './theme';

const HINTS_SEEN = 'foundry.hints';
const seen = () => { try { return !!localStorage.getItem(HINTS_SEEN); } catch { return false; } };

export function Play() {
  const paused = useApp((s) => s.paused), autoplay = useApp((s) => s.autoplay), over = useApp((s) => s.hud.phase === 'over'), settings = useUi((s) => s.settings);
  const gameOver = over && !autoplay;
  useKeydown((e) => {
    if (useUi.getState().settings) return;
    if (e.key === 'Escape' && !e.repeat && !gameOver) { e.preventDefault(); act().blip(paused ? 'ok' : 'back'); act().setPaused(!paused); }
    else if (e.key === 'Enter' && autoplay && !paused && !e.repeat) { e.preventDefault(); act().blip('ok'); act().play(); }
  });
  return (
    <>
      <div className={`transition-opacity duration-200 ${paused || gameOver ? 'opacity-0' : ''}`} inert={paused || gameOver}>
        <Hud />
        <Plunger />
        <Touch />
      </div>
      {paused && !gameOver && !settings && <Pause />}
      {gameOver && !settings && <GameOver />}
    </>
  );
}

// ---------------------------------------------------------------- while playing
function Hud() {
  const score = useApp((s) => s.hud.score), ball = useApp((s) => s.hud.ball), balls = useApp((s) => s.hud.balls);
  const saving = useApp((s) => s.hud.saving), multi = useApp((s) => s.hud.multiball), tilted = useApp((s) => s.hud.tilted), autoplay = useApp((s) => s.autoplay);
  return (
    <div className="absolute bottom-9 left-10 flex flex-col items-start gap-4 phone:bottom-auto phone:top-3 phone:left-3 phone:gap-2">
      {autoplay ? (
        <button tabIndex={-1} onClick={() => act().play()} className="pointer-events-auto animate-rise text-left text-[1.25rem] font-medium text-paper/85 transition-colors hover:text-lit phone:order-last phone:text-base">
          <span className="coarse:hidden">Watching. Press <Key className="mx-0.5 text-[0.85em]">Enter</Key> to take over</span>
          <span className="hidden coarse:inline">Watching. Tap here to take over</span>
        </button>
      ) : <Hints />}
      <div className="flex flex-col gap-2.5 phone:gap-1.5">
        <Reels value={score} className="self-start text-[2.1rem] phone:text-2xl" />
        <div className="flex h-5 items-center gap-2.5 text-[1.1rem] leading-none drop-shadow-[0_1px_2px_#000]">
          <span className="flex gap-1.5" role="img" aria-label={`Ball ${ball} of ${balls}`}>
            {Array.from({ length: Math.min(balls, 8) }, (_, i) => <span key={i} className={`ball text-[1.05rem] ${i < ball - 1 ? 'ball-spent' : i > ball - 1 ? 'brightness-[.55]' : ''}`} />)}
          </span>
          <span className="font-medium text-paper/85">Ball {ball} of {balls}</span>
          {tilted ? <Lamp>Tilt</Lamp> : multi ? <Lamp>Multiball</Lamp> : saving ? <Lamp>Ball save</Lamp> : null}
        </div>
      </div>
    </div>
  );
}
const Lamp = ({ children }: { children: string }) => <span className="caps ml-1 flex animate-appear items-center gap-1.5 text-lit"><span className="lamp animate-lamp" />{children}</span>;

/** The instruction card of the first game. Gone for good once a ball has been launched. */
function Hints() {
  const phase = useApp((s) => s.hud.phase), keys = useApp((s) => s.settings.keys);
  const [show, setShow] = useState(() => !seen()), [gone, setGone] = useState(() => seen());
  useEffect(() => {
    if (phase !== 'live' || seen()) return;
    try { localStorage.setItem(HINTS_SEEN, '1'); } catch { /* private window */ }
    const a = setTimeout(() => setShow(false), 300), b = setTimeout(() => setGone(true), 1100);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [phase === 'live']);
  if (gone) return null;
  const k = (a: string[]) => (a[0] ? <Key key={a[0]}>{keyName(a[0])}</Key> : null);
  return (
    <div className={`stock card ruled animate-rise px-7 py-6 transition-opacity duration-700 phone:hidden coarse:hidden ${show ? '' : 'opacity-0'}`}>
      <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2.5 text-[1.2rem] leading-none font-medium">
        <dt className="flex gap-1.5">{k(keys.left)}{k(keys.right)}</dt><dd>flippers</dd>
        <dt className="flex">{k(keys.plunge)}</dt><dd>hold, let go to launch</dd>
        <dt className="flex gap-1.5">{k(keys.nudgeLeft)}{k(keys.nudgeRight)}</dt><dd>nudge, gently</dd>
        <dt className="flex"><Key>Esc</Key></dt><dd>pause</dd>
      </dl>
    </div>
  );
}

/** Spring and rod, drawn only while it is being pulled */
function Plunger() {
  const pull = useApp((s) => Math.round(Math.min(1, Math.max(0, s.hud.pull)) * 100) / 100);
  const last = useRef(0);
  if (pull > 0) last.current = pull;
  const p = last.current, top = 22 + p * 62, coils = 9, step = (128 - top) / coils;
  let d = `M14 ${top}`;
  for (let i = 0; i < coils; i++) d += ` L${i % 2 ? 14 : 34} ${top + step * (i + 0.5)} L${i % 2 ? 34 : 14} ${top + step * (i + 1)}`;
  return (
    <div className={`absolute right-10 bottom-9 flex items-end gap-2 transition-opacity phone:right-3 phone:bottom-24 ${pull > 0.01 ? 'duration-100' : 'opacity-0 duration-300'}`} aria-hidden>
      <svg viewBox="0 0 64 170" className="h-56 drop-shadow-[0_2px_4px_#000] phone:h-28">
        <defs><linearGradient id="rod" x1="0" x2="1"><stop offset="0" stopColor="#5b5f63" /><stop offset=".4" stopColor="#f2f5f7" /><stop offset="1" stopColor="#4a4e52" /></linearGradient></defs>
        {Array.from({ length: 11 }, (_, i) => <path key={i} d={`M44 ${4 + i * 6.2}h${i % 5 ? 7 : 13}`} stroke={i / 10 <= p + 0.001 ? 'var(--lit)' : '#f3e6c866'} strokeWidth="1.6" />)}
        <rect x="21" y={top - 18} width="6" height={170 - top} fill="url(#rod)" />
        <path d={d} fill="none" stroke="#d9dee2" strokeWidth="2.6" strokeLinejoin="round" />
        <rect x="11" y={top - 5} width="26" height="6" rx="1" fill="url(#rod)" /><rect x="9" y="128" width="30" height="7" rx="1" fill="#c79a4b" />
        <rect x="18" y={top - 22} width="12" height="8" rx="2" fill="var(--accent)" />
      </svg>
    </div>
  );
}

function Touch() {
  const phase = useApp((s) => s.hud.phase), autoplay = useApp((s) => s.autoplay), plunge = useApp((s) => s.settings.keys.plunge);
  const code = plunge.includes('Space') || !plunge.length ? 'Space' : plunge[0], down = useRef(false);
  const send = (type: 'keydown' | 'keyup') => {
    if ((type === 'keydown') === down.current) return;
    down.current = type === 'keydown';
    window.dispatchEvent(new KeyboardEvent(type, { code, key: code === 'Space' ? ' ' : code, bubbles: true }));
  };
  useEffect(() => () => send('keyup'), []);
  return (
    <div className="hidden coarse:block">
      <button tabIndex={-1} aria-label="Pause" onClick={() => act().setPaused(true)} className="bakelite pointer-events-auto absolute top-3 right-3 grid size-11 place-items-center">
        <span className="h-4 w-3.5 border-x-[0.3rem] border-current" />
      </button>
      {phase === 'plunge' && !autoplay && (
        <button
          tabIndex={-1} onContextMenu={(e) => e.preventDefault()}
          onPointerDown={(e) => { e.stopPropagation(); e.currentTarget.setPointerCapture(e.pointerId); send('keydown'); }}
          onPointerUp={(e) => { e.stopPropagation(); send('keyup'); }} onPointerCancel={() => send('keyup')} onLostPointerCapture={() => send('keyup')}
          className="enamel pointer-events-auto absolute right-4 bottom-6 h-16 touch-none px-7 text-2xl leading-none font-bold tracking-[0.06em]"
        >HOLD TO LAUNCH</button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- cards that stop the game
/** Docked on the left like the menu, so the machine stays in view */
const DOCK = 'pointer-events-auto absolute top-1/2 left-14 w-[27rem] -translate-y-1/2 max-h-[calc(100%-2rem)] phone:left-1/2 phone:w-[min(27rem,calc(100%-1.5rem))] phone:-translate-x-1/2';
export const Shade = () => <div className="absolute inset-y-0 left-0 w-[42%] animate-appear bg-linear-to-r from-night/90 to-transparent phone:w-full phone:to-night/70" />;

function Row({ children, note, first, onClick }: { children: string; note?: string; first?: boolean; onClick: () => void }) {
  return (
    <button data-walk data-first={first || undefined} onClick={() => { act().blip('ok'); onClick(); }} onPointerEnter={(e) => e.currentTarget.focus({ preventScroll: true })}
      className="caps group flex w-full items-baseline justify-between border-b border-ink/30 px-3 py-2 text-left text-[1.75rem] leading-[1.15] transition-colors duration-150 last:border-0 focus:bg-ink focus:text-paper focus-visible:outline-none active:bg-accent-ink phone:text-2xl">
      {children}
      {note && <span className="text-[1.05rem] font-medium tracking-normal normal-case opacity-70">{note}</span>}
    </button>
  );
}

function Pause() {
  const ref = useRef<HTMLDivElement>(null), table = useTable(), autoplay = useApp((s) => s.autoplay), workshop = useUi((s) => s.fromWorkshop);
  useDialogFocus(ref);
  useKeydown((e) => { walkButtons(e, ref.current); });
  return (
    <>
      <Shade />
      <div className={DOCK}>
        <div ref={ref} role="dialog" aria-label="Paused" className="stock card ruled animate-slip px-8 pt-7 pb-7 phone:px-6">
          <h2 className="truncate px-3 pb-1 text-[2.6rem] leading-[1.15] text-accent-ink" style={{ fontFamily: fontOf(table) }}>{table?.name}</h2>
          <div className="border-t-[0.2rem] border-ink pt-1">
            <Row first note="Esc" onClick={() => act().setPaused(false)}>Resume</Row>
            <Row onClick={() => (autoplay ? act().watch() : act().play())}>Restart</Row>
            <Row onClick={() => useUi.setState({ settings: true })}>Settings</Row>
            {workshop && <Row onClick={() => act().openWorkshop(useApp.getState().currentId)}>Back to the workshop</Row>}
            <Row onClick={() => act().toMenu()}>Quit to menu</Row>
          </div>
          {!!table?.howTo?.length && (
            <div className="mt-2 border-t-[0.13rem] border-ink px-3 pt-3 text-[1.2rem] leading-snug font-medium">
              {table.howTo.slice(0, 6).map((l, i) => <p key={i} className="py-0.5 text-pretty">{l}</p>)}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

const LETTERS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const PLACES = 5;

function GameOver() {
  const ref = useRef<HTMLDivElement>(null), table = useTable(), id = useApp((s) => s.currentId), workshop = useUi((s) => s.fromWorkshop);
  const list = useApp((s) => s.highScores[id]), score = useApp((s) => s.hud.score || s.hud.lastScore), seed = useApp((s) => s.hud.seed), newHigh = useApp((s) => s.hud.newHigh);
  // Decided once: saving the name changes the list
  const [qualifies] = useState(() => score > 0 && (newHigh || (list?.length ?? 0) < PLACES || score > Math.min(...list!.map((h) => h.score))));
  const [saved, setSaved] = useState(!qualifies), best = Math.max(0, ...(list ?? []).map((h) => h.score));
  useDialogFocus(ref);
  useEffect(() => { if (saved) ref.current?.querySelector<HTMLElement>('[data-first]')?.focus({ preventScroll: true }); }, [saved]);
  useKeydown((e) => {
    if (useUi.getState().settings) return;
    if (e.key === 'Escape') { e.preventDefault(); act().blip('back'); act().toMenu(); } else if (saved) walkButtons(e, ref.current);
  });
  const top = [...(list ?? [])].sort((a, b) => b.score - a.score);
  const mine = saved && qualifies ? top.findIndex((h) => h.score === score) : -1, from = Math.max(0, Math.min(mine - 2, top.length - 5));
  return (
    <>
      <Shade />
      <div className={`${DOCK} w-[30rem]`}>
        <div ref={ref} role="dialog" aria-label="Game over" className="stock card ruled scroll-none max-h-[calc(100vh-2rem)] animate-slip overflow-y-auto px-9 pt-8 pb-8 phone:px-6">
          <h2 className="caps text-center text-[1.5rem] leading-none font-bold tracking-[0.1em]">{qualifies && score > best && !saved ? 'New high score' : mine === 0 ? 'Top of the card' : 'Game over'}</h2>
          <div className="mt-4 flex justify-center"><Reels value={score} className="text-[clamp(2.4rem,4rem,13vw)]" /></div>
          {!saved ? <NameEntry onDone={(n) => { act().blip('ok'); act().saveHighScore(n); setSaved(true); }} /> : (
            <>
              {mine >= 0 ? (
                <ol className="mt-5 border-y-[0.13rem] border-ink py-2 text-[1.3rem] leading-[1.45] font-semibold tabular-nums">
                  {top.slice(from, from + 5).map((h, i) => (
                    <li key={i} className={`flex gap-3 px-3 ${from + i === mine ? 'bg-ink text-paper' : ''}`}><span className="w-5 text-right opacity-60">{from + i + 1}</span><span className="flex-1 tracking-[0.1em]">{h.name}</span>{num(h.score)}</li>
                  ))}
                </ol>
              ) : top[0] && <p className="mt-4 text-center text-[1.25rem] font-medium">{top[0].name} still leads {table?.name} with {num(top[0].score)}.</p>}
              <div className="mt-4">
                <Row first onClick={() => act().play()}>Play again</Row>
                {seed && <Row note={seed} onClick={() => act().play(seed)}>Same game again</Row>}
                {workshop && <Row onClick={() => act().openWorkshop(id)}>Back to the workshop</Row>}
                <Row onClick={() => act().toMenu()}>Menu</Row>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}

/** Three letters, like it was. Type them, or dial them with the arrows. */
function NameEntry({ onDone }: { onDone: (name: string) => void }) {
  const [name, setName] = useState(() => { try { return (localStorage.getItem('foundry.name') ?? 'AAA').padEnd(3).slice(0, 3); } catch { return 'AAA'; } });
  const [at, setAt] = useState(0), born = useRef(performance.now());
  const put = (i: number, c: string) => setName((n) => n.slice(0, i) + c + n.slice(i + 1));
  const turn = (i: number, d: number) => { act().blip('move'); setAt(i); put(i, LETTERS[(LETTERS.indexOf(name[i]) + d + LETTERS.length) % LETTERS.length]); };
  const done = () => { const n = name.trim() ? name : 'AAA'; try { localStorage.setItem('foundry.name', n); } catch { /* fine */ } onDone(n); };
  useKeydown((e) => {
    // Hands are still on the flippers when the last ball drains
    if (e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab' || e.key === 'Escape') return;
    if (performance.now() - born.current < 700) { e.preventDefault(); return; }
    const c = e.key.toUpperCase();
    if (e.key === 'ArrowLeft') setAt(Math.max(0, at - 1));
    else if (e.key === 'ArrowRight') setAt(Math.min(2, at + 1));
    else if (e.key === 'ArrowUp') turn(at, 1);
    else if (e.key === 'ArrowDown') turn(at, -1);
    else if (e.key === 'Backspace') { put(at, ' '); setAt(Math.max(0, at - 1)); }
    else if (e.key === 'Enter') { if (!e.repeat) done(); }
    else if (c.length === 1 && LETTERS.includes(c)) { if (e.repeat) return; act().blip('move'); put(at, c); setAt(Math.min(2, at + 1)); }
    else return;
    e.preventDefault();
  });
  return (
    <div className="mt-5 flex flex-col items-center gap-4">
      <p className="text-[1.25rem] leading-none font-medium">Sign the card</p>
      <div className="flex gap-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="flex flex-col items-center">
            <Dial up onClick={() => turn(i, 1)} />
            <button tabIndex={-1} onClick={() => setAt(i)} aria-label={`Letter ${i + 1}: ${name[i]}`}
              className={`grid h-[6.4rem] w-[5rem] place-items-center border-b-[0.4rem] text-[5.6rem] leading-none font-bold transition-colors duration-150 ${i === at ? 'border-accent-ink text-accent-ink' : 'border-ink'}`}>
              {name[i]}
            </button>
            <Dial onClick={() => turn(i, -1)} />
          </div>
        ))}
      </div>
      <button className="print-solid caps flex h-12 items-center gap-3 px-6 text-[1.35rem]" onClick={done}>Sign it <Key className="text-[0.72em] tracking-normal normal-case opacity-80 coarse:hidden">Enter</Key></button>
    </div>
  );
}
const Dial = ({ up, onClick }: { up?: boolean; onClick: () => void }) => (
  <button tabIndex={-1} aria-label={up ? 'Next letter' : 'Previous letter'} onClick={onClick} className="grid h-8 w-full place-items-center text-ink/60 transition-colors hover:text-accent-ink active:translate-y-px">
    <svg viewBox="0 0 20 12" className={`w-5 ${up ? '' : 'rotate-180'}`}><path d="M10 0 20 12H0z" fill="currentColor" /></svg>
  </button>
);
