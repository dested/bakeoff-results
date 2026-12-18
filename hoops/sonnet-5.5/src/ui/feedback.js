// Small floating feedback texts ("PERFECT RELEASE", "+3", "CONTESTED") near players. Ring buffer, no allocation.
import { view } from './view.js';
import { style, drawText, sprite } from './text.js';
import { clamp, easeOutCubic } from './gfx.js';

const ST = {
  good: style({ px: 4.2, fill: [[0, '#ffffff'], [0.45, '#d8ffc8'], [0.5, '#6dff5a'], [1, '#18b830']], outline: '#033a10', ow: 2, outline2: '#000', ow2: 2, shadow: 'rgba(0,0,0,.45)', sx: 2, sy: 3 }),
  bad: style({ px: 4.2, fill: [[0, '#ffffff'], [0.45, '#ffd8d0'], [0.5, '#ff6a4a'], [1, '#d01a10']], outline: '#400000', ow: 2, outline2: '#000', ow2: 2, shadow: 'rgba(0,0,0,.45)', sx: 2, sy: 3 }),
  info: style({ px: 4.2, fill: [[0, '#ffffff'], [0.45, '#f0f8ff'], [0.5, '#bfe4ff'], [1, '#7ab8f0']], outline: '#0a2a50', ow: 2, outline2: '#000', ow2: 2, shadow: 'rgba(0,0,0,.45)', sx: 2, sy: 3 }),
};
const N = 28;
// every text the game sends (src/game/events.js), plus the contract examples
const KNOWN = [['CONTESTED', 'bad'], ['WIDE OPEN', 'good'], ['DEEP', 'info'], ['LAYUP', 'info'], ['LAYUP - CONTESTED', 'info'], ['+1', 'good'], ['+2', 'good'], ['+3', 'good'],
  ['EARLY', 'bad'], ['LATE', 'bad'], ['TOO DEEP', 'bad'], ['OFF THE IRON', 'bad'], ['PERFECT RELEASE', 'good'], ['BLOCKED', 'bad'], ['PERFECT', 'good'], ['GOOD', 'good']];
/** Pre-render the sprites of all known feedback texts. */
export function warmFeedback() { for (const [txt, tone] of KNOWN) sprite(txt, ST[tone]); }

export function createFeedback() {
  const items = [];
  for (let i = 0; i < N; i++) items.push({ on: false, text: '', tone: 'info', x: 0, y: 0, t: 0, dur: 1.1 });
  let head = 0;
  return {
    /** screenX/Y in CSS px */
    add(sx, sy, text, tone = 'info') {
      const x = sx / view.S, y = sy / view.S;
      let lift = 0;
      for (let i = 0; i < N; i++) {
        const o = items[i];
        if (o.on && Math.abs(o.x - x) < 170 && Math.abs(o.y - o.t * 55 - (y - lift)) < 36) lift += 38;
      }
      const it = items[head]; head = (head + 1) % N;
      it.on = true; it.text = text; it.tone = ST[tone] ? tone : 'info'; it.x = x; it.y = y - lift; it.t = 0; it.dur = 1.15;
    },
    update(dt) { for (let i = 0; i < N; i++) { const o = items[i]; if (o.on) { o.t += dt; if (o.t > o.dur) o.on = false; } } },
    draw(ctx) {
      for (let i = 0; i < N; i++) {
        const o = items[i];
        if (!o.on) continue;
        const k = o.t / o.dur;
        const rise = easeOutCubic(clamp(k * 1.2)) * 70;
        const pop = o.t < 0.14 ? 0.5 + (o.t / 0.14) * 0.7 : o.t < 0.24 ? 1.2 - ((o.t - 0.14) / 0.1) * 0.2 : 1;
        const a = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
        // keep the text off the scoreboard / shot clock and inside the frame
        let yy = o.y - rise;
        const overSb = o.x > view.W / 2 - 480 && o.x < view.W / 2 + 480;
        yy = Math.max(yy, overSb ? 222 : 40);
        drawText(ctx, o.text, ST[o.tone], Math.min(Math.max(o.x, 160), view.W - 160), yy, 0.5, 0.5, pop, a);
      }
    },
    clear() { for (let i = 0; i < N; i++) items[i].on = false; },
  };
}
