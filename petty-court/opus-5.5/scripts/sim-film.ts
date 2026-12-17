// bun scripts/sim-film.ts — runs the film's case through the engine headlessly and prints what happens.
import { createWorld, FILM_PACE, fileCase, revealVerdict, sentenceWheel, setPace, tally, tick, NORMAL_PACE } from '../src/engine/world';
import { summarize } from '../src/engine/record';

const seed = Number(process.argv[2] ?? 20261217);
const film = process.argv[3] !== 'normal';
setPace(film ? FILM_PACE : NORMAL_PACE);
const t0 = 1_800_000_000_000;
const w = createWorld(t0, seed);
const c = fileCase(w, { plaintiff: 'you', defendant: 'marisol', crimeId: 'fries', evidence: { kind: 'drawing', strokes: [], w: 390, h: 260, text: 'She said "just one". There were fifteen.' } }, t0 + 15000);
for (const m of c.messages.sort((a, b) => a.at - b.at)) console.log(String(m.at).padStart(6), m.from.padEnd(8), m.kind.padEnd(8), m.vote ?? '', m.text);
console.log('jurors', c.jurors, 'tally', tally(c), 'doneAt', c.votesDoneAt);
const wh = sentenceWheel(w, c);
console.log('wheel', wh.options.map((o) => o.short), 'land', wh.land, wh.options[wh.land].text);
tick(w, t0 + 15000 + (c.votesDoneAt ?? 0) + 10, t0);
revealVerdict(w, c.id, t0 + 40000);
console.log('verdict', c.verdict, c.sentence?.text);
let ev = tick(w, t0 + 40000 + 11000, t0 + 40000);
console.log('events', ev, c.sentence?.proofEvidence);
const s = summarize(w, 'marisol');
console.log('marisol record', s.title, '|', s.titleNote, '|', s.style, '|', s.judgeNote, s.convicted, s.acquitted, s.filed);
console.log('beef', s.beefOut, s.beefIn);
