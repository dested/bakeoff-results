// Announcer line definitions: id -> display text + hand-written phonemes.
// Notation: see compile.ts ('!' = emphasis, '|' = word boundary, ',' = pause).

import { TEAMS } from '../../sim/teams';
import type { VoiceStyle } from './compile';

export interface LineDef {
  text: string;
  ph: string;
  style?: VoiceStyle;
}

const CALM: VoiceStyle = { emphSt: 4, accentSt: 2.5, final: 'fall', pitch: 112 };
const TEAM: VoiceStyle = { tempo: 1.08 };

export const LINE_DEFS: Record<string, LineDef> = {
  intro: { text: 'Welcome to Rimshakers!', ph: 'W EH1 L K AH0 M | T UW0 | R IH1 M | SH EY1! K ER0 Z' },
  title: { text: 'Rimshakers!', ph: 'R IH1! M | SH EY2 K ER0 Z' },
  league: { text: 'Overdrive Basketball League!', ph: 'OW1 V ER0 D R AY2 V , B AE1 S K AH0 T B AO2 L , L IY1! G', style: { tempo: 1.05 } },
  jumpball: { text: 'Jump ball!', ph: 'JH AH1 M P | B AO1! L' },
  winner: { text: 'Winner!', ph: 'W IH1! N ER0' },
  showtime: { text: "It's showtime!", ph: 'IH0 T S | SH OW1! T AY2 M' },
  tipoff: { text: 'Here we go!', ph: 'HH IY1 R | W IY0 | G OW1!' },

  dunk_1: { text: 'Slam city!', ph: 'S L AE1! M | S IH1 DX IY0' },
  dunk_2: { text: 'Sky hammer!', ph: 'S K AY1! | HH AE1 M ER0' },
  dunk_3: { text: 'Throw it down!', ph: 'TH R OW1 | IH0 T | D AW1! N' },
  dunk_4: { text: 'Rim rattler!', ph: 'R IH1! M | R AE1 T L ER0' },
  dunk_5: { text: 'Flushed!', ph: 'F L AH1! SH T' },
  dunk_6: { text: 'Oh my!', ph: 'OW1! | M AY1!' },
  dunk_7: { text: 'Posterized!', ph: 'P OW1! S T ER2 AY2 Z D' },
  dunk_8: { text: 'What a slam!', ph: 'W AH1 T | AH0 | S L AE1! M' },

  oop_1: { text: 'Air mail!', ph: 'EH1! R | M EY1 L' },
  oop_2: { text: 'Special delivery!', ph: 'S P EH1 SH AH0 L | D IH0 L IH1! V ER0 IY0' },

  three_1: { text: 'Splash!', ph: 'S P L AE1! SH' },
  three_2: { text: 'From way out!', ph: 'F R AH0 M | W EY1 | AW1! T' },
  three_3: { text: 'Long range!', ph: 'L AO1 NG | R EY1! N JH' },
  three_4: { text: 'Bang!', ph: 'B AE1! NG' },

  swish_1: { text: 'Nothing but net!', ph: 'N AH1 TH IH0 NG | B AH0 T | N EH1! T' },
  swish_2: { text: 'Count it!', ph: 'K AW1! N T | IH0 T' },
  layup_1: { text: 'Off the glass!', ph: 'AO1 F | DH AH0 | G L AE1! S' },

  miss_1: { text: 'Brick!', ph: 'B R IH1! K' },
  miss_2: { text: 'Clank!', ph: 'K L AE1! NG K' },
  miss_3: { text: 'Air ball!', ph: 'EH1 R | B AO1! L' },

  block_1: { text: 'Rejected!', ph: 'R IH0 JH EH1! K T IH0 D' },
  block_2: { text: 'Denied!', ph: 'D IH0 N AY1! D' },
  block_3: { text: 'Get that out of here!', ph: 'G EH1 T | DH AE1 T | AW1 T | AH0 V | HH IY1! R' },

  steal_1: { text: 'Pickpocket!', ph: 'P IH1! K P AA2 K AH0 T' },
  steal_2: { text: 'Stolen!', ph: 'S T OW1! L AH0 N' },

  shove_1: { text: 'Flattened!', ph: 'F L AE1! T AH0 N D' },
  shove_2: { text: 'Timber!', ph: 'T IH1! M B ER0' },

  warm_1: { text: 'Getting warm!', ph: 'G EH1 DX IH0 NG | W AO1! R M' },
  fire_1: { text: 'Red hot!', ph: 'R EH1 D | HH AA1! T' },
  fire_2: { text: 'Ignition!', ph: 'IH0 G N IH1! SH AH0 N' },
  fire_3: { text: 'Call the fire department!', ph: 'K AO1 L | DH AH0 | F AY1 ER0 | D IH0 P AA1! R T M AH0 N T' },
  firescore_1: { text: 'Too hot to handle!', ph: 'T UW1 | HH AA1! T , T UW0 | HH AE1 N D AH2 L' },
  fireout_1: { text: "Fire's out!", ph: 'F AY1 ER0 Z | AW1! T' },

  buzzer_1: { text: 'At the horn!', ph: 'AE1 T | DH AH0 | HH AO1! R N' },
  buzzer_2: { text: 'Beat the buzzer!', ph: 'B IY1 T | DH AH0 | B AH1! Z ER0' },
  goaltend: { text: 'Goaltending!', ph: 'G OW1! L | T EH1 N D IH0 NG' },
  shotclock: { text: 'Shot clock!', ph: 'SH AA1 T | K L AA1! K' },

  end_q1: { text: 'End of the first!', ph: 'EH1 N D | AH2 V | DH AH0 | F ER1! S T' },
  half: { text: 'Halftime!', ph: 'HH AE1! F T AY2 M' },
  end_q3: { text: 'End of the third!', ph: 'EH1 N D | AH2 V | DH AH0 | TH ER1! D' },
  overtime: { text: 'Overtime!', ph: 'OW1! V ER0 T AY2 M' },
  final: { text: "That's the ballgame!", ph: 'DH AE1 T S | DH AH0 | B AO1! L G EY2 M' },
  comeback: { text: 'Here they come!', ph: 'HH IY1 R | DH EY1 | K AH1! M' },
  crunch: { text: 'Crunch time!', ph: 'K R AH1! N CH | T AY1 M' },

  versus: { text: 'versus', ph: 'V ER1 S AH0 S', style: CALM },

  // teams (text filled from teams.ts below)
  team_voltage: { text: '', ph: 'N IY1 AA2 N | S IH1 DX IY0 , V OW1! L T IH0 JH', style: TEAM },
  team_riptide: { text: '', ph: 'P AO1 R T | K AH0 L IH1 P S OW2 , R IH1! P T AY2 D', style: TEAM },
  team_smelters: { text: '', ph: 'AY1 ER0 N | V EY2 L , S M EH1! L T ER0 Z', style: TEAM },
  team_scorpions: { text: '', ph: 'M EY1 S AH0 | R OW1 HH OW2 , S K AO1! R P IY0 AH0 N Z', style: TEAM },
  team_yetis: { text: '', ph: 'G L EY1 SH ER0 | B EY1 , Y EH1! DX IY0 Z', style: TEAM },
  team_monarchs: { text: '', ph: 'V EH1 L V AH0 T , HH AY1 T S , M AA1! N ER0 K S', style: TEAM },

  // players (last names; text filled from teams.ts below)
  name_calloway: { text: '', ph: 'K AE1! L AH0 W EY2' },
  name_voltaire: { text: '', ph: 'V OW0 L T EH1! R' },
  name_duarte: { text: '', ph: 'D W AA1! R T EY0' },
  name_kahale: { text: '', ph: 'K AA2 HH AA1! L EY2' },
  name_reyes: { text: '', ph: 'R EY1! Y EH0 S' },
  name_brannigan: { text: '', ph: 'B R AE1! N IH0 G AH0 N' },
  name_vega: { text: '', ph: 'V EY1! G AH2' },
  name_whitlow: { text: '', ph: 'W IH1! T L OW2' },
  name_pemberton: { text: '', ph: 'P EH1! M B ER0 T AH0 N' },
  name_thorvald: { text: '', ph: 'TH AO1! R V AA0 L D' },
  name_dupree: { text: '', ph: 'D UW2 P R IY1!' },
  name_okafor: { text: '', ph: 'OW2 K AA1! F AO2 R' },
};

function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase());
}

for (const team of TEAMS) {
  const t = LINE_DEFS['team_' + team.id];
  if (t) t.text = `${team.city} ${team.name}!`;
  for (const p of team.players) {
    const l = LINE_DEFS['name_' + p.id];
    if (l) {
      // "DUPREE" -> "DuPree" when the full name has internal capitals
      const last = p.name.split(' ').slice(-1)[0];
      l.text = (last.toUpperCase() === p.short ? last : titleCase(p.short)) + '!';
    }
  }
}
