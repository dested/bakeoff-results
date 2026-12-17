import { useEffect, useRef, useState, useCallback } from 'react';
import { PinballGame, DEFAULT_TABLE } from './game';
import { Renderer } from './render';
import { audio } from './audio';

const table = DEFAULT_TABLE;

export default function App() {
  const [mode, setMode] = useState<'menu' | 'play' | 'gameover'>('menu');
  const [score, setScore] = useState(0);
  const [ballTxt, setBallTxt] = useState('');
  const [charge, setCharge] = useState(0);
  const film = typeof window !== 'undefined' && window.location.search.includes('film=1');
  const canvasRef = useRef<HTMLCanvasElement>(null!);
  const gameRef = useRef<PinballGame | null>(null);
  const rendRef = useRef<Renderer | null>(null);
  const rafRef = useRef<number>(0);
  const lastRef = useRef(performance.now());
  const accRef = useRef(0);
  const spawnPendingRef = useRef(false);

  const renderer = useCallback(() => {
    const g = gameRef.current!;
    const r = rendRef.current!;
    const alpha = accRef.current / (1 / 60);
    r.clear();
    r.drawWorld(g.world, table, alpha, film);
    if (film) {
      r.ctx.save();
      r.ctx.translate(r.ox, r.oy);
      r.ctx.scale(r.scale, r.scale);
      r.ctx.fillStyle = '#fff';
      r.ctx.font = 'bold 20px monospace';
      r.ctx.fillText(`SCORE ${g.score}`, 30, 40);
      r.ctx.restore();
    }
  }, [film]);

  const loop = useCallback(() => {
    try {
      loopStep();
    } catch (e) {
      console.error('loop error', e);
      rafRef.current = requestAnimationFrame(loop);
    }
  }, [film, renderer]);

  const loopStep = useCallback(() => {
    const g = gameRef.current!;
    if (!g) { rafRef.current = requestAnimationFrame(loop); return; }
    const now = performance.now();
    const frameTime = Math.min(now - lastRef.current, 80) / 1000;
    lastRef.current = now;
    accRef.current += frameTime;
    const dt = 1 / 60;
    let steps = 0;
    while (accRef.current >= dt && steps++ < 6) {
      g.step();
      accRef.current -= dt;
    }
    for (const e of g.takeEvents()) {
      if (e.kind === 'flipper') audio.play('flipper');
      if (e.kind === 'drain') audio.play('drain');
      if (e.kind === 'hit') {
        audio.play(e.sound);
        const b = g.ball;
        if (b) rendRef.current?.spawnParticles(b.pos.x, b.pos.y, e.sound === 'bumper' ? '#ffd166' : '#7aa2ff', e.sound === 'bumper' ? 14 : 6);
      }
    }
    setScore(g.score);
    if (g.ball) setBallTxt(`${Math.min(g.ballsTotal, g.ballsPlayed + 1)} / ${g.ballsTotal}`);
    else setBallTxt(`${g.ballsPlayed} / ${g.ballsTotal}`);
    setCharge(g.launchCharge);
    if (g.readySpawn && !spawnPendingRef.current) {
      spawnPendingRef.current = true;
      setTimeout(() => { spawnPendingRef.current = false; if (!g.over) g.spawnBall(); }, 700);
    }
    if (g.over) {
      if (film) {
        setScore(0);
        g.reset();
        g.auto = true;
        g.spawnBall();
      } else {
        setMode('gameover');
      }
    }
    renderer();
    rafRef.current = requestAnimationFrame(loop);
  }, [film, renderer]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const r = new Renderer(canvas);
    r.resize();
    rendRef.current = r;
    const seed = Date.now() & 0x7fffffff;
    gameRef.current = new PinballGame(table, seed, { headless: false, balls: 3 });
    window.addEventListener('resize', () => r.resize());
    if (film) {
      audio.start();
      setMode('play');
      const g = gameRef.current!;
      g.auto = true;
      g.spawnBall();
      rafRef.current = requestAnimationFrame(loop);
      (window as any).__pb_debug = () => {
        if (!g) return { noGame: true };
        const b = g.ball;
        if (!b) return { noBall: true, auto: g.auto, over: g.over, score: g.score };
        return { score: g.score, x: Math.round(b.pos.x), y: Math.round(b.pos.y), vx: Math.round(b.vel.x), vy: Math.round(b.vel.y), active: b.active, over: g.over, bp: g.ballsPlayed, auto: g.auto };
      };
    }
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', () => r.resize());
    };
  }, [film]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const g = gameRef.current!;
      if (!g || mode !== 'play') return;
      if (e.key === 'ArrowLeft') g.setFlipper('left', true);
      if (e.key === 'ArrowRight') g.setFlipper('right', true);
      if (e.key === ' ') { e.preventDefault(); if (g.ball && !g.ball.launched && g.ball.active) g.beginCharge(); }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      const g = gameRef.current!;
      if (!g) return;
      if (e.key === 'ArrowLeft') g.setFlipper('left', false);
      if (e.key === 'ArrowRight') g.setFlipper('right', false);
      if (e.key === ' ') { e.preventDefault(); g.releaseCharge(); }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => { window.removeEventListener('keydown', onKeyDown); window.removeEventListener('keyup', onKeyUp); };
  }, [mode]);

  useEffect(() => {
    if (mode === 'play' && !rafRef.current) {
      lastRef.current = performance.now();
      accRef.current = 0;
      rafRef.current = requestAnimationFrame(loop);
    }
  }, [mode, loop]);

  const startGame = () => {
    audio.start();
    const g = gameRef.current!;
    g.reset();
    g.auto = film;
    g.spawnBall();
    setMode('play');
    setScore(0);
    setBallTxt(`1 / ${g.ballsTotal}`);
    if (!rafRef.current) {
      lastRef.current = performance.now();
      accRef.current = 0;
      rafRef.current = requestAnimationFrame(loop);
    }
  };

  if (film) {
    return (
      <div className="fixed inset-0 bg-black" onClick={() => audio.start()}>
        <canvas ref={canvasRef} className="block w-full h-full" />
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-[#0a0b10] text-white">
      <canvas ref={canvasRef} className="block mx-auto mt-6" style={{ maxWidth: 720, maxHeight: '88vh' }} />
      <div className="absolute top-6 left-6 text-xs text-slate-400">
        &larr; &rarr; flippers &nbsp;|&nbsp; hold space to charge, release to launch
      </div>
      <div className="absolute top-6 right-6 text-right">
        <div className="text-3xl font-bold tracking-tighter">{score}</div>
        <div className="text-sm text-slate-400">BALL {ballTxt}</div>
        <div className="text-xs text-slate-500 mt-1">CHARGE {[0, 0.25, 0.5, 0.75, 1].includes(Math.round(charge * 4) / 4) ? Math.round(charge * 100) + '%' : ''}</div>
      </div>
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-xs text-slate-500">
        JSON-configurable &middot; deterministic physics &middot; {film ? 'attract mode' : 'play'}
      </div>
      {mode === 'menu' && (
        <div className="fixed inset-0 flex flex-col items-center justify-center">
          <h1 className="text-5xl font-bold mb-2 tracking-tighter drop-shadow">PINBALL</h1>
          <p className="text-slate-400 text-sm mb-6">Deterministic 2D pinball &middot; configurable JSON tables</p>
          <button onClick={startGame} className="px-6 py-3 rounded border border-white text-xl hover:bg-white hover:text-black transition">Start Game</button>
        </div>
      )}
      {mode === 'gameover' && (
        <div className="fixed inset-0 flex flex-col items-center justify-center bg-black/80 backdrop-blur z-10">
          <h2 className="text-4xl font-bold mb-2">Game Over</h2>
          <p className="text-slate-300 mb-6">Final score: <span className="font-bold">{score}</span></p>
          <button onClick={startGame} className="px-6 py-3 rounded border border-white text-lg hover:bg-white hover:text-black transition">Play Again</button>
        </div>
      )}
    </div>
  );
}
