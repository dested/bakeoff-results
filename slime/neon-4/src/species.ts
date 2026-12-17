import type { EcosystemPreset, PresetName, SpeciesDefinition } from './types';

export const BASE_SPECIES: SpeciesDefinition[] = [
  {
    id: 0,
    name: 'Aurelia',
    archetype: 'Vascular Weaver',
    description: 'Builds sweeping golden arterial veins with fast cytoplasmic transport.',
    hex: '#ffaa2b',
    sensorDist: 28.0,
    sensorAngleDeg: 22.0,
    turnAngleDeg: 20.0,
    moveSpeed: 1.52,
    depositAmt: 0.44,
    chiralBias: 0.0,
    pulseFreq: 0.9,
    pulseDepth: 0.12,
    // Loves own veins, follows Cyanos scouts, avoids Carminia hunters, respects Viridis edges
    affinity: [1.38, 0.36, -1.45, -0.32],
    foodWeight: 3.1,
    crowdThreshold: 2.35,
    wanderJitter: 0.08,
    arterialBoost: 0.72,
    decay: 0.985,
    diffuse: 0.42,
  },
  {
    id: 1,
    name: 'Cyanos',
    archetype: 'Dendritic Scout',
    description: 'Fast lacy tendrils darting through open space around golden arteries.',
    hex: '#00d4ff',
    sensorDist: 15.0,
    sensorAngleDeg: 46.0,
    turnAngleDeg: 38.0,
    moveSpeed: 2.35,
    depositAmt: 0.38,
    chiralBias: -0.008,
    pulseFreq: 1.5,
    pulseDepth: 0.16,
    // Repelled by thick Aurelia so it weaves delicate filigree in the gaps! Flees Carminia, dances with Viridis
    affinity: [-1.18, 0.96, -1.65, 0.48],
    foodWeight: 3.6,
    crowdThreshold: 1.55,
    wanderJitter: 0.22,
    arterialBoost: 0.28,
    decay: 0.971,
    diffuse: 0.24,
  },
  {
    id: 2,
    name: 'Carminia',
    archetype: 'Pulsing Predator',
    description: 'Throbbing crimson ganglia that hunt junctions and force vascular rerouting.',
    hex: '#ff1f6e',
    sensorDist: 9.5,
    sensorAngleDeg: 66.0,
    turnAngleDeg: 54.0,
    moveSpeed: 1.48,
    depositAmt: 0.48,
    chiralBias: 0.0,
    pulseFreq: 2.65,
    pulseDepth: 0.68, // Deep unmistakable rhythmic peristaltic pulsing!
    // Strongly self-cohesive cellular nodes; hunts Aurelia and Cyanos trails; repelled by Viridis shield
    affinity: [0.88, 1.18, 1.52, -1.05],
    foodWeight: 2.5,
    crowdThreshold: 2.05,
    wanderJitter: 0.16,
    arterialBoost: 0.15,
    decay: 0.976,
    diffuse: 0.32,
  },
  {
    id: 3,
    name: 'Viridis',
    archetype: 'Chiral Vortex',
    description: 'Asymmetric emerald swarmers that curl into spinning spiral eddies around predators.',
    hex: '#24ff86',
    sensorDist: 19.5,
    sensorAngleDeg: 36.0,
    turnAngleDeg: 30.0,
    moveSpeed: 1.82,
    depositAmt: 0.40,
    chiralBias: 0.044, // Counter-clockwise spiral vorticity!
    pulseFreq: 1.25,
    pulseDepth: 0.20,
    // Encircles Carminia wake, dances with Cyanos, avoids dense Aurelia highways
    affinity: [-0.52, 0.42, 0.56, 1.18],
    foodWeight: 2.8,
    crowdThreshold: 1.80,
    wanderJitter: 0.12,
    arterialBoost: 0.32,
    decay: 0.980,
    diffuse: 0.34,
  },
];

function cloneSpecies(overrides: Partial<SpeciesDefinition>[]): SpeciesDefinition[] {
  return BASE_SPECIES.map((sp, i) => ({
    ...sp,
    affinity: [...sp.affinity] as [number, number, number, number],
    ...(overrides[i] || {}),
  }));
}

export const PRESETS: Record<PresetName, EcosystemPreset> = {
  equilibrium: {
    id: 'equilibrium',
    label: 'Symbiosis',
    species: cloneSpecies([]),
    envParams: {
      foodDecay: 0.9985,
      cutHealRate: 0.9958,
      nutrientRegen: 0.0024,
      pulseAmp: 1.0,
    },
  },
  predation: {
    id: 'predation',
    label: 'Hunt',
    species: cloneSpecies([
      { moveSpeed: 1.72, affinity: [1.35, 0.4, -1.9, -0.3] },
      { moveSpeed: 2.65, affinity: [-1.1, 0.85, -2.1, 0.55] },
      { moveSpeed: 1.78, pulseFreq: 3.4, pulseDepth: 0.78, affinity: [1.25, 1.55, 1.4, -0.8] },
      { moveSpeed: 2.0, chiralBias: 0.052, affinity: [-0.4, 0.5, 0.9, 1.15] },
    ]),
    envParams: {
      foodDecay: 0.9982,
      cutHealRate: 0.9955,
      nutrientRegen: 0.0032,
      pulseAmp: 1.25,
    },
  },
  vortex: {
    id: 'vortex',
    label: 'Maelstrom',
    species: cloneSpecies([
      { chiralBias: 0.014, sensorDist: 24.0, moveSpeed: 1.65 },
      { chiralBias: -0.028, sensorDist: 17.0, moveSpeed: 2.45 },
      { chiralBias: 0.022, pulseFreq: 3.0, pulseDepth: 0.62 },
      { chiralBias: 0.072, sensorDist: 22.0, moveSpeed: 2.05, decay: 0.984 },
    ]),
    envParams: {
      foodDecay: 0.9986,
      cutHealRate: 0.9960,
      nutrientRegen: 0.0026,
      pulseAmp: 1.1,
    },
  },
  cathedral: {
    id: 'cathedral',
    label: 'Cathedral',
    species: cloneSpecies([
      { sensorDist: 35.0, sensorAngleDeg: 18.0, turnAngleDeg: 16.0, decay: 0.989, diffuse: 0.36 },
      { sensorDist: 20.0, sensorAngleDeg: 38.0, decay: 0.978, diffuse: 0.18 },
      { sensorDist: 11.0, sensorAngleDeg: 62.0, pulseFreq: 2.1, pulseDepth: 0.72, decay: 0.982 },
      { sensorDist: 24.0, chiralBias: 0.032, decay: 0.984, diffuse: 0.28 },
    ]),
    envParams: {
      foodDecay: 0.9988,
      cutHealRate: 0.9965,
      nutrientRegen: 0.0020,
      pulseAmp: 0.95,
    },
  },
};

export function packSpeciesParams(species: SpeciesDefinition[], target: Float32Array): void {
  const DEG = Math.PI / 180;
  for (let i = 0; i < 4; i++) {
    const s = species[i];
    const base = i * 16;
    // kinematics: sensorDist, sensorAngleRad, turnAngleRad, moveSpeed
    target[base + 0] = s.sensorDist;
    target[base + 1] = s.sensorAngleDeg * DEG;
    target[base + 2] = s.turnAngleDeg * DEG;
    target[base + 3] = s.moveSpeed;
    // behavior: depositAmt, chiralBias, pulseFreq, pulseDepth
    target[base + 4] = s.depositAmt;
    target[base + 5] = s.chiralBias;
    target[base + 6] = s.pulseFreq;
    target[base + 7] = s.pulseDepth;
    // affinity
    target[base + 8] = s.affinity[0];
    target[base + 9] = s.affinity[1];
    target[base + 10] = s.affinity[2];
    target[base + 11] = s.affinity[3];
    // ecology
    target[base + 12] = s.foodWeight;
    target[base + 13] = s.crowdThreshold;
    target[base + 14] = s.wanderJitter;
    target[base + 15] = s.arterialBoost;
  }
}

/**
 * Generates an organic petri-dish inoculation layout for up to maxAgents agents.
 * Interleaves species as i % 4 so dynamically resizing activeAgents preserves exact 4-species balance.
 */
export function buildInitialAgents(
  maxAgents: number,
  width: number,
  height: number,
  seed: number = 1337
): ArrayBuffer {
  const buf = new ArrayBuffer(maxAgents * 32); // 8 x 4 bytes per agent
  const f32 = new Float32Array(buf);
  const u32 = new Uint32Array(buf);

  // Fast Mulberry32 PRNG
  let s = seed >>> 0;
  const rand = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const cx = width * 0.5;
  const cy = height * 0.5;
  const minDim = Math.min(width, height);

  // Organic multi-colony inoculation centers across the full 16:9 dish (golden-ratio constellation)
  const goldColonies = [
    { x: width * 0.30, y: height * 0.48, r: minDim * 0.24 },
    { x: width * 0.70, y: height * 0.52, r: minDim * 0.24 },
    { x: width * 0.50, y: height * 0.27, r: minDim * 0.17 },
    { x: width * 0.50, y: height * 0.74, r: minDim * 0.17 },
    { x: width * 0.14, y: height * 0.25, r: minDim * 0.13 },
    { x: width * 0.86, y: height * 0.76, r: minDim * 0.13 },
  ];

  const cyanColonies = [
    { x: width * 0.50, y: height * 0.50, r: minDim * 0.38 },
    { x: width * 0.18, y: height * 0.72, r: minDim * 0.20 },
    { x: width * 0.82, y: height * 0.26, r: minDim * 0.20 },
  ];

  const crimsonNodes = [
    { x: width * 0.38, y: height * 0.38, r: minDim * 0.08 },
    { x: width * 0.62, y: height * 0.62, r: minDim * 0.08 },
    { x: width * 0.64, y: height * 0.34, r: minDim * 0.07 },
    { x: width * 0.36, y: height * 0.68, r: minDim * 0.07 },
    { x: width * 0.19, y: height * 0.48, r: minDim * 0.065 },
    { x: width * 0.81, y: height * 0.52, r: minDim * 0.065 },
  ];

  const viridisEddies = [
    { x: width * 0.44, y: height * 0.54, r: minDim * 0.14 },
    { x: width * 0.57, y: height * 0.44, r: minDim * 0.14 },
    { x: width * 0.24, y: height * 0.32, r: minDim * 0.12 },
    { x: width * 0.76, y: height * 0.68, r: minDim * 0.12 },
    { x: width * 0.27, y: height * 0.78, r: minDim * 0.10 },
    { x: width * 0.73, y: height * 0.22, r: minDim * 0.10 },
  ];

  const TAU = Math.PI * 2;
  // Subtle randomized global jitter per reseed so every dish is unique
  const rotJitter = (rand() - 0.5) * 0.45;
  const cosR = Math.cos(rotJitter);
  const sinR = Math.sin(rotJitter);

  for (let i = 0; i < maxAgents; i++) {
    const sp = i & 3;
    const base = i * 8;
    let x = cx;
    let y = cy;
    let angle = rand() * TAU;

    // 14% gentle full-dish pioneers so the whole screen connects quickly without empty corners
    const isPioneer = rand() < 0.14;

    if (isPioneer) {
      x = 24 + rand() * (width - 48);
      y = 24 + rand() * (height - 48);
      // Slightly oriented toward center or swirl tangent
      angle = Math.atan2(cy - y, cx - x) + (rand() - 0.5) * 2.2;
    } else if (sp === 0) {
      // Aurelia: curved vascular ring arcs facing inward & tangentially
      const col = goldColonies[(i >> 2) % goldColonies.length];
      const theta = rand() * TAU;
      const radialSpread = col.r * (0.48 + 0.52 * Math.sqrt(rand()));
      const lx = col.x - cx + Math.cos(theta) * radialSpread;
      const ly = col.y - cy + Math.sin(theta) * radialSpread;
      x = cx + lx * cosR - ly * sinR;
      y = cy + lx * sinR + ly * cosR;
      // Tangential + slightly inward heading -> immediate graceful bridging veins
      angle = theta + Math.PI * (0.62 + (rand() - 0.5) * 0.55) + rotJitter;
    } else if (sp === 1) {
      // Cyanos: airy dendritic clouds & outer halos exploring outward
      const col = cyanColonies[(i >> 2) % cyanColonies.length];
      const theta = rand() * TAU;
      const radialSpread = col.r * (0.32 + 0.85 * Math.pow(rand(), 0.65));
      const lx = col.x - cx + Math.cos(theta) * radialSpread;
      const ly = col.y - cy + Math.sin(theta) * radialSpread;
      x = cx + lx * cosR - ly * sinR;
      y = cy + lx * sinR + ly * cosR;
      angle = theta + (rand() - 0.5) * 1.4 + rotJitter;
    } else if (sp === 2) {
      // Carminia: tight cellular nuclei & pulsing rings
      const col = crimsonNodes[(i >> 2) % crimsonNodes.length];
      const theta = rand() * TAU;
      const radialSpread = col.r * (0.25 + 0.75 * Math.sqrt(rand()));
      const lx = col.x - cx + Math.cos(theta) * radialSpread;
      const ly = col.y - cy + Math.sin(theta) * radialSpread;
      x = cx + lx * cosR - ly * sinR;
      y = cy + lx * sinR + ly * cosR;
      angle = theta + Math.PI * 0.5 + (rand() - 0.5) * 1.1 + rotJitter;
    } else {
      // Viridis: chiral spiral eddies initialized with coherent counter-clockwise tangent
      const col = viridisEddies[(i >> 2) % viridisEddies.length];
      const theta = rand() * TAU;
      const radialSpread = col.r * (0.22 + 0.82 * Math.sqrt(rand()));
      const lx = col.x - cx + Math.cos(theta) * radialSpread;
      const ly = col.y - cy + Math.sin(theta) * radialSpread;
      x = cx + lx * cosR - ly * sinR;
      y = cy + lx * sinR + ly * cosR;
      angle = theta + Math.PI * 0.52 + (rand() - 0.5) * 0.45 + rotJitter;
    }

    // Clamp softly within margins
    x = Math.max(16, Math.min(width - 16, x));
    y = Math.max(16, Math.min(height - 16, y));

    f32[base + 0] = x;
    f32[base + 1] = y;
    f32[base + 2] = angle;
    u32[base + 3] = sp;
    f32[base + 4] = 0.85 + rand() * 0.55; // initial energy
    f32[base + 5] = rand() * TAU;         // phase
    f32[base + 6] = 0.86 + rand() * 0.28; // individual speed variation
    f32[base + 7] = 0.2;                  // state/excitation
  }

  return buf;
}
