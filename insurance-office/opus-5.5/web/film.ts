// A morning, played by the portal itself: /?film=1
// Nothing here draws anything over the portal but a mouse pointer. It presses the keys and clicks the buttons a person would,
// and the server answers as it always does, from a copy of the first morning that belongs to this window and is gone with it.
import { batch } from '@preact/signals';
import { post, setFilm } from './lib/api.ts';
import { virtual } from './lib/router.ts';
import { applyTheme, pulse, roomy, start } from './lib/store.ts';
import { cue, endMusic, setSound } from './lib/sound.ts';

const ZOOM = 1.15;
let t0 = 0;
const wait = (s: number) => new Promise<void>(r => setTimeout(r, s * 1000));
/** The film keeps to the clock: a slow moment is made up for in the next pause. */
const until = (s: number) => wait(Math.max(0, t0 + s - performance.now() / 1000));
const find = async (sel: string, text?: string, patience = 4): Promise<HTMLElement | null> => {
  for (let i = 0; i < patience * 30; i++) {
    const el = [...document.querySelectorAll<HTMLElement>(sel)].find(e => e.offsetParent && (!text || e.textContent!.includes(text)));
    if (el) return el;
    await wait(1 / 30);
  }
  console.warn('The film did not find', sel, text ?? '');
  return null;
};

// ---- the pointer
const pointer = document.createElement('div');
pointer.setAttribute('aria-hidden', 'true');
pointer.style.cssText = 'position:fixed;left:0;top:0;width:24px;height:24px;z-index:1000;pointer-events:none;filter:drop-shadow(0 1px 2px rgb(0 0 0/.35));will-change:transform';
pointer.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24"><path d="M5 2.5v16.6l4.3-4 2.7 6.2 2.9-1.3-2.7-6h5.9z" fill="#111" stroke="#fff" stroke-width="1.4" stroke-linejoin="round"/></svg>';
let x = 1250, y = 900, over: Element[] = [];
const place = () => { pointer.style.transform = `translate(${x - 5}px,${y - 2.5}px)`; };
function hover() {
  const now: Element[] = [];
  for (let e = document.elementFromPoint(x, y); e; e = e.parentElement) now.push(e);
  for (const e of over) if (!now.includes(e)) { e.classList.remove('film-over'); e.dispatchEvent(new PointerEvent('pointerleave', { clientX: x, clientY: y })); }
  for (const e of now) if (!over.includes(e)) { e.classList.add('film-over'); e.dispatchEvent(new PointerEvent('pointerenter', { clientX: x, clientY: y })); }
  over = now;
}
async function moveTo(tx: number, ty: number, seconds?: number) {
  const sx = x, sy = y, d = Math.hypot(tx - sx, ty - sy), T = seconds ?? Math.min(0.95, 0.26 + d / 1900), bend = Math.min(46, d * 0.07) * (tx > sx ? -1 : 1);
  const a = performance.now();
  await new Promise<void>(done => {
    const f = () => {
      const u = Math.min(1, (performance.now() - a) / 1000 / T), e = u * u * u * (10 - 15 * u + 6 * u * u);
      x = sx + (tx - sx) * e; y = sy + (ty - sy) * e + Math.sin(Math.PI * e) * bend;
      place(); hover();
      u < 1 ? requestAnimationFrame(f) : done();
    };
    f();
  });
}
async function to(el: HTMLElement | null, fx = 0.5, fy = 0.55, seconds?: number) { if (!el) return; const r = el.getBoundingClientRect(); await moveTo(r.left + r.width * fx, r.top + r.height * fy, seconds); }
async function click(el: HTMLElement | null, fx = 0.5, fy = 0.55) {
  if (!el) return;
  await to(el, fx, fy);
  await wait(0.1);
  const o = { bubbles: true, cancelable: true, clientX: x, clientY: y };
  pointer.firstElementChild!.animate([{ transform: 'scale(1)' }, { transform: 'scale(.84)' }, { transform: 'scale(1)' }], { duration: 190 });
  el.dispatchEvent(new PointerEvent('pointerdown', o)); el.dispatchEvent(new PointerEvent('pointerup', o));
  if (!el.closest('.btn')) cue('click');
  if (el.matches('input,textarea,button')) el.focus({ preventScroll: true });
  el.click();
  await wait(0.05); hover();
}

// ---- the keyboard
function press(key: string, mods: KeyboardEventInit = {}) {
  const el = (document.activeElement ?? document.body) as HTMLElement;
  const e = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...mods });
  cue('key');
  el.dispatchEvent(e);
  if (key === 'Enter' && !e.defaultPrevented && el instanceof HTMLInputElement) el.form?.requestSubmit();
}
async function keys(list: string[], gap = 0.2) { for (const k of list) { press(k); await wait(gap); } }
async function type(text: string, pace = 0.052) {
  for (const ch of text) {
    const el = document.activeElement as HTMLInputElement | HTMLTextAreaElement;
    if (!('value' in el)) return;
    const set = Object.getOwnPropertyDescriptor(el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value')!.set!;
    const a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a;
    set.call(el, el.value.slice(0, a) + ch + el.value.slice(b));
    el.setSelectionRange?.(a + 1, a + 1);
    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: ch, inputType: 'insertText' }));
    cue('key');
    await wait(pace * (0.6 + Math.random() * 0.8) * (ch === ' ' ? 1.25 : ch === '.' ? 2.4 : 1));
  }
}
/** The pointer above is not the real one, so what the pages do on :hover is given to what it is over. */
function hoverRules() {
  for (const s of [...document.styleSheets]) {
    let rules: CSSRuleList;
    try { rules = s.cssRules; } catch { continue; }
    const more = [...rules].filter((r): r is CSSStyleRule => r instanceof CSSStyleRule && r.selectorText.includes(':hover')).map(r => r.cssText.replaceAll(':hover', '.film-over'));
    for (const m of more) s.insertRule(m, s.cssRules.length);
  }
}

export async function film(draw: () => void) {
  const { film: id } = await post<{ film: string }>('/api/film');
  batch(() => { virtual.on = true; setFilm(id); });
  applyTheme();
  await Promise.all([document.fonts.load('600 16px "Libre Franklin Variable"'), start()]);
  draw();
  document.documentElement.style.cursor = 'none';
  // larger, as with Ctrl and +, because a film is often watched on less than a whole screen
  const app = document.getElementById('app')!; app.style.zoom = String(ZOOM); roomy.value = innerWidth / ZOOM >= 1700;
  hoverRules();
  document.body.append(pointer); place();
  setSound('music');
  await find('.desks button');
  t0 = performance.now() / 1000;
  try { await morning(); } catch (e) { console.error('The film stopped:', e); }
}

async function morning() {
  // Grace sits down.
  await until(0.7); void moveTo(820, 470, 0.9);
  await until(1.0); await type('grace', 0.1);
  await until(2.1); press('Enter');

  // Sixty-one open claims. Which three cannot wait?
  await find('.urgent-card');
  await until(3.1); await to(await find('.urgent-card'), 0.42, 0.42, 0.7);
  await until(4.6); await to((document.querySelectorAll('.urgent-card')[1] as HTMLElement) ?? null, 0.4, 0.42, 0.55);
  await until(5.7); await to((document.querySelectorAll('.urgent-card')[2] as HTMLElement) ?? null, 0.4, 0.42, 0.55);

  // All of them, in order. The first one.
  await until(7.2); press('g'); await wait(0.22); press('c');
  await find('.gbody .grow');
  await until(8.6); await keys(['j', 'j', 'j', 'j'], 0.17);
  await until(9.7); await keys(['k', 'k', 'k', 'k'], 0.12);
  await until(10.6);
  const rachel = await find('.gbody .grow', 'Rachel Palmquist');
  if (rachel?.classList.contains('at')) press('Enter'); else await click(rachel, 0.16);

  // One: a cyclist, $22,672.30, undecided since April.
  await find('.claim-main .money');
  await until(11.5); await to(await find('.what'), 0.35, 0.8, 0.6);
  await until(12.6); await to(await find('.sum .line'), 0.55, 0.6, 0.7);
  await until(13.8); press('d');
  await until(15.0); await click(await find('.work .btn-main', 'We pay'));
  await until(16.6); press('p');
  await find('.work input[name=payee]');
  await until(17.6); { const i = await find('.work input[name=payee]') as HTMLInputElement | null; await click(i, 0.3); i?.select(); }
  await type('Birchmere Physical Therapy', 0.042);
  await until(20.4); await to(await find('.says'), 0.5, 0.5, 0.45);
  await until(21.8); press('Enter');

  // Two: ice, and no ice on the policy.
  await until(23.9); await click(await find('.q', 'Ruth Wozniak'), 0.4);
  await until(25.3); await to(await find('.cover .no'), 0.4, 0.5, 0.6);
  await until(26.8); press('n');
  await wait(0.25); await type('Called Ruth, went through the policy together. Ice is not on it.', 0.043);
  await until(30.6); press('Enter', { ctrlKey: true });
  await until(31.7); press('d');
  await until(33.6); await click(await find('.work .btn-main'));

  // Three: the last of the carport.
  await until(35.6); await click(await find('.q', 'Bernice Forsythe'), 0.4);
  await until(37.0); press('p');
  await until(38.6); await to(await find('.says'), 0.5, 0.5, 0.5);
  await until(39.5); await click(await find('.work .btn-main', 'Pay'));
  await until(41.2); press('c');
  await until(42.9); press('Enter');

  // Back to the list: two fewer.
  await until(44.7); press('Escape');

  // Curtis runs the team. What Grace sent him is there.
  await until(46.4); await click(await find('.me'));
  await until(47.2); await click(await find('.menu-item'));
  await find('.desks button');
  await until(48.3); await type('curtis', 0.07);
  await until(48.95); press('Enter');
  await find('.sign li');
  await until(50.3); await to(await find('.sign li', 'Rachel Palmquist'), 0.35, 0.5, 0.6);
  await until(51.3); { const row = await find('.sign li', 'Rachel Palmquist'); await click([...(row?.querySelectorAll<HTMLElement>('.btn') ?? [])].find(b => b.textContent!.startsWith('Sign')) ?? null); }

  // And the numbers it all adds up to.
  await until(53.3); press('g'); await wait(0.2); press('n');
  await find('.ratio');
  await until(54.6); endMusic();
  await until(55.0); await to(await find('.mcol[aria-label^="Aug"]'), 0.5, 0.5, 0.8);
  // every number opens its rows, and the last line of the list is the number
  await until(56.4); await click(await find('.tiles a:nth-child(3)'), 0.3);
  await find('.gfoot');
  await until(57.8); await to((await find('.gfoot'))?.querySelectorAll<HTMLElement>('.right b')[0] ?? null, 0.5, 0.6, 0.7);
  void pulse();
}
