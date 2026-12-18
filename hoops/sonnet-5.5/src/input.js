// Keyboard + gamepad input for up to two humans. Produces the sim's input struct per human pad (0 = P1, 1 = P2).
// Button presses are latched so a tap shorter than a frame is never lost.
const KB = {
  p1: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], shoot: ['Space'], pass: ['KeyE'], turbo: ['ShiftLeft'], shove: ['KeyQ'] },
  p2: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], shoot: ['KeyK'], pass: ['KeyL'], turbo: ['KeyJ'], shove: ['Semicolon'] },
};
const GAME_KEYS = new Set([].concat(...Object.values(KB).flatMap((m) => Object.values(m))));

const mkState = () => ({ mx: 0, mz: 0, turbo: false, shoot: false, shootP: false, pass: false, shove: false });

export function createInput() {
  const down = new Set();
  const latch = [{ shoot: false, pass: false, shove: false }, { shoot: false, pass: false, shove: false }]; // per layout (p1/p2)
  const padLatch = [{}, {}, {}, {}];
  let padPrev = [[], [], [], []];
  const listeners = [];
  const on = (t, f, o) => { window.addEventListener(t, f, o); listeners.push([t, f, o]); };
  const layoutOf = (code) => (Object.values(KB.p1).some((a) => a.includes(code)) ? 0 : Object.values(KB.p2).some((a) => a.includes(code)) ? 1 : -1);

  on('keydown', (e) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    down.add(e.code);      // also on auto-repeat: a key still held after a focus loss (down was cleared) must count again
    if (e.repeat) return;
    const l = layoutOf(e.code);
    if (l >= 0) {
      const m = l === 0 ? KB.p1 : KB.p2;
      if (m.shoot.includes(e.code)) latch[l].shoot = true;
      if (m.pass.includes(e.code)) latch[l].pass = true;
      if (m.shove.includes(e.code)) latch[l].shove = true;
    }
  });
  on('keyup', (e) => { down.delete(e.code); });
  on('blur', () => down.clear());

  const anyDown = (arr) => arr.some((c) => down.has(c));
  function kbState(layout) {
    const m = layout === 0 ? KB.p1 : KB.p2;
    const s = mkState();
    s.mx = (anyDown(m.right) ? 1 : 0) - (anyDown(m.left) ? 1 : 0);
    s.mz = (anyDown(m.down) ? 1 : 0) - (anyDown(m.up) ? 1 : 0);
    s.turbo = anyDown(m.turbo); s.shoot = anyDown(m.shoot);
    const l = latch[layout];
    s.shootP = l.shoot; s.pass = l.pass; s.shove = l.shove;
    l.shoot = l.pass = l.shove = false;
    return s;
  }

  const dz = (v) => (Math.abs(v) < 0.22 ? 0 : v);
  function padState(gp, idx) {
    const s = mkState();
    if (!gp) return s;
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    let mx = dz(gp.axes[0] || 0), mz = dz(gp.axes[1] || 0);
    if (b(14)) mx = -1; if (b(15)) mx = 1; if (b(12)) mz = -1; if (b(13)) mz = 1;
    s.mx = mx; s.mz = mz;
    s.shoot = b(0); s.turbo = b(4) || b(5) || b(6) || b(7) || b(3);
    const prev = padPrev[idx] || [];
    const edge = (i) => b(i) && !prev[i];
    s.shootP = edge(0); s.pass = edge(2); s.shove = edge(1);
    const cur = []; for (let i = 0; i < gp.buttons.length; i++) cur[i] = b(i);
    padPrev[idx] = cur;
    return s;
  }

  const api = {
    // Sample the input for human `pad` (0/1). In `either` mode the single human may use both keyboard layouts and any gamepad.
    sample(pad, either = false) {
      const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
      let st;
      if (either) {
        const a = kbState(0), c = kbState(1);
        st = mkState();
        st.mx = a.mx + c.mx; st.mz = a.mz + c.mz;
        st.turbo = a.turbo || c.turbo; st.shoot = a.shoot || c.shoot; st.shootP = a.shootP || c.shootP; st.pass = a.pass || c.pass; st.shove = a.shove || c.shove;
        for (let i = 0; i < pads.length; i++) {
          const g = padState(pads[i], pads[i].index);
          st.mx += g.mx; st.mz += g.mz; st.turbo = st.turbo || g.turbo; st.shoot = st.shoot || g.shoot; st.shootP = st.shootP || g.shootP;
          st.pass = st.pass || g.pass; st.shove = st.shove || g.shove;
        }
      } else {
        st = kbState(pad);
        const gp = pads[pad];
        if (gp) {
          const g = padState(gp, gp.index);
          st.mx += g.mx; st.mz += g.mz; st.turbo = st.turbo || g.turbo; st.shoot = st.shoot || g.shoot; st.shootP = st.shootP || g.shootP;
          st.pass = st.pass || g.pass; st.shove = st.shove || g.shove;
        }
      }
      const m = Math.hypot(st.mx, st.mz);
      if (m > 1) { st.mx /= m; st.mz /= m; }
      return st;
    },
    // Drop buffered presses (keyboard latches) and make currently-held pad buttons count as "already pressed", so that a key/button
    // used on a pause / replay screen (Space or A = confirm) does not fire as a shoot/pass/shove when the match runs again.
    flush() {
      for (const l of latch) l.shoot = l.pass = l.shove = false;
      const gps = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
      for (const gp of gps) { const cur = []; for (let i = 0; i < gp.buttons.length; i++) cur[i] = !!(gp.buttons[i] && gp.buttons[i].pressed); padPrev[gp.index] = cur; }
    },
    anyPress() { return down.size > 0; },
    isDown(code) { return down.has(code); },
    destroy() { for (const [t, f, o] of listeners) window.removeEventListener(t, f, o); },
  };
  return api;
}
