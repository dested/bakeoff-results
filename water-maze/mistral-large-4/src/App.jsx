import React, { useEffect, useRef, useState } from 'react';
import { FluidSim } from './sim.js';
import { AudioEngine } from './audio.js';

const P = new URLSearchParams(location.search);
const FILM = P.get('film') === '1';
const DEBUG = P.get('debug') === '1';
const fmt = (n) => (n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : Math.round(n / 1e3) + 'k');

// film mode cycles through maze sizes so several mazes get solved in 60 s
const FILM_MAZES = [[15, 9], [12, 7], [18, 10], [11, 7], [16, 9], [13, 8]];

export default function App() {
  const canvasRef = useRef(null);
  const simRef = useRef(null);
  const audioRef = useRef(null);
  const statsRef = useRef({ fps: 0, flow: 0 });
  const filmIdx = useRef(0);

  const [fps, setFps] = useState(0);
  const [flow, setFlow] = useState(0);
  const [solved, setSolved] = useState(false);
  const [mazeInfo, setMazeInfo] = useState(null);
  const [paused, setPaused] = useState(false);
  const [pcount, setPcount] = useState(() => parseInt(P.get('particles') || '3000000', 10));
  const [quality, setQuality] = useState(P.get('quality') || '0.5');
  const [title, setTitle] = useState(FILM);
  const [flash, setFlash] = useState(false);

  useEffect(() => {
    if (FILM) document.body.classList.add('film');
    const audio = new AudioEngine();
    audioRef.current = audio;
    audio.start();

    const seed0 = parseInt(P.get('seed') || '0', 10) || ((Math.random() * 1e9) | 0);
    const mc = P.get('maze');
    const [c0, r0] = mc ? mc.split('x').map(Number) : FILM ? FILM_MAZES[0] : [21, 13];

    const sim = new FluidSim(canvasRef.current, {
      particles: parseInt(P.get('particles') || '3000000', 10),
      quality: parseFloat(P.get('quality') || '0.5'),
      warp: parseInt(P.get('warp') || '1', 10),
      noRender: P.get('norender') === '1',
      seed: seed0, cols: c0, rows: r0,
      onMaze: (m) => { setMazeInfo(m); setSolved(false); setFlash(false); },
      onSolved: () => {
        setSolved(true);
        setFlash(true);
        setTimeout(() => setFlash(false), 3300);
        audio.chime();
        if (FILM) {
          setTimeout(() => {
            filmIdx.current = (filmIdx.current + 1) % FILM_MAZES.length;
            const [c, r] = FILM_MAZES[filmIdx.current];
            sim.newMaze((Math.random() * 1e9) | 0, c, r);
          }, 4300);
        }
      },
      onFrame: (s) => {
        statsRef.current = s;
        audio.setFlow(Math.min(1, s.flow / (sim.particles * 0.01)) + (sim.running ? 0.12 : 0));
      },
    });
    simRef.current = sim;
    window.__sim = sim;

    if (FILM) setTimeout(() => setTitle(false), 7200);
    const hudTimer = setInterval(() => {
      setFps(statsRef.current.fps);
      setFlow(statsRef.current.flow);
    }, 250);
    const onResize = () => sim.resize();
    window.addEventListener('resize', onResize);
    return () => { clearInterval(hudTimer); window.removeEventListener('resize', onResize); };
  }, []);

  const canvasPos = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  const onPointerDown = (e) => {
    audioRef.current && audioRef.current.start();
    const [x, y] = canvasPos(e);
    simRef.current.setPointer(x, y, true);
    canvasRef.current.setPointerCapture && canvasRef.current.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e) => {
    if (e.buttons) { const [x, y] = canvasPos(e); simRef.current.setPointer(x, y, true); }
  };
  const onPointerUp = (e) => {
    const [x, y] = canvasPos(e);
    simRef.current.setPointer(x, y, false);
  };

  const newMaze = () => {
    const sim = simRef.current;
    const sizes = [[21, 13], [17, 10], [25, 14], [14, 9], [29, 15]];
    const [c, r] = sizes[(Math.random() * sizes.length) | 0];
    sim.newMaze((Math.random() * 1e9) | 0, c, r);
  };
  const togglePause = () => {
    const sim = simRef.current;
    sim.running = !sim.running;
    setPaused(!sim.running);
  };
  const changeParticles = (e) => {
    const n = parseInt(e.target.value, 10);
    setPcount(n);
    simRef.current.setParticles(n);
  };
  const changeQuality = (e) => {
    const q = e.target.value;
    setQuality(q);
    const map = { '1': [1, 72], '0.5': [0.5, 48], '0.35': [0.35, 32] };
    const [s, j] = map[q] || map['0.5'];
    simRef.current.setQuality(s, j);
  };

  const sim = simRef.current;
  const dbg = DEBUG && sim ? `flow=${flow.toFixed(2)} acc=${sim.solveAcc.toFixed(1)}` : '';

  return (
    <div className="app">
      <canvas
        ref={canvasRef}
        className="gl"
        onPointerDown={FILM ? undefined : onPointerDown}
        onPointerMove={FILM ? undefined : onPointerMove}
        onPointerUp={FILM ? undefined : onPointerUp}
      />

      {FILM ? (
        <div className="film-hud">
          <b>MAZE//FLOW</b> &nbsp;{fmt(pcount)} PARTICLES &nbsp;{Math.round(fps)} FPS
          &nbsp;{mazeInfo ? `${mazeInfo.cols}x${mazeInfo.rows}` : ''}
          &nbsp;<span className={solved ? 'solved' : ''}>{solved ? 'SOLVED' : 'POURING'}</span>
          {DEBUG ? ` ${dbg}` : ''}
        </div>
      ) : (
        <>
          <div className="hud">
            <h1>MAZE<span>//</span>FLOW</h1>
            <div className="stats">
              {fmt(pcount)} water particles &nbsp;·&nbsp; {Math.round(fps)} fps
              {mazeInfo ? ` · maze ${mazeInfo.cols}x${mazeInfo.rows}` : ''}
              <br />
              <span className={'status' + (solved ? ' solved' : '')}>
                {paused ? 'PAUSED' : solved ? 'SOLVED — WATER FOUND THE PATH' : 'POURING'}
              </span>
              {DEBUG ? ` ${dbg}` : ''}
            </div>
          </div>
          <div className="controls">
            <button onClick={newMaze}>NEW MAZE</button>
            <button onClick={togglePause}>{paused ? 'RESUME' : 'PAUSE'}</button>
            <select value={String(pcount)} onChange={changeParticles}>
              <option value="1000000">1M particles</option>
              <option value="2000000">2M particles</option>
              <option value="3000000">3M particles</option>
              <option value="4000000">4M particles</option>
            </select>
            <select value={quality} onChange={changeQuality}>
              <option value="1">quality: ultra</option>
              <option value="0.5">quality: high</option>
              <option value="0.35">quality: fast</option>
            </select>
          </div>
          <div className="hint">water pours in from the top spout — click &amp; drag anywhere to pour there — it finds the only way out</div>
        </>
      )}

      {FILM && title && (
        <div className="film-title">
          <h1>MAZE<span>//</span>FLOW</h1>
          <p>3,000,000 WATER PARTICLES · ONE PERFECT MAZE · ONE WAY OUT</p>
        </div>
      )}
      {flash && (
        <div className="solved-flash">
          <div className="big">SOLVED</div>
          <div className="small">THE WATER FOUND THE PATH</div>
        </div>
      )}
    </div>
  );
}
