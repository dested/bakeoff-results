export const colors = {
  ink: '#1B1F2A',
  inkSoft: '#3A3F4D',
  paper: '#F3E7CF',
  paperDeep: '#E7D8B7',
  card: '#FBF4E4',
  cardDim: '#EFE3C8',
  red: '#C8342B',
  redDark: '#8E1F18',
  green: '#2E8B62',
  greenDark: '#1F6446',
  wood: '#8B5A2B',
  woodDark: '#5E3A18',
  gold: '#E8B93B',
  blue: '#1F4E8C',
  muted: '#6E6656',
  pink: '#F09A9A',
  white: '#FFFDF7',
};

export const fonts = {
  display: 'Anton_400Regular',
  mono: 'CourierPrime_400Regular',
  monoBold: 'CourierPrime_700Bold',
  sans: 'DMSans_400Regular',
  sansMedium: 'DMSans_500Medium',
  sansBold: 'DMSans_700Bold',
};

export const shadow = (size = 3, color = colors.ink) => ({
  shadowColor: color,
  shadowOffset: { width: size, height: size },
  shadowOpacity: 0.9,
  shadowRadius: 0,
  elevation: size,
  borderWidth: 0,
});

export const W = 430;
export const H = 932;
