const P1_KEYS = {
  up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
  shoot: ['KeyJ', 'Space'], pass: ['KeyK', 'KeyE'], turbo: ['KeyL', 'ShiftLeft'], hustle: ['KeyI', 'KeyQ', 'KeyF'],
};
const P2_KEYS = {
  up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
  shoot: ['Period', 'Numpad1'], pass: ['Slash', 'Numpad2'], turbo: ['ShiftRight', 'Numpad3'], hustle: ['Comma', 'Numpad4'],
};

function emptyPad() {
  return { x: 0, y: 0, shoot: false, pass: false, hustle: false, turbo: false, pause: false, shootRaw: false };
}

export class InputManager {
  constructor() {
    this.keys = new Set();
    this.edgeCodes = new Set();
    this.padPrev = [{}, {}];
    this.gamepadMode = false;
    this.p1 = this.makePlayerState();
    this.p2 = this.makePlayerState();
    this.global = { confirm: false, pause: false, back: false, mute: false, any: false, up: false, down: false, left: false, right: false };
    this.onFirstGesture = null;
    this._gestured = false;

    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Quote', 'Tab'].includes(e.code)) e.preventDefault();
      if (!e.repeat) {
        this.keys.add(e.code);
        this.edgeCodes.add(e.code);
      }
      this.gesture();
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => { this.keys.clear(); });
    window.addEventListener('pointerdown', () => this.gesture());
    window.addEventListener('touchstart', () => this.gesture(), { passive: true });
    window.addEventListener('gamepadconnected', () => { this.gamepadMode = true; });
  }

  gesture() {
    if (!this._gestured) { this._gestured = true; if (this.onFirstGesture) this.onFirstGesture(); }
    if (this.onGesture) this.onGesture();
  }

  makePlayerState() {
    return {
      x: 0, y: 0, shoot: false, shootPressed: false, shootReleased: false, shootHeldTime: 0,
      passPressed: false, turbo: false, turboPressed: false, hustlePressed: false,
      _prev: { shoot: false, pass: false, hustle: false, turbo: false },
    };
  }

  readPad(index) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = pads && pads[index];
    const out = emptyPad();
    if (!gp || !gp.connected) return out;
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const dead = 0.24;
    const mag = Math.hypot(ax, ay);
    if (mag > dead) {
      const k = Math.min(1, (mag - dead) / (1 - dead)) / mag;
      out.x = ax * k; out.y = ay * k;
    }
    const bt = (i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.45));
    if (bt(14)) out.x -= 1;
    if (bt(15)) out.x += 1;
    if (bt(12)) out.y -= 1;
    if (bt(13)) out.y += 1;
    const m = Math.hypot(out.x, out.y);
    if (m > 1) { out.x /= m; out.y /= m; }
    out.shoot = bt(0);
    out.pass = bt(1);
    out.hustle = bt(2);
    out.turbo = bt(7) || bt(5) || bt(6) || bt(4);
    out.pause = bt(9);
    out.confirm = bt(0) || bt(9);
    out.dpad = { up: bt(12), down: bt(13), left: bt(14), right: bt(15) };
    return out;
  }

  readPlayer(keys, padIndex, includePad) {
    const has = (list) => list.some((k) => this.keys.has(k));
    let x = (has(keys.right) ? 1 : 0) - (has(keys.left) ? 1 : 0);
    let y = (has(keys.down) ? 1 : 0) - (has(keys.up) ? 1 : 0);
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    const out = {
      x, y,
      shoot: has(keys.shoot), pass: has(keys.pass), turbo: has(keys.turbo), hustle: has(keys.hustle),
    };
    if (includePad) {
      const pad = this.readPad(padIndex);
      if (Math.abs(pad.x) + Math.abs(pad.y) > 0.02) { out.x = pad.x; out.y = pad.y; }
      out.shoot = out.shoot || pad.shoot;
      out.pass = out.pass || pad.pass;
      out.turbo = out.turbo || pad.turbo;
      out.hustle = out.hustle || pad.hustle;
      out._pad = pad;
    }
    return out;
  }

  sample(is2P) {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const connected = [];
    for (let i = 0; i < 4; i++) connected.push(!!(pads && pads[i] && pads[i].connected && pads[i].mapping !== ''));

    const raw1 = this.readPlayer(P1_KEYS, 0, true);
    // If only one pad is connected and it is index 1, allow it for P1.
    if (!connected[0] && connected[1] && raw1._pad && Math.abs(raw1._pad.x) + Math.abs(raw1._pad.y) + (raw1._pad.shoot ? 1 : 0) > 0) {
      // rare; keep simple
    }
    const raw2 = this.readPlayer(P2_KEYS, 1, true);

    this.updatePlayerState(this.p1, raw1);
    this.updatePlayerState(this.p2, raw2);

    const edges = this.edgeCodes;
    const pad0 = raw1._pad || emptyPad();
    const pad1 = raw2._pad || emptyPad();
    const padEdge = (i, b) => {
      const padsArr = navigator.getGamepads ? navigator.getGamepads() : [];
      const gp = padsArr && padsArr[i];
      if (!gp || !gp.connected) return false;
      const cur = !!(gp.buttons[b] && (gp.buttons[b].pressed || gp.buttons[b].value > 0.45));
      const key = `b${b}`;
      const prev = !!this.padPrev[i][key];
      this.padPrev[i][key] = cur;
      return cur && !prev;
    };
    const padDir = (i) => {
      const padsArr = navigator.getGamepads ? navigator.getGamepads() : [];
      const gp = padsArr && padsArr[i];
      if (!gp || !gp.connected) return { up: false, down: false, left: false, right: false, confirm: false, pause: false };
      return {
        up: padEdge(i, 12), down: padEdge(i, 13), left: padEdge(i, 14), right: padEdge(i, 15),
        confirm: padEdge(i, 0) || padEdge(i, 9), pause: padEdge(i, 9),
      };
    };
    const d0 = padDir(0), d1 = padDir(1);
    const anyPad = padEdge(0, 0) || padEdge(0, 1) || padEdge(0, 9) || padEdge(1, 0);

    const keyEdge = (list) => list.some((k) => edges.has(k));
    this.global.confirm = keyEdge(['Enter', 'NumpadEnter']) || d0.confirm || d1.confirm;
    this.global.pause = keyEdge(['Escape', 'KeyP']) || d0.pause || d1.pause;
    this.global.back = keyEdge(['Escape', 'Backspace']) || d0.pause || d1.pause;
    this.global.mute = keyEdge(['KeyM']);
    this.global.any = edges.size > 0 || anyPad;
    this.global.up = keyEdge(['ArrowUp', 'KeyW']) || d0.up;
    this.global.down = keyEdge(['ArrowDown', 'KeyS']) || d0.down;
    this.global.left = keyEdge(['ArrowLeft', 'KeyA']) || d0.left;
    this.global.right = keyEdge(['ArrowRight', 'KeyD']) || d0.right;
    edges.clear();
  }

  updatePlayerState(st, raw) {
    const prev = st._prev;
    st.x = raw.x; st.y = raw.y;
    st.shoot = raw.shoot;
    st.shootPressed = raw.shoot && !prev.shoot;
    st.shootReleased = !raw.shoot && prev.shoot;
    st.passPressed = raw.pass && !prev.pass;
    st.hustlePressed = raw.hustle && !prev.hustle;
    st.turbo = raw.turbo;
    st.turboPressed = raw.turbo && !prev.turbo;
    st._prev = { shoot: raw.shoot, pass: raw.pass, hustle: raw.hustle, turbo: raw.turbo };
  }

  get(controller) { return controller === 1 ? this.p2 : this.p1; }

  flush() {
    // Drop any pending edges so menu presses do not leak into gameplay.
    this.edgeCodes.clear();
    for (const st of [this.p1, this.p2]) {
      st.shootPressed = false; st.shootReleased = false; st.passPressed = false; st.hustlePressed = false; st.turboPressed = false;
    }
    this.global.confirm = false; this.global.pause = false; this.global.back = false;
    this.global.mute = false; this.global.any = false; this.global.up = false; this.global.down = false; this.global.left = false; this.global.right = false;
    this.refreshPrev();
  }

  refreshPrev() {
    const raw1 = this.readPlayer(P1_KEYS, 0, true);
    const raw2 = this.readPlayer(P2_KEYS, 1, true);
    this.p1._prev = { shoot: raw1.shoot, pass: raw1.pass, hustle: raw1.hustle, turbo: raw1.turbo };
    this.p2._prev = { shoot: raw2.shoot, pass: raw2.pass, hustle: raw2.hustle, turbo: raw2.turbo };
    for (let i = 0; i < 2; i++) {
      this.padPrev[i] = {};
      const pads = navigator.getGamepads ? navigator.getGamepads() : [];
      const gp = pads && pads[i];
      if (gp && gp.connected) {
        for (let b = 0; b < 16; b++) this.padPrev[i][`b${b}`] = !!(gp.buttons[b] && (gp.buttons[b].pressed || gp.buttons[b].value > 0.45));
      }
    }
  }
}

export const CONTROL_HELP = {
  p1: { move: 'W A S D', shoot: 'J / SPACE', pass: 'K', turbo: 'L / LEFT SHIFT', hustle: 'I' },
  p2: { move: 'ARROWS', shoot: '.', pass: '/', turbo: 'RIGHT SHIFT', hustle: ',' },
};
