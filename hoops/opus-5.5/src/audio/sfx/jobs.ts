// The list of everything that gets pre-rendered at init, in priority order, and a runner that turns a
// job into channel data. Runs inside a Web Worker (worker.ts) or, as a fallback, on the main thread.

import { Rng, loudnessDb, peakOf, scale, fadeOut } from './dsp';
import { ONESHOTS, type SfxName } from './oneshots';
import { BURSTS, babbleLoop, roarLoop, fireLoop, type BurstKind } from './crowd';
import { arenaIR } from './reverb';
import { renderSample, trackSampleIds, type TrackName } from './music';

export interface JobSpec { id: string; sr: number }
export interface JobResult { id: string; sr: number; chans: Float32Array[] }

/** loudness target (K-weighted max 100 ms RMS, dBFS) that every one-shot is normalised to */
export const SFX_TARGET_DB = -14;
const CROWD_SR = 22050;

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** normalise to loudness target, but never let the sample peak exceed 0.98 */
function normLoud(chans: Float32Array[], sr: number, target: number): Float32Array[] {
  let ld = -200, pk = 0;
  for (const c of chans) { ld = Math.max(ld, loudnessDb(c, sr)); pk = Math.max(pk, peakOf(c)); }
  if (pk <= 0) return chans;
  const g = Math.min(Math.pow(10, (target - ld) / 20), 0.98 / pk);
  for (const c of chans) scale(c, g);
  return chans;
}

const PRIORITY_SFX: SfxName[] = ['menuMove', 'menuSelect', 'menuBack', 'whoosh', 'stinger', 'scoreTick',
  'bounce', 'swish', 'rim', 'rimHard', 'backboard', 'dunkSlam', 'squeak', 'pass', 'catch', 'jump', 'land', 'shove', 'steal', 'block'];

export function buildJobs(ctxRate: number): JobSpec[] {
  const sr = Math.min(48000, ctxRate);
  const jobs: JobSpec[] = [];
  const sfxNames = Object.keys(ONESHOTS) as SfxName[];
  const ordered = [...PRIORITY_SFX, ...sfxNames.filter(n => !PRIORITY_SFX.includes(n))];
  const addSfx = (names: SfxName[]) => { for (const n of names) for (let v = 0; v < ONESHOTS[n].variants; v++) jobs.push({ id: `sfx:${n}:${v}`, sr }); };
  const seen = new Set<string>();
  const addMusic = (t: TrackName) => { for (const id of trackSampleIds(t)) if (!seen.has(id)) { seen.add(id); jobs.push({ id: 'mus:' + id, sr }); } };
  // the IR goes first: installing it in the ConvolverNode is the one noticeable main-thread hit, so it
  // should land while the game is still booting
  jobs.push({ id: 'ir', sr: ctxRate }); // a ConvolverNode buffer must match the context rate
  addSfx(ordered.slice(0, 6));
  addMusic('menu');
  addSfx(ordered.slice(6));
  jobs.push({ id: 'crowd:babble', sr: 16000 }, { id: 'crowd:roar', sr: CROWD_SR });
  for (const k of ['cheer', 'roar', 'ooh', 'aww', 'gasp', 'clap', 'boo', 'chant'] as BurstKind[]) jobs.push({ id: 'burst:' + k, sr: CROWD_SR });
  jobs.push({ id: 'fire', sr: CROWD_SR });
  addMusic('intro'); addMusic('break'); addMusic('final');
  return jobs;
}

export function runJob(j: JobSpec): JobResult {
  const { id, sr } = j;
  const seed = hashStr(id);
  const r = new Rng(seed);
  let chans: Float32Array[];
  if (id === 'ir') chans = arenaIR(sr, r);
  else if (id.startsWith('sfx:')) {
    const [, name, v] = id.split(':');
    const def = ONESHOTS[name as SfxName];
    const b = def.gen(sr, r, +v);
    chans = normLoud([fadeOut(b, sr, Math.min(0.3, b.length / sr * 0.25))], sr, SFX_TARGET_DB);
  } else if (id === 'crowd:babble') chans = babbleLoop(sr, r);
  else if (id === 'crowd:roar') chans = roarLoop(sr, r);
  else if (id === 'fire') chans = fireLoop(sr, r);
  else if (id.startsWith('burst:')) {
    chans = BURSTS[id.slice(6) as BurstKind](sr, r);
    for (const c of chans) fadeOut(c, sr, c.length / sr * 0.3);
    chans = normLoud(chans, sr, SFX_TARGET_DB);
  }
  else if (id.startsWith('mus:')) chans = [renderSample(id.slice(4), sr, seed)];
  else throw new Error('unknown job ' + id);
  return { id, sr, chans };
}
