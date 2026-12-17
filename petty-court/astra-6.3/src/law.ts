import { ids, names } from './Faces'

export const crimes = [
  {
    title: 'Grand theft fries',
    desc: '“I’m not hungry” and other lies',
    proof: 'Said “just one” and took a fistful.',
    excuse: 'They were stuck together. Legally, that’s one fry.',
    order: 'Return five fries, one at a time, with a sincere little bow.',
    action: 'Return a fry',
    item: 'fries',
    thanks: 'These are cold. I accept.',
    count: 5,
    yes: [
      'There’s ketchup on the witness.',
      'A fist is not a unit of potato.',
      'My fries went missing too. Same hand.',
    ],
    no: ['If they touch, they’re a single entity.', 'Were the fries clearly labelled?'],
  },
  {
    title: '“On my way” fraud',
    desc: 'Still in the shower',
    proof: 'I heard the shampoo bottle hit the floor during “I’m outside.”',
    excuse: 'I was on my way. To the towel.',
    order: 'Set four alarms. Name every single one “LEAVE NOW”.',
    action: 'Set alarm',
    item: 'alarms',
    thanks: 'See you at 7. So, 8.',
    count: 4,
    yes: ['The alibi is soaking wet.', 'I’ve been outside since Tuesday.', 'Their ETA has an ETA.'],
    no: ['Time is a social construct.', 'At least they were moving.'],
  },
  {
    title: 'Charger kidnapping',
    desc: 'Borrowed it in March',
    proof: 'My charger has its own drawer at their place.',
    excuse: 'It’s been here six months. It gets a vote.',
    order: 'Hand-crank the battery back to 100%. No breaks at 99.',
    action: 'Crank it',
    item: 'charges',
    thanks: 'Finally. My phone can see daylight.',
    count: 5,
    yes: [
      'There was a goodbye party for the cable.',
      'My battery died reading this.',
      'Return the cord. Cut the cord.',
    ],
    no: ['Has anyone asked the charger?', 'It seems happy there.'],
  },
  {
    title: 'Streaming treason',
    desc: 'Watched ahead without you',
    proof: 'We stopped at episode 3. Netflix is asking if we enjoyed the finale.',
    excuse: 'Autoplay did it. I was just in the room.',
    order: 'Rewind four episodes and rehearse looking surprised.',
    action: 'Rewind',
    item: 'episodes',
    thanks: 'Wait until you see the twist. Again.',
    count: 4,
    yes: [
      'Even the recap is a spoiler.',
      'I see a second blanket. Accomplice?',
      'Eight hours is a long blink.',
    ],
    no: ['Blame the algorithm.', 'Autoplay is a very small deadline.'],
  },
  {
    title: 'Felony ghosting',
    desc: 'Read at 2:04. Silence ever since.',
    proof: 'Left me on read for nine days. Sent me six reels.',
    excuse: 'I replied in my head. Check your thoughts.',
    order: 'Send three very small signs of life to the group chat.',
    action: 'Send a ping',
    item: 'pings',
    thanks: 'Seen just now.',
    count: 3,
    yes: ['A reel is not a reply.', 'I have seen faster glaciers.', 'Typing dots for nine days?'],
    no: ['A funny video says a thousand words.', 'I too am a mental texter.'],
  },
  {
    title: 'Aux cord abuse',
    desc: 'One song. Infinite times.',
    proof: 'The GPS started singing along.',
    excuse: 'The third chorus hits different on lap eight.',
    order: 'Give up the aux for five songs. Even the remixes.',
    action: 'Skip your turn',
    item: 'skips',
    thanks: 'Putting on my 18-minute live version.',
    count: 5,
    yes: ['I can hear this case.', 'The speakers have filed separately.', 'My ears are in witness protection.'],
    no: ['The bridge IS excellent.', 'Play it once more for evidence.'],
  },
  {
    title: 'Blanket burglary',
    desc: 'All duvet, zero remorse',
    proof: 'Woke up wearing one corner like a tiny hat.',
    excuse: 'I was asleep. Take it up with night me.',
    order: 'Tuck in all four corners. Make a human burrito.',
    action: 'Tuck a corner',
    item: 'corners',
    thanks: 'Toastier already.',
    count: 4,
    yes: ['My toes remember that night.', 'An aggressive tuck.', 'Look at that perfect cocoon.'],
    no: ['Night court has jurisdiction.', 'Was a duvet treaty signed?'],
  },
  {
    title: 'Coupon conspiracy',
    desc: 'Forgot to split the discount',
    proof: 'We split the bill. The promo code went home with one person.',
    excuse: 'It said “just for you”. That’s me.',
    order: 'Issue three coupons for one extremely specific compliment.',
    action: 'Issue coupon',
    item: 'coupons',
    thanks: 'Your elbows ARE symmetrical.',
    count: 3,
    yes: ['That’s not how percentages work.', 'I ran the numbers. Twice.', 'The math has left the chat.'],
    no: ['Fine print is fine print.', 'I respect the hustle.'],
  },
  {
    title: 'General tomfoolery',
    desc: 'Something else? Write it up.',
    proof: 'Brought a ukulele to a silent retreat.',
    excuse: 'In my defense, it was a bit.',
    order: 'Take three increasingly dramatic apology bows.',
    action: 'Take a bow',
    item: 'bows',
    thanks: 'I accept the apology. Take an encore.',
    count: 3,
    yes: [
      'A shocking amount of nonsense.',
      'I move to have this made into a musical.',
      'I thought we agreed on no more bits.',
    ],
    no: ['If this is illegal, arrest us all.', 'Feels like a misunderstanding.'],
  },
]
export const bios = [
  'Somehow both the victim and the problem.',
  'Reads the tiny print. Eats the big fries.',
  'Has a playlist for every emergency.',
  'Keeps screenshots in alphabetical order.',
  'Spreadsheet enthusiast. Pays in exact change.',
  'Self-appointed mayor of the group chat.',
  'Thinks every rule is a fun little dare.',
  'Forgives everyone. Except the mailman.',
  'Speaks softly. Carries a six-page receipt.',
]
export const labels = [
  'Local menace',
  'Loophole artist',
  'Chaos DJ',
  'Receipt queen',
  'Bean counter',
  'Drama king',
  'Bad influence',
  'Soft touch',
  'Silent witness',
]
const voices = [
  ['Objection. Vibes.', 'I was here for the snacks.'],
  ['I know that trick. I invented it.', 'Technically legal. My favorite kind.'],
  ['That sounded sketchy in B minor.', 'I’d put that defense on repeat.'],
  ['I have the receipts. And backups.', 'I checked. The dates don’t line up.'],
  ['That’s a 98% match in my sheet.', 'The math checks out. Barely.'],
  ['As mayor, I demand justice!', 'A beautiful speech. I wept.'],
  ['Even I wouldn’t do that. Twice.', 'Very funny. Let them cook.'],
  ['I’m so sorry. I have to.', 'I believe in second breakfasts. And chances.'],
  ['Page 3. Paragraph 2. Yikes.', 'No footnotes. No conviction.'],
]
export type Line = { color: string; points: string }
export type Evidence = { note?: string; drawing?: Line[]; photo?: string }
export type Vote = { id: number; guilty: boolean; line: string }
export type Suit = {
  id: number
  by: number
  who: number
  what: number
  at: number
  proof: Evidence
  manual: boolean
  plea?: string
  admit?: boolean
  votes: Vote[]
  reactions: string[]
  read?: boolean
  sealed?: boolean
  appeal?: 'doubled' | 'won'
  served?: number
  done?: boolean
  cleared?: boolean
}
export type State = {
  cases: Suit[]
  quiet: boolean
  peace: boolean
  blocked: number[]
  serial: number
  last: number
}
export const tally = (c: Suit) => c.votes.filter((v) => v.guilty).length
export const guilty = (c: Suit) => tally(c) >= 3 && c.appeal !== 'won'
export const stage = (c: Suit) =>
  c.cleared
    ? 'Truce'
    : c.read
      ? c.done
        ? 'Served'
        : c.appeal === 'won'
          ? 'Overturned'
          : guilty(c)
            ? 'To serve'
            : 'Acquitted'
      : !c.plea
        ? c.who === 0
          ? 'Your plea'
          : c.manual
            ? 'Plea needed'
            : 'New case'
        : c.votes.length === 5
          ? 'Verdict ready'
          : c.votes.length === 4 && (c.manual || (c.who !== 0 && c.by !== 0))
            ? 'Your vote'
            : 'In session'
export const number = (id: number) => '#' + String(id).padStart(3, '0')
export const order = (c: Suit) =>
  (c.appeal === 'doubled' ? 'Double duty! Twice through. ' : '') + crimes[c.what].order
export const goal = (c: Suit) => crimes[c.what].count * (c.appeal === 'doubled' ? 2 : 1)
export const rivals = (cases: Suit[], id: number) =>
  ids
    .filter((i) => i !== id)
    .map((i) => ({ i, n: cases.filter((c) => !c.cleared && c.by === id && c.who === i).length }))
    .sort((a, b) => b.n - a.n)
export const available = (s: State, id: number) =>
  !s.blocked.includes(id) &&
  !s.cases.some(
    (c) =>
      !c.cleared &&
      c.who === id &&
      c.by === 0 &&
      (!c.read || (guilty(c) && !c.done) || c.at > Date.now() - 120000),
  )
export function makeCase(
  id: number,
  by: number,
  who: number,
  what: number,
  proof: Evidence = {},
  manual = false,
): Suit {
  return { id, at: Date.now(), by, who, what, proof, manual, votes: [], reactions: [] }
}
// Stable per ballot, so leaving a hearing never rerolls the jury.
export function nextVote(c: Suit, history: Suit[]): Vote {
  const k = c.votes.length
  const pool = ids.filter((i) => i && ![c.who, c.by].includes(i) && !c.votes.some((v) => v.id === i))
  const id = pool[(c.id + 2 * k + c.what) % pool.length]
  const past = history.find((p) => p.id !== c.id && !p.cleared && p.by === c.who && p.who === id)
  const debt = history.find((p) => p.id !== c.id && !p.cleared && p.by === id && p.who === c.who)
  const snub = history.find(
    (p) => p.read && p.who === id && !p.cleared && p.votes.some((v) => v.id === c.who && v.guilty),
  )
  const score = (id * 39 + c.id * 47 + k * 37 + c.what * 13) % 100
  const conviction =
    [55, 42, 55, 76, 65, 66, 36, 38, 68][id] +
    (c.admit ? 27 : 0) +
    (past || debt ? 12 : 0) +
    (snub && !past && !debt ? 6 : 0)
  const guilty = score < conviction
  const crime = crimes[c.what]
  const lines = guilty ? crime.yes : crime.no
  let line = k % 2 === 0 ? lines[(c.id + k / 2) % lines.length] : voices[id][guilty ? 0 : 1]
  if (past && k % 2) line = `Remember case ${number(past.id)}, ${names[c.who]}? I do.`
  else if (debt && k === 2) line = `This takes me back to ${number(debt.id)}. Still processing.`
  else if (snub && c.who === 0 && k === 1 && !past)
    line = `You voted me guilty on ${number(snub.id)}. Just saying.`
  if (c.votes.some((v) => v.line === line)) line = voices[id][guilty ? 0 : 1]
  return { id, guilty, line }
}
export function initial(): State {
  const cases: Suit[] = []
  for (let k = 0; k < 18; k++) {
    const who = [5, 4, 6, 2, 1, 8, 3, 7, 0, 1, 4, 8, 3, 6, 7, 2, 0, 5][k]
    const by = [2, 6, 4, 5, 3, 7, 1, 8, 1, 3, 2, 7, 1, 4, 5, 6, 3, 2][k]
    const c = makeCase(108 + k, by, who, (k * 5 + 3) % 8)
    c.at -= (19 - k) * 86400000
    c.plea = crimes[c.what].excuse
    while (c.votes.length < 5) c.votes.push(nextVote(c, cases))
    c.read = true
    c.done = guilty(c)
    cases.unshift(c)
  }
  const old = makeCase(126, 7, 0, 3)
  old.at -= 86400000
  old.plea = 'I did it. I’d like a tiny bit of mercy.'
  old.admit = true
  while (old.votes.length < 5) old.votes.push(nextVote(old, cases))

  old.read = true
  cases.unshift(old)
  const a = makeCase(127, 8, 6, 4),
    b = makeCase(128, 5, 2, 2),
    d = makeCase(129, 3, 0, 1)
  for (const c of [a, b]) {
    c.plea = crimes[c.what].excuse
    while (c.votes.length < (c === b ? 4 : 2)) c.votes.push(nextVote(c, cases))
  }
  cases.unshift(d, b, a)
  return { cases, serial: 129, quiet: false, peace: false, blocked: [], last: Date.now() }
}

export function newDispute(s: State) {
  const active = s.cases.filter((p) => !p.cleared && !p.read && p.by !== 0 && p.who !== 0)
  if (active.length > 1) return s
  const pool = ids.filter((i) => i && !s.blocked.includes(i) && !active.some((p) => p.who === i))
  if (!pool.length) return s
  const who = pool[(s.serial * 17 + 3) % pool.length]
  const accusers = ids.filter((i) => i && !s.blocked.includes(i) && i !== who)
  if (!accusers.length) return s
  const prior = s.cases.find((p) => p.read && p.by === who && accusers.includes(p.who))
  const by = prior && s.serial % 2 === 0 ? prior.who : accusers[(s.serial * 23) % accusers.length]
  const what = (s.serial * 3 + by) % crimes.length
  const dispute = makeCase(s.serial + 1, by, who, what)
  dispute.plea = crimes[what].excuse
  return { ...s, serial: dispute.id, cases: [dispute, ...s.cases] }
}
