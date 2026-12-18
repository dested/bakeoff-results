// Palettes: tier materials, rarity glow, skin/hair, class base colours.
import { mixHex, mulHex } from './geo.js';

// Per-tier material swatches. tier 0 rough .. 4 radiant.
export const TIER = [
  { metal: 0x7d7a74, metalD: 0x4c4a46, metalL: 0xa8a49b, trim: 0x8a6a3e, leather: 0x6b4a2e, leatherD: 0x3f2b1b, cloth: 0x8d7d66, clothD: 0x5f5444, wood: 0x7b5a3a, woodD: 0x4d3722, gem: 0xb0a090 },
  { metal: 0xa3b2c4, metalD: 0x6b7a90, metalL: 0xd6e2ee, trim: 0x6d7f96, leather: 0x8a6238, leatherD: 0x54381f, cloth: 0x4a68a8, clothD: 0x2f4575, wood: 0x91683c, woodD: 0x5a3e22, gem: 0x9ec8ff },
  { metal: 0xa9763a, metalD: 0x6a431c, metalL: 0xd8a458, trim: 0xf4d36a, leather: 0x7a3f2a, leatherD: 0x4a2418, cloth: 0x7b3f96, clothD: 0x4e2565, wood: 0xa87a44, woodD: 0x6c4a22, gem: 0xffd24a },
  { metal: 0x2d2d38, metalD: 0x15151c, metalL: 0x5a5a6e, trim: 0xe3b32e, leather: 0x2a2328, leatherD: 0x151014, cloth: 0x211c30, clothD: 0x110e1a, wood: 0x2c2326, woodD: 0x17100f, gem: 0xff8a3a },
  { metal: 0xf4c650, metalD: 0xb67a1c, metalL: 0xfff2a8, trim: 0xff7a2a, leather: 0xd9a548, leatherD: 0x8a5a1c, cloth: 0xf0c86a, clothD: 0xb8742c, wood: 0xe0aa52, woodD: 0x9a6226, gem: 0xff5a2a },
];

// rarity glow colours
export const RAR = {
  edge: [0, 0x58b0ff, 0xffd34a, 0xff8a2c],   // glow colour of edges / runes per rarity
  core: [0, 0xa8d8ff, 0xfff0a8, 0xfff2d0],   // hot core
  trim: [0, 0x3f7ad8, 0xe9c13a, 0xffa23a],   // lit trim colour
};

export const SKIN = [0xe2b793, 0xc98f62, 0x9a6642, 0x5f3d29];
export const SKIN_D = [0xc99a78, 0xae7a52, 0x805235, 0x4a2f20];
export const HAIR_COL = [0x2b1d14, 0x6b4426, 0xc9a24a, 0x161213, 0xa8461f, 0xd8d4cc];

// class base colours
export const CLS = {
  warden: {
    tabard: 0x1c6a68, tabardD: 0x134b4a, brass: 0xcaa24a, mail: 0x6c7279, mailD: 0x464b52, leather: 0x5b3f27, pants: 0x4a4c56, boots: 0x3a281c,
    lantern: 0xffa23a,
  },
  stalker: {
    moss: 0x62803f, mossD: 0x44582d, brown: 0x6e4c2c, brownD: 0x41301e, pants: 0x5b4a31, boots: 0x45321f, cloakIn: 0x2e3b20, strap: 0x2f2318,
  },
  emberist: {
    robe: 0x4c2a60, robeD: 0x33203f, hem: 0xe8742a, sash: 0x8a2f26, trimC: 0xc9a24a, pants: 0x2d2236, boots: 0x2d2018, ember: 0xff7a2a,
  },
};

export function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
export { mixHex, mulHex };
