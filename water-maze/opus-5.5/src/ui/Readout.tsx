import type { Snapshot } from '../engine/game.ts';

const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const num = (n: number) => Math.round(n).toLocaleString('en-US');

export function Readout({ s }: { s: Snapshot }) {
  const solved = s.phase === 'solved' || s.phase === 'traced';
  return (
    <header className="readout">
      <h1>Headwater</h1>
      {s.status === 'loading' ? (
        <p>Setting the plaster</p>
      ) : s.phase === 'ready' ? (
        <p>Hold the mouse anywhere to pour, or open the tap. The water finds the way out.</p>
      ) : (
        <dl>
          <div className="wide">
            <dt>particles</dt>
            <dd>{num(s.particles)}</dd>
          </div>
          <div>
            <dt>halls flooded</dt>
            <dd>
              {s.cellsWet}
              <small> / {s.cellsTotal}</small>
            </dd>
          </div>
          <div className={solved ? 'won' : undefined}>
            <dt>{solved ? 'way out found' : 'searching'}</dt>
            <dd>{clock(solved ? s.solvedAt : s.time)}</dd>
          </div>
        </dl>
      )}
    </header>
  );
}
