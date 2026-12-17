import type { MusicSpec } from './spec';

/** What a table gets when it brings no music: a bright, middle-of-the-road arcade groove. */
export const DEFAULT_MUSIC: MusicSpec = {
  tempo: 116, key: 'A minor', swing: 0.15, space: 'club', echo: { time: '1/8.', feedback: 0.4 },
  tracks: {
    main: {
      form: 'A B A C', bars: 8, chords: { A: 'Am7 | Am7 | Fmaj7 | G', B: 'Dm7 | Am7 | Fmaj7 | Em7', C: 'Fmaj7 | G | Am7 | C' },
      parts: [
        { inst: 'kick', play: 'x...x...x...x...', fill: 'x...x...x..xx.x.' },
        { inst: 'clap', play: '....x.......x...', gain: 0.55, at: 0.1 },
        { inst: 'hat', play: 'x.xox.xox.xox.xo', gain: 0.6 },
        { inst: 'hatOpen', play: '..x...x...x...x.', gain: 0.5, at: 0.45 },
        { inst: 'shaker', play: 'oxoxoxoxoxoxoxox', gain: 0.5, at: 0.3, pan: 0.3 },
        { inst: 'bassPluck', play: '1 . . 1 . . 8 . 1 . . 5 . 7 8 .', gain: 0.75 },
        { inst: 'pad', play: 'chords', gain: 0.4, filter: { freq: 700, to: 2600 } },
        { inst: 'pluck', play: 'x..x..x.x..x..x.', arp: 'updown', range: 2, gain: 0.5, pan: -0.2, filter: { freq: 1200, to: 6000 } },
        { inst: 'epiano', play: { A: '. . @ . . . @:3 . . . @ . . .', '*': '@:6 @:10' }, gain: 0.45, at: 0.2 },
        { inst: 'lead', play: { B: ['5:4 4:2 3:6 1:4', '3:8 5:8', '6:4 5:2 4:6 3:4', '2:16'], C: ['8:6 7:6 5:4', '7:6 5:6 4:4', '5:12 3:4', '5:16'] }, gain: 0.42, at: 0.55 },
        { inst: 'tomMid', play: '.', fill: '........x..xx.x.', gain: 0.6 },
      ],
    },
    multiball: {
      tempo: 132, form: 'A B', bars: 8, chords: 'Am | F | G | Em', pump: 0.5,
      parts: [
        { inst: 'kick', play: 'x...x...x...x...', fill: 'x...x...x.x.xxxx' }, { inst: 'clap', play: '....X.......X...', gain: 0.6 }, { inst: 'hatOpen', play: '..x...x...x...x.', gain: 0.6 }, { inst: 'hat', play: 'xxxxxxxxxxxxxxxx', gain: 0.45 },
        { inst: 'bass', play: '. . 1 1 . . 1 8 . . 1 1 . . 7 8', gain: 0.8 }, { inst: 'supersaw', play: ['@:3 @:3 @:2 . . @:3 @:3', '%'], gain: 0.45 }, { inst: 'pluck', play: 'x*16', arp: 'up', range: 2, gain: 0.45 },
        { inst: 'lead', play: { B: ['8:6 7:2 5:8', '6:6 5:2 4:8', '7:6 5:2 4:8', '5:16'] }, gain: 0.45 },
      ],
    },
    mode: {
      tempo: 116, form: 'A B', bars: 8, chords: 'Am | Am | F | E',
      parts: [
        { inst: 'kickDeep', play: 'x.....x...x.....' }, { inst: 'snare', play: '....X.......X..o', gain: 0.65 }, { inst: 'hat', play: 'x.x.x.xxx.x.x.xx', gain: 0.55 }, { inst: 'bassReese', play: '1:6 1:4 1:6', gain: 0.75 },
        { inst: 'stringsShort', play: 'x.xxx.xxx.xxx.xx', arp: 'up', gain: 0.55 }, { inst: 'brass', play: { B: ['@:2 . . . . @:2 . . @:6', '.'] }, gain: 0.5 },
      ],
    },
    attract: {
      tempo: 96, form: 'A', bars: 8, chords: 'Am7 | Fmaj7 | C | G',
      parts: [{ inst: 'pad', play: 'chords', gain: 0.6 }, { inst: 'pluckIce', play: 'x..x..x..x..x.x.', arp: 'up', range: 2, gain: 0.5 }, { inst: 'bassSub', play: '1:16', gain: 0.6 }, { inst: 'hat', play: 'x...x...x...x...', gain: 0.3 }],
    },
  },
};
