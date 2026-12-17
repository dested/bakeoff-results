// Tiny Claims — the look. Sticker-book courtroom: thick ink outlines, hard shadows, loud colours.
export const C = {
  ink: '#1B1530', // outlines, text, the night-time courtroom
  ink2: '#2B2247',
  ink3: '#3D3263',
  paper: '#FFF3DC', // warm cream page
  paper2: '#F7E4C1',
  card: '#FFFFFF',
  yellow: '#FFC83D', // primary — the colour of fries
  orange: '#FF9A3D',
  red: '#FF4B3E', // GUILTY
  green: '#1FC98E', // NOT GUILTY
  violet: '#7B5CFF',
  pink: '#FF8FB8',
  blue: '#4CB8FF',
  muted: '#8B819E',
  line: '#E9D7B4',
  white: '#FFFFFF',
} as const;

export const F = {
  display: 'BowlbyOne_400Regular', // chunky headlines
  body: 'Nunito_700Bold',
  bold: 'Nunito_800ExtraBold',
  black: 'Nunito_900Black',
  type: 'SpecialElite_400Regular', // typewriter, for court paperwork
} as const;

export const OUTLINE = 3; // standard ink outline width
export const R = { sm: 10, md: 16, lg: 22, xl: 30 } as const;
