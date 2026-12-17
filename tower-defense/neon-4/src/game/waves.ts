import type { WaveDef } from './types';

export const STARTING_DEW = 195;
export const STARTING_LIVES = 20;
export const TOTAL_WAVES = 30;

export const WAVES: WaveDef[] = [
  {
    wave: 1,
    title: 'Twilight Breach',
    subtitle: 'Aphid Mites slip through the North Sluice.',
    clearBonus: 32,
    groups: [
      { enemy: 'mite', count: 11, interval: 0.9, delay: 0.3, hpScale: 0.95 },
    ],
  },
  {
    wave: 2,
    title: 'Sluice Clutch',
    subtitle: 'Denser Aphid packs test splash & piercing angles.',
    clearBonus: 36,
    groups: [
      { enemy: 'mite', count: 17, interval: 0.68, delay: 0.2, hpScale: 1.05 },
    ],
  },
  {
    wave: 3,
    title: 'Bronze Vanguard',
    subtitle: 'First Ironback Scarabs (72% Armor) join the mites.',
    clearBonus: 40,
    groups: [
      { enemy: 'mite', count: 12, interval: 0.62, delay: 0.2, hpScale: 1.05 },
      { enemy: 'scarab', count: 2, interval: 2.4, delay: 2.8, hpScale: 0.85 },
    ],
  },
  {
    wave: 4,
    title: 'Carapace Column',
    subtitle: 'Armored Scarabs shrug off light Sundew bolts.',
    clearBonus: 44,
    groups: [
      { enemy: 'scarab', count: 5, interval: 1.65, delay: 0.2, hpScale: 0.96 },
      { enemy: 'mite', count: 15, interval: 0.5, delay: 3.5, hpScale: 1.12 },
    ],
  },
  {
    wave: 5,
    title: 'Swarm Tide',
    subtitle: 'Heavy Mite clutch escorted by armored Scarabs.',
    clearBonus: 46,
    groups: [
      { enemy: 'mite', count: 26, interval: 0.4, delay: 0.2, hpScale: 1.2 },
      { enemy: 'scarab', count: 6, interval: 1.5, delay: 1.0, hpScale: 1.16 },
    ],
  },
  {
    wave: 6,
    title: 'Gossamer Raid',
    subtitle: 'Airborne Gossamer Wasps fly right over ground mortar shells!',
    clearBonus: 48,
    groups: [
      { enemy: 'wasp', count: 12, interval: 0.78, delay: 0.2, hpScale: 1.05 },
      { enemy: 'mite', count: 16, interval: 0.45, delay: 4.0, hpScale: 1.25 },
    ],
  },
  {
    wave: 7,
    title: 'Chitin Phalanx',
    subtitle: 'Reinforced Ironback Scarabs march in lockstep.',
    clearBonus: 50,
    groups: [
      { enemy: 'scarab', count: 12, interval: 1.1, delay: 0.2, hpScale: 1.28 },
      { enemy: 'wasp', count: 8, interval: 0.75, delay: 4.5, hpScale: 1.14 },
    ],
  },
  {
    wave: 8,
    title: 'Sting & Shell',
    subtitle: 'High-speed Wasps race ahead of armored crawlers.',
    clearBonus: 52,
    groups: [
      { enemy: 'wasp', count: 17, interval: 0.58, delay: 0.2, hpScale: 1.22 },
      { enemy: 'scarab', count: 9, interval: 1.2, delay: 2.0, hpScale: 1.36 },
      { enemy: 'mite', count: 22, interval: 0.34, delay: 6.5, hpScale: 1.35 },
    ],
  },
  {
    wave: 9,
    title: 'Lunar Shroud',
    subtitle: 'Cloaked airborne Veil-Moths stay untargetable until drenched by Mist!',
    clearBonus: 54,
    groups: [
      { enemy: 'moth', count: 12, interval: 0.95, delay: 0.2, hpScale: 1.1 },
      { enemy: 'mite', count: 18, interval: 0.38, delay: 3.5, hpScale: 1.42 },
    ],
  },
  {
    wave: 10,
    title: 'Mid-Night Skirmish',
    subtitle: 'Combined Scarabs, Wasps, and cloaked Veil-Moths.',
    clearBonus: 56,
    groups: [
      { enemy: 'scarab', count: 11, interval: 0.95, delay: 0.2, hpScale: 1.48 },
      { enemy: 'moth', count: 10, interval: 0.9, delay: 2.2, hpScale: 1.22 },
      { enemy: 'wasp', count: 16, interval: 0.52, delay: 5.5, hpScale: 1.32 },
    ],
  },
  {
    wave: 11,
    title: 'Sunken Tunnels',
    subtitle: 'Mole-Grubs burrow immune underground when injured unless Misted or Rooted!',
    clearBonus: 56,
    groups: [
      { enemy: 'grub', count: 11, interval: 1.2, delay: 0.2, hpScale: 1.18 },
      { enemy: 'mite', count: 26, interval: 0.32, delay: 2.0, hpScale: 1.52 },
    ],
  },
  {
    wave: 12,
    title: 'Iron Stampede',
    subtitle: 'Dense Scarab & Wasp surge punishes single-tower spam.',
    clearBonus: 58,
    groups: [
      { enemy: 'scarab', count: 15, interval: 0.82, delay: 0.2, hpScale: 1.75 },
      { enemy: 'wasp', count: 20, interval: 0.42, delay: 2.0, hpScale: 1.55 },
      { enemy: 'grub', count: 7, interval: 1.15, delay: 5.5, hpScale: 1.34 },
    ],
  },
  {
    wave: 13,
    title: 'Prismatic Choir',
    subtitle: 'Mirror Cicadas arrive with mirrored Prism Shields!',
    clearBonus: 58,
    groups: [
      { enemy: 'cicada', count: 13, interval: 1.02, delay: 0.2, hpScale: 1.22 },
      { enemy: 'moth', count: 12, interval: 0.78, delay: 3.0, hpScale: 1.45 },
    ],
  },
  {
    wave: 14,
    title: 'Subterranean Siege',
    subtitle: 'Armored Scarabs, burrowing Grubs & shielded Cicadas overwhelm narrow builds.',
    clearBonus: 60,
    groups: [
      { enemy: 'grub', count: 13, interval: 0.9, delay: 0.2, hpScale: 1.52 },
      { enemy: 'scarab', count: 16, interval: 0.75, delay: 1.5, hpScale: 2.0 },
      { enemy: 'cicada', count: 12, interval: 0.92, delay: 4.5, hpScale: 1.42 },
    ],
  },
  {
    wave: 15,
    title: 'Fungal Choir',
    subtitle: 'Spore-Menders heal allies and puff tower-slowing Mildew on death!',
    clearBonus: 62,
    groups: [
      { enemy: 'scarab', count: 14, interval: 0.82, delay: 0.2, hpScale: 2.15 },
      { enemy: 'mender', count: 6, interval: 1.9, delay: 1.2, hpScale: 1.26 },
      { enemy: 'cicada', count: 13, interval: 0.84, delay: 3.5, hpScale: 1.56 },
      { enemy: 'wasp', count: 18, interval: 0.4, delay: 7.0, hpScale: 1.75 },
    ],
  },
  {
    wave: 16,
    title: 'Phantom Swarm',
    subtitle: 'Cloaked Moths and Wasps race under Spore-Mender cover.',
    clearBonus: 62,
    groups: [
      { enemy: 'moth', count: 18, interval: 0.56, delay: 0.2, hpScale: 2.2 },
      { enemy: 'wasp', count: 25, interval: 0.32, delay: 1.8, hpScale: 2.2 },
      { enemy: 'mender', count: 7, interval: 1.55, delay: 2.5, hpScale: 1.75 },
    ],
  },
  {
    wave: 17,
    title: 'Glass & Gravel',
    subtitle: 'Mole-Grubs and Mirror Cicadas force layered counters.',
    clearBonus: 64,
    groups: [
      { enemy: 'cicada', count: 18, interval: 0.72, delay: 0.2, hpScale: 2.25 },
      { enemy: 'grub', count: 16, interval: 0.72, delay: 1.2, hpScale: 2.3 },
      { enemy: 'mender', count: 7, interval: 1.5, delay: 3.0, hpScale: 2.05 },
    ],
  },
  {
    wave: 18,
    title: 'The Brood Awakens',
    subtitle: 'Brood-Matriarchs split into fast Broodlings unless suppressed or AoE-blasted!',
    clearBonus: 66,
    groups: [
      { enemy: 'matriarch', count: 8, interval: 2.0, delay: 0.3, hpScale: 2.3 },
      { enemy: 'scarab', count: 16, interval: 0.7, delay: 1.0, hpScale: 3.7 },
      { enemy: 'moth', count: 16, interval: 0.52, delay: 5.5, hpScale: 3.1 },
    ],
  },
  {
    wave: 19,
    title: 'Conservatory Crisis',
    subtitle: 'Matriarchs, Cicadas, and Spore-Menders press every weakness.',
    clearBonus: 68,
    groups: [
      { enemy: 'cicada', count: 20, interval: 0.6, delay: 0.2, hpScale: 3.45 },
      { enemy: 'matriarch', count: 9, interval: 1.8, delay: 1.5, hpScale: 2.8 },
      { enemy: 'mender', count: 9, interval: 1.2, delay: 2.0, hpScale: 3.15 },
      { enemy: 'wasp', count: 26, interval: 0.26, delay: 7.0, hpScale: 3.45 },
    ],
  },
  {
    wave: 20,
    title: 'THE BRONZE HERALD',
    subtitle: 'Mini-Boss: Sub-Adult Goliath Stag escorted by Shields & Menders!',
    clearBonus: 92,
    groups: [
      { enemy: 'goliath', count: 1, interval: 1.0, delay: 0.4, hpScale: 1.85 },
      { enemy: 'cicada', count: 16, interval: 0.7, delay: 1.5, hpScale: 3.7 },
      { enemy: 'mender', count: 8, interval: 1.4, delay: 2.5, hpScale: 3.5 },
      { enemy: 'scarab', count: 16, interval: 0.68, delay: 5.0, hpScale: 4.5 },
    ],
  },
  {
    wave: 21,
    title: 'Gilded Swarm',
    subtitle: 'High-speed Wasps & Cloaked Moths test late-game coverage.',
    clearBonus: 72,
    groups: [
      { enemy: 'wasp', count: 38, interval: 0.22, delay: 0.2, hpScale: 4.35 },
      { enemy: 'moth', count: 25, interval: 0.42, delay: 1.5, hpScale: 4.2 },
      { enemy: 'grub', count: 18, interval: 0.64, delay: 4.0, hpScale: 4.2 },
    ],
  },
  {
    wave: 22,
    title: 'Living Bastion',
    subtitle: 'Heavily armored Scarabs shielded by Cicadas and healed by Menders.',
    clearBonus: 74,
    groups: [
      { enemy: 'scarab', count: 26, interval: 0.5, delay: 0.2, hpScale: 5.6 },
      { enemy: 'cicada', count: 22, interval: 0.56, delay: 1.2, hpScale: 4.8 },
      { enemy: 'mender', count: 11, interval: 1.08, delay: 2.0, hpScale: 4.3 },
    ],
  },
  {
    wave: 23,
    title: 'Matriarch Procession',
    subtitle: 'A tidal column of Brood-Matriarchs threatens to flood the Orchid.',
    clearBonus: 76,
    groups: [
      { enemy: 'matriarch', count: 13, interval: 1.45, delay: 0.2, hpScale: 4.0 },
      { enemy: 'mender', count: 10, interval: 1.2, delay: 1.5, hpScale: 4.65 },
      { enemy: 'wasp', count: 30, interval: 0.24, delay: 7.0, hpScale: 5.0 },
    ],
  },
  {
    wave: 24,
    title: 'Underground Avalanche',
    subtitle: 'Burrowing Mole-Grubs & Cloaked Moths slip past weak debuff lines.',
    clearBonus: 78,
    groups: [
      { enemy: 'grub', count: 26, interval: 0.46, delay: 0.2, hpScale: 5.5 },
      { enemy: 'moth', count: 28, interval: 0.35, delay: 1.5, hpScale: 5.3 },
      { enemy: 'cicada', count: 20, interval: 0.54, delay: 4.5, hpScale: 5.4 },
    ],
  },
  {
    wave: 25,
    title: 'Twin Sovereign Guard',
    subtitle: 'Elite armored & shielded assault demanding Tier-3 Apex combos!',
    clearBonus: 82,
    groups: [
      { enemy: 'matriarch', count: 12, interval: 1.38, delay: 0.2, hpScale: 4.7 },
      { enemy: 'cicada', count: 24, interval: 0.48, delay: 1.0, hpScale: 6.0 },
      { enemy: 'scarab', count: 24, interval: 0.46, delay: 2.5, hpScale: 7.0 },
      { enemy: 'mender', count: 12, interval: 0.98, delay: 2.0, hpScale: 5.4 },
    ],
  },
  {
    wave: 26,
    title: 'Tempest of Wings',
    subtitle: 'Relentless airborne blitz of Wasps, Moths, and Menders.',
    clearBonus: 84,
    groups: [
      { enemy: 'wasp', count: 48, interval: 0.18, delay: 0.2, hpScale: 6.2 },
      { enemy: 'moth', count: 32, interval: 0.29, delay: 1.0, hpScale: 6.15 },
      { enemy: 'mender', count: 13, interval: 0.9, delay: 2.0, hpScale: 5.85 },
    ],
  },
  {
    wave: 27,
    title: 'Chitin Cataclysm',
    subtitle: 'Massive Mole-Grub, Scarab, and Matriarch juggernaut column.',
    clearBonus: 86,
    groups: [
      { enemy: 'scarab', count: 28, interval: 0.44, delay: 0.2, hpScale: 8.2 },
      { enemy: 'grub', count: 26, interval: 0.46, delay: 1.0, hpScale: 6.9 },
      { enemy: 'matriarch', count: 13, interval: 1.32, delay: 2.5, hpScale: 5.6 },
      { enemy: 'mender', count: 12, interval: 0.98, delay: 3.0, hpScale: 6.4 },
    ],
  },
  {
    wave: 28,
    title: 'Prismatic Eclipse',
    subtitle: 'Dense Mirror Cicada phalanx backed by Matriarchs & Moths.',
    clearBonus: 85,
    groups: [
      { enemy: 'cicada', count: 32, interval: 0.39, delay: 0.2, hpScale: 8.1 },
      { enemy: 'moth', count: 30, interval: 0.31, delay: 1.5, hpScale: 7.9 },
      { enemy: 'matriarch', count: 12, interval: 1.3, delay: 3.0, hpScale: 7.0 },
      { enemy: 'mender', count: 13, interval: 0.9, delay: 2.5, hpScale: 7.6 },
    ],
  },
  {
    wave: 29,
    title: 'Eve of the Sovereign',
    subtitle: 'Full conservatory blight assault — every pest archetype together!',
    clearBonus: 95,
    groups: [
      { enemy: 'scarab', count: 26, interval: 0.45, delay: 0.2, hpScale: 10.4 },
      { enemy: 'wasp', count: 38, interval: 0.19, delay: 0.8, hpScale: 8.3 },
      { enemy: 'cicada', count: 26, interval: 0.45, delay: 1.5, hpScale: 8.9 },
      { enemy: 'grub', count: 22, interval: 0.5, delay: 2.5, hpScale: 8.9 },
      { enemy: 'matriarch', count: 13, interval: 1.28, delay: 3.5, hpScale: 7.7 },
      { enemy: 'mender', count: 14, interval: 0.86, delay: 2.0, hpScale: 8.3 },
    ],
  },
  {
    wave: 30,
    title: 'THE GILDED GOLIATH',
    subtitle: 'FINAL BOSS: Sovereign Goliath Stag & Royal Blight Retinue!',
    clearBonus: 250,
    groups: [
      { enemy: 'cicada', count: 20, interval: 0.5, delay: 0.2, hpScale: 9.2 },
      { enemy: 'goliath', count: 1, interval: 1.0, delay: 1.5, hpScale: 5.2 },
      { enemy: 'mender', count: 11, interval: 1.1, delay: 2.0, hpScale: 8.8 },
      { enemy: 'matriarch', count: 11, interval: 1.36, delay: 3.5, hpScale: 8.1 },
      { enemy: 'wasp', count: 32, interval: 0.22, delay: 6.5, hpScale: 8.8 },
      { enemy: 'goliath', count: 1, interval: 1.0, delay: 11.5, hpScale: 3.5 },
    ],
  },
];
