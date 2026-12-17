import { useEffect, useReducer, useRef, useState } from 'react';
import { Engine } from './engine.js';
import Controls from './ui/Controls.jsx';

const params = new URLSearchParams(location.search);
const film = params.get('film') === '1';

export default function App() {
  const canvas = useRef(null);
  const [engine, setEngine] = useState(null);
  const [error, setError] = useState(null);
  const [, redraw] = useReducer((n) => n + 1, 0);

  useEffect(() => {
    const e = new Engine(canvas.current, { film, params });
    window.engine = e;
    let alive = true;
    const off = e.on(redraw);
    e.init().then(() => { if (alive) setEngine(e); }, (err) => { console.error(err); if (alive) setError(err.message); });
    if (film) e.audio.start();
    return () => { alive = false; off(); e.destroy(); };
  }, []);

  useEffect(() => {
    if (!engine) return;
    const key = (ev) => {
      if (ev.target.matches?.('input, select') || ev.metaKey || ev.ctrlKey || ev.altKey) return;
      const k = ev.key.toLowerCase();
      const act = {
        ' ': () => engine.setTap(!engine.tap), n: () => engine.newMaze(), c: () => engine.clearWater(), d: () => engine.dropWalls(),
        p: () => { engine.paused = !engine.paused; engine.emit(); }, 1: () => engine.setTool('pour'), 2: () => engine.setTool('walls'), 3: () => engine.setTool('stir'),
        m: () => engine.setVolume(engine.volume > 0 ? 0 : 0.8), a: () => { engine.auto = !engine.auto; engine.emit(); },
      }[k];
      if (act) { ev.preventDefault(); engine.touched = true; act(); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [engine]);

  const live = engine && !film;
  const cursor = film ? 'none' : engine?.tool === 'walls' ? (engine.hover ? 'pointer' : 'default') : 'crosshair';
  return (
    <main>
      <canvas
        ref={canvas}
        style={{ cursor }}
        onPointerDown={(e) => { if (!live) return; e.currentTarget.setPointerCapture(e.pointerId); engine.touched = true; engine.press(e.clientX, e.clientY); }}
        onPointerMove={(e) => live && engine.move(e.clientX, e.clientY)}
        onPointerUp={() => live && engine.release()}
        onPointerCancel={() => live && engine.release()}
        onPointerLeave={() => { if (live) { engine.pointer.over = false; engine.hover = null; } }}
      />
      {engine && <Controls engine={engine} film={film} />}
      {(error || engine?.ui.error) && (
        <div className="fault" role="alert"><h1>The water can’t run here</h1><p>{error || engine.ui.error}</p></div>
      )}
    </main>
  );
}
