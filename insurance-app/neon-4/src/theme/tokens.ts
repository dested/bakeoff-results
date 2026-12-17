// Harbor & Pine Mutual — Design System Tokens
// Grounded lakeside heritage palette (Deep Pine, Warm Birch Paper, Lantern Amber, Lake Slate)
// Engineered for high legibility in rain, glare, low light, and for 74-year-old eyes (WCAG AAA body contrast).

export const PALETTE = {
  // Surfaces
  birchPaper: '#F6F2EA',      // Main warm paper canvas — calm, low glare
  birchElevated: '#FFFDF9',   // Clean elevated card surface
  birchMuted: '#EAE2D4',      // Secondary card / chip background
  birchBorder: '#D5CBB8',     // Tactile warm hairline border
  birchBorderStrong: '#B5A790',

  // Primary Brand — Deep Conifer Pine (NOT blue!)
  pineDeep: '#16302B',        // Primary dark forest pine
  pineMid: '#214840',         // Interactive pine surface / hover
  pineSoft: '#DCE7E2',        // Soft sage tint for positive/covered highlights
  pineText: '#14332C',        // High-contrast pine text on sage tint

  // Urgent / Action / Warm Lantern Amber-Terracotta (colorblind-safe paired with icons & bold text)
  lantern: '#B84715',         // Primary action / "Something happened" / "Waiting on you"
  lanternDeep: '#8F340C',     // Pressed lantern
  lanternSoft: '#FBECE4',     // Warm soft amber tint
  lanternBorder: '#DF9B7A',

  // Caution / "It Depends" / Offline Queue Ochre
  ochre: '#8A5A10',           // High-contrast warm ochre ink (>6:1 on birch)
  ochreBg: '#F9F0DB',         // Warm amber-cream banner background
  ochreBorder: '#D8B468',

  // Negative / "No, not covered" — Calm Deep Clay (never harsh neon red)
  clay: '#8F2D27',
  claySoft: '#F9E6E4',
  clayBorder: '#DDA4A0',

  // Positive / Covered / Paid / Synced — Deep Moss
  moss: '#1E5B43',
  mossSoft: '#E2F1EA',
  mossBorder: '#97C4B0',

  // Typography Ink
  ink: '#161D1B',             // Primary ink (>14:1 contrast on birchPaper)
  inkSecondary: '#3E4A46',    // Secondary ink (>8:1 contrast on birchPaper)
  inkMuted: '#5B6863',        // Muted caption ink (>5.2:1 contrast on birchPaper)
  inkOnDark: '#FAF6EE',       // Crisp warm ivory on deep pine
  inkOnDarkMuted: '#C7D6D1',  // Muted warm sage-white on deep pine

  // Officer Night-Read Insurance Card Palette
  nightBg: '#0B1210',         // Deep night surround
  nightCard: '#FFFDF8',       // Luminous glare-balanced white-cream card
  nightInk: '#0D1311',        // Maximum-contrast ink for police officer in the dark
  nightAccent: '#16302B',
  nightDarkCard: '#14221E',   // Alternate low-glare dark mode card
  nightDarkInk: '#F7F3EA',
} as const;

export const FONTS = {
  display: 'Fraunces_600SemiBold',
  displayBold: 'Fraunces_700Bold',
  body: 'AtkinsonHyperlegibleNext_400Regular',
  bodyMedium: 'AtkinsonHyperlegibleNext_500Medium',
  bodySemiBold: 'AtkinsonHyperlegibleNext_600SemiBold',
  bodyBold: 'AtkinsonHyperlegibleNext_700Bold',
  mono: 'IBMPlexMono_500Medium',
  monoBold: 'IBMPlexMono_600SemiBold',
} as const;

export type TextScalePreset = 'standard' | 'large' | 'largest';

export const TEXT_SCALE_MULTIPLIER: Record<TextScalePreset, number> = {
  standard: 1.0,
  large: 1.2,
  largest: 1.42,
};

export const RADII = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  pill: 999,
} as const;

export const SPACING = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
} as const;
