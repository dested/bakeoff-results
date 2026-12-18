// RIM RIOT — announcer lines. key -> array of alternates { text, ph } (one is picked at random).
// `text` is what the HUD may print; `ph` is the hand-tuned phoneme string for the formant synth (voice.js):
// ARPAbet-style symbols, a digit after a vowel marks stress (1 primary, 2 secondary), ':' lengthens,
// '|' is a tiny phrase break, ',' a real pause. Optional: pitch (base Hz multiplier), speed, end ('fall'|'rise'|'flat').
// All wording is original to RIM RIOT and gender-neutral.
export const LINES = {
  tipoff: [
    { text: "Let's riot!", ph: 'L EH1 T S | R AY1: AX T' },
    { text: 'Riot time!', ph: 'R AY1 AX T | T AY1: M' },
    { text: 'Tip it up!', ph: 'T IH1 P IH T | AH1: P' },
  ],
  dunk: [
    { text: 'Slammed home!', ph: 'S L AE1: M D | HH OW1: M' },
    { text: 'Thrown down!', ph: 'TH R OW1 N | D AW1: N' },
    { text: 'Hammered!', ph: 'HH AE1: M ER D' },
  ],
  dunkBig: [
    { text: 'Bent the rim!', ph: 'B EH1 N T DH AX | R IH1: M', pitch: 1.06 },
    { text: 'Sky high!', ph: 'S K AY1: | HH AY1: :', pitch: 1.1, end: 'rise' },
    { text: 'Rim wrecker!', ph: 'R IH1: M | R EH1 K ER', pitch: 1.06 },
  ],
  oop: [
    { text: 'Special delivery!', ph: 'S P EH1 SH AX L | D IH L IH1 V ER IY' },
    { text: 'Air mail!', ph: 'EH1: R | M EY1: L' },
  ],
  three: [
    { text: 'From way out!', ph: 'F R AH M | W EY1: | AW1: T' },
    { text: 'Long range!', ph: 'L AO1: NG | R EY1: N JH' },
    { text: 'Three ball!', ph: 'TH R IY1: | B AO1: L' },
  ],
  threeDeep: [
    { text: 'From the parking lot!', ph: 'F R AH M DH AX | P AA1: R K IH NG | L AA1: T' },
    { text: 'From another zip code!', ph: 'F R AH M AX N AH1 DH ER | Z IH1 P | K OW1: D' },
  ],
  swish: [
    { text: 'Nothing but string!', ph: 'N AH1 TH IH NG | B AH T | S T R IH1: NG' },
    { text: 'Clean through!', ph: 'K L IY1: N | TH R UW1:' },
  ],
  block: [
    { text: 'Denied!', ph: 'D IH N AY1: : D', pitch: 1.05 },
    { text: 'Not in here!', ph: 'N AA1: T | IH N | HH IY1: R' },
    { text: 'Sent back!', ph: 'S EH1 N T | B AE1: K' },
  ],
  steal: [
    { text: 'Picked clean!', ph: 'P IH1 K T | K L IY1: N' },
    { text: 'Swiped!', ph: 'S W AY1: P T' },
    { text: 'Stolen!', ph: 'S T OW1: L AX N' },
  ],
  shove: [
    { text: 'Flattened!', ph: 'F L AE1: T AX N D' },
    { text: 'Bulldozed!', ph: 'B UH1 L D OW2: Z D' },
  ],
  spark: [
    { text: 'Sparking up!', ph: 'S P AA1 R K IH NG | AH1: P', end: 'rise' },
    { text: 'Sparks are flying!', ph: 'S P AA1 R K S AA R | F L AY1: IH NG' },
  ],
  fire: [
    { text: 'Ablaze!', ph: 'AX B L EY1: : Z', pitch: 1.1 },
    { text: 'Full blaze!', ph: 'F UH1 L | B L EY1: : Z', pitch: 1.08 },
  ],
  fireOut: [
    { text: 'Doused!', ph: 'D AW1: S T', pitch: 0.94 },
    { text: 'Flame out!', ph: 'F L EY1 M | AW1: T', pitch: 0.94 },
  ],
  buzzer: [
    { text: 'At the horn!', ph: 'AE T DH AX | HH AO1: R N' },
    { text: 'Beat the horn!', ph: 'B IY1 T DH AX | HH AO1: R N' },
  ],
  goaltend: [{ text: 'Goaltending!', ph: 'G OW1: L T EH2 N D IH NG' }],
  shotclock: [{ text: 'Shot clock!', ph: 'SH AA1 T | K L AA1: K', pitch: 0.96 }],
  lead: [
    { text: 'Lead change!', ph: 'L IY1: D | CH EY1: N JH' },
    { text: 'New leader!', ph: 'N UW1: | L IY1 D ER' },
  ],
  tie: [
    { text: 'All square!', ph: 'AO1: L | S K W EH1: R' },
    { text: 'Tie game!', ph: 'T AY1: | G EY1: M' },
  ],
  overtime: [
    { text: 'Overtime!', ph: 'OW1: V ER T AY2: M', pitch: 1.05 },
    { text: 'We need more time!', ph: 'W IY N IY1 D | M AO1: R | T AY1: M' },
  ],
  final: [
    { text: "That's the game!", ph: 'DH AE1 T S DH AX | G EY1: : M' },
    { text: "It's all over!", ph: 'IH T S AO1: L | OW1: V ER' },
  ],
  miss: [
    { text: 'Off the iron!', ph: 'AO1 F DH IY | AY1: ER N', pitch: 0.95 },
    { text: 'No good!', ph: 'N OW1: | G UH1: D', pitch: 0.94 },
    { text: 'Rattled out!', ph: 'R AE1 T AX L D | AW1: T', pitch: 0.95 },
  ],
  poster: [
    { text: 'Over the top!', ph: 'OW1 V ER DH AX | T AA1: P', pitch: 1.05 },
    { text: 'Put on a poster!', ph: 'P UH T AA N AX | P OW1: S T ER' },
  ],
  q1: [{ text: 'First quarter', ph: 'F ER1 S T | K W AO1 R T ER', pitch: 0.95, speed: 0.95 }],
  q2: [{ text: 'Second quarter', ph: 'S EH1 K AX N D | K W AO1 R T ER', pitch: 0.95, speed: 0.95 }],
  q3: [{ text: 'Third quarter', ph: 'TH ER1 D | K W AO1 R T ER', pitch: 0.95, speed: 0.95 }],
  q4: [{ text: 'Fourth quarter', ph: 'F AO1 R TH | K W AO1 R T ER', pitch: 0.95, speed: 0.95 }],
  halftime: [{ text: 'Halftime!', ph: 'HH AE1: F T AY2: M' }],
  rimriot: [{ text: 'Rim Riot!', ph: 'R IH1: M | R AY1: : AX T', pitch: 1.05 }],
  winner: [{ text: 'Winner!', ph: 'W IH1: N ER', pitch: 1.05 }],
  team_surge: [{ text: 'Volt City Surge', ph: 'V OW1 L T | S IH1 T IY | S ER1: JH' }],
  team_furnace: [{ text: 'Ember Heights Furnace', ph: 'EH1 M B ER | HH AY1 T S | F ER1: N AX S' }],
  team_riptide: [{ text: 'Port Meridian Riptide', ph: 'P AO1 R T | M ER IH1 D IY AX N | R IH1 P T AY2: D' }],
  team_yetis: [{ text: 'Frostfall Yetis', ph: 'F R AO1 S T F AO2 L | Y EH1: T IY Z' }],
  team_comets: [{ text: 'Nova Springs Comets', ph: 'N OW1 V AX | S P R IH1 NG Z | K AA1: M AX T S' }],
  team_stags: [{ text: 'Juniper Gulch Stags', ph: 'JH UW1 N IH P ER | G AH1 L CH | S T AE1: G Z' }],
};
