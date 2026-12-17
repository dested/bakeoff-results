export const colors = {
  ink: '#1A0F0A',
  inkSoft: '#3D2C22',
  wood: '#2B1810',
  woodLight: '#4A2C1A',
  woodLine: '#5C3A22',
  parchment: '#F7EBD3',
  parchmentDark: '#E8D5B0',
  parchmentDeep: '#D9BF8E',
  cream: '#FFF8EA',
  gold: '#E2A93B',
  goldDark: '#B8862E',
  goldSoft: '#F0D190',
  crimson: '#C4342F',
  crimsonDark: '#8E1F1B',
  crimsonSoft: '#E86B64',
  mint: '#7FB685',
  mintDark: '#4E7A55',
  violet: '#6B4C9A',
  violetSoft: '#B39DDB',
  sky: '#457B9D',
  skySoft: '#A8C8E0',
  paper: '#FDF6E7',
  white: '#FFFFFF',
  black: '#000000',
  shadow: 'rgba(26, 15, 10, 0.35)',
  overlay: 'rgba(26, 15, 10, 0.72)',
};

export const fonts = {
  display: 'Fraunces_900Black',
  displayMed: 'Fraunces_700Bold',
  title: 'Fraunces_600SemiBold',
  titleItalic: 'Fraunces_600SemiBold_Italic',
  body: 'SpaceGrotesk_400Regular',
  bodyMed: 'SpaceGrotesk_500Medium',
  bodyBold: 'SpaceGrotesk_700Bold',
};

export const type = {
  hero: {
    fontFamily: fonts.display,
    fontSize: 38,
    lineHeight: 40,
    letterSpacing: -0.8,
    color: colors.ink,
  },
  display: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 32,
    letterSpacing: -0.5,
    color: colors.ink,
  },
  title: {
    fontFamily: fonts.displayMed,
    fontSize: 22,
    lineHeight: 26,
    letterSpacing: -0.3,
    color: colors.ink,
  },
  subtitle: {
    fontFamily: fonts.title,
    fontSize: 18,
    lineHeight: 23,
    color: colors.inkSoft,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 15.5,
    lineHeight: 22,
    color: colors.inkSoft,
  },
  bodyMed: {
    fontFamily: fonts.bodyMed,
    fontSize: 15.5,
    lineHeight: 22,
    color: colors.inkSoft,
  },
  bodyBold: {
    fontFamily: fonts.bodyBold,
    fontSize: 15.5,
    lineHeight: 22,
    color: colors.ink,
  },
  label: {
    fontFamily: fonts.bodyBold,
    fontSize: 11.5,
    lineHeight: 14,
    letterSpacing: 1.3,
    textTransform: 'uppercase' as const,
    color: colors.goldDark,
  },
  tiny: {
    fontFamily: fonts.bodyMed,
    fontSize: 12,
    lineHeight: 16,
    color: colors.inkSoft,
  },
};

export const radius = {
  sm: 8,
  md: 14,
  lg: 22,
  xl: 30,
  pill: 999,
};

export const shadow = {
  card: {
    shadowColor: colors.ink,
    shadowOpacity: 0.22,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  button: {
    shadowColor: colors.ink,
    shadowOpacity: 0.28,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 5 },
    elevation: 6,
  },
  stamp: {
    shadowColor: colors.ink,
    shadowOpacity: 0.35,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
    elevation: 12,
  },
};

export const motion = {
  spring: { damping: 14, stiffness: 220, mass: 0.8 },
  springSoft: { damping: 18, stiffness: 160, mass: 1 },
  springBounce: { damping: 9, stiffness: 280, mass: 0.7 },
  slow: { damping: 20, stiffness: 90, mass: 1.1 },
};
