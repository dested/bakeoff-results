export const C = {
  paper: '#F6F2E9',
  card: '#FFFCF4',
  cardAlt: '#FBF7EC',
  ink: '#20302A',
  inkSoft: '#54655C',
  inkFaint: '#7C8A80',
  pine: '#174434',
  pineDeep: '#0E2C22',
  pineSoft: '#E3EBE4',
  lake: '#3D7A8C',
  lakeSoft: '#E1ECEF',
  marigold: '#E8A33D',
  marigoldDeep: '#B97A1C',
  marigoldSoft: '#F9EAD2',
  amber: '#B4552D',
  amberSoft: '#F5E3D7',
  moss: '#4E7C43',
  mossSoft: '#E5EEDD',
  night: '#0B1210',
  nightCard: '#111B16',
  cream: '#F4EEDF',
  line: '#E4DCC9',
  danger: '#A93B2A',
} as const;

export const R = { sm: 12, md: 18, lg: 24, xl: 30, pill: 999 } as const;

export const shadow = {
  shadowColor: '#20302A',
  shadowOpacity: 0.08,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 5 },
  elevation: 3,
} as const;

export const F = {
  display: 'Fraunces',
  body: 'Nunito Sans',
} as const;

export const T = {
  h1: (fs: (n: number) => number) => ({
    fontFamily: F.display,
    fontWeight: '700' as const,
    fontSize: fs(30),
    color: C.ink,
    lineHeight: fs(36),
  }),
  h2: (fs: (n: number) => number) => ({
    fontFamily: F.display,
    fontWeight: '600' as const,
    fontSize: fs(22),
    color: C.ink,
    lineHeight: fs(28),
  }),
  body: (fs: (n: number) => number) => ({
    fontFamily: F.body,
    fontSize: fs(16),
    color: C.ink,
    lineHeight: fs(24),
  }),
  bodyBold: (fs: (n: number) => number) => ({
    fontFamily: F.body,
    fontSize: fs(16),
    color: C.ink,
    fontWeight: '700' as const,
    lineHeight: fs(23),
  }),
  small: (fs: (n: number) => number) => ({
    fontFamily: F.body,
    fontSize: fs(14),
    color: C.inkSoft,
    lineHeight: fs(20),
  }),
};

export const money = (n: number) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });

export const DAY = 86400000;

export function fmtDate(iso: string | number | Date, opts?: Intl.DateTimeFormatOptions) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-US', opts ?? { month: 'short', day: 'numeric', year: 'numeric' });
}

export function fmtDateTime(iso: string | number | Date) {
  const d = new Date(iso);
  return d.toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function timeAgo(iso: string | number | Date) {
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr${hrs > 1 ? 's' : ''} ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days} day${days > 1 ? 's' : ''} ago`;
  return fmtDate(iso);
}

export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5) return 'Still up';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
}