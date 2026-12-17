// The film: the real app, driven by a player who knows what she is doing. Nothing here draws on top of the page.
import * as C from './core.js';
import * as A from './audio.js';

const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function runFilm(UI) {
  const { store, ui } = UI;
  document.body.classList.add('film');

  // sound: try now, and the moment the browser lets us
  const wake = async () => {
    const s = await A.enable();
    if (s === 'running') { A.startMusic({ bpm: 84, vol: 1.0 }); detach(); }
  };
  const evs = ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'keydown', 'keyup', 'touchstart', 'touchend', 'click', 'wheel', 'focus', 'visibilitychange'];
  const detach = () => evs.forEach(e => window.removeEventListener(e, wake, true));
  evs.forEach(e => window.addEventListener(e, wake, true));
  await wake();
  setInterval(() => { if (A.isOn() && A.state() !== 'running') A.tryResume().then(s => { if (s === 'running') { A.startMusic({ bpm: 84, vol: 1.0 }); } }); }, 700);

  const press = async (key, wait = 380) => {
    // the key lights up in the hint bar, then the app handles it exactly as it would a real key
    const k2 = key === 'Space' ? ' ' : key;
    const label = key.length === 1 ? key.toUpperCase() : key;
    const el = document.querySelector(`#keys kbd[data-k="${label}"], #keys kbd[data-k="${key}"]`) || document.querySelector(`#top kbd[data-k="${label}"]`);
    if (el) { el.classList.add('hot'); setTimeout(() => el.classList.remove('hot'), 260); }
    A.cue('key');
    UI.onKey({ key: k2, ctrlKey: false, metaKey: false, altKey: false, target: document.body, preventDefault() { } });
    await sleep(wait);
  };

  const workIndex = pred => C.buildWork(store).findIndex(pred);
  const gotoWork = async (pred, pace = 260) => {
    let i = workIndex(pred); if (i < 0) return false;
    let guard = 0;
    while (ui.cur.open !== i && guard++ < 40) { await press(ui.cur.open < i ? 'j' : 'k', pace); i = workIndex(pred); if (i < 0) return false; }
    return true;
  };
  const isProp = id => w => w.type === 'proposal' && (w.m.bank.includes(id) || w.m.books.includes(id));

  const play = async () => {
    store.events = []; store.checked = new Set(); store.rebuild(); ui.screen = 'open'; ui.cur = { open: 0, matched: 0, stmt: 0, owner: 0 };
    ui.selKey = null; ui.picker = null; ui.drawer = null; ui.menu = null; ui.filter = 'all'; ui.q = ''; ui.expanded = new Set();
    const t0 = performance.now();
    const at = async s => { const d = s * 1000 - (performance.now() - t0); if (d > 0) await sleep(d); };

    // 0 - 3.4 s: the year opens
    ui.introP = 0; UI.render();
    A.cue('open');
    const intro = 2600; const ti = performance.now();
    await new Promise(res => { const f = () => { const p = Math.min(1, (performance.now() - ti) / intro); ui.introP = 1 - Math.pow(1 - p, 3); UI.render({ noScroll: true }); if (p < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    ui.introP = 1; UI.render();

    // 3.4 - 12 s: the easy ones, each with its reason
    await at(3.6);
    await press('2', 500);
    for (let i = 0; i < 3; i++) { await press('j', 300); }
    await press('Space', 300); await press('Space', 300); await press('Space', 300);
    await at(7.0);
    await press('f', 650); await press('f', 650); await press('f', 1500);       // one payment, several bills
    await press('/', 500);
    for (const ch of 'penhallow') {                                              // find one by typing
      const inp = document.querySelector('#mq');
      if (inp) { inp.value += ch; inp.dispatchEvent(new Event('input', { bubbles: true })); A.cue('key'); }
      await sleep(120);
    }
    await sleep(1200);
    await press('Escape', 500);
    await press('j', 600);
    await at(11.6);

    // 11.6 - 33 s: the ones that took thought
    await press('1', 700);
    await at(12.6);
    // an entry written twice: agree and move on
    await press('Enter', 900);
    await at(14.0);
    // a typed-wrong amount
    await gotoWork(isProp('B0127'), 330);
    await sleep(1500);
    await press('Enter', 1100);
    await at(18.4);
    // a bill paid in two pieces
    await gotoWork(isProp('E0520'), 330);
    await sleep(1400);
    await press('Enter', 1100);
    await at(22.6);
    // one the matcher was not sure about: say no, and match it by hand
    await gotoWork(isProp('B0395'), 330);
    await sleep(1200);
    await press('x', 1000);
    await gotoWork(w => w.type === 'single' && w.side === 'bank' && w.ids.includes('B0395'), 330);
    await sleep(700);
    await press('m', 1100);
    // the books side: the likely entry is on top; take it
    await press('Space', 1000);
    await press('Enter', 1500);
    await at(31.6);

    // 31.6 - 44 s: it adds up
    await press('3', 1200);
    A.cue('adds');
    await at(34.4);
    for (let i = 0; i < 5; i++) await press('j', 330);
    await press('Enter', 2200);                           // the lines behind a number
    await press('Escape', 500);
    await press('j', 400); await press('Enter', 2000);
    await press('Escape', 500);
    await at(44.0);

    // 44 - 56.5 s: what the owner has to hear
    await press('4', 1200);
    A.cue('alert');
    await at(46.8);
    await press('Enter', 2600);                           // the account the money went to
    await press('Escape', 500);
    await press('j', 600); await press('Enter', 2400);
    await press('Escape', 500);
    await at(53.4);
    await press('j', 500); await press('j', 500); await press('Enter', 2000);
    await press('Escape', 400);
    await at(56.4);

    // 56.4 - 60 s: the page for the accountant
    await press('5', 800);
    const rw = document.querySelector('[data-scroll="rep"]');
    const ts = performance.now();
    await new Promise(res => { const f = () => { const p = (performance.now() - ts) / 2600; if (rw) rw.scrollTop = p * 340; if (p < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    await at(60.2);
  };

  // it plays through and, if it is still being watched, plays again from the same place
  for (; ;) { try { await play(); } catch (e) { console.error(e); await sleep(500); } }
}
