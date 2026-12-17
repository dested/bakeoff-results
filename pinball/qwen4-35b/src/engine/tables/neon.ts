import { TableConfig, arcPoints } from '../table';

/**
 * NEON NIGHTS — a synthwave classic layout.
 * Coordinate space: 1000 x 1600, y grows downward.
 */
const arch = arcPoints(500, 616, 496, (202 * Math.PI) / 180, (338 * Math.PI) / 180, 26);

export const neonNights: TableConfig = {
  id: 'neon-nights',
  name: 'Neon Nights',
  width: 1000,
  height: 1600,
  drainY: 1552,
  balls: 3,
  ballSaveTime: 6,
  theme: {
    bg0: '#06010f',
    bg1: '#160a2e',
    accent: '#ff2d95',
    accent2: '#00e5ff',
    wall: '#3a2160',
    wallGlow: '#ff2d95',
    ball: '#dfe3ff',
    ballHi: '#ffffff',
    bumper: '#ff2d95',
    flipper: '#00e5ff',
    text: '#ffffff',
    grid: '#ff2d95',
  },
  physics: {
    gravity: 2400,
    drag: 0.06,
    maxSpeed: 2600,
    ballRadius: 14,
    restitution: 0.55,
    friction: 0.22,
    restThreshold: 60,
    flipperSpeed: 24,
    launchPower: 3000,
    plungerTime: 1.1,
  },
  plunger: { x: 920, y: 1408, laneTop: 430, power: 3000 },

  walls: [
    // left outer wall + left outlane channel (drains past the flipper)
    {
      points: [
        [40, 430],
        [40, 1240],
        [100, 1360],
        [150, 1470],
        [120, 1600],
      ],
      thickness: 6,
    },
    // right outer wall (plunger lane outer edge)
    {
      points: [
        [960, 430],
        [960, 1452],
      ],
      thickness: 6,
    },
    // plunger lane inner wall
    {
      points: [
        [880, 430],
        [880, 1452],
      ],
      thickness: 6,
    },
    // plunger lane floor
    {
      points: [
        [880, 1452],
        [960, 1452],
      ],
      thickness: 6,
    },
    // one-way gate at the top of the lane (ball may pass upward only)
    {
      points: [
        [880, 430],
        [960, 430],
      ],
      thickness: 4,
      oneWay: [0, -1],
    },
    // right outlane channel (drains past the right flipper)
    {
      points: [
        [880, 1180],
        [820, 1300],
        [780, 1420],
        [810, 1600],
      ],
      thickness: 6,
    },
    // top arch
    {
      points: arch as [number, number][],
      thickness: 6,
    },
  ],

  bumpers: [
    { x: 380, y: 560, r: 42, kick: 980, score: 250 },
    { x: 620, y: 560, r: 42, kick: 980, score: 250 },
    { x: 500, y: 430, r: 40, kick: 980, score: 300 },
  ],

  posts: [
    { x: 250, y: 790, r: 12, score: 50 },
    { x: 750, y: 790, r: 12, score: 50 },
    { x: 400, y: 930, r: 12, score: 50 },
    { x: 600, y: 930, r: 12, score: 50 },
    { x: 180, y: 620, r: 11, score: 50 },
    { x: 820, y: 620, r: 11, score: 50 },
    { x: 500, y: 760, r: 11, score: 50 },
    { x: 300, y: 1050, r: 11, score: 50 },
    { x: 700, y: 1050, r: 11, score: 50 },
  ],

  slings: [
    { points: [[268, 1300], [398, 1358]], kick: 680, score: 75 },
    { points: [[732, 1300], [602, 1358]], kick: 680, score: 75 },
  ],

  flippers: [
    {
      pivot: [300, 1430],
      length: 150,
      radius: 13,
      restAngle: 0.45,
      flipAngle: -0.55,
      side: 'left',
      speed: 24,
    },
    {
      pivot: [700, 1430],
      length: 150,
      radius: 13,
      restAngle: Math.PI - 0.45,
      flipAngle: Math.PI + 0.55,
      side: 'right',
      speed: 24,
    },
  ],

  lanes: [
    { x: 380, y: 360, w: 70, h: 54, score: 200, id: 'l1', label: 'N' },
    { x: 500, y: 340, w: 70, h: 54, score: 200, id: 'l2', label: 'E' },
    { x: 620, y: 360, w: 70, h: 54, score: 200, id: 'l3', label: 'O' },
  ],

  targets: [
    { x: 200, y: 660, r: 16, score: 400, id: 't1', color: '#00e5ff' },
    { x: 800, y: 660, r: 16, score: 400, id: 't2', color: '#00e5ff' },
    { x: 500, y: 880, r: 16, score: 400, id: 't3', color: '#00e5ff' },
  ],

  decor: [
    { type: 'ring', x: 500, y: 616, r: 300, color: '#ff2d95', alpha: 0.12 },
    { type: 'ring', x: 500, y: 616, r: 210, color: '#00e5ff', alpha: 0.1 },
    { type: 'circle', x: 500, y: 1120, r: 90, color: '#ff2d95', alpha: 0.08 },
  ],
};