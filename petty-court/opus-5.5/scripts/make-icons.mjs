// Builds the Roo Court app icon, favicon and splash image from a standalone SVG drawing of
// Judge Roo (the same art as src/art/Judge.tsx, pose "smug", re-drawn here as an SVG string)
// and rasterises them with Playwright's Chromium.
//
//   node scripts/make-icons.mjs
//
// Playwright is resolved from the project, then from $PLAYWRIGHT_DIR, then /tmp/pw.
// Chromium: $CHROMIUM_PATH, else Playwright's default, else the newest build in ~/.cache/ms-playwright.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'assets', 'images');

const MUSTARD = '#F5B82E';
const MUSTARD_RAY = '#F8C64F';
const INK = '#1B1511';

// Judge Roo, head & shoulders, 100x100 viewBox.
const JUDGE = `
  <path d="M-2 102C0 92 12 87.4 34 85.6L66 85.6C88 87.4 100 92 102 102Z" fill="#2A2321" stroke="#1B1511" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M17 101Q18 95 15.4 90.6M83 101Q82 95 84.6 90.6M26.6 101Q27.4 95 25.6 88.4M73.4 101Q72.6 95 74.4 88.4" stroke="#4B403A" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  <path d="M37.6 85.6L50 102L62.4 85.6Z" fill="#FFFFFF" stroke="#1B1511" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M41.4 74L40.6 88Q50 93 59.4 88L58.6 74Z" fill="#B5793F" stroke="#1B1511" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M40.4 87.2L49.4 91.2L44.4 94.8Z" fill="#FFFFFF" stroke="#1B1511" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M59.6 87.2L50.6 91.2L55.6 94.8Z" fill="#FFFFFF" stroke="#1B1511" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M46.4 91.6L45.6 101L49.6 101L49.8 92.2ZM53.6 91.6L54.4 101L50.4 101L50.2 92.2Z" fill="#FFFFFF" stroke="#1B1511" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>
  <g>
  <path d="M33.7 31.2C26.3 25.5 20.9 13.7 22.6 6.2C24.4 0.9 31.5 2.7 35.9 9.1C40.2 15.6 43.2 22.9 43.8 28.3Z" fill="#B5793F" stroke="#1B1511" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M34.7 26.2C30.2 21.3 26.9 14.4 27.4 9.8C28.9 7 32.6 9.6 35.1 13.8C37.4 17.7 39.2 22 39.5 25Z" fill="#E9A98C"/>
  <path d="M66.3 31.2C73.7 25.5 79.1 13.7 77.4 6.2C75.6 0.9 68.5 2.7 64.1 9.1C59.8 15.6 56.8 22.9 56.2 28.3Z" fill="#B5793F" stroke="#1B1511" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M65.3 26.2C69.8 21.3 73.1 14.4 72.6 9.8C71.1 7 67.4 9.6 64.9 13.8C62.6 17.7 60.8 22 60.5 25Z" fill="#E9A98C"/>
  </g>
  <path d="M50 22C64 22 73 30 73 42C73 51 68.6 56 66.4 62C64.6 67 65.6 75 62 80.6C59.4 84.6 55 86 50 86C45 86 40.6 84.6 38 80.6C34.4 75 35.4 67 33.6 62C31.4 56 27 51 27 42C27 30 36 22 50 22Z" fill="#B5793F" stroke="#1B1511" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M50 30Q47 40 48 54L52 54Q53 40 50 30Z" fill="#965F2C"/>
  <path d="M50 56C58.6 56 64.4 61 64.4 68.6C64.4 78.4 58.4 85.8 50 85.8C41.6 85.8 35.6 78.4 35.6 68.6C35.6 61 41.4 56 50 56Z" fill="#E8C49A"/>
  <path d="M50 22C64 22 73 30 73 42C73 51 68.6 56 66.4 62C64.6 67 65.6 75 62 80.6C59.4 84.6 55 86 50 86C45 86 40.6 84.6 38 80.6C34.4 75 35.4 67 33.6 62C31.4 56 27 51 27 42C27 30 36 22 50 22Z" fill="none" stroke="#1B1511" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
  <g>
  <ellipse cx="40.6" cy="45.6" rx="3.8" ry="4.4" fill="#1B1511"/>
  <circle cx="41.800000000000004" cy="47.2" r="1.1" fill="#FFFFFF"/>
  <g>
  <path d="M35.800000000000004 46.2L45.4 46.6L45.4 39.6L35.800000000000004 39.6Z" fill="#B5793F"/>
  <path d="M35.800000000000004 46.2L45.4 46.6" stroke="#1B1511" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  </g>
  <path d="M37 52Q40.6 53.6 44.2 52" stroke="#965F2C" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  </g>
  <g>
  <ellipse cx="59.4" cy="45.6" rx="3.8" ry="4.4" fill="#1B1511"/>
  <circle cx="60.6" cy="47.2" r="1.1" fill="#FFFFFF"/>
  <g>
  <path d="M64.2 46.2L54.6 46.6L54.6 39.6L64.2 39.6Z" fill="#B5793F"/>
  <path d="M64.2 46.2L54.6 46.6" stroke="#1B1511" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  </g>
  <path d="M55.8 52Q59.4 53.6 63 52" stroke="#965F2C" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  </g>
  <path d="M34.6 40.4Q39 38.5 44.6 40.6M55.4 37Q61 33.8 65.4 34.6" stroke="#5A3518" stroke-width="3.8" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  <path d="M50 70L50 75" stroke="#1B1511" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  <g>
  <path d="M44.4 77.2Q50 79 56 74.6" stroke="#1B1511" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  <path d="M54.8 73.4Q57.2 73.8 57.2 76.2" stroke="#1B1511" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  </g>
  <path d="M43 64Q50 60.4 57 64Q56.6 69.8 50 70.8Q43.4 69.8 43 64Z" fill="#1B1511" stroke="#1B1511" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
  <ellipse cx="46.8" cy="64" rx="2" ry="1" fill="#6E625B"/>
  <g>
  <path d="M36.8 55.4L29.4 48.6M63.2 55.4L70.6 48.6M48.2 55.4Q50 53.4 51.8 55.4" stroke="#1B1511" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  <path d="M36.8 55.4L48 55.4A5.6 5.6 0 0 1 36.8 55.4Z" fill="rgba(255,255,255,0.35)" stroke="#1B1511" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M52 55.4L63.2 55.4A5.6 5.6 0 0 1 52 55.4Z" fill="rgba(255,255,255,0.35)" stroke="#1B1511" stroke-width="3.4" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M36.8 55.4L48 55.4A5.6 5.6 0 0 1 36.8 55.4Z" stroke="#E2AC3F" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  <path d="M52 55.4L63.2 55.4A5.6 5.6 0 0 1 52 55.4Z" stroke="#E2AC3F" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  <path d="M39.2 59.2L42.4 56.6M54.4 59.2L57.6 56.6" stroke="#FFFFFF" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  </g>
  <g>
  <g>
  <ellipse cx="22.6" cy="41" rx="6.6" ry="4.8" fill="#F4F1EA" stroke="#1B1511" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M19.6 41A2.6 2.2 0 1 1 22.6 38.8" stroke="#D8D0BF" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  </g>
  <g>
  <ellipse cx="22.6" cy="49.6" rx="6.6" ry="4.8" fill="#F4F1EA" stroke="#1B1511" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M19.6 49.6A2.6 2.2 0 1 1 22.6 47.4" stroke="#D8D0BF" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  </g>
  <g>
  <ellipse cx="22.6" cy="58.2" rx="6.6" ry="4.8" fill="#F4F1EA" stroke="#1B1511" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M19.6 58.2A2.6 2.2 0 1 1 22.6 56" stroke="#D8D0BF" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  </g>
  <g>
  <ellipse cx="77.4" cy="41" rx="6.6" ry="4.8" fill="#F4F1EA" stroke="#1B1511" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M80.4 41A2.6 2.2 0 1 0 77.4 38.8" stroke="#D8D0BF" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  </g>
  <g>
  <ellipse cx="77.4" cy="49.6" rx="6.6" ry="4.8" fill="#F4F1EA" stroke="#1B1511" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M80.4 49.6A2.6 2.2 0 1 0 77.4 47.4" stroke="#D8D0BF" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  </g>
  <g>
  <ellipse cx="77.4" cy="58.2" rx="6.6" ry="4.8" fill="#F4F1EA" stroke="#1B1511" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M80.4 58.2A2.6 2.2 0 1 0 77.4 56" stroke="#D8D0BF" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  </g>
  <path d="M27 44C24 27 34 15 50 15C66 15 76 27 73 44L72 36.4A4.6 4.6 0 0 1 64.7 34.2A4.5 4.5 0 0 1 57.3 32.6A4.4 4.4 0 0 1 50 32A4.4 4.4 0 0 1 42.7 32.6A4.5 4.5 0 0 1 35.3 34.2A4.6 4.6 0 0 1 28 36.4Z" fill="#F4F1EA" stroke="#1B1511" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M31.6 27.6Q35 24 38.4 26.4Q41.8 23 45.2 25.6M54.8 25.6Q58.2 23 61.6 26.4Q65 24 68.4 27.6M30 35Q33.4 31.6 36.8 33.6M63.2 33.6Q66.6 31.6 70 35" stroke="#D8D0BF" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" fill="none"/>
  </g>
`;

/** sunburst wedges around (cx, cy) */
function rays(cx, cy, n, r, color) {
  let d = '';
  for (let i = 0; i < n; i++) {
    const a0 = ((i * 2) / (n * 2)) * Math.PI * 2;
    const a1 = ((i * 2 + 1) / (n * 2)) * Math.PI * 2;
    const p = (a) => `${(cx + r * Math.cos(a)).toFixed(1)} ${(cy + r * Math.sin(a)).toFixed(1)}`;
    d += `M${cx} ${cy}L${p(a0)}L${p(a1)}Z`;
  }
  return `<path d="${d}" fill="${color}"/>`;
}

const svg = (viewBox, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">${body}</svg>`;

// App icon: full bleed mustard + rays, judge large, robe running off the bottom edge.
const ICON = svg(
  '0 0 100 100',
  `<rect width="100" height="100" fill="${MUSTARD}"/>${rays(50, 52, 14, 90, MUSTARD_RAY)}` +
    `<g transform="translate(50 54) scale(0.92) translate(-50 -50)">${JUDGE}</g>`,
);

// Favicon: tighter crop on the head so it reads at 64px.
const FAVICON = svg(
  '0 0 100 100',
  `<rect width="100" height="100" fill="${MUSTARD}"/>` +
    `<g transform="translate(50 52) scale(1.18) translate(-50 -46)">${JUDGE}</g>`,
);

// Splash: round sticker badge on transparent, head popping out of the top.
const SPLASH = svg(
  '0 0 100 100',
  `<defs><clipPath id="badge"><circle cx="50" cy="54" r="40"/><rect x="0" y="0" width="100" height="50"/></clipPath></defs>` +
    `<circle cx="50" cy="54" r="44" fill="#FFFFFF"/>` +
    `<circle cx="50" cy="54" r="40" fill="#FFF9EE" stroke="${INK}" stroke-width="3"/>` +
    `<g clip-path="url(#badge)"><g transform="translate(50 52) scale(0.86) translate(-50 -46)">${JUDGE}</g></g>` +
    `<circle cx="50" cy="54" r="40" fill="none" stroke="${INK}" stroke-width="3" clip-path="inset(50% 0 0 0)"/>`,
);

// ---------------------------------------------------------------------------------------------
// PNG encoding (so we control alpha exactly: the icon must be opaque)

function crc32(buf) {
  if (zlib.crc32) return zlib.crc32(buf) >>> 0;
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePNG(rgba, w, h, alpha) {
  const ch = alpha ? 4 : 3;
  const raw = Buffer.alloc((w * ch + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * ch + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const s = (y * w + x) * 4;
      const d = y * (w * ch + 1) + 1 + x * ch;
      raw[d] = rgba[s];
      raw[d + 1] = rgba[s + 1];
      raw[d + 2] = rgba[s + 2];
      if (alpha) raw[d + 3] = rgba[s + 3];
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = alpha ? 6 : 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------------------------
// browser

async function loadPlaywright() {
  const candidates = [ROOT, process.env.PLAYWRIGHT_DIR, '/tmp/pw'].filter(Boolean);
  for (const dir of candidates) {
    try {
      const req = createRequire(path.join(dir, 'package.json'));
      return req('playwright');
    } catch {
      /* try next */
    }
  }
  throw new Error('playwright not found (npm i playwright in /tmp/pw, or set PLAYWRIGHT_DIR)');
}

function cachedChromium() {
  const cache = path.join(os.homedir(), '.cache', 'ms-playwright');
  if (!fs.existsSync(cache)) return undefined;
  const builds = fs
    .readdirSync(cache)
    .filter((d) => /^chromium(_headless_shell)?-\d+$/.test(d))
    .sort((a, b) => Number(b.split('-').pop()) - Number(a.split('-').pop()));
  for (const b of builds) {
    for (const rel of [
      'chrome-headless-shell-linux64/chrome-headless-shell',
      'chrome-linux64/chrome',
      'chrome-linux/chrome',
      'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
      'chrome-win/chrome.exe',
    ]) {
      const p = path.join(cache, b, rel);
      if (fs.existsSync(p)) return p;
    }
  }
  return undefined;
}

async function launch(chromium) {
  if (process.env.CHROMIUM_PATH) return chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  try {
    return await chromium.launch();
  } catch (e) {
    const exe = cachedChromium();
    if (!exe) throw e;
    return chromium.launch({ executablePath: exe });
  }
}

/** Rasterise an SVG string to raw RGBA via a canvas in the page. */
async function rasterise(page, svgText, w, h) {
  const b64 = await page.evaluate(
    async ({ svgText, w, h }) => {
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgText);
      await img.decode();
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d');
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      const data = ctx.getImageData(0, 0, w, h).data;
      let s = '';
      const CH = 0x8000;
      for (let i = 0; i < data.length; i += CH) s += String.fromCharCode.apply(null, data.subarray(i, i + CH));
      return btoa(s);
    },
    { svgText: svgText.replace('width="100%" height="100%"', `width="${w}" height="${h}"`), w, h },
  );
  return Buffer.from(b64, 'base64');
}

const { chromium } = await loadPlaywright();
const browser = await launch(chromium);
const page = await browser.newPage();
await page.setContent('<!doctype html><html><body></body></html>');
fs.mkdirSync(OUT, { recursive: true });

const jobs = [
  { file: 'icon.png', svg: ICON, size: 1024, alpha: false },
  { file: 'favicon.png', svg: FAVICON, size: 64, alpha: false },
  { file: 'splash.png', svg: SPLASH, size: 512, alpha: true },
];
for (const j of jobs) {
  const rgba = await rasterise(page, j.svg, j.size, j.size);
  fs.writeFileSync(path.join(OUT, j.file), encodePNG(rgba, j.size, j.size, j.alpha));
  console.log(`wrote assets/images/${j.file} (${j.size}x${j.size}${j.alpha ? ', transparent' : ''})`);
}
await browser.close();
