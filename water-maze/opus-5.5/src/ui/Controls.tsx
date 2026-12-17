import type { Game, Snapshot, Tool } from '../engine/game.ts';
import { SIZES } from '../engine/maze.ts';

const TOOLS: { id: Tool; label: string; hint: string }[] = [
  { id: 'pour', label: 'Pour', hint: 'Hold to pour water (1)' },
  { id: 'ink', label: 'Ink', hint: 'Hold to pour red water (2)' },
  { id: 'stir', label: 'Stir', hint: 'Drag to push the water (3)' },
  { id: 'chisel', label: 'Chisel', hint: 'Drag to cut through the plaster (4)' },
];
const SPEEDS = [
  { id: 0.5, label: '½×', hint: 'Half speed' },
  { id: 1, label: '1×', hint: 'Real time' },
  { id: 2, label: '2×', hint: 'Double speed' },
];

function Choice<T extends string | number>(props: {
  label: string;
  value: T;
  items: { id: T; label: string; hint?: string }[];
  pick: (v: T) => void;
}) {
  return (
    <div className="choice" role="group" aria-label={props.label}>
      {props.items.map((i) => (
        <button key={i.id} title={i.hint} aria-pressed={i.id === props.value} onClick={() => props.pick(i.id)}>
          {i.label}
        </button>
      ))}
    </div>
  );
}

export function Controls({ game, s, shown }: { game: Game; s: Snapshot; shown: boolean }) {
  return (
    <nav className={shown ? 'controls' : 'controls away'} aria-label="Controls" onClick={(e) => (e.target as HTMLElement).blur?.()}>
      <div className="row">
        <button className="btn strong" title="Space" onClick={() => game.setTap(!s.tap)}>
          {s.tap ? 'Close the tap' : 'Open the tap'}
        </button>
        <button className="btn" title="Drain this maze and start over (E)" onClick={game.empty} disabled={s.phase === 'ready'}>
          Empty
        </button>
        <button className="btn" title="N" onClick={() => game.newMaze()}>
          New maze
        </button>
        <button className="btn" title="P" onClick={() => game.setPaused(!s.paused)}>
          {s.paused ? 'Resume' : 'Pause'}
        </button>
        <button className="btn" title="M" onClick={() => game.setSound(!s.sound)}>
          {s.sound ? 'Mute' : 'Unmute'}
        </button>
      </div>
      <div className="row">
        <Choice label="Tool" value={s.tool} items={TOOLS} pick={game.setTool} />
        <Choice label="Speed" value={s.speed} items={SPEEDS} pick={game.setSpeed} />
        <Choice label="Maze size" value={s.size} items={SIZES.map((z) => ({ id: z.id, label: z.label, hint: `${z.cw - 2} by ${z.ch - 3} halls` }))} pick={(id) => game.newMaze(id)} />
        {s.zoomed && (
          <button className="btn" title="0" onClick={game.resetView}>
            Whole maze
          </button>
        )}
      </div>
      <p className="fine">
        {Math.round(s.fps)} frames/s, {s.stepsPerFrame} water steps each. Scroll to zoom, right-drag to move.
      </p>
    </nav>
  );
}
