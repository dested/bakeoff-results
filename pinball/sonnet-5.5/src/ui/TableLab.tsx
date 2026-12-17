// Look at a table's JSON, change it, stress-test it and play it, without leaving the page.
import { useEffect, useRef, useState } from 'react';
import { validate } from '../app/tables.ts';
import { playGame } from '../engine/headless.ts';
import { compileTable, type Compiled } from '../engine/table.ts';
import type { TableDef } from '../engine/types.ts';

/** JSON with short objects and coordinate lists kept on one line */
function pretty(value: unknown, indent = ''): string {
  const flat = JSON.stringify(value);
  if (flat === undefined || flat.length + indent.length < 130 || typeof value !== 'object' || value === null) return flat;
  const inner = indent + '  ';
  const body = Array.isArray(value)
    ? value.map((v) => inner + pretty(v, inner))
    : Object.entries(value).map(([k, v]) => `${inner}${JSON.stringify(k)}: ${pretty(v, inner)}`);
  return `${Array.isArray(value) ? '[' : '{'}\n${body.join(',\n')}\n${indent}${Array.isArray(value) ? ']' : '}'}`;
}

function Preview({ table, onPick }: { table: Compiled | null; onPick: (x: number, y: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || !table) return;
    const k = cv.height / table.h;
    cv.width = Math.round(table.w * k);
    const g = cv.getContext('2d')!;
    g.setTransform(k, 0, 0, k, 0, 0);
    g.fillStyle = '#04101f';
    g.fillRect(0, 0, table.w, table.h);
    g.lineCap = 'round';
    for (const c of table.colliders) {
      g.strokeStyle = ['#c8d4e8', '#ff3fb4', '#2ee6ff', '#ffcf4a', '#ff7a59', '#6dff8f'][c.type];
      g.fillStyle = g.strokeStyle;
      g.beginPath();
      if (c.seg) {
        g.lineWidth = c.r * 2;
        g.moveTo(c.ax, c.ay);
        g.lineTo(c.bx, c.by);
        g.stroke();
      } else {
        g.arc(c.ax, c.ay, c.r, 0, Math.PI * 2);
        g.fill();
      }
    }
    g.strokeStyle = '#ff5566';
    for (const f of table.flippers) {
      g.lineWidth = f.r1 + f.r2;
      g.beginPath();
      g.moveTo(f.px, f.py);
      g.lineTo(f.px + Math.cos(f.rest) * f.len, f.py + Math.sin(f.rest) * f.len);
      g.stroke();
    }
    g.lineWidth = 4;
    for (const r of table.rails) {
      g.strokeStyle = r.def.color ?? '#a77bff';
      g.beginPath();
      for (let i = 0; i < r.n; i++) g.lineTo(r.x[i], r.y[i]);
      g.stroke();
    }
    g.lineWidth = 2;
    g.strokeStyle = '#8fd8ff';
    for (const list of [table.rollovers, table.saucers, table.kickbacks])
      for (const e of list) {
        g.beginPath();
        g.arc(e.at[0], e.at[1], (e as { r?: number }).r ?? 14, 0, Math.PI * 2);
        g.stroke();
      }
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.font = '11px sans-serif';
    for (const list of [table.bumpers, table.drops, table.targets, table.saucers, table.spinners, table.rollovers])
      for (const e of list) g.fillText(e.id, e.at[0] - 12, e.at[1] + 3);
  }, [table]);
  return (
    <canvas
      ref={ref}
      height={900}
      className="h-full max-h-full rounded-lg border border-white/10"
      onClick={(e) => {
        if (!table) return;
        const r = e.currentTarget.getBoundingClientRect();
        onPick(Math.round(((e.clientX - r.left) / r.width) * table.w), Math.round(((e.clientY - r.top) / r.height) * table.h));
      }}
    />
  );
}

export function TableLab({ def, onApply, onClose }: { def: TableDef; onApply: (d: TableDef) => void; onClose: () => void }) {
  const [text, setText] = useState(() => pretty(def));
  const [error, setError] = useState('');
  const [report, setReport] = useState('');
  const [compiled, setCompiled] = useState<Compiled | null>(() => compileTable(def));
  const [picked, setPicked] = useState('');
  const area = useRef<HTMLTextAreaElement>(null);

  const read = (source: string): TableDef | null => {
    try {
      const next = JSON.parse(source) as TableDef;
      setCompiled(validate(next));
      setError('');
      return next;
    } catch (e) {
      setError((e as Error).message);
      return null;
    }
  };

  useEffect(() => {
    const t = setTimeout(() => read(text), 300);
    return () => clearTimeout(t);
  }, [text]);

  const test = () => {
    const next = read(text);
    if (!next) return;
    setReport('playing 40 games...');
    setTimeout(() => {
      const table = compileTable(next);
      let escaped = 0;
      let seconds = 0;
      let score = 0;
      const t0 = performance.now();
      for (let s = 1; s <= 40; s++) {
        const r = playGame(table, s, 3);
        escaped += r.escaped;
        seconds += r.seconds;
        score += r.score;
      }
      setReport(`40 games in ${((performance.now() - t0) / 1000).toFixed(1)} s · average ${(seconds / 40).toFixed(0)} s, ${Math.round(score / 40).toLocaleString('en-US')} points · escaped balls: ${escaped}`);
    }, 30);
  };

  const download = () => {
    const next = read(text);
    if (!next) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    a.download = `${next.id}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div
      className="absolute inset-0 flex gap-4 bg-black/75 p-6"
      onDragOver={(e) => e.preventDefault()}
      onDrop={async (e) => {
        e.preventDefault();
        const f = e.dataTransfer.files[0];
        if (f) setText(await f.text());
      }}
    >
      <div className="panel flex min-w-0 flex-1 flex-col gap-3 rounded-2xl p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-2xl text-glow">Table lab</h2>
          <span className="text-cyan-100/60">Edit the JSON or drop a .json file here. For a new table, ask your AI assistant: see docs/TABLES.md.</span>
        </div>
        <textarea ref={area} spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} className="min-h-0 flex-1 resize-none rounded-lg border border-white/10 bg-black/60 p-3 font-mono text-xs leading-5 text-cyan-50 outline-none select-text focus:border-glow" />
        {error && <div className="text-coral">{error}</div>}
        {report && <div className="text-gold">{report}</div>}
        <div className="flex gap-2">
          <button
            onClick={() => {
              const next = read(text);
              if (next) {
                onApply(next);
                onClose();
              }
            }}
            className="cursor-pointer rounded-lg bg-glow px-5 py-2 font-ui text-sm font-bold text-abyss"
          >
            Use this table
          </button>
          <button onClick={test} className="panel cursor-pointer rounded-lg px-4 py-2 font-ui text-sm hover:border-glow">
            Stress test
          </button>
          <button onClick={download} className="panel cursor-pointer rounded-lg px-4 py-2 font-ui text-sm hover:border-glow">
            Download
          </button>
          <span className="flex-1" />
          <span className="self-center font-mono text-sm text-cyan-100/60">{picked}</span>
          <button onClick={onClose} className="panel cursor-pointer rounded-lg px-4 py-2 font-ui text-sm hover:border-glow">
            Close
          </button>
        </div>
      </div>
      <Preview table={compiled} onPick={(x, y) => setPicked(`clicked [${x}, ${y}]`)} />
    </div>
  );
}
