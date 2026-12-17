/**
 * The film: /?film=1
 *
 * Nobody touches the screen, so this plays the app like a person would:
 * it finds the real buttons, moves a visible fingertip to them and presses
 * them. Nothing here draws captions or fakes a screen: every screen you see
 * is the app itself, talking to the same API as always.
 *
 * The story: June hits a deer on County Road 9 on a wet evening. No signal.
 * She reports it anyway, shows her card to the officer, the signal comes
 * back, the claim goes out, and Tom the adjuster answers.
 */
import { useEffect } from 'react';
import { getState, setForcedOffline, subscribe } from '../lib/store';
import { sfx } from '../lib/sfx';

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

function visible(el: Element): boolean {
  const r = (el as HTMLElement).getBoundingClientRect();
  if (r.width < 2 || r.height < 2) return false;
  const st = getComputedStyle(el as HTMLElement);
  if (st.display === 'none' || st.visibility === 'hidden') return false;
  // is it (or its screen) actually on top?
  const cx = Math.min(Math.max(r.left + r.width / 2, 1), window.innerWidth - 1);
  const cy = Math.min(Math.max(r.top + r.height / 2, 1), window.innerHeight - 1);
  if (r.bottom < 0 || r.top > window.innerHeight) return true; // off-screen: may need scrolling
  const top = document.elementFromPoint(cx, cy);
  return !!top && (el.contains(top) || top.contains(el) || !!top.closest('[data-film-finger]'));
}

function find(testID: string): HTMLElement | null {
  const all = Array.from(document.querySelectorAll(`[data-testid="${testID}"]`));
  for (let i = all.length - 1; i >= 0; i--) if (visible(all[i])) return all[i] as HTMLElement;
  return null;
}

async function waitFor(testID: string, timeout = 12000): Promise<HTMLElement | null> {
  const t0 = performance.now();
  for (;;) {
    const el = find(testID);
    if (el) return el;
    if (performance.now() - t0 > timeout) return null;
    await sleep(80);
  }
}

/* ---------- the fingertip ---------- */

let finger: HTMLDivElement | null = null;
let fx = 0;
let fy = 0;

function makeFinger() {
  finger = document.createElement('div');
  finger.setAttribute('data-film-finger', '1');
  finger.setAttribute('aria-hidden', 'true');
  Object.assign(finger.style, {
    position: 'fixed',
    left: '0px',
    top: '0px',
    width: '58px',
    height: '58px',
    marginLeft: '-29px',
    marginTop: '-29px',
    borderRadius: '50%',
    background: 'rgba(255,255,255,0.28)',
    border: '3px solid rgba(255,255,255,0.92)',
    boxShadow: '0 0 0 2px rgba(0,0,0,0.35), 0 6px 18px rgba(0,0,0,0.45)',
    pointerEvents: 'none',
    zIndex: '99999',
    opacity: '0',
    transition: 'transform 520ms cubic-bezier(.3,.1,.2,1), opacity 300ms ease, width 120ms ease, height 120ms ease, margin 120ms ease, background 120ms ease',
    willChange: 'transform',
  } as CSSStyleDeclaration);
  fx = window.innerWidth * 0.62;
  fy = window.innerHeight + 60;
  finger.style.transform = `translate(${fx}px, ${fy}px)`;
  document.body.appendChild(finger);
}

async function moveTo(x: number, y: number) {
  if (!finger) return;
  const dist = Math.hypot(x - fx, y - fy);
  const ms = Math.max(260, Math.min(620, dist * 1.1));
  finger.style.transitionDuration = `${ms}ms, 300ms, 120ms, 120ms, 120ms, 120ms`;
  finger.style.opacity = '1';
  finger.style.transform = `translate(${x}px, ${y}px)`;
  fx = x;
  fy = y;
  await sleep(ms + 60);
}

function ripple(x: number, y: number) {
  const r = document.createElement('div');
  r.setAttribute('aria-hidden', 'true');
  Object.assign(r.style, {
    position: 'fixed',
    left: `${x - 29}px`,
    top: `${y - 29}px`,
    width: '58px',
    height: '58px',
    borderRadius: '50%',
    border: '3px solid rgba(242,184,75,0.95)',
    pointerEvents: 'none',
    zIndex: '99998',
    transition: 'transform 520ms ease-out, opacity 520ms ease-out',
    opacity: '0.95',
  } as CSSStyleDeclaration);
  document.body.appendChild(r);
  requestAnimationFrame(() => {
    r.style.transform = 'scale(2.3)';
    r.style.opacity = '0';
  });
  setTimeout(() => r.remove(), 600);
}

async function tap(testID: string, opts: { timeout?: number; after?: number } = {}): Promise<boolean> {
  const el = await waitFor(testID, opts.timeout ?? 12000);
  if (!el) return false;
  let r = el.getBoundingClientRect();
  if (r.top < 70 || r.bottom > window.innerHeight - 20) {
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    await sleep(520);
    r = el.getBoundingClientRect();
  }
  const x = r.left + Math.min(r.width / 2, r.width - 24);
  const y = r.top + r.height / 2;
  await moveTo(x, y);
  if (finger) {
    finger.style.width = '46px';
    finger.style.height = '46px';
    finger.style.marginLeft = '-23px';
    finger.style.marginTop = '-23px';
    finger.style.background = 'rgba(242,184,75,0.55)';
  }
  ripple(x, y);
  const target = (document.elementFromPoint(x, y) as HTMLElement) || el;
  const init = { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, view: window } as MouseEventInit;
  const inside = el.contains(target) ? target : el;
  inside.dispatchEvent(new MouseEvent('mousedown', init));
  await sleep(130);
  inside.dispatchEvent(new MouseEvent('mouseup', init));
  inside.dispatchEvent(new MouseEvent('click', init));
  if (finger) {
    finger.style.width = '58px';
    finger.style.height = '58px';
    finger.style.marginLeft = '-29px';
    finger.style.marginTop = '-29px';
    finger.style.background = 'rgba(255,255,255,0.28)';
  }
  await sleep(opts.after ?? 1100);
  return true;
}

async function rest() {
  // lift the finger away so it doesn't cover what is being read
  if (!finger) return;
  finger.style.opacity = '0';
}

/** Scroll like a thumb would: ease in, ease out. */
async function scrollBy(testID: string, dy: number, ms = 800) {
  const el = find(testID);
  if (!el) return;
  const from = el.scrollTop;
  const t0 = performance.now();
  await new Promise<void>((resolve) => {
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      el.scrollTop = from + dy * e;
      if (k < 1) requestAnimationFrame(step);
      else resolve();
    };
    requestAnimationFrame(step);
  });
}

function until(pred: () => boolean, timeout: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (pred()) return resolve(true);
    const off = subscribe(() => {
      if (pred()) {
        off();
        clearTimeout(t);
        resolve(true);
      }
    });
    const t = setTimeout(() => {
      off();
      resolve(pred());
    }, timeout);
  });
}

async function play() {
  const t0 = performance.now();
  const at = () => (performance.now() - t0) / 1000;

  // Scene: evening, rain on the car roof, no bars.
  setForcedOffline(true);
  sfx.unlock();
  sfx.rain(true, 0.27);
  await waitFor('home', 15000);
  makeFinger();
  await sleep(1800);

  // 1. Something happened.
  await tap('report', { after: 1100 });
  await tap('safe-ok', { after: 1000 });
  await tap('which-auto', { after: 1000 });
  await tap('what-animal', { after: 1200 });
  await tap('place-cr9', { after: 1100 });

  // 2. Photos. The browser has no camera, so the stand-in takes its place.
  await tap('take-photo', { after: 1100 });
  await tap('camera-shutter', { after: 1100 });
  await tap('camera-shutter', { after: 1400 });
  await tap('camera-done', { after: 1000 });
  await tap('photos-next', { after: 1050 });
  await tap('others-none', { after: 1150 });

  // 3. Check it and send it. There is still no signal.
  await rest();
  await scrollBy('step-review-scroll', 420, 1100);
  await sleep(1300);
  await tap('send-claim', { after: 600 });
  await rest();
  await sleep(2300);

  // 4. The officer walks up. One tap to the card.
  sfx.radio();
  await tap('done-card', { after: 600 });
  await rest();
  await sleep(1800);
  await tap('card-zoom', { after: 600 });
  await rest();
  await sleep(1800);
  await tap('card-done', { after: 1300 });
  await rest();

  // 5. Back up the road, one bar of signal. The claim goes by itself.
  sfx.rain(true, 0.15);
  setForcedOffline(false);
  await until(() => getState().outbox.some((c) => c.state === 'sent'), 9000);
  await sleep(1500);

  // 6. Where is it? Tom has it, and Tom has a question.
  await tap('done-open', { after: 600 });
  await rest();
  await waitFor('ask', 12000);
  await sleep(3400);
  await tap('ask-reply-1', { after: 600 });
  await rest();
  await until(() => (getState().account.claims[0]?.messages.filter((m) => m.from === 'adjuster').length ?? 0) >= 2, 9000);
  await sleep(2100);
  sfx.swell();
  await tap('tab-status', { after: 400 });
  await rest();
  sfx.rain(false);
  (window as any).__film = { done: true, seconds: at() };
  // Stay on the last screen: the tow is coming.
}

export function Film() {
  useEffect(() => {
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      play().catch((e) => {
        (window as any).__film = { error: String(e) };
      });
    };
    const t = setTimeout(start, 350);
    return () => clearTimeout(t);
  }, []);
  return null;
}
