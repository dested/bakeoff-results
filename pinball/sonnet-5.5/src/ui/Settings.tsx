import type { TableDef } from '../engine/types.ts';
import { CAMERA_MODES, type CameraMode } from '../render/camera.ts';
import { DEFAULTS, type Options } from './options.ts';

const CAMERA_NAMES: Record<CameraMode, string> = { player: 'Player', full: 'Whole cabinet', follow: 'Follow ball', director: 'Cinematic', top: 'Top down' };

function Slider(p: { label: string; value: number; min: number; max: number; step: number; show: string; onChange: (v: number) => void }) {
  return (
    <label className="grid grid-cols-[10rem_1fr_4.5rem] items-center gap-3 text-lg">
      <span className="text-cyan-100/80">{p.label}</span>
      <input type="range" min={p.min} max={p.max} step={p.step} value={p.value} onChange={(e) => p.onChange(Number(e.target.value))} className="accent-glow" />
      <span className="text-right font-ui text-sm text-gold">{p.show}</span>
    </label>
  );
}

export function Settings({ options: o, def, onChange, onClose }: { options: Options; def: TableDef; onChange: (o: Options) => void; onClose: () => void }) {
  const set = (patch: Partial<Options>) => onChange({ ...o, ...patch });
  const incline = o.incline ?? def.physics?.incline ?? 6.5;
  const flipper = o.flipper ?? def.physics?.flipperStrength ?? 1;
  const bumper = o.bumper ?? def.physics?.bumperStrength ?? 1;
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return (
    <div className="absolute inset-0 grid place-items-center bg-black/40">
      <div className="panel w-[36rem] max-w-[95vw] space-y-4 rounded-2xl p-8">
        <h2 className="font-display text-3xl text-glow">Settings</h2>
        <div className="flex flex-wrap gap-2">
          {CAMERA_MODES.map((m) => (
            <button key={m} onClick={() => set({ camera: m })} className={`cursor-pointer rounded-lg border px-3 py-1.5 font-ui text-xs ${o.camera === m ? 'border-glow bg-glow/20' : 'border-white/15 hover:border-white/40'}`}>
              {CAMERA_NAMES[m]}
            </button>
          ))}
        </div>
        <Slider label="Volume" value={o.master} min={0} max={1} step={0.05} show={pct(o.master)} onChange={(v) => set({ master: v, muted: false })} />
        <Slider label="Music" value={o.music} min={0} max={1} step={0.05} show={pct(o.music)} onChange={(v) => set({ music: v })} />
        <Slider label="Effects" value={o.sfx} min={0} max={1} step={0.05} show={pct(o.sfx)} onChange={(v) => set({ sfx: v })} />
        <hr className="border-white/10" />
        <Slider label="Table incline" value={incline} min={4} max={9} step={0.1} show={`${incline.toFixed(1)}°`} onChange={(v) => set({ incline: v })} />
        <Slider label="Flipper power" value={flipper} min={0.7} max={1.4} step={0.05} show={pct(flipper)} onChange={(v) => set({ flipper: v })} />
        <Slider label="Bumper kick" value={bumper} min={0.4} max={1.8} step={0.05} show={pct(bumper)} onChange={(v) => set({ bumper: v })} />
        <div className="flex gap-6 text-lg">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={o.reflections} onChange={(e) => set({ reflections: e.target.checked })} className="accent-glow" /> Reflections
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={o.sharp} onChange={(e) => set({ sharp: e.target.checked })} className="accent-glow" /> Full resolution
          </label>
        </div>
        <div className="flex justify-between pt-2">
          <button onClick={() => onChange(DEFAULTS)} className="cursor-pointer text-cyan-100/60 hover:text-white">
            Reset to table defaults
          </button>
          <button onClick={onClose} className="cursor-pointer rounded-lg bg-glow px-6 py-2 font-ui font-bold text-abyss">
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
