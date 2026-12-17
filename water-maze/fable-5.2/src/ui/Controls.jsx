import { useState } from 'react';

const Icon = ({ d }) => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const I = {
  pour: 'M12 3c3.6 4.6 5.6 7.6 5.6 10.4A5.6 5.6 0 0 1 12 19a5.6 5.6 0 0 1-5.6-5.6C6.4 10.600 8.400 7.600 12 3z',
  walls: 'M4 20V4h16M10 20V10h10M16 20v-4h4',
  stir: 'M4 9c3-4 6 4 9 0s5-1 7 0M4 16c3-4 6 4 9 0s5-1 7 0',
  tap: 'M4 8h9a5 5 0 0 1 5 5v2h-4v-2a1 1 0 0 0-1-1H4M8 8V4M5 4h6M16 19v1.500',
  sound: 'M4 10v4h3.500L12 18V6L7.500 10H4zM16 9.500a4 4 0 0 1 0 5M18.500 7a7.500 7.500 0 0 1 0 10',
  mute: 'M4 10v4h3.500L12 18V6L7.500 10H4zM16 10l4 4M20 10l-4 4',
  more: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4',
};
const nf = new Intl.NumberFormat('en-US');

function Choice({ label, value, options, onChange }) {
  return (
    <fieldset>
      <legend>{label}</legend>
      <div className="seg">
        {options.map(([v, text]) => <button key={v} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
      </div>
    </fieldset>
  );
}

export default function Controls({ engine: e, film }) {
  const [open, setOpen] = useState(false);
  const n = e.sim?.stats.count ?? 0;
  const solved = e.solvedAt !== null && e.solvedAt !== undefined;
  const status = e.paused ? 'Paused'
    : e.phase === 'drop' || e.phase === 'flush' ? 'Walls down'
    : solved ? `Out in ${e.solvedAt.toFixed(1)} s`
    : n === 0 ? (film ? '' : e.tool === 'walls' ? 'Click a wall to open or close it' : 'Press and hold to pour')
    : `${Math.round(e.reached() * 100)}% of the maze reached`;
  const run = (fn) => () => { e.touched = true; fn(); };
  const tool = (id, text) => <button aria-pressed={e.tool === id} aria-label={text} title={text} onClick={run(() => e.setTool(id))}><Icon d={I[id]} /><span>{text}</span></button>;

  return (
    <div className={`bar${film ? ' film' : ''}`} style={{ '--row': e.sim ? `${100 / e.sim.N}vh` : '5vh' }}>
      {!film && (
        <div className="group" role="toolbar" aria-label="Tools">
          {tool('pour', 'Pour')}{tool('walls', 'Walls')}{tool('stir', 'Stir')}
          <button aria-pressed={e.tap} onClick={run(() => e.setTap(!e.tap))} aria-label="Tap" title="Open or close the tap (Space)"><Icon d={I.tap} /><span>{e.tap ? 'Tap open' : 'Open tap'}</span></button>
        </div>
      )}
      <output className="read">
        <b>{nf.format(n)}</b><span>particles</span><i>{status}</i>
      </output>
      {!film && (
        <div className="group">
          <button onClick={run(() => e.newMaze())} title="N">New maze</button>
          <button onClick={run(() => (e.phase === 'drop' ? e.flush() : e.dropWalls()))} title="D">{e.phase === 'drop' ? 'Drain' : 'Drop walls'}</button>
          <button className="icon" onClick={run(() => e.setVolume(e.volume > 0 ? 0 : 0.8))} aria-label={e.volume > 0 ? 'Mute' : 'Unmute'}><Icon d={e.volume > 0 ? I.sound : I.mute} /></button>
          <button className="icon" aria-expanded={open} aria-label="Settings" onClick={() => setOpen(!open)}><Icon d={I.more} /></button>
        </div>
      )}
      {open && !film && (
        <div className="panel" role="dialog" aria-label="Settings">
          <Choice label="Corridors" value={e.size} onChange={(v) => e.setSize(v)} options={[['small', 'Wide'], ['medium', 'Medium'], ['large', 'Narrow']]} />
          <Choice label="Particles per cell" value={e.detail} onChange={(v) => e.setDetail(v)} options={[['light', '4'], ['normal', '9'], ['heavy', '16']]} />
          <Choice label="Time" value={e.speed} onChange={(v) => e.setSpeed(v)} options={[[0.25, '¼×'], [0.5, '½×'], [1, '1×'], [1.5, '1½×']]} />
          <Choice label="Plays itself" value={e.auto} onChange={(v) => { e.auto = v; e.emit(); }} options={[[false, 'Off'], [true, 'On']]} />
          <dl>
            <div><dt>Frame rate</dt><dd>{Math.round(e.fps ?? 0)} fps</dd></div>
            <div><dt>Pressure grid</dt><dd>{e.sim.nx} × {e.sim.ny}</dd></div>
            <div><dt>Poured so far</dt><dd>{nf.format(e.sim.stats.emitted)}</dd></div>
          </dl>
          <p>Space opens the tap, N makes a new maze, D drops the walls, C clears the water, P pauses.</p>
        </div>
      )}
    </div>
  );
}
