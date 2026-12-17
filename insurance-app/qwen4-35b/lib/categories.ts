import type { MaterialCommunityIcons } from '@expo/vector-icons';

export type CategoryId =
  | 'animal'
  | 'crash'
  | 'water'
  | 'storm'
  | 'theft'
  | 'fire'
  | 'boat'
  | 'other';

export const CATEGORIES: {
  id: CategoryId;
  label: string;
  what: string;
  icon: React.ComponentProps<typeof MaterialCommunityIcons>['name'];
}[] = [
  { id: 'animal', label: 'Car hit an animal', what: 'Car hit an animal', icon: 'paw' },
  { id: 'crash', label: 'Car crashed', what: 'Car crash', icon: 'car' },
  { id: 'water', label: 'Water in the house', what: 'Water damage — house', icon: 'water-alert' },
  { id: 'storm', label: 'Storm or wind damage', what: 'Storm or wind damage', icon: 'weather-windy' },
  { id: 'theft', label: 'Theft or vandalism', what: 'Theft or vandalism', icon: 'shield-off' },
  { id: 'fire', label: 'Fire or smoke', what: 'Fire or smoke', icon: 'fire' },
  { id: 'boat', label: 'Boat damage', what: 'Boat damage', icon: 'sail-boat' },
  { id: 'other', label: 'Something else', what: 'Something else', icon: 'help-circle' },
];

export function categoryLabel(id: string): string {
  return CATEGORIES.find((c) => c.id === id)?.label ?? 'Something else';
}

export function categoryFromText(what: string): CategoryId {
  const s = what.toLowerCase();
  if (/deer|animal|moose|bird|elk|bear/.test(s)) return 'animal';
  if (/crash|collide|collision|accident|fender|bumper|hit a (tree|pole|car)/.test(s)) return 'crash';
  if (/water|pipe|flood|leak|burst|sink|basement/.test(s)) return 'water';
  if (/storm|wind|hail|tree|branch|ice|snow/.test(s)) return 'storm';
  if (/theft|steal|stolen|break.?in|vandal|hail?bolt/.test(s)) return 'theft';
  if (/fire|smoke|burn/.test(s)) return 'fire';
  if (/boat|motor|prop|dock|hull|marine/.test(s)) return 'boat';
  return 'other';
}

export const WHERE_PRESETS: Record<string, string[]> = {
  animal: ['On Cedar Lake Road', 'Near the marina lot', 'County Road 7', 'Other place…'],
  crash: ['On Cedar Lake Road', 'Marina lot', 'Near the post office', 'Other place…'],
  water: ['At my house — 14 Birch Point Rd', 'At the cabin', 'Other place…'],
  storm: ['At my house — 14 Birch Point Rd', 'On the road', 'Other place…'],
  theft: ['At my house — 14 Birch Point Rd', 'Boat or car stolen', 'Other place…'],
  fire: ['At my house — 14 Birch Point Rd', 'Other place…'],
  boat: ['On the lake', 'At the marina dock', 'On the trailer', 'Other place…'],
  other: ['At my house — 14 Birch Point Rd', 'On Cedar Lake Road', 'Other place…'],
};

export const WHEN_OPTIONS: { label: string; ms: number }[] = [
  { label: 'Just now', ms: 0 },
  { label: 'This morning', ms: -6 * 3600e3 },
  { label: 'This afternoon', ms: -3 * 3600e3 },
  { label: 'Last night', ms: -14 * 3600e3 },
  { label: 'Yesterday', ms: -86400e3 },
];

export const PEOPLE_OPTIONS = [
  'Just me',
  'Another driver',
  'Passengers',
  'Pedestrians',
  'Only an animal',
];