// The ten places. Colours for blocks, air and light, what stands around, and the floor far below.
import { makeRng } from '../core/rng.js';

export const THEMES = {
  nursery: {
    top: '#8fc9cf', horizon: '#f8e3c4', fog: '#f1ddc0', sun: '#ffe0b0', sunI: 2.5, hemiSky: '#dceefa', hemiGround: '#c99c72', hemiI: 1.05,
    paints: ['#e4694e', '#eeb03a', '#38978f', '#4a78b5', '#f1e2c4'], wood: '#dcae72', accent: '#e4694e',
    floor: { base: '#e9d3ae', a: '#d9765c', b: '#4e9a91', c: '#f3e7cf', style: 'rug' },
    props: ['blocks', 'rings', 'ball', 'house', 'coneTree', 'blocks'], mote: '#fff1c8',
  },
  music: {
    top: '#3b2433', horizon: '#c98456', fog: '#8d5648', sun: '#ffd093', sunI: 2.4, hemiSky: '#ffdcc0', hemiGround: '#5a3440', hemiI: 0.95,
    paints: ['#a13f49', '#dc9b38', '#efe2c6', '#75496f', '#2f6c73'], wood: '#c78a58', accent: '#dc9b38',
    floor: { base: '#6e3f31', a: '#83503c', b: '#5b3229', c: '#a36a45', style: 'parquet' },
    props: ['drum', 'xylo', 'horn', 'drum', 'blocks'], mote: '#ffd99a',
  },
  garden: {
    top: '#72b5e0', horizon: '#e6f2cc', fog: '#d7e8c4', sun: '#fff0c4', sunI: 2.7, hemiSky: '#cfe9ff', hemiGround: '#7d9a55', hemiI: 1.0,
    paints: ['#79a35c', '#e0614a', '#f2c94e', '#6aa9c8', '#3f7a48'], wood: '#d2a366', accent: '#f2c94e',
    floor: { base: '#7fa854', a: '#6d9747', b: '#94bb62', c: '#74b0cf', style: 'garden' },
    props: ['coneTree', 'ballTree', 'mushroom', 'flower', 'ballTree', 'house'], mote: '#f4ffcf',
  },
  trains: {
    top: '#7d9ab4', horizon: '#ecd9c4', fog: '#d9c9b8', sun: '#ffe6c6', sunI: 2.4, hemiSky: '#d5e4f5', hemiGround: '#8a6f5c', hemiI: 1.05,
    paints: ['#c4433a', '#2f4a74', '#e4b236', '#3c7a5b', '#4a4441'], wood: '#cf9d66', accent: '#c4433a',
    floor: { base: '#a58a6c', a: '#8d735a', b: '#5c4a3c', c: '#7c9a5e', style: 'rails' },
    props: ['loco', 'signal', 'house', 'coneTree', 'tunnelHill', 'signal'], mote: '#ffffff',
  },
  clockwork: {
    top: '#1f1830', horizon: '#a15b47', fog: '#5f3b41', sun: '#ffc27d', sunI: 2.5, hemiSky: '#d9b9c9', hemiGround: '#3b2630', hemiI: 0.9,
    paints: ['#c6963f', '#8a2f30', '#2c6368', '#e5d7b6', '#5b4a63'], wood: '#b07c4f', accent: '#c6963f',
    floor: { base: '#3d2a27', a: '#4a332c', b: '#2c1e1f', c: '#b08a45', style: 'boards' },
    props: ['gear', 'clock', 'gear', 'blocks', 'gear'], mote: '#ffcf8a',
  },
  bath: {
    top: '#9fdde4', horizon: '#f4fbf6', fog: '#d9f0ee', sun: '#fff6e0', sunI: 2.3, hemiSky: '#e8fbff', hemiGround: '#62a9b5', hemiI: 1.15,
    paints: ['#43b0bd', '#f5f2ea', '#f7c53f', '#ee7562', '#2e5c8a'], wood: '#dcb27a', accent: '#f7c53f',
    floor: { base: '#59bac6', a: '#7fd0d6', b: '#3f9fb2', c: '#e9fbfa', style: 'water' },
    props: ['duck', 'boat', 'duck', 'ball', 'boat'], mote: '#ffffff',
  },
  kites: {
    top: '#3f8fdc', horizon: '#dbf0fb', fog: '#cfe6f6', sun: '#fff3d6', sunI: 2.6, hemiSky: '#d8efff', hemiGround: '#9cb67a', hemiI: 1.15,
    paints: ['#f4f1e8', '#e6572f', '#f4a814', '#4f9bd8', '#8fbf74'], wood: '#e0b57c', accent: '#e6572f',
    floor: { base: '#a9c47c', a: '#d9c374', b: '#88ab68', c: '#c98d5b', style: 'fields' },
    props: ['cloud', 'kite', 'windmill', 'windmill', 'cloud', 'kite'], mote: '#ffffff',
  },
  snow: {
    top: '#8aa7c6', horizon: '#edf2f8', fog: '#dde6f0', sun: '#fff0e0', sunI: 2.0, hemiSky: '#dfeaff', hemiGround: '#93a6c0', hemiI: 1.15,
    paints: ['#7fadcf', '#eef2f6', '#b3455c', '#2f5f50', '#d8e4ee'], wood: '#cfa57c', accent: '#b3455c',
    floor: { base: '#e6edf5', a: '#d3deeb', b: '#f6f9fc', c: '#b7c7da', style: 'snow' },
    props: ['pine', 'pine', 'snowman', 'house', 'pine'], mote: '#ffffff',
  },
  castle: {
    top: '#d9895a', horizon: '#f8ddb0', fog: '#eac598', sun: '#ffd29a', sunI: 2.6, hemiSky: '#ffe7cf', hemiGround: '#8b7059', hemiI: 0.95,
    paints: ['#697a95', '#b8433a', '#d5a03a', '#eee1c4', '#56775a'], wood: '#c99360', accent: '#b8433a',
    floor: { base: '#b39a7c', a: '#a28a6e', b: '#c6ae8d', c: '#6f9a9c', style: 'cobble' },
    props: ['tower', 'blocks', 'tower', 'coneTree', 'house'], mote: '#ffe2b0',
  },
  midnight: {
    top: '#0b1029', horizon: '#2c3668', fog: '#1d2449', sun: '#b9c8ff', sunI: 1.5, hemiSky: '#8a9be0', hemiGround: '#2a1f3f', hemiI: 1.0,
    paints: ['#44559c', '#f0dfa0', '#6c4a94', '#2a7f86', '#b65a7a'], wood: '#a9815f', accent: '#f0dfa0',
    floor: { base: '#151a38', a: '#1f2750', b: '#10142c', c: '#f5e7ad', style: 'stars' },
    props: ['lantern', 'moon', 'house', 'coneTree', 'lantern', 'star'], mote: '#ffe9a0', glow: true,
  },
};

// Every later lap of the places happens at another time of day.
export const HOURS = [
  { name: 'morning', tint: [1, 1, 1], sunDir: [0.45, 0.85, 0.3] },
  { name: 'evening', tint: [1.08, 0.86, 0.72], sunDir: [-0.75, 0.55, 0.3] },
  { name: 'moonlit', tint: [0.6, 0.7, 1.05], sunDir: [0.25, 0.9, -0.35] },
  { name: 'dawn', tint: [1.05, 0.87, 0.97], sunDir: [-0.4, 0.7, -0.5] },
];

const SIZE = 1024;

export function paintFloor(name, px = SIZE) {
  const f = THEMES[name].floor;
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d');
  g.scale(px / SIZE, px / SIZE);
  const rng = makeRng(name.length * 977 + name.charCodeAt(0));
  g.fillStyle = f.base;
  g.fillRect(0, 0, SIZE, SIZE);
  // draw everything nine times so that the cloth tiles without seams
  const wrap = (fn) => {
    for (let dx = -SIZE; dx <= SIZE; dx += SIZE)
      for (let dy = -SIZE; dy <= SIZE; dy += SIZE) {
        g.save();
        g.translate(dx, dy);
        fn();
        g.restore();
      }
  };
  const disc = (x, y, r, col, alpha = 1) =>
    wrap(() => {
      g.globalAlpha = alpha;
      g.fillStyle = col;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
      g.globalAlpha = 1;
    });
  const ring = (x, y, r, w, col, alpha = 1) =>
    wrap(() => {
      g.globalAlpha = alpha;
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.stroke();
      g.globalAlpha = 1;
    });

  switch (f.style) {
    case 'rug': {
      for (const [x, y, r] of [[256, 280, 230], [780, 800, 260], [820, 180, 120], [200, 820, 130]]) {
        disc(x, y, r, f.c);
        for (let i = 1; i < 6; i++) ring(x, y, r * (i / 6), r * 0.075, i % 2 ? f.a : f.b, 0.85);
      }
      for (let i = 0; i < 90; i++) disc(rng() * SIZE, rng() * SIZE, 7 + rng() * 9, rng.pick([f.a, f.b, f.c]), 0.75);
      break;
    }
    case 'parquet': {
      const w = 64;
      for (let y = -2; y < 18; y++)
        for (let x = -2; x < 10; x++) {
          const px = x * 128;
          for (const [dir, off] of [[1, 0], [-1, 64]]) {
            g.save();
            g.translate(px + off, y * w);
            g.transform(1, dir * 0.6, 0, 1, 0, 0);
            g.fillStyle = rng.pick([f.a, f.b, f.c, f.a]);
            g.fillRect(1, 1, 62, w - 3);
            g.restore();
          }
        }
      break;
    }
    case 'garden': {
      for (let i = 0; i < 70; i++) disc(rng() * SIZE, rng() * SIZE, 30 + rng() * 90, rng.pick([f.a, f.b]), 0.5);
      disc(700, 330, 170, f.c);
      disc(770, 420, 120, f.c);
      ring(700, 330, 150, 6, '#ffffff', 0.25);
      for (let i = 0; i < 240; i++) {
        const x = rng() * SIZE;
        const y = rng() * SIZE;
        const col = rng.pick(['#f6f0dd', '#f2c94e', '#e0614a', '#d8a0c0']);
        for (let k = 0; k < 5; k++) disc(x + Math.cos(k * 1.26) * 8, y + Math.sin(k * 1.26) * 8, 6, col, 0.9);
        disc(x, y, 4, '#8a6a2a');
      }
      break;
    }
    case 'rails': {
      for (let i = 0; i < 40; i++) disc(rng() * SIZE, rng() * SIZE, 30 + rng() * 80, rng.pick([f.a, f.c]), 0.45);
      const track = (x, y, r) => {
        wrap(() => {
          g.strokeStyle = f.b;
          g.lineWidth = 16;
          for (let a = 0; a < Math.PI * 2; a += 42 / r) {
            g.beginPath();
            g.moveTo(x + Math.cos(a) * (r - 34), y + Math.sin(a) * (r - 34));
            g.lineTo(x + Math.cos(a) * (r + 34), y + Math.sin(a) * (r + 34));
            g.stroke();
          }
        });
        ring(x, y, r - 20, 9, '#d8d2c8');
        ring(x, y, r + 20, 9, '#d8d2c8');
      };
      track(300, 320, 250);
      track(760, 760, 310);
      break;
    }
    case 'boards': {
      for (let x = 0; x < SIZE; x += 128) {
        g.fillStyle = rng.pick([f.a, f.base, f.b]);
        g.fillRect(x + 3, 0, 122, SIZE);
        for (let i = 0; i < 26; i++) {
          g.strokeStyle = 'rgba(0,0,0,0.18)';
          g.lineWidth = 1 + rng() * 2;
          const gx = x + 6 + rng() * 116;
          g.beginPath();
          g.moveTo(gx, 0);
          g.bezierCurveTo(gx + 20, 340, gx - 20, 680, gx, SIZE);
          g.stroke();
        }
      }
      for (const [x, y, r] of [[300, 260, 130], [760, 700, 180], [860, 140, 80]]) {
        ring(x, y, r, 18, f.c, 0.55);
        for (let i = 0; i < 12; i++) {
          const a = (i / 12) * Math.PI * 2;
          disc(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, 6, f.c, 0.7);
        }
      }
      break;
    }
    case 'water': {
      for (let i = 0; i < 150; i++) {
        const x = rng() * SIZE;
        const y = rng() * SIZE;
        ring(x, y, 12 + rng() * 80, 2 + rng() * 5, rng.pick([f.a, f.b, f.c]), 0.4);
      }
      for (let i = 0; i < 120; i++) disc(rng() * SIZE, rng() * SIZE, 4 + rng() * 14, f.c, 0.5);
      break;
    }
    case 'fields': {
      for (let y = 0; y < 6; y++)
        for (let x = 0; x < 6; x++) {
          const s = SIZE / 6;
          g.fillStyle = rng.pick([f.base, f.a, f.b, f.c, f.base, f.b]);
          g.fillRect(x * s + 4, y * s + 4, s - 8, s - 8);
          g.strokeStyle = 'rgba(255,255,255,0.28)';
          g.lineWidth = 3;
          for (let i = 14; i < s - 8; i += 18) {
            g.beginPath();
            g.moveTo(x * s + i, y * s + 8);
            g.lineTo(x * s + i, y * s + s - 8);
            g.stroke();
          }
        }
      for (let i = 0; i < 60; i++) disc(rng() * SIZE, rng() * SIZE, 12 + rng() * 20, '#5f8a4c', 0.95);
      break;
    }
    case 'snow': {
      for (let i = 0; i < 90; i++) disc(rng() * SIZE, rng() * SIZE, 30 + rng() * 110, rng.pick([f.a, f.b]), 0.45);
      for (let i = 0; i < 46; i++) disc(130 + Math.sin(i * 0.28) * 70 + (i % 2) * 22, i * 23, 9, f.c, 0.8);
      for (let i = 0; i < 300; i++) disc(rng() * SIZE, rng() * SIZE, 1.5 + rng() * 2.5, '#ffffff', 0.9);
      break;
    }
    case 'cobble': {
      for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
          const px = x * 64 + (y % 2) * 32 + rng() * 8;
          const py = y * 64 + rng() * 8;
          disc(px, py, 27 + rng() * 5, rng.pick([f.a, f.b, f.a]), 1);
        }
      wrap(() => {
        g.strokeStyle = f.c;
        g.lineWidth = 120;
        g.beginPath();
        g.moveTo(-40, 700);
        g.bezierCurveTo(300, 560, 700, 840, 1064, 700);
        g.stroke();
      });
      break;
    }
    case 'stars': {
      for (let i = 0; i < 50; i++) disc(rng() * SIZE, rng() * SIZE, 40 + rng() * 120, rng.pick([f.a, f.b]), 0.5);
      for (let i = 0; i < 260; i++) {
        const x = rng() * SIZE;
        const y = rng() * SIZE;
        const r = 1 + Math.pow(rng(), 5) * 9;
        disc(x, y, r, f.c, 0.9);
        if (r > 4) disc(x, y, r * 3, f.c, 0.1);
      }
      break;
    }
  }
  // cloth grain
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = rng.chance(0.5) ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)';
    g.fillRect(rng() * SIZE, rng() * SIZE, 2 + rng() * 4, 2);
  }
  return c;
}
