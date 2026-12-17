/**
 * Content QA for Pettifog. Run:  cd /w/project && bun run scripts/check-content.ts
 * Verifies minimum counts, template vars, banned words, length limits, pronouns, voice rules. Exits 1 on any error.
 */
import { CONTENT } from '../src/content/index';
import { CATEGORIES, EXHIBIT_IDS, FRIEND_IDS } from '../src/types';
import type { Category, FriendId } from '../src/types';
import type { InsightKey } from '../src/content/types';

const C = CONTENT;
const errors: string[] = [];
const warnings: string[] = [];
const err = (m: string) => errors.push(m);
const warn = (m: string) => warnings.push(m);

// ------------------------------------------------------------------ walk every string with its path
type Entry = { path: string; text: string };
const entries: Entry[] = [];
function walk(node: unknown, path: string) {
  if (typeof node === 'string') entries.push({ path, text: node });
  else if (Array.isArray(node)) node.forEach((v, i) => walk(v, `${path}[${i}]`));
  else if (node && typeof node === 'object') for (const [k, v] of Object.entries(node)) walk(v, path ? `${path}.${k}` : k);
}
walk(C, '');

// ------------------------------------------------------------------ allowed vars by path
const ALL = ['P', 'D', 'thing', 'title', 'n', 'who', 'grudge', 'sentence', 'vote', 'name'];
function allowedVars(path: string): string[] {
  const p = path;
  if (p.startsWith('CRIMES')) return [];
  if (p.startsWith('DEFENSE_NOT_GUILTY') || p.startsWith('PRESS_CRACK') || p.startsWith('PRESS_DOUBLE') || p.startsWith('PRESS_ZINGER')) return ['P', 'thing'];
  if (p.startsWith('DEFENSE_FLAVOR')) return [];
  if (p.startsWith('PLEA_GUILTY') || p.startsWith('PLEA_NO_CONTEST')) return ['P', 'thing'];
  if (p.startsWith('PLAINTIFF_STATEMENTS')) return ['D', 'thing'];
  if (p.startsWith('PRESS_PROMPTS') || p.startsWith('USER_')) return [];
  if (/^JURORS\.\w+\.(guilty|not_guilty)/.test(p)) return ['P', 'D', 'thing'];
  if (/^JURORS\.\w+\.grudge/.test(p)) return ['grudge'];
  if (/^JURORS\.\w+\.conflict/.test(p)) return ['thing'];
  if (/^JURORS\.\w+\.youVoted/.test(p)) return ['vote'];
  if (p.startsWith('JURORS') || p.startsWith('REACTION_GENERIC')) return [];
  if (p.startsWith('SENTENCES')) return ['P', 'D', 'thing'];
  if (p.startsWith('MITIGATION')) return [];
  if (p.startsWith('JUDGE.readCharge')) return ['P', 'D', 'title'];
  if (p.startsWith('JUDGE.open')) return ['P', 'D'];
  if (p.startsWith('JUDGE.guilty') || p.startsWith('JUDGE.not_guilty')) return ['D', 'n'];
  if (p.startsWith('JUDGE.snackBreak')) return ['D'];
  if (p.startsWith('JUDGE')) return ['P', 'D'];
  if (p.startsWith('BAILIFF.servePapers')) return ['P'];
  if (p.startsWith('BAILIFF')) return [];
  if (p.startsWith('APPEAL_GROUNDS')) return [];
  if (p.startsWith('BACKFIRES')) return ['P', 'D', 'thing'];
  if (p.startsWith('NAGS') || p.startsWith('SERVED_REACTIONS') || p.startsWith('PROOF_CAPTIONS')) return ['D', 'sentence'];
  if (p.startsWith('SERVE_OPENERS')) return ['sentence'];
  if (p.startsWith('NEW_CASE_OPENERS')) return ['thing', 'title'];
  if (p.startsWith('GRUDGE_ABOUT_VOTE')) return ['who', 'vote'];
  if (p.startsWith('EPITHETS') || p.startsWith('PROFILES')) return [];
  if (p.startsWith('INSIGHTS')) return ['n', 'name', 'who'];
  if (p.startsWith('TICKER')) return ['who', 'D', 'thing'];
  if (p.startsWith('FEED.filedAgainstYou')) return ['P', 'title'];
  if (p.startsWith('FEED.verdictOnOthers')) return ['P', 'D', 'n'];
  if (p.startsWith('FEED.servedByNpc')) return ['D', 'sentence'];
  if (p.startsWith('FEED.appealedNpc')) return ['D'];
  if (p.startsWith('FEED.youServed')) return ['sentence'];
  if (p.startsWith('FEED.grudgeBorn')) return ['who', 'grudge'];
  if (p.startsWith('FEED.forgiven')) return ['who'];
  return ALL;
}

// ------------------------------------------------------------------ global string rules
const BANNED = [
  // profanity / insults
  'damn', 'hell', 'crap', 'shit', 'fuck', 'ass', 'bastard', 'bitch', 'piss', 'idiot', 'stupid', 'dumb', 'moron', 'loser', 'jerk', 'creep',
  'pathetic', 'worthless', 'useless', 'shut up', 'suck', 'sucks', 'hate', 'hated', 'hates', 'lame', 'crazy', 'insane', 'psycho', 'retard',
  'gay', 'slut', 'whore', 'trash', 'garbage', 'scum', 'freak', 'weirdo', 'nerd', 'brat',
  // bodies / looks / health / identity
  'fat', 'skinny', 'chubby', 'ugly', 'weight', 'diet', 'bald', 'sweaty', 'smelly', 'stink', 'stinks', 'disabled', 'cancer', 'sick', 'ill', 'therapy',
  'depressed', 'anxious', 'anxiety', 'diagnosis',
  // violence / death
  'kill', 'killed', 'murder', 'murdered', 'suicide', 'dead', 'death', 'die', 'dies', 'died',
  // money trouble / family
  'poor', 'broke', 'debt', 'rent', 'bankrupt', 'cheapskate', 'mom', 'mum', 'mother', 'dad', 'father', 'parents', 'family', 'sister', 'brother',
];
const bannedRe = new RegExp(`\\b(${BANNED.map((w) => w.replace(/ /g, '\\s+')).join('|')})\\b`, 'i');
const pronounRe = /\b(he|she|him|her|his|hers|himself|herself|he's|she's|he'd|she'd)\b/i;
const allowedCharsRe = /^[\x20-\x7E\u2019\u201C\u201D\u2014\u2013\u2026]*$/;
const conjP_D = /\{(P|D)\}\s+(is|are|was|were|has|have|does|do|doesn't|isn't|wasn't|hasn't|says|thinks|wants|knows|gets|goes|needs|likes|owes)\b/i;
const conjWhoName = /\{(who|name)\}\s+(is|are|was|were|has|have|does|do|doesn't|isn't|wasn't|hasn't|says|thinks)\b/i;
const possessiveRe = /\{(P|D|who|name)\}'s/;

for (const { path, text } of entries) {
  const where = `${path}: "${text}"`;
  if (text.trim() !== text) err(`leading/trailing whitespace at ${where}`);
  if (/\s{2,}/.test(text)) err(`double space at ${where}`);
  if (text.length === 0) err(`empty string at ${path}`);
  if (!allowedCharsRe.test(text)) err(`disallowed character (emoji / odd glyph) at ${where}`);
  if (bannedRe.test(text)) err(`banned word "${text.match(bannedRe)?.[0]}" at ${where}`);
  if (pronounRe.test(text)) err(`gendered pronoun "${text.match(pronounRe)?.[0]}" at ${where}`);
  if (conjP_D.test(text)) err(`conjugation trap with {P}/{D} ("You is/has") at ${where}`);
  if (path.startsWith('INSIGHTS') && conjWhoName.test(text)) err(`conjugation trap with {who}/{name} at ${where}`);
  if (possessiveRe.test(text)) err(`possessive on a name var ("You's") at ${where}`);
  // vocative use of a name var reads wrong when the name is "You" ("Sorry, You.")
  if (/(,\s*\{(P|D)\}[.,?!])|(^\{(P|D)\},)/.test(text) && !path.startsWith('PROOF_CAPTIONS')) warn(`vocative {P}/{D} reads oddly as "You" at ${where}`);
  // unknown / disallowed vars
  const allowed = allowedVars(path);
  const used = [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
  for (const v of used) {
    if (!ALL.includes(v)) err(`unknown var {${v}} at ${where}`);
    else if (!allowed.includes(v)) err(`var {${v}} not allowed here (allowed: ${allowed.join(',') || 'none'}) at ${where}`);
  }
  // stray braces
  const stripped = text.replace(/\{\w+\}/g, '');
  if (/[{}]/.test(stripped)) err(`stray brace at ${where}`);
  // soft length
  if (text.length > 130 && !path.startsWith('SENTENCES') && !path.startsWith('BACKFIRES')) warn(`long line (${text.length}) at ${where}`);
}

// ------------------------------------------------------------------ helpers
function min(label: string, got: number, want: number) {
  if (got < want) err(`${label}: ${got} < ${want}`);
}
function lens(arr: string[], max: number, label: string) {
  arr.forEach((s, i) => {
    if (s.length > max) err(`${label}[${i}] too long (${s.length} > ${max}): "${s}"`);
  });
}
function words(s: string): number {
  return s.trim().split(/\s+/).length;
}
function dupes(arr: string[], label: string) {
  const seen = new Set<string>();
  for (const s of arr) {
    if (seen.has(s)) warn(`duplicate in ${label}: "${s}"`);
    seen.add(s);
  }
}
const perCat = <T,>(rec: Record<Category, T[]>, want: number, label: string) => {
  for (const c of CATEGORIES) min(`${label}.${c}`, rec[c]?.length ?? 0, want);
};
const perFriend = <T,>(rec: Record<FriendId, T[]>, want: number, label: string) => {
  for (const f of FRIEND_IDS) min(`${label}.${f}`, rec[f]?.length ?? 0, want);
};

// ------------------------------------------------------------------ CRIMES
min('CRIMES', C.CRIMES.length, 32);
const ids = new Set<string>();
for (const cr of C.CRIMES) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(cr.id)) err(`crime id not kebab-case: ${cr.id}`);
  if (ids.has(cr.id)) err(`duplicate crime id: ${cr.id}`);
  ids.add(cr.id);
  const tw = words(cr.title);
  if (tw < 2 || tw > 5) err(`crime title should be 2-4 words (got ${tw}): "${cr.title}" (${cr.id})`);
  if (!CATEGORIES.includes(cr.category)) err(`bad category on ${cr.id}`);
  if (!EXHIBIT_IDS.includes(cr.exhibit)) err(`bad exhibit on ${cr.id}`);
  if (![1, 2, 3].includes(cr.silly)) err(`bad silly on ${cr.id}`);
  if (!cr.thing.trim()) err(`empty thing on ${cr.id}`);
  if (cr.text.length > 90) warn(`crime text long (${cr.text.length}): ${cr.id}`);
  if (/\{\w+\}/.test(cr.text) || /\{\w+\}/.test(cr.title)) err(`crime ${cr.id} should not contain vars`);
}
for (const c of CATEGORIES) min(`CRIMES in ${c}`, C.CRIMES.filter((x) => x.category === c).length, 2);
for (const e of EXHIBIT_IDS) min(`CRIMES with exhibit ${e}`, C.CRIMES.filter((x) => x.exhibit === e).length, 1);
const crimeText = C.CRIMES.map((c) => c.text);
for (const must of ['Ate my fries.', 'Said "on my way" from the shower.', 'Has had my charger since March.']) {
  if (!crimeText.includes(must)) err(`missing required crime: ${must}`);
}
const titles = C.CRIMES.map((c) => c.title);
if (titles.filter((t) => /Incident/.test(t)).length > 3) warn('too many "Incident" titles');

// ------------------------------------------------------------------ DEFENSES
perCat(C.DEFENSE_NOT_GUILTY, 6, 'DEFENSE_NOT_GUILTY');
perFriend(C.PLEA_GUILTY, 3, 'PLEA_GUILTY');
perFriend(C.PLEA_NO_CONTEST, 2, 'PLEA_NO_CONTEST');
perFriend(C.PLAINTIFF_STATEMENTS, 3, 'PLAINTIFF_STATEMENTS');
for (const f of FRIEND_IDS) {
  min(`DEFENSE_FLAVOR.${f}.pre`, C.DEFENSE_FLAVOR[f].pre.length, 3);
  min(`DEFENSE_FLAVOR.${f}.post`, C.DEFENSE_FLAVOR[f].post.length, 3);
  lens(C.DEFENSE_FLAVOR[f].pre, 40, `DEFENSE_FLAVOR.${f}.pre`);
  lens(C.DEFENSE_FLAVOR[f].post, 40, `DEFENSE_FLAVOR.${f}.post`);
  [...C.DEFENSE_FLAVOR[f].pre, ...C.DEFENSE_FLAVOR[f].post].forEach((s) => {
    if (words(s) > 7) err(`DEFENSE_FLAVOR.${f} too wordy (${words(s)}): "${s}"`);
  });
  lens(C.PLAINTIFF_STATEMENTS[f], 110, `PLAINTIFF_STATEMENTS.${f}`);
}
min('PRESS_PROMPTS', C.PRESS_PROMPTS.length, 3);
if (C.PRESS_PROMPTS.length !== 3) err('PRESS_PROMPTS must be exactly 3');
for (const id of ['objection', 'really', 'record']) {
  const p = C.PRESS_PROMPTS.find((x) => x.id === id);
  if (!p) err(`PRESS_PROMPTS missing ${id}`);
  else {
    if (p.label.length > 26) err(`PRESS_PROMPTS.${id}.label > 26`);
    if (p.sub.length > 40) err(`PRESS_PROMPTS.${id}.sub > 40`);
  }
}
perCat(C.PRESS_CRACK, 3, 'PRESS_CRACK');
perCat(C.PRESS_DOUBLE, 3, 'PRESS_DOUBLE');
perCat(C.PRESS_ZINGER, 3, 'PRESS_ZINGER');
min('USER_DEFENSE_CHIPS', C.USER_DEFENSE_CHIPS.length, 14);
lens(C.USER_DEFENSE_CHIPS, 34, 'USER_DEFENSE_CHIPS');
for (const k of ['guilty', 'not_guilty', 'no_contest'] as const) min(`USER_PLEA_LINES.${k}`, C.USER_PLEA_LINES[k].length, 4);

// ------------------------------------------------------------------ JURORS
const jurorMin = { guilty: 6, not_guilty: 6, during: 5, grudge: 3, conflict: 2, youVoted: 2, win: 3, lose: 3 } as const;
for (const f of FRIEND_IDS) {
  const j = C.JURORS[f];
  for (const [k, n] of Object.entries(jurorMin)) min(`JURORS.${f}.${k}`, (j as any)[k]?.length ?? 0, n);
  lens(j.guilty, 90, `JURORS.${f}.guilty`);
  lens(j.not_guilty, 90, `JURORS.${f}.not_guilty`);
  lens(j.during, 50, `JURORS.${f}.during`);
  for (const k of ['grudge', 'conflict', 'youVoted', 'win', 'lose'] as const) lens(j[k], 100, `JURORS.${f}.${k}`);
  j.grudge.forEach((s, i) => !s.includes('{grudge}') && err(`JURORS.${f}.grudge[${i}] missing {grudge}`));
  j.conflict.forEach((s, i) => !s.includes('{thing}') && err(`JURORS.${f}.conflict[${i}] missing {thing}`));
  j.youVoted.forEach((s, i) => !s.includes('{vote}') && err(`JURORS.${f}.youVoted[${i}] missing {vote}`));
  const vote = [...j.guilty, ...j.not_guilty];
  const withCase = vote.filter((s) => /\{(P|D|thing)\}/.test(s)).length;
  const share = withCase / vote.length;
  if (share < 0.3) warn(`JURORS.${f}: only ${Math.round(share * 100)}% of vote lines reference the case`);
  dupes(vote, `JURORS.${f}`);
}
min('REACTION_GENERIC', C.REACTION_GENERIC.length, 10);

// ------------------------------------------------------------------ SENTENCES
perCat(C.SENTENCES, 6, 'SENTENCES');
min('SENTENCES_ANY', C.SENTENCES_ANY.length, 14);
min('SENTENCES_FRIVOLOUS', C.SENTENCES_FRIVOLOUS.length, 8);
min('SENTENCES_CONTEMPT', C.SENTENCES_CONTEMPT.length, 8);
const allSentences = [
  ...CATEGORIES.flatMap((c) => C.SENTENCES[c].map((s, i) => ({ s, label: `SENTENCES.${c}[${i}]` }))),
  ...C.SENTENCES_ANY.map((s, i) => ({ s, label: `SENTENCES_ANY[${i}]` })),
  ...C.SENTENCES_FRIVOLOUS.map((s, i) => ({ s, label: `SENTENCES_FRIVOLOUS[${i}]` })),
  ...C.SENTENCES_CONTEMPT.map((s, i) => ({ s, label: `SENTENCES_CONTEMPT[${i}]` })),
  ...C.BACKFIRES.filter((b) => b.sentence).map((b, i) => ({ s: b.sentence!, label: `BACKFIRES.sentence[${i}]` })),
];
for (const { s, label } of allSentences) {
  if (s.text.length > 150) err(`${label} text too long (${s.text.length})`);
  const sw = words(s.short);
  if (sw < 2 || sw > 5) err(`${label} short should be 2-5 words (got ${sw}): "${s.short}"`);
  if (!['tiny', 'small', 'medium'].includes(s.effort)) err(`${label} bad effort`);
  if (/\{\w+\}/.test(s.short)) err(`${label} short should not contain vars`);
}
for (const [k, arr] of Object.entries(C.SENTENCES)) dupes(arr.map((s) => s.text), `SENTENCES.${k}`);
const effortCounts = { tiny: 0, small: 0, medium: 0 };
for (const { s } of allSentences) effortCounts[s.effort]++;

// ------------------------------------------------------------------ MITIGATION
min('MITIGATION_GENERIC', C.MITIGATION_GENERIC.length, 16);
perFriend(C.MITIGATION, 5, 'MITIGATION');
min('MITIGATION_YOU', C.MITIGATION_YOU.length, 10);

// ------------------------------------------------------------------ JUDGE / BAILIFF
const judgeSoft = new Set(['appealOpen', 'appealUpheld', 'appealOverturned', 'appealReduced', 'appealBackfire', 'snackBreak', 'lapse', 'declinePetty']);
const judgeKeys: (keyof typeof C.JUDGE)[] = [
  'open', 'readCharge', 'askPlea', 'guilty', 'not_guilty', 'sentenceIntro', 'mitigationIntro', 'recess', 'served', 'frivolous',
  'appealOpen', 'appealUpheld', 'appealOverturned', 'appealReduced', 'appealBackfire', 'lapse', 'snackBreak', 'declinePetty', 'pressSustained', 'pressOverruled',
];
for (const k of judgeKeys) min(`JUDGE.${k}`, C.JUDGE[k]?.length ?? 0, judgeSoft.has(k) ? 3 : 5);
for (const k of Object.keys(C.JUDGE)) if (!judgeKeys.includes(k as any)) warn(`JUDGE has unexpected key ${k}`);
for (const k of ['allRise', 'servePapers', 'order', 'nextCase'] as const) min(`BAILIFF.${k}`, C.BAILIFF[k].length, 5);
// Judge guilty lines should use {n} sensibly; readCharge should name the case
C.JUDGE.readCharge.forEach((s, i) => !s.includes('{title}') && err(`JUDGE.readCharge[${i}] missing {title}`));
C.JUDGE.declinePetty.forEach((s, i) => s.length < 40 && warn(`JUDGE.declinePetty[${i}] very short`));
C.BAILIFF.servePapers.forEach((s, i) => !s.includes('{P}') && err(`BAILIFF.servePapers[${i}] missing {P}`));

// ------------------------------------------------------------------ APPEALS
perCat(C.APPEAL_GROUNDS, 5, 'APPEAL_GROUNDS');
for (const c of CATEGORIES) lens(C.APPEAL_GROUNDS[c], 70, `APPEAL_GROUNDS.${c}`);
min('BACKFIRES', C.BACKFIRES.length, 9);
for (const kind of ['doubled', 'contempt', 'crossclaim'] as const) min(`BACKFIRES kind ${kind}`, C.BACKFIRES.filter((b) => b.kind === kind).length, 3);
min('BACKFIRES with sentence', C.BACKFIRES.filter((b) => b.sentence).length, 1);
C.BACKFIRES.forEach((b, i) => {
  const hw = words(b.headline);
  if (hw < 3 || hw > 6) err(`BACKFIRES[${i}] headline should be 3-6 words (got ${hw}): "${b.headline}"`);
  if (b.text.length > 200) warn(`BACKFIRES[${i}] text long (${b.text.length})`);
  const sentences = b.text.split(/(?<=[.!?])\s+/).length;
  if (sentences > 4) warn(`BACKFIRES[${i}] text has ${sentences} sentences`);
});

// ------------------------------------------------------------------ FRIEND-VOICE BANKS
for (const f of FRIEND_IDS) {
  const [gentle, firmer, dramatic] = C.NAGS[f];
  min(`NAGS.${f}.gentle`, gentle.length, 3);
  min(`NAGS.${f}.firmer`, firmer.length, 3);
  min(`NAGS.${f}.dramatic`, dramatic.length, 3);
  [...gentle, ...firmer, ...dramatic].forEach((s, i) => !s.includes('{sentence}') && err(`NAGS.${f}[${i}] missing {sentence}`));
  C.SERVE_OPENERS[f].forEach((s, i) => !s.includes('{sentence}') && err(`SERVE_OPENERS.${f}[${i}] missing {sentence}`));
  C.NEW_CASE_OPENERS[f].forEach((s, i) => !/\{(title|thing)\}/.test(s) && err(`NEW_CASE_OPENERS.${f}[${i}] missing {title}/{thing}`));
  C.GRUDGE_ABOUT_VOTE[f].forEach((s, i) => !s.includes('{vote}') && err(`GRUDGE_ABOUT_VOTE.${f}[${i}] missing {vote}`));
  const whoShare = C.GRUDGE_ABOUT_VOTE[f].filter((s) => s.includes('{who}')).length;
  if (whoShare < 1) warn(`GRUDGE_ABOUT_VOTE.${f}: no line uses {who}`);
}
perFriend(C.SERVED_REACTIONS, 3, 'SERVED_REACTIONS');
perFriend(C.SERVE_OPENERS, 3, 'SERVE_OPENERS');
perFriend(C.NEW_CASE_OPENERS, 3, 'NEW_CASE_OPENERS');
perFriend(C.GRUDGE_ABOUT_VOTE, 3, 'GRUDGE_ABOUT_VOTE');
min('PROOF_CAPTIONS', C.PROOF_CAPTIONS.length, 10);

// ------------------------------------------------------------------ RAP SHEET BANKS
perCat(C.EPITHETS, 3, 'EPITHETS');
const insightKeys: InsightKey[] = [
  ...CATEGORIES.map((c) => `top:${c}` as InsightKey),
  'clean', 'unserved', 'allServed', 'appealsWon', 'appealsLost', 'backfired', 'harshJuror', 'softJuror', 'serialPlaintiff', 'grudges', 'favourite', 'rival', 'newbie',
];
for (const k of insightKeys) {
  const arr = C.INSIGHTS[k];
  if (!arr) { err(`INSIGHTS missing key ${k}`); continue; }
  min(`INSIGHTS.${k}`, arr.length, 3);
  const needN = k.startsWith('top:') || ['unserved', 'appealsWon', 'appealsLost', 'backfired', 'serialPlaintiff', 'grudges'].includes(k);
  const needWho = k === 'favourite' || k === 'rival';
  arr.forEach((s, i) => {
    if (needN && !s.includes('{n}')) err(`INSIGHTS.${k}[${i}] missing {n}`);
    if (needWho && !s.includes('{who}')) err(`INSIGHTS.${k}[${i}] missing {who}`);
  });
}
for (const k of Object.keys(C.INSIGHTS)) if (!insightKeys.includes(k as InsightKey)) err(`INSIGHTS has unexpected key ${k}`);
for (const f of FRIEND_IDS) {
  const p = C.PROFILES[f];
  if (!p?.headline) err(`PROFILES.${f}.headline missing`);
  if (!p || p.bullets.length !== 3) err(`PROFILES.${f} needs exactly 3 bullets`);
  if (p && p.headline.length > 70) warn(`PROFILES.${f}.headline long (${p.headline.length})`);
  p?.bullets.forEach((b) => b.length > 60 && warn(`PROFILES.${f} bullet long (${b.length}): ${b}`));
}
min('TICKER', C.TICKER.length, 16);
for (const k of ['filedAgainstYou', 'verdictOnOthers', 'servedByNpc', 'appealedNpc', 'youServed', 'grudgeBorn', 'forgiven'] as const) min(`FEED.${k}`, C.FEED[k].length, 4);

// ------------------------------------------------------------------ VOICE RULES
// Kit speaks in lowercase only (outside {vars}).
const kitBanks: { label: string; lines: string[] }[] = [
  { label: 'DEFENSE_FLAVOR.kit', lines: [...C.DEFENSE_FLAVOR.kit.pre, ...C.DEFENSE_FLAVOR.kit.post] },
  { label: 'PLEA_GUILTY.kit', lines: C.PLEA_GUILTY.kit },
  { label: 'PLEA_NO_CONTEST.kit', lines: C.PLEA_NO_CONTEST.kit },
  { label: 'PLAINTIFF_STATEMENTS.kit', lines: C.PLAINTIFF_STATEMENTS.kit },
  { label: 'JURORS.kit', lines: Object.values(C.JURORS.kit).flat() as string[] },
  { label: 'NAGS.kit', lines: C.NAGS.kit.flat() },
  { label: 'SERVED_REACTIONS.kit', lines: C.SERVED_REACTIONS.kit },
  { label: 'SERVE_OPENERS.kit', lines: C.SERVE_OPENERS.kit },
  { label: 'NEW_CASE_OPENERS.kit', lines: C.NEW_CASE_OPENERS.kit },
  { label: 'GRUDGE_ABOUT_VOTE.kit', lines: C.GRUDGE_ABOUT_VOTE.kit },
];
for (const { label, lines } of kitBanks) {
  for (const s of lines) if (/[A-Z]/.test(s.replace(/\{\w+\}/g, '').replace(/'\{\w+\}'/g, ''))) err(`Kit must be lowercase: ${label}: "${s}"`);
}
// Otis keeps it to a handful of words.
const otisBanks: { label: string; lines: string[] }[] = [
  { label: 'DEFENSE_FLAVOR.otis', lines: [...C.DEFENSE_FLAVOR.otis.pre, ...C.DEFENSE_FLAVOR.otis.post] },
  { label: 'PLEA_GUILTY.otis', lines: C.PLEA_GUILTY.otis },
  { label: 'PLEA_NO_CONTEST.otis', lines: C.PLEA_NO_CONTEST.otis },
  { label: 'PLAINTIFF_STATEMENTS.otis', lines: C.PLAINTIFF_STATEMENTS.otis },
  { label: 'JURORS.otis', lines: Object.values(C.JURORS.otis).flat() as string[] },
  { label: 'NAGS.otis', lines: C.NAGS.otis.flat() },
  { label: 'SERVED_REACTIONS.otis', lines: C.SERVED_REACTIONS.otis },
  { label: 'SERVE_OPENERS.otis', lines: C.SERVE_OPENERS.otis },
  { label: 'NEW_CASE_OPENERS.otis', lines: C.NEW_CASE_OPENERS.otis },
  { label: 'GRUDGE_ABOUT_VOTE.otis', lines: C.GRUDGE_ABOUT_VOTE.otis },
];
for (const { label, lines } of otisBanks) for (const s of lines) if (words(s) > 5) err(`Otis too wordy (${words(s)}): ${label}: "${s}"`);
// Distinct voice markers (soft checks, warnings only).
const markerChecks: [string, RegExp, string[]][] = [
  ['mags', /for the record|ledger|noted|precedent|exhibit|entered|page \d+/i, Object.values(C.JURORS.mags).flat() as string[]],
  ['tobe', /actually|footnote|timestamp|define|source|technically|accuracy|correction|per |words matter|\d+/i, Object.values(C.JURORS.tobe).flat() as string[]],
  ['juno', /sorry|please|bless|oh no|aww/i, Object.values(C.JURORS.juno).flat() as string[]],
  ['nads', /in my defence|honestly|sorry|on my way|late|minutes|same|been there/i, Object.values(C.JURORS.nads).flat() as string[]],
  ['pri', /room|receipt|screenshot|group chat|saved/i, Object.values(C.JURORS.pri).flat() as string[]],
  ['roz', /[A-Z]{3,}|act |curtain|ovation|stage|plot|encore|drama/, Object.values(C.JURORS.roz).flat() as string[]],
];
for (const [f, re, lines] of markerChecks) {
  const hit = lines.filter((s) => re.test(s)).length / lines.length;
  if (hit < 0.6) warn(`voice marker coverage low for ${f}: ${Math.round(hit * 100)}%`);
}

// ------------------------------------------------------------------ duplicates across big banks (soft)
dupes(C.TICKER, 'TICKER');
dupes(C.USER_DEFENSE_CHIPS, 'USER_DEFENSE_CHIPS');
dupes(C.PROOF_CAPTIONS, 'PROOF_CAPTIONS');
dupes(C.MITIGATION_GENERIC, 'MITIGATION_GENERIC');

// ------------------------------------------------------------------ summary
const bank = (label: string, n: number) => `  ${label.padEnd(26)} ${n}`;
const flat = (rec: Record<string, string[]>) => Object.values(rec).reduce((a, b) => a + b.length, 0);
const jurorTotal = FRIEND_IDS.reduce((a, f) => a + Object.values(C.JURORS[f]).reduce((x, y) => x + (y as string[]).length, 0), 0);
const lines = [
  'PETTIFOG CONTENT SUMMARY',
  bank('crimes', C.CRIMES.length),
  bank('not-guilty defenses', flat(C.DEFENSE_NOT_GUILTY)),
  bank('press crack/double/zinger', flat(C.PRESS_CRACK) + flat(C.PRESS_DOUBLE) + flat(C.PRESS_ZINGER)),
  bank('defense flavor', FRIEND_IDS.reduce((a, f) => a + C.DEFENSE_FLAVOR[f].pre.length + C.DEFENSE_FLAVOR[f].post.length, 0)),
  bank('pleas (guilty+nc)', flat(C.PLEA_GUILTY) + flat(C.PLEA_NO_CONTEST)),
  bank('plaintiff statements', flat(C.PLAINTIFF_STATEMENTS)),
  bank('user chips / plea lines', C.USER_DEFENSE_CHIPS.length + flat(C.USER_PLEA_LINES)),
  bank('juror lines', jurorTotal),
  bank('sentences (all)', allSentences.length),
  bank('  effort tiny/small/medium', 0).replace(/ 0$/, ` ${effortCounts.tiny}/${effortCounts.small}/${effortCounts.medium}`),
  bank('mitigation', C.MITIGATION_GENERIC.length + flat(C.MITIGATION) + C.MITIGATION_YOU.length),
  bank('judge lines', Object.values(C.JUDGE).reduce((a, b) => a + b.length, 0)),
  bank('bailiff lines', Object.values(C.BAILIFF).reduce((a, b) => a + b.length, 0)),
  bank('appeal grounds / backfires', flat(C.APPEAL_GROUNDS) + C.BACKFIRES.length),
  bank('nags', FRIEND_IDS.reduce((a, f) => a + C.NAGS[f].flat().length, 0)),
  bank('served/serve/new/grudge-vote', flat(C.SERVED_REACTIONS) + flat(C.SERVE_OPENERS) + flat(C.NEW_CASE_OPENERS) + flat(C.GRUDGE_ABOUT_VOTE)),
  bank('epithets / insights', flat(C.EPITHETS) + Object.values(C.INSIGHTS).reduce((a, b) => a + b.length, 0)),
  bank('ticker / feed', C.TICKER.length + Object.values(C.FEED).reduce((a, b) => a + b.length, 0)),
  bank('TOTAL strings', entries.length),
];
const shortShare = entries.filter((e) => e.text.length <= 90).length / entries.length;
lines.push(`  ${'lines <= 90 chars'.padEnd(26)} ${Math.round(shortShare * 100)}%`);
console.log(lines.join('\n'));
if (warnings.length) {
  console.log(`\n${warnings.length} warning(s):`);
  warnings.slice(0, 60).forEach((w) => console.log('  ! ' + w));
}
if (errors.length) {
  console.log(`\n${errors.length} ERROR(S):`);
  errors.slice(0, 200).forEach((e) => console.log('  X ' + e));
  process.exit(1);
}
console.log('\nOK: all content checks passed.');
