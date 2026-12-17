import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { bindApi, setApiTable } from '../app/api.ts';
import { Session, type Hud } from '../app/session.ts';
import { builtinTables, loadTables, validate } from '../app/tables.ts';
import { PinballAudio } from '../audio/audio.ts';
import type { TableDef } from '../engine/types.ts';
import { CAMERA_MODES, type CameraMode } from '../render/camera.ts';
import { GameHud } from './GameHud.tsx';
import { Menu } from './Menu.tsx';
import { Settings } from './Settings.tsx';
import { TableLab } from './TableLab.tsx';
import { applySettings, DEFAULTS, loadSettings, saveSettings, type Options } from './options.ts';

const params = new URLSearchParams(location.search);
const FILM = params.get('film') === '1';
// a seed picked (with scripts/film-seeds.ts) for a lively first minute
const FILM_SEED = Number(params.get('seed') ?? 41);
const CAPTURE = params.has('capture'); // testing aid: frames are stepped from outside

export type Screen = 'menu' | 'game' | 'settings' | 'lab';

export default function App() {
  const canvas = useRef<HTMLDivElement>(null);
  const session = useRef<Session | null>(null);
  const audio = useRef<PinballAudio | null>(null);
  const [tables, setTables] = useState<TableDef[]>(builtinTables);
  const [errors, setErrors] = useState<string[]>([]);
  const [tableId, setTableId] = useState(params.get('table') ?? 'abyss');
  const [custom, setCustom] = useState<TableDef | null>(null);
  const [screen, setScreen] = useState<Screen>(FILM ? 'game' : 'menu');
  // the film ignores saved preferences: a mute or camera left over from testing must not leak into it
  const [options, setOptions] = useState<Options>(FILM ? () => DEFAULTS : loadSettings);
  const [hud, setHud] = useState<Hud | null>(null);
  const [paused, setPaused] = useState(false);
  const [ready, setReady] = useState(false);
  const [highScores, setHighScores] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem('pinball.high') ?? '{}');
    } catch {
      return {};
    }
  });

  const def = useMemo(() => custom ?? tables.find((t) => t.id === tableId) ?? tables[0], [custom, tables, tableId]);
  // table-shaping settings take effect when the panel closes, not on every step of a slider
  const [applied, setApplied] = useState(options);
  useEffect(() => {
    if (screen !== 'settings') setApplied(options);
  }, [screen, options]);
  const tableKey = useMemo(() => JSON.stringify([def, applied.incline, applied.flipper, applied.bumper, applied.reflections, applied.sharp]), [def, applied]);

  useEffect(() => {
    // table art and the dot-matrix panel are drawn with canvas, so the fonts must be in first
    const fonts = ['400 20px Audiowide', '500 20px Orbitron', '700 20px Orbitron', '700 20px Rajdhani'].map((f) => document.fonts.load(f));
    Promise.all([Promise.all(fonts), loadTables()]).then(([, r]) => {
      setTables(r.tables);
      setErrors(r.errors);
      setReady(true);
    });
  }, []);

  // one Session per table
  useEffect(() => {
    if (!ready || !canvas.current) return;
    setApiTable(def);
    audio.current ??= new PinballAudio();
    const el = canvas.current.appendChild(document.createElement('canvas'));
    el.className = 'absolute inset-0 h-full w-full';
    const s = new Session(el, applySettings(def, applied), { reflections: applied.reflections && !params.has('lite'), ballReflections: applied.reflections && !params.has('lite'), bloom: 1.05, pixelRatio: applied.sharp ? Math.min(2, devicePixelRatio) : 1 }, audio.current, CAPTURE);
    session.current = s;
    if (params.has('debug') || CAPTURE) (window as unknown as { __session: Session }).__session = s;
    s.onHud = setHud;
    s.onOver = (score) => {
      if (FILM || s.driver === 'auto') {
        const over = s.game;
        // only if nobody has started or left a game in the meantime
        window.setTimeout(() => session.current === s && s.game === over && s.start(Math.floor(Math.random() * 1e6), 'auto'), 4000);
        return;
      }
      setHighScores((h) => {
        const next = { ...h, [def.id]: Math.max(h[def.id] ?? 0, score) };
        try {
          localStorage.setItem('pinball.high', JSON.stringify(next));
        } catch {
          /* private window */
        }
        return next;
      });
    };
    bindApi(
      (seed) => {
        setScreen('game');
        setPaused(false);
        s.setCamera(options.camera);
        s.start(seed, 'human');
      },
      () => ({ score: s.game.score, ball: s.game.ballNo, phase: s.game.phase, driver: s.driver, escaped: s.game.world.escaped, ticks: s.game.world.ticks, fps: Math.round((s as unknown as { fps: number }).fps) }),
    );
    if (FILM) {
      void audio.current.start();
      s.setCamera('director');
      s.start(FILM_SEED, 'auto', 3, 2.6);
    }
    return () => {
      s.dispose();
      el.remove();
      session.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, tableKey]);

  useEffect(() => {
    if (!FILM) saveSettings(options);
    audio.current?.setVolumes({ master: options.muted ? 0 : options.master, music: options.music, sfx: options.sfx });
  }, [options, ready]);

  // only an actual change of camera setting moves the camera; watching keeps the cinematic one
  useEffect(() => {
    if (session.current && !FILM && session.current.driver !== 'idle') session.current.setCamera(options.camera);
  }, [options.camera]);

  useEffect(() => {
    const s = session.current;
    if (!s || FILM) return;
    // the menu shows the table being played by the machine's lights, from the director's seat
    if (screen === 'menu' && s.driver === 'idle') s.setCamera('director');
    s.paused = paused || screen === 'settings' || screen === 'lab';
  }, [screen, paused, ready, tableKey]);

  const play = useCallback(
    (driver: 'human' | 'auto') => {
      const s = session.current;
      if (!s) return;
      void audio.current?.start();
      setScreen('game');
      setPaused(false);
      s.setCamera(driver === 'auto' ? 'director' : options.camera);
      s.start(1 + Math.floor(Math.random() * 1e6), driver, undefined, driver === 'auto' ? 2 : 0);
    },
    [options.camera],
  );

  const toMenu = useCallback(() => {
    session.current?.stop();
    session.current?.setCamera('director');
    session.current?.renderer.rig.setShot('intro', true);
    setScreen('menu');
    setPaused(false);
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent, down: boolean) => {
      const s = session.current;
      if (!s) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT') return;
      // a focused slider or checkbox keeps its arrows and space, but not Escape and mute
      if (tag === 'INPUT' && e.code !== 'Escape' && e.code !== 'KeyM') return;
      void audio.current?.start();
      const c = e.code;
      const left = c === 'KeyZ' || c === 'ArrowLeft' || c === 'ShiftLeft';
      const right = c === 'Slash' || c === 'ArrowRight' || c === 'ShiftRight';
      const plunge = c === 'Space' || c === 'ArrowDown';
      if (left || right || plunge || c === 'ArrowUp' || c === 'Enter') e.preventDefault();
      if (screen === 'game') {
        if (left) s.flip('left', down);
        if (right) s.flip('right', down);
        if (plunge || c === 'Enter') s.plunger(down);
      }
      if (!down || e.repeat) return;
      if (c === 'KeyM') setOptions((o) => ({ ...o, muted: !o.muted }));
      if (FILM) return;
      if (screen === 'menu' && c === 'Enter') play('human');
      else if (screen === 'game') {
        if (c === 'KeyX') s.nudge(-1, -0.4);
        if (c === 'Period') s.nudge(1, -0.4);
        if (c === 'ArrowUp') s.nudge(0, -1);
        if (c === 'KeyC') setOptions((o) => ({ ...o, camera: CAMERA_MODES[(CAMERA_MODES.indexOf(o.camera) + 1) % CAMERA_MODES.length] as CameraMode }));
        if (c === 'KeyP') setPaused((p) => !p);
        if (c === 'Escape') toMenu();
        if (c === 'Enter' && (s.game.phase === 'over' || s.driver === 'auto')) play('human');
      } else if (c === 'Escape') setScreen('menu');
    };
    const down = (e: KeyboardEvent) => key(e, true);
    const up = (e: KeyboardEvent) => key(e, false);
    const blur = () => {
      session.current?.flip('left', false);
      session.current?.flip('right', false);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
    };
  }, [screen, play, toMenu]);

  // gamepad: shoulder buttons flip, A plunges, stick click nudges
  useEffect(() => {
    let raf = 0;
    const prev: boolean[] = [];
    const poll = () => {
      raf = requestAnimationFrame(poll);
      const pad = navigator.getGamepads?.().find(Boolean);
      const s = session.current;
      if (!pad || !s || screen !== 'game') return;
      const now = [!!(pad.buttons[4]?.pressed || pad.buttons[6]?.pressed), !!(pad.buttons[5]?.pressed || pad.buttons[7]?.pressed), !!pad.buttons[0]?.pressed, !!pad.buttons[12]?.pressed];
      if (now[0] !== !!prev[0]) s.flip('left', now[0]);
      if (now[1] !== !!prev[1]) s.flip('right', now[1]);
      if (now[2] !== !!prev[2]) s.plunger(now[2]);
      if (now[3] && !prev[3]) s.nudge(0, -1);
      prev.splice(0, 4, ...now);
    };
    raf = requestAnimationFrame(poll);
    return () => cancelAnimationFrame(raf);
  }, [screen]);

  return (
    <div className={`relative h-full w-full ${FILM ? 'cursor-none' : ''}`}>
      <div ref={canvas} className="absolute inset-0" />
      {!ready && !FILM && <div className="absolute inset-0 grid place-items-center font-display text-3xl tracking-widest text-glow">LOADING</div>}
      {ready && screen === 'game' && hud && (
        <GameHud hud={hud} film={FILM} session={session} camera={options.camera} paused={paused} def={def} best={highScores[def.id] ?? 0} onMenu={toMenu} onAgain={() => play('human')} />
      )}
      {ready && screen === 'menu' && (
        <Menu
          tables={custom ? [...tables.filter((t) => t.id !== custom.id), custom] : tables}
          current={def}
          errors={errors}
          high={highScores}
          onSelect={(id) => {
            if (custom?.id !== id) setCustom(null);
            setTableId(id);
          }}
          onPlay={() => play('human')}
          onWatch={() => play('auto')}
          onSettings={() => setScreen('settings')}
          onLab={() => setScreen('lab')}
        />
      )}
      {ready && screen === 'settings' && <Settings options={options} def={def} onChange={setOptions} onClose={() => setScreen('menu')} />}
      {ready && screen === 'lab' && (
        <TableLab
          def={def}
          onApply={(next) => {
            validate(next);
            setCustom(next);
            setTableId(next.id);
          }}
          onClose={() => setScreen('menu')}
        />
      )}
    </div>
  );
}
