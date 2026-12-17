/**
 * Table definition schema.
 *
 * A "table" is plain JSON. Everything the game needs to simulate + draw a table
 * lives in one document, so new tables can be created by dropping a JSON file
 * into src/tables/ (or by pasting JSON into the in-game Table Forge).
 */

export type Pt = [number, number];

export interface Theme {
  bg: string;
  bg2: string;
  accent: string;
  accent2: string;
  accent3: string;
  metal: string;
  rail: string;
  glow?: string;
}

export interface WallDef {
  id?: string;
  pts: Pt[];
  e?: number;
  mu?: number;
  /** One-way surface: normal points into the allowed direction. */
  oneWay?: Pt;
  /** Closed shapes trap the ball; leave unset for open polylines (arcs, rails). */
  closed?: boolean;
  style?: 'rail' | 'wall' | 'rubber' | 'invisible';
  tag?: string;
}

export interface BumperDef {
  id?: string;
  x: number;
  y: number;
  r: number;
  power?: number;
  points?: number;
  color?: string;
}

export interface SlingDef {
  id?: string;
  x: number;
  y: number;
  /** Direction the sling fires the ball (radians, screen space). */
  angle: number;
  len: number;
  thick?: number;
  power?: number;
  points?: number;
}

export interface TargetDef {
  id?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  angle?: number;
  points?: number;
  drop?: boolean;
  color?: string;
  label?: string;
  /** Bank name; dropping every target in a bank resets them. */
  bank?: string;
  resetAfter?: number;
}

export interface LaneDef {
  id?: string;
  x: number;
  y: number;
  angle: number;
  len: number;
  width?: number;
  points?: number;
  label?: string;
  group?: string;
}

export interface PostDef {
  x: number;
  y: number;
  r?: number;
}

export interface RampExit {
  x: number;
  y: number;
  angle: number;
  power?: number;
}

export interface RampDef {
  id?: string;
  /** Centre line of the channel, in table space. */
  pts: Pt[];
  width?: number;
  points?: number;
  label?: string;
  exit?: RampExit;
  /** Blocks re-entry through the mouth of the ramp. */
  oneWay?: boolean;
  /** Local gravity applied while the ball is inside the channel (table units/s^2). */
  slope?: Pt;
  color?: string;
}

export interface SpinnerDef {
  id?: string;
  x: number;
  y: number;
  angle: number;
  len: number;
  points?: number;
}

export interface FlipperDef {
  id?: string;
  x: number;
  y: number;
  len: number;
  /** Rest angle in degrees (0 = right, 90 = down). */
  rest: number;
  /** Raised angle in degrees. */
  active: number;
  rad?: number;
  kick?: number;
}

export interface PlungerDef {
  x: number;
  y: number;
  len?: number;
  power?: number;
  min?: number;
  max?: number;
}

export interface RulesDef {
  /** Seconds of ball-save at the start of a ball. */
  ballSaver?: number;
  /** Bonus multiplier awarded per "shot" tier at the end of a ball. */
  bonusTiers?: number[];
  /** Score thresholds that award an extra ball. */
  extraBalls?: number[];
  /** Seconds during which consecutive shots keep the combo alive. */
  comboWindow?: number;
  /** Starting multiplier. */
  startMult?: number;
  /** Max combo multiplier. */
  maxMult?: number;
}

export interface TableDef {
  id: string;
  name: string;
  subtitle?: string;
  blurb?: string;
  author?: string;
  width: number;
  height: number;
  theme: Theme;
  gravity?: number;
  drain: { x: number; y: number; w: number; h: number };
  plunger?: PlungerDef;
  flippers: { left: FlipperDef; right: FlipperDef };
  walls: WallDef[];
  bumpers: BumperDef[];
  slings: SlingDef[];
  targets: TargetDef[];
  lanes: LaneDef[];
  posts: PostDef[];
  ramps: RampDef[];
  spinners: SpinnerDef[];
  rules?: RulesDef;
  /** Free-form decorative hints for the renderer. */
  art?: { style?: string; motifs?: string[]; caption?: string };
}

export class TableError extends Error {}

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isPt = (v: unknown): v is Pt =>
  Array.isArray(v) && v.length === 2 && isNum(v[0]) && isNum(v[1]);

function req<T>(obj: Record<string, unknown>, key: string, kind: string, where: string): T {
  const v = obj[key];
  if (v === undefined || v === null) throw new TableError(`${where}: missing "${key}"`);
  if (kind === 'number' && !isNum(v)) throw new TableError(`${where}: "${key}" must be a number`);
  if (kind === 'string' && typeof v !== 'string') throw new TableError(`${where}: "${key}" must be a string`);
  if (kind === 'object' && typeof v !== 'object') throw new TableError(`${where}: "${key}" must be an object`);
  if (kind === 'array' && !Array.isArray(v)) throw new TableError(`${where}: "${key}" must be an array`);
  return v as T;
}

const DEFAULT_THEME: Theme = {
  bg: '#0a0714',
  bg2: '#1a0f33',
  accent: '#ff3d9a',
  accent2: '#3ce6ff',
  accent3: '#ffd447',
  metal: '#d5deea',
  rail: '#9fb3c8',
};

/** Validate + fill in defaults. Throws TableError with a human-readable reason. */
export function validateTable(raw: unknown): TableDef {
  if (typeof raw !== 'object' || raw === null) throw new TableError('table must be a JSON object');
  const o = raw as Record<string, unknown>;
  const id = req<string>(o, 'id', 'string', 'table');
  const name = req<string>(o, 'name', 'string', `table "${id}"`);
  const where = `table "${id}"`;
  const width = req<number>(o, 'width', 'number', where);
  const height = req<number>(o, 'height', 'number', where);
  if (width < 200 || height < 200) throw new TableError(`${where}: width/height too small`);
  if (!o.theme || typeof o.theme !== 'object') throw new TableError(`${where}: missing "theme"`);
  const theme = { ...DEFAULT_THEME, ...(o.theme as Partial<Theme>) } as Theme;
  if (!o.flippers || typeof o.flippers !== 'object') throw new TableError(`${where}: missing "flippers"`);
  const fl = o.flippers as Record<string, unknown>;
  const flippers = {
    left: req<FlipperDef>(fl, 'left', 'object', `${where}.flippers`),
    right: req<FlipperDef>(fl, 'right', 'object', `${where}.flippers`),
  };
  for (const side of ['left', 'right'] as const) {
    const f = flippers[side];
    if (!isNum(f.x) || !isNum(f.y) || !isNum(f.len)) throw new TableError(`${where}.flippers.${side}: x/y/len required`);
    if (!isNum(f.rest) || !isNum(f.active)) throw new TableError(`${where}.flippers.${side}: rest/active angles required`);
  }
  const drainRaw = o.drain;
  if (!drainRaw || typeof drainRaw !== 'object') throw new TableError(`${where}: missing "drain"`);
  const d = drainRaw as Record<string, unknown>;
  const drain = { x: req<number>(d, 'x', 'number', where), y: req<number>(d, 'y', 'number', where), w: req<number>(d, 'w', 'number', where), h: req<number>(d, 'h', 'number', where) };

  const wallsRaw = o.walls;
  if (!Array.isArray(wallsRaw)) throw new TableError(`${where}: "walls" must be an array`);
  const walls: WallDef[] = wallsRaw.map((w, i) => {
    const ww = w as Record<string, unknown>;
    const pts = ww.pts;
    if (!Array.isArray(pts) || pts.length < 2) throw new TableError(`${where}.walls[${i}]: needs at least 2 points`);
    if (!pts.every(isPt)) throw new TableError(`${where}.walls[${i}]: points must be [x,y] pairs`);
    return {
      id: typeof ww.id === 'string' ? ww.id : undefined,
      pts: pts.map((p) => [p[0], p[1]] as Pt),
      e: isNum(ww.e) ? ww.e : undefined,
      mu: isNum(ww.mu) ? ww.mu : undefined,
      oneWay: isPt(ww.oneWay) ? ww.oneWay : undefined,
      closed: typeof ww.closed === 'boolean' ? ww.closed : undefined,
      style: (ww.style as WallDef['style']) ?? 'rail',
      tag: typeof ww.tag === 'string' ? ww.tag : undefined,
    };
  });

  const table: TableDef = {
    id,
    name,
    subtitle: typeof o.subtitle === 'string' ? o.subtitle : undefined,
    blurb: typeof o.blurb === 'string' ? o.blurb : undefined,
    author: typeof o.author === 'string' ? o.author : undefined,
    width,
    height,
    theme,
    gravity: isNum(o.gravity) ? o.gravity : undefined,
    drain,
    plunger: o.plunger ? (o.plunger as PlungerDef) : undefined,
    flippers,
    walls,
    bumpers: (o.bumpers as BumperDef[]) ?? [],
    slings: (o.slings as SlingDef[]) ?? [],
    targets: (o.targets as TargetDef[]) ?? [],
    lanes: (o.lanes as LaneDef[]) ?? [],
    posts: (o.posts as PostDef[]) ?? [],
    ramps: (o.ramps as RampDef[]) ?? [],
    spinners: (o.spinners as SpinnerDef[]) ?? [],
    rules: (o.rules as RulesDef) ?? {},
    art: (o.art as TableDef['art']) ?? {},
  };
  return table;
}
