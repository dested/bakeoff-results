// One thumb, the mouse, or the arrow keys. All of them only move the target the marble chases.
import { XMAX } from './core/constants.js';

export class Input {
  constructor(el, { onActivate, onPress, pxPerUnit }) {
    this.mouseX = null;
    this.target = 0;
    this.used = false;
    this.keys = new Set();
    this.drag = null;
    this.pxPerUnit = pxPerUnit;

    const clampT = (x) => Math.max(-XMAX, Math.min(XMAX, x));
    el.addEventListener('pointerdown', (e) => {
      onActivate();
      onPress(); // may start a new run, so it comes first
      if (e.pointerType !== 'mouse') {
        // drag from wherever the thumb lands; the marble does not jump to it
        this.drag = { id: e.pointerId, x: e.clientX, from: this.target };
      } else this.moveMouse(e);
      e.preventDefault();
    });
    el.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') {
        if (e.movementX || e.movementY) this.used = true;
        this.moveMouse(e);
      } else if (this.drag && e.pointerId === this.drag.id) {
        // a swipe across two thirds of the screen crosses the whole track
        const gain = 6.4 / (window.innerWidth * 0.62);
        let x = this.drag.from + (e.clientX - this.drag.x) * gain;
        if (x > XMAX || x < -XMAX) {
          // keep the anchor under the thumb so that reversing answers at once
          x = clampT(x);
          this.drag.from = x;
          this.drag.x = e.clientX;
        }
        if (Math.abs(e.clientX - this.drag.x) > 4) this.used = true;
        this.target = x;
      }
    });
    const lift = (e) => {
      onActivate();
      if (this.drag && e.pointerId === this.drag.id) this.drag = null;
    };
    el.addEventListener('pointerup', lift);
    el.addEventListener('pointercancel', lift);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      onActivate();
      if (e.ctrlKey || e.metaKey || e.altKey) return; // leave the browser its shortcuts
      const k = e.key.toLowerCase();
      if (['arrowleft', 'arrowright', 'a', 'd'].includes(k)) {
        this.keys.add(k);
        this.used = true;
        e.preventDefault();
      } else if (k === ' ' || k === 'enter' || k === 'r') {
        onPress();
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  moveMouse(e) {
    this.mouseX = e.clientX;
    this.aimAtMouse();
  }

  aimAtMouse() {
    this.target = Math.max(-XMAX, Math.min(XMAX, (this.mouseX - window.innerWidth / 2) / this.pxPerUnit()));
  }

  update(dt) {
    let dir = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) dir -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) dir += 1;
    if (dir) this.target = Math.max(-XMAX, Math.min(XMAX, this.target + dir * 8.5 * dt));
    return this.target;
  }

  // a new run: the mouse is still where it was, a thumb is not
  reset() {
    this.drag = null;
    if (this.mouseX === null) this.target = 0;
    else this.aimAtMouse();
  }
}
