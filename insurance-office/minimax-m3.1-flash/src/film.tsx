import React, { useEffect } from 'react';
import { startSound, clickSound, goodSound, typeSound } from './sound';

// The film drives the real portal: it signs in, works three claims from the
// list to done, sends a payment that needs a second signature, signs it off
// as a supervisor and looks at the numbers. Nothing it does is kept — it all
// happens on a copy of the database, and the morning starts again from the
// top every time.

export const filmHooks: {
  signIn?: (id: string) => void | Promise<void>;
  signOut?: () => void | Promise<void>;
  navigate?: (to: string) => void;
} = {};

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function q<T extends Element>(sel: string): T | null {
  const s = sel.startsWith('[') || sel.startsWith('.') || sel.startsWith('#') ? sel : `[data-testid="${sel}"]`;
  return document.querySelector(s) as T | null;
}

function qa<T extends Element>(sel: string): T[] {
  return Array.from(document.querySelectorAll(sel)) as T[];
}

async function waitFor(sel: string, timeout = 8000): Promise<HTMLElement | null> {
  const t0 = Date.now();
  while (Date.now() - t0 < timeout) {
    const el = q(sel);
    if (el) return el as HTMLElement;
    await wait(120);
  }
  return null;
}

function click(el: Element | null, sound = true) {
  if (!el) return false;
  (el as HTMLElement).click();
  if (sound) clickSound();
  return true;
}

async function clickWhen(sel: string, timeout = 8000): Promise<boolean> {
  const el = await waitFor(sel, timeout);
  if (!el) return false;
  await wait(160);
  return click(el);
}

function setValue(el: Element | null, value: string) {
  if (!el) return;
  const input = el as HTMLInputElement | HTMLTextAreaElement;
  const proto = input.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set;
  if (setter) setter.call(input, value);
  else input.value = value;
  input.dispatchEvent(new Event('input', { bubbles: true }));
  typeSound();
}

async function typeInto(sel: string, text: string, perChar = 45) {
  const el = await waitFor(sel);
  if (!el) return;
  setValue(el, '');
  await wait(80);
  for (const ch of text) {
    setValue(el, (el as HTMLInputElement).value + ch);
    await wait(perChar);
  }
}

// ------------------------------------------------------------------ loop ---

let loopStarted = false;

// The loop lives outside the component on purpose: the film signs in and out,
// and the app swaps the page under it, but the morning has to keep running.
function startFilm() {
  if (loopStarted) return;
  loopStarted = true;
  (async () => {
    for (;;) {
      try {
        await scene();
      } catch (e) {
        // keep going: the film should not stop half way through
        console.warn('film step', e);
      }
      await wait(1500);
      // sign out before the copy is thrown away, so nothing is left half loaded
      try { await filmHooks.signOut?.(); } catch { /* already out */ }
      await wait(400);
      try {
        await fetch('/api/film/reset', { method: 'POST', headers: { 'x-film': '1' } });
      } catch { /* ignore */ }
      await wait(1000);
      window.scrollTo(0, 0);
    }
  })();
}

export default function Film() {
  useEffect(() => {
    startSound();
    startFilm();
  }, []);

  return null;
}

// ----------------------------------------------------------------- scene ---

// the three claims of the morning
const FIRST = '26-0223';   // the one that has been sitting
const SECOND = '26-0585';  // small enough for her to sign herself
const THIRD = '26-0352';   // more than she may sign for

async function openBySearch(claimId: string, pause = 1800): Promise<boolean> {
  const search = await waitFor('[data-testid="global-search"]');
  if (!search) return false;
  click(search);
  await wait(400);
  await typeInto('[data-testid="global-search"]', claimId, 60);
  await wait(1100);
  const item = q('.searchpanel .item');
  if (item) click(item);
  else {
    console.warn('film: nothing found for', claimId);
    filmHooks.navigate?.(`/claims/${claimId}`);
  }
  const page = await waitFor('claim-page', 10000);
  if (!page) return false;
  await wait(pause);
  return true;
}

async function pay(payee: string, amount: string) {
  await clickWhen('pay-btn');
  await wait(900);
  await typeInto('[data-testid="pay-payee"]', payee, 38);
  await wait(500);
  const box = await waitFor('[data-testid="pay-amount"]');
  if (box) setValue(box, amount);
  await wait(700);
  await clickWhen('pay-submit');
  await wait(1900);
}

async function scene() {
  // 0. every morning starts at the sign-in screen
  try { await filmHooks.signOut?.(); } catch { /* already out */ }
  await wait(800);
  await waitFor('signin-praman', 12000);
  await wait(1800);
  if (!await clickWhen('signin-praman')) return;

  // 1. the adjuster's morning
  await waitFor('today-page', 12000);
  await wait(2600);

  // 2. the first claim that cannot wait — from the list, to done
  const urgent = q(`[data-testid="urgent-${FIRST}"]`) || q('[data-testid^="urgent-"]');
  if (urgent) {
    click(urgent);
    await waitFor('claim-page', 10000);
    await wait(2000);

    // a note, the way it happened
    await clickWhen('add-note');
    await wait(700);
    await typeInto('[data-testid="note-body"]', 'Called the repairer. Booked for Thursday morning. Will send the invoice when it is done.', 18);
    await wait(800);
    await clickWhen('note-save');
    await wait(1400);

    // what it is going to cost, set aside
    const reserve = await waitFor('[data-testid="reserve-input"]');
    if (reserve) {
      setValue(reserve, '4250.00');
      await wait(400);
      await clickWhen('reserve-save');
      await wait(1200);
    }

    // and the decision
    await clickWhen('status-btn');
    await wait(1600);
  }

  // 3. the list, and a small claim she can sign herself
  filmHooks.navigate?.('/claims?scope=mine');
  await waitFor('claims-page', 10000);
  await wait(2200);

  if (await openBySearch(SECOND)) {
    await pay('Birchmere Auto Body', '5670.72');
  }

  // 4. the claim with the big bill
  filmHooks.navigate?.('/claims?scope=mine');
  await waitFor('claims-page', 10000);
  await wait(2400);

  if (await openBySearch(THIRD)) {
    await pay('Kettle Creek Builders', '12061.37');
  }

  // 5. the queue of payments waiting for a signature
  filmHooks.navigate?.('/payments?status=waiting');
  await waitFor('payments-page', 10000);
  await wait(2200);

  // 6. hand over to the supervisor
  await clickWhen('user-chip');
  await wait(700);
  const signOut = qa('.rail-item').find((b) => (b.textContent || '').includes('Sign out')) as HTMLElement | undefined;
  click(signOut);
  await waitFor('signin-moakes', 10000);
  await wait(1200);
  await clickWhen('signin-moakes');
  await waitFor('today-page', 12000);
  await wait(2600);

  // 7. the queue, and the signature
  filmHooks.navigate?.('/payments?status=waiting');
  await waitFor('payments-page', 10000);
  await wait(1400);
  const row = qa('tbody tr').find((r) => (r.textContent || '').includes('Kettle Creek Builders'));
  const sign = (row?.querySelector('[data-testid^="approve-"]') as HTMLElement | null)
    || q('[data-testid^="approve-"]');
  if (sign) {
    click(sign);
    await wait(1400);
    goodSound();
    await wait(1600);
  }

  // 8. the numbers
  filmHooks.navigate?.('/reports');
  await waitFor('reports-page', 10000);
  await wait(3400);

  // 9. and the trail it left
  filmHooks.navigate?.('/claims?scope=mine');
  await waitFor('claims-page', 10000);
  await wait(2200);
}
