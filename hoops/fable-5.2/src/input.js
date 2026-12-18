// Keyboard + gamepad input. Two keyboard layouts and up to two pads feed two human "slots".
// Game input is polled (so it is read in the same frame it is used); menus get discrete nav events.

const KB_A = { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], shoot: ['KeyF'], pass: ['KeyG'], shove: ['KeyH'], turbo: ['Space', 'ShiftLeft'] };
const KB_B = { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], shoot: ['Comma', 'Numpad1'], pass: ['Period', 'Numpad2'], shove: ['Slash', 'Numpad3'], turbo: ['KeyM', 'ShiftRight', 'ControlRight', 'Numpad0'] };
const KB_SOLO = { shoot: ['KeyJ'], pass: ['KeyK'], shove: ['KeyL'], turbo: [] };

export function createInput() {
  const down = new Set();
  const navCbs = [], anyCbs = [], pauseCbs = [];
  let mode = '1p'; // '1p': everything drives slot 0. '2p': layout A -> slot 0, layout B -> slot 1
  let navSplit = false;
  let enabled = true;
  const padPrev = [{}, {}, {}, {}];
  const padNavRepeat = [0, 0, 0, 0];
  const out = [mk(), mk()];
  function mk() { return { mx: 0, mz: 0, turbo: false, shoot: false, pass: false, shove: false }; }

  const any = (codes) => { for (let i = 0; i < codes.length; i++) if (down.has(codes[i])) return true; return false; };

  const NAV_A = { KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right', KeyF: 'ok', KeyG: 'ok', Space: 'ok', KeyJ: 'ok', Escape: 'back', Backspace: 'back', KeyH: 'back' };
  const NAV_B = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', Enter: 'ok', NumpadEnter: 'ok', Comma: 'ok', Period: 'ok', Numpad1: 'ok', Slash: 'back' };
  const GAME_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash', 'Enter', 'Backspace', 'Tab', 'Quote']);

  function fireNav(action, slot) { for (const cb of navCbs) cb(action, navSplit ? slot : 0); }
  function fireAny(src) { for (const cb of anyCbs) cb(src); }

  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey && e.code !== 'ControlRight') return;
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) {
      // key repeat is useful for menus only
      if (NAV_A[e.code] && NAV_A[e.code] !== 'ok' && NAV_A[e.code] !== 'back') fireNav(NAV_A[e.code], 0);
      else if (NAV_B[e.code] && NAV_B[e.code] !== 'ok' && NAV_B[e.code] !== 'back') fireNav(NAV_B[e.code], 1);
      return;
    }
    down.add(e.code);
    fireAny('key');
    if (e.code === 'Escape' || e.code === 'KeyP' || e.code === 'Enter') { let used = false; for (const cb of pauseCbs) used = cb(e.code) || used; if (used) return; }
    if (NAV_A[e.code]) fireNav(NAV_A[e.code], 0);
    else if (NAV_B[e.code]) fireNav(NAV_B[e.code], 1);
  });
  window.addEventListener('keyup', (e) => { down.delete(e.code); });
  window.addEventListener('blur', () => down.clear());
  window.addEventListener('pointerdown', () => fireAny('pointer'));

  function pads() {
    const list = (navigator.getGamepads ? navigator.getGamepads() : []) || [];
    const res = [];
    for (let i = 0; i < list.length; i++) if (list[i] && list[i].connected) res.push(list[i]);
    return res;
  }
  // which slot a pad drives: one pad in a two-player game goes to player 2 (player 1 keeps the keyboard)
  function padSlot(i, n) { if (mode !== '2p') return 0; if (n === 1) return 1; return i === 0 ? 0 : 1; }
  const btn = (p, i) => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4));

  function readPad(p) {
    let x = p.axes[0] || 0, y = p.axes[1] || 0;
    const l = Math.hypot(x, y);
    if (l < 0.22) { x = 0; y = 0; } else { const k = Math.min(1, (l - 0.22) / 0.7) / l; x *= k; y *= k; }
    if (btn(p, 14)) x = -1; if (btn(p, 15)) x = 1; if (btn(p, 12)) y = -1; if (btn(p, 13)) y = 1;
    return {
      x, y,
      pass: btn(p, 0), shoot: btn(p, 2) || btn(p, 1), shove: btn(p, 3),
      turbo: btn(p, 7) || btn(p, 5) || btn(p, 6) || btn(p, 4),
      start: btn(p, 9), back: btn(p, 8),
    };
  }

  function poll() {
    const o0 = out[0], o1 = out[1];
    for (const o of out) { o.mx = 0; o.mz = 0; o.turbo = false; o.shoot = false; o.pass = false; o.shove = false; }
    if (!enabled) return;
    const kb = (o, K) => {
      if (any(K.left || [])) o.mx -= 1; if (any(K.right || [])) o.mx += 1;
      if (any(K.up || [])) o.mz -= 1; if (any(K.down || [])) o.mz += 1;
      if (any(K.shoot)) o.shoot = true; if (any(K.pass)) o.pass = true; if (any(K.shove)) o.shove = true; if (any(K.turbo)) o.turbo = true;
    };
    kb(o0, KB_A); kb(o0, KB_SOLO);
    kb(mode === '2p' ? o1 : o0, KB_B);
    const ps = pads();
    for (let i = 0; i < ps.length && i < 4; i++) {
      const r = readPad(ps[i]);
      const slot = padSlot(i, ps.length);
      const o = out[slot];
      if (r.x || r.y) { o.mx += r.x; o.mz += r.y; }
      o.shoot = o.shoot || r.shoot; o.pass = o.pass || r.pass; o.shove = o.shove || r.shove; o.turbo = o.turbo || r.turbo;
      // edges for menus / pause
      const pv = padPrev[i];
      const now = performance.now();
      const dir = r.y < -0.6 ? 'up' : r.y > 0.6 ? 'down' : r.x < -0.6 ? 'left' : r.x > 0.6 ? 'right' : null;
      if (dir !== pv.dir) { if (dir) { fireNav(dir, slot); padNavRepeat[i] = now + 380; } pv.dir = dir; }
      else if (dir && now > padNavRepeat[i]) { fireNav(dir, slot); padNavRepeat[i] = now + 130; }
      if ((r.pass && !pv.pass) || (r.shoot && !pv.shoot)) { fireAny('pad'); if (r.pass && !pv.pass) fireNav('ok', slot); }
      if (r.shove && !pv.shove) { fireAny('pad'); }
      if (btn(ps[i], 1) && !pv.b1) fireNav('back', slot);
      if (r.start && !pv.start) { fireAny('pad'); let used = false; for (const cb of pauseCbs) used = cb('Start') || used; if (!used) fireNav('ok', slot); }
      pv.pass = r.pass; pv.shoot = r.shoot; pv.shove = r.shove; pv.start = r.start; pv.b1 = btn(ps[i], 1);
    }
    for (const o of out) { const l = Math.hypot(o.mx, o.mz); if (l > 1) { o.mx /= l; o.mz /= l; } }
  }

  return {
    poll,
    player: (slot) => out[slot],
    setMode: (m) => { mode = m; },
    setNavSplit: (v) => { navSplit = v; },
    setEnabled: (v) => { enabled = v; },
    onNav: (cb) => navCbs.push(cb),
    onAny: (cb) => anyCbs.push(cb),
    onPause: (cb) => pauseCbs.push(cb),
    padCount: () => pads().length,
    anyDown: () => down.size > 0,
  };
}
