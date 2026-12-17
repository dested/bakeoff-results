/* Tern Street Bindery — the 60-second film.
 * Runs the real desk in film mode: no slides, no captions, no shortcuts.
 * Every change on screen comes from clicking the same controls Orla uses.
 */

import { createScore } from './audio.js';

const FILM_LENGTH = 60;
const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, Math.max(0, ms)));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const easeInOut = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

function waitFor(selector, timeout = 2400) {
  return new Promise((resolve) => {
    const started = performance.now();
    const tick = () => {
      const el = document.querySelector(selector);
      if (el) { resolve(el); return; }
      if (performance.now() - started > timeout) { resolve(null); return; }
      window.requestAnimationFrame(tick);
    };
    tick();
  });
}

class FilmCursor {
  constructor(el) {
    this.el = el;
    this.x = 1584;
    this.y = 902;
    this.raf = 0;
    this.finishMove = null;
    this.pulseTimer = 0;
    this.apply();
  }

  apply() {
    if (this.el) this.el.style.transform = `translate3d(${this.x.toFixed(2)}px, ${this.y.toFixed(2)}px, 0)`;
  }

  moveTo(x, y, duration) {
    if (this.finishMove) { const done = this.finishMove; this.finishMove = null; done(); }
    window.cancelAnimationFrame(this.raf);
    const tx = clamp(x, 12, 1908);
    const ty = clamp(y, 12, 1068);
    if (duration <= 0) {
      this.x = tx; this.y = ty; this.apply();
      return Promise.resolve();
    }
    const sx = this.x;
    const sy = this.y;
    const started = performance.now();
    return new Promise((resolve) => {
      this.finishMove = resolve;
      const step = (now) => {
        const p = Math.min(1, (now - started) / (duration * 1000));
        const e = easeInOut(p);
        this.x = sx + (tx - sx) * e;
        this.y = sy + (ty - sy) * e;
        this.apply();
        if (p < 1) {
          this.raf = window.requestAnimationFrame(step);
        } else {
          this.finishMove = null;
          this.x = tx; this.y = ty; this.apply();
          resolve();
        }
      };
      this.raf = window.requestAnimationFrame(step);
    });
  }

  pulse() {
    if (!this.el) return;
    this.el.classList.remove('clicking');
    void this.el.offsetWidth;
    this.el.classList.add('clicking');
    window.clearTimeout(this.pulseTimer);
    this.pulseTimer = window.setTimeout(() => this.el.classList.remove('clicking'), 260);
  }
}

export async function startFilm(api) {
  if (window.__ternFilmRunning) return;
  window.__ternFilmRunning = true;
  document.documentElement.dataset.filmStep = 'cover';

  const audio = createScore();
  window.__ternFilmAudio = audio;
  audio.start().catch(() => {});
  const pointer = new FilmCursor(document.querySelector('#film-cursor'));
  const view = document.querySelector('#view');
  if (view) view.style.scrollBehavior = 'auto';

  const origin = performance.now();
  const elapsed = () => (performance.now() - origin) / 1000;
  const at = (second) => sleep(origin + second * 1000 - performance.now());
  const mark = (step) => {
    document.documentElement.dataset.filmStep = step;
    window.__ternFilmStep = { step, elapsed: Math.round(elapsed() * 100) / 100 };
  };

  function warn(step, message) {
    document.documentElement.dataset.filmWarn = `${step}: ${message}`;
    console.warn(`[film ${step}] ${message}`);
  }

  async function aim(selector, duration, fx = 0.5, fy = 0.5, step = '') {
    const el = await waitFor(selector);
    if (!el) { warn(step || 'aim', `could not find ${selector}`); return false; }
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) { warn(step || 'aim', `zero-size target ${selector}`); return false; }
    await pointer.moveTo(r.left + r.width * fx, r.top + r.height * fy, duration);
    return true;
  }

  function press(selector, step = '') {
    const el = document.querySelector(selector);
    if (!el) { warn(step || 'press', `could not find ${selector}`); return false; }
    pointer.pulse();
    el.click();
    return true;
  }

  async function typeNote(selector, text, startAt, perChar) {
    const el = await waitFor(selector);
    if (!el) return;
    el.focus({ preventScroll: true });
    el.value = '';
    el.dispatchEvent(new Event('input', { bubbles: true }));
    for (let i = 1; i <= text.length; i += 1) {
      await at(startAt + (i - 1) * perChar);
      if (!document.contains(el)) break;
      el.value = text.slice(0, i);
      try { el.setSelectionRange(i, i); } catch (err) { /* noop */ }
      el.dispatchEvent(new Event('input', { bubbles: true }));
      audio.key();
    }
    await at(startAt + text.length * perChar + 0.06);
  }

  function animateScrollTo(top, duration) {
    const v = document.querySelector('#view');
    if (!v) return Promise.resolve();
    const max = Math.max(0, v.scrollHeight - v.clientHeight);
    const target = clamp(top, 0, max);
    const start = v.scrollTop;
    const delta = target - start;
    if (Math.abs(delta) < 1) return Promise.resolve();
    const started = performance.now();
    return new Promise((resolve) => {
      const step = (now) => {
        const p = Math.min(1, (now - started) / Math.max(1, duration * 1000));
        v.scrollTop = start + delta * easeInOut(p);
        if (p < 1) window.requestAnimationFrame(step);
        else { v.scrollTop = target; resolve(); }
      };
      window.requestAnimationFrame(step);
    });
  }

  async function scrollToSection(title, offset, duration) {
    const v = document.querySelector('#view');
    const heading = Array.from(document.querySelectorAll('#handover-paper .report-h2')).find((h) => h.textContent.includes(title));
    if (!v || !heading) return;
    const section = heading.closest('.report-section') || heading;
    const vr = v.getBoundingClientRect();
    const sr = section.getBoundingClientRect();
    const target = v.scrollTop + (sr.top - vr.top) - offset;
    await animateScrollTo(target, duration);
  }

  /* ---------------------------------------------------------------- */
  /* The film                                                          */
  /* ---------------------------------------------------------------- */

  try {
    audio.section('cover', 5.6);

    /* 0–8.7 — the cover, and opening the year */
    await at(1.5);
    await aim('#open-year-btn', 2.3);
    await at(4.65);
    audio.click();
    press('#open-year-btn');

    await at(5.15);
    audio.section('desk', 5.1);
    mark('desk');
    await pointer.moveTo(815, 365, 1.15);

    await at(6.45);
    await aim('.mini-q[data-qid="review-M0154"]', 1.85, 0.82, 0.5);
    await at(8.65);
    audio.click();
    press('.mini-q[data-qid="review-M0154"]');

    /* 8.7–12.6 — Marlow Paper: check the suggestion, add a note, match */
    mark('tray-marlow');
    await at(9.1);
    audio.section('work', 13.5);
    await aim('#tray-note', 1.0);
    await at(10.2);
    audio.click();
    press('#tray-note');
    await typeNote('#tray-note', 'Checked — three bills total $2,092.22.', 10.42, 0.027);

    await at(11.58);
    await aim('#dock-match-btn', 0.74);
    await at(12.55);
    audio.click();
    press('#dock-match-btn');
    audio.match(1);
    mark('match-marlow');

    /* 12.6–16.3 — accept the deposit suggestion, then open Northlight in the tray */
    await at(13.2);
    await aim('.q-card[data-qid="review-M0145"] [data-action="accept-suggestion"]', 1.2);
    await at(14.55);
    audio.click();
    press('.q-card[data-qid="review-M0145"] [data-action="accept-suggestion"]');
    audio.accept();
    mark('accept-deposit');

    await at(15.0);
    await aim('.q-card[data-qid="review-M0484"] [data-action="review-in-tray"]', 1.15);
    await at(16.3);
    audio.click();
    press('.q-card[data-qid="review-M0484"] [data-action="review-in-tray"]');
    mark('tray-northlight');

    /* 16.3–20.2 — Northlight: the difference is $27.00, so the note says why */
    await at(16.65);
    await aim('#tray-note', 0.8);
    await at(17.6);
    audio.click();
    press('#tray-note');
    await typeNote('#tray-note', 'Bill N82356 is $27.00 less — typing slip.', 17.82, 0.027);

    await at(19.15);
    await aim('#dock-match-btn', 0.8);
    await at(20.15);
    audio.click();
    press('#dock-match-btn');
    audio.match(3);
    mark('match-northlight');

    /* 20.2–22.7 — all three cleared; go to the proof */
    await at(21.25);
    await aim('#nav [data-view="recon"]', 1.25);
    await at(22.65);
    audio.click();
    press('#nav [data-view="recon"]');
    audio.navigate();
    mark('recon');

    /* 22.7–34.0 — reconciliation: the bridge, one step opened, the foot that balances */
    await at(22.9);
    audio.section('proof', 11.2);
    await at(23.9);
    await pointer.moveTo(905, 505, 1.3);
    await at(25.45);
    audio.scroll();
    await animateScrollTo(99999, 2.05);

    await at(27.85);
    await aim('.bridge-row[data-group="bill-diffs"]', 0.95, 0.62, 0.5);
    await at(29.05);
    audio.click();
    press('.bridge-row[data-group="bill-diffs"]');
    audio.drawer();
    mark('recon-drawer');

    await pointer.moveTo(1120, 640, 1.25);
    await at(30.6);
    await pointer.moveTo(1015, 270, 0.62);
    await at(31.25);
    audio.click();
    press('.drawer-backdrop');

    await at(31.6);
    audio.scroll();
    await animateScrollTo(0, 1.45);
    await at(32.45);
    await aim('#nav [data-view="handover"]', 1.25);
    await at(33.95);
    audio.click();
    press('#nav [data-view="handover"]');
    audio.navigate();
    mark('handover');

    /* 34.0–43.5 — the handover pack: top, open items, the owner section */
    await at(34.15);
    audio.section('handover', 9.5);
    await at(34.3);
    await pointer.moveTo(885, 430, 1.45);

    await at(36.3);
    audio.scroll();
    await scrollToSection('What is not matched', 26, 1.55);
    mark('handover-open-items');

    await at(38.4);
    audio.scroll();
    await scrollToSection('For the owner', 22, 1.65);
    mark('handover-owner');

    await at(40.45);
    await pointer.moveTo(1240, 690, 1.25);
    await at(42.15);
    await aim('#nav [data-view="owner"]', 1.1);
    await at(43.45);
    audio.click();
    press('#nav [data-view="owner"]');
    audio.navigate();
    mark('owner');

    /* 43.5–60.0 — what Orla has to tell the owner */
    await at(43.58);
    audio.section('owner', 10.4);
    audio.revealOwner();

    await at(44.2);
    await pointer.moveTo(740, 430, 1.5);
    await at(45.9);
    await pointer.moveTo(1520, 560, 1.15);

    await at(47.2);
    audio.scroll();
    await animateScrollTo(99999, 1.7);
    mark('owner-payments');

    await at(49.05);
    await pointer.moveTo(1660, 392, 0.95);
    await at(50.0);
    await pointer.moveTo(1660, 690, 2.25);
    await at(52.45);
    await pointer.moveTo(1310, 822, 0.85);

    await at(53.35);
    audio.scroll();
    audio.section('resolve', 6.7);
    await animateScrollTo(0, 1.75);
    mark('owner-final');

    await at(54.2);
    await pointer.moveTo(1820, 1014, 1.35);

    await at(59.15);
    audio.finish();
    await at(59.5);
    mark('done');
    document.documentElement.dataset.filmDone = '1';
    await at(FILM_LENGTH);
  } catch (err) {
    console.error('The film stopped early:', err);
    document.documentElement.dataset.filmError = String(err && err.message ? err.message : err);
  }
}
