export type ToolName = 'feed' | 'cut' | 'seed' | 'swirl' | 'pulse';

export const TOOL_ID: Record<ToolName, number> = {
  feed: 1,
  cut: 2,
  seed: 3,
  swirl: 4,
  pulse: 5,
};

export type PresetName = 'equilibrium' | 'predation' | 'vortex' | 'cathedral';

export interface BrushState {
  active: boolean;
  tool: ToolName;
  seedSpecies: number; // 0..3 or 4 for mixed
  prevX: number; // normalized 0..1
  prevY: number; // normalized 0..1
  currX: number; // normalized 0..1
  currY: number; // normalized 0..1
  velX: number;  // sim pixels / frame
  velY: number;  // sim pixels / frame
  radius: number; // in sim pixels at 1920 reference
  strength: number;
  cursorVisible: boolean;
}

export interface SpeciesDefinition {
  id: number;
  name: string;
  archetype: string;
  description: string;
  hex: string;
  // Kinematics
  sensorDist: number;
  sensorAngleDeg: number;
  turnAngleDeg: number;
  moveSpeed: number;
  // Behavior
  depositAmt: number;
  chiralBias: number; // rad/frame (non-zero creates vortices)
  pulseFreq: number;  // rad/sec
  pulseDepth: number; // 0..1 modulation of speed
  // 4-species attraction/repulsion matrix
  affinity: [number, number, number, number];
  // Ecology
  foodWeight: number;
  crowdThreshold: number;
  wanderJitter: number;
  arterialBoost: number;
  // Trail field parameters
  decay: number;
  diffuse: number;
}

export interface EcosystemPreset {
  id: PresetName;
  label: string;
  species: SpeciesDefinition[];
  envParams: {
    foodDecay: number;
    cutHealRate: number;
    nutrientRegen: number;
    pulseAmp: number;
  };
}

export interface SimTelemetry {
  agents: number;
  species: number;
  fps: number;
  backend: 'webgpu' | 'webgl2';
  tool: ToolName;
  preset: PresetName;
  width: number;
  height: number;
  paused: boolean;
  activity: number;
}

export interface SlimeEngine {
  readonly backend: 'webgpu' | 'webgl2';
  readonly maxAgents: number;
  activeAgents: number;
  simWidth: number;
  simHeight: number;
  resize(width: number, height: number, dpr: number): void;
  setPreset(preset: EcosystemPreset): void;
  reseed(seed?: number): void;
  prewarm(steps: number, maxMs: number): void;
  step(dt: number, time: number, brush: BrushState, filmMode: boolean): void;
  render(time: number, brush: BrushState, filmMode: boolean): void;
  setActiveAgents(count: number): void;
  getAliveSpeciesCount(): number;
  destroy(): void;
}
