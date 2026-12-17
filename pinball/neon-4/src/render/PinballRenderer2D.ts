import type { TableConfig } from '../schema/tableSchema';
import type { PinballEngine } from '../engine/PinballEngine';
import type { GameEvent } from '../engine/events';
import type { CameraMode } from './PinballRenderer3D';
import { createPlayfieldAlbedoCanvas, updatePlayfieldEmissiveCanvas } from './playfieldArt';

/**
 * Indestructible Canvas 2D fallback renderer used ONLY if WebGL2 is unavailable
 * (e.g., stripped GPU-less automated test runners). Keeps gameplay & window.__pinball 100% live.
 */
export class PinballRenderer2D {
  public cameraMode: CameraMode = 'classic';
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private config: TableConfig;
  private albedoCanvas: HTMLCanvasElement;
  private emissiveCanvas: HTMLCanvasElement;
  private emissiveCtx: CanvasRenderingContext2D;
  private clockSec = 0;

  constructor(container: HTMLElement, config: TableConfig) {
    this.container = container;
    this.config = config;
    this.canvas = document.createElement('canvas');
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.style.display = 'block';
    container.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d')!;
    this.albedoCanvas = createPlayfieldAlbedoCanvas(config);
    this.emissiveCanvas = document.createElement('canvas');
    this.emissiveCanvas.width = config.dimensions.width;
    this.emissiveCanvas.height = config.dimensions.height;
    this.emissiveCtx = this.emissiveCanvas.getContext('2d')!;
  }

  public buildTable(config: TableConfig): void {
    this.config = config;
    this.albedoCanvas = createPlayfieldAlbedoCanvas(config);
    this.emissiveCanvas.width = config.dimensions.width;
    this.emissiveCanvas.height = config.dimensions.height;
  }

  public syncAndRender(engine: PinballEngine, _events: GameEvent[], dt: number): void {
    this.clockSec += dt;
    const cw = Math.max(320, this.container.clientWidth);
    const ch = Math.max(240, this.container.clientHeight);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }

    const ctx = this.ctx;
    ctx.fillStyle = '#04060d';
    ctx.fillRect(0, 0, cw, ch);

    const W = this.config.dimensions.width;
    const H = this.config.dimensions.height;
    const scale = Math.min((cw * 0.94) / W, (ch * 0.94) / H);
    const ox = (cw - W * scale) * 0.5;
    const oy = (ch - H * scale) * 0.5;

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    ctx.drawImage(this.albedoCanvas, 0, 0, W, H);
    updatePlayfieldEmissiveCanvas(this.emissiveCtx, engine, this.clockSec);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(this.emissiveCanvas, 0, 0, W, H);
    ctx.restore();

    // Flippers
    for (const f of engine.flippers) {
      ctx.save();
      ctx.strokeStyle = f.def.rubberColor ?? '#00f0ff';
      ctx.lineWidth = f.def.baseRadius * 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(f.def.x, f.def.y);
      ctx.lineTo(f.def.x + Math.cos(f.angle) * f.def.length, f.def.y + Math.sin(f.angle) * f.def.length);
      ctx.stroke();
      ctx.restore();
    }

    // Bumpers
    for (const b of engine.bumpers.values()) {
      ctx.fillStyle = b.flash > 0.2 ? '#ffffff' : b.def.color;
      ctx.beginPath();
      ctx.arc(b.def.x, b.def.y, b.def.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chrome balls
    const r = this.config.dimensions.ballRadius;
    for (const ball of engine.balls) {
      const grad = ctx.createRadialGradient(ball.x - 4, ball.y - 4, 2, ball.x, ball.y, r);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.5, '#cbd5e1');
      grad.addColorStop(1, '#334155');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, r * (1 + ball.z * 0.004), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  public dispose(): void {
    if (this.canvas.parentElement === this.container) {
      this.container.removeChild(this.canvas);
    }
  }
}
