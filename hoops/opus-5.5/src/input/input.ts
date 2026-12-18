// Keyboard + gamepad input -> Pads. Edges are latched so a tap shorter than a tick is never lost.
import type { Pad } from '../sim/game';
import { emptyPad } from '../sim/game';

type Btn = 'shoot' | 'pass' | 'turbo';
interface KeyMap { up: string[]; down: string[]; left: string[]; right: string[]; shoot: string[]; pass: string[]; turbo: string[]; }

export const KEYS_P1: KeyMap = {
  up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'],
  turbo: ['KeyC', 'ShiftLeft'], shoot: ['KeyV', 'Space'], pass: ['KeyB'],
};
export const KEYS_P2: KeyMap = {
  up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
  turbo: ['KeyJ', 'ShiftRight'], shoot: ['KeyK', 'Enter'], pass: ['KeyL'],
};
// When only one person plays on the keyboard, both layouts drive player 1.
const SOLO_EXTRA: KeyMap = {
  up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'],
  turbo: ['KeyJ', 'ShiftRight'], shoot: ['KeyK', 'Enter'], pass: ['KeyL'],
};

export class InputManager {
  pads: Pad[] = [emptyPad(), emptyPad()];
  private down = new Set<string>();
  private maps: KeyMap[][] = [[KEYS_P1], [KEYS_P2]];
  private prevPadBtn: Record<string, boolean> = {};
  solo = true;
  /** Called on any key/button press (for menus, skipping replays, unlocking audio). */
  onAnyPress: ((code: string, player: number) => void) | null = null;
  /** Flipped movement (when the camera looks from the other side) */
  flip = false;
  anyActivity = 0;

  constructor() {
    addEventListener('keydown', e => {
      if (e.repeat) { if (this.isGameKey(e.code)) e.preventDefault(); return; }
      this.down.add(e.code);
      this.anyActivity = performance.now();
      const hit = this.btnFor(e.code);
      if (hit) {
        const pad = this.pads[hit.player];
        if (hit.btn === 'shoot') { pad.shoot = true; pad.shootDown = true; }
        if (hit.btn === 'pass') { pad.pass = true; pad.passDown = true; }
      }
      if (this.isGameKey(e.code)) e.preventDefault();
      this.onAnyPress?.(e.code, hit ? hit.player : 0);
    });
    addEventListener('keyup', e => {
      this.down.delete(e.code);
      const hit = this.btnFor(e.code);
      if (hit) {
        const pad = this.pads[hit.player];
        // only release if no other key for the same button is still held
        if (hit.btn === 'shoot' && !this.anyHeld(hit.player, 'shoot')) { pad.shoot = false; pad.shootUp = true; }
        if (hit.btn === 'pass' && !this.anyHeld(hit.player, 'pass')) { pad.pass = false; }
      }
    });
    addEventListener('blur', () => { this.down.clear(); for (const p of this.pads) { p.shoot = p.pass = p.turbo = false; p.mx = p.mz = 0; } });
  }

  clearEdges() { for (const p of this.pads) { p.shootDown = false; p.shootUp = false; p.passDown = false; } }

  setSolo(solo: boolean) {
    this.solo = solo;
    this.maps = solo ? [[KEYS_P1, SOLO_EXTRA], []] : [[KEYS_P1], [KEYS_P2]];
  }

  private isGameKey(code: string) {
    return code.startsWith('Arrow') || code === 'Space' || code === 'Enter' || code.startsWith('Shift');
  }
  private btnFor(code: string): { player: number; btn: Btn } | null {
    for (let pl = 0; pl < 2; pl++) for (const m of this.maps[pl]) {
      if (m.shoot.includes(code)) return { player: pl, btn: 'shoot' };
      if (m.pass.includes(code)) return { player: pl, btn: 'pass' };
      if (m.turbo.includes(code)) return { player: pl, btn: 'turbo' };
    }
    return null;
  }
  private anyHeld(pl: number, btn: Btn) {
    for (const m of this.maps[pl]) for (const c of m[btn]) if (this.down.has(c)) return true;
    return false;
  }
  private held(pl: number, dir: keyof KeyMap) {
    for (const m of this.maps[pl]) for (const c of m[dir]) if (this.down.has(c)) return true;
    return false;
  }

  /** Poll gamepads + keyboard into the pads. Call once per frame before stepping the sim. */
  poll() {
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    const live: Gamepad[] = [];
    for (const gp of gps) if (gp && gp.connected) live.push(gp);
    for (let pl = 0; pl < 2; pl++) {
      const pad = this.pads[pl];
      let mx = 0, mz = 0;
      if (this.held(pl, 'left')) mx -= 1;
      if (this.held(pl, 'right')) mx += 1;
      if (this.held(pl, 'up')) mz -= 1;
      if (this.held(pl, 'down')) mz += 1;
      let turbo = this.anyHeld(pl, 'turbo');
      let shootHeld = this.anyHeld(pl, 'shoot');
      let passHeld = this.anyHeld(pl, 'pass');
      const gp = live[pl];
      if (gp) {
        const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
        if (Math.hypot(ax, ay) > 0.22) { mx += ax; mz += ay; }
        const b = (i: number) => !!gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.4);
        if (b(12)) mz -= 1; if (b(13)) mz += 1; if (b(14)) mx -= 1; if (b(15)) mx += 1;
        const gShoot = b(0) || b(3);
        const gPass = b(2) || b(1);
        const gTurbo = b(4) || b(5) || b(6) || b(7);
        const key = 'gp' + pl;
        const ps = this.prevPadBtn[key + 's'] ?? false, pp = this.prevPadBtn[key + 'p'] ?? false;
        if (gShoot && !ps) { pad.shootDown = true; this.anyActivity = performance.now(); this.onAnyPress?.('Pad' + pl + 'A', pl); }
        if (!gShoot && ps && !shootHeld) pad.shootUp = true;
        if (gPass && !pp) { pad.passDown = true; this.anyActivity = performance.now(); this.onAnyPress?.('Pad' + pl + 'X', pl); }
        const st = b(9);
        if (st && !(this.prevPadBtn[key + 'start'] ?? false)) this.onAnyPress?.('Pad' + pl + 'Start', pl);
        this.prevPadBtn[key + 'start'] = st;
        this.prevPadBtn[key + 's'] = gShoot; this.prevPadBtn[key + 'p'] = gPass;
        shootHeld = shootHeld || gShoot; passHeld = passHeld || gPass; turbo = turbo || gTurbo;
        if (!shootHeld && pad.shoot) { pad.shootUp = true; }
      }
      const l = Math.hypot(mx, mz);
      if (l > 1) { mx /= l; mz /= l; }
      if (this.flip) { mx = -mx; mz = -mz; }
      pad.mx = mx; pad.mz = mz; pad.turbo = turbo;
      pad.shoot = shootHeld; pad.pass = passHeld;
    }
  }

  gamepadCount() {
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    let n = 0; for (const g of gps) if (g && g.connected) n++;
    return n;
  }
  /** Gamepad-only menu axes (keyboard menus are driven by key events). */
  padAxes(): { x: number; y: number } {
    let x = 0, y = 0;
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of gps) {
      if (!gp || !gp.connected) continue;
      const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
      if (ax < -0.5 || gp.buttons[14]?.pressed) x = -1; if (ax > 0.5 || gp.buttons[15]?.pressed) x = 1;
      if (ay < -0.5 || gp.buttons[12]?.pressed) y = -1; if (ay > 0.5 || gp.buttons[13]?.pressed) y = 1;
    }
    return { x, y };
  }

  /** Menu navigation helper: returns -1/0/1 per axis from keys or pads (edge-triggered by caller). */
  menuAxes(): { x: number; y: number } {
    let x = 0, y = 0;
    if (this.down.has('ArrowLeft') || this.down.has('KeyA')) x -= 1;
    if (this.down.has('ArrowRight') || this.down.has('KeyD')) x += 1;
    if (this.down.has('ArrowUp') || this.down.has('KeyW')) y -= 1;
    if (this.down.has('ArrowDown') || this.down.has('KeyS')) y += 1;
    const gps = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of gps) {
      if (!gp || !gp.connected) continue;
      const ax = gp.axes[0] ?? 0, ay = gp.axes[1] ?? 0;
      if (ax < -0.5 || gp.buttons[14]?.pressed) x = -1; if (ax > 0.5 || gp.buttons[15]?.pressed) x = 1;
      if (ay < -0.5 || gp.buttons[12]?.pressed) y = -1; if (ay > 0.5 || gp.buttons[13]?.pressed) y = 1;
    }
    return { x, y };
  }
}
