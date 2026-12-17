// Draws the Porchlight lamp as SVG markup. Front view: a fanlight of six glass
// panes in a frame on a base with six switches. Pane i belongs to switch i.
const CX = 200, CY = 200, R_GLASS = 144, R_HUB = 42;
const f = n => +n.toFixed(2);
const pt = (r, deg) => [f(CX + r * Math.cos(deg * Math.PI / 180)), f(CY - r * Math.sin(deg * Math.PI / 180))];

function wedge(i) {
  const a0 = 180 - i * 30, a1 = 180 - (i + 1) * 30;
  const [x0, y0] = pt(R_GLASS, a0), [x1, y1] = pt(R_GLASS, a1);
  const [x2, y2] = pt(R_HUB, a1), [x3, y3] = pt(R_HUB, a0);
  return `M${x0} ${y0}A${R_GLASS} ${R_GLASS} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${R_HUB} ${R_HUB} 0 0 0 ${x3} ${y3}Z`;
}
export const BUTTON_X = [0, 1, 2, 3, 4, 5].map(i => 200 + (i - 2.5) * 50);
export const BUTTON_Y = 233;
export const VIEW = { w: 400, h: 290 };

// Shared gradients, emitted once per page.
export function defs() {
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
<linearGradient id="m-face" x1="0" y1="196" x2="0" y2="266" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#f4d58a"/><stop offset=".12" stop-color="#d7ab55"/><stop offset=".55" stop-color="#a77a2c"/><stop offset="1" stop-color="#6b4915"/></linearGradient>
<linearGradient id="m-ring" x1="40" y1="40" x2="360" y2="210" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#8d6420"/><stop offset=".22" stop-color="#f3d690"/><stop offset=".45" stop-color="#b98a35"/><stop offset=".7" stop-color="#e5c06c"/><stop offset="1" stop-color="#7c561a"/></linearGradient>
<radialGradient id="m-btn" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#fff0c2"/><stop offset=".35" stop-color="#d9ad58"/><stop offset="1" stop-color="#6e4b16"/></radialGradient>
<radialGradient id="m-btn-on" cx=".55" cy=".65" r=".8"><stop offset="0" stop-color="#c79843"/><stop offset=".6" stop-color="#94692a"/><stop offset="1" stop-color="#5a3c10"/></radialGradient>
<linearGradient id="k-face" x1="0" y1="196" x2="0" y2="266" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#6a6864"/><stop offset=".12" stop-color="#3a3937"/><stop offset=".6" stop-color="#232221"/><stop offset="1" stop-color="#0e0e0d"/></linearGradient>
<linearGradient id="k-ring" x1="40" y1="40" x2="360" y2="210" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#1a1a19"/><stop offset=".22" stop-color="#6d6b67"/><stop offset=".45" stop-color="#2c2b29"/><stop offset=".7" stop-color="#55534f"/><stop offset="1" stop-color="#151514"/></linearGradient>
<radialGradient id="k-btn" cx=".38" cy=".32" r=".75"><stop offset="0" stop-color="#8d8a85"/><stop offset=".35" stop-color="#3b3a38"/><stop offset="1" stop-color="#0d0d0c"/></radialGradient>
<radialGradient id="k-btn-on" cx=".55" cy=".65" r=".8"><stop offset="0" stop-color="#3a3937"/><stop offset=".6" stop-color="#1f1e1d"/><stop offset="1" stop-color="#090909"/></radialGradient>
<radialGradient id="g-off" cx="200" cy="200" r="150" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#3b3833"/><stop offset=".7" stop-color="#26241f"/><stop offset="1" stop-color="#1a1815"/></radialGradient>
<radialGradient id="g-on" cx="200" cy="200" r="150" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fffdf5"/><stop offset=".35" stop-color="#fff1cc"/><stop offset=".7" stop-color="#ffdb98"/><stop offset="1" stop-color="#f4b860"/></radialGradient>
<linearGradient id="g-sheen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/></linearGradient>
<filter id="glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="11"/></filter>
</defs></svg>`;
}

export function lamp({ label = 'Porchlight lamp', cls = '' } = {}) {
  const wedges = [0, 1, 2, 3, 4, 5];
  const spokes = [150, 120, 90, 60, 30].map(a => {
    const [x0, y0] = pt(R_HUB - 2, a), [x1, y1] = pt(R_GLASS + 2, a);
    return `<line x1="${x0}" y1="${y0}" x2="${x1}" y2="${y1}"/>`;
  }).join('');
  const [sx0, sy0] = pt(R_GLASS - 8, 160), [sx1, sy1] = pt(R_GLASS - 8, 112);
  return `<svg class="lamp ${cls}" viewBox="0 0 ${VIEW.w} ${VIEW.h}" role="img" aria-label="${label}">
<ellipse class="lamp-shadow" cx="200" cy="276" rx="182" ry="9"/>
<g class="halo" filter="url(#glow)">${wedges.map(i => `<path class="pane p${i}" d="${wedge(i)}"/>`).join('')}</g>
<path class="ring" d="M${200 - 160} 200A160 160 0 0 1 ${200 + 160} 200L${200 + R_GLASS} 200A${R_GLASS} ${R_GLASS} 0 0 0 ${200 - R_GLASS} 200Z"/>
<path class="ring-edge" d="M${200 - 160} 200A160 160 0 0 1 ${200 + 160} 200"/>
<g class="glass">${wedges.map(i => `<path class="off" d="${wedge(i)}"/><path class="pane p${i}" d="${wedge(i)}"/>`).join('')}</g>
<path class="sheen" d="M${sx0} ${sy0}A${R_GLASS - 8} ${R_GLASS - 8} 0 0 1 ${sx1} ${sy1}L${f(sx1 + 6)} ${f(sy1 + 22)}A${R_GLASS - 30} ${R_GLASS - 30} 0 0 0 ${f(sx0 + 20)} ${f(sy0 + 4)}Z"/>
<g class="spokes">${spokes}</g>
<path class="hub" d="M${200 - R_HUB - 3} 200A${R_HUB + 3} ${R_HUB + 3} 0 0 1 ${200 + R_HUB + 3} 200Z"/><path class="hub-line" d="M${200 - R_HUB + 10} 200A${R_HUB - 10} ${R_HUB - 10} 0 0 1 ${200 + R_HUB - 10} 200"/>
<rect class="feet" x="58" y="262" width="44" height="10" rx="2"/><rect class="feet" x="298" y="262" width="44" height="10" rx="2"/>
<rect class="face" x="26" y="196" width="348" height="70" rx="9"/>
<rect class="bevel" x="28" y="197.5" width="344" height="3" rx="1.5"/>
<g class="switches">${wedges.map(i => `<circle class="well" cx="${BUTTON_X[i]}" cy="${BUTTON_Y}" r="16"/><circle class="btn b${i}" cx="${BUTTON_X[i]}" cy="${BUTTON_Y}" r="12.5"/>`).join('')}</g>
</svg>`;
}

export function favicon() {
  const ws = [0, 1, 2, 3, 4, 5].map(i => `<path d="${wedge(i)}" fill="${i % 2 ? '#ffd27a' : '#f4a63c'}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="30 30 340 250"><rect x="30" y="30" width="340" height="250" rx="40" fill="#14171f"/>${ws}<rect x="40" y="196" width="320" height="56" rx="8" fill="#c8994a"/></svg>`;
}
