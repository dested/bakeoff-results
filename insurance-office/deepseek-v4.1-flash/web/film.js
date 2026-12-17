/* Harbor & Pine — the 60 second film.
   Drives the real portal: same sign-in screen, same buttons, same API.
   Nothing here is a mock; it only moves a cursor and presses the controls. */
(async function () {
  'use strict';
  const HP = window.HP;
  if (!HP || window.__filmRunning) return;
  window.__filmRunning = true;

  const T0 = performance.now();
  const log = (window.__filmLog = []);
  const mark = (tag) => log.push({ tag, t: +((performance.now() - T0) / 1000).toFixed(2) });
  mark('start');

  /* ---------- tiny helpers ---------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let seed = 20261202;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

  const waitFor = async (fn, opts = {}) => {
    const t0 = performance.now();
    for (;;) {
      let v = null;
      try { v = fn(); } catch (_) {}
      if (v) return v;
      if (performance.now() - t0 > (opts.timeout || 9000)) {
        mark('timeout:' + (opts.label || 'wait'));
        throw new Error('film timed out waiting for ' + (opts.label || 'element'));
      }
      await sleep(25);
    }
  };
  const target = (t) => (typeof t === 'function' ? t() : typeof t === 'string' ? $(t) : t);

  /* ---------- overlay: cursor, ripples, fade ---------- */
  const layer = $('#film-layer');
  const style = document.createElement('style');
  style.id = 'film-style';
  style.textContent = `
    #film-layer { position: fixed; inset: 0; z-index: 400; pointer-events: none; }
    #film-fade { position: fixed; inset: 0; background: #0c2822; opacity: 1; z-index: 490; pointer-events: none; }
    #film-ripples { position: fixed; inset: 0; z-index: 460; pointer-events: none; overflow: hidden; }
    .film-ripple { position: absolute; width: 16px; height: 16px; margin: -8px 0 0 -8px; border-radius: 50%;
      border: 2px solid rgba(214,176,106,.95); background: rgba(214,176,106,.22); box-sizing: border-box;
      animation: filmRipple .58s cubic-bezier(.2,.6,.3,1) forwards; }
    @keyframes filmRipple { 0% { transform: scale(.35); opacity: .95; } 100% { transform: scale(3.6); opacity: 0; } }
    #film-cursor { position: fixed; left: 0; top: 0; width: 31px; height: 40px; z-index: 480; will-change: transform;
      pointer-events: none; opacity: 0; transition: opacity .45s ease; filter: drop-shadow(0 3px 5px rgba(6,22,18,.42)); }
    #film-cursor svg { display: block; width: 100%; height: 100%; transform-origin: 18% 14%; transition: transform .09s ease; }
    #film-cursor.is-down svg { transform: scale(.82); }
    .film-pulse { box-shadow: 0 0 0 0 rgba(201,163,95,.8) !important; animation: filmPulse .62s ease-out; }
    @keyframes filmPulse { 0% { box-shadow: 0 0 0 0 rgba(201,163,95,.8); } 100% { box-shadow: 0 0 0 10px rgba(201,163,95,0); } }
    .film-hover { box-shadow: 0 0 0 2px rgba(201,163,95,.75), 0 16px 30px -18px rgba(12,40,34,.45) !important;
      transform: translateY(-2px); transition: transform .26s ease, box-shadow .26s ease !important; }
  `;
  document.head.appendChild(style);
  layer.classList.remove('hidden');
  layer.innerHTML = `
    <div id="film-ripples"></div>
    <div id="film-cursor" aria-hidden="true">
      <svg viewBox="0 0 31 40" xmlns="http://www.w3.org/2000/svg">
        <path d="M5.2 3.6 L5.2 29.4 L11.7 23.2 L16.4 34.4 L21.4 32.3 L16.8 21.2 L25.9 20.6 Z"
          fill="#fffaf0" stroke="#0f372e" stroke-width="2.2" stroke-linejoin="round"/>
      </svg>
    </div>
    <div id="film-fade"></div>`;
  const cursorEl = $('#film-cursor');
  const fadeEl = $('#film-fade');
  const rippleBox = $('#film-ripples');

  const pos = { x: 1290, y: 900 };
  const place = (x, y) => { cursorEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`; };
  place(pos.x, pos.y);

  let fadeDone = false;
  function fadeIn(dur = 750) {
    const a = fadeEl.animate([{ opacity: 1 }, { opacity: 0 }], { duration: dur, easing: 'cubic-bezier(.35,.1,.25,1)', fill: 'forwards' });
    a.finished.then(() => { fadeEl.style.opacity = '0'; }).catch(() => {});
  }
  function fadeOut(dur = 1250) {
    if (fadeDone) return;
    fadeDone = true;
    fadeEl.style.opacity = '0';
    const a = fadeEl.animate([{ opacity: 0 }, { opacity: 1 }], { duration: dur, easing: 'cubic-bezier(.55,.05,.65,.35)', fill: 'forwards' });
    a.finished.then(() => { fadeEl.style.opacity = '1'; }).catch(() => {});
  }

  function spawnRipple(x, y) {
    const r = document.createElement('div');
    r.className = 'film-ripple';
    r.style.left = x + 'px'; r.style.top = y + 'px';
    rippleBox.appendChild(r);
    setTimeout(() => r.remove(), 650);
  }

  /* ---------- sound: one score, a few soft cues ---------- */
  const score = new Audio('/audio/score.mp3');
  score.preload = 'auto';
  score.volume = 0;
  const sound = { playing: false, startedAt: 0, cueCount: 0 };
  window.__filmSound = sound;
  function startScore() {
    let fadeTimer = null;
    const onPlaying = () => {
      if (sound.playing) return;
      sound.playing = true; sound.startedAt = performance.now();
      mark('score:playing');
      clearInterval(retryTimer);
      fadeTimer = setInterval(() => {
        if (!sound.playing) { clearInterval(fadeTimer); return; }
        const k = Math.min(1, (performance.now() - sound.startedAt) / 1100);
        try { score.volume = 0.92 * k; } catch (_) {}
        if (k >= 1) clearInterval(fadeTimer);
      }, 50);
    };
    const tryPlay = () => {
      if (sound.playing) return;
      try {
        score.currentTime = 0;
        const p = score.play();
        if (p && p.then) p.then(onPlaying).catch(() => {});
        else if (!score.paused) onPlaying();
      } catch (_) {}
    };
    tryPlay();
    const retryTimer = setInterval(() => { if (!sound.playing) tryPlay(); else clearInterval(retryTimer); }, 1200);
    window.addEventListener('pointerdown', tryPlay, { capture: true });
    window.addEventListener('keydown', tryPlay, { capture: true });
    window.addEventListener('click', tryPlay, { capture: true });
  }
  function fadeScore(dur = 2000) {
    if (!sound.playing) return;
    const v0 = score.volume, t0 = performance.now();
    const iv = setInterval(() => {
      const k = Math.min(1, (performance.now() - t0) / dur);
      try { score.volume = Math.max(0, v0 * (1 - k)); } catch (_) {}
      if (k >= 1) clearInterval(iv);
    }, 60);
  }
  window.__filmAudio = {
    get playing() { return sound.playing; },
    get time() { return score.currentTime; },
    get volume() { return score.volume; },
    get paused() { return score.paused; }
  };

  let actx = null;
  function initAudioCtx() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      actx = new AC();
      if (actx.state === 'suspended') actx.resume().catch(() => {});
    } catch (_) { actx = null; }
  }
  function tone(freq, when, dur, gain, type = 'sine', slideTo) {
    if (!actx) return;
    try {
      if (actx.state === 'suspended') actx.resume().catch(() => {});
      const t = actx.currentTime + when;
      const osc = actx.createOscillator(), g = actx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(gain, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g); g.connect(actx.destination);
      osc.start(t); osc.stop(t + dur + 0.06);
      sound.cueCount++;
    } catch (_) {}
  }
  const SFX = {
    key() { tone(1750 + rnd() * 380, 0, 0.035, 0.011, 'sine'); },
    click() { tone(1180, 0, 0.05, 0.03, 'sine', 800); },
    select() { tone(784, 0, 0.08, 0.032, 'triangle'); tone(1175, 0.055, 0.1, 0.026, 'triangle'); },
    chime() { [587.33, 739.99, 880].forEach((f, i) => { tone(f, i * 0.085, 0.85, 0.07, 'triangle'); tone(f * 2, i * 0.085, 0.45, 0.016, 'sine'); }); },
    hold() { tone(440, 0, 0.5, 0.055, 'sine'); tone(329.63, 0.15, 0.7, 0.05, 'sine'); },
    approve() { [587.33, 739.99, 880, 1174.66].forEach((f, i) => { tone(f, i * 0.08, 0.95, 0.07, 'triangle'); tone(f * 2, i * 0.08, 0.5, 0.018, 'sine'); }); },
    close() { [440, 587.33, 739.99].forEach((f, i) => { tone(f, i * 0.07, 0.8, 0.055, 'triangle'); }); },
    note() { tone(739.99, 0, 0.35, 0.048, 'triangle'); tone(1108.73, 0.06, 0.5, 0.028, 'sine'); }
  };

  /* ---------- cursor movement ---------- */
  async function moveTo(x, y, dur) {
    x = Math.round(x); y = Math.round(y);
    const dx = x - pos.x, dy = y - pos.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1.5) return;
    if (dur === undefined) dur = Math.max(175, Math.min(500, 110 + dist * 0.27));
    else dur = Math.max(190, Math.round(dur * 0.74));
    const nx = -dy / dist, ny = dx / dist;
    const bend = Math.min(38, dist * 0.06) * (dx >= 0 ? 1 : -1) * (dy >= 0 ? -0.6 : 0.6);
    const mx = pos.x + dx * 0.5 + nx * bend, my = pos.y + dy * 0.5 + ny * bend;
    const frames = [
      { transform: `translate3d(${pos.x}px, ${pos.y}px, 0)` },
      { transform: `translate3d(${mx}px, ${my}px, 0)`, offset: 0.5 },
      { transform: `translate3d(${x}px, ${y}px, 0)` }
    ];
    if (dur > 420) {
      const anim = cursorEl.animate(frames, { duration: dur, easing: 'cubic-bezier(.42,.02,.22,1)', fill: 'forwards' });
      try { await anim.finished; } catch (_) {}
      anim.cancel();
      pos.x = x; pos.y = y; place(x, y);
    } else {
      // short hops: a little more direct so small controls feel crisp
      const anim = cursorEl.animate([frames[0], frames[2]], { duration: dur, easing: 'cubic-bezier(.3,.05,.25,1)', fill: 'forwards' });
      try { await anim.finished; } catch (_) {}
      anim.cancel();
      pos.x = x; pos.y = y; place(x, y);
    }
  }

  const center = (el, biasX = 0.5, biasY = 0.5) => {
    const r = el.getBoundingClientRect();
    const w = Math.max(0, Math.min(r.width, 1900));
    const x = r.left + r.width * biasX + (rnd() - 0.5) * Math.min(26, w * 0.22);
    const y = r.top + r.height * biasY + (rnd() - 0.5) * Math.min(10, r.height * 0.2);
    return { x: Math.max(8, Math.min(1912, x)), y: Math.max(8, Math.min(1072, y)) };
  };

  async function ensureVisible(el) {
    if (el.closest('.sidebar, .topbar, .modal-backdrop, .palette-layer, #signin, #film-layer')) { await sleep(30); return; }
    const r = el.getBoundingClientRect();
    const topLimit = 96, bottomLimit = window.innerHeight - 56;
    if (r.height > bottomLimit - topLimit) {
      if (r.top < 20 || r.top > 300) { el.scrollIntoView({ block: 'start', behavior: 'smooth' }); await sleep(560); }
      return;
    }
    if (r.top >= topLimit && r.bottom <= bottomLimit) { await sleep(20); return; }
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
    for (let i = 0; i < 40; i++) {
      await sleep(28);
      const q = el.getBoundingClientRect();
      if (q.top >= topLimit - 10 && q.bottom <= bottomLimit + 10) break;
    }
    await sleep(90);
  }

  async function press(el, p, opts = {}) {
    spawnRipple(p.x, p.y);
    SFX.click();
    cursorEl.classList.add('is-down');
    setTimeout(() => { cursorEl.classList.remove('is-down'); }, 125);
    await sleep(opts.press ?? 45);
    el.click();
    await sleep(opts.after ?? 30);
  }

  async function clickEl(t, opts = {}) {
    let el = target(t);
    if (!el) throw new Error('film: click target missing (' + (typeof t === 'string' ? t : 'fn') + ')');
    if (opts.ensure !== false) await ensureVisible(el);
    el = target(t) || el;
    const p = center(el, opts.biasX ?? 0.5, opts.biasY ?? 0.5);
    await moveTo(p.x, p.y, opts.dur);
    if (opts.pause) await sleep(opts.pause);
    await press(el, p, opts);
    return el;
  }

  async function hoverEl(t, opts = {}) {
    let el = target(t);
    if (!el) throw new Error('film: hover target missing');
    if (opts.ensure !== false) await ensureVisible(el);
    el = target(t) || el;
    const p = center(el, opts.biasX ?? 0.5, opts.biasY ?? 0.5);
    await moveTo(p.x, p.y, opts.dur);
    if (opts.hoverClass !== false) {
      if (hovered && hovered !== el) hovered.classList.remove('film-hover');
      el.classList.add('film-hover');
      hovered = el;
    }
    return el;
  }
  let hovered = null;

  async function choose(t, value, opts = {}) {
    const el = target(t);
    if (!el) throw new Error('film: choose target missing');
    await ensureVisible(el);
    const p = center(el, 0.5, 0.5);
    await moveTo(p.x, p.y, opts.dur);
    await sleep(opts.pause ?? 90);
    spawnRipple(p.x, p.y);
    SFX.select();
    cursorEl.classList.add('is-down');
    setTimeout(() => { cursorEl.classList.remove('is-down'); }, 125);
    try { el.focus({ preventScroll: true }); } catch (_) {}
    await sleep(opts.press ?? 80);
    el.value = value;
    el.dispatchEvent(new Event('change', { bubbles: true }));
    el.classList.remove('film-pulse'); void el.offsetWidth; el.classList.add('film-pulse');
    await sleep(opts.after ?? 90);
  }

  async function typeInto(t, text, opts = {}) {
    const per = opts.per ?? 82;
    let el = target(t);
    if (!el) throw new Error('film: type target missing');
    try { el.focus({ preventScroll: true }); } catch (_) {}
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep(35);
    for (const ch of text) {
      el = target(t);
      if (!el) throw new Error('film: type target vanished');
      try { el.focus({ preventScroll: true }); } catch (_) {}
      el.value = el.value + ch;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      SFX.key();
      await sleep(per * (0.8 + rnd() * 0.4));
    }
    el = target(t);
    if (el) el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  async function at(t, tag) {
    const targetTime = T0 + t * 1000;
    const wait = targetTime - performance.now();
    if (wait > 0) await sleep(wait);
    if (tag) mark(tag);
  }

  /* ---------- safety net: if anything stalls, still end cleanly ---------- */
  const safety = setTimeout(() => { if (!window.__filmDone) { fadeOut(1200); fadeScore(1600); } }, 56300);

  let ended = false;
  async function finishFade(startAt = 58.2) {
    if (ended) return;
    ended = true;
    await at(startAt, 'fadeOut');
    fadeOut(1250);
    fadeScore(1900);
    await sleep(1280);
    mark('end');
    window.__filmDone = true;
  }

  /* =====================================================================
     THE STORY
     1. Grace Adeyemi (South Shore adjuster) opens her morning.
     2. Claim 26-0049 — pays a small repair, clears reserve, closes.
     3. Claim 26-0059 — ice damage on a boat, not covered; note, reserve 0, closes.
     4. Claim 26-0522 — payment above her limit waits; Curtis Bellamy signs;
        she closes it.
     5. The report closes the film.
     ===================================================================== */
  async function run() {
    initAudioCtx();
    startScore();

    /* ----- Scene 1: sign in ----- */
    await waitFor(() => $('[data-action="signin"][data-id="gadeyemi"]'), { label: 'sign-in people' });
    mark('signin:ready');
    await at(0.45, 'fadeIn');
    fadeIn(760);
    await at(0.6, 'cursorIn');
    cursorEl.style.opacity = '1';
    await sleep(140);
    await clickEl('[data-action="signin"][data-id="gadeyemi"]', { dur: 520, pause: 130, after: 0 });
    await waitFor(() => { const h = $('.greeting-band h1'); return h && /Grace/.test(h.textContent) && $('.kpi-grid .kpi') && $('.start-list'); }, { label: 'Grace Today' });
    mark('grace:today');

    /* ----- Today glance ----- */
    await sleep(260);
    await moveTo(720, 290, 380);
    await sleep(170);
    await clickEl(() => $$('.kpi-grid .kpi')[0], { dur: 420, pause: 240, after: 0 });
    await waitFor(() => $('[data-claim-search]') && $('table.claims-table tbody tr'), { label: 'claims list' });
    mark('claims:list');

    /* ----- Claim 1: 26-0049 ----- */
    await clickEl('[data-claim-search]', { dur: 360, pause: 80, after: 40 });
    await typeInto('[data-claim-search]', '26-0049', { per: 48 });
    await waitFor(() => { const rows = $$('table.claims-table tbody tr'); return rows.length === 1 && rows[0].dataset.id === '26-0049'; }, { label: 'claim 26-0049 row' });
    mark('c1:row');
    await sleep(190);
    await clickEl('table.claims-table tbody tr[data-id="26-0049"]', { dur: 400, pause: 120, after: 0 });
    await waitFor(() => { const ws = $('#claim-workspace'); return ws && ws.dataset.claimId === '26-0049' && $('.claim-actions [data-action="open-pay"]'); }, { label: 'claim 26-0049' });
    mark('c1:open');

    await sleep(170);
    await clickEl('.claim-actions [data-action="open-pay"]', { dur: 440, pause: 140, after: 0 });
    await waitFor(() => $('#payment-form') && $('#pay-amount') && $('#pay-payee'), { label: 'payment modal' });
    mark('c1:modal');
    await sleep(150);
    await clickEl('#pay-amount', { dur: 360, pause: 70, after: 30 });
    await typeInto('#pay-amount', '1250', { per: 52 });
    await sleep(100);
    await clickEl('#pay-payee', { dur: 340, pause: 70, after: 30 });
    await typeInto('#pay-payee', 'North Shore Restoration', { per: 34 });
    mark('c1:filled');
    await sleep(160);
    await clickEl('button[form="payment-form"]', { dur: 400, pause: 150, after: 0 });
    await waitFor(() => !$('#payment-form') && $('#toasts').textContent.includes('is recorded as paid'), { label: 'payment recorded' });
    mark('c1:paid'); SFX.chime();
    await sleep(300);

    await clickEl('form[data-form="handling-form"] [name="reserve"]', { dur: 420, pause: 80, after: 30 });
    await typeInto('form[data-form="handling-form"] [name="reserve"]', '0', { per: 80 });
    await sleep(90);
    await choose('#h-status', 'closed', { dur: 300, pause: 90, after: 100 });
    await clickEl('form[data-form="handling-form"] button[type="submit"]', { dur: 340, pause: 120, after: 0 });
    await waitFor(() => { const ws = $('#claim-workspace'); const h = ws && $('.claim-title-row h1', ws); return h && /Closed/.test(h.textContent) && $('#toasts').textContent.includes('Claim 26-0049 closed'); }, { label: 'claim 26-0049 closed' });
    mark('c1:closed'); SFX.close();
    await sleep(300);

    /* ----- Claim 3: 26-0059 (not covered) ----- */
    await clickEl('.back-link', { dur: 480, pause: 110, after: 0 });
    await waitFor(() => $('[data-claim-search]') && $('table.claims-table tbody tr'), { label: 'claims list again' });
    mark('c3:list');
    await sleep(190);
    await clickEl('[data-claim-search]', { dur: 360, pause: 80, after: 40 });
    await typeInto('[data-claim-search]', '26-0059', { per: 48 });
    await waitFor(() => { const rows = $$('table.claims-table tbody tr'); return rows.length === 1 && rows[0].dataset.id === '26-0059'; }, { label: 'claim 26-0059 row' });
    await sleep(190);
    await clickEl('table.claims-table tbody tr[data-id="26-0059"]', { dur: 380, pause: 110, after: 0 });
    await waitFor(() => { const ws = $('#claim-workspace'); return ws && ws.dataset.claimId === '26-0059' && $('form[data-form="note-form"] textarea'); }, { label: 'claim 26-0059' });
    mark('c3:open');
    await sleep(620);

    await clickEl('form[data-form="note-form"] textarea', { dur: 430, pause: 100, after: 40, biasY: 0.35 });
    await typeInto('form[data-form="note-form"] textarea', 'Policy excludes ice damage. Called Ruth; denial letter goes out today.', { per: 25 });
    mark('c3:typed');
    await sleep(140);
    await clickEl('form[data-form="note-form"] button[type="submit"]', { dur: 360, pause: 120, after: 0 });
    await waitFor(() => { const ws = $('#claim-workspace'); return ws && ws.dataset.claimId === '26-0059' && $('#toasts').textContent.includes('Note saved') && !$('form[data-form="note-form"] textarea').value; }, { label: 'note saved' });
    mark('c3:noted'); SFX.note();
    await sleep(140);

    await clickEl('form[data-form="handling-form"] [name="reserve"]', { dur: 420, pause: 80, after: 30 });
    await typeInto('form[data-form="handling-form"] [name="reserve"]', '0', { per: 80 });
    await sleep(80);
    await choose('#h-status', 'closed', { dur: 290, pause: 80, after: 90 });
    await clickEl('form[data-form="handling-form"] button[type="submit"]', { dur: 320, pause: 110, after: 0 });
    await waitFor(() => { const ws = $('#claim-workspace'); const h = ws && $('.claim-title-row h1', ws); return h && /Closed/.test(h.textContent) && $('#toasts').textContent.includes('Claim 26-0059 closed'); }, { label: 'claim 26-0059 closed' });
    mark('c3:closed'); SFX.close();
    await sleep(300);

    /* ----- Claim 2: 26-0522 (above Grace's limit) ----- */
    await clickEl('.back-link', { dur: 480, pause: 110, after: 0 });
    await waitFor(() => $('[data-claim-search]') && $('table.claims-table tbody tr'), { label: 'claims list third time' });
    mark('c2:list');
    await sleep(170);
    await clickEl('[data-claim-search]', { dur: 360, pause: 80, after: 40 });
    await typeInto('[data-claim-search]', '26-0522', { per: 48 });
    await waitFor(() => { const rows = $$('table.claims-table tbody tr'); return rows.length === 1 && rows[0].dataset.id === '26-0522'; }, { label: 'claim 26-0522 row' });
    await sleep(190);
    await clickEl('table.claims-table tbody tr[data-id="26-0522"]', { dur: 380, pause: 110, after: 0 });
    await waitFor(() => { const ws = $('#claim-workspace'); return ws && ws.dataset.claimId === '26-0522' && $('.claim-actions [data-action="open-pay"]'); }, { label: 'claim 26-0522' });
    mark('c2:open');
    await sleep(80);

    await clickEl('.claim-actions [data-action="open-pay"]', { dur: 420, pause: 130, after: 0 });
    await waitFor(() => $('#payment-form') && $('[data-action="use-suggested"]'), { label: 'payment modal 2' });
    mark('c2:modal');
    await sleep(110);
    await clickEl('[data-action="use-suggested"]', { dur: 340, pause: 100, after: 0 });
    await waitFor(() => { const inp = $('#pay-amount'), btn = $('[data-action="use-suggested"]'); return inp && btn && inp.value && Math.round(parseFloat(inp.value) * 100) === Number(btn.dataset.cents); }, { label: 'suggested amount' });
    mark('c2:suggested'); SFX.select();
    await sleep(330);
    await clickEl('#pay-payee', { dur: 340, pause: 70, after: 30 });
    await typeInto('#pay-payee', 'Lakeshore Restoration', { per: 34 });
    mark('c2:filled');
    await sleep(180);
    await clickEl('button[form="payment-form"]', { dur: 400, pause: 150, after: 0 });
    await waitFor(() => !$('#payment-form') && $('#toasts').textContent.includes("waiting for a supervisor's signature"), { label: 'payment waiting' });
    mark('c2:waiting'); SFX.hold();
    await sleep(400);

    /* ----- Hand-off to Curtis Bellamy (supervisor) ----- */
    await clickEl('[data-action="logout"]', { dur: 600, pause: 110, after: 0 });
    await waitFor(() => !$('#signin').classList.contains('hidden') && $('[data-action="signin-role"][data-role="SUPERVISOR"]'), { label: 'sign-in again' });
    mark('signin:return');
    await sleep(90);
    await clickEl('[data-action="signin-role"][data-role="SUPERVISOR"]', { dur: 460, pause: 100, after: 0 });
    await waitFor(() => $('[data-action="signin"][data-id="cbellamy"]'), { label: 'Curtis card' });
    await sleep(150);
    await clickEl('[data-action="signin"][data-id="cbellamy"]', { dur: 420, pause: 130, after: 0 });
    await waitFor(() => { const h = $('.greeting-band h1'); return h && /Curtis/.test(h.textContent) && $('.kpi-grid .kpi'); }, { label: 'Curtis Today' });
    mark('curtis:today');
    await sleep(180);
    const queueRow = await waitFor(() => $$('.queue-row').find((a) => a.getAttribute('href') === '#/approvals' && /Lakeshore Restoration/.test(a.textContent)), { label: 'approval queue row' });
    await moveTo(1080, 470, 340);
    await sleep(130);
    await clickEl(queueRow, { dur: 420, pause: 150, after: 0 });
    await waitFor(() => $('.approval-card') && /Lakeshore Restoration/.test($('.approval-cards') ? $('.approval-cards').textContent : ''), { label: 'approvals list' });
    mark('curtis:approvals');
    await sleep(150);
    const card = $$('.approval-card').find((c) => /Lakeshore Restoration/.test(c.textContent));
    await hoverEl(card, { dur: 380, hoverClass: false });
    await sleep(200);
    await clickEl(() => $$('.approval-card').find((c) => /Lakeshore Restoration/.test(c.textContent)).querySelector('[data-action="approve-payment"]'), { dur: 340, pause: 120, after: 0 });
    await waitFor(() => $('#modal-root [data-action="confirm-approve"]'), { label: 'approve modal' });
    mark('curtis:modal');
    await moveTo(880, 430, 420);
    await sleep(340);
    await clickEl('#modal-root [data-action="confirm-approve"]', { dur: 420, pause: 170, after: 0 });
    await waitFor(() => !$('#modal-root .modal') && $('#toasts').textContent.includes('approved') && !($('.approval-cards') && /Lakeshore Restoration/.test($('.approval-cards').textContent)), { label: 'approval done' });
    mark('curtis:approved'); SFX.approve();
    await sleep(360);

    /* ----- Curtis opens the claim from the palette ----- */
    await clickEl('#search-trigger', { dur: 540, pause: 120, after: 0 });
    await waitFor(() => $('#palette-input'), { label: 'palette' });
    mark('palette:open');
    await sleep(80);
    const pInput = center($('#palette-input'), 0.32, 0.5);
    await moveTo(pInput.x, pInput.y, 340);
    await sleep(110);
    await typeInto(() => $('#palette-input'), '26-0522', { per: 44 });
    await waitFor(() => $('#palette .palette-item[href="#/claims/26-0522"]'), { label: 'palette claim result' });
    mark('palette:result');
    await sleep(110);
    await clickEl('#palette .palette-item[href="#/claims/26-0522"]', { dur: 380, pause: 120, after: 0, ensure: false });
    await waitFor(() => { const ws = $('#claim-workspace'); return ws && ws.dataset.claimId === '26-0522' && $('form[data-form="handling-form"] [name="reserve"]'); }, { label: 'claim 26-0522 for Curtis' });
    mark('c2:curtis-open');
    await sleep(80);

    await clickEl('form[data-form="handling-form"] [name="reserve"]', { dur: 420, pause: 80, after: 30 });
    await typeInto('form[data-form="handling-form"] [name="reserve"]', '0', { per: 80 });
    await sleep(80);
    await choose('#h-status', 'closed', { dur: 290, pause: 80, after: 90 });
    await clickEl('form[data-form="handling-form"] button[type="submit"]', { dur: 320, pause: 120, after: 0 });
    await waitFor(() => { const ws = $('#claim-workspace'); const h = ws && $('.claim-title-row h1', ws); return h && /Closed/.test(h.textContent) && $('#toasts').textContent.includes('Claim 26-0522 closed'); }, { label: 'claim 26-0522 closed' });
    mark('c2:closed'); SFX.close();
    await sleep(290);

    /* ----- Reports finale ----- */
    await clickEl('.nav-item[data-nav="reports"]', { dur: 560, pause: 110, after: 0 });
    await waitFor(() => $('.report-kpis .report-kpi') && $('.report-table'), { label: 'reports' });
    mark('reports:open');

    const FADE_AT = 55.2;
    const nowT = (performance.now() - T0) / 1000;
    const budget = Math.max(0, (FADE_AT - 2.1) - nowT);
    const spend = Math.max(0, Math.min(5.2, budget - 1.75));
    const dwell = spend / 4;
    const kpis = $$('.report-kpis .report-kpi');
    for (let i = 0; i < kpis.length; i++) {
      await hoverEl(kpis[i], { dur: i === 0 ? 560 : 300 });
      if (dwell > 0) await sleep(dwell * 1000);
    }
    if (hovered) { hovered.classList.remove('film-hover'); hovered = null; }
    mark('finale:kpis');
    const prodRow = $('.report-grid .report-table tbody tr.clickable');
    if (prodRow) {
      prodRow.scrollIntoView({ block: 'center', behavior: 'smooth' });
      await sleep(860);
      const pr = center(prodRow, 0.4, 0.5);
      await moveTo(pr.x, pr.y, 440);
      prodRow.classList.add('film-hover'); hovered = prodRow;
    }
    mark('reports:finale');
    const afterHover = (performance.now() - T0) / 1000;
    const remain = FADE_AT - afterHover;
    if (remain > 2.7) {
      const officeRow = $$('.report-grid .report-table tbody tr.clickable')[1];
      if (officeRow) {
        await sleep(Math.max(0, (remain - 2.3)) * 1000);
        officeRow.scrollIntoView({ block: 'center', behavior: 'smooth' });
        await sleep(820);
        const or = center(officeRow, 0.34, 0.5);
        if (hovered) hovered.classList.remove('film-hover');
        await moveTo(Math.max(140, or.x), Math.min(940, or.y), 440);
        officeRow.classList.add('film-hover'); hovered = officeRow;
      }
    }
    await finishFade(FADE_AT);
  }

  async function runSafely() {
    try {
      await run();
    } catch (err) {
      mark('error');
      window.__filmError = String((err && err.stack) || err);
      clearTimeout(safety);
      if (!window.__filmDone) {
        fadeOut(1200);
        fadeScore(1600);
        await sleep(1300);
        window.__filmDone = true;
      }
    }
    clearTimeout(safety);
  }
  window.runHarborPineFilm = runSafely;
})();
