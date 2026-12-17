/**
 * Somebody at the desk: a pointer that moves like a hand, and keys pressed into
 * the real screens. Everything it does goes through the same handlers, the same
 * server and the same rules as anybody else.
 */
import type { Sound } from "./sound";

/** The script is written for sixty seconds; run a shade faster so a slow page load fits in too. */
const TEMPO = 0.955;

export class Actor {
  private x = 1500;
  private y = 930;
  private pointer: HTMLDivElement;
  private t0 = performance.now();

  constructor(private sound: Sound | null) {
    this.pointer = document.createElement("div");
    this.pointer.className = "cursor-ghost";
    this.pointer.innerHTML =
      '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M5 3l14 8.2-6.3 1.4 3.6 6.6-3 1.6-3.6-6.7L5 18.6z" fill="#111d22" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    // outside <body>, which the camera scales: the pointer stays its own size
    document.documentElement.appendChild(this.pointer);
    document.body.style.transformOrigin = "0 0";
    // focusing something off the edge of a close-up must not scroll the window
    document.addEventListener(
      "scroll",
      (e) => {
        if (e.target === document || e.target === document.body || e.target === document.documentElement) {
          document.documentElement.scrollTo(0, 0);
          document.body.scrollTo(0, 0);
        }
      },
      true,
    );
    this.paint();
  }

  start() {
    this.t0 = performance.now();
  }
  get time() {
    return (performance.now() - this.t0) / (1000 * TEMPO);
  }
  async at(seconds: number) {
    const wait = seconds * 1000 * TEMPO - (performance.now() - this.t0);
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  }

  private paint() {
    this.pointer.style.transform = `translate(${this.x - 5}px, ${this.y - 3}px)`;
  }

  async find(selector: string, patience = 3500): Promise<HTMLElement | null> {
    const until = performance.now() + patience;
    for (;;) {
      const el = document.querySelector<HTMLElement>(selector);
      if (el && el.getClientRects().length && !(el as HTMLButtonElement).disabled) return el;
      if (performance.now() > until) return null;
      await new Promise((r) => setTimeout(r, 40));
    }
  }

  /** `to` is asked every frame, so the pointer lands even if the view is moving. */
  private glide(to: () => [number, number], ms: number) {
    const sx = this.x;
    const sy = this.y;
    const t0 = performance.now();
    return new Promise<void>((done) => {
      const step = (now: number) => {
        const p = Math.min(1, Math.max(0, (now - t0) / ms));
        const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        const [tx, ty] = to();
        const dx = tx - sx;
        const dy = ty - sy;
        // a hand doesn't travel in a ruled line
        const len = Math.hypot(dx, dy) || 1;
        const arc = Math.sin(e * Math.PI) * Math.min(60, len * 0.08);
        this.x = sx + dx * e + (-dy / len) * arc;
        this.y = sy + dy * e + (dx / len) * arc;
        this.paint();
        if (p < 1) requestAnimationFrame(step);
        else done();
      };
      requestAnimationFrame(step);
    });
  }

  /** Arrive at an element at time `by`. */
  async point(by: number, selector: string, at: [number, number] = [0.5, 0.5], ms = 700) {
    await this.at(by - ms / 1000);
    const el = await this.find(selector);
    if (!el) return null;
    const where = (): [number, number] => {
      const r = (document.querySelector(selector) ?? el).getBoundingClientRect();
      return [r.left + r.width * at[0], r.top + r.height * at[1]];
    };
    await this.glide(where, Math.min(ms, Math.max(250, (by - this.time) * 1000)));
    el.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: this.x, clientY: this.y }));
    return el;
  }

  /**
   * The camera: from time `at`, ease in on the things named (all of them stay in
   * view), no closer than `most`. With nothing named it pulls back to the whole screen.
   */
  async frame(at: number, selectors: string[] = [], most = 1.4, ms = 850) {
    await this.at(at);
    const body = document.body;
    const now = new DOMMatrixReadOnly(getComputedStyle(body).transform === "none" ? undefined : getComputedStyle(body).transform);
    const boxes: DOMRect[] = [];
    for (const s of selectors) {
      const el = await this.find(s, 900);
      if (el) boxes.push(el.getBoundingClientRect());
    }
    const W = innerWidth;
    const H = innerHeight;
    let [scale, x, y] = [1, 0, 0];
    if (boxes.length) {
      // back into the unscaled page's coordinates
      const left = Math.min(...boxes.map((r) => (r.left - now.e) / now.a));
      const top = Math.min(...boxes.map((r) => (r.top - now.f) / now.d));
      const right = Math.max(...boxes.map((r) => (r.right - now.e) / now.a));
      const bottom = Math.max(...boxes.map((r) => (r.bottom - now.f) / now.d));
      scale = Math.max(1, Math.min(most, (W * 0.95) / (right - left), (H * 0.95) / (bottom - top)));
      x = Math.min(0, Math.max(W - W * scale, W / 2 - ((left + right) / 2) * scale));
      y = Math.min(0, Math.max(H - H * scale, H / 2 - ((top + bottom) / 2) * scale));
    }
    body.style.transition = `transform ${ms}ms cubic-bezier(0.45, 0.05, 0.2, 1)`;
    body.style.transform = scale === 1 ? "translate(0px, 0px) scale(1)" : `translate(${x}px, ${y}px) scale(${scale})`;
  }

  /** Point at it and click at time `by`. */
  async click(by: number, selector: string, at: [number, number] = [0.5, 0.5], ms = 650) {
    const el = await this.point(by, selector, at, ms);
    if (!el) return false;
    await this.at(by);
    const ring = document.createElement("div");
    ring.className = "click-ring";
    ring.style.left = `${this.x}px`;
    ring.style.top = `${this.y}px`;
    document.documentElement.appendChild(ring);
    setTimeout(() => ring.remove(), 600);
    this.sound?.click();
    (document.querySelector<HTMLElement>(selector) ?? el).click();
    return true;
  }

  async press(by: number, key: string, ctrl = false) {
    await this.at(by);
    const target = (document.activeElement as HTMLElement | null) ?? document.body;
    this.sound?.key();
    const event = new KeyboardEvent("keydown", { key, ctrlKey: ctrl, bubbles: true, cancelable: true });
    // Do for Enter what a browser does when a real key is pressed.
    if (target.dispatchEvent(event) && key === "Enter") {
      const form = target.closest("form");
      if (form && target.tagName === "INPUT") form.requestSubmit();
      else if (target.tagName === "BUTTON") target.click();
    }
  }

  async type(selector: string, text: string, seconds: number) {
    const el = (await this.find(selector)) as HTMLInputElement | HTMLTextAreaElement | null;
    if (!el) return;
    el.focus();
    const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const set = Object.getOwnPropertyDescriptor(proto, "value")!.set!;
    const each = (seconds * 1000) / text.length;
    const t0 = performance.now();
    for (let i = 1; i <= text.length; i++) {
      set.call(el, text.slice(0, i));
      el.dispatchEvent(new Event("input", { bubbles: true }));
      if (text[i - 1] !== " " || i % 2) this.sound?.key();
      const next = t0 + i * each * (0.8 + ((i * 7) % 5) / 12);
      await new Promise((r) => setTimeout(r, Math.max(12, next - performance.now())));
    }
  }

  /** Drift aside so the screen can be read. */
  async rest(x: number, y: number, ms = 700) {
    await this.glide(() => [x, y], ms);
  }
}
