import { compileTable, type Compiled } from '../engine/table.ts';
import type { TableDef } from '../engine/types.ts';
import type { CameraMode } from '../render/camera.ts';

export interface Options {
  camera: CameraMode;
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
  reflections: boolean;
  sharp: boolean;
  /** overrides for the table's physics; null = as the table says */
  incline: number | null;
  flipper: number | null;
  bumper: number | null;
}

export const DEFAULTS: Options = {
  camera: 'player',
  master: 1,
  music: 0.95,
  sfx: 1,
  muted: false,
  reflections: true,
  sharp: true,
  incline: null,
  flipper: null,
  bumper: null,
};

export function loadSettings(): Options {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('pinball.options') ?? '{}') };
  } catch {
    return DEFAULTS;
  }
}

export function saveSettings(o: Options) {
  try {
    localStorage.setItem('pinball.options', JSON.stringify(o));
  } catch {
    /* private window */
  }
}

export function applySettings(def: TableDef, o: Options): Compiled {
  const physics = { ...def.physics };
  // the film always uses the table as written
  if (new URLSearchParams(location.search).get('film') !== '1') {
    if (o.incline !== null) physics.incline = o.incline;
    if (o.flipper !== null) physics.flipperStrength = o.flipper;
    if (o.bumper !== null) physics.bumperStrength = o.bumper;
  }
  return compileTable({ ...def, physics });
}
