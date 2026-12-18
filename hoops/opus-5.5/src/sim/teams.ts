import type { TeamDef } from './types';

// The Overdrive Basketball League — six invented clubs, two players each.
// Stats are 1..10. Every name, city and colour scheme here is original.

export const LEAGUE_NAME = 'Overdrive Basketball League';
export const GAME_TITLE = 'RIMSHAKERS';

export const TEAMS: TeamDef[] = [
  {
    id: 'voltage', city: 'Neon City', name: 'Voltage', abbr: 'NCV',
    colors: { primary: '#f5e100', secondary: '#151515', accent: '#00e5ff', dark: false },
    players: [
      {
        id: 'calloway', name: 'Jett Calloway', short: 'CALLOWAY', nick: 'Jetstream', pos: 'G',
        stats: { speed: 10, shoot: 8, dunk: 5, pass: 8, power: 3, steal: 9, block: 2 },
        look: { height: 1.83, build: 0.15, skin: '#8d5524', hair: 'flattop', hairColor: '#1a1110', facialHair: 'none',
          headband: '#00e5ff', wristbands: '#151515', shoe: '#ffffff', number: 3 },
      },
      {
        id: 'voltaire', name: 'Duke Voltaire', short: 'VOLTAIRE', nick: 'The Transformer', pos: 'C',
        stats: { speed: 4, shoot: 2, dunk: 9, pass: 5, power: 10, steal: 3, block: 9 },
        look: { height: 2.16, build: 1.0, skin: '#4a2c1d', hair: 'bald', hairColor: '#000000', facialHair: 'beard',
          kneePads: true, shoe: '#151515', number: 50 },
      },
    ],
  },
  {
    id: 'riptide', city: 'Port Calypso', name: 'Riptide', abbr: 'PCR',
    colors: { primary: '#00a6a6', secondary: '#ff6f59', accent: '#ffffff', dark: true },
    players: [
      {
        id: 'duarte', name: 'Marisol Duarte', short: 'DUARTE', nick: 'Undertow', pos: 'G',
        stats: { speed: 8, shoot: 10, dunk: 3, pass: 9, power: 3, steal: 7, block: 3 },
        look: { height: 1.80, build: 0.2, skin: '#c68642', hair: 'ponytail', hairColor: '#2b1b12', facialHair: 'none',
          female: true, armSleeve: '#ff6f59', shoe: '#ff6f59', number: 11 },
      },
      {
        id: 'kahale', name: 'Keoni Kahale', short: 'KAHALE', nick: 'Big Wave', pos: 'F',
        stats: { speed: 6, shoot: 5, dunk: 9, pass: 6, power: 8, steal: 4, block: 7 },
        look: { height: 2.03, build: 0.75, skin: '#a0663a', hair: 'curly', hairColor: '#120c08', facialHair: 'goatee',
          wristbands: '#ffffff', shoe: '#ffffff', number: 24 },
      },
    ],
  },
  {
    id: 'smelters', city: 'Ironvale', name: 'Smelters', abbr: 'IRV',
    colors: { primary: '#ff7a00', secondary: '#2d2d34', accent: '#ffd23f', dark: false },
    players: [
      {
        id: 'reyes', name: 'Cinder Reyes', short: 'REYES', nick: 'Hot Iron', pos: 'G',
        stats: { speed: 8, shoot: 9, dunk: 4, pass: 7, power: 4, steal: 8, block: 3 },
        look: { height: 1.85, build: 0.3, skin: '#d29a6a', hair: 'mohawk', hairColor: '#ff3b1f', facialHair: 'none',
          wristbands: '#2d2d34', highSocks: true, shoe: '#2d2d34', number: 7 },
      },
      {
        id: 'brannigan', name: 'Hank Brannigan', short: 'BRANNIGAN', nick: 'The Foundry', pos: 'F',
        stats: { speed: 5, shoot: 4, dunk: 8, pass: 4, power: 10, steal: 5, block: 8 },
        look: { height: 2.06, build: 0.95, skin: '#f1c9a5', hair: 'buzz', hairColor: '#c0601a', facialHair: 'mustache',
          kneePads: true, shoe: '#ff7a00', number: 44 },
      },
    ],
  },
  {
    id: 'scorpions', city: 'Mesa Rojo', name: 'Scorpions', abbr: 'MRS',
    colors: { primary: '#b3122e', secondary: '#f2d7a0', accent: '#111111', dark: true },
    players: [
      {
        id: 'vega', name: 'Santi Vega', short: 'VEGA', nick: 'Stinger', pos: 'G',
        stats: { speed: 9, shoot: 7, dunk: 7, pass: 8, power: 4, steal: 9, block: 3 },
        look: { height: 1.88, build: 0.35, skin: '#b5835a', hair: 'cornrows', hairColor: '#120d0a', facialHair: 'goatee',
          headband: '#f2d7a0', shoe: '#111111', number: 1 },
      },
      {
        id: 'whitlow', name: 'Tank Whitlow', short: 'WHITLOW', nick: 'Sandstorm', pos: 'F',
        stats: { speed: 6, shoot: 6, dunk: 9, pass: 5, power: 9, steal: 5, block: 7 },
        look: { height: 2.01, build: 0.85, skin: '#5a3825', hair: 'dreads', hairColor: '#1c120c', facialHair: 'none',
          goggles: true, wristbands: '#f2d7a0', shoe: '#b3122e', number: 32 },
      },
    ],
  },
  {
    id: 'yetis', city: 'Glacier Bay', name: 'Yetis', abbr: 'GBY',
    colors: { primary: '#e8f4ff', secondary: '#1f6fd1', accent: '#8fd6ff', dark: false },
    players: [
      {
        id: 'pemberton', name: 'Sky Pemberton', short: 'PEMBERTON', nick: 'Airlift', pos: 'F',
        stats: { speed: 9, shoot: 6, dunk: 10, pass: 6, power: 5, steal: 6, block: 6 },
        look: { height: 1.98, build: 0.45, skin: '#7b4a2e', hair: 'afro', hairColor: '#0d0907', facialHair: 'none',
          headband: '#1f6fd1', highSocks: true, shoe: '#1f6fd1', number: 23 },
      },
      {
        id: 'thorvald', name: 'Lars Thorvald', short: 'THORVALD', nick: 'Avalanche', pos: 'C',
        stats: { speed: 4, shoot: 7, dunk: 7, pass: 7, power: 8, steal: 3, block: 10 },
        look: { height: 2.20, build: 0.7, skin: '#f6dcc8', hair: 'buns', hairColor: '#e6c76a', facialHair: 'beard',
          shoe: '#ffffff', number: 7 },
      },
    ],
  },
  {
    id: 'monarchs', city: 'Velvet Heights', name: 'Monarchs', abbr: 'VHM',
    colors: { primary: '#5b2a86', secondary: '#f2b134', accent: '#ffffff', dark: true },
    players: [
      {
        id: 'dupree', name: 'Royce DuPree', short: 'DUPREE', nick: 'His Majesty', pos: 'F',
        stats: { speed: 7, shoot: 8, dunk: 8, pass: 7, power: 6, steal: 6, block: 5 },
        look: { height: 1.96, build: 0.5, skin: '#3d2418', hair: 'buzz', hairColor: '#0a0706', facialHair: 'mustache',
          armSleeve: '#f2b134', wristbands: '#f2b134', shoe: '#f2b134', number: 8 },
      },
      {
        id: 'okafor', name: 'Ada Okafor', short: 'OKAFOR', nick: 'Crown Jewel', pos: 'G',
        stats: { speed: 8, shoot: 8, dunk: 6, pass: 10, power: 5, steal: 8, block: 4 },
        look: { height: 1.88, build: 0.3, skin: '#6b4226', hair: 'buns', hairColor: '#0b0806', facialHair: 'none',
          female: true, headband: '#ffffff', kneePads: true, shoe: '#ffffff', number: 0 },
      },
    ],
  },
];

export function teamById(id: string): TeamDef {
  return TEAMS.find(t => t.id === id) ?? TEAMS[0];
}
