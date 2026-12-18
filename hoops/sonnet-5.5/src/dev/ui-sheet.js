// Contact sheet of every call banner at a fixed age (12 per page): ?page=0&t=0.8
import { TEAMS } from '../shared/teams.js';
import { createCalls } from '../ui/calls.js';
import { setView } from '../ui/view.js';
import { lum } from '../ui/gfx.js';

const params = new URLSearchParams(location.search);
const bg = document.getElementById('gl');
document.getElementById('ui')?.remove();
callSheet();
function callSheet() {
  const SHEET = [
    ['slam', { text: 'WINDMILL', pname: 'ANVIL', abbr: 'HAM' }], ['oop', { pname: 'ZIP', abbr: 'HAM' }], ['three', { pname: 'EMBER', abbr: 'CIN', teamIdx: 2 }], ['swish', {}],
    ['block', { pname: 'LONGARMS', abbr: 'CIN', teamIdx: 2 }], ['steal', { text: 'PICKED CLEAN!', pname: 'ZIP', abbr: 'HAM' }], ['shove', { pname: 'ANVIL', abbr: 'HAM' }],
    ['fire', { text: 'ANVIL IS ON FIRE!', pname: 'ANVIL', abbr: 'HAM' }], ['fireOut', { pname: 'ANVIL', abbr: 'HAM' }], ['goaltend', {}], ['shotclock', {}], ['buzzerBeater', { pname: 'EMBER', abbr: 'CIN', teamIdx: 2 }],
    ['overtime', {}], ['tipoff', { text: "LET'S RIOT!" }], ['quarterStart', { text: 'QUARTER 2' }], ['quarterEnd', { text: 'END OF Q1' }], ['final', {}], ['streak', { text: '3 IN A ROW' }],
    ['comeback', { pname: 'EMBER', abbr: 'CIN', teamIdx: 2 }], ['brick', {}], ['reb', {}], ['perfect', {}], ['bigshove', { pname: 'ANVIL', abbr: 'HAM' }], ['shatter', { pname: 'ANVIL', abbr: 'HAM' }],
    ['lastMinute', { text: '1 MINUTE LEFT' }], ['readygo', { text: '3' }], ['readygo', { text: 'GO!' }],
  ];
  const page = +(params.get('page') || 0), t = +(params.get('t') || 0.8);
  const cv = bg; cv.width = 1920; cv.height = 1080; cv.style.cssText = 'position:fixed;left:0;top:0;width:1920px;height:1080px';
  const c = cv.getContext('2d');
  setView(960, 540, 1);
  const cellW = 960, cellH = 180;
  SHEET.slice(page * 12, page * 12 + 12).forEach(([key, d], i) => {
    const col = i % 2, row = (i / 2) | 0;
    const cx = col * cellW, cy = row * cellH;
    c.save(); c.beginPath(); c.rect(cx, cy, cellW, cellH); c.clip();
    c.fillStyle = (i + row) % 2 ? '#17204a' : '#2a1a3a'; c.fillRect(cx, cy, cellW, cellH);
    c.translate(cx, cy - 292 * 0.5 + cellH / 2); c.scale(0.5, 0.5);
    const calls = createCalls();
    const th = d.teamIdx != null ? TEAMS[d.teamIdx].home.primary : TEAMS[0].home.primary;
    calls.push(key, { text: d.text || null, sub: null, pname: d.pname || null, abbr: d.abbr || null, teamHex: th, teamLum: lum(th) });
    for (let s = 0; s < Math.round(t * 60); s++) calls.update(1 / 60);
    calls.draw(c, 1920, 1080);
    c.restore();
    c.fillStyle = '#fff'; c.font = '14px monospace'; c.fillText(key + ' t=' + t, cx + 6, cy + 14);
  });
}
