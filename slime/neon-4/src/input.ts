import type { BrushState, ToolName } from './types';

export interface InputCallbacks {
  onToolChange: (tool: ToolName) => void;
  onReseed: () => void;
  onTogglePause: () => void;
  onToggleMute: () => void;
  onToggleHud: () => void;
  onToggleEcology: () => void;
  onUserActivity: () => void;
}

export class InputController {
  readonly brush: BrushState = {
    active: false,
    tool: 'feed',
    seedSpecies: 4,
    prevX: 0.5,
    prevY: 0.5,
    currX: 0.5,
    currY: 0.5,
    velX: 0,
    velY: 0,
    radius: 86,
    strength: 1.0,
    cursorVisible: false,
  };

  private canvas: HTMLCanvasElement;
  private cb: InputCallbacks;
  private activePointers = new Map<number, { x: number; y: number; button: number }>();
  private savedTool: ToolName | null = null;
  private disabled = false;

  constructor(canvas: HTMLCanvasElement, cb: InputCallbacks, filmMode: boolean) {
    this.canvas = canvas;
    this.cb = cb;
    this.disabled = filmMode;

    if (!filmMode) {
      this.bindEvents();
    }
  }

  setTool(tool: ToolName): void {
    this.brush.tool = tool;
    this.savedTool = null;
  }

  setSeedSpecies(species: number): void {
    this.brush.seedSpecies = species;
  }

  /** Called once per frame after simulation reads prev->curr to advance prev smoothly */
  consumeStep(): void {
    this.brush.prevX = this.brush.currX;
    this.brush.prevY = this.brush.currY;
    this.brush.velX *= 0.65;
    this.brush.velY *= 0.65;
  }

  private toNorm(clientX: number, clientY: number): [number, number] {
    const rect = this.canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(rect.width, 1)));
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / Math.max(rect.height, 1)));
    return [x, y];
  }

  private bindEvents(): void {
    const c = this.canvas;

    c.addEventListener('contextmenu', (e) => e.preventDefault());

    c.addEventListener('pointerdown', (e) => {
      if (this.disabled) return;
      c.setPointerCapture(e.pointerId);
      const [nx, ny] = this.toNorm(e.clientX, e.clientY);
      this.activePointers.set(e.pointerId, { x: nx, y: ny, button: e.button });

      // Right-click drag -> temporary Cut shortcut; Shift+drag -> temporary Pulse; 2-finger touch -> Swirl!
      if (this.activePointers.size === 2) {
        if (!this.savedTool) this.savedTool = this.brush.tool;
        this.brush.tool = 'swirl';
      } else if (e.button === 2) {
        if (!this.savedTool) this.savedTool = this.brush.tool;
        this.brush.tool = 'cut';
      } else if (e.shiftKey && e.button === 0) {
        if (!this.savedTool) this.savedTool = this.brush.tool;
        this.brush.tool = 'pulse';
      }

      const [cx, cy] = this.getCentroid();
      this.brush.prevX = cx;
      this.brush.prevY = cy;
      this.brush.currX = cx;
      this.brush.currY = cy;
      this.brush.velX = 0;
      this.brush.velY = 0;
      this.brush.active = true;
      this.brush.cursorVisible = true;
      this.cb.onUserActivity();
    });

    c.addEventListener('pointermove', (e) => {
      if (this.disabled) return;
      const [nx, ny] = this.toNorm(e.clientX, e.clientY);
      this.brush.cursorVisible = e.pointerType !== 'touch' || this.activePointers.size > 0;

      if (this.activePointers.has(e.pointerId)) {
        const oldC = this.getCentroid();
        this.activePointers.set(e.pointerId, {
          x: nx,
          y: ny,
          button: this.activePointers.get(e.pointerId)!.button,
        });
        const [cx, cy] = this.getCentroid();
        // Velocity in 1920x1080 reference pixels per frame
        this.brush.velX = (cx - oldC[0]) * 1920;
        this.brush.velY = (cy - oldC[1]) * 1080;
        this.brush.currX = cx;
        this.brush.currY = cy;
      } else {
        this.brush.prevX = nx;
        this.brush.prevY = ny;
        this.brush.currX = nx;
        this.brush.currY = ny;
      }
      this.cb.onUserActivity();
    });

    const endPointer = (e: PointerEvent) => {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size === 0) {
        this.brush.active = false;
        if (e.pointerType === 'touch') {
          this.brush.cursorVisible = false;
        }
        if (this.savedTool) {
          this.brush.tool = this.savedTool;
          this.savedTool = null;
        }
      }
    };

    c.addEventListener('pointerup', endPointer);
    c.addEventListener('pointercancel', endPointer);
    c.addEventListener('pointerleave', () => {
      if (this.activePointers.size === 0) {
        this.brush.cursorVisible = false;
      }
    });

    // Scroll wheel smoothly adjusts brush radius
    c.addEventListener(
      'wheel',
      (e) => {
        if (this.disabled) return;
        e.preventDefault();
        const delta = e.deltaY > 0 ? -10 : 10;
        this.brush.radius = Math.max(32, Math.min(220, this.brush.radius + delta));
        this.cb.onUserActivity();
      },
      { passive: false }
    );

    window.addEventListener('keydown', (e) => {
      if (this.disabled) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      this.cb.onUserActivity();
      const k = e.key.toLowerCase();
      if (k === '1') this.cb.onToolChange('feed');
      else if (k === '2') this.cb.onToolChange('cut');
      else if (k === '3') this.cb.onToolChange('seed');
      else if (k === '4') this.cb.onToolChange('swirl');
      else if (k === '5') this.cb.onToolChange('pulse');
      else if (k === 'r') this.cb.onReseed();
      else if (k === ' ') {
        e.preventDefault();
        this.cb.onTogglePause();
      } else if (k === 'm') this.cb.onToggleMute();
      else if (k === 'h') this.cb.onToggleHud();
      else if (k === 'e') this.cb.onToggleEcology();
      else if (k === '[') this.brush.radius = Math.max(32, this.brush.radius - 14);
      else if (k === ']') this.brush.radius = Math.min(220, this.brush.radius + 14);
    });
  }

  private getCentroid(): [number, number] {
    let sx = 0;
    let sy = 0;
    let n = 0;
    for (const p of this.activePointers.values()) {
      sx += p.x;
      sy += p.y;
      n++;
    }
    return n > 0 ? [sx / n, sy / n] : [this.brush.currX, this.brush.currY];
  }
}
