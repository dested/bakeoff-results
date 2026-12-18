// The league: RIM RIOT STREET LEAGUE (RRSL). Four clubs, two players each.
// Ratings are 1..10. `look` drives the procedural bodies.

export const LEAGUE = { name: 'RIM RIOT', long: 'RIM RIOT STREET LEAGUE', tagline: 'TWO ON TWO. OVER THE RIM.' };

const hex = (s) => parseInt(s.replace('#', ''), 16);

export const TEAMS = [
  {
    id: 'hammers', city: 'HARBOR', name: 'HAMMERS', abbr: 'HAM', court: 'Dockside Dome',
    home: { primary: hex('#1d4ed8'), secondary: hex('#ff8a1f'), trim: hex('#ffffff'), number: hex('#ffffff'), shoe: hex('#ff8a1f') },
    away: { primary: hex('#f4f6ff'), secondary: hex('#1d4ed8'), trim: hex('#ff8a1f'), number: hex('#1d4ed8'), shoe: hex('#1d4ed8') },
    players: ['anvil', 'zip'],
  },
  {
    id: 'scorpions', city: 'MESA', name: 'SCORPIONS', abbr: 'MES', court: 'Dustbowl',
    home: { primary: hex('#f5b800'), secondary: hex('#15151a'), trim: hex('#15151a'), number: hex('#15151a'), shoe: hex('#15151a') },
    away: { primary: hex('#1b1b22'), secondary: hex('#f5b800'), trim: hex('#f5b800'), number: hex('#f5b800'), shoe: hex('#f5b800') },
    players: ['sting', 'lalo'],
  },
  {
    id: 'foxes', city: 'CINDER', name: 'FOXES', abbr: 'CIN', court: 'The Foundry',
    home: { primary: hex('#e11d2e'), secondary: hex('#2a2d34'), trim: hex('#ffd9a0'), number: hex('#ffffff'), shoe: hex('#2a2d34') },
    away: { primary: hex('#2a2d34'), secondary: hex('#e11d2e'), trim: hex('#ffd9a0'), number: hex('#ff4a58'), shoe: hex('#e11d2e') },
    players: ['ember', 'longarms'],
  },
  {
    id: 'yetis', city: 'FROSTBITE', name: 'YETIS', abbr: 'FRO', court: 'Ice Box',
    home: { primary: hex('#eaf6ff'), secondary: hex('#19c6ff'), trim: hex('#19c6ff'), number: hex('#0b6e99'), shoe: hex('#19c6ff') },
    away: { primary: hex('#0b8ec2'), secondary: hex('#eaf6ff'), trim: hex('#eaf6ff'), number: hex('#eaf6ff'), shoe: hex('#eaf6ff') },
    players: ['blizzard', 'icepick'],
  },
];

// stats: speed accel jump dunk shoot three pass steal block strength rebound handle  (1..10)
export const PLAYERS = {
  anvil: {
    id: 'anvil', name: 'ANVIL OKAFOR', short: 'ANVIL', number: 55, pos: 'C', team: 'hammers',
    blurb: 'Immovable big man. Rim rattler.',
    stats: { speed: 4, accel: 4, jump: 6, dunk: 9, shoot: 4, three: 2, pass: 3, steal: 3, block: 9, strength: 10, rebound: 9, handle: 3 },
    look: { height: 2.12, build: 1.0, skin: hex('#5a3a28'), hair: 'bald', hairColor: hex('#111111'), beard: true, headband: false, sleeve: false, wristbands: true },
  },
  zip: {
    id: 'zip', name: 'RICO VANCE', short: 'ZIP', number: 1, pos: 'G', team: 'hammers',
    blurb: 'Blur of a point guard. Deadly from deep.',
    stats: { speed: 10, accel: 9, jump: 5, dunk: 4, shoot: 7, three: 8, pass: 9, steal: 8, block: 2, strength: 3, rebound: 3, handle: 9 },
    look: { height: 1.78, build: 0.0, skin: hex('#b9784a'), hair: 'fade', hairColor: hex('#1a1210'), beard: false, headband: true, sleeve: true, wristbands: false },
  },
  sting: {
    id: 'sting', name: 'JETT MADDOX', short: 'STING', number: 8, pos: 'F', team: 'scorpions',
    blurb: 'Pure hops. Lives above the rim.',
    stats: { speed: 8, accel: 7, jump: 9, dunk: 10, shoot: 5, three: 5, pass: 5, steal: 5, block: 6, strength: 5, rebound: 6, handle: 6 },
    look: { height: 1.98, build: 0.35, skin: hex('#8a5a3a'), hair: 'mohawk', hairColor: hex('#f5b800'), beard: false, headband: false, sleeve: true, wristbands: true },
  },
  lalo: {
    id: 'lalo', name: 'LALO ORTEGA', short: 'LALO', number: 3, pos: 'G', team: 'scorpions',
    blurb: 'Dead-eye shooter. Ice in the veins.',
    stats: { speed: 6, accel: 6, jump: 5, dunk: 3, shoot: 8, three: 9, pass: 7, steal: 4, block: 3, strength: 4, rebound: 3, handle: 7 },
    look: { height: 1.87, build: 0.3, skin: hex('#d9a47a'), hair: 'ponytail', hairColor: hex('#1b120c'), beard: true, headband: true, sleeve: false, wristbands: false },
  },
  ember: {
    id: 'ember', name: 'KAI TORRES', short: 'EMBER', number: 12, pos: 'G', team: 'foxes',
    blurb: 'Complete player. Heats up fast.',
    stats: { speed: 7, accel: 7, jump: 7, dunk: 7, shoot: 8, three: 7, pass: 6, steal: 6, block: 4, strength: 5, rebound: 5, handle: 8 },
    look: { height: 1.92, build: 0.45, skin: hex('#c68a5e'), hair: 'afro', hairColor: hex('#140d0a'), beard: false, headband: true, sleeve: false, wristbands: true },
  },
  longarms: {
    id: 'longarms', name: 'CLEO BANKS', short: 'LONGARMS', number: 44, pos: 'F', team: 'foxes',
    blurb: 'All arms. Nothing gets past him.',
    stats: { speed: 6, accel: 5, jump: 8, dunk: 8, shoot: 6, three: 3, pass: 4, steal: 5, block: 10, strength: 6, rebound: 9, handle: 4 },
    look: { height: 2.06, build: 0.15, skin: hex('#3d2519'), hair: 'braids', hairColor: hex('#0c0807'), beard: false, headband: false, sleeve: true, wristbands: false },
  },
  blizzard: {
    id: 'blizzard', name: 'NILS HALVORSEN', short: 'BLIZZARD', number: 20, pos: 'C', team: 'yetis',
    blurb: 'Seven-footer with a shooter\'s touch.',
    stats: { speed: 4, accel: 4, jump: 6, dunk: 7, shoot: 7, three: 7, pass: 5, steal: 3, block: 7, strength: 8, rebound: 7, handle: 4 },
    look: { height: 2.10, build: 0.8, skin: hex('#f1c9a5'), hair: 'flattop', hairColor: hex('#e8d9a0'), beard: true, headband: false, sleeve: false, wristbands: true },
  },
  icepick: {
    id: 'icepick', name: 'YARA MENSAH', short: 'ICEPICK', number: 6, pos: 'G', team: 'yetis',
    blurb: 'Pickpocket. Nothing is safe.',
    stats: { speed: 9, accel: 9, jump: 6, dunk: 5, shoot: 6, three: 6, pass: 7, steal: 9, block: 3, strength: 4, rebound: 4, handle: 8 },
    look: { height: 1.82, build: 0.1, skin: hex('#6b432b'), hair: 'bun', hairColor: hex('#120b08'), beard: false, headband: true, sleeve: true, wristbands: true },
  },
};

export const HAIR_STYLES = ['bald', 'fade', 'afro', 'braids', 'mohawk', 'flattop', 'ponytail', 'bun'];

export function teamById(id) { return TEAMS.find((t) => t.id === id); }
export function teamPlayers(teamIdx) { return TEAMS[teamIdx].players.map((id) => PLAYERS[id]); }
export const STAT_KEYS = ['speed', 'accel', 'jump', 'dunk', 'shoot', 'three', 'pass', 'steal', 'block', 'strength', 'rebound', 'handle'];
