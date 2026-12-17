import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { audio } from './audio/audio';
import { allTables, getTable, loadCustomTables, normalize, saveCustomTables } from './engine/catalog';
import { seedFrom } from './engine/rng';
import type { Controller, TableCfg } from './engine/types';
import { GameHost, installPinball } from './pinball';

const params = new URLSearchParams(window.location.search);
const FILM = params.get('film') === '1';

interface Stats {
  score: number; drained: number; escaped: number; seconds: number;
  multiplier: number; combo: number; bestCombo: number; hits: number;
  served: number; balls: number; over: boolean; ballsInPlay: number;
}

const EMPTY: Stats = {
  score: 0, drained: 0, escaped: 0, seconds: 0, multiplier: 1, combo: 0,
  bestCombo: 0, hits: 0, served: 0, balls: 3, over: false, ballsInPlay: 0,
};

function Chip({ active, children, onClick, title }: { active?: boolean; children: React.ReactNode; onClick: () => void; title?: string }) {
  return (
    <button title={title} onClick={onClick}
      className={`px-2.5 py-1.5 text-[10px] font-bold tracking-[0.14em] uppercase border rounded-sm transition-all duration-150 whitespace-nowrap ${
        active ? 'border-[var(--accent)] text-[#04060e] bg-[var(--accent)] shadow-[0_0_18px_var(--accent)]'
               : 'border-[var(--wall)] text-[var(--dim)] hover:border-[var(--accent)] hover:text-[var(--accent)]'}`}>
      {children}
    </button>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="text-[9px] tracking-[0.28em] uppercase text-[var(--dim)] mb-1">{children}</div>;
}

function Card({ title, children, className = '' }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`border border-[var(--wall)]/60 bg-[var(--bg2)]/40 rounded-sm p-3 ${className}`}>
      {title && <div className="text-[9px] tracking-[0.28em] uppercase text-[var(--accent)] mb-2 flex items-center gap-2">
        <span className="inline-block w-1.5 h-1.5 bg-[var(--accent)] rounded-full" />{title}</div>}
      {children}
    </div>
  );
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<GameHost | null>(null);
  const [stats, setStats] = useState<Stats>(EMPTY);
  const [tableId, setTableId] = useState(params.get('table') || allTables()[0].id);
  const [customs, setCustoms] = useState<TableCfg[]>(() => loadCustomTables());
  const [seed, setSeed] = useState(params.get('seed') || '42');
  const [auto, setAuto] = useState(FILM);
  const [sound, setSound] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [json, setJson] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const lastStats = useRef(0);

  const cfg = useMemo(() => getTable(tableId, customs), [tableId, customs]);
  const tables = useMemo(() => allTables(), [customs]);

  const style = useMemo(() => ({
    '--bg': cfg.theme.bg, '--bg2': cfg.theme.bg2, '--wall': cfg.theme.wall,
    '--accent': cfg.theme.accent, '--accent2': cfg.theme.accent2, '--hot': cfg.theme.hot,
    '--text': cfg.theme.text,
    '--dim': cfg.theme.wall,
  }) as React.CSSProperties, [cfg]);

  useEffect(() => { setJson(JSON.stringify(cfg, null, 2)); setErr(''); }, [cfg]);

  useEffect(() => {
    if (!canvasRef.current) return;
    const host = new GameHost(canvasRef.current, {
      film: FILM,
      controller: FILM ? 'ai' : 'human',
      seed: seedFrom(params.get('seed') || '42'),
      tableId,
      onTableChange: (t) => { setTableId(t.id); setStats(EMPTY); },
      onStats: (sim) => {
        const now = performance.now();
        if (now - lastStats.current < 90 && !sim.over) return;
        lastStats.current = now;
        setStats({
          score: sim.score, drained: sim.drained, escaped: sim.escaped,
          seconds: sim.time, multiplier: sim.multiplier, combo: sim.combo,
          bestCombo: sim.bestCombo, hits: sim.hits, served: sim.served,
          balls: sim.totalBalls, over: sim.over, ballsInPlay: sim.balls.length,
        });
      },
    });
    hostRef.current = host;
    installPinball(host);
    host.start();
    return () => { host.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const restart = useCallback((s: number | string = seed, controller: Controller = auto ? 'ai' : 'human') => {
    const h = hostRef.current;
    if (!h) return;
    h.newGame(s, h.balls, controller);
    setStats(EMPTY);
  }, [seed, auto]);

  const selectTable = useCallback((id: string, explicit?: TableCfg) => {
    setTableId(id);
    const t = explicit ?? getTable(id, customs);
    hostRef.current?.setTable(t, seedFrom(seed), auto ? 'ai' : 'human');
    setStats(EMPTY);
    setMsg(`LOADED ${t.name}`);
    setTimeout(() => setMsg(''), 2200);
  }, [customs, seed, auto]);

  const toggleAuto = useCallback(() => {
    const next = !auto;
    setAuto(next);
    const h = hostRef.current;
    if (h) h.sim.controller = next ? 'ai' : 'human';
  }, [auto]);

  const toggleSound = useCallback(() => {
    setSound(v => { audio.setEnabled(!v); return !v; });
  }, []);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const h = hostRef.current;
      if (!h) return;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') { h.sim.input.left = true; e.preventDefault(); }
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') { h.sim.input.right = true; e.preventDefault(); }
      if (e.key === ' ' || e.key.toLowerCase() === 'r') { e.preventDefault(); restart(); }
      if (e.key.toLowerCase() === 'p') toggleAuto();
      if (e.key.toLowerCase() === 'm') toggleSound();
    };
    const up = (e: KeyboardEvent) => {
      const h = hostRef.current;
      if (!h) return;
      if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') h.sim.input.left = false;
      if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') h.sim.input.right = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [restart, toggleAuto, toggleSound]);

  const applyJson = () => {
    try {
      const t = normalize(JSON.parse(json));
      const existing = loadCustomTables().filter(c => c.id !== t.id);
      const next = [...existing, t];
      saveCustomTables(next);
      setCustoms(next);
      setErr('');
      setMsg(`SAVED CUSTOM TABLE ${t.id}`);
      selectTable(t.id, t);
      setTimeout(() => setMsg(''), 2600);
    } catch (e) { setErr(String(e instanceof Error ? e.message : e)); }
  };

  const scoreStr = stats.score.toLocaleString('en-US').padStart(9, '0');
  const ballDots = Array.from({ length: stats.balls }, (_, i) => i < Math.max(0, stats.balls - stats.drained));

  return (
    <div style={style} className="relative flex h-full w-full overflow-hidden bg-[var(--bg)] text-[var(--text)] select-none">
      <div className="pointer-events-none absolute inset-0 z-30 opacity-[0.06] scanline"
           style={{ background: 'linear-gradient(transparent 0%, var(--accent) 50%, transparent 100%)', height: '18%' }} />

      {/* LEFT */}
      <aside className="hidden md:flex flex-col w-[24%] min-w-[280px] max-w-[420px] h-full border-r border-[var(--wall)]/50 p-5 gap-4 panel-scroll overflow-y-auto z-10"
             style={{ background: 'linear-gradient(160deg, var(--bg2), var(--bg) 70%)' }}>
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2 h-2 rounded-full bg-[var(--accent)] pulse" />
            <span className="text-[9px] tracking-[0.3em] text-[var(--dim)] uppercase">Pinball Lab / v1.0</span>
          </div>
          <h1 className="text-[clamp(20px,2.1vw,34px)] font-black leading-[0.95] tracking-tight"
              style={{ color: 'var(--accent)', textShadow: '0 0 26px var(--accent)' }}>
            NEON<br />PINBALL
          </h1>
          <div className="mt-2 text-[9px] tracking-[0.22em] text-[var(--dim)] uppercase">
            2D canvas · 360Hz fixed step · deterministic
          </div>
        </div>

        <Card title="Score" className="!bg-black/30">
          <div className="text-[clamp(22px,2.7vw,42px)] font-black tabular-nums tracking-tight leading-none"
               style={{ color: 'var(--text)', textShadow: '0 0 22px var(--accent)' }}>{scoreStr}</div>
          <div className="flex gap-4 mt-3">
            <div><Label>Ball</Label><div className="text-lg font-bold">{Math.min(stats.served, stats.balls)}<span className="text-[var(--dim)] text-sm">/{stats.balls}</span></div></div>
            <div><Label>Multiplier</Label><div className="text-lg font-bold" style={{ color: stats.multiplier > 1 ? 'var(--hot)' : 'var(--text)' }}>×{stats.multiplier}</div></div>
            <div><Label>Combo</Label><div className="text-lg font-bold" style={{ color: 'var(--accent2)' }}>{stats.combo}</div></div>
          </div>
          <div className="flex gap-1.5 mt-3">
            {ballDots.map((on, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${on ? 'bg-[var(--accent)]' : 'bg-[var(--wall)]/60'}`}
              style={on ? { boxShadow: '0 0 10px var(--accent)' } : {}} />)}
          </div>
        </Card>

        <Card title="Tables">
          <div className="flex flex-col gap-1.5">
            {tables.map(t => (
              <button key={t.id} onClick={() => selectTable(t.id)}
                className={`text-left px-2.5 py-2 rounded-sm border transition-all ${
                  t.id === tableId ? 'border-[var(--accent)] bg-[var(--accent)]/10' : 'border-transparent hover:border-[var(--wall)]'}`}>
                <div className="text-[11px] font-bold tracking-[0.12em]" style={{ color: t.id === tableId ? 'var(--accent)' : 'var(--text)' }}>{t.name}</div>
                <div className="text-[8px] tracking-[0.12em] text-[var(--dim)] mt-0.5 truncate">{t.subtitle}</div>
              </button>
            ))}
          </div>
        </Card>

        <Card title="Session">
          <Label>Seed</Label>
          <div className="flex gap-2">
            <input value={seed} onChange={e => setSeed(e.target.value)}
              className="min-w-0 flex-1 bg-black/40 border border-[var(--wall)]/70 rounded-sm px-2 py-1.5 text-xs outline-none focus:border-[var(--accent)]" />
            <Chip onClick={() => restart(seedFrom(seed))}>New game</Chip>
          </div>
          <div className="flex flex-wrap gap-1.5 mt-3">
            <Chip active={auto} onClick={toggleAuto}>Autoplay {auto ? 'ON' : 'OFF'}</Chip>
            <Chip active={sound} onClick={toggleSound}>Sound {sound ? 'ON' : 'OFF'}</Chip>
          </div>
          <div className="mt-3 text-[9px] leading-relaxed text-[var(--dim)] tracking-wide">
            ← / A &nbsp;→ / D&nbsp; flippers · SPACE / R new game · P autoplay · M mute
          </div>
        </Card>

        <div className="mt-auto pt-2 text-[8px] tracking-[0.2em] text-[var(--wall)] uppercase">
          {FILM ? 'FILM MODE · GOOD PLAYER AI' : 'CONFIG-DRIVEN · NO ASSETS · OFFLINE'}
        </div>
      </aside>

      {/* CENTER */}
      <main className="relative flex-1 h-full min-w-[320px] flex items-center justify-center overflow-hidden">
        <div className="absolute inset-0 pointer-events-none" style={{ background: 'radial-gradient(ellipse at center, var(--bg2) 0%, var(--bg) 75%)' }} />
        <div className="absolute left-2 right-2 top-3 flex justify-between text-[8px] tracking-[0.3em] text-[var(--dim)] uppercase pointer-events-none z-10">
          <span>{cfg.name}</span>
          <span>{auto ? 'AI PLAYING' : 'YOU ARE PLAYING'} · {stats.seconds.toFixed(1)}s</span>
        </div>
        <div className="relative h-full flex items-center justify-center" style={{ width: 'min(74vh, 740px)' }}>
          <canvas ref={canvasRef} className="block" />
          <div className="absolute inset-0 pointer-events-none border-x border-[var(--wall)]/30"
               style={{ boxShadow: 'inset 0 0 90px rgba(0,0,0,0.75)' }} />
        </div>
        {msg && <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 px-4 py-2 text-[10px] tracking-[0.2em] border border-[var(--accent)] bg-black/80 text-[var(--accent)]">{msg}</div>}
      </main>

      {/* RIGHT */}
      <aside className="hidden lg:flex flex-col w-[25%] min-w-[300px] max-w-[440px] h-full border-l border-[var(--wall)]/50 p-5 gap-4 panel-scroll overflow-y-auto z-10"
             style={{ background: 'linear-gradient(200deg, var(--bg2), var(--bg) 70%)' }}>
        <div>
          <div className="text-[9px] tracking-[0.3em] text-[var(--dim)] uppercase">Now playing</div>
          <div className="text-xl font-black tracking-tight mt-1" style={{ color: 'var(--accent)', textShadow: '0 0 18px var(--accent)' }}>{cfg.name}</div>
          <div className="text-[9px] tracking-[0.16em] text-[var(--dim)] mt-1">{cfg.subtitle}</div>
        </div>

        <Card title="Live telemetry">
          <div className="grid grid-cols-2 gap-y-2 gap-x-3 text-[10px]">
            {[
              ['SCORE', stats.score.toLocaleString('en-US')],
              ['DRAINED', String(stats.drained)],
              ['ESCAPED', String(stats.escaped)],
              ['SECONDS', stats.seconds.toFixed(2)],
              ['HITS', String(stats.hits)],
              ['BEST COMBO', String(stats.bestCombo)],
              ['BALLS IN PLAY', String(stats.ballsInPlay)],
              ['CONTROLLER', auto ? 'AI' : 'HUMAN'],
              ['TABLE ID', cfg.id],
              ['SEED', String(seed)],
            ].map(([k, v]) => (
              <div key={k} className="border-b border-[var(--wall)]/30 pb-1">
                <div className="text-[8px] tracking-[0.2em] text-[var(--dim)]">{k}</div>
                <div className="font-bold truncate" style={{ color: k === 'ESCAPED' ? (stats.escaped ? '#ff5566' : 'var(--accent)') : 'var(--text)' }}>{v}</div>
              </div>
            ))}
          </div>
        </Card>

        <Card title="Table spec">
          <div className="grid grid-cols-2 gap-y-1.5 text-[10px]">
            {[
              ['WALLS', cfg.walls.length], ['BUMPERS', cfg.bumpers.length],
              ['WELLS', (cfg.wells || []).length], ['ZONES', cfg.zones.length],
              ['FLIPPERS', cfg.flippers.length], ['GRAVITY', cfg.gravity],
              ['BALL R', cfg.ballRadius], ['MAX SPEED', cfg.maxSpeed],
            ].map(([k, v]) => <div key={String(k)} className="flex justify-between border-b border-[var(--wall)]/30 pb-1">
              <span className="text-[8px] tracking-[0.16em] text-[var(--dim)]">{k}</span><span className="font-bold">{v}</span></div>)}
          </div>
          {cfg.notes && <div className="mt-3 text-[9px] leading-relaxed text-[var(--dim)]">{cfg.notes}</div>}
        </Card>

        <Card title="Table JSON / configurator">
          <div className="text-[9px] leading-relaxed text-[var(--dim)] mb-2">
            Every wall, bumper, flipper, well and zone is data. Edit the JSON and apply it — or ask for a new table and it arrives as one more JSON file.
          </div>
          <div className="flex gap-1.5 flex-wrap">
            <Chip active={editorOpen} onClick={() => setEditorOpen(v => !v)}>{editorOpen ? 'Close editor' : 'Open editor'}</Chip>
            <Chip onClick={() => { setJson(JSON.stringify(cfg, null, 2)); setErr(''); }}>Reset</Chip>
          </div>
          {editorOpen && <>
            <textarea spellCheck={false} value={json} onChange={e => setJson(e.target.value)}
              className="mt-2 w-full h-56 bg-black/60 border border-[var(--wall)]/70 text-[9px] leading-relaxed p-2 rounded-sm outline-none focus:border-[var(--accent)] resize-y" />
            {err && <div className="mt-1 text-[9px] text-[#ff5566]">{err}</div>}
            <div className="mt-2"><Chip onClick={applyJson}>Apply & save as custom table</Chip></div>
          </>}
        </Card>

        <Card title="Test API">
          <div className="text-[9px] leading-relaxed text-[var(--dim)]">
            <span className="text-[var(--accent)]">window.__pinball</span> exposes <span className="text-[var(--text)]">newGame(seed)</span> and <span className="text-[var(--text)]">play(seed, balls)</span> → {'{score, drained, escaped, seconds}'}. Headless, fixed step, same seed ⇒ same score.
          </div>
          <div className="mt-2 text-[9px] text-[var(--accent2)]">escaped: {stats.escaped} (must be 0)</div>
        </Card>
      </aside>
    </div>
  );
}
