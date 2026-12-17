import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Play,
  Copy,
  Check,
  Download,
  Upload,
  Plus,
  RotateCcw,
  Sparkles,
  Code2,
  Layers,
} from 'lucide-react';
import { parseTableConfig, type TableConfig } from '../schema/tableSchema';
import { BUILTIN_TABLES } from '../tables';
import { compileTableGeometry } from '../engine/geometry';

interface TableStudioProps {
  open: boolean;
  onClose: () => void;
  activeTable: TableConfig;
  customTables: TableConfig[];
  onApplyTable: (config: TableConfig, saveAsCustom?: boolean) => void;
}

const PROMPT_TEMPLATE = `Create a valid HYPERBALL Pinball JSON table configuration.
Coordinate space: width=560, height=1080, main playfield x in [16..498], shooter lane x=525, y=0 is top arch, y=1080 is bottom drain.
Required top-level fields:
- id, name, subtitle, description
- dimensions: { width: 560, height: 1080, ballRadius: 13.5, slopeDeg: 6.5, shooterWallX: 502 }
- theme: { cabinetColor, cabinetTrimColor, railMetal ("chrome"|"brass"|"obsidian"), playfieldBg, playfieldBgSecondary, primaryGlow, secondaryGlow, tertiaryGlow, dmdColor ("amber"|"cyan"|"magenta"|"emerald"), artStyle ("cybergrid"|"artdeco"|"cosmic"), artworkTitle, musicStyle ("synthwave"|"clockwork"|"cosmic") }
- physics: { gravity, rollingDrag, ballRestitution, flipperSpeed, flipperReturnSpeed, plungerMaxSpeed, maxBallSpeed }
- rules: { ballsPerGame, ballSaveSeconds, multiballLockCount, multiballBallCount, jackpotBase, frenzyDuration }
- plunger: { x: 525, restY: 992, laneTopY: 224, gateTop: [544, 172], gateBottom: [502, 224] }
- walls: [{ id, points: [[x,y],...], radius, restitution, height, material ("metal"|"rubber"|"acrylic"|"neon"|"wood"), color }]
- posts: [{ id, x, y, radius, restitution, color, lightColor }]
- flippers: [{ id, side ("left"|"right"), x, y, length, baseRadius, tipRadius, restAngleDeg, activeAngleDeg, color, rubberColor }]
  (Standard lower flippers: left at x=158,y=932 rest=27 active=-29; right at x=356,y=932 rest=153 active=209; optional upper mini-flippers supported!)
- bumpers: [{ id, x, y, radius, kickSpeed, points, color, accentColor, label }]
- slingshots: [{ id, points: [[x0,y0],[x1,y1],[x2,y2]], kickSpeed, pointsValue, color, accentColor }] (edge 0->1 is active kicker)
- targets: [{ id, bankId, kind ("drop"|"standup"), x, y, angleDeg, width, thickness, points, bankBonus, color, label, reward ("lock"|"multiplier"|"frenzy"|"kickback"|"jackpot") }]
- rollovers: [{ id, groupId, x, y, radius, points, color, label, laneChange, skillShot, role ("top"|"inlane"|"outlane"|"orbit") }]
- spinners: [{ id, x, y, angleDeg, width, pointsPerSpin, color, label }]
- saucers: [{ id, x, y, radius, ejectAngleDeg, ejectSpeed, holdSeconds, points, role ("lock"|"mystery"|"vuk"), color, label }]
- ramps: [{ id, name, points: [{x,y,z,width},...], defaultWidth, entryMinSpeed, climbGravityScale, exitSpeed, pointsValue, color, railColor, isJackpotShot }]
- inserts: [{ id, x, y, shape ("circle"|"diamond"|"arrow"|"pill"|"star"), size, angleDeg, color, label, bind }]
Keep all clearances >= 35 units (> ball diameter 27) and target banks backed tightly against walls so balls never wedge. Output ONLY raw JSON.`;

export const TableStudio: React.FC<TableStudioProps> = ({
  open,
  onClose,
  activeTable,
  customTables,
  onApplyTable,
}) => {
  const [tab, setTab] = useState<'tables' | 'json'>('tables');
  const [jsonText, setJsonText] = useState(() => JSON.stringify(activeTable, null, 2));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [placeMode, setPlaceMode] = useState<'inspect' | 'bumper' | 'post' | 'saucer'>('inspect');
  const [cursorCoords, setCursorCoords] = useState<[number, number] | null>(null);
  const blueprintRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setJsonText(JSON.stringify(activeTable, null, 2));
    setErrorMsg(null);
  }, [activeTable]);

  // Draw crisp 2D physics blueprint of current JSON config
  useEffect(() => {
    if (!open || tab !== 'tables') return;
    const canvas = blueprintRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;

    let parsed: TableConfig = activeTable;
    try {
      parsed = parseTableConfig(JSON.parse(jsonText));
    } catch {
      parsed = activeTable;
    }

    const geom = compileTableGeometry(parsed);
    const W = parsed.dimensions.width;
    const H = parsed.dimensions.height;
    const sx = canvas.width / W;
    const sy = canvas.height / H;

    ctx.fillStyle = '#060a14';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Subtle engineering grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x * sx, 0);
      ctx.lineTo(x * sx, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y * sy);
      ctx.lineTo(canvas.width, y * sy);
      ctx.stroke();
    }

    // Outer cabinet boundary
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 2;
    for (const seg of geom.outerSegments) {
      ctx.beginPath();
      ctx.moveTo(seg.ax * sx, seg.ay * sy);
      ctx.lineTo(seg.bx * sx, seg.by * sy);
      ctx.stroke();
    }

    // Interior walls
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    for (const seg of geom.wallSegments) {
      ctx.beginPath();
      ctx.moveTo(seg.ax * sx, seg.ay * sy);
      ctx.lineTo(seg.bx * sx, seg.by * sy);
      ctx.stroke();
    }

    // Ramps (dashed glowing paths)
    for (const r of geom.ramps) {
      ctx.save();
      ctx.strokeStyle = r.def.color;
      ctx.lineWidth = 5;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      r.samples.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x * sx, pt.y * sy);
        else ctx.lineTo(pt.x * sx, pt.y * sy);
      });
      ctx.stroke();
      ctx.restore();
    }

    // Slingshots
    for (const sl of parsed.slingshots) {
      ctx.strokeStyle = sl.color;
      ctx.fillStyle = `${sl.color}33`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sl.points[0][0] * sx, sl.points[0][1] * sy);
      ctx.lineTo(sl.points[1][0] * sx, sl.points[1][1] * sy);
      ctx.lineTo(sl.points[2][0] * sx, sl.points[2][1] * sy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Bumpers
    for (const b of parsed.bumpers) {
      ctx.fillStyle = `${b.color}55`;
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(b.x * sx, b.y * sy, b.radius * sx, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Saucers
    for (const sc of parsed.saucers) {
      ctx.strokeStyle = sc.color;
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 2]);
      ctx.beginPath();
      ctx.arc(sc.x * sx, sc.y * sy, sc.radius * sx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Targets
    for (const t of parsed.targets) {
      const rad = (t.angleDeg * Math.PI) / 180;
      const hw = (t.width * 0.5) * sx;
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(t.x * sx - Math.cos(rad) * hw, t.y * sy - Math.sin(rad) * hw);
      ctx.lineTo(t.x * sx + Math.cos(rad) * hw, t.y * sy + Math.sin(rad) * hw);
      ctx.stroke();
    }

    // Flippers
    for (const fl of parsed.flippers) {
      const rad = (fl.restAngleDeg * Math.PI) / 180;
      ctx.strokeStyle = fl.rubberColor ?? '#ffffff';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fl.x * sx, fl.y * sy);
      ctx.lineTo((fl.x + Math.cos(rad) * fl.length) * sx, (fl.y + Math.sin(rad) * fl.length) * sy);
      ctx.stroke();
    }
  }, [open, tab, jsonText, activeTable]);

  if (!open) return null;

  const handleApplyJson = () => {
    try {
      const raw = JSON.parse(jsonText);
      const parsed = parseTableConfig(raw);
      setErrorMsg(null);
      onApplyTable(parsed, true);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    }
  };

  const handleBlueprintClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = blueprintRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * activeTable.dimensions.width);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * activeTable.dimensions.height);
    if (placeMode === 'inspect') return;

    const clone: TableConfig = structuredClone(activeTable);
    const uid = Math.floor(Math.random() * 9000 + 1000);
    if (placeMode === 'bumper') {
      clone.bumpers.push({
        id: `custom_bumper_${uid}`,
        x,
        y,
        radius: 23,
        kickSpeed: 840,
        points: 2500,
        color: clone.theme.primaryGlow,
        accentColor: '#ffffff',
        label: 'POP',
      });
    } else if (placeMode === 'post') {
      clone.posts.push({
        id: `custom_post_${uid}`,
        x,
        y,
        radius: 8,
        restitution: 0.85,
        color: clone.theme.tertiaryGlow,
        lightColor: clone.theme.tertiaryGlow,
      });
    } else if (placeMode === 'saucer') {
      clone.saucers.push({
        id: `custom_saucer_${uid}`,
        x,
        y,
        radius: 18,
        ejectAngleDeg: 90,
        ejectSpeed: 760,
        holdSeconds: 0.65,
        points: 15000,
        role: 'mystery',
        color: clone.theme.secondaryGlow,
        label: 'BONUS',
      });
    }
    setJsonText(JSON.stringify(clone, null, 2));
    onApplyTable(clone, true);
  };

  const handleCopyPrompt = () => {
    navigator.clipboard?.writeText(PROMPT_TEMPLATE).catch(() => {});
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handleExport = () => {
    const blob = new Blob([jsonText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTable.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const txt = String(reader.result ?? '');
      setJsonText(txt);
      try {
        const parsed = parseTableConfig(JSON.parse(txt));
        setErrorMsg(null);
        onApplyTable(parsed, true);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : String(err));
        setTab('json');
      }
    };
    reader.readAsText(file);
  };

  const allTables = [
    ...BUILTIN_TABLES,
    ...customTables.filter((ct) => !BUILTIN_TABLES.some((bt) => bt.id === ct.id)),
  ];

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-[490px] bg-slate-950/95 backdrop-blur-xl border-l border-cyan-500/30 shadow-2xl flex flex-col text-slate-100">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800/80 bg-slate-900/60">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-cyan-400" />
          <div>
            <h2 className="font-display text-sm font-bold tracking-wider text-white">
              TABLE STUDIO
            </h2>
            <p className="text-[11px] text-slate-400">
              JSON-Driven Configurable Pinball Architect
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
          aria-label="Close Table Studio"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 bg-slate-900/40 px-3 pt-2 gap-1">
        <button
          onClick={() => setTab('tables')}
          className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition ${
            tab === 'tables'
              ? 'border-cyan-400 text-cyan-300 bg-slate-900/90'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Tables & Blueprint
        </button>
        <button
          onClick={() => setTab('json')}
          className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-t-lg border-b-2 transition ${
            tab === 'json'
              ? 'border-fuchsia-400 text-fuchsia-300 bg-slate-900/90'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          JSON Config & AI Prompt
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {tab === 'tables' ? (
          <>
            {/* Built-in & Custom Table Selector */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                Select Table Preset
              </div>
              <div className="grid grid-cols-1 gap-2">
                {allTables.map((t) => {
                  const selected = t.id === activeTable.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => onApplyTable(t, false)}
                      className={`text-left p-3 rounded-xl border transition flex items-start justify-between gap-2 ${
                        selected
                          ? 'border-cyan-400/70 bg-cyan-950/35 shadow-[0_0_20px_rgba(0,240,255,0.12)]'
                          : 'border-slate-800 bg-slate-900/60 hover:border-slate-600'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: t.theme.primaryGlow }}
                          />
                          <span className="font-display text-xs font-bold tracking-wider text-white truncate">
                            {t.name}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                          {t.description || t.subtitle}
                        </p>
                      </div>
                      <div className="text-[10px] font-mono-code text-slate-400 shrink-0 text-right">
                        <div>{t.bumpers.length} Bumpers</div>
                        <div>{t.ramps.length} Ramps</div>
                        <div>{t.flippers.length} Flippers</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Interactive 2D Blueprint & Click-to-Add Tools */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                  Interactive 2D Physics Blueprint
                </span>
                <span className="text-[10px] font-mono-code text-cyan-300">
                  {cursorCoords ? `(${cursorCoords[0]}, ${cursorCoords[1]})` : 'Hover to inspect'}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {(['inspect', 'bumper', 'post', 'saucer'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setPlaceMode(m)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition flex items-center gap-1 ${
                      placeMode === m
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {m !== 'inspect' && <Plus className="w-3 h-3" />}
                    {m === 'inspect' ? 'Inspect' : `Place ${m[0].toUpperCase() + m.slice(1)}`}
                  </button>
                ))}
              </div>

              <div className="flex justify-center bg-slate-900/70 p-2 rounded-xl border border-slate-800">
                <canvas
                  ref={blueprintRef}
                  width={260}
                  height={500}
                  onClick={handleBlueprintClick}
                  onMouseMove={(e) => {
                    const rect = e.currentTarget.getBoundingClientRect();
                    const x = Math.round(((e.clientX - rect.left) / rect.width) * activeTable.dimensions.width);
                    const y = Math.round(((e.clientY - rect.top) / rect.height) * activeTable.dimensions.height);
                    setCursorCoords([x, y]);
                  }}
                  onMouseLeave={() => setCursorCoords(null)}
                  className={`rounded-lg border border-slate-800 ${
                    placeMode === 'inspect' ? 'cursor-crosshair' : 'cursor-cell'
                  }`}
                />
              </div>
              <p className="text-[11px] text-slate-400 text-center">
                Select a component above and click anywhere on the blueprint to inject it live into the table JSON & 3D scene!
              </p>
            </div>
          </>
        ) : (
          <div className="space-y-3 h-full flex flex-col">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleCopyPrompt}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-fuchsia-500/20 border border-fuchsia-400/50 text-fuchsia-200 hover:bg-fuchsia-500/30 transition"
              >
                {copiedPrompt ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedPrompt ? 'Prompt Spec Copied!' : 'Copy AI Prompt Template'}
              </button>
              <button
                onClick={handleExport}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
              >
                <Download className="w-3.5 h-3.5" /> Export
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
              >
                <Upload className="w-3.5 h-3.5" /> Import
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
              <button
                onClick={() => {
                  const def = BUILTIN_TABLES.find((t) => t.id === activeTable.id) ?? BUILTIN_TABLES[0];
                  setJsonText(JSON.stringify(def, null, 2));
                  setErrorMsg(null);
                  onApplyTable(def, false);
                }}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-lg bg-rose-950/70 border border-rose-500/50 text-rose-200 text-xs font-mono-code whitespace-pre-wrap max-h-28 overflow-y-auto">
                {errorMsg}
              </div>
            )}

            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              spellCheck={false}
              className="flex-1 min-h-[380px] w-full rounded-xl bg-slate-900/90 border border-slate-700/80 p-3 font-mono-code text-[11px] leading-relaxed text-cyan-100 focus:outline-none focus:border-cyan-400 resize-none"
            />

            <button
              onClick={handleApplyJson}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-fuchsia-500 text-slate-950 font-display font-bold text-xs tracking-wider hover:brightness-110 transition flex items-center justify-center gap-2 shadow-lg"
            >
              <Play className="w-4 h-4 fill-current" />
              APPLY JSON & REBUILD 3D TABLE
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
