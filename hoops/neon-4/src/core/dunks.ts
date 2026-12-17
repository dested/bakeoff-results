import type { DunkDefinition, DunkId, PlayerState } from './types';
import type { PRNG } from './prng';

export const DUNKS: Record<DunkId, DunkDefinition> = {
  tomahawk: {
    id: 'tomahawk',
    name: 'SKY TOMAHAWK',
    callout: 'SKY TOMAHAWK!!',
    voiceLine: 'BOOM',
    tier: 1,
    minDunk: 4,
    minPower: 1,
    minDist: 1.1,
    maxDist: 3.4,
    peakHeight: 2.35,
    duration: 0.68,
    rimFlex: 0.65,
    replayScore: 1,
  },
  two_hand_slam: {
    id: 'two_hand_slam',
    name: 'THUNDER TWO-HAND',
    callout: 'THUNDER SLAM!!',
    voiceLine: 'MONSTER',
    tier: 1,
    minDunk: 4,
    minPower: 4,
    minDist: 0.9,
    maxDist: 3.1,
    peakHeight: 2.15,
    duration: 0.64,
    rimFlex: 0.85,
    replayScore: 1,
  },
  reverse_double: {
    id: 'reverse_double',
    name: 'DOUBLE-CLUTCH REVERSE',
    callout: 'REVERSE CLUTCH!!',
    voiceLine: 'OH_MY',
    tier: 2,
    minDunk: 6,
    minPower: 1,
    minDist: 1.0,
    maxDist: 3.4,
    peakHeight: 2.45,
    duration: 0.78,
    rimFlex: 0.7,
    replayScore: 2,
  },
  windmill_360: {
    id: 'windmill_360',
    name: '360 WINDMILL',
    callout: '360 WINDMILL!!',
    voiceLine: 'SKYHIGH',
    tier: 2,
    minDunk: 7,
    minPower: 1,
    minDist: 1.5,
    maxDist: 3.9,
    peakHeight: 2.75,
    duration: 0.84,
    rimFlex: 0.8,
    replayScore: 3,
    requiresTurbo: true,
  },
  between_legs: {
    id: 'between_legs',
    name: 'EASTBAY CRADLE',
    callout: 'THROUGH THE LEGS!!',
    voiceLine: 'OH_MY',
    tier: 2,
    minDunk: 8,
    minPower: 1,
    minDist: 1.7,
    maxDist: 4.1,
    peakHeight: 2.85,
    duration: 0.88,
    rimFlex: 0.78,
    replayScore: 3,
    requiresTurbo: true,
  },
  superman_meteor: {
    id: 'superman_meteor',
    name: 'FREE-THROW METEOR',
    callout: 'FROM THE STRIPE!!',
    voiceLine: 'SKYHIGH',
    tier: 3,
    minDunk: 8,
    minPower: 3,
    minDist: 2.85,
    maxDist: 4.75,
    peakHeight: 2.95,
    duration: 0.92,
    rimFlex: 0.95,
    replayScore: 4,
    requiresTurbo: true,
  },
  helicopter_720: {
    id: 'helicopter_720',
    name: '720 VORTEX SPIN',
    callout: '720 VORTEX!!',
    voiceLine: 'RIMBREAKER',
    tier: 3,
    minDunk: 9,
    minPower: 1,
    minDist: 1.6,
    maxDist: 4.4,
    peakHeight: 3.15,
    duration: 0.96,
    rimFlex: 0.9,
    replayScore: 4,
    requiresFireOrHighDunk: true,
  },
  shatter_monster: {
    id: 'shatter_monster',
    name: 'RIMBREAKER SLAM',
    callout: 'RIMBREAKER!!',
    voiceLine: 'RIMBREAKER',
    tier: 3,
    minDunk: 7,
    minPower: 8,
    minDist: 1.2,
    maxDist: 3.8,
    peakHeight: 2.65,
    duration: 0.82,
    rimFlex: 1.25,
    replayScore: 4,
    requiresTurbo: true,
  },
};

export const ALL_DUNK_IDS = Object.keys(DUNKS) as DunkId[];

export function pickDunkForPlayer(
  p: PlayerState,
  distToRim: number,
  fromBaseline: boolean,
  recentDunks: DunkId[],
  rng: PRNG
): DunkDefinition {
  const effectiveDunk = p.profile.stats.dunk + (p.onFire ? 3 : 0) + (p.turboUsing ? 1 : 0);
  const effectivePower = p.profile.stats.power + (p.onFire ? 2 : 0);

  const candidates: Array<{ def: DunkDefinition; weight: number }> = [];

  for (const id of ALL_DUNK_IDS) {
    const def = DUNKS[id];
    if (effectiveDunk < def.minDunk) continue;
    if (effectivePower < def.minPower) continue;
    if (def.requiresTurbo && !p.turboUsing && !p.onFire) continue;
    if (def.requiresFireOrHighDunk && !p.onFire && p.profile.stats.dunk < 9) continue;
    if (distToRim < def.minDist * 0.8 || distToRim > def.maxDist * (p.onFire ? 1.15 : 1.0)) continue;

    let weight = def.tier * 1.4;
    if (id === 'reverse_double' && fromBaseline) weight *= 2.8;
    if (id === 'superman_meteor' && distToRim >= 3.1) weight *= 3.2;
    if (id === 'shatter_monster' && p.profile.stats.power >= 8) weight *= 2.4;
    if (id === 'helicopter_720' && p.onFire) weight *= 3.0;

    // Encourage rich dunk variety!
    const lastIdx = recentDunks.lastIndexOf(id);
    if (lastIdx === recentDunks.length - 1) weight *= 0.12;
    else if (lastIdx >= recentDunks.length - 3 && lastIdx !== -1) weight *= 0.4;

    candidates.push({ def, weight });
  }

  if (candidates.length === 0) {
    return DUNKS.tomahawk;
  }

  let total = 0;
  for (const c of candidates) total += c.weight;
  let r = rng.next() * total;
  for (const c of candidates) {
    r -= c.weight;
    if (r <= 0) return c.def;
  }
  return candidates[candidates.length - 1].def;
}
