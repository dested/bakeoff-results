import { ALL, CAST, CHATTER, CRIMES, DAMNING_LINES, NPC_CASE_POOL, SENTENCES, byId, crimeById } from './data';
import { CaseItem, Evidence, Friend, Sentence, State, Vote } from './types';

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rnd(seed: string | number): number {
  let x = typeof seed === 'string' ? hash(seed) : seed >>> 0;
  x ^= x << 13; x >>>= 0;
  x ^= x >> 17;
  x ^= x << 5; x >>>= 0;
  return (x % 100000) / 100000;
}

export const pick = <T,>(arr: T[], seed: string): T => arr[Math.floor(rnd(seed) * arr.length) % arr.length];

export function jurorsFor(c: CaseItem): Friend[] {
  const pool = ALL.filter((f) => f.id !== c.plaintiffId && f.id !== c.defendantId);
  return pool.sort((a, b) => rnd(c.id + 'order' + a.id) - rnd(c.id + 'order' + b.id));
}

export function npcJurors(c: CaseItem): Friend[] {
  return jurorsFor(c).filter((f) => f.id !== 'you');
}

export function computeVotes(c: CaseItem, grudges: Record<string, number>): Vote[] {
  return npcJurors(c).map((j, i) => {
    const crime = crimeById(c.crimeId);
    const evBonus = c.evidence.kind === 'photo' ? 0.1 : c.evidence.kind === 'draw' ? 0.06 : 0.02;
    const plaintiffBonus = c.plaintiffId === 'you' ? 0.09 : c.filedBy === 'npc' ? 0.02 : 0;
    const grudge = c.defendantId === 'you' ? (grudges[j.id] || 0) : 0;
    const p = Math.min(0.94, Math.max(0.12, j.bias + evBonus + plaintiffBonus + grudge * 0.035 - 0.07));
    const guilty = rnd(c.id + 'vote' + j.id + i) < p;
    const lines = guilty ? j.comments.guilty : j.comments.notGuilty;
    let comment = pick(lines, c.id + 'line' + j.id);
    if (grudge >= 2 && rnd(c.id + 'mem' + j.id) > 0.55) comment += ' ' + pick(j.remembers, c.id + 'rm' + j.id);
    if (c.crimeId === 'fries' && rnd(c.id + 'crime' + j.id) > 0.8) comment += ' (' + crime.short.toLowerCase() + ')';
    return { jurorId: j.id, guilty, comment };
  });
}

export function filmVotes(c: CaseItem): Vote[] {
  return npcJurors(c).map((j, i) => {
    const guilty = i < 5;
    const lines = guilty ? j.comments.guilty : j.comments.notGuilty;
    return { jurorId: j.id, guilty, comment: pick(lines, c.id + 'film' + i) };
  });
}

export function filmAppeal() {
  return { result: 'enhanced' as const, line: 'APPEAL DENIED. The court has thought of something worse, and wrote it down.' };
}

export function tally(c: CaseItem) {
  const g = c.votes.filter((v) => v.guilty).length;
  return { guilty: g, notGuilty: c.votes.length - g, total: c.votes.length };
}

export function verdictFor(c: CaseItem): 'guilty' | 'not_guilty' {
  const t = tally(c);
  return t.guilty > t.total / 2 ? 'guilty' : 'not_guilty';
}

export function sentenceFor(c: CaseItem): Sentence {
  const pool = SENTENCES[c.crimeId] || SENTENCES.fries;
  return pick(pool, c.id + 'sentence');
}

export function pleaLineFor(c: CaseItem): string {
  const d = byId(c.defendantId);
  const guilty = rnd(c.id + 'plea') > 0.26;
  const lines = guilty ? d.plea.guilty : d.plea.notGuilty;
  return pick(lines, c.id + 'plealine');
}

export function appealFor(c: CaseItem): { result: 'upheld' | 'reduced' | 'enhanced'; line: string } {
  const r = rnd(c.id + 'appeal' + (c.appeal === 'none' ? '' : c.appeal));
  const result = r < 0.6 ? 'enhanced' : r < 0.8 ? 'upheld' : 'reduced';
  const lines = {
    enhanced: ['APPEAL DENIED. The bench was amused, which is never good.', 'APPEAL DENIED. The court has thought of something worse.', 'The appeal has been reviewed. The sentence has been improved.'],
    upheld: ['APPEAL UPHELD. Nothing changes. The court enjoyed the paperwork.', 'The bench has considered your appeal and shrugged.'],
    reduced: ['APPEAL GRANTED. The court is feeling merciful and a little hungry.', 'APPEAL GRANTED. Reduced to one (1) sincere apology.'],
  };
  return { result, line: pick(lines[result], c.id + 'appealline') };
}

export function makeCase(opts: {
  crimeId: string; plaintiffId: string; defendantId: string; evidence: Evidence; filedBy: 'you' | 'npc'; id?: string; caseNo?: string; filedAt?: number;
}): CaseItem {
  const crime = crimeById(opts.crimeId);
  const id = opts.id || 'c-' + Date.now().toString(36) + Math.floor(Math.random() * 999).toString(36);
  const c: CaseItem = {
    id,
    caseNo: opts.caseNo || '№ ' + String(45 + Math.floor(Date.now() / 100000) % 900),
    title: crime.title,
    crimeId: opts.crimeId,
    plaintiffId: opts.plaintiffId,
    defendantId: opts.defendantId,
    evidence: opts.evidence,
    filedAt: opts.filedAt || Date.now(),
    filedBy: opts.filedBy,
    plea: null,
    pleaLine: null,
    votes: [],
    verdict: null,
    sentence: null,
    appeal: 'none',
    appealLine: null,
    served: false,
    servedProof: null,
    servedAt: null,
    nudges: 0,
    dismissed: false,
  };
  return c;
}

function npcEvidence(crimeId: string, id: string): Evidence {
  const lines = DAMNING_LINES;
  const kind = rnd(id + 'evkind');
  if (kind > 0.72) return { kind: 'photo', photoId: crimeById(crimeId).icon, caption: 'EXHIBIT ' + pick(['A', 'B', 'C'], id) };
  if (kind > 0.5) return { kind: 'draw', strokes: scribble(id), caption: 'A DRAWING, ALLEGEDLY' };
  return { kind: 'sentence', text: pick(lines, id + 'line'), caption: 'ONE DAMNING SENTENCE' };
}

function scribble(seed: string): { x: number; y: number }[][] {
  const out: { x: number; y: number }[][] = [];
  for (let s = 0; s < 3; s++) {
    const stroke: { x: number; y: number }[] = [];
    for (let i = 0; i < 9; i++) {
      stroke.push({ x: 12 + rnd(seed + s + 'x' + i) * 76, y: 18 + rnd(seed + s + 'y' + i) * 64 });
    }
    out.push(stroke);
  }
  return out;
}

export function seedState(): State {
  const grudges: Record<string, number> = {};
  CAST.forEach((f) => { grudges[f.id] = f.grudge; });
  const now = Date.now();
  const cases: CaseItem[] = [];

  const one = makeCase({ id: 'seed-1', caseNo: '№ 0041', crimeId: 'shower', plaintiffId: 'nadia', defendantId: 'you', evidence: { kind: 'sentence', text: 'I could hear the shower.', caption: 'ONE DAMNING SENTENCE' }, filedBy: 'npc', filedAt: now - 1000 * 60 * 22 });
  one.plea = null;
  one.votes = computeVotes(one, grudges);
  const two = makeCase({ id: 'seed-2', caseNo: '№ 0039', crimeId: 'charger', plaintiffId: 'bex', defendantId: 'milo', evidence: { kind: 'photo', photoId: 'charger', caption: 'EXHIBIT A' }, filedBy: 'npc', filedAt: now - 1000 * 60 * 60 * 28 });
  two.plea = 'guilty'; two.pleaLine = 'Guilty to the charger. Not guilty to the word "since".';
  three(two, seedGrudgesFor(grudges));
  const four = makeCase({ id: 'seed-3', caseNo: '№ 0037', crimeId: 'thumbs', plaintiffId: 'omar', defendantId: 'priya', evidence: { kind: 'sentence', text: 'There were four paragraphs. Four.', caption: 'ONE DAMNING SENTENCE' }, filedBy: 'npc', filedAt: now - 1000 * 60 * 60 * 70 });
  four.plea = 'not_guilty'; four.pleaLine = 'Not guilty. Exhibit C clearly shows I was holding the dog.';
  three(four, seedGrudgesFor(grudges), true);
  const five = makeCase({ id: 'seed-4', caseNo: '№ 0042', crimeId: 'groupchat', plaintiffId: 'gus', defendantId: 'suki', evidence: npcEvidence('groupchat', 'seed-4'), filedBy: 'npc', filedAt: now - 1000 * 60 * 8 });
  five.plea = 'not_guilty'; five.pleaLine = 'Not guilty. The real crime is how little we say to each other.';
  five.votes = computeVotes(five, grudges);
  cases.push(one, two, four, five);

  return {
    cases,
    grudges,
    memory: [
      'Bex still has the charger minutes.',
      'Gus says the fridge light is "a witness".',
      'Nadia has never replaced the fries.',
      'The group chat name was worse before.',
    ],
    openCount: 1,
    lastSpawn: now,
    seenRules: false,
    muted: false,
  };
}

function seedGrudgesFor(g: Record<string, number>) { return g; }

function three(c: CaseItem, grudges: Record<string, number>, forceNotGuilty = false) {
  c.votes = computeVotes(c, grudges);
  if (forceNotGuilty) {
    const idx = c.votes.findIndex((v) => v.guilty);
    if (idx >= 0) {
      const j = byId(c.votes[idx].jurorId);
      c.votes[idx] = { ...c.votes[idx], guilty: false, comment: pick(j.comments.notGuilty, c.id + 'ng' + idx) };
    }
    c.votes = c.votes.map((v, i) => rnd(c.id + 'ngall' + i) > 0.4 ? { ...v, guilty: false } : v);
  } else {
    c.votes = c.votes.map((v, i) => rnd(c.id + 'gall' + i) > 0.3 ? { ...v, guilty: true } : v);
  }
  const want: 'guilty' | 'not_guilty' = forceNotGuilty ? 'not_guilty' : 'guilty';
  if (verdictFor(c) !== want) {
    const votes = [...c.votes];
    for (let i = 0; i < votes.length && verdictFor({ ...c, votes }) !== want; i++) {
      votes[i] = { ...votes[i], guilty: want === 'guilty' };
    }
    c.votes = votes;
  }
  c.verdict = verdictFor(c);
  c.sentence = c.verdict === 'guilty' ? sentenceFor(c) : null;
  c.served = c.verdict === 'guilty';
  c.servedProof = c.verdict === 'guilty' ? 'A witness says so' : null;
  c.servedAt = c.verdict === 'guilty' ? c.filedAt + 3600000 : null;
}

export function spawnNpcCase(state: State): { case: CaseItem; grudges: Record<string, number>; memory: string[] } | null {
  const live = state.cases.filter((c) => !c.dismissed && !c.verdict).length;
  if (live >= 3) return null;
  const n = state.openCount + Math.floor(Date.now() / 90000);
  const spec = NPC_CASE_POOL[(n * 3 + 1) % NPC_CASE_POOL.length];
  const id = 'npc-' + n + '-' + state.cases.length;
  const c = makeCase({ id, caseNo: '№ ' + String(45 + state.cases.length), crimeId: spec.crimeId, plaintiffId: spec.plaintiff, defendantId: spec.defendant, evidence: npcEvidence(spec.crimeId, id), filedBy: 'npc' });
  c.plea = rnd(id + 'np') > 0.4 ? 'guilty' : 'not_guilty';
  c.pleaLine = pleaLineFor(c);
  c.votes = computeVotes(c, state.grudges);
  const grudges = { ...state.grudges };
  const memory = [...state.memory];
  if (spec.defendant === 'you' || rnd(id + 'gr') > 0.75) {
    const who = pick(CAST, id + 'who').id;
    grudges[who] = Math.min(5, (grudges[who] || 0) + 1);
    memory.unshift(byId(who).name.split(' ')[0] + ' has filed this away for later.');
  }
  return { case: c, grudges, memory: memory.slice(0, 8) };
}

export function chatterAt(t: number): string {
  return CHATTER[Math.floor(t / 6) % CHATTER.length];
}

export function archetype(state: State, who: string): string {
  const f = byId(who);
  const cases = state.cases.filter((c) => !c.dismissed);
  const against = cases.filter((c) => c.defendantId === who && c.verdict === 'guilty').length;
  const filed = cases.filter((c) => c.plaintiffId === who).length;
  const served = cases.filter((c) => c.defendantId === who && c.served).length;
  const g = state.grudges[who] || 0;
  if (who === 'you') {
    if (against >= 3) return 'Most Likely To Be Sued';
    if (filed >= 3) return 'The Neighbourhood Prosecutor';
    if (served >= 2) return 'Reformed, Allegedly';
    if (g >= 3) return 'Holding Several Grudges';
    return 'Under Investigation (Affectionately)';
  }
  if (g >= 3 && f.id === 'gus') return 'The Fridge’s Legal Counsel';
  if (f.id === 'milo') return 'Certified Charger Criminal';
  if (f.id === 'danny') return 'Too Nice For This Court';
  if (f.id === 'priya') return 'Has The Receipts';
  if (f.id === 'bex') return 'Wrote The Bylaws';
  if (f.id === 'nadia') return 'Fry Recidivist';
  if (f.id === 'omar') return 'Chronologically Optimistic';
  if (f.id === 'suki') return 'Poet Laureate of Grudges';
  return 'A Person Of Interest';
}

export function kindGuard(text: string): { ok: boolean; reason: string } {
  const t = text.trim();
  if (t.length < 3) return { ok: false, reason: 'A little more than that. Petty, but specific.' };
  if (t.length > 90) return { ok: false, reason: 'The clerk only accepts 90 characters. Make it sting, briefly.' };
  if (/[@#]|https?:\/\/|\d{3}[-.\s]\d{3}/.test(t)) return { ok: false, reason: 'No handles, links or numbers that look like people.' };
  const blocked = /\b(ugly|fat|skinny|stupid|dumb|idiot|loser|hate|kill|die|dead|gay|straight|black|white|asian|jew|muslim|christian|boy|girl|man|woman|body|face|looks?|smell|gross|weird|crazy|psycho|shut up|bitch|shit|fuck|damn|sucks?| worthless|pathetic|disgusting|moron|retard)\b/i;
  if (blocked.test(t)) return { ok: false, reason: 'The clerk gently crossed that out. About the fries, never about the person.' };
  return { ok: true, reason: '' };
}
