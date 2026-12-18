// Converts keyboard + gamepads into menu events for ui.menuInput(ev) / ui.pauseInput(ev):
//   { type: 'nav'|'confirm'|'back'|'start'|'any', dir?: 'up'|'down'|'left'|'right', pad: 0|1|null, src: 'kb'|'pad' }
//   ('any' = any other key / gamepad button: used for "PRESS ANY BUTTON" cards, ignored by the menus themselves)
//
//   const mi = createMenuInput({ onEvent: (ev) => ui.menuInput(ev) });   // starts listening immediately
//   mi.enabled = false;  // mute (e.g. while the match runs, if the lead's input layer owns the keys)
//   mi.dispose();
//
// Keyboard: arrows / WASD navigate, Enter / Space confirm, Esc / Backspace back, P = start (pause).
// Gamepad: D-pad or left stick navigate, A (0) confirm, B (1) back, Start (9) start. Polls with its own rAF loop
// unless `poll: false` is passed (then call mi.update(dt) yourself every frame).

const KEYS = {
  ArrowUp: ['nav', 'up'], KeyW: ['nav', 'up'],
  ArrowDown: ['nav', 'down'], KeyS: ['nav', 'down'],
  ArrowLeft: ['nav', 'left'], KeyA: ['nav', 'left'],
  ArrowRight: ['nav', 'right'], KeyD: ['nav', 'right'],
  Enter: ['confirm'], NumpadEnter: ['confirm'], Space: ['confirm'],
  Escape: ['back'], Backspace: ['back'],
  KeyP: ['start'],
};

export function createMenuInput({ target = window, onEvent = null, poll = true, preventDefault = true } = {}) {
  const self = { enabled: true, onEvent, update, dispose };
  const ev = { type: 'nav', dir: null, pad: null, src: 'kb' };
  const emit = (type, dir, pad, src) => {
    if (!self.enabled || !self.onEvent) return;
    ev.type = type; ev.dir = dir || null; ev.pad = pad; ev.src = src;
    self.onEvent(ev);
  };

  function onKey(e) {
    if (!self.enabled || e.ctrlKey || e.metaKey || e.altKey) return;
    const m = KEYS[e.code];
    if (!m) {
      if (!e.repeat && !/^(Shift|Control|Alt|Meta|CapsLock|F\d+|Tab)/.test(e.code)) emit('any', null, null, 'kb');
      return;
    }
    if (preventDefault) e.preventDefault();
    if (e.repeat && m[0] !== 'nav') return;
    emit(m[0], m[1], null, 'kb');
  }
  target.addEventListener('keydown', onKey);

  // gamepads
  const pads = [];
  const REPEAT_FIRST = 0.38, REPEAT = 0.13;
  function padState(i) {
    return pads[i] || (pads[i] = { up: 0, dir: null, held: false, a: false, b: false, start: false, x: false });
  }
  function update(dt = 1 / 60) {
    if (!self.enabled || typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const gps = navigator.getGamepads();
    for (let i = 0; i < gps.length; i++) {
      const gp = gps[i];
      if (!gp || !gp.connected) continue;
      const s = padState(i);
      const id = i < 2 ? i : null;
      const bt = (n) => !!(gp.buttons[n] && gp.buttons[n].pressed);
      let dir = null;
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
      if (bt(12) || ay < -0.55) dir = 'up';
      else if (bt(13) || ay > 0.55) dir = 'down';
      else if (bt(14) || ax < -0.55) dir = 'left';
      else if (bt(15) || ax > 0.55) dir = 'right';
      if (dir) {
        if (dir !== s.dir) { s.dir = dir; s.up = REPEAT_FIRST; emit('nav', dir, id, 'pad'); }
        else { s.up -= dt; if (s.up <= 0) { s.up = REPEAT; emit('nav', dir, id, 'pad'); } }
      } else s.dir = null;
      const a = bt(0), b = bt(1), st = bt(9), x = bt(2);
      if (a && !s.a) emit('confirm', null, id, 'pad');
      if (x && !s.x) emit('confirm', null, id, 'pad');
      if (b && !s.b) emit('back', null, id, 'pad');
      if (st && !s.start) emit('start', null, id, 'pad');
      s.a = a; s.b = b; s.start = st; s.x = x;
      // any other face / shoulder button
      let other = false;
      for (let bi = 3; bi < 16; bi++) { if (bi === 9 || bi >= 12) continue; if (bt(bi)) { other = true; break; } }
      if (other && !s.other) emit('any', null, id, 'pad');
      s.other = other;
    }
  }
  let raf = 0, last = 0, alive = true;
  if (poll && typeof requestAnimationFrame !== 'undefined') {
    const loop = (t) => {
      if (!alive) return;
      const dt = last ? Math.min(0.1, (t - last) / 1000) : 1 / 60;
      last = t;
      update(dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  function dispose() { alive = false; target.removeEventListener('keydown', onKey); if (raf) cancelAnimationFrame(raf); }
  return self;
}
