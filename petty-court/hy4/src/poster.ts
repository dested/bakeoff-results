import { byId } from './data';
import { tally } from './engine';
import { C, F } from './theme';
import { CaseItem, FaceSpec } from './types';

const W = 430;
const H = 537;
const SCALE = 1080 / W;

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill?: string, stroke?: string, lw = 2) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}

function txt(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, font: string, color: string, align: CanvasTextAlign = 'left') {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function wrap(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, max: number, lh: number, font: string, color: string, maxLines = 4) {
  ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  const words = s.split(' ');
  let line = '', yy = y, n = 0;
  for (const w of words) {
    const test = line ? line + ' ' + w : w;
    if (ctx.measureText(test).width > max && line) {
      ctx.fillText(line, x, yy); yy += lh; n++; line = w;
      if (n >= maxLines - 1) break;
    } else line = test;
  }
  if (line && n < maxLines) { ctx.fillText(line.length > 45 ? line.slice(0, 44) + '…' : line, x, yy); yy += lh; }
  return yy;
}

function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = c; ctx.fill();
}

function drawFace(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, f: FaceSpec) {
  dot(ctx, cx, cy, r, f.bg);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.fillStyle = '#00000012';
  for (let i = -2; i <= 2; i++) dot(ctx, cx + i * 13, cy - r + 8, 1.6, '#00000018');
  ctx.beginPath(); ctx.ellipse(cx, cy + 4, r * 0.58, r * 0.66, 0, 0, Math.PI * 2); ctx.fillStyle = f.skin; ctx.fill();
  dot(ctx, cx - r * 0.58, cy + 4, r * 0.15, f.skin);
  dot(ctx, cx + r * 0.58, cy + 4, r * 0.15, f.skin);
  ctx.fillStyle = f.hair;
  if (f.style === 'curly' || f.style === 'bun') {
    for (let i = 0; i < 6; i++) dot(ctx, cx - r * 0.55 + i * r * 0.22, cy - r * 0.46 + (i % 2) * 5, r * 0.28, f.hair);
    if (f.style === 'bun') dot(ctx, cx, cy - r * 0.82, r * 0.22, f.hair);
  } else if (f.style === 'long' || f.style === 'bob' || f.style === 'bangs') {
    ctx.beginPath(); ctx.ellipse(cx, cy - r * 0.18, r * 0.66, r * 0.62, 0, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - r * 0.66, cy - r * 0.2, r * 0.18, r * 0.9);
    ctx.fillRect(cx + r * 0.48, cy - r * 0.2, r * 0.18, r * 0.9);
    if (f.style === 'bangs') ctx.fillRect(cx - r * 0.5, cy - r * 0.42, r, r * 0.25);
  } else if (f.style === 'cap' || f.style === 'beanie') {
    ctx.beginPath(); ctx.ellipse(cx, cy - r * 0.3, r * 0.62, r * 0.46, 0, Math.PI, 0); ctx.fill();
    rr(ctx, cx - r * 0.7, cy - r * 0.38, r * 1.4, r * 0.22, 4, f.hair);
  } else if (f.style === 'flop') {
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.62, cy - r * 0.04);
    ctx.bezierCurveTo(cx - r * 0.7, cy - r * 0.8, cx + r * 0.3, cy - r * 0.9, cx + r * 0.6, cy - r * 0.4);
    ctx.lineTo(cx + r * 0.6, cy - r * 0.1);
    ctx.bezierCurveTo(cx + r * 0.2, cy - r * 0.42, cx - r * 0.1, cy - r * 0.5, cx - r * 0.36, cy - r * 0.2);
    ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.moveTo(cx - r * 0.6, cy - r * 0.1);
    ctx.lineTo(cx - r * 0.6, cy - r * 0.55); ctx.lineTo(cx - r * 0.2, cy - r * 0.4);
    ctx.lineTo(cx, cy - r * 0.7); ctx.lineTo(cx + r * 0.25, cy - r * 0.4);
    ctx.lineTo(cx + r * 0.62, cy - r * 0.6); ctx.lineTo(cx + r * 0.6, cy - r * 0.1);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#241C2C';
  if (f.eyes === 'sleepy' || f.eyes === 'squint') {
    ctx.fillRect(cx - r * 0.34, cy + r * 0.02, r * 0.22, 2.4);
    ctx.fillRect(cx + r * 0.12, cy + r * 0.02, r * 0.22, 2.4);
  } else if (f.eyes === 'wide') {
    dot(ctx, cx - r * 0.22, cy + r * 0.04, r * 0.12, '#FFFDF5');
    dot(ctx, cx + r * 0.22, cy + r * 0.04, r * 0.12, '#FFFDF5');
    dot(ctx, cx - r * 0.22, cy + r * 0.05, r * 0.06, '#241C2C');
    dot(ctx, cx + r * 0.22, cy + r * 0.05, r * 0.06, '#241C2C');
  } else {
    dot(ctx, cx - r * 0.22, cy + r * 0.03, r * 0.065, '#241C2C');
    dot(ctx, cx + r * 0.22, cy + r * 0.03, r * 0.065, '#241C2C');
  }
  ctx.strokeStyle = '#241C2C'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath();
  if (f.mouth === 'grin' || f.mouth === 'teeth') ctx.arc(cx, cy + r * 0.28, r * 0.24, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (f.mouth === 'frown') ctx.arc(cx, cy + r * 0.46, r * 0.22, 1.15 * Math.PI, 1.85 * Math.PI);
  else { ctx.moveTo(cx - r * 0.18, cy + r * 0.38); ctx.lineTo(cx + r * 0.18, cy + r * 0.36); }
  ctx.stroke();
  if (f.extra === 'glasses') {
    ctx.lineWidth = 2.6; ctx.strokeStyle = '#241C2C';
    ctx.beginPath(); ctx.roundRect(cx - r * 0.42, cy - r * 0.1, r * 0.36, r * 0.28, 5); ctx.stroke();
    ctx.beginPath(); ctx.roundRect(cx + r * 0.06, cy - r * 0.1, r * 0.36, r * 0.28, 5); ctx.stroke();
  } else if (f.extra === 'hoops') {
    ctx.strokeStyle = '#F2B84B'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(cx - r * 0.58, cy + r * 0.2, r * 0.12, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + r * 0.58, cy + r * 0.2, r * 0.12, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.lineWidth = 3; ctx.strokeStyle = C.ink; ctx.stroke();
}

export function renderPoster(c: CaseItem): string {
  const canvas = document.createElement('canvas');
  canvas.width = 1080; canvas.height = 1350;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.scale(SCALE, SCALE);
  ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);
  for (let y = 8; y < H; y += 15) for (let x = 8; x < W; x += 15) dot(ctx, x, y, 0.9, '#141B2E16');
  rr(ctx, 10, 10, W - 20, H - 20, 10, undefined, C.ink, 4);
  rr(ctx, 17, 17, W - 34, H - 34, 6, undefined, '#141B2E40', 1);

  txt(ctx, 'PETTY', 34, 68, '900 60px PettyDisplay', C.ink);
  txt(ctx, 'COURT OF SMALL GRIEVANCES', 35, 86, '10px PettyMono', '#6B5C43');
  txt(ctx, c.caseNo + '  ·  SESSION 1, FOREVER', W - 34, 68, '10px PettyMono', '#6B5C43', 'right');
  ctx.fillStyle = C.ink; ctx.fillRect(34, 96, W - 68, 3);

  txt(ctx, c.verdict === 'guilty' ? 'GUILTY' : 'NOT GUILTY', 34, 154, c.verdict === 'guilty' ? '900 76px PettyDisplay' : '900 55px PettyDisplay', c.verdict === 'guilty' ? C.red : '#2E8B62');
  ctx.save();
  ctx.translate(W - 78, 142); ctx.rotate(-0.16);
  rr(ctx, -50, -23, 100, 46, 5, undefined, c.verdict === 'guilty' ? C.red : '#2E8B62', 4);
  rr(ctx, -45, -18, 90, 36, 3, undefined, c.verdict === 'guilty' ? C.red : '#2E8B62', 1.5);
  txt(ctx, c.verdict === 'guilty' ? 'GUILTY' : 'ACQUITTED', 0, 7, '900 17px PettyDisplay', c.verdict === 'guilty' ? C.red : '#2E8B62', 'center');
  ctx.restore();

  wrap(ctx, c.title, 34, 194, W - 68, 28, '900 25px PettySerif', C.ink, 2);
  txt(ctx, 'THE PEOPLE OF THE GROUP CHAT', 34, 258, '10px PettyMono', '#6B5C43');
  txt(ctx, 'v.', W / 2, 290, '900 20px PettyDisplay', C.ink, 'center');
  drawFace(ctx, 108, 292, 43, byId(c.plaintiffId).face);
  drawFace(ctx, W - 108, 292, 43, byId(c.defendantId).face);
  txt(ctx, byId(c.plaintiffId).short, 108, 352, '11px PettyMono', C.ink, 'center');
  txt(ctx, byId(c.defendantId).short, W - 108, 352, '11px PettyMono', C.ink, 'center');

  const t = tally(c);
  txt(ctx, 'THE JURY', 34, 382, '10px PettyMono', '#6B5C43');
  txt(ctx, t.guilty + ' GUILTY  /  ' + t.notGuilty + ' NOT GUILTY', W - 34, 382, '10px PettyMono', '#6B5C43', 'right');
  for (let i = 0; i < t.total; i++) {
    dot(ctx, 40 + i * (W - 80) / Math.max(1, t.total - 1), 398, 8, i < t.guilty ? C.red : C.mint);
    dot(ctx, 40 + i * (W - 80) / Math.max(1, t.total - 1), 398, 8, 'transparent');
    ctx.beginPath(); ctx.arc(40 + i * (W - 80) / Math.max(1, t.total - 1), 398, 8, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = C.ink; ctx.stroke();
  }

  rr(ctx, 28, 412, W - 56, 76, 8, C.gold, C.ink, 3);
  txt(ctx, 'THE SENTENCE', 40, 430, '10px PettyMono', C.ink2);
  txt(ctx, c.sentence ? c.sentence.title.slice(0, 24) : 'ONE DRAMATIC APOLOGY', 40, 456, '900 24px PettyDisplay', C.ink);
  wrap(ctx, c.sentence ? c.sentence.detail : 'The plaintiff is fined one (1) dramatic apology in the group chat.', 40, 474, W - 80, 12, '11px PettyBody', C.ink2, 1);

  ctx.save(); ctx.translate(W - 56, H - 46); ctx.rotate(-0.12);
  dot(ctx, 0, 0, 22, C.ink); dot(ctx, 0, 0, 18, C.gold);
  txt(ctx, 'P', 0, 8, '900 24px PettyDisplay', C.ink, 'center');
  ctx.restore();
  txt(ctx, 'NO HARD FEELINGS (PROBABLY)', 34, H - 42, '11px PettyMono', '#6B5C43');
  txt(ctx, 'MADE IN PETTY · NO INTERNET', 34, H - 26, '9px PettyMono', '#8B7C61');
  return canvas.toDataURL('image/png');
}

export function downloadPoster(dataUrl: string) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = 'petty-verdict-' + Date.now() + '.png';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  try {
    const blob = (window as any).__pettyPosterBlob;
    if (blob && (navigator as any).canShare?.({ files: [blob] })) (navigator as any).share({ files: [blob], title: 'PETTY verdict' }).catch(() => {});
  } catch (e) { /* download already happened */ }
}
