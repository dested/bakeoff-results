// Calibrates the jury model: run with `bun run scripts/sim-jury.ts`
import { CONTENT } from '../src/content';
import { computeVotes } from '../src/engine/court';
import { Rng } from '../src/engine/rng';
import { seedState } from '../src/store/seed';
import type { CaseRec } from '../src/store/model';
import { FRIEND_IDS } from '../src/types';

const s = seedState(Date.now(), 'sim');
const N = 3000;
const roles: CaseRec['role'][] = ['plaintiff', 'defendant', 'juror'];
for (const role of roles) {
  const hist: Record<number, number> = {};
  let guilty = 0;
  let close = 0;
  for (let i = 0; i < N; i++) {
    const rng = new Rng('t' + role + i);
    const preset = rng.pick(CONTENT.CRIMES);
    const pl = role === 'plaintiff' ? 'you' : rng.pick(FRIEND_IDS);
    const df = role === 'defendant' ? 'you' : rng.pick(FRIEND_IDS.filter((f) => f !== pl));
    const c: CaseRec = {
      id: 'x' + i, createdAt: 0, plaintiff: pl as any, defendant: df as any, role, status: 'trial', chargeText: preset.text, title: preset.title,
      category: preset.category, thing: preset.thing, exhibit: preset.exhibit, evidence: [{ kind: 'text', text: preset.text }],
      plea: rng.chance(0.15) ? 'guilty' : 'not_guilty', youVote: rng.chance(0.5) ? 'guilty' : 'not_guilty',
      press: rng.chance(0.5) ? { prompt: 'really', promptLabel: '', outcome: rng.pick(['crack', 'double', 'zinger'] as const), reply: '' } : undefined,
    };
    const r = computeVotes(s, c, rng);
    hist[r.verdict.g] = (hist[r.verdict.g] ?? 0) + 1;
    if (r.verdict.guilty) guilty++;
    if (Math.abs(2 * r.verdict.g - r.verdict.n) <= 3) close++;
  }
  console.log(role.padEnd(10), 'guilty', ((guilty / N) * 100).toFixed(0) + '%', 'close(<=5-4..6-3)', ((close / N) * 100).toFixed(0) + '%', 'dist', Object.entries(hist).sort((a, b) => +a[0] - +b[0]).map(([k, v]) => `${k}:${Math.round((v / N) * 100)}`).join(' '));
}
// sample comments
const rng = new Rng('sample');
const c: CaseRec = {
  id: 'sample', createdAt: 0, plaintiff: 'you', defendant: 'dev', role: 'plaintiff', status: 'trial', chargeText: 'Ate my fries.', title: 'The Fries Incident', category: 'food', thing: 'fries', exhibit: 'fries',
  evidence: [{ kind: 'text', text: 'Ate my fries.' }], plea: 'not_guilty',
};
const r = computeVotes(s, c, rng);
for (const v of r.votes) console.log(v.juror.padEnd(5), v.vote.padEnd(10), v.comment);
