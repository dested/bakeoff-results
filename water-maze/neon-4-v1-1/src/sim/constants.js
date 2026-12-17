// Shared simulation constants across WebGPU, WebGL2, Maze/SDF, Audio, and UI

export const NX = 512;
export const NY = 288;
export const NCELLS = NX * NY;

export const NX1 = NX >> 1; // 256
export const NY1 = NY >> 1; // 144
export const NX2 = NX >> 2; // 128
export const NY2 = NY >> 2; // 72

export const FIXED_DT = 1.0 / 60.0;

// Cell type codes (matching WGSL & GLSL)
export const CELL_AIR = 0;
export const CELL_FLUID = 1;
export const CELL_SOLID = 2;

// Visualization modes
export const VIEW_MODES = [
  { id: 0, key: 'water', label: 'Crystal Water', desc: 'Refractive Beer-Lambert optics, Fresnel glints & foam' },
  { id: 1, key: 'fluorescein', label: 'Bioluminescent Dye', desc: 'Dark-tank fluorescein current & stagnant depth contrast' },
  { id: 2, key: 'pressure', label: 'Hydrostatic Pressure', desc: 'Real-time Pascal pressure field & velocity streamlines' },
  { id: 3, key: 'particles', label: 'Raw Particle Cloud', desc: 'Unfiltered multi-million particle velocity inspector' },
];

// Particle pool presets (calibrated with ~160k cell-equivalents headroom so NO maze ever runs dry before breakthrough!)
export const PARTICLE_TIERS = [
  { id: '500k', label: '500K', count: 524288, restDens: 4.5 },
  { id: '1m', label: '1.0M', count: 1048576, restDens: 7.5 },
  { id: '2.5m', label: '2.5M', count: 2621440, restDens: 16.0 },
  { id: '4m', label: '4.0M', count: 4194304, restDens: 26.0 },
];

// Maze architecture presets — every wall is aligned to 4-cell Level-2 Multigrid blocks!
export const MAZE_PRESETS = [
  {
    id: 'labyrinth',
    name: 'Hydro-Labyrinth',
    subtitle: '17 × 9 · Classic Siphon Maze',
    cols: 17,
    rows: 9,
    corridor: 24,
    wall: 4,
    marginX: 16,
    marginY: 16,
    defaultSeed: 4092,
  },
  {
    id: 'cathedral',
    name: 'Cathedral Siphon',
    subtitle: '15 × 8 · Deep U-Bend Chambers',
    cols: 15,
    rows: 8,
    corridor: 24,
    wall: 8,
    marginX: 12,
    marginY: 12,
    defaultSeed: 7711,
  },
  {
    id: 'aqueduct',
    name: 'Braided Aqueduct',
    subtitle: '25 × 13 · Multi-Path Race',
    cols: 25,
    rows: 13,
    corridor: 16,
    wall: 4,
    marginX: 4,
    marginY: 12,
    defaultSeed: 2048,
  },
  {
    id: 'megamaze',
    name: 'Micro-Megamaze',
    subtitle: '41 × 21 · 861 Capillary Rooms',
    cols: 41,
    rows: 21,
    corridor: 8,
    wall: 4,
    marginX: 8,
    marginY: 16,
    defaultSeed: 9104,
  },
  {
    id: 'spiral',
    name: 'Nautilus Cascade',
    subtitle: '17 × 9 · Nested Spiral Locks',
    cols: 17,
    rows: 9,
    corridor: 24,
    wall: 4,
    marginX: 16,
    marginY: 16,
    defaultSeed: 3141,
  },
  {
    id: 'sandbox',
    name: 'Hydraulic Tank',
    subtitle: 'Open Acrylic Sculpture',
    cols: 17,
    rows: 9,
    corridor: 24,
    wall: 4,
    marginX: 16,
    marginY: 16,
    defaultSeed: 1001,
  },
];

// Interactive mouse tools
export const TOOLS = [
  { id: 'pour', label: 'Pour Jet', shortcut: '1' },
  { id: 'dye', label: 'Dye Jet', shortcut: '2' },
  { id: 'carve', label: 'Carve Wall', shortcut: '3' },
  { id: 'wall', label: 'Build Dam', shortcut: '4' },
];
