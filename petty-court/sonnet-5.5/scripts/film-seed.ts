// Finds a case id that makes the film's case play out well: Dev pleads not guilty, the press cracks him, narrow-ish guilty verdict.
import { CONTENT } from '../src/content';
import { classify, lastNoun, makeTitle } from '../src/engine/classify';
import { computeVotes, npcPlea, rollPress } from '../src/engine/court';
import { Rng } from '../src/engine/rng';
import { seedState } from '../src/store/seed';
import type { CaseRec } from '../src/store/model';

const s = seedState(Date.now(), 'film');
const preset = CONTENT.CRIMES.find((c) => c.exhibit === 'fries')!;
for (let k = 0; k < 400; k++) {
  const id = 'cfilm' + k;
  const c: CaseRec = {
    id, createdAt: 0, plaintiff: 'you', defendant: 'dev', role: 'plaintiff', status: 'trial', chargeText: preset.text, title: preset.title, category: preset.category,
    thing: preset.thing, exhibit: preset.exhibit, presetId: preset.id, evidence: [{ kind: 'text', text: preset.text }, { kind: 'sketch', strokes: [] }],
  };
  const np = npcPlea(s, c, new Rng(id + ':file'));
  if (np.plea !== 'not_guilty') continue;
  c.plea = np.plea;
  c.defense = np.line;
  const pr = rollPress(s, c, 'really', new Rng(id + ':pressreally'));
  c.press = pr;
  const r = computeVotes(s, c, new Rng(id + ':jury'));
  const g = r.verdict.g;
  console.log(id, np.plea, pr.outcome, r.verdict.guilty ? 'GUILTY' : 'free', `${g}-${r.verdict.n - g}`, '|', np.line.slice(0, 70), '|', pr.reply.slice(0, 60));
}
