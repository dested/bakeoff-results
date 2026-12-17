import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Game, type Snapshot } from '../engine/game.ts';
import { Controls } from './Controls.tsx';
import { Readout } from './Readout.tsx';

const q = new URLSearchParams(location.search);
const film = q.get('film') === '1';
const options = {
  film,
  size: q.get('size') ?? undefined,
  // the film's maze: solved after about 25 s, traced in red after about 39
  seed: q.has('seed') ? Number(q.get('seed')) || 1 : film ? 4 : undefined,
};

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<Game | null>(null);

  useEffect(() => {
    const g = new Game(canvas.current!, options);
    setGame(g);
    const onResize = () => g.resize();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      g.destroy();
    };
  }, []);

  useEffect(() => {
    const c = canvas.current;
    if (!game || !c) return;
    // React attaches wheel listeners as passive; zooming needs to stop the page scroll
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      game.wheel(e);
    };
    c.addEventListener('wheel', wheel, { passive: false });
    return () => c.removeEventListener('wheel', wheel);
  }, [game]);

  return (
    <main>
      <canvas
        ref={canvas}
        aria-label="Maze filled with simulated water. Hold the pointer to pour."
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          game?.pointer('down', e);
        }}
        onPointerMove={(e) => game?.pointer('move', e)}
        onPointerUp={(e) => game?.pointer('up', e)}
        onPointerCancel={(e) => game?.pointer('leave', e)}
        onPointerLeave={(e) => game?.pointer('leave', e)}
        onContextMenu={(e) => e.preventDefault()}
      />
      {game && <Overlay game={game} />}
    </main>
  );
}

function Overlay({ game }: { game: Game }) {
  const s = useSyncExternalStore(game.subscribe, game.getSnapshot);
  const awake = useAwake(s);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const now = game.getSnapshot();
      const actions: Record<string, () => void> = {
        ' ': () => game.setTap(!now.tap),
        n: () => game.newMaze(),
        e: () => game.empty(),
        p: () => game.setPaused(!now.paused),
        m: () => game.setSound(!now.sound),
        h: () => setHidden((v) => !v),
        '0': () => game.resetView(),
        '1': () => game.setTool('pour'),
        '2': () => game.setTool('ink'),
        '3': () => game.setTool('stir'),
        '4': () => game.setTool('chisel'),
      };
      const act = actions[e.key.toLowerCase()];
      if (!act) return;
      e.preventDefault();
      act();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [game]);

  if (s.status === 'unsupported' || s.status === 'lost') return <Trouble lost={s.status === 'lost'} />;
  if (hidden) return null;
  return (
    <>
      <Readout s={s} />
      <Controls game={game} s={s} shown={awake && s.status === 'running'} />
    </>
  );
}

/** Controls step aside while the water runs and nobody is touching anything. */
function useAwake(s: Snapshot) {
  const [awake, setAwake] = useState(!film);
  useEffect(() => {
    let t = 0;
    const wake = () => {
      setAwake(true);
      clearTimeout(t);
      t = window.setTimeout(() => setAwake(false), 4000);
    };
    window.addEventListener('pointermove', wake);
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    return () => {
      clearTimeout(t);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('pointerdown', wake);
      window.removeEventListener('keydown', wake);
    };
  }, []);
  return awake || s.phase === 'ready' || s.paused;
}

function Trouble({ lost }: { lost: boolean }) {
  return (
    <section className="trouble" role="alert">
      <h1>{lost ? 'The graphics card let go' : 'This needs WebGPU'}</h1>
      <p>
        {lost
          ? 'The browser reset the graphics device, usually because it ran out of memory. Reload to start again, or pick a smaller maze.'
          : 'Every drop is simulated on the graphics card through WebGPU. Open this page in a current desktop Chrome or Edge with hardware acceleration switched on.'}
      </p>
      <button className="btn strong" onClick={() => location.reload()}>
        Reload
      </button>
    </section>
  );
}
