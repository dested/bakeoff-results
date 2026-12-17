#!/usr/bin/env node
// After `expo export`: give index.html a paper-coloured first paint with the mark (no white flash while the app loads).
const fs = require('fs');
const f = process.argv[2] || 'dist/index.html';
let h = fs.readFileSync(f, 'utf8');
if (h.includes('hp-first')) process.exit(0);
const css =
  '<style id="hp-first">html,body{background:#F4EFE6}@media (prefers-color-scheme:dark){html,body{background:#0E1815}.hp-s{color:#D6EEE2}}' +
  '.hp-s{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font:600 30px Georgia,serif;color:#123D30}</style>' +
  '<meta name="theme-color" content="#F4EFE6">';
const mark =
  '<svg width="84" height="84" viewBox="0 0 64 64"><rect x="29.5" y="40" width="5" height="14" fill="#123D30"/>' +
  '<polygon points="32,4 42,22 32,17.5 31.6,17.4 31.6,5.1" fill="#123D30"/><polygon points="32,4 32,17.5 22,22" fill="#1F5A46"/>' +
  '<polygon points="32,13.5 47,35 32,28.5 31.6,28.4 31.6,14.5" fill="#123D30"/><polygon points="32,13.5 32,28.5 17,35" fill="#1F5A46"/>' +
  '<polygon points="32,23.5 52,48 32,40 31.6,39.9 31.6,24.4" fill="#123D30"/><polygon points="32,23.5 32,40 12,48" fill="#1F5A46"/>' +
  '<circle cx="50" cy="12" r="4.5" fill="#F2B134"/>' +
  '<path d="M7 54 Q12 50.4 17 54 Q22 57.6 27 54 Q32 50.4 37 54 Q42 57.6 47 54 Q52 50.4 57 54" fill="none" stroke="#2E6F84" stroke-width="2.8" stroke-linecap="round"/></svg>';
h = h.replace('</head>', css + '</head>');
h = h.replace(/<div id="root"([^>]*)>\s*<\/div>/, '<div id="root"$1><div class="hp-s">' + mark + '<div>Harbor &amp; Pine</div></div></div>');
fs.writeFileSync(f, h);
