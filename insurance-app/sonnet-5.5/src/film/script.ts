// The film: a customer's bad evening, played on the real app by a script that taps real buttons.
import { getState } from '../lib/store';
import { sound } from '../lib/sound';
import { finger } from './indicator';

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const $ = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

async function waitFor(id: string, timeout = 9000): Promise<HTMLElement | null> {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const el = $(id);
    if (el && el.getBoundingClientRect().width > 0) return el;
    await sleep(60);
  }
  return null;
}

function isInView(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  return r.top >= 70 && r.bottom <= window.innerHeight - 40;
}

async function reveal(el: HTMLElement) {
  if (isInView(el)) return;
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  await sleep(550);
}

function press(el: HTMLElement, x: number, y: number) {
  const base = { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, view: window } as any;
  try {
    el.dispatchEvent(new PointerEvent('pointerdown', { ...base, pointerType: 'touch', isPrimary: true }));
  } catch {}
  el.dispatchEvent(new MouseEvent('mousedown', base));
  setTimeout(() => {
    try {
      el.dispatchEvent(new PointerEvent('pointerup', { ...base, pointerType: 'touch', isPrimary: true }));
    } catch {}
    el.dispatchEvent(new MouseEvent('mouseup', base));
    el.dispatchEvent(new MouseEvent('click', base));
  }, 90);
}

export interface Film {
  t0: number;
  at: (sec: number) => Promise<void>;
  tap: (id: string, opts?: { after?: number; optional?: boolean }) => Promise<boolean>;
  type: (id: string, text: string, perChar?: number) => Promise<void>;
  scrollBy: (px: number, ms?: number) => Promise<void>;
}

function scroller(): HTMLElement | null {
  // the main scrolling area of the current screen
  const all = Array.from(document.querySelectorAll<HTMLElement>('div')).filter((d) => {
    const s = getComputedStyle(d);
    return (s.overflowY === 'auto' || s.overflowY === 'scroll') && d.scrollHeight > d.clientHeight + 8 && d.clientHeight > 200;
  });
  return all.sort((a, b) => b.clientHeight - a.clientHeight)[0] ?? null;
}

export function makeFilm(): Film {
  const t0 = Date.now();
  return {
    t0,
    async at(sec) {
      const wait = sec * 1000 - (Date.now() - t0);
      if (wait > 0) await sleep(wait);
    },
    async tap(id, opts = {}) {
      const el = await waitFor(id, opts.optional ? 1500 : 9000);
      if (!el) return false;
      await reveal(el);
      const r = el.getBoundingClientRect();
      const x = r.left + Math.min(r.width / 2, r.width * 0.55);
      const y = r.top + r.height / 2;
      await finger.moveTo(x, y);
      await finger.press();
      press(el, x, y);
      await sleep(opts.after ?? 350);
      return true;
    },
    async type(id, text, perChar = 38) {
      const el = (await waitFor(id)) as HTMLInputElement | HTMLTextAreaElement | null;
      if (!el) return;
      await reveal(el);
      const r = el.getBoundingClientRect();
      await finger.moveTo(r.left + r.width * 0.4, r.top + r.height / 2);
      await finger.press();
      el.focus();
      const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value')!.set!;
      let v = '';
      for (const ch of text) {
        v += ch;
        setter.call(el, v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        await sleep(perChar);
      }
    },
    async scrollBy(px, ms = 700) {
      const s = scroller();
      if (!s) return;
      s.scrollBy({ top: px, behavior: 'smooth' });
      await sleep(ms);
    },
  };
}

/**
 * Pacing: every pause is a *minimum* hold measured from now (never an absolute clock time), so a slow computer or a
 * recorder that eats CPU stretches the film instead of squashing the important moments (saved-on-phone, the card, the answer).
 * On a normal machine the whole story takes about 56 seconds.
 */
export async function runFilm() {
  const app = (window as any).__app;
  const f = makeFilm();
  const hold = (sec: number) => sleep(sec * 1000);
  const beat = (name: string) => console.info(`film ${((Date.now() - f.t0) / 1000).toFixed(1)}s ${name}`);
  sound.rain(true);

  // 0. an ordinary evening on the lake road... and the signal drops
  await hold(1.0);
  app.offline(true);
  beat('signal drops');
  await hold(1.2);

  // 1. something happened
  await f.tap('home-report');
  await f.tap('safe-yes');
  await f.tap('kind-animal');
  await f.tap('use-location', { after: 1100 });
  await f.tap('step-continue');

  // 2. photos (the stand-in camera)
  await f.tap('photo-take');
  await f.tap('shutter', { after: 500 });
  beat('photo taken');
  await f.tap('step-continue');

  // 3. review and save: no signal
  await f.type('note-input', 'Deer on Route 9. Bumper and headlight.', 14);
  await hold(0.5);
  await f.tap('send-claim', { after: 300 });
  beat('saved on phone');
  await hold(3.2); // "Saved on your phone. It has not been sent yet."

  // 4. the officer: proof of insurance, one tap, no signal
  await f.tap('done-show-card');
  beat('card');
  await hold(2.8);
  await f.scrollBy(300, 1100);
  await hold(1.0);

  // 5. signal is back: the claim goes by itself, once
  sound.rain(false);
  sound.pad([174.61, 220, 261.63, 329.63, 392], 10, 0.03); // a warm chord as the rain stops
  app.offline(false);
  beat('signal back');
  await hold(2.2); // "Signal is back" + "Your claim was sent"

  // 6. the adjuster's first answer
  const gotToast = await f.tap('toast-sent', { optional: true, after: 300 });
  if (!gotToast) {
    // the toast came and went (slow machine): go to the claim the ordinary way
    await f.tap('tab-claims');
    const el = Array.from(document.querySelectorAll<HTMLElement>('[data-testid^="claim-"]')).find((e) => /animal/i.test(e.textContent || ''));
    if (el) {
      el.setAttribute('data-testid', 'claim-film');
      await f.tap('claim-film');
    }
  }
  setTimeout(() => sound.pad([220, 261.63, 329.63, 392, 493.88], 11, 0.028), 5500);
  await f.tap('tab-messages', { optional: true, after: 300 });
  await waitFor('msg-theirs', 12000); // she types, then writes
  beat('adjuster answers');
  await hold(4.0); // time to read
  await f.scrollBy(420, 1000);
  await hold(1.0);
  await f.tap('tab-progress', { optional: true });
  await hold(1.6);
  await f.tap('answer-drive-yes', { optional: true, after: 400 });
  beat('quick answer');
  sound.pad([130.81, 196, 329.63, 493.88, 587.33], 12, 0.03);
  await waitFor('typing', 5000);
  await hold(4.5); // her answer arrives and stays
  await f.at(54.5); // (never shortens anything: only fills the last seconds on a fast machine)
  beat('end');
  finger.hide();
}
