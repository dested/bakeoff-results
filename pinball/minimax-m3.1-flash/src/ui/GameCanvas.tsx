import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FIXED_DT, Sim } from '../engine/sim';
import type { SimEvent } from '../engine/sim';
import { AutoPlayer } from '../engine/ai';
import { Renderer } from '../engine/render';
import type { TableDef } from '../engine/table';
import { audio } from '../engine/audio';

export interface GameCanvasProps {
  table: TableDef;
  seed: number;
  balls: number;
  auto: boolean;
  film: boolean;
  onSim?: (sim: Sim) => void;
  onGameOver?: (score: number) => void;
  paused?: boolean;
  soundOn?: boolean;
}

export function GameCanvas({
  table,
  seed,
  balls,
  auto,
  film,
  onSim,
  onGameOver,
  paused,
  soundOn,
}: GameCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<Sim | null>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const aiRef = useRef<AutoPlayer | null>(null);
  const keysRef = useRef({ left: false, right: false, plunger: false });
  const accRef = useRef(0);
  const lastRef = useRef(0);
  const gameOverRef = useRef(false);

  // reflect the audio state into the renderer (film mode shows a click hint when blocked)
  useEffect(() => {
    const r = rendererRef.current;
    if (r) r.soundBlocked = !soundOn;
  }, [soundOn]);

  // (re)create the simulation when the table / seed / ball count changes
  useEffect(() => {
    const sim = new Sim(table, { seed, balls });
    simRef.current = sim;
    aiRef.current = new AutoPlayer(seed ^ 0x51ed270b);
    gameOverRef.current = false;
    const r = rendererRef.current;
    if (r) {
      r.setTable(table, sim.built);
      r.particles.length = 0;
      r.floats.length = 0;
    }
    onSim?.(sim);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, seed, balls]);

  // resize handling
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const r = new Renderer(cv);
    rendererRef.current = r;
    r.soundBlocked = !soundOn;
    (window as unknown as { __renderer?: Renderer }).__renderer = r;
    const resize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      r.resize(w, h, Math.min(2, window.devicePixelRatio || 1));
      const sim = simRef.current;
      if (sim) r.setTable(table, sim.built);
    };
    resize();
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [table]);

  // keyboard + touch
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'shift' || k === 'arrowleft' || k === 'a' || k === 'z') {
        keysRef.current.left = true;
        e.preventDefault();
      }
      if (k === 'arrowright' || k === 'd' || k === '/' || e.key === 'Shift') {
        // right shift is 'shift' too; use code for the right hand
      }
      if (e.code === 'ShiftRight' || k === 'arrowright' || k === 'd' || k === '/') {
        keysRef.current.right = true;
        e.preventDefault();
      }
      if (k === ' ' || k === 'spacebar') {
        keysRef.current.plunger = true;
        e.preventDefault();
      }
      if (k === 'enter') keysRef.current.plunger = true;
    };
    const up = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === 'shift' || k === 'arrowleft' || k === 'a' || k === 'z') keysRef.current.left = false;
      if (e.code === 'ShiftRight' || k === 'arrowright' || k === 'd' || k === '/') keysRef.current.right = false;
      if (k === ' ' || k === 'spacebar' || k === 'enter') keysRef.current.plunger = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    const cv = canvasRef.current;
    const touch = (e: TouchEvent) => {
      const x = e.touches[0]?.clientX ?? 0;
      const w = window.innerWidth;
      keysRef.current.left = x < w / 2;
      keysRef.current.right = x >= w / 2;
    };
    const touchEnd = () => {
      keysRef.current.left = false;
      keysRef.current.right = false;
    };
    const mouse = (e: MouseEvent) => {
      const x = e.clientX;
      const w = window.innerWidth;
      keysRef.current.left = x < w / 2;
      keysRef.current.right = x >= w / 2;
    };
    const mouseUp = () => {
      keysRef.current.left = false;
      keysRef.current.right = false;
    };
    if (cv) {
      cv.addEventListener('touchstart', touch, { passive: true });
      cv.addEventListener('touchmove', touch, { passive: true });
      cv.addEventListener('touchend', touchEnd);
      cv.addEventListener('mousedown', mouse);
      window.addEventListener('mouseup', mouseUp);
    }
    const unlock = () => audio.unlock();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      if (cv) {
        cv.removeEventListener('touchstart', touch);
        cv.removeEventListener('touchmove', touch);
        cv.removeEventListener('touchend', touchEnd);
        cv.removeEventListener('mousedown', mouse);
      }
      window.removeEventListener('mouseup', mouseUp);
    };
  }, []);

  // main loop
  useEffect(() => {
    let raf = 0;
    lastRef.current = performance.now();
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dtReal = Math.min(0.25, (now - lastRef.current) / 1000);
      lastRef.current = now;
      const sim = simRef.current;
      const renderer = rendererRef.current;
      if (!sim || !renderer) return;

      if (!paused) {
        accRef.current += dtReal;
        let steps = 0;
        while (accRef.current >= FIXED_DT && steps < 64) {
          // input
          if (!auto) {
            sim.pressFlipper('left', keysRef.current.left);
            sim.pressFlipper('right', keysRef.current.right);
            sim.holdPlunger(keysRef.current.plunger);
          } else {
            aiRef.current?.update(sim, FIXED_DT);
          }
          const before = sim.events.length;
          sim.step(FIXED_DT);
          for (let i = before; i < sim.events.length; i++) handleEvent(sim.events[i], renderer);
          sim.events.length = 0;
          accRef.current -= FIXED_DT;
          steps++;
        }
        if (accRef.current > 0.25) accRef.current = 0;
      }
      renderer.draw(sim, dtReal, film);
      onSim?.(sim);
      if (sim.phase === 'gameOver' && !gameOverRef.current) {
        gameOverRef.current = true;
        onGameOver?.(sim.score);
      }
      if (sim.phase !== 'gameOver') gameOverRef.current = false;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [auto, film, paused, onSim, onGameOver]);

  return <canvas ref={canvasRef} className="fixed inset-0 h-full w-full touch-none select-none" />;
}

function handleEvent(e: SimEvent, renderer: Renderer) {
  const th = renderer.table?.theme;
  switch (e.kind) {
    case 'bumper':
      audio.sfx('bumper', e.value ?? 0);
      renderer.burst(e.x ?? 0, e.y ?? 0, th?.accent ?? '#fff', 8, 220);
      renderer.kick(0.25);
      renderer.spawnScore(e.x ?? 0, e.y ?? 0, e.value ?? 0, th?.accent3);
      break;
    case 'sling':
      audio.sfx('sling');
      renderer.burst(e.x ?? 0, e.y ?? 0, th?.accent2 ?? '#fff', 4, 160);
      renderer.kick(0.12);
      break;
    case 'target':
      audio.sfx('target');
      renderer.burst(e.x ?? 0, e.y ?? 0, th?.accent2 ?? '#fff', 10, 240);
      renderer.spawnScore(e.x ?? 0, e.y ?? 0, e.value ?? 0, th?.accent2);
      renderer.kick(0.2);
      break;
    case 'lane':
      audio.sfx('lane');
      renderer.spawnScore(e.x ?? 0, e.y ?? 0, e.value ?? 0, th?.accent3);
      break;
    case 'ramp':
      audio.sfx('ramp');
      renderer.burst(e.x ?? 0, e.y ?? 0, th?.accent ?? '#fff', 14, 280);
      renderer.spawnScore(e.x ?? 0, e.y ?? 0, e.value ?? 0, th?.accent);
      renderer.kick(0.3);
      break;
    case 'spin':
      audio.sfx('lane');
      renderer.spawnScore(e.x ?? 0, e.y ?? 0, e.value ?? 0, th?.accent3);
      break;
    case 'drain':
      audio.sfx('drain');
      renderer.kick(0.5);
      break;
    case 'save':
      audio.sfx('save');
      renderer.burst(e.x ?? 0, e.y ?? 0, th?.accent3 ?? '#fff', 16, 300);
      break;
    case 'launch':
      audio.sfx('launch');
      break;
    case 'extra':
      audio.sfx('extra');
      break;
    case 'gameover':
      audio.sfx('gameover');
      break;
    case 'mode':
      if (e.label) {
        audio.sfx('extra');
        renderer.spawnScore(460, 240, 0, th?.accent);
      }
      break;
  }
}
