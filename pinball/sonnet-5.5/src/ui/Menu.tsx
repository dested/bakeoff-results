import type { TableDef } from '../engine/types.ts';

interface Props {
  tables: TableDef[];
  current: TableDef;
  errors: string[];
  high: Record<string, number>;
  onSelect: (id: string) => void;
  onPlay: () => void;
  onWatch: () => void;
  onSettings: () => void;
  onLab: () => void;
}

const KEYS: [string, string][] = [
  ['Z  ←  L-Shift', 'left flipper'],
  ['/  →  R-Shift', 'right flipper'],
  ['Space  ↓', 'hold, release: plunge'],
  ['X  ↑  .', 'nudge (mind the tilt)'],
  ['C', 'camera'],
  ['P / Esc / M', 'pause, menu, mute'],
];

export function Menu(p: Props) {
  return (
    <div className="absolute inset-y-0 left-0 flex w-[min(30rem,100%)] flex-col justify-center gap-5 bg-gradient-to-r from-black/85 via-black/55 to-transparent px-10">
      <div>
        <h1 className="font-display text-5xl leading-tight text-white drop-shadow-[0_0_18px_rgba(46,230,255,0.8)]">{p.current.name}</h1>
        <p className="mt-1 font-ui text-sm uppercase tracking-[0.3em] text-gold">{p.current.tagline}</p>
        <p className="mt-3 max-w-sm text-lg text-cyan-100/70">{p.current.description}</p>
      </div>
      <div className="flex flex-col gap-2">
        <button onClick={p.onPlay} className="cursor-pointer rounded-xl bg-glow px-6 py-3 text-left font-display text-2xl text-abyss shadow-[0_0_30px_rgba(46,230,255,0.45)] transition hover:translate-x-1">
          Play <span className="float-right font-ui text-xs opacity-60">ENTER</span>
        </button>
        <button onClick={p.onWatch} className="panel cursor-pointer rounded-xl px-6 py-2.5 text-left font-display text-lg transition hover:translate-x-1">
          Watch the machine play
        </button>
        <div className="flex gap-2">
          <button onClick={p.onSettings} className="panel flex-1 cursor-pointer rounded-xl px-4 py-2 font-ui text-sm hover:border-glow">
            Settings
          </button>
          <button onClick={p.onLab} className="panel flex-1 cursor-pointer rounded-xl px-4 py-2 font-ui text-sm hover:border-glow">
            Table lab
          </button>
        </div>
      </div>
      <div>
        <div className="mb-2 font-ui text-[11px] uppercase tracking-[0.3em] text-cyan-100/50">Tables</div>
        <div className="flex flex-wrap gap-2">
          {p.tables.map((t) => (
            <button
              key={t.id}
              onClick={() => p.onSelect(t.id)}
              className={`cursor-pointer rounded-lg border px-3 py-2 text-left ${t.id === p.current.id ? 'border-glow bg-glow/15' : 'border-white/15 bg-black/30 hover:border-white/40'}`}
            >
              <div className="font-ui text-xs font-bold" style={{ color: t.theme.primary }}>
                {t.name}
              </div>
              <div className="text-sm text-cyan-100/50">best {(p.high[t.id] ?? 0).toLocaleString('en-US')}</div>
            </button>
          ))}
        </div>
        {p.errors.map((e) => (
          <div key={e} className="mt-2 text-sm text-coral">
            {e}
          </div>
        ))}
      </div>
      <dl className="grid grid-cols-[9rem_1fr] gap-x-3 text-base text-cyan-100/60">
        {KEYS.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="font-ui text-[11px] leading-6 text-cyan-100/90">{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
