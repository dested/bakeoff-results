import { Platform } from 'react-native';
import { fonts } from '../theme';
import { strokesToPaths, type Op, type Scene } from './scene';

const WEIGHT: Record<string, string> = {
  sansMedium: '500',
  sansBold: '700',
  monoBold: '700',
};

/** Rasterizes a scene on the web into a PNG data URI. Returns null off the web. */
export async function sceneToPngWeb(scene: Scene, scale = 1): Promise<string | null> {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(scene.w * scale);
  canvas.height = Math.round(scene.h * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);
  if (scene.bg) {
    ctx.fillStyle = scene.bg;
    ctx.fillRect(0, 0, scene.w, scene.h);
  }
  // wait for fonts so text renders with the right faces
  try {
    // @ts-ignore
    await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1500))]);
  } catch {
    // ignore
  }
  const drawImages = async () => {
    for (const op of scene.ops) {
      if (op.k !== 'image' || !op.src) continue;
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          ctx.save();
          if (op.r) {
            roundRect(ctx, op.x, op.y, op.w, op.h, op.r);
            ctx.clip();
          }
          ctx.drawImage(img, op.x, op.y, op.w, op.h);
          ctx.restore();
          resolve();
        };
        img.onerror = () => resolve();
        img.src = op.src;
      });
    }
  };
  for (const op of scene.ops) {
    if (op.k === 'image') continue;
    drawOp(ctx, op);
  }
  await drawImages();
  return canvas.toDataURL('image/png');
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function paint(ctx: CanvasRenderingContext2D, op: { fill?: string; stroke?: string; sw?: number; dash?: number; opacity?: number }, p: Path2D) {
  ctx.save();
  ctx.globalAlpha = op.opacity ?? 1;
  if (op.fill && op.fill !== 'none') {
    ctx.fillStyle = op.fill;
    ctx.fill(p, 'nonzero');
  }
  if (op.stroke) {
    ctx.strokeStyle = op.stroke;
    ctx.lineWidth = op.sw ?? 1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (op.dash) ctx.setLineDash([op.dash, op.dash]);
    ctx.stroke(p);
  }
  ctx.restore();
}

export function drawOp(ctx: CanvasRenderingContext2D, op: Op) {
  switch (op.k) {
    case 'rect': {
      const p = new Path2D();
      if (op.r) {
        const x = op.x;
        const y = op.y;
        const w = op.w;
        const h = op.h;
        const r = op.r;
        p.moveTo(x + r, y);
        p.arcTo(x + w, y, x + w, y + h, r);
        p.arcTo(x + w, y + h, x, y + h, r);
        p.arcTo(x, y + h, x, y, r);
        p.arcTo(x, y, x + w, y, r);
        p.closePath();
      } else p.rect(op.x, op.y, op.w, op.h);
      paint(ctx, op, p);
      break;
    }
    case 'circle': {
      const p = new Path2D();
      p.arc(op.cx, op.cy, op.r, 0, Math.PI * 2);
      paint(ctx, op, p);
      break;
    }
    case 'ellipse': {
      const p = new Path2D();
      p.ellipse(op.cx, op.cy, op.rx, op.ry, 0, 0, Math.PI * 2);
      paint(ctx, op, p);
      break;
    }
    case 'path':
      paint(ctx, op, new Path2D(op.d));
      break;
    case 'draw': {
      if (op.bg) {
        ctx.fillStyle = op.bg;
        ctx.fillRect(op.x, op.y, op.w, op.h);
      }
      for (const s of strokesToPaths(op.strokes, op.x, op.y, op.w, op.h)) {
        ctx.save();
        ctx.strokeStyle = s.stroke;
        ctx.lineWidth = s.sw;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.stroke(new Path2D(s.d));
        ctx.restore();
      }
      break;
    }
    case 'text': {
      ctx.save();
      ctx.globalAlpha = op.opacity ?? 1;
      ctx.fillStyle = op.color;
      const weight = WEIGHT[op.font] ?? '400';
      ctx.font = `${op.italic ? 'italic ' : ''}${weight} ${op.size}px "${fonts[op.font]}", sans-serif`;
      ctx.textBaseline = 'alphabetic';
      ctx.textAlign = op.align ?? 'left';
      // @ts-ignore letterSpacing exists in modern browsers
      ctx.letterSpacing = `${op.ls ?? 0}px`;
      ctx.translate(op.x, op.y);
      if (op.rot) ctx.rotate((op.rot * Math.PI) / 180);
      ctx.fillText(op.text, 0, 0);
      ctx.restore();
      break;
    }
    default:
      break;
  }
}
