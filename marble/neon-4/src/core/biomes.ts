import type { BiomeDef } from './types';

/**
 * 10 handcrafted architectural material worlds — sunlit stone, warm joinery wood,
 * glazed celadon ceramic, golden sandstone, basalt & brass, rose alabaster,
 * kintsugi porcelain, terracotta clockwork, ivory cloud citadel, and moonlit slate.
 * Strictly daylight, golden hour, dawn, and luminous twilight — NEVER neon on black.
 */
export const BIOMES: readonly BiomeDef[] = [
  // 0: Travertine Viaduct — Morning Sun (warm Italian limestone, terracotta bevels, brushed brass)
  {
    id: 0,
    name: 'Travertine Viaduct',
    materialId: 0,
    scaleRootMidi: 65, // F4 Lydian
    scaleIntervals: [0, 2, 4, 6, 7, 9, 11],
    chordDegrees: [0, 4, 1, 3],
    skyZenith: [0.30, 0.57, 0.85],
    skyHorizon: [0.96, 0.86, 0.72],
    fogColor: [0.93, 0.84, 0.73],
    sunColor: [1.0, 0.94, 0.82],
    sunDir: [0.48, 0.74, -0.47],
    ambientSky: [0.58, 0.68, 0.80],
    ambientGround: [0.62, 0.50, 0.39],
    tilePrimary: [0.90, 0.85, 0.75],
    tileSecondary: [0.76, 0.43, 0.31], // Terracotta side bevel
    tileTrim: [0.83, 0.66, 0.32],      // Brushed brass
    tileAccent: [0.18, 0.36, 0.58],    // Cobalt ceramic inlay
    monumentColor: [0.85, 0.79, 0.70],
    cloudColor: [0.99, 0.97, 0.93],
    soundMaterial: 'stone',
    monumentStyle: 'viaduct',
    moteColor: [1.0, 0.92, 0.72],
  },

  // 1: Cedar & Bamboo Joinery — Crisp High Noon (warm hinoki timber, vermilion lacquer, iron pegs)
  {
    id: 1,
    name: 'Cedar Joinery',
    materialId: 1,
    scaleRootMidi: 67, // G4 Major Pentatonic / Lydian tint
    scaleIntervals: [0, 2, 4, 7, 9, 12, 14],
    chordDegrees: [0, 3, 4, 2],
    skyZenith: [0.38, 0.65, 0.79],
    skyHorizon: [0.88, 0.92, 0.88],
    fogColor: [0.84, 0.89, 0.86],
    sunColor: [1.0, 0.97, 0.89],
    sunDir: [-0.42, 0.82, -0.39],
    ambientSky: [0.56, 0.70, 0.76],
    ambientGround: [0.52, 0.44, 0.32],
    tilePrimary: [0.82, 0.67, 0.47],   // Hinoki cedar
    tileSecondary: [0.58, 0.38, 0.24], // Walnut mortise trim
    tileTrim: [0.78, 0.24, 0.18],      // Vermilion lacquer accent
    tileAccent: [0.27, 0.42, 0.30],    // Bamboo sage
    monumentColor: [0.73, 0.69, 0.62],
    cloudColor: [0.97, 0.98, 0.96],
    soundMaterial: 'wood',
    monumentStyle: 'pagoda',
    moteColor: [0.98, 0.88, 0.78],
  },

  // 2: Celadon Kiln & Water Garden — Soft Afternoon (jade crackle ceramic, white stone, river mist)
  {
    id: 2,
    name: 'Celadon Kiln',
    materialId: 2,
    scaleRootMidi: 62, // D4 Major 9
    scaleIntervals: [0, 2, 4, 6, 7, 9, 11],
    chordDegrees: [0, 2, 4, 3],
    skyZenith: [0.47, 0.71, 0.78],
    skyHorizon: [0.89, 0.93, 0.91],
    fogColor: [0.84, 0.90, 0.89],
    sunColor: [0.98, 0.97, 0.92],
    sunDir: [0.55, 0.69, -0.47],
    ambientSky: [0.58, 0.75, 0.76],
    ambientGround: [0.48, 0.56, 0.52],
    tilePrimary: [0.69, 0.83, 0.78],   // Celadon jade glaze
    tileSecondary: [0.88, 0.86, 0.81], // Porcelain clay foot
    tileTrim: [0.84, 0.70, 0.38],      // Gold glaze rim
    tileAccent: [0.23, 0.53, 0.55],    // Deep teal glaze
    monumentColor: [0.78, 0.85, 0.83],
    cloudColor: [0.96, 0.98, 0.98],
    soundMaterial: 'ceramic',
    monumentStyle: 'kiln',
    moteColor: [0.98, 0.90, 0.92], // Drifting pale blossom petals
  },

  // 3: Ochre Canyon Aqueduct — Golden Hour (carved burnt-sienna sandstone, copper patina, long shadows)
  {
    id: 3,
    name: 'Ochre Aqueduct',
    materialId: 3,
    scaleRootMidi: 69, // A4 Mixolydian / Dorian glow
    scaleIntervals: [0, 2, 4, 5, 7, 9, 10],
    chordDegrees: [0, 6, 3, 4],
    skyZenith: [0.24, 0.37, 0.68],
    skyHorizon: [0.98, 0.64, 0.37],
    fogColor: [0.94, 0.67, 0.44],
    sunColor: [1.0, 0.82, 0.55],
    sunDir: [0.76, 0.44, -0.48],
    ambientSky: [0.68, 0.58, 0.56],
    ambientGround: [0.66, 0.40, 0.24],
    tilePrimary: [0.86, 0.60, 0.39],   // Sunlit ochre sandstone
    tileSecondary: [0.63, 0.34, 0.22], // Deep canyon sienna
    tileTrim: [0.34, 0.64, 0.57],      // Verdigris copper patina
    tileAccent: [0.92, 0.74, 0.36],    // Burnished gold
    monumentColor: [0.79, 0.55, 0.39],
    cloudColor: [1.0, 0.86, 0.70],
    soundMaterial: 'sandstone',
    monumentStyle: 'aqueduct',
    moteColor: [1.0, 0.85, 0.54],
  },

  // 4: Basalt & Brass Observatory — Luminous Apricot Twilight (honed stone, gleaming astrolabe brass, alabaster inlay)
  {
    id: 4,
    name: 'Brass Observatory',
    materialId: 4,
    scaleRootMidi: 64, // E4 Dorian
    scaleIntervals: [0, 2, 3, 5, 7, 9, 10],
    chordDegrees: [0, 3, 5, 4],
    skyZenith: [0.27, 0.37, 0.59],
    skyHorizon: [0.89, 0.68, 0.58],
    fogColor: [0.74, 0.64, 0.65],
    sunColor: [1.0, 0.84, 0.66],
    sunDir: [-0.66, 0.46, -0.59],
    ambientSky: [0.54, 0.56, 0.72],
    ambientGround: [0.46, 0.40, 0.38],
    tilePrimary: [0.42, 0.44, 0.48],   // Honed mineral basalt (mid-tone, sunlit, never black!)
    tileSecondary: [0.79, 0.76, 0.71], // Alabaster stone rim
    tileTrim: [0.88, 0.70, 0.33],      // Astrolabe brass
    tileAccent: [0.86, 0.52, 0.36],    // Warm copper
    monumentColor: [0.55, 0.54, 0.60],
    cloudColor: [0.96, 0.82, 0.74],
    soundMaterial: 'basalt',
    monumentStyle: 'observatory',
    moteColor: [0.98, 0.82, 0.48],
  },

  // 5: Alabaster & Rose Conservatory — Dawn Mist (rose marble, fluted white alabaster, rose-gold filigree)
  {
    id: 5,
    name: 'Rose Conservatory',
    materialId: 5,
    scaleRootMidi: 60, // C4 Major 9 / Lydian
    scaleIntervals: [0, 2, 4, 7, 9, 11, 14],
    chordDegrees: [0, 4, 2, 3],
    skyZenith: [0.55, 0.64, 0.83],
    skyHorizon: [0.97, 0.83, 0.82],
    fogColor: [0.94, 0.85, 0.85],
    sunColor: [1.0, 0.91, 0.87],
    sunDir: [0.45, 0.62, -0.64],
    ambientSky: [0.72, 0.68, 0.78],
    ambientGround: [0.68, 0.55, 0.55],
    tilePrimary: [0.92, 0.84, 0.83],   // Pale rose marble
    tileSecondary: [0.79, 0.60, 0.61], // Dusty terracotta rose
    tileTrim: [0.87, 0.67, 0.56],      // Rose-gold brass
    tileAccent: [0.48, 0.59, 0.52],    // Conservatory eucalyptus
    monumentColor: [0.89, 0.82, 0.82],
    cloudColor: [1.0, 0.94, 0.93],
    soundMaterial: 'marble',
    monumentStyle: 'conservatory',
    moteColor: [1.0, 0.88, 0.86],
  },

  // 6: Kintsugi Porcelain Sanctuary — High Zenith Sun (ivory glazed porcelain, molten gold seams, cobalt trim)
  {
    id: 6,
    name: 'Kintsugi Sanctuary',
    materialId: 6,
    scaleRootMidi: 63, // Eb4 Lydian
    scaleIntervals: [0, 2, 4, 6, 7, 9, 11],
    chordDegrees: [0, 1, 4, 3],
    skyZenith: [0.34, 0.58, 0.84],
    skyHorizon: [0.93, 0.94, 0.90],
    fogColor: [0.88, 0.91, 0.90],
    sunColor: [1.0, 0.98, 0.90],
    sunDir: [0.36, 0.83, -0.42],
    ambientSky: [0.60, 0.72, 0.86],
    ambientGround: [0.60, 0.56, 0.48],
    tilePrimary: [0.95, 0.93, 0.88],   // Ivory glazed porcelain
    tileSecondary: [0.22, 0.35, 0.57], // Deep cobalt ceramic border
    tileTrim: [0.92, 0.74, 0.28],      // Molten kintsugi gold
    tileAccent: [0.76, 0.34, 0.25],    // Seal cinnabar
    monumentColor: [0.88, 0.88, 0.86],
    cloudColor: [0.99, 0.99, 0.98],
    soundMaterial: 'porcelain',
    monumentStyle: 'sanctuary',
    moteColor: [1.0, 0.90, 0.55],
  },

  // 7: Terracotta Clockwork Spire — Amber Cloudbreak (kiln red clay, sunlit cream mortar, aged bronze)
  {
    id: 7,
    name: 'Kiln Clockwork',
    materialId: 7,
    scaleRootMidi: 62, // D4 Dorian / Mixolydian
    scaleIntervals: [0, 2, 4, 5, 7, 9, 10],
    chordDegrees: [0, 4, 6, 3],
    skyZenith: [0.43, 0.56, 0.69],
    skyHorizon: [0.95, 0.80, 0.63],
    fogColor: [0.90, 0.78, 0.66],
    sunColor: [1.0, 0.88, 0.70],
    sunDir: [-0.60, 0.58, -0.55],
    ambientSky: [0.64, 0.62, 0.64],
    ambientGround: [0.62, 0.42, 0.30],
    tilePrimary: [0.82, 0.51, 0.37],   // Fired kiln terracotta
    tileSecondary: [0.91, 0.84, 0.72], // Lime mortar stone
    tileTrim: [0.76, 0.59, 0.30],      // Aged clockwork bronze
    tileAccent: [0.26, 0.48, 0.47],    // Copper oxide glaze
    monumentColor: [0.78, 0.60, 0.49],
    cloudColor: [0.99, 0.90, 0.79],
    soundMaterial: 'stone',
    monumentStyle: 'observatory',
    moteColor: [1.0, 0.84, 0.62],
  },

  // 8: Ivory Cloud Citadel — Crisp Alpine Zenith (bright white carved limestone, sky-blue tiles, silver brass)
  {
    id: 8,
    name: 'Cloud Citadel',
    materialId: 8,
    scaleRootMidi: 67, // G4 Lydian
    scaleIntervals: [0, 2, 4, 6, 7, 9, 11],
    chordDegrees: [0, 2, 3, 4],
    skyZenith: [0.29, 0.56, 0.86],
    skyHorizon: [0.87, 0.93, 0.98],
    fogColor: [0.85, 0.91, 0.97],
    sunColor: [1.0, 0.99, 0.95],
    sunDir: [0.50, 0.78, -0.37],
    ambientSky: [0.60, 0.76, 0.92],
    ambientGround: [0.62, 0.64, 0.68],
    tilePrimary: [0.93, 0.94, 0.95],   // Sun-bleached limestone
    tileSecondary: [0.47, 0.66, 0.82], // Delft sky ceramic
    tileTrim: [0.85, 0.73, 0.42],      // Champagne gold
    tileAccent: [0.22, 0.43, 0.67],    // Azure inlay
    monumentColor: [0.86, 0.90, 0.94],
    cloudColor: [1.0, 1.0, 1.0],
    soundMaterial: 'marble',
    monumentStyle: 'viaduct',
    moteColor: [0.92, 0.97, 1.0],
  },

  // 9: Silver Slate Atelier — Moonlit Silver-Ivory Mist (bright pearlescent silver sky, dove slate, burnished gold)
  {
    id: 9,
    name: 'Silver Atelier',
    materialId: 9,
    scaleRootMidi: 65, // F4 Mixolydian / Major 9
    scaleIntervals: [0, 2, 4, 7, 9, 10, 12],
    chordDegrees: [0, 5, 3, 4],
    skyZenith: [0.35, 0.46, 0.63],
    skyHorizon: [0.83, 0.86, 0.91],
    fogColor: [0.78, 0.82, 0.88],
    sunColor: [0.96, 0.95, 0.90],
    sunDir: [-0.48, 0.66, -0.58],
    ambientSky: [0.62, 0.68, 0.78],
    ambientGround: [0.50, 0.52, 0.58],
    tilePrimary: [0.66, 0.70, 0.75],   // Pale dove slate
    tileSecondary: [0.86, 0.84, 0.78], // Cream limestone trim
    tileTrim: [0.90, 0.73, 0.34],      // Gilded brass
    tileAccent: [0.74, 0.42, 0.35],    // Warm rust clay
    monumentColor: [0.70, 0.74, 0.80],
    cloudColor: [0.94, 0.95, 0.98],
    soundMaterial: 'porcelain',
    monumentStyle: 'sanctuary',
    moteColor: [0.96, 0.94, 0.84],
  },
];

export function getBiome(index: number): BiomeDef {
  const n = BIOMES.length;
  return BIOMES[((index % n) + n) % n];
}
