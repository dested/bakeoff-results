import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const OUT = path.resolve('assets/images');
fs.mkdirSync(OUT, { recursive: true });

const INK = '#16111F';
const PAPER = '#F7F0E1';
const RED = '#E24B2E';
const GOLD = '#F2B93C';
const LINE = '#0B0812';

function sealMarkup(scale = 1, bg = INK, withDots = true) {
  const dots = withDots
    ? `<g opacity="0.16">${Array.from({ length: 46 })
        .map((_, i) => {
          const x = 40 + ((i * 97) % 940);
          const y = 40 + ((i * 211) % 940);
          return `<circle cx="${x}" cy="${y}" r="6" fill="${PAPER}"/>`;
        })
        .join('')}</g>`
    : '';
  return `
  <g transform="translate(512 512) scale(${scale}) translate(-512 -512)">
    ${dots}
    <circle cx="512" cy="512" r="352" fill="${PAPER}" stroke="${LINE}" stroke-width="26"/>
    <circle cx="512" cy="512" r="312" fill="none" stroke="${RED}" stroke-width="12" stroke-dasharray="30 22" stroke-linecap="round"/>
    <g transform="rotate(-38 512 500)">
      <rect x="300" y="330" width="360" height="150" rx="52" fill="${RED}" stroke="${LINE}" stroke-width="28"/>
      <rect x="330" y="368" width="300" height="30" rx="15" fill="${PAPER}" opacity="0.35"/>
      <rect x="438" y="470" width="84" height="250" rx="34" fill="${GOLD}" stroke="${LINE}" stroke-width="28"/>
    </g>
    <rect x="300" y="700" width="424" height="82" rx="30" fill="${LINE}"/>
    <rect x="300" y="700" width="424" height="26" rx="13" fill="${GOLD}" opacity="0.55"/>
  </g>`;
}

function page(body, size, bg) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  html,body{margin:0;padding:0;background:${bg};width:${size}px;height:${size}px;overflow:hidden}
  svg{display:block}
  </style></head><body>
  <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">
    <rect width="1024" height="1024" fill="${bg}"/>
    ${body}
  </svg></body></html>`;
}

const browser = await chromium.launch();

async function shot(html, size, file) {
  const p = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await p.setContent(html);
  await p.screenshot({ path: path.join(OUT, file), omitBackground: false });
  await p.close();
  console.log('wrote', file, size);
}

// Main icon
await shot(page(sealMarkup(1), 1024, INK), 1024, 'icon.png');

// Android adaptive foreground: same art at 62% inside the safe zone
await shot(page(sealMarkup(0.58), 1024, '#00000000'), 1024, 'android-icon-foreground.png');
await shot(page('', 1024, INK), 1024, 'android-icon-background.png');

// Android monochrome (uses alpha only)
await shot(
  page(
    `<g transform="translate(512 512) scale(0.58) translate(-512 -512)">
      <circle cx="512" cy="512" r="352" fill="#fff" stroke="#000" stroke-width="26"/>
      <g transform="rotate(-38 512 500)">
        <rect x="300" y="330" width="360" height="150" rx="52" fill="#000"/>
        <rect x="438" y="470" width="84" height="250" rx="34" fill="#000"/>
      </g>
      <rect x="300" y="700" width="424" height="82" rx="30" fill="#000"/>
    </g>`,
    1024,
    '#00000000'
  ),
  1024,
  'android-icon-monochrome.png'
);

// Splash icon (transparent, art only)
await shot(page(sealMarkup(0.92), 1024, '#00000000'), 1024, 'splash-icon.png');

// Favicon
await shot(page(sealMarkup(1), 64, INK), 64, 'favicon.png');

await browser.close();
console.log('icons done');
