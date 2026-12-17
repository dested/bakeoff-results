import { z } from 'zod';

export const Vec2Schema = z.tuple([z.number(), z.number()]);

export const RampPointSchema = z.object({
  x: z.number(),
  y: z.number(),
  z: z.number(),
  width: z.number().min(30).max(120).optional(),
});

export const WallDefSchema = z.object({
  id: z.string(),
  points: z.array(Vec2Schema).min(2),
  radius: z.number().min(1).max(24).default(4.5),
  restitution: z.number().min(0.05).max(1.2).default(0.55),
  height: z.number().min(8).max(80).default(26),
  material: z.enum(['metal', 'rubber', 'acrylic', 'neon', 'wood']).default('metal'),
  color: z.string().optional(),
  closed: z.boolean().optional(),
});

export const PostDefSchema = z.object({
  id: z.string(),
  x: z.number(),
  y: z.number(),
  radius: z.number().min(3).max(24).default(8),
  restitution: z.number().min(0.1).max(1.2).default(0.75),
  color: z.string().optional(),
  lightColor: z.string().optional(),
});

export const FlipperDefSchema = z.object({
  id: z.string(),
  side: z.enum(['left', 'right']),
  x: z.number(),
  y: z.number(),
  length: z.number().min(35).max(110).default(77),
  baseRadius: z.number().min(6).max(18).default(12),
  tipRadius: z.number().min(4).max(14).default(7.5),
  restAngleDeg: z.number(),
  activeAngleDeg: z.number(),
  color: z.string().optional(),
  rubberColor: z.string().optional(),
});

export const BumperDefSchema = z.object({
  id: z.string(),
  x: z.number(),
  y: z.number(),
  radius: z.number().min(14).max(40).default(24),
  kickSpeed: z.number().min(300).max(1500).default(760),
  points: z.number().min(100).default(1500),
  color: z.string(),
  accentColor: z.string().optional(),
  label: z.string().optional(),
});

export const SlingshotDefSchema = z.object({
  id: z.string(),
  // 3 vertices: segment 0->1 is the ACTIVE kicker face!
  points: z.tuple([Vec2Schema, Vec2Schema, Vec2Schema]),
  kickSpeed: z.number().min(300).max(1400).default(720),
  pointsValue: z.number().min(50).default(750),
  color: z.string(),
  accentColor: z.string().optional(),
});

export const TargetDefSchema = z.object({
  id: z.string(),
  bankId: z.string(),
  kind: z.enum(['drop', 'standup']).default('drop'),
  x: z.number(),
  y: z.number(),
  angleDeg: z.number().default(0),
  width: z.number().min(14).max(60).default(28),
  thickness: z.number().min(3).max(14).default(6),
  points: z.number().min(100).default(2500),
  bankBonus: z.number().min(500).default(15000),
  color: z.string(),
  label: z.string().optional(),
  reward: z.enum(['lock', 'multiplier', 'frenzy', 'kickback', 'jackpot']).default('lock'),
});

export const RolloverDefSchema = z.object({
  id: z.string(),
  groupId: z.string(),
  x: z.number(),
  y: z.number(),
  radius: z.number().min(8).max(26).default(13),
  points: z.number().min(50).default(1000),
  color: z.string(),
  label: z.string().optional(),
  laneChange: z.boolean().default(false),
  skillShot: z.boolean().default(false),
  role: z.enum(['top', 'inlane', 'outlane', 'orbit']).default('top'),
});

export const SpinnerDefSchema = z.object({
  id: z.string(),
  x: z.number(),
  y: z.number(),
  angleDeg: z.number().default(0),
  width: z.number().min(20).max(60).default(36),
  pointsPerSpin: z.number().min(100).default(1200),
  color: z.string(),
  label: z.string().optional(),
});

export const SaucerDefSchema = z.object({
  id: z.string(),
  x: z.number(),
  y: z.number(),
  radius: z.number().min(14).max(30).default(19),
  ejectAngleDeg: z.number(),
  ejectSpeed: z.number().min(400).max(1400).default(780),
  holdSeconds: z.number().min(0.2).max(2.5).default(0.75),
  points: z.number().min(500).default(10000),
  role: z.enum(['lock', 'mystery', 'vuk']).default('lock'),
  color: z.string(),
  label: z.string().optional(),
});

export const RampDefSchema = z.object({
  id: z.string(),
  name: z.string(),
  points: z.array(RampPointSchema).min(4),
  defaultWidth: z.number().min(32).max(90).default(44),
  entryMinSpeed: z.number().min(150).max(900).default(300),
  climbGravityScale: z.number().min(0.1).max(3.0).default(0.95),
  exitSpeed: z.number().min(150).max(750).default(320),
  pointsValue: z.number().min(1000).default(20000),
  color: z.string(),
  railColor: z.string().optional(),
  isJackpotShot: z.boolean().default(true),
});

export const InsertDefSchema = z.object({
  id: z.string(),
  x: z.number(),
  y: z.number(),
  shape: z.enum(['circle', 'diamond', 'arrow', 'pill', 'star']).default('circle'),
  size: z.number().min(8).max(48).default(18),
  angleDeg: z.number().default(0),
  color: z.string(),
  label: z.string().optional(),
  bind: z.enum([
    'ballSave',
    'lock1',
    'lock2',
    'lock3',
    'multiball',
    'jackpot',
    'frenzy',
    'mult2x',
    'mult3x',
    'mult4x',
    'mult6x',
    'mult8x',
    'combo',
    'kickback',
    'skillShot',
    'decorative',
  ]).default('decorative'),
});

export const TableConfigSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  subtitle: z.string().default(''),
  author: z.string().default('HYPERBALL Studio'),
  description: z.string().default(''),
  dimensions: z.object({
    width: z.number().default(560),
    height: z.number().default(1080),
    ballRadius: z.number().default(13.5),
    slopeDeg: z.number().default(6.5),
    shooterWallX: z.number().default(502),
  }).default({}),
  theme: z.object({
    cabinetColor: z.string().default('#0b1020'),
    cabinetTrimColor: z.string().default('#00f0ff'),
    railMetal: z.enum(['chrome', 'brass', 'obsidian']).default('chrome'),
    playfieldBg: z.string().default('#0a0e1d'),
    playfieldBgSecondary: z.string().default('#141c38'),
    primaryGlow: z.string().default('#00f0ff'),
    secondaryGlow: z.string().default('#ff2bd6'),
    tertiaryGlow: z.string().default('#ffd166'),
    dmdColor: z.enum(['amber', 'cyan', 'magenta', 'emerald']).default('cyan'),
    artStyle: z.enum(['cybergrid', 'artdeco', 'cosmic']).default('cybergrid'),
    artworkTitle: z.string().default('NEON OVERDRIVE'),
    musicStyle: z.enum(['synthwave', 'clockwork', 'cosmic']).default('synthwave'),
  }),
  physics: z.object({
    gravity: z.number().min(400).max(1800).default(880),
    rollingDrag: z.number().min(0).max(0.5).default(0.055),
    ballRestitution: z.number().min(0.2).max(0.95).default(0.62),
    flipperSpeed: z.number().min(12).max(38).default(24),
    flipperReturnSpeed: z.number().min(8).max(28).default(16),
    plungerMaxSpeed: z.number().min(900).max(2600).default(1780),
    maxBallSpeed: z.number().min(1400).max(3200).default(2250),
  }).default({}),
  rules: z.object({
    ballsPerGame: z.number().int().min(1).max(10).default(3),
    ballSaveSeconds: z.number().min(0).max(30).default(10),
    multiballLockCount: z.number().int().min(1).max(5).default(2),
    multiballBallCount: z.number().int().min(2).max(4).default(3),
    jackpotBase: z.number().min(10000).default(75000),
    frenzyDuration: z.number().min(5).max(45).default(16),
  }).default({}),
  plunger: z.object({
    x: z.number().default(525),
    restY: z.number().default(992),
    laneTopY: z.number().default(224),
    gateTop: Vec2Schema.default([544, 172]),
    gateBottom: Vec2Schema.default([502, 224]),
  }).default({}),
  walls: z.array(WallDefSchema).default([]),
  posts: z.array(PostDefSchema).default([]),
  flippers: z.array(FlipperDefSchema).min(2),
  bumpers: z.array(BumperDefSchema).default([]),
  slingshots: z.array(SlingshotDefSchema).default([]),
  targets: z.array(TargetDefSchema).default([]),
  rollovers: z.array(RolloverDefSchema).default([]),
  spinners: z.array(SpinnerDefSchema).default([]),
  saucers: z.array(SaucerDefSchema).default([]),
  ramps: z.array(RampDefSchema).default([]),
  inserts: z.array(InsertDefSchema).default([]),
});

export type Vec2 = z.infer<typeof Vec2Schema>;
export type RampPoint = z.infer<typeof RampPointSchema>;
export type WallDef = z.infer<typeof WallDefSchema>;
export type PostDef = z.infer<typeof PostDefSchema>;
export type FlipperDef = z.infer<typeof FlipperDefSchema>;
export type BumperDef = z.infer<typeof BumperDefSchema>;
export type SlingshotDef = z.infer<typeof SlingshotDefSchema>;
export type TargetDef = z.infer<typeof TargetDefSchema>;
export type RolloverDef = z.infer<typeof RolloverDefSchema>;
export type SpinnerDef = z.infer<typeof SpinnerDefSchema>;
export type SaucerDef = z.infer<typeof SaucerDefSchema>;
export type RampDef = z.infer<typeof RampDefSchema>;
export type InsertDef = z.infer<typeof InsertDefSchema>;
export type TableConfig = z.infer<typeof TableConfigSchema>;

export function parseTableConfig(raw: unknown): TableConfig {
  return TableConfigSchema.parse(raw);
}
