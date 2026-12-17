// Pettifog design tokens. Neo-brutalist "sticker" look: thick ink outlines, hard offset shadows,
// plum courtroom, cream paper, gold brass, stamp red.
export const C = {
  ink: '#1B1026',
  plum0: '#160B22',
  plum: '#241533',
  plum2: '#33204A',
  plum3: '#46306A',
  plum4: '#5E4488',
  paper: '#FFF1D6',
  paper2: '#F5DDB0',
  paper3: '#E8C98F',
  gold: '#FFC83D',
  gold2: '#E3A100',
  red: '#EF3E36',
  red2: '#B3211B',
  green: '#27C281',
  green2: '#15855A',
  teal: '#3CC8D4',
  pink: '#FF7BAC',
  blue: '#5B83FF',
  white: '#FFFFFF',
  mute: '#B7A4D4',
  mute2: '#8A74AE',
} as const;

// font family names registered in app/_layout (expo-font). No fontWeight with these.
export const F = {
  display: 'AlfaSlabOne', // headlines, stamps, verdicts
  ui: 'Bricolage500',
  uiBold: 'Bricolage700',
  uiHeavy: 'Bricolage800',
  type: 'SpecialElite', // typewriter: evidence, court records
  marker: 'PermanentMarker', // scrawled notes
} as const;

export const R = { sm: 10, md: 16, lg: 22, xl: 30 } as const;

// hard offset shadow used by every card/button ("sticker")
export const stickerShadow = (color: string = C.ink, x = 0, y = 4) => ({
  boxShadow: `${x}px ${y}px 0px 0px ${color}`,
});
