import { useColorScheme } from 'react-native';

export const light = {
  scheme: 'light' as 'light' | 'dark',
  bg: '#F4EFE6',
  surface: '#FFFDF8',
  surface2: '#ECE5D6',
  ink: '#15231F',
  inkSoft: '#4B5C56',
  line: '#D3C9B4',
  edge: '#8D8672', // borders of things you can tap or type in (3:1 against the page)
  heading: '#123D30',
  brand: '#1F5A46',
  brandDeep: '#123D30',
  onBrand: '#FFFFFF',
  brandSoft: '#DCEBE2',
  lantern: '#F2B134',
  onLantern: '#1B1405',
  lake: '#235D70',
  lakeBg: '#DAEAF0',
  danger: '#AE3520',
  dangerBg: '#F8E0D9',
  onDanger: '#FFFFFF',
  ok: '#23703F',
  okSolid: '#1F7A45', // white-on-green badges in either theme
  okBg: '#DCEFE1',
  warnBg: '#FCE9BD',
  warnInk: '#4F3300',
  warnLine: '#D9981A',
  focus: '#0A4F66',
  shadow: 'rgba(18,40,32,0.14)',
  overlay: 'rgba(14,24,21,0.55)',
};

export type Theme = typeof light;

export const dark: Theme = {
  scheme: 'dark',
  bg: '#0E1815',
  surface: '#17251F',
  surface2: '#213430',
  ink: '#F3EFE6',
  inkSoft: '#B9C7C0',
  line: '#33473F',
  edge: '#6F877D',
  heading: '#D6EEE2',
  brand: '#48B08B',
  brandDeep: '#2F8767',
  onBrand: '#04150F',
  brandSoft: '#1D3A30',
  lantern: '#F2B134',
  onLantern: '#1B1405',
  lake: '#86C6DB',
  lakeBg: '#15323C',
  danger: '#FF9A84',
  dangerBg: '#3E1C15',
  onDanger: '#2A0A04',
  ok: '#7AD9A0',
  okSolid: '#1F7A45',
  okBg: '#143323',
  warnBg: '#3A2B0A',
  warnInk: '#FFDD97',
  warnLine: '#B98418',
  focus: '#9FD6E8',
  shadow: 'rgba(0,0,0,0.5)',
  overlay: 'rgba(0,0,0,0.65)',
};

/** The card for police at night: always its own very high contrast palette */
export const night: Theme = {
  ...dark,
  bg: '#050807',
  surface: '#0B1311',
  surface2: '#141F1C',
  ink: '#FFFFFF',
  inkSoft: '#D5E2DC',
  line: '#3A4F47',
};

export function useTheme(): Theme {
  const s = useColorScheme();
  return s === 'dark' ? dark : light;
}

export const fonts = {
  display: 'Fraunces_600SemiBold',
  displayBold: 'Fraunces_700Bold',
  displayItalic: 'Fraunces_500Medium_Italic',
  body: 'AtkinsonHyperlegible_400Regular',
  bold: 'AtkinsonHyperlegible_700Bold',
  mono: 'Menlo, Consolas, "Courier New", monospace',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 10, md: 16, lg: 22, xl: 28, pill: 999 };
export const MIN_TAP = 56;
