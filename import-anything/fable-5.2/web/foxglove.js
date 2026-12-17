// The plant, drawn. Bells get smaller towards the tip, as they do.
let uid = 0;
function rng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

function bell(r, hue, id) {
  // hangs from 0,0 downwards, 110 long
  const spots = [];
  for (let i = 0; i < 15; i++) {
    const a = r() * Math.PI * 2, d = 0.25 + r() * 0.68, x = 1 + Math.cos(a) * 33 * d, y = 97 + Math.sin(a) * 8.5 * d + 1, s = 1 + r() * 1.5;
    spots.push(`<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(s * 1.9).toFixed(1)}" ry="${(s * 1.05).toFixed(1)}" fill="#fff" opacity=".85"/><ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="${(s * 1.15).toFixed(1)}" ry="${(s * 0.62).toFixed(1)}" fill="#5b0f45"/>`);
  }
  return `<path d="M-9 1C-20 12-28 38-30 64-31.500 77-38 86-45 92-40 101-31 103-27 107-20 112-8 109 2 113 12 109 22 112 30 106 35 102 43 101 47 91 38 86 33 76 31 63 28 37 20 11 9 1 4-4-4-4-9 1Z" fill="url(#b${hue}${id})"/>
  <path d="M-42 92C-30 83-14 81 1 81S33 83 44 91C36 101 20 104 2 104S-33 101-42 92Z" fill="url(#m${id})"/>
  ${spots.join('')}
  <path d="M-9 14C-17 34-21 54-22 74" stroke="#fff" stroke-opacity=".28" stroke-width="6" fill="none" stroke-linecap="round"/>
  <path d="M12 12C20 34 24 54 26 72" stroke="#5b0f45" stroke-opacity=".13" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M0 10C0 34 1 54 1 76" stroke="#5b0f45" stroke-opacity=".09" stroke-width="2" fill="none"/>
  <path d="M-13 13C-14 3-7-7 0-9 7-7 14 3 13 13 8 9 6 7 4 15 2 9-2 9-4 15-6 8-9 9-13 13Z" fill="url(#g${id})"/>`;
}
function bud(id) { return `<path d="M-7 0C-14 14-13 38-6 50-2 56 4 56 7 50 14 38 13 14 7 0Z" fill="url(#u${id})"/><path d="M-11 12C-12 2-6-7 0-9 6-7 12 2 11 12 7 8 5 7 3 14 1 8-2 8-4 14-6 8-8 8-11 12Z" fill="url(#g${id})"/>`; }

export function foxglove({ seed = 7, bells = 30, height = 1000, lean = 0, size = 1, sway = true } = {}) {
  const r = rng(seed), id = 'f' + ++uid, W = 520, H = height, cx = W / 2;
  const at = t => { const y = H - t * H * 0.97, x = cx + Math.sin(t * 2.2 + lean) * 26 + lean * t * t * 60; return [x, y]; };
  const pts = Array.from({ length: 28 }, (_, i) => [...at(i / 27), 7.5 - (i / 27) * 5.6]);
  const ribbon = (l, rr) => 'M' + [...pts.map(([x, y, w]) => `${(x + l * w).toFixed(1)} ${y.toFixed(1)}`), ...[...pts].reverse().map(([x, y, w]) => `${(x + rr * w).toFixed(1)} ${y.toFixed(1)}`)].join('L') + 'Z';
  const stem = ribbon(-1, 1), shine = ribbon(-0.75, -0.1);
  const parts = [];
  for (let i = 0; i < bells; i++) {
    const k = i / (bells - 1), t = 0.1 + 0.885 * Math.pow(k, 0.82), [x, y] = at(t);
    const side = [-1, 1, -0.28, 0.92, -0.88, 0.2][i % 6], open = k < 0.6, scale = size * (open ? 1.4 - k * 1.15 : 1.02 - (k - 0.6) * 1.55);
    const angle = -side * (open ? 47 - k * 6 : 70 - k * 26) + (r() - 0.5) * 9;
    const dur = (4.5 + r() * 3).toFixed(1), delay = (-r() * 6).toFixed(1);
    parts.push({ k, s: `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle.toFixed(1)}) scale(${scale.toFixed(3)})"><g class="${sway ? 'fx-sway' : ''}" style="animation-duration:${dur}s;animation-delay:${delay}s">${open ? bell(r, i % 3 === 1 ? 'b' : 'a', id) : bud(id)}</g></g>` });
  }
  const leaf = (t, s, flip) => { const [x, y] = at(t); return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${flip ? -s : s} ${s}) rotate(-24)"><path d="M0 0C40-44 128-58 214-22 150 22 60 34 0 0Z" fill="url(#l${id})"/><path d="M6-1C70-18 140-24 204-21" stroke="#dcebd2" stroke-opacity=".5" stroke-width="2.500" fill="none"/></g>`; };
  return `<svg viewBox="0 0 ${W} ${H}" class="fx" aria-hidden="true" preserveAspectRatio="xMidYMax meet"><defs>
  <linearGradient id="ba${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a2a78"/><stop offset=".45" stop-color="#c8479a"/><stop offset="1" stop-color="#ec8ec6"/></linearGradient>
  <linearGradient id="bb${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#86246c"/><stop offset=".5" stop-color="#b63b8d"/><stop offset="1" stop-color="#e27cba"/></linearGradient>
  <radialGradient id="m${id}" cx=".5" cy=".15" r=".9"><stop offset="0" stop-color="#8d2a6e"/><stop offset=".35" stop-color="#e9b4d6"/><stop offset="1" stop-color="#fdeef7"/></radialGradient>
  <linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3d7a45"/><stop offset="1" stop-color="#86b36a"/></linearGradient>
  <linearGradient id="u${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fb56c"/><stop offset=".55" stop-color="#d7a3c0"/><stop offset="1" stop-color="#cf6aa9"/></linearGradient>
  <linearGradient id="l${id}" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2f6a3c"/><stop offset="1" stop-color="#6ea05b"/></linearGradient></defs>
  ${leaf(0.02, 1.05, false)}${leaf(0.05, 0.95, true)}
  <path d="${stem}" fill="#4f8a4c"/><path d="${shine}" fill="#86b36a"/>
  ${parts.map(p => p.s).join('')}</svg>`;
}
