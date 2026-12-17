import { Platform } from 'react-native'

export const C = {
  paper: '#F2ECDF',
  paperDeep: '#E8DFCC',
  card: '#FBF7EE',
  cardEdge: '#DCD2BC',
  ink: '#22262E',
  inkSoft: '#4A4F5A',
  muted: '#8B8574',
  line: '#D6CBB4',
  stamp: '#C8402E',
  stampDeep: '#9E2E20',
  brass: '#C08A2C',
  brassSoft: '#E8C87A',
  teal: '#2C7A70',
  tealSoft: '#BFE0D9',
  blue: '#3A5A9C',
  blueSoft: '#C9D6EE',
  plum: '#6B4A7E',
  night: '#191C23',
  white: '#FFFDF8',
  shadow: 'rgba(34,38,46,0.16)',
}

export const F = {
  display:
    Platform.OS === 'web'
      ? '"Nimbus Sans Narrow", "Arial Narrow", "DejaVu Sans", "Helvetica Neue", sans-serif'
      : 'AvenirNext-Heavy',
  serif:
    Platform.OS === 'web'
      ? '"URW Bookman", "Bookman Old Style", Georgia, "Times New Roman", serif'
      : 'Georgia',
  mono: Platform.OS === 'web' ? '"DejaVu Sans Mono", Menlo, "Courier New", monospace' : 'Menlo',
  body:
    Platform.OS === 'web'
      ? '"DejaVu Sans", "Helvetica Neue", Helvetica, Arial, sans-serif'
      : 'System',
  heavy: Platform.OS === 'web' ? '"DejaVu Sans", "Helvetica Neue", sans-serif' : 'AvenirNext-Heavy',
}

export const S = {
  // 8pt-ish spacing
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
}

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 22,
  pill: 999,
}

export const shadow = (level: 1 | 2 | 3 = 1) => {
  if (Platform.OS === 'web') {
    if (level === 1) return { boxShadow: '0 1px 0 rgba(34,38,46,0.10), 0 2px 6px rgba(34,38,46,0.10)' }
    if (level === 2) return { boxShadow: '0 2px 0 rgba(34,38,46,0.10), 0 8px 18px rgba(34,38,46,0.14)' }
    return { boxShadow: '0 3px 0 rgba(34,38,46,0.12), 0 16px 34px rgba(34,38,46,0.20)' }
  }
  if (level === 1) return { shadowColor: '#22262E', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 2 }
  if (level === 2) return { shadowColor: '#22262E', shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 5 }
  return { shadowColor: '#22262E', shadowOpacity: 0.22, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 9 }
}