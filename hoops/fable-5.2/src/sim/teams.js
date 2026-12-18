// The Riot Circuit: an invented league. Every team, city and player here is fictional.
// stats are 1..10:  spd speed | three long range | dunk | stl steals/hands | blk blocks/boards | pwr strength
// body: height in metres, build = width multiplier (1 = average), skin = colour.
// hair.style: bald | buzz | afro | mohawk | flattop | ponytail | dreads | long | bun | spiky
// extras (any of): headband, goggles, sleeveL, sleeveR, kneepads, beard, goatee, mustache, wristbands, hightops
export const LEAGUE = { name: 'THE RIOT CIRCUIT', short: 'RC', game: 'RIM RIOT' };

export const TEAMS = [
  {
    id: 'surge', city: 'Volt City', name: 'Surge', abbr: 'VLT',
    colors: { primary: '#ffd21a', secondary: '#16208c', trim: '#ffffff', text: '#16208c' },
    motto: 'Ten thousand volts, two players.',
    players: [
      { id: 'marlowe', name: 'Jett Marlowe', short: 'MARLOWE', nick: 'Livewire', number: 7, pos: 'G',
        height: 1.86, build: 0.9, skin: '#8a5a3c', hair: { style: 'mohawk', color: '#ffe14a' }, extras: ['goggles', 'wristbands'],
        stats: { spd: 10, three: 8, dunk: 5, stl: 7, blk: 2, pwr: 3 } },
      { id: 'banks', name: 'Dozer Banks', short: 'BANKS', nick: 'Dozer', number: 44, pos: 'C',
        height: 2.16, build: 1.32, skin: '#4a2f22', hair: { style: 'bald', color: '#111111' }, extras: ['beard', 'headband', 'kneepads'],
        stats: { spd: 4, three: 3, dunk: 9, stl: 3, blk: 8, pwr: 10 } },
    ],
  },
  {
    id: 'furnace', city: 'Ember Heights', name: 'Furnace', abbr: 'EMB',
    colors: { primary: '#e3261b', secondary: '#17171c', trim: '#ff9a1f', text: '#ffffff' },
    motto: 'Stoked since the first whistle.',
    players: [
      { id: 'vantoro', name: 'Rico Vantoro', short: 'VANTORO', nick: 'Updraft', number: 1, pos: 'F',
        height: 2.0, build: 1.0, skin: '#b9794c', hair: { style: 'afro', color: '#1a1210' }, extras: ['sleeveR', 'hightops'],
        stats: { spd: 8, three: 5, dunk: 10, stl: 5, blk: 5, pwr: 5 } },
      { id: 'grady', name: 'Moses Grady', short: 'GRADY', nick: 'Anvil', number: 33, pos: 'F',
        height: 2.07, build: 1.2, skin: '#5b3a29', hair: { style: 'flattop', color: '#0f0f0f' }, extras: ['goatee', 'kneepads', 'sleeveL'],
        stats: { spd: 5, three: 6, dunk: 7, stl: 6, blk: 7, pwr: 8 } },
    ],
  },
  {
    id: 'riptide', city: 'Port Meridian', name: 'Riptide', abbr: 'PMR',
    colors: { primary: '#00b8a9', secondary: '#0a2342', trim: '#ffffff', text: '#ffffff' },
    motto: 'The tide always comes back.',
    players: [
      { id: 'cross', name: 'Zadie Cross', short: 'CROSS', nick: 'Longshot', number: 21, pos: 'G',
        height: 1.82, build: 0.84, skin: '#c98f66', hair: { style: 'ponytail', color: '#5a2a12' }, extras: ['headband', 'sleeveR'],
        stats: { spd: 7, three: 10, dunk: 4, stl: 6, blk: 3, pwr: 3 } },
      { id: 'okonjo', name: 'Bram Okonjo', short: 'OKONJO', nick: 'Lighthouse', number: 50, pos: 'C',
        height: 2.27, build: 1.02, skin: '#3b2619', hair: { style: 'buzz', color: '#0c0c0c' }, extras: ['wristbands', 'kneepads'],
        stats: { spd: 4, three: 2, dunk: 8, stl: 4, blk: 10, pwr: 7 } },
    ],
  },
  {
    id: 'yetis', city: 'Frostfall', name: 'Yetis', abbr: 'FRO',
    colors: { primary: '#e8f3ff', secondary: '#3b2a8c', trim: '#45d0ff', text: '#3b2a8c' },
    motto: 'Cold hands. Colder threes.',
    players: [
      { id: 'tanaka', name: 'Pip Tanaka', short: 'TANAKA', nick: 'Pickpocket', number: 3, pos: 'G',
        height: 1.73, build: 0.88, skin: '#e2b48c', hair: { style: 'spiky', color: '#14121a' }, extras: ['headband', 'wristbands'],
        stats: { spd: 10, three: 7, dunk: 3, stl: 10, blk: 1, pwr: 2 } },
      { id: 'halvard', name: 'Sven Halvard', short: 'HALVARD', nick: 'Avalanche', number: 99, pos: 'C',
        height: 2.12, build: 1.28, skin: '#f0c7a8', hair: { style: 'long', color: '#e6d08a' }, extras: ['beard'],
        stats: { spd: 4, three: 9, dunk: 6, stl: 4, blk: 6, pwr: 9 } },
    ],
  },
  {
    id: 'comets', city: 'Nova Springs', name: 'Comets', abbr: 'NOV',
    colors: { primary: '#ff2e88', secondary: '#1b0b3a', trim: '#ffe45c', text: '#ffffff' },
    motto: 'Blink and they are above you.',
    players: [
      { id: 'reyes', name: 'Maya Reyes', short: 'REYES', nick: 'Skyhook', number: 8, pos: 'F',
        height: 1.91, build: 0.9, skin: '#a86c45', hair: { style: 'bun', color: '#16100e' }, extras: ['sleeveL', 'hightops'],
        stats: { spd: 9, three: 6, dunk: 9, stl: 6, blk: 5, pwr: 4 } },
      { id: 'solano', name: 'Kai Solano', short: 'SOLANO', nick: 'Compass', number: 24, pos: 'G',
        height: 1.97, build: 1.04, skin: '#7a4a30', hair: { style: 'dreads', color: '#1c1512' }, extras: ['headband', 'goatee'],
        stats: { spd: 7, three: 7, dunk: 7, stl: 7, blk: 6, pwr: 6 } },
    ],
  },
  {
    id: 'stags', city: 'Juniper Gulch', name: 'Stags', abbr: 'JUN',
    colors: { primary: '#1f8a3b', secondary: '#f2c230', trim: '#fff6d6', text: '#fff6d6' },
    motto: 'Old growth. Hard wood.',
    players: [
      { id: 'pruitt', name: 'Otis Pruitt', short: 'PRUITT', nick: 'Sheriff', number: 5, pos: 'G',
        height: 1.92, build: 1.06, skin: '#d9a07a', hair: { style: 'buzz', color: '#b9b9b9' }, extras: ['mustache', 'kneepads', 'wristbands'],
        stats: { spd: 5, three: 9, dunk: 3, stl: 9, blk: 4, pwr: 7 } },
      { id: 'lindqvist', name: 'Hank Lindqvist', short: 'LINDQVIST', nick: 'Timber', number: 77, pos: 'C',
        height: 2.1, build: 1.25, skin: '#e8b996', hair: { style: 'bald', color: '#7a3b12' }, extras: ['beard', 'sleeveR', 'sleeveL'],
        stats: { spd: 5, three: 4, dunk: 8, stl: 5, blk: 8, pwr: 9 } },
    ],
  },
];

export function teamById(id) { return TEAMS.find((t) => t.id === id) || TEAMS[0]; }
