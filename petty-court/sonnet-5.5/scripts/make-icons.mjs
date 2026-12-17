// Renders the Pettifog app icons (judge wig + gavel emblem on plum) with headless Chromium.
//   node scripts/make-icons.mjs            -> writes assets/images/*.png
//   node scripts/make-icons.mjs --preview /some/dir/preview.png   (also writes a small-size contact sheet)
// The emblem below mirrors EmblemShapes in src/art/Logo.tsx (keep the two in sync by eye).
import { chromium } from '/tmp/pw/node_modules/playwright/index.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const EXE = '…';
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../assets/images');

const C = {
  ink: '#1B1026', plum: '#241533', plum2: '#33204A', plum3: '#46306A', paper: '#FFF1D6',
  gold: '#FFC83D', gold2: '#E3A100', red: '#EF3E36',
};

const CURLS = [
  [50, 18, 15], [33, 24, 12.5], [67, 24, 12.5], [20, 37, 12], [80, 37, 12],
  [35, 36, 10], [65, 36, 10],
  [17, 53, 11.5], [83, 53, 11.5], [20, 69, 11], [80, 69, 11], [27, 83, 9], [73, 83, 9],
];
const f = (n) => Math.round(n * 100) / 100;
const swirl = (cx, cy, r) => {
  const s = r * 0.5;
  return `M ${f(cx + s)} ${f(cy + 0.1 * r)} A ${s} ${s} 0 1 1 ${f(cx + 0.1 * r)} ${f(cy - s)}`;
};
const crescent = (cx, cy, r) => {
  const rr = r - 1.9;
  const a0 = (-5 * Math.PI) / 180;
  const a1 = (115 * Math.PI) / 180;
  return `M ${f(cx + rr * Math.cos(a0))} ${f(cy + rr * Math.sin(a0))} A ${rr} ${rr} 0 0 1 ${f(cx + rr * Math.cos(a1))} ${f(cy + rr * Math.sin(a1))}`;
};
const INK_PASS = CURLS.map(([x, y, r]) => `M ${x - r} ${y} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0`).join(' ');
const GAVEL = 'translate(75 77) rotate(50)';

/**
 * Emblem in the 100x100 box. `pal` recolours it (monochrome uses it to build an alpha mask).
 * halo: draw a cream "sticker border" behind (so the ink outline survives on dark plum).
 * simple: drop swirls/shade/small face details (favicon).
 */
function emblem({ pal, halo = 0, simple = false }) {
  const o = [];
  if (halo) {
    const H = halo;
    o.push(`<path d="${INK_PASS}" fill="${pal.halo}" stroke="${pal.halo}" stroke-width="${6.4 + H * 2}" stroke-linejoin="round"/>`);
    o.push(`<g transform="${GAVEL}" fill="${pal.halo}" stroke="${pal.halo}" stroke-linejoin="round">` +
      `<rect x="-4" y="2" width="8" height="33" rx="3.5" stroke-width="${2.8 + H * 2}"/>` +
      `<rect x="-17" y="-11" width="34" height="22" rx="5" stroke-width="${3 + H * 2}"/></g>`);
  }
  o.push(`<path d="${INK_PASS}" fill="${pal.silhouette}" stroke="${pal.silhouette}" stroke-width="6.4" stroke-linejoin="round"/>`);
  const cw = simple ? 3 : 2.2;
  CURLS.forEach(([x, y, r]) => {
    o.push(`<circle cx="${x}" cy="${y}" r="${r}" fill="${pal.wig}" stroke="${pal.ink}" stroke-width="${cw}"/>`);
    if (!simple) {
      o.push(`<path d="${crescent(x, y, r)}" fill="none" stroke="${pal.shade}" stroke-width="${f(r * 0.26)}" stroke-linecap="round"/>`);
      o.push(`<path d="${swirl(x, y, r)}" fill="none" stroke="${pal.ink}" stroke-width="1.7" stroke-linecap="round"/>`);
    }
  });
  o.push(`<ellipse cx="50" cy="54" rx="14.5" ry="19" fill="${pal.skin}" stroke="${pal.ink}" stroke-width="${simple ? 3 : 2.6}"/>`);
  o.push(`<circle cx="43" cy="54.5" r="${simple ? 2.8 : 2.2}" fill="${pal.ink}"/><circle cx="57" cy="54.5" r="${simple ? 2.8 : 2.2}" fill="${pal.ink}"/>`);
  if (!simple) {
    o.push(`<path d="M 38.5 52.6 L 47.5 52.6 M 52.5 52.6 L 61.5 52.6" stroke="${pal.ink}" stroke-width="2.2" stroke-linecap="round" fill="none"/>`);
    o.push(`<path d="M 47.6 59.2 Q 50 62.6 52.4 59.2" fill="none" stroke="${pal.ink}" stroke-width="2" stroke-linecap="round"/>`);
  }
  o.push(`<path d="M 44.5 66.5 Q 50 64.2 55.5 66.5" fill="none" stroke="${pal.ink}" stroke-width="${simple ? 2.6 : 2}" stroke-linecap="round"/>`);
  const bw = simple ? 3 : 2.2;
  o.push(`<path d="M 34 49 C 32 43 37 39.5 41 41.5 C 43.5 38 49.5 39.5 50.5 44 C 51 47 49 48.5 46.5 48.5 C 43 50.5 37 51 34 49 Z" fill="${pal.wig}" stroke="${pal.ink}" stroke-width="${bw}" stroke-linejoin="round"/>`);
  o.push(`<path d="M 66 49 C 68 43 63 39.5 59 41.5 C 56.5 38 50.5 39.5 49.5 44 C 49 47 51 48.5 53.5 48.5 C 57 50.5 63 51 66 49 Z" fill="${pal.wig}" stroke="${pal.ink}" stroke-width="${bw}" stroke-linejoin="round"/>`);
  const gs = simple ? 3.4 : 3;
  o.push(`<g transform="${GAVEL}">` +
    `<rect x="-4" y="2" width="8" height="33" rx="3.5" fill="${pal.wood}" stroke="${pal.ink}" stroke-width="${simple ? 3.2 : 2.8}"/>` +
    (simple ? '' : `<rect x="-1.6" y="5" width="2.2" height="24" rx="1.1" fill="${pal.wood2}"/>`) +
    `<rect x="-17" y="-11" width="34" height="22" rx="5" fill="${pal.gold}" stroke="${pal.ink}" stroke-width="${gs}"/>` +
    `<rect x="-17" y="-11" width="8" height="22" rx="3" fill="${pal.red}" stroke="${pal.ink}" stroke-width="${gs}"/>` +
    `<rect x="9" y="-11" width="8" height="22" rx="3" fill="${pal.red}" stroke="${pal.ink}" stroke-width="${gs}"/>` +
    (simple ? '' : `<path d="M -4 -6.5 L 5 -6.5" stroke="${pal.hi}" stroke-width="2.6" stroke-linecap="round"/><path d="M -4 6 L 7 6" stroke="${pal.gold2}" stroke-width="2.6" stroke-linecap="round"/>`) +
    `</g>`);
  return o.join('\n');
}

const COLOR = {
  ink: C.ink, silhouette: C.ink, wig: '#FFFFFF', shade: '#C9BCE6', skin: '#F2C9A5', wood: '#C98A56', wood2: '#E9B27E',
  gold: C.gold, gold2: C.gold2, red: C.red, hi: '#FFF1B8', halo: C.paper,
};
const MONO = {
  ink: '#000', silhouette: '#fff', wig: '#fff', shade: '#fff', skin: '#fff', wood: '#fff', wood2: '#fff',
  gold: '#fff', gold2: '#fff', red: '#fff', hi: '#fff', halo: '#fff',
};

/** an <svg> of `px` x `px` containing the emblem centred and scaled so its 100-box is `box` px wide */
function page({ px, bg, body }) {
  return `<!doctype html><html><body style="margin:0;background:transparent">
<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 ${px} ${px}">${bg}${body}</svg></body></html>`;
}
// the emblem's visual centre is ~(48,51.5) of its 100 box, so nudge to optically centre it
const place = (box, dy = 0) => `translate(${(1024 - box) / 2 + box * 0.02} ${(1024 - box) / 2 + dy - box * 0.015}) scale(${box / 100})`;

const plumBg = (w = 1024) => `
<defs>
  <radialGradient id="g" cx="50%" cy="46%" r="70%">
    <stop offset="0" stop-color="#3C2659"/><stop offset="0.55" stop-color="#2C1A40"/><stop offset="1" stop-color="#1D102B"/>
  </radialGradient>
</defs>
<rect width="${w}" height="${w}" fill="url(#g)"/>`;

// subtle court-seal ring + dots behind the emblem on the opaque icon
const seal = `
<g fill="none" stroke="#5E4488" stroke-opacity="0.55">
  <circle cx="512" cy="512" r="468" stroke-width="10"/>
  <circle cx="512" cy="512" r="440" stroke-width="3" stroke-dasharray="3 18" stroke-linecap="round"/>
</g>`;

const files = {
  'icon.png': {
    px: 1024,
    html: page({ px: 1024, bg: plumBg() + seal, body: `<g transform="${place(700, 0)}">${emblem({ pal: COLOR, halo: 1.5 })}</g>` }),
    transparent: false,
  },
  'splash-icon.png': {
    px: 1024,
    html: page({ px: 1024, bg: '', body: `<g transform="${place(820, 0)}">${emblem({ pal: COLOR, halo: 1.4 })}</g>` }),
    transparent: true,
  },
  'android-icon-foreground.png': {
    px: 1024,
    html: page({ px: 1024, bg: '', body: `<g transform="${place(640, 0)}">${emblem({ pal: COLOR, halo: 1.5 })}</g>` }),
    transparent: true,
  },
  'android-icon-background.png': {
    px: 1024,
    html: page({ px: 1024, bg: '<rect width="1024" height="1024" fill="#241533"/>', body: '' }),
    transparent: false,
  },
  'android-icon-monochrome.png': {
    px: 1024,
    html: page({
      px: 1024,
      bg: `<defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024"><rect width="1024" height="1024" fill="#000"/><g transform="${place(640, 0)}">${emblem({ pal: MONO })}</g></mask></defs>`,
      body: `<rect width="1024" height="1024" fill="#fff" mask="url(#m)"/>`,
    }),
    transparent: true,
  },
  'favicon.png': {
    px: 48,
    html: `<!doctype html><html><body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
<rect width="48" height="48" rx="0" fill="${C.plum}"/><g transform="translate(1 1.5) scale(0.46)">${emblem({ pal: COLOR, halo: 0, simple: true })}</g></svg></body></html>`,
    transparent: false,
  },
};

const browser = await chromium.launch({ executablePath: EXE });
fs.mkdirSync(OUT, { recursive: true });
for (const [name, spec] of Object.entries(files)) {
  const pg = await browser.newPage({ viewport: { width: spec.px, height: spec.px }, deviceScaleFactor: 1 });
  await pg.setContent(spec.html);
  await pg.screenshot({ path: path.join(OUT, name), omitBackground: spec.transparent, clip: { x: 0, y: 0, width: spec.px, height: spec.px } });
  await pg.close();
  console.log('wrote', name);
}

const prevIdx = process.argv.indexOf('--preview');
if (prevIdx > 0) {
  // contact sheet: the shipped PNGs at launcher sizes, over a mid-grey and a light wallpaper
  const imgs = (n) => `data:image/png;base64,${fs.readFileSync(path.join(OUT, n)).toString('base64')}`;
  const sheet = `<body style="margin:0;background:#8d8a99;font:12px sans-serif;color:#fff"><div style="display:flex;gap:20px;padding:20px;align-items:flex-end">
  ${[180, 120, 60, 40].map((s) => `<div><img src="${imgs('icon.png')}" width="${s}" style="border-radius:${s * 0.22}px;display:block"></div>`).join('')}
  </div><div style="display:flex;gap:20px;padding:20px;background:#ddd;align-items:flex-end;flex-shrink:0">
  ${[160, 80].map((s) => `<div style="background:#241533;border-radius:50%;width:${s}px;height:${s}px;position:relative;overflow:hidden;flex:none"><img src="${imgs('android-icon-foreground.png')}" width="${s}" style="position:absolute;left:0;top:0"></div>`).join('')}
  ${[160, 80].map((s) => `<div style="background:#f0f0f0;border-radius:50%;width:${s}px;height:${s}px;position:relative;overflow:hidden;flex:none"><img src="${imgs('android-icon-monochrome.png')}" width="${s}" style="position:absolute;left:0;top:0;filter:brightness(0.15)"></div>`).join('')}
  <img src="${imgs('favicon.png')}" width="48"><img src="${imgs('favicon.png')}" width="32"><img src="${imgs('favicon.png')}" width="16">
  <div style="background:#241533;padding:10px"><img src="${imgs('splash-icon.png')}" width="120"></div>
  </div></body>`;
  const pg = await browser.newPage({ viewport: { width: 760, height: 420 } });
  await pg.setContent(sheet);
  await pg.screenshot({ path: process.argv[prevIdx + 1] });
  console.log('preview ->', process.argv[prevIdx + 1]);
}
await browser.close();
