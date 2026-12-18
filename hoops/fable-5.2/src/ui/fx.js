// Callouts, floating tags, replay banner, ticker and screen flash. All motion is transform/opacity
// driven by the Web Animations API (no layout, no forced reflow).
import { div, T, INK } from './dom.js';
import { setText, measure, rerender } from './font.js';

export const FX_CSS = `
.rr-fx{position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;overflow:hidden}
.rr-call{position:absolute;left:0;right:0;display:flex;justify-content:center;align-items:center;pointer-events:none}
.rr-call-1{top:172px;height:70px}
.rr-call-2{top:236px;height:200px}
.rr-call-3{top:0;bottom:60px}
.rr-call-in{position:relative;display:flex;flex-direction:column;align-items:center;will-change:transform,opacity}
.rr-call-band{position:absolute;left:-2000px;right:-2000px;top:-26px;bottom:-26px;transform:skewY(-2deg);
  background:linear-gradient(180deg,rgba(8,6,20,0),rgba(8,6,20,.72) 14%,rgba(8,6,20,.72) 86%,rgba(8,6,20,0));}
.rr-call-band:before,.rr-call-band:after{content:'';position:absolute;left:0;right:0;height:10px;background:var(--cc,#ffb400);box-shadow:0 0 0 4px ${INK}}
.rr-call-band:before{top:8px}.rr-call-band:after{bottom:8px}
.rr-call-2 .rr-call-band{top:-14px;bottom:-14px;left:-90px;right:-90px;transform:skewX(-14deg);background:linear-gradient(90deg,rgba(8,6,20,0),rgba(8,6,20,.66) 12%,rgba(8,6,20,.66) 88%,rgba(8,6,20,0))}
.rr-call-2 .rr-call-band:before,.rr-call-2 .rr-call-band:after{display:none}
.rr-call-lines{position:relative;display:flex;flex-direction:column;align-items:center;gap:26px}
.rr-call-sub{position:relative;margin-top:26px}
.rr-call-1 .rr-call-sub{margin-top:10px}
.rr-tag{position:absolute;left:0;top:0;width:0;height:0;will-change:transform}
.rr-tag-in{position:absolute;left:-200px;width:400px;bottom:0;display:flex;flex-direction:column;align-items:center;gap:7px;opacity:0;will-change:transform,opacity}
.rr-tag-sub{font-size:19px;letter-spacing:1px;line-height:1;padding:4px 9px 3px;border-radius:4px;background:rgba(10,9,24,.86);border:2px solid ${INK};color:#fff;white-space:nowrap}
.rr-banner{position:absolute;left:34px;top:30px;height:62px;display:none;align-items:center;gap:16px;padding:0 26px 0 22px}
.rr-banner-bg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-10deg);border:5px solid ${INK};border-radius:6px;background:linear-gradient(180deg,#ff5a3a,#c8001c 60%,#7a0010);box-shadow:6px 7px 0 rgba(0,0,0,.55)}
.rr-banner-dot{position:relative;width:24px;height:24px;border-radius:50%;background:#fff;border:4px solid ${INK};animation:rr-blink .8s steps(2,jump-none) infinite}
.rr-banner .rr-t{position:relative}
.rr-ticker{position:absolute;left:0;right:0;bottom:190px;height:84px;display:flex;justify-content:center;pointer-events:none}
.rr-ticker-in{position:relative;height:84px;display:flex;align-items:center;padding:0 70px;opacity:0;will-change:transform,opacity}
.rr-ticker-bg{position:absolute;left:0;top:0;right:0;bottom:0;transform:skewX(-14deg);border:5px solid ${INK};background:linear-gradient(180deg,#2a2752,#0d0b1f);box-shadow:inset 0 6px 0 #ffb400,inset 0 -6px 0 #ff3a00,7px 8px 0 rgba(0,0,0,.55)}
.rr-ticker .rr-t{position:relative}
.rr-flash{position:absolute;left:0;top:0;right:0;bottom:0;opacity:0;pointer-events:none;will-change:opacity}
`;

const TIER = {
  1: { size: 62, style: 'white', hold: 1000, sub: 26, max: 1100 },
  2: { size: 136, style: 'gold', hold: 1500, sub: 40, max: 1560 },
  3: { size: 320, style: 'fire', hold: 2100, sub: 58, max: 1740 },
};

export function createFx(ctx) {
  const root = div('rr-fx');
  ctx.fxLayer.appendChild(root);
  const flashEl = div('rr-flash');
  ctx.flashLayer.appendChild(flashEl);
  const timers = new Set();
  const later = (ms, f) => { const id = setTimeout(() => { timers.delete(id); f(); }, ms); timers.add(id); return id; };
  const cancel = (id) => { clearTimeout(id); timers.delete(id); };

  // ---- callouts ---------------------------------------------------------------------------------
  // two lanes: 'small' (tier 1, under the score bug) and 'big' (tier 2 upper third / tier 3 centre).
  const lanes = { small: { cur: null, queue: [] }, big: { cur: null, queue: [] } };

  function splitLines(text, tier) {
    const t = String(text);
    if (tier < 3 || t.length <= 13 || t.indexOf(' ') < 0) return [t];
    let best = -1, bd = 1e9;
    for (let i = 0; i < t.length; i++) if (t[i] === ' ') { const d = Math.abs(i - t.length / 2); if (d < bd) { bd = d; best = i; } }
    return [t.slice(0, best), t.slice(best + 1)];
  }

  function build(c) {
    const cfg = TIER[c.tier];
    const style = c.color || cfg.style;
    const lane = div('rr-call rr-call-' + c.tier);
    const inn = div('rr-call-in');
    if (c.tier >= 2) {
      const band = div('rr-call-band');
      if (c.color) band.style.setProperty('--cc', c.color);
      inn.appendChild(band);
    }
    const lines = splitLines(c.text, c.tier);
    let size = cfg.size;
    if (c.tier === 3) {
      // fill the width: size from the longest line
      let w = 0;
      for (const l of lines) w = Math.max(w, measure(l, 100));
      size = Math.min(lines.length > 1 ? 210 : 330, (cfg.max / Math.max(1, w)) * 100 * 0.97);
    }
    const box = div('rr-call-lines');
    for (const l of lines) box.appendChild(T(l, size, style, { maxWidth: cfg.max, outline: c.tier === 3 ? size * 0.06 : undefined }));
    inn.appendChild(box);
    if (c.sub) inn.appendChild(div('rr-call-sub', T(c.sub, cfg.sub, 'white', { maxWidth: cfg.max })));
    lane.appendChild(inn);
    c.el = lane; c.inn = inn;
  }

  function start(laneName, c) {
    const lane = lanes[laneName];
    lane.cur = c;
    build(c);
    root.appendChild(c.el);
    const rot = c.tier === 3 ? ' rotate(-2deg)' : c.tier === 2 ? ' rotate(-1.5deg)' : '';
    const from = c.tier === 3 ? 4 : c.tier === 2 ? 2.8 : 2;
    c.inn.style.transform = 'scale(1)' + rot;
    c.inn.animate([
      { transform: `scale(${from})${rot}`, opacity: 0 },
      { transform: `scale(0.9)${rot}`, opacity: 1, offset: 0.55 },
      { transform: `scale(1.07)${rot}`, opacity: 1, offset: 0.78 },
      { transform: `scale(1)${rot}`, opacity: 1 },
    ], { duration: c.tier === 3 ? 300 : 230, easing: 'cubic-bezier(.3,.7,.3,1)' });
    if (c.tier >= 2) {
      // impact shake on the lane (after the slam lands)
      const a = c.tier === 3 ? 22 : 9;
      c.el.animate([
        { transform: 'translate3d(0,0,0)' }, { transform: `translate3d(${-a}px,${a * 0.6}px,0)` }, { transform: `translate3d(${a}px,${-a * 0.5}px,0)` },
        { transform: `translate3d(${-a * 0.7}px,${-a * 0.4}px,0)` }, { transform: `translate3d(${a * 0.5}px,${a * 0.4}px,0)` },
        { transform: `translate3d(${-a * 0.3}px,${a * 0.2}px,0)` }, { transform: 'translate3d(0,0,0)' },
      ], { duration: c.tier === 3 ? 420 : 260, delay: c.tier === 3 ? 160 : 120 });
    }
    if (c.tier === 3) {
      later(150, () => flash(c.color || '#ffffff', 0.7));
      c.inn.animate([{ transform: `scale(1)${rot}` }, { transform: `scale(1.035)${rot}` }, { transform: `scale(1)${rot}` }],
        { duration: 420, delay: 600, iterations: 4, easing: 'ease-in-out' });
    }
    c.t0 = performance.now();
    c.timer = later(TIER[c.tier].hold + (c.sub ? 250 : 0), () => finish(laneName, c));
  }

  function finish(laneName, c, quick) {
    const lane = lanes[laneName];
    if (c.timer) { cancel(c.timer); c.timer = 0; }
    if (c.done) return;
    c.done = true;
    const node = c.el;
    const an = c.inn.animate([{ opacity: 1 }, { opacity: 0 }], { duration: quick ? 90 : 170, fill: 'forwards' });
    if (!quick && c.tier >= 2) c.el.animate([{ transform: 'translate3d(0,0,0) scale(1)' }, { transform: 'translate3d(90px,0,0) scale(1.12)' }], { duration: 170, fill: 'forwards' });
    let removed = false;
    const rm = () => { if (!removed) { removed = true; node.remove(); } };
    an.onfinish = rm;
    later(260, rm);
    if (lane.cur === c) {
      lane.cur = null;
      // next queued call that is still fresh
      const now = performance.now();
      while (lane.queue.length) {
        const n = lane.queue.shift();
        if (now - n.at < 2200) { start(laneName, n); break; }
      }
    }
  }

  function callout(text, opts) {
    if (text == null || text === '') return;
    const o = opts || {};
    const tier = o.tier === 3 ? 3 : o.tier === 2 ? 2 : 1;
    const c = { text: String(text), tier, color: o.color || null, sub: o.sub || null, at: performance.now() };
    const laneName = tier === 1 ? 'small' : 'big';
    const lane = lanes[laneName];
    const cur = lane.cur;
    if (!cur) { start(laneName, c); return; }
    const age = performance.now() - cur.t0;
    if (tier >= cur.tier || age > TIER[cur.tier].hold * 0.6) {
      // newer call of the same or a higher tier replaces the old one at once
      lane.queue.length = 0;
      finish(laneName, cur, true);
      if (lane.cur) { finish(laneName, lane.cur, true); }
      start(laneName, c);
    } else {
      // lower tier while a bigger call is still landing: wait for it (keep only the newest)
      lane.queue.length = 0;
      lane.queue.push(c);
    }
  }

  // ---- tags ---------------------------------------------------------------------------------------
  const TONE = { perfect: 'green', good: 'cyan', bad: 'red', info: 'white' };
  const tagPool = [];
  let tagNext = 0;
  function tag(o) {
    if (!o || o.text == null) return;
    let t = tagPool[tagNext];
    if (!t) {
      const e = div('rr-tag');
      const inn = div('rr-tag-in');
      const txt = T('', 34, 'white');
      const sub = div('rr-tag-sub');
      inn.append(txt, sub);
      e.appendChild(inn);
      root.appendChild(e);
      t = tagPool[tagNext] = { e, inn, txt, sub, anim: null };
    }
    tagNext = (tagNext + 1) % 8;
    const inv = 1 / ctx.scale();
    t.e.style.transform = 'translate3d(' + Math.round(o.sx * inv) + 'px,' + Math.round(o.sy * inv) + 'px,0)';
    const tone = TONE[o.tone] || 'white';
    t.txt._rr.opts.size = o.tone === 'perfect' ? 40 : 32;
    t.txt._rr.text = '\u0000';
    setText(t.txt, o.text, tone);
    t.sub.textContent = o.sub || '';
    t.sub.style.display = o.sub ? '' : 'none';
    if (t.anim) t.anim.cancel();
    t.anim = t.inn.animate([
      { transform: 'translate3d(0,10px,0) scale(.3)', opacity: 0 },
      { transform: 'translate3d(0,-22px,0) scale(1.18)', opacity: 1, offset: 0.1 },
      { transform: 'translate3d(0,-30px,0) scale(1)', opacity: 1, offset: 0.18 },
      { transform: 'translate3d(0,-64px,0) scale(1)', opacity: 1, offset: 0.75 },
      { transform: 'translate3d(0,-96px,0) scale(.96)', opacity: 0 },
    ], { duration: o.tone === 'perfect' ? 1500 : 1250, easing: 'linear' });
  }

  // ---- banner -------------------------------------------------------------------------------------
  const bannerEl = div('rr-banner');
  const bannerT = T('REPLAY', 38, 'white');
  bannerEl.append(div('rr-banner-bg'), div('rr-banner-dot'), bannerT);
  root.appendChild(bannerEl);
  let bannerOn = false;
  function banner(text) {
    if (text == null || text === '' || text === false) {
      if (bannerOn) { bannerOn = false; bannerEl.style.display = 'none'; }
      return;
    }
    setText(bannerT, text);
    if (!bannerOn) {
      bannerOn = true;
      bannerEl.style.display = 'flex';
      bannerEl.animate([{ transform: 'translate3d(-420px,0,0)' }, { transform: 'translate3d(14px,0,0)', offset: 0.7 }, { transform: 'translate3d(0,0,0)' }], { duration: 260, easing: 'ease-out' });
    }
  }

  // ---- ticker -------------------------------------------------------------------------------------
  const tickEl = div('rr-ticker');
  const tickIn = div('rr-ticker-in');
  const tickT = T('', 46, 'gold', { maxWidth: 1500 });
  tickIn.append(div('rr-ticker-bg'), tickT);
  tickEl.appendChild(tickIn);
  root.appendChild(tickEl);
  let tickAnim = null;
  function ticker(text, seconds) {
    if (tickAnim) { tickAnim.cancel(); tickAnim = null; }
    if (text == null || text === '') return;
    setText(tickT, text);
    const dur = Math.max(1200, (seconds || 3) * 1000);
    const a = 220 / dur;
    tickAnim = tickIn.animate([
      { transform: 'translate3d(-900px,0,0)', opacity: 0 },
      { transform: 'translate3d(24px,0,0)', opacity: 1, offset: a * 0.8 },
      { transform: 'translate3d(0,0,0)', opacity: 1, offset: a },
      { transform: 'translate3d(0,0,0)', opacity: 1, offset: 1 - a },
      { transform: 'translate3d(900px,0,0)', opacity: 0 },
    ], { duration: dur, easing: 'linear' });
  }

  // ---- flash --------------------------------------------------------------------------------------
  let flashCol = '';
  function flash(color, strength) {
    const col = color || '#ffffff';
    if (col !== flashCol) { flashCol = col; flashEl.style.background = col; }
    flashEl.animate([{ opacity: strength == null ? 0.8 : strength }, { opacity: 0 }], { duration: 340, easing: 'cubic-bezier(.2,.6,.4,1)' });
  }

  function clear() {
    for (const n of ['small', 'big']) { const l = lanes[n]; l.queue.length = 0; if (l.cur) finish(n, l.cur, true); }
    banner(null); ticker(null);
  }
  function dispose() { for (const id of timers) clearTimeout(id); timers.clear(); root.remove(); flashEl.remove(); }
  function rerenderAll() { rerender(bannerT); rerender(tickT); }

  return { callout, tag, banner, ticker, flash, clear, dispose, rerenderAll };
}
