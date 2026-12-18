// RIMFIRE — original league, teams, players and tuning data.
// Everything here is fictional and created for this game.

export const GAME_TITLE = 'RIMFIRE';
export const LEAGUE_NAME = 'HYPERCOURT LEAGUE';

export const RULES = {
  quarterSeconds: 120,
  overtimeSeconds: 60,
  shotClock: 14,
  offReboundShotClock: 10,
  periods: 4,
  maxOvertimes: 8,
};

// Court geometry in metres. X runs baseline to baseline, Z across the court.
export const COURT = {
  halfL: 14,
  halfW: 7.5,
  hoopX: 12.425,
  rimY: 3.05,
  rimR: 0.2286,
  rimTube: 0.022,
  boardX: 12.8,
  boardW: 1.8,
  boardBottom: 2.9,
  boardTop: 3.95,
  threeR: 6.75,
  cornerZ: 6.6,
  keyHalfW: 2.45,
  ftX: 8.2,
  centerR: 1.8,
  ballR: 0.121,
};

export const TEAMS = [
  {
    id: 'vipers',
    city: 'BAY CITY',
    name: 'VIPERS',
    abbr: 'BAY',
    full: 'Bay City Vipers',
    slogan: 'STRIKE FAST',
    style: 'RUN & SLAM',
    primary: '#10e3c4',
    secondary: '#07202b',
    accent: '#d8ff3a',
    ink: '#03141b',
    light: '#b9fff2',
    rimColor: '#19ffe0',
  },
  {
    id: 'comets',
    city: 'REDLINE',
    name: 'COMETS',
    abbr: 'RED',
    full: 'Redline Comets',
    slogan: 'BURN BRIGHT',
    style: 'SHOOT & SLAM',
    primary: '#ff4338',
    secondary: '#2a080d',
    accent: '#ffd15c',
    ink: '#fff3dc',
    light: '#ffd8c8',
    rimColor: '#ff5a3c',
  },
  {
    id: 'krakens',
    city: 'COBALT',
    name: 'KRAKENS',
    abbr: 'COB',
    full: 'Cobalt Krakens',
    slogan: 'OWN THE DEEP',
    style: 'LOCKDOWN CREW',
    primary: '#2c7dff',
    secondary: '#07143d',
    accent: '#9fe9ff',
    ink: '#eff8ff',
    light: '#cfe6ff',
    rimColor: '#49a8ff',
  },
  {
    id: 'jackals',
    city: 'SOLAR',
    name: 'JACKALS',
    abbr: 'SOL',
    full: 'Solar Jackals',
    slogan: 'BITE THE DUSK',
    style: 'SNIPE & SWAT',
    primary: '#a044ff',
    secondary: '#1b0b30',
    accent: '#ffd03a',
    ink: '#fff6d8',
    light: '#ead4ff',
    rimColor: '#d27bff',
  },
];

// Attributes are 1-10. speed/sht/tp/hnd/pwr/def.
// Height is in metres, build scales body width, skin/hair drive the procedural model.
export const PLAYERS = [
  {
    id: 'jaxx-volt', name: 'JAXX VOLT', short: 'VOLT', number: 7, team: 0, tag: 'VOLTAGE',
    pos: 'GUARD', height: 1.88, weight: 84, build: 0.94, skin: '#c98d63', hair: 'mohawk',
    hairColor: '#d8ff3a', accessory: 'headband', accColor: '#d8ff3a',
    stats: { speed: 10, sht: 7, tp: 8, hnd: 9, pwr: 4, def: 6 },
    dunkStyle: 'windmill',
  },
  {
    id: 'mako-kane', name: 'MAKO KANE', short: 'KANE', number: 33, team: 0, tag: 'THE TIDAL WAVE',
    pos: 'FORWARD', height: 2.06, weight: 112, build: 1.22, skin: '#7a4a2e', hair: 'flattop',
    hairColor: '#141017', accessory: 'wristband', accColor: '#d8ff3a',
    stats: { speed: 6, sht: 6, tp: 3, hnd: 4, pwr: 10, def: 8 },
    dunkStyle: 'tomahawk',
  },
  {
    id: 'rico-blaze', name: 'RICO BLAZE', short: 'BLAZE', number: 10, team: 1, tag: 'HEATWAVE',
    pos: 'GUARD', height: 1.93, weight: 90, build: 1.03, skin: '#e0a878', hair: 'afro',
    hairColor: '#5a2412', accessory: 'headband', accColor: '#fff1d6',
    stats: { speed: 8, sht: 9, tp: 8, hnd: 8, pwr: 5, def: 5 },
    dunkStyle: 'reverse',
  },
  {
    id: 'titus-stone', name: 'TITUS STONE', short: 'STONE', number: 50, team: 1, tag: 'THE MONOLITH',
    pos: 'CENTER', height: 2.11, weight: 125, build: 1.3, skin: '#5d3a24', hair: 'bald',
    hairColor: '#1a1210', accessory: 'beard', accColor: '#2a080d',
    stats: { speed: 4, sht: 5, tp: 2, hnd: 3, pwr: 10, def: 9 },
    dunkStyle: 'twohand',
  },
  {
    id: 'kai-tide', name: 'KAI TIDE', short: 'TIDE', number: 4, team: 2, tag: 'THE CURRENT',
    pos: 'GUARD', height: 1.85, weight: 80, build: 0.92, skin: '#d9a273', hair: 'dreads',
    hairColor: '#12203d', accessory: 'sleeve', accColor: '#9fe9ff',
    stats: { speed: 9, sht: 6, tp: 6, hnd: 10, pwr: 3, def: 8 },
    dunkStyle: 'cradle',
  },
  {
    id: 'bruiser-bell', name: 'BRUISER BELL', short: 'BELL', number: 44, team: 2, tag: 'THE BATTERING RAM',
    pos: 'FORWARD', height: 2.03, weight: 118, build: 1.27, skin: '#8b5a3c', hair: 'hightop',
    hairColor: '#0d1018', accessory: 'beard', accColor: '#07143d',
    stats: { speed: 5, sht: 5, tp: 3, hnd: 4, pwr: 9, def: 9 },
    dunkStyle: 'poster',
  },
  {
    id: 'ziggy-sable', name: 'ZIGGY SABLE', short: 'SABLE', number: 21, team: 3, tag: 'THE ECLIPSE',
    pos: 'GUARD', height: 1.98, weight: 88, build: 0.98, skin: '#6b4630', hair: 'topknot',
    hairColor: '#17101c', accessory: 'headband', accColor: '#ffd03a',
    stats: { speed: 7, sht: 8, tp: 10, hnd: 7, pwr: 4, def: 6 },
    dunkStyle: 'cradle',
  },
  {
    id: 'onyx-okafor', name: 'ONYX OKAFOR', short: 'OKAFOR', number: 55, team: 3, tag: 'THE NIGHT WALL',
    pos: 'CENTER', height: 2.08, weight: 120, build: 1.25, skin: '#3e2a22', hair: 'visor',
    hairColor: '#0b0b10', accessory: 'mask', accColor: '#ffd03a',
    stats: { speed: 5, sht: 6, tp: 2, hnd: 3, pwr: 9, def: 10 },
    dunkStyle: 'twohand',
  },
];

export const STAT_LABELS = [
  { key: 'speed', label: 'SPD' },
  { key: 'sht', label: 'SHT' },
  { key: 'tp', label: '3PT' },
  { key: 'hnd', label: 'HND' },
  { key: 'pwr', label: 'PWR' },
  { key: 'def', label: 'DEF' },
];

export const DIFFICULTIES = {
  rookie: {
    key: 'rookie', name: 'ROOKIE', tagline: 'WIDE OPEN LOOKS',
    aiSpeed: 0.9, reaction: 0.3, green: 0.38, contest: 0.55, steal: 0.55, block: 0.45,
    passIQ: 0.55, shotIQ: 0.55, dunkAggro: 0.75, help: 0.45,
  },
  allstar: {
    key: 'allstar', name: 'ALL-STAR', tagline: 'THE REAL DEAL',
    aiSpeed: 0.98, reaction: 0.17, green: 0.72, contest: 0.8, steal: 0.8, block: 0.75,
    passIQ: 0.8, shotIQ: 0.8, dunkAggro: 1.0, help: 0.7,
  },
  legend: {
    key: 'legend', name: 'LEGEND', tagline: 'NO MERCY',
    aiSpeed: 1.04, reaction: 0.09, green: 0.93, contest: 1.0, steal: 1.0, block: 1.0,
    passIQ: 0.96, shotIQ: 0.95, dunkAggro: 1.1, help: 0.9,
  },
  // CPU vs CPU in demo / film uses a tuned showman preset.
  showtime: {
    key: 'showtime', name: 'SHOWTIME', tagline: 'CPU VS CPU',
    aiSpeed: 1.02, reaction: 0.11, green: 0.88, contest: 0.92, steal: 0.88, block: 0.85,
    passIQ: 0.92, shotIQ: 0.88, dunkAggro: 1.35, help: 0.8,
  },
};

export const DUNK_NAMES = {
  tomahawk: 'TOMAHAWK JAM',
  windmill: 'WINDMILL SLAM',
  spin360: '360 CYCLONE',
  reverse: 'REVERSE THUNDER',
  twohand: 'TWO-HAND HAMMER',
  poster: 'POSTERIZER',
  cradle: 'CRADLE ROCKER',
  oop: 'ALLEY-OOP SKY SLAM',
};

export const VOICE_LINES = {
  dunk: ['BOOM! HE JUST BROKE THE RIM!', 'GET OUT OF THE WAY!', 'THAT WAS FILTHY!', 'SKY HIGH AND SLAMMED!', 'THE BUILDING JUST SHOOK!'],
  dunkGeneric: ['SLAM!', 'JAM!', 'HAMMERED HOME!', 'DOWN GOES THE RIM!'],
  three: ['FROM DOWNTOWN!', 'SPLASH FROM THE PARKING LOT!', 'RAINING THREES!', 'BANG! FROM DEEP!'],
  threeFire: ['ON FIRE FROM DEEP!', 'HE CANNOT MISS!', 'CALL THE FIRE DEPARTMENT!'],
  block: ['REJECTED!', 'NOT IN MY HOUSE!', 'GET THAT OUTTA HERE!', 'SWATTED INTO NEXT WEEK!'],
  steal: ['PICKED HIS POCKET!', 'HANDS LIKE GLUE!', 'STOLEN CLEAN!', 'GIMME THAT!'],
  shove: ['GET OFF ME!', 'NO FOULS, NO PROBLEM!', 'BULLDOZED!', 'CLEAR THE LANE!'],
  oop: ['SKY HIGH ALLEY-OOP!', 'LOW BRIDGE! LOB AND SLAM!', 'UP TOP AND THUNDER!', 'CONNECTED FOR THE JAM!'],
  goaltend: ['GOALTENDING! TWO POINTS!', 'YOU CANNOT TOUCH THAT!'],
  fire: ['HE IS ON FIRE!', 'CALL THE FIRE DEPARTMENT!', 'THE RIM IS MELTING!'],
  heating: ['HEATING UP!', 'HE FEELS IT NOW!'],
  buzzer: ['BUZZER BEATER!', 'AT THE HORN!', 'NO WAY! AT THE BUZZER!'],
  shotclock: ['SHOT CLOCK VIOLATION!', 'TOO SLOW! SHOT CLOCK!'],
  stealLane: ['PICKED OFF!', 'INTERCEPTED!', 'READ LIKE A BOOK!'],
  tip: ['TIP-OFF!', 'AND THEY ARE UNDERWAY!'],
};

export const QUARTER_NAMES = ['1ST QUARTER', '2ND QUARTER', 'HALFTIME', '3RD QUARTER', '4TH QUARTER'];

export const CALL_PRIORITY = {
  fire: 10, buzzer: 9, poster: 9, oop: 8, dunk: 8, goaltend: 8, block: 7,
  three: 6, steal: 6, shove: 5, heating: 7, shotclock: 5, generic: 3,
};

export function playerOverall(p) {
  const s = p.stats;
  return (s.speed * 0.9 + s.sht * 1.0 + s.tp * 0.95 + s.hnd * 0.85 + s.pwr * 1.05 + s.def * 1.1) / 5.85;
}

export function teamPlayers(teamIndex) {
  return PLAYERS.filter((p) => p.team === teamIndex);
}

export function teamOverall(teamIndex) {
  const ps = teamPlayers(teamIndex);
  return ps.reduce((a, p) => a + playerOverall(p), 0) / ps.length;
}

export function teamLabel(teamIndex) {
  const t = TEAMS[teamIndex];
  return `${t.city} ${t.name}`;
}
