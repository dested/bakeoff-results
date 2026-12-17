import { DEFAULT_PHYSICS, DEFAULT_THEME, type ColorKey, type TableConfig, type TableElement, type ThemeConfig } from './types';

const COLOR_KEYS: ColorKey[] = ['primary', 'secondary', 'accent', 'danger', 'white', 'wall'];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function fin(v: unknown, fallback: number, min = -100000, max = 100000): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function str(v: unknown, fallback: string, maxLen = 60): string {
  if (typeof v !== 'string') return fallback;
  const s = v.trim();
  if (!s) return fallback;
  return s.slice(0, maxLen);
}

function color(v: unknown, fallback: ColorKey): ColorKey {
  return COLOR_KEYS.includes(v as ColorKey) ? (v as ColorKey) : fallback;
}

function hex(v: unknown, fallback: string): string {
  if (typeof v !== 'string') return fallback;
  const s = v.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(s) || /^rgba?\([\d\s.,%]+\)$/.test(s) || /^hsla?\([\d\s.,%deg]+\)$/.test(s)) return s;
  return fallback;
}

function pt(v: unknown): [number, number] | null {
  if (!Array.isArray(v) || v.length < 2) return null;
  const x = Number(v[0]);
  const y = Number(v[1]);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return [x, y];
}

export function normalizeTheme(raw: unknown): ThemeConfig {
  const t = isRecord(raw) ? raw : {};
  const c = isRecord(t.colors) ? t.colors : {};
  const d = DEFAULT_THEME;
  const art = ['synthwave', 'abyss', 'solar', 'custom'].includes(String(t.art)) ? (t.art as ThemeConfig['art']) : 'synthwave';
  const m = isRecord(t.music) ? t.music : {};
  return {
    art,
    tagline: str(t.tagline, d.tagline ?? '', 90),
    emblem: str(t.emblem, 'star', 30),
    colors: {
      bgTop: hex(c.bgTop, d.colors.bgTop),
      bgBottom: hex(c.bgBottom, d.colors.bgBottom),
      surface: hex(c.surface, d.colors.surface),
      surfaceAlt: hex(c.surfaceAlt, d.colors.surfaceAlt),
      primary: hex(c.primary, d.colors.primary),
      secondary: hex(c.secondary, d.colors.secondary),
      accent: hex(c.accent, d.colors.accent),
      danger: hex(c.danger, d.colors.danger),
      wall: hex(c.wall, d.colors.wall),
      wallGlow: hex(c.wallGlow, d.colors.wallGlow),
      text: hex(c.text, d.colors.text),
      muted: hex(c.muted, d.colors.muted),
      panel: hex(c.panel, d.colors.panel),
      panelBorder: hex(c.panelBorder, d.colors.panelBorder),
      ball: hex(c.ball, d.colors.ball),
    },
    music: {
      bpm: fin(m.bpm, 108, 60, 160),
      root: fin(m.root, 33, 12, 60),
      mode: m.mode === 'major' ? 'major' : 'minor',
    },
  };
}

function normalizeElement(raw: unknown, idx: number): TableElement | null {
  if (!isRecord(raw)) return null;
  const type = String(raw.type ?? '');
  const baseId = (prefix: string) => str(raw.id, `${prefix}-${idx + 1}`, 40).toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  switch (type) {
    case 'bumper':
      return {
        type,
        id: baseId('bumper'),
        x: fin(raw.x, 300, 40, 560),
        y: fin(raw.y, 300, 60, 900),
        r: fin(raw.r, 26, 14, 42),
        label: str(raw.label, 'POP', 12),
        color: color(raw.color, 'primary'),
        points: Math.round(fin(raw.points, 150, 0, 100000)),
        kick: fin(raw.kick, 610, 100, 1400),
        bounce: fin(raw.bounce, NaN, 0, 1.4),
      };
    case 'post':
      return {
        type,
        x: fin(raw.x, 300, 30, 570),
        y: fin(raw.y, 500, 50, 900),
        r: fin(raw.r, 8, 4, 16),
        color: color(raw.color, 'secondary'),
        bounce: fin(raw.bounce, 0.88, 0, 1.2),
      };
    case 'slingshot': {
      if (!Array.isArray(raw.face) || raw.face.length < 2) return null;
      const a = pt(raw.face[0]);
      const b = pt(raw.face[1]);
      const c = pt(raw.back);
      if (!a || !b || !c) return null;
      return {
        type,
        face: [a, b],
        back: c,
        kick: fin(raw.kick, 760, 100, 1600),
        points: Math.round(fin(raw.points, 75, 0, 100000)),
        color: color(raw.color, 'accent'),
      };
    }
    case 'dropTarget':
      return {
        type,
        x: fin(raw.x, 120, 40, 560),
        y: fin(raw.y, 480, 60, 880),
        angle: fin(raw.angle, 90, -360, 360),
        length: fin(raw.length, 40, 14, 140),
        thickness: fin(raw.thickness, 8, 4, 20),
        bank: str(raw.bank, 'bank', 20),
        points: Math.round(fin(raw.points, 500, 0, 100000)),
        color: color(raw.color, 'secondary'),
        label: str(raw.label, 'DROP', 12),
      };
    case 'standup':
      return {
        type,
        x: fin(raw.x, 180, 40, 560),
        y: fin(raw.y, 560, 60, 880),
        angle: fin(raw.angle, 0, -360, 360),
        length: fin(raw.length, 36, 10, 120),
        thickness: fin(raw.thickness, 9, 4, 22),
        points: Math.round(fin(raw.points, 350, 0, 100000)),
        color: color(raw.color, 'primary'),
        label: str(raw.label, 'HIT', 12),
      };
    case 'spinner':
      return {
        type,
        x: fin(raw.x, 120, 40, 560),
        y: fin(raw.y, 620, 100, 880),
        angle: fin(raw.angle, 0, -360, 360),
        width: fin(raw.width, 48, 16, 90),
        points: Math.round(fin(raw.points, 200, 0, 100000)),
        color: color(raw.color, 'accent'),
        label: str(raw.label, 'SPIN', 12),
      };
    case 'lane':
      return {
        type,
        x: fin(raw.x, 268, 50, 550),
        y: fin(raw.y, 134, 70, 400),
        r: fin(raw.r, 16, 10, 30),
        points: Math.round(fin(raw.points, 300, 0, 100000)),
        color: color(raw.color, 'accent'),
        label: str(raw.label, 'LANE', 12),
      };
    case 'saucer':
      return {
        type,
        id: baseId('saucer'),
        x: fin(raw.x, 268, 60, 540),
        y: fin(raw.y, 230, 80, 860),
        r: fin(raw.r, 21, 14, 34),
        hold: fin(raw.hold, 0.85, 0.1, 4),
        points: Math.round(fin(raw.points, 2500, 0, 100000)),
        ejectAngle: fin(raw.ejectAngle, 90, -360, 360),
        ejectSpeed: fin(raw.ejectSpeed, 440, 100, 1600),
        jackpotEvery: Math.round(fin(raw.jackpotEvery, 0, 0, 20)),
        jackpot: Math.round(fin(raw.jackpot, 25000, 0, 1000000)),
        color: color(raw.color, 'primary'),
        label: str(raw.label, 'WARP', 12),
      };
    case 'wall': {
      if (!Array.isArray(raw.points) || raw.points.length < 2) return null;
      const points: [number, number][] = [];
      for (const p of raw.points) {
        const q = pt(p);
        if (q) points.push(q);
        if (points.length >= 64) break;
      }
      if (points.length < 2) return null;
      const style = raw.style === 'rubber' || raw.style === 'metal' ? raw.style : 'neon';
      return {
        type,
        id: baseId('wall'),
        points,
        color: color(raw.color, 'wall'),
        style,
        thickness: fin(raw.thickness, 6, 3, 16),
        bounce: fin(raw.bounce, NaN, 0, 1.4),
      };
    }
    default:
      return null;
  }
}

export function normalizeTable(raw: unknown, fallbackId = 'custom'): TableConfig {
  if (!isRecord(raw)) throw new Error('Table JSON must be an object.');
  if (!Array.isArray(raw.elements)) throw new Error('Table JSON needs an "elements" array.');
  const elements: TableElement[] = [];
  const limits: Record<string, number> = { bumper: 14, post: 20, slingshot: 6, dropTarget: 24, standup: 12, spinner: 6, lane: 10, saucer: 5, wall: 24 };
  const counts: Record<string, number> = {};
  for (let i = 0; i < raw.elements.length; i++) {
    const el = normalizeElement(raw.elements[i], i);
    if (!el) continue;
    counts[el.type] = (counts[el.type] || 0) + 1;
    if (counts[el.type] > limits[el.type]) continue;
    elements.push(el);
  }
  if (!elements.some((e) => e.type === 'bumper' || e.type === 'dropTarget' || e.type === 'standup')) {
    throw new Error('A table needs at least one bumper, dropTarget or standup target.');
  }
  const id = str(raw.id, fallbackId, 40).toLowerCase().replace(/[^a-z0-9_-]/g, '-') || fallbackId;
  const theme = normalizeTheme(raw.theme);
  const p = isRecord(raw.physics) ? raw.physics : {};
  const d = DEFAULT_PHYSICS;
  const physics = {
    gravity: fin(p.gravity, d.gravity, 600, 3200),
    drag: fin(p.drag, d.drag, 0, 2),
    maxSpeed: fin(p.maxSpeed, d.maxSpeed, 1200, 4200),
    ballRadius: fin(p.ballRadius, d.ballRadius, 8, 17),
    wallBounce: fin(p.wallBounce, d.wallBounce, 0, 1),
    bumperBounce: fin(p.bumperBounce, d.bumperBounce, 0, 1.2),
    slingBounce: fin(p.slingBounce, d.slingBounce, 0, 1.2),
    flipperBounce: fin(p.flipperBounce, d.flipperBounce, 0, 1.2),
    flipperUpSpeed: fin(p.flipperUpSpeed, d.flipperUpSpeed, 12, 60),
    flipperDownSpeed: fin(p.flipperDownSpeed, d.flipperDownSpeed, 6, 40),
    launchSpeed: fin(p.launchSpeed, d.launchSpeed, 1800, 3600),
    launchJitter: fin(p.launchJitter, d.launchJitter, 0, 250),
    nextBallDelay: fin(p.nextBallDelay, d.nextBallDelay, 0.1, 5),
    ballSearchDelay: fin(p.ballSearchDelay, d.ballSearchDelay, 2, 30),
  };
  return {
    schema: 1,
    id,
    name: str(raw.name, 'Untitled Table', 40),
    tagline: str(raw.tagline, theme.tagline ?? '', 100),
    description: str(raw.description, '', 400),
    theme,
    physics,
    elements,
  };
}

export function stripRuntimeTable(table: TableConfig): TableConfig {
  return JSON.parse(JSON.stringify(table)) as TableConfig;
}
