import { SwarmEngine } from '../sim/engine';
import { DragVisualState } from '../render/overlay';
import { screenToWorld, ViewTransform } from '../render/webgl';

export interface InputCallbacks {
  onFirstHumanOrder?: () => void;
  onDefaultFractionChange?: (frac: number) => void;
  onTogglePause?: () => void;
  onRestart?: () => void;
  onToggleMute?: () => void;
  onCanvasPointerDown?: () => void;
}

export class InputController {
  private readonly targetEl: HTMLElement;
  private getEngine: () => SwarmEngine;
  private getView: () => ViewTransform;
  private callbacks: InputCallbacks;

  humanSide = 0; // -1 when spectating / film mode
  defaultFraction = 0.5;

  private activePointerId: number | null = null;
  private downScreenX = 0;
  private downScreenY = 0;
  private movedEnough = false;
  private candidateChainStar = -1;
  private marqueePointerId: number | null = null;
  private lastTapStar = -1;
  private lastTapTime = 0;

  readonly visual: DragVisualState = {
    active: false,
    sourceIds: [],
    targetId: -1,
    cursorWorldX: 0,
    cursorWorldY: 0,
    fraction: 0.5,
    isPullAdjusted: false,
    selectedIds: [],
    hoveredId: -1,
    humanSide: 0,
    marquee: null,
  };

  constructor(
    targetEl: HTMLElement,
    getEngine: () => SwarmEngine,
    getView: () => ViewTransform,
    callbacks: InputCallbacks = {}
  ) {
    this.targetEl = targetEl;
    this.getEngine = getEngine;
    this.getView = getView;
    this.callbacks = callbacks;

    this.targetEl.addEventListener('pointerdown', this.onPointerDown);
    this.targetEl.addEventListener('pointermove', this.onPointerMove);
    this.targetEl.addEventListener('pointerup', this.onPointerUp);
    this.targetEl.addEventListener('pointercancel', this.onPointerCancel);
    this.targetEl.addEventListener('wheel', this.onWheel, { passive: false });
    this.targetEl.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', this.onKeyDown);
  }

  setHumanSide(side: number): void {
    this.humanSide = side;
    this.visual.humanSide = side;
    this.cancelDrag();
    this.visual.selectedIds = [];
  }

  setDefaultFraction(frac: number): void {
    this.defaultFraction = Math.max(0.15, Math.min(1.0, frac));
    if (!this.visual.active || !this.visual.isPullAdjusted) {
      this.visual.fraction = this.defaultFraction;
    }
    this.callbacks.onDefaultFractionChange?.(this.defaultFraction);
  }

  selectAllOwned(): void {
    if (this.humanSide < 0) return;
    const eng = this.getEngine();
    const all: number[] = [];
    for (let i = 0; i < eng.stars.length; i++) {
      if (eng.stars[i].owner === this.humanSide) all.push(i);
    }
    this.visual.selectedIds = all;
  }

  cancelDrag(): void {
    this.activePointerId = null;
    this.marqueePointerId = null;
    this.movedEnough = false;
    this.candidateChainStar = -1;
    this.visual.active = false;
    this.visual.sourceIds = [];
    this.visual.targetId = -1;
    this.visual.isPullAdjusted = false;
    this.visual.fraction = this.defaultFraction;
    this.visual.marquee = null;
  }

  private findStarAt(wx: number, wy: number, pad: number, ownerFilter?: number): number {
    const engine = this.getEngine();
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < engine.stars.length; i++) {
      const s = engine.stars[i];
      if (ownerFilter !== undefined && s.owner !== ownerFilter) continue;
      const d = Math.hypot(wx - s.x, wy - s.y);
      if (d <= s.radius + pad && d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  private screenCoords(e: PointerEvent): [number, number] {
    const rect = this.targetEl.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  }

  private onPointerDown = (e: PointerEvent): void => {
    this.callbacks.onCanvasPointerDown?.();
    if (this.humanSide < 0) return;
    if (e.button === 2) {
      this.cancelDrag();
      this.visual.selectedIds = [];
      return;
    }
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    const [sx, sy] = this.screenCoords(e);
    const [wx, wy] = screenToWorld(this.getView(), sx, sy);

    // Check if pressing down on an owned star
    const hitOwn = this.findStarAt(wx, wy, 28, this.humanSide);
    if (hitOwn !== -1) {
      this.activePointerId = e.pointerId;
      this.downScreenX = sx;
      this.downScreenY = sy;
      this.movedEnough = false;
      this.candidateChainStar = -1;
      this.visual.active = true;
      // If multiple stars were already selected via marquee/double-tap and user drags one of them,
      // carry ALL selected stars into the drag!
      if (this.visual.selectedIds.length > 1 && this.visual.selectedIds.includes(hitOwn)) {
        const eng = this.getEngine();
        const valid = this.visual.selectedIds.filter((id) => eng.stars[id]?.owner === this.humanSide);
        // Put dragged star first as primary anchor
        const ordered = [hitOwn, ...valid.filter((id) => id !== hitOwn)];
        this.visual.sourceIds = ordered;
      } else {
        this.visual.sourceIds = [hitOwn];
      }
      this.visual.targetId = -1;
      this.visual.cursorWorldX = wx;
      this.visual.cursorWorldY = wy;
      this.visual.fraction = this.defaultFraction;
      this.visual.isPullAdjusted = false;
      try {
        this.targetEl.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
      return;
    }

    // Tap-to-send fallback when 1+ stars are already selected
    if (this.visual.selectedIds.length > 0) {
      const hitAny = this.findStarAt(wx, wy, 32);
      if (hitAny !== -1) {
        const eng = this.getEngine();
        let sent = false;
        for (const sid of this.visual.selectedIds) {
          if (sid === hitAny) continue;
          if (eng.stars[sid]?.owner === this.humanSide) {
            if (!sent) {
              this.callbacks.onFirstHumanOrder?.();
              sent = true;
            }
            eng.issueOrder(this.humanSide, sid, hitAny, this.defaultFraction);
          }
        }
        this.visual.selectedIds = [];
        return;
      }
      this.visual.selectedIds = [];
    }

    // Pressing on empty space starts a quiet marquee gather box for multi-star selection!
    this.marqueePointerId = e.pointerId;
    this.downScreenX = sx;
    this.downScreenY = sy;
    this.visual.marquee = { x0: wx, y0: wy, x1: wx, y1: wy };
    try {
      this.targetEl.setPointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    const [sx, sy] = this.screenCoords(e);
    const [wx, wy] = screenToWorld(this.getView(), sx, sy);

    // Handle marquee gather drag
    if (this.marqueePointerId !== null && e.pointerId === this.marqueePointerId && this.visual.marquee) {
      this.visual.marquee.x1 = wx;
      this.visual.marquee.y1 = wy;
      const minX = Math.min(this.visual.marquee.x0, wx);
      const maxX = Math.max(this.visual.marquee.x0, wx);
      const minY = Math.min(this.visual.marquee.y0, wy);
      const maxY = Math.max(this.visual.marquee.y0, wy);
      const eng = this.getEngine();
      const gathered: number[] = [];
      for (let i = 0; i < eng.stars.length; i++) {
        const st = eng.stars[i];
        if (
          st.owner === this.humanSide &&
          st.x + st.radius >= minX &&
          st.x - st.radius <= maxX &&
          st.y + st.radius >= minY &&
          st.y - st.radius <= maxY
        ) {
          gathered.push(i);
        }
      }
      this.visual.selectedIds = gathered;
      return;
    }

    if (this.activePointerId === null) {
      if (this.humanSide >= 0) {
        this.visual.hoveredId = this.findStarAt(wx, wy, 22);
      }
      return;
    }
    if (e.pointerId !== this.activePointerId) return;

    this.visual.cursorWorldX = wx;
    this.visual.cursorWorldY = wy;

    if (!this.movedEnough && Math.hypot(sx - this.downScreenX, sy - this.downScreenY) > 12) {
      this.movedEnough = true;
      this.visual.selectedIds = [];
    }
    if (!this.movedEnough) return;

    const engine = this.getEngine();
    const stars = engine.stars;
    const primarySrc = stars[this.visual.sourceIds[0]];
    if (!primarySrc || primarySrc.owner !== this.humanSide) {
      this.cancelDrag();
      return;
    }

    // Dragging back onto the primary source star cleanly cancels target
    const distToPrimary = Math.hypot(wx - primarySrc.x, wy - primarySrc.y);
    if (distToPrimary < primarySrc.radius + 14) {
      this.visual.targetId = -1;
      this.visual.isPullAdjusted = false;
      this.visual.fraction = this.defaultFraction;
      return;
    }

    // Check if cursor directly enters any OTHER star's magnetic snap radius
    const hitDirect = this.findStarAt(wx, wy, 30);
    if (hitDirect !== -1 && hitDirect !== this.visual.sourceIds[0]) {
      if (
        this.candidateChainStar !== -1 &&
        this.candidateChainStar !== hitDirect &&
        stars[this.candidateChainStar]?.owner === this.humanSide &&
        !this.visual.sourceIds.includes(this.candidateChainStar)
      ) {
        this.visual.sourceIds.push(this.candidateChainStar);
      }

      this.visual.targetId = hitDirect;
      if (stars[hitDirect].owner === this.humanSide && !this.visual.sourceIds.includes(hitDirect)) {
        this.candidateChainStar = hitDirect;
      } else {
        this.candidateChainStar = -1;
      }
    }

    // Smooth one-drag pull-through / ease-back fraction control (NEVER unlocks on forward over-pull!)
    if (this.visual.targetId !== -1) {
      const dst = stars[this.visual.targetId];
      let scx = 0;
      let scy = 0;
      for (const sid of this.visual.sourceIds) {
        scx += stars[sid].x;
        scy += stars[sid].y;
      }
      scx /= this.visual.sourceIds.length;
      scy /= this.visual.sourceIds.length;

      const ax = dst.x - scx;
      const ay = dst.y - scy;
      const aLen = Math.hypot(ax, ay) || 1;
      const ux = ax / aLen;
      const uy = ay / aLen;

      const rx = wx - dst.x;
      const ry = wy - dst.y;
      const proj = rx * ux + ry * uy;
      const lat = Math.abs(rx * -uy + ry * ux);

      // Unlock only if pulled far off sideways OR pulled far back toward source (NEVER on forward overpull!)
      if (lat > 125 || proj < -Math.max(85, Math.min(130, aLen * 0.48))) {
        if (
          this.candidateChainStar === this.visual.targetId &&
          stars[this.candidateChainStar]?.owner === this.humanSide &&
          !this.visual.sourceIds.includes(this.candidateChainStar)
        ) {
          this.visual.sourceIds.push(this.candidateChainStar);
          this.candidateChainStar = -1;
        }
        this.visual.targetId = -1;
        this.visual.isPullAdjusted = false;
        this.visual.fraction = this.defaultFraction;
      } else {
        const dead = 18;
        if (proj > dead) {
          const t = Math.min(1, (proj - dead) / 80);
          this.visual.fraction = this.defaultFraction + (1.0 - this.defaultFraction) * t;
          this.visual.isPullAdjusted = true;
        } else if (proj < -dead) {
          const t = Math.min(1, (-proj - dead) / 56);
          this.visual.fraction = this.defaultFraction - (this.defaultFraction - 0.15) * t;
          this.visual.isPullAdjusted = true;
        } else {
          this.visual.fraction = this.defaultFraction;
          this.visual.isPullAdjusted = false;
        }
        this.visual.fraction = Math.max(0.15, Math.min(1.0, Math.round(this.visual.fraction * 20) / 20));
      }
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.marqueePointerId !== null && e.pointerId === this.marqueePointerId) {
      this.marqueePointerId = null;
      this.visual.marquee = null;
      return;
    }

    if (this.activePointerId !== e.pointerId) return;

    const wasDrag = this.movedEnough;
    const sources = [...this.visual.sourceIds];
    const targetId = this.visual.targetId;
    const frac = this.visual.fraction;
    this.cancelDrag();

    if (this.humanSide < 0 || sources.length === 0) return;

    if (!wasDrag) {
      const tapped = sources[0];
      const now = performance.now();

      // Double-tap / double-click an owned star selects ALL owned stars!
      if (this.lastTapStar === tapped && now - this.lastTapTime < 340) {
        this.selectAllOwned();
        this.lastTapStar = -1;
        return;
      }
      this.lastTapStar = tapped;
      this.lastTapTime = now;

      if (this.visual.selectedIds.length === 1 && this.visual.selectedIds[0] === tapped) {
        this.visual.selectedIds = [];
      } else if (this.visual.selectedIds.length > 0 && !this.visual.selectedIds.includes(tapped)) {
        // Click owned star(s) -> click another owned star reinforces it!
        const eng = this.getEngine();
        let sent = false;
        for (const sid of this.visual.selectedIds) {
          if (sid === tapped) continue;
          if (eng.stars[sid]?.owner === this.humanSide) {
            if (!sent) {
              this.callbacks.onFirstHumanOrder?.();
              sent = true;
            }
            eng.issueOrder(this.humanSide, sid, tapped, this.defaultFraction);
          }
        }
        this.visual.selectedIds = [];
      } else {
        this.visual.selectedIds = [tapped];
      }
      return;
    }

    if (targetId !== -1) {
      const eng = this.getEngine();
      let sentAny = false;
      for (const sid of sources) {
        if (sid === targetId) continue;
        if (eng.stars[sid]?.owner === this.humanSide) {
          if (!sentAny) {
            this.callbacks.onFirstHumanOrder?.();
            sentAny = true;
          }
          eng.issueOrder(this.humanSide, sid, targetId, frac);
        }
      }
    }
  };

  private onPointerCancel = (e: PointerEvent): void => {
    if (this.marqueePointerId === e.pointerId) {
      this.marqueePointerId = null;
      this.visual.marquee = null;
    }
    if (this.activePointerId === e.pointerId) {
      this.cancelDrag();
    }
  };

  private onWheel = (e: WheelEvent): void => {
    if (this.humanSide < 0) return;
    e.preventDefault();
    const step = e.deltaY < 0 ? 0.1 : -0.1;
    const next = Math.max(0.15, Math.min(1.0, Math.round((this.defaultFraction + step) * 20) / 20));
    this.setDefaultFraction(next);
    if (this.visual.active) {
      this.visual.fraction = next;
    }
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    if (e.key === '1') this.setDefaultFraction(0.25);
    else if (e.key === '2') this.setDefaultFraction(0.5);
    else if (e.key === '3') this.setDefaultFraction(0.75);
    else if (e.key === '4') this.setDefaultFraction(1.0);
    else if (e.key === 'a' || e.key === 'A') this.selectAllOwned();
    else if (e.key === ' ') {
      e.preventDefault();
      this.callbacks.onTogglePause?.();
    } else if (e.key === 'r' || e.key === 'R') {
      this.callbacks.onRestart?.();
    } else if (e.key === 'm' || e.key === 'M') {
      this.callbacks.onToggleMute?.();
    } else if (e.key === 'Escape') {
      this.cancelDrag();
      this.visual.selectedIds = [];
    }
  };
}
