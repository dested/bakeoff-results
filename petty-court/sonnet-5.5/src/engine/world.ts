import { CAST, FEUDS, ORDER } from '@/data/cast';
import type { FriendId, Mood, PersonId } from '@/types';
import type { State } from '@/store/model';
import { hashStr } from './rng';

export function nameOf(s: Pick<State, 'me'>, id: PersonId): string {
  return id === 'you' ? s.me.name || 'You' : CAST[id].name;
}

/** How much friend a likes friend b, -1..1 (fixed per pair, plus feuds). */
export function friendAffinity(a: FriendId, b: FriendId): number {
  if (a === b) return 1;
  const key = [a, b].sort().join('|');
  let v = ((hashStr('aff:' + key) % 1000) / 1000) * 0.7 - 0.15; // -0.15..0.55
  for (const f of FEUDS) {
    if ((f.a === a && f.b === b) || (f.a === b && f.b === a)) v = -0.55;
  }
  return v;
}

/** How much `a` likes `b`. For `you` it is dynamic (relationships live in state). */
export function affinity(s: State, a: PersonId, b: PersonId): number {
  if (a === b) return 1;
  if (a === 'you') return 0.3;
  if (b === 'you') return s.rel[a].affinity;
  return friendAffinity(a, b);
}

export function unresolvedGrudges(s: State, f: FriendId) {
  return s.rel[f].grudges.filter((g) => !g.resolved);
}

export function totalGrudges(s: State): number {
  return ORDER.reduce((n, f) => n + unresolvedGrudges(s, f).length, 0);
}

/** Resting expressions per friend when they vote. */
export const VOTE_MOODS: Record<FriendId, { guilty: Mood[]; not_guilty: Mood[] }> = {
  mags: { guilty: ['smug', 'sus'], not_guilty: ['sus', 'neutral'] },
  dev: { guilty: ['laugh', 'smug'], not_guilty: ['wink', 'laugh'] },
  juno: { guilty: ['sad', 'sweat'], not_guilty: ['proud', 'wink'] },
  tobe: { guilty: ['sus', 'smug'], not_guilty: ['sus', 'neutral'] },
  roz: { guilty: ['shock', 'angry'], not_guilty: ['shock', 'sad'] },
  cal: { guilty: ['sleepy', 'smug'], not_guilty: ['sleepy', 'wink'] },
  pri: { guilty: ['smug', 'shock'], not_guilty: ['sus', 'wink'] },
  otis: { guilty: ['neutral'], not_guilty: ['neutral'] },
  nads: { guilty: ['sweat', 'sad'], not_guilty: ['proud', 'wink'] },
  kit: { guilty: ['laugh', 'wink'], not_guilty: ['laugh', 'sus'] },
};
