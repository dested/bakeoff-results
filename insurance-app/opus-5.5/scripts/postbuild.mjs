// Small touches on the exported index.html: page title, theme colour,
// phone-friendly viewport, and a manifest so it can be added to a home screen.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const distDir = process.argv[2] ? path.resolve(process.argv[2]) : fileURLToPath(new URL('../dist', import.meta.url));
const file = path.join(distDir, 'index.html');
let html = fs.readFileSync(file, 'utf8');
html = html.replace(/<title>.*?<\/title>/, '<title>Harbor &amp; Pine</title>');
if (!html.includes('name="theme-color"')) {
  html = html.replace('</head>', '<meta name="theme-color" content="#16342A"><meta name="apple-mobile-web-app-capable" content="yes"><link rel="manifest" href="/manifest.webmanifest"></head>');
}
// A splash that shows before any JavaScript runs (React replaces it on start).
const splash = `<div style="flex:1;display:flex;align-items:center;justify-content:center;background:#16342A;height:100%"><svg width="96" height="96" viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5 L15.5 17 H19.5 L12.5 26 H35.5 L28.5 17 H32.5 Z" fill="#F4EFE4"/><rect x="22.4" y="26" width="3.2" height="3" fill="#F4EFE4"/><rect x="8" y="29.4" width="32" height="1.8" rx="0.9" fill="#F4EFE4"/><path d="M13.5 33 H34.5 L33 35 H15 Z" fill="#8FB9A8"/><path d="M16.5 37 H31.5 L30 39 H18 Z" fill="#8FB9A8" opacity="0.8"/><path d="M19.5 41 H28.5 L27 43 H21 Z" fill="#8FB9A8" opacity="0.6"/></svg></div>`;
if (!html.includes('data-hp-splash')) {
  html = html.replace(/<div id="root">\s*<\/div>/, `<div id="root" data-hp-splash>${splash}</div>`);
  html = html.replace('<body>', '<body style="background:#16342A">');
}
fs.writeFileSync(file, html);
fs.writeFileSync(path.join(distDir, 'manifest.webmanifest'), JSON.stringify({
  name: 'Harbor & Pine', short_name: 'Harbor & Pine', start_url: '/', display: 'standalone',
  background_color: '#F4EFE4', theme_color: '#16342A',
  icons: [{ src: '/favicon.ico', sizes: '48x48' }],
}, null, 2));
console.log('postbuild: index.html patched');
