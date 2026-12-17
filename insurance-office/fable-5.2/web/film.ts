// ?film=1: a morning that works itself. It is the portal as everybody gets it, on a copy of the books that
// is made when the page opens and thrown away after. A pointer is drawn, keys are struck, and the same
// buttons, rules and server do the rest.
import { post, useFilm } from './api.ts';
import { useVirtual } from './router.ts';
import { clearToasts } from './ui.tsx';
import { Sound } from './sound.ts';

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
let t0 = 0; const now = () => (performance.now() - t0) / 1000;
/** Waits for a moment of the film, so that picture and sound stay together whatever the machine does. */
const at = (s: number) => sleep(Math.max(0, (s - now()) * 1000));

let audio: AudioContext | null = null; let sound: Sound | null = null; let piece: AudioBuffer | null = null;
const tick = (f: (s: Sound, t: number) => void) => { if (sound && audio?.state === 'running') f(sound, audio.currentTime + 0.005); };
function startSound() {
  if (!audio) return; let on = false;
  const wake = () => { if (audio!.state !== 'running') void audio!.resume().catch(() => {}); }; for (const e of ['pointerdown', 'keydown', 'focus', 'visibilitychange']) window.addEventListener(e, wake, { capture: true });
  // The music joins the picture where the picture is, also if the browser only lets it in late.
  const loop = setInterval(() => { if (now() > 61) return clearInterval(loop); if (audio!.state !== 'running') return wake(); if (on || !piece) return; on = true; const s = audio!.createBufferSource(); s.buffer = piece; s.connect(audio!.destination); s.start(audio!.currentTime + 0.02, Math.max(0, now() + 0.02)); }, 30);
}

// ---- the hand
let hand: HTMLElement; let px = 0; let py = 0; let ratio = 1; let under: Element | null = null;
function makeHand() {
  hand = document.createElement('div'); hand.setAttribute('aria-hidden', 'true');
  hand.style.cssText = 'position:fixed;left:0;top:0;width:24px;height:24px;z-index:9999;pointer-events:none;will-change:transform';
  hand.innerHTML = '<svg width="23" height="23" viewBox="0 0 24 24" style="filter:drop-shadow(0 1.5px 2px rgb(0 0 0/.35));display:block;transform-origin:3px 2px;transition:transform .09s"><path d="M4 2.200v17.100l4.500-4.200 2.900 6.500 2.900-1.300-2.900-6.300h6.300z" fill="#14231e" stroke="#fff" stroke-width="1.500" stroke-linejoin="round"/></svg>';
  document.body.append(hand); hand.style.transform = 'translate(100px,0)'; ratio = hand.getBoundingClientRect().left / 100 || 1; put(innerWidth * 0.62, innerHeight * 0.7);
}
function put(x: number, y: number) { px = x; py = y; hand.style.transform = `translate(${x / ratio}px, ${y / ratio}px)`; }
function hover(x: number, y: number) {
  const el = document.elementFromPoint(x, y); if (!el) return; const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window };
  if (el !== under) { const old = under; if (old?.isConnected) old.dispatchEvent(new MouseEvent('mouseout', { ...o, relatedTarget: el })); document.querySelectorAll('.is-hover').forEach((e) => e.classList.remove('is-hover')); for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) e.classList.add('is-hover'); el.dispatchEvent(new MouseEvent('mouseover', { ...o, relatedTarget: old })); under = el; }
  el.dispatchEvent(new MouseEvent('mousemove', o));
}
function glide(x: number, y: number, s: number): Promise<void> {
  const x0 = px; const y0 = py; const d = Math.hypot(x - x0, y - y0); const bend = Math.min(46, d * 0.09) * (x > x0 ? -1 : 1); const a = performance.now(); let lastHover = 0;
  return new Promise((done) => { const f = () => { const k = Math.min(1, (performance.now() - a) / (s * 1000)); const e = k * k * k * (k * (k * 6 - 15) + 10); const off = Math.sin(Math.PI * e) * bend; put(x0 + (x - x0) * e - ((y - y0) / (d || 1)) * off * 0.5, y0 + (y - y0) * e + ((x - x0) / (d || 1)) * off); if (performance.now() - lastHover > 45 || k === 1) { lastHover = performance.now(); hover(px, py); } if (k < 1) requestAnimationFrame(f); else done(); }; f(); });
}
async function find(sel: string | (() => Element | null | undefined), wait = 5000): Promise<HTMLElement | null> { const end = performance.now() + wait; for (;;) { const e = typeof sel === 'string' ? document.querySelector(sel) : sel(); if (e && (e as HTMLElement).getBoundingClientRect().width > 0) return e as HTMLElement; if (performance.now() > end) return null; await sleep(30); } }
const button = (text: string, within = 'body') => () => [...document.querySelectorAll<HTMLElement>(`${within} button`)].find((b) => b.textContent!.replace(/\s+/g, ' ').includes(text) && !(b as HTMLButtonElement).disabled);
const spot = (e: Element, fx = 0.5, fy = 0.55): [number, number] => { const r = e.getBoundingClientRect(); return [r.left + r.width * fx, r.top + r.height * fy]; };
async function reach(sel: Parameters<typeof find>[0], s: number, fx = 0.5, fy = 0.55) { const e = await find(sel); if (e) await glide(...spot(e, fx, fy), s); return e; }
async function press(sel: Parameters<typeof find>[0], s: number, fx = 0.5, fy = 0.55) {
  await reach(sel, s, fx, fy); const e = await find(sel, 1500); if (!e) return; const [x, y] = spot(e, fx, fy); if (Math.hypot(x - px, y - py) > 3) await glide(x, y, 0.16);
  const svg = hand.firstElementChild as SVGElement; svg.style.transform = 'scale(.84)'; tick((z, t) => z.click(t)); const o = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window, button: 0 }; e.classList.add('struck');
  if (e.dispatchEvent(new MouseEvent('mousedown', o))) (e.closest<HTMLElement>('button, input, textarea, [tabindex]') ?? e).focus({ preventScroll: true });
  await sleep(90); svg.style.transform = ''; e.dispatchEvent(new MouseEvent('mouseup', o)); e.click(); setTimeout(() => e.classList.remove('struck'), 200);
}
function strike(key: string, o: KeyboardEventInit = {}) { tick((z, t) => z.key(t)); (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...o })); }
async function write(text: string, cps = 15) {
  let seed = 3; const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const ch of text) { const el = document.activeElement as HTMLInputElement | HTMLTextAreaElement; if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) return; const a = el.selectionStart ?? el.value.length; const b = el.selectionEnd ?? a; const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype; const v = el.value.slice(0, a) + ch + el.value.slice(b); Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, v); el.setSelectionRange?.(a + 1, a + 1); el.dispatchEvent(new InputEvent('input', { bubbles: true, data: ch, inputType: 'insertText' })); tick((z, t) => z.key(t, ch === ' ' ? 0.75 : 1)); await sleep((1000 / cps) * (0.65 + r() * 0.7) + (ch === '.' || ch === ',' ? 70 : 0)); }
}
const bell = (low = false) => tick((z, t) => z.done(t + 0.12, low));

let ready: Promise<unknown> = Promise.resolve();
export async function prepare(): Promise<() => void> {
  const html = document.documentElement; html.dataset.film = '1'; html.style.setProperty('zoom', String(Math.max(1, Math.min(innerWidth / 1536, innerHeight / 864))));
  audio = new AudioContext({ latencyHint: 'interactive' }); sound = new Sound(audio); void audio.resume().catch(() => {});
  ready = Promise.all([fetch('/morning.webm').then((r) => r.arrayBuffer()).then((b) => audio!.decodeAudioData(b)).then((p) => { piece = p; }, () => {}), document.fonts.ready]);
  const { film } = await post<{ film: string }>('/api/film'); useFilm(film); useVirtual();
  return () => { void play(); };
}

async function play() {
  await find('.signin input'); makeHand(); await Promise.race([ready, sleep(1200)]); t0 = performance.now(); startSound();
  const card = (id: string) => () => [...document.querySelectorAll('.urgent')].find((x) => x.textContent!.includes(id));

  // 0:00 Grace signs in.
  await at(1.1); document.querySelector<HTMLInputElement>('.signin input')!.focus(); await write('grace', 9); await at(2.3); strike('Enter');

  // 0:03 Sixty-one open claims, three that can't wait.
  await at(3.5); await reach(card('26-0049'), 0.9, 0.5, 0.45); await at(5.2); await reach(card('26-0373'), 0.6, 0.5, 0.45); 

  // 0:08 The first: money that should have gone out months ago.
  await at(6.9); await press(card('26-0177'), 0.8, 0.5, 0.45); await at(9.0); await reach('.ledger .total td', 0.8, 0.4);
  await at(10.4); await press(button('Pay $', '.next'), 0.7); await at(12.0); await reach('.pay-form .goes', 0.6, 0.35); await at(13.2); await press('.pay-form button.main', 0.5); bell();
  await at(15.2); await press(button('Close it', '.next'), 0.8); await at(16.7); await press(button('Close it', '.dialog footer'), 0.6); bell(true);
  await at(18.2); await reach('.steps .now', 0.7); await at(19.3); await press(button('Morning', '.crumbs'), 0.8);

  // 0:21 The second: more than Grace may pay alone.
  await at(20.9); await press(card('26-0049'), 0.6, 0.5, 0.45); await at(22.2); await reach('.story', 0.6, 0.5, 0.6); await at(23.5); await press(button('Decide', '.next'), 0.7);
  await at(24.6); await write('Called Rachel. She is relieved.', 17); await at(27.1); await press(button('We pay', '.dialog footer'), 0.5); bell();
  await at(28.4); await press(button('Pay $', '.next'), 0.6); await at(29.4); await write('Orrin Falls Clinic', 17); await at(30.8); await reach('.pay-form .goes', 0.5, 0.4); await at(31.9); await press('.pay-form button.main', 0.45);

  // 0:33 Her supervisor signs.
  await at(33.3); clearToasts(); await press('.side .me', 0.9, 0.4); await at(34.4); await press(button('Sign out', '.me-menu'), 0.4); await find('.signin input'); await at(35.5); document.querySelector<HTMLInputElement>('.signin input')!.focus(); await write('curtis', 10); await at(36.7); strike('Enter');
  await at(38.4); await press(() => [...document.querySelectorAll('.sign tbody tr')].find((x) => x.textContent!.includes('26-0049'))?.children[1], 0.9, 0.4); await at(39.9); await press(button('Sign', '.next'), 0.8);
  await at(40.9); await reach('.dialog .facts', 0.5, 0.4, 0.7); await at(42.0); await press(button('Sign, send', '.dialog footer'), 0.5); tick((z, t) => z.pen(t + 0.05)); await sleep(700); bell();
  await at(43.9); await press(button('Close it', '.next'), 0.7); await at(45.0); await press(button('Close it', '.dialog footer'), 0.4); bell(true);

  // 0:46 The third: from the list, by keyboard. It isn't covered.
  await at(46.4); await press(button('Claims', '.side ul'), 0.7, 0.4); await at(47.6); strike('f'); await sleep(260); await write('not cov', 11); await at(49.2); strike('Enter');
  await at(50.2); await press(() => [...document.querySelectorAll('.rows .row')].find((x) => x.textContent!.includes('26-0059')), 0.7, 0.2); await at(51.6); await reach('.verdict', 0.6, 0.5);
  await at(52.8); await press(button('Say no', '.next'), 0.6); await at(54.2); await press(button('Say no', '.dialog footer'), 0.5); bell(true);

  // 0:56 Three done. What it comes to.
  await at(56.0); clearToasts(); await press(button('Numbers', '.side ul'), 0.8, 0.4); await at(57.6); await reach(() => document.querySelectorAll('.tile')[2], 1.1, 0.72, 0.5);
}
