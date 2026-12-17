// The Porchlight lamp, drawn. There are no photographs, so everything the page
// shows of the lamp comes from here: a static SVG body (metal, glass, wells) plus
// an HTML layer on top (halos, lit glass, buttons) so the glow can animate on the GPU.

const VB_W = 640, VB_H = 384;
const COLS = [0, 1, 2, 3, 4, 5];
const cx = (i) => 95 + 90 * i;

const stops = (arr) => arr.map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}"${a != null ? ` stop-opacity="${a}"` : ''}/>`).join('');
const arch = (x, y, w, h) => { const r = w / 2; return `M${x} ${y + h}V${y + r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h}Z`; };

const PAL = {
  brass: {
    body: [[0, '#dcae52'], [.3, '#c99338'], [.7, '#ab762a'], [1, '#7e5319']],
    cap: [[0, '#f2d386'], [.45, '#d6a44e'], [1, '#a2702a']],
    plinth: [[0, '#6d4916'], [1, '#30200a']],
    ring: [[0, '#f5d993'], [.5, '#b98630'], [1, '#ecce80']],
    well: [[0, '#1d1308'], [1, '#6f4c1a']],
    edge: '#f8e0a4', engrave: '#4e3310', brush: .4, sheen: 1, screw: '#e2b862'
  },
  black: {
    body: [[0, '#2e2e32'], [.35, '#222225'], [.75, '#18181a'], [1, '#0e0e0f']],
    cap: [[0, '#3c3c41'], [.5, '#28282c'], [1, '#1a1a1d']],
    plinth: [[0, '#1b1b1d'], [1, '#09090a']],
    ring: [[0, '#5c5c62'], [.5, '#2d2d31'], [1, '#505056']],
    well: [[0, '#070708'], [1, '#2e2e33']],
    edge: '#8a8a92', engrave: '#9a9aa2', brush: .14, sheen: .4, screw: '#6a6a72'
  }
};

function symbol(f) {
  const p = PAL[f];
  let s = `<linearGradient id="${f}-body" x1="0" y1="0" x2="0" y2="1">${stops(p.body)}</linearGradient>`;
  s += `<linearGradient id="${f}-cap" x1="0" y1="0" x2="0" y2="1">${stops(p.cap)}</linearGradient>`;
  s += `<linearGradient id="${f}-plinth" x1="0" y1="0" x2="0" y2="1">${stops(p.plinth)}</linearGradient>`;
  s += `<linearGradient id="${f}-ring" x1="0" y1="0" x2="1" y2="1">${stops(p.ring)}</linearGradient>`;
  s += `<linearGradient id="${f}-well" x1="0" y1="0" x2="0" y2="1">${stops(p.well)}</linearGradient>`;
  s += `<linearGradient id="${f}-edge" x1="0" y1="0" x2="0" y2="1">${stops([[0, p.edge, .8], [.5, p.edge, .12], [1, p.edge, 0]])}</linearGradient>`;
  const k = p.sheen;
  s += `<linearGradient id="${f}-sheen" x1="0" y1="0" x2="1" y2=".3">${stops([[0, '#fff', 0], [.13, '#fff', 0], [.21, '#fff', .3 * k], [.29, '#fff', 0], [.58, '#fff', 0], [.68, '#fff', .15 * k], [.78, '#fff', 0], [1, '#000', .18]])}</linearGradient>`;

  let b = '';
  b += `<ellipse cx="320" cy="367" rx="296" ry="9" fill="#000" opacity=".65" filter="url(#sh)"/>`;
  // ring handle + boss + ridge + cap
  b += `<ellipse cx="320" cy="46" rx="29" ry="25" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="11" filter="url(#sh2)"/>`;
  b += `<ellipse cx="320" cy="46" rx="29" ry="25" fill="none" stroke="url(#${f}-ring)" stroke-width="8"/>`;
  b += `<rect x="298" y="64" width="44" height="24" rx="5" fill="url(#${f}-cap)"/>`;
  b += `<rect x="92" y="80" width="456" height="18" rx="8" fill="url(#${f}-cap)"/>`;
  b += `<path d="M40 136L60 102Q63 96 71 96H569Q577 96 580 102L600 136Z" fill="url(#${f}-cap)"/>`;
  b += `<path d="M62 100.5Q65 97.5 71 97.5H569Q575 97.5 578 100.5" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="1.2"/>`;
  b += `<text x="323" y="121" text-anchor="middle" font-family="Hanken,system-ui,sans-serif" font-size="11" font-weight="650" letter-spacing="7.5" fill="${p.engrave}" opacity=".75">PORCHLIGHT</text>`;
  // plinth
  b += `<rect x="44" y="334" width="552" height="32" rx="7" fill="url(#${f}-plinth)"/>`;
  b += `<rect x="44.5" y="334.5" width="551" height="31" rx="6.5" fill="none" stroke="#fff" stroke-opacity=".09"/>`;
  // body
  b += `<rect x="24" y="128" width="592" height="212" rx="16" fill="url(#${f}-body)"/>`;
  b += `<g clip-path="url(#clip-body)"><rect x="24" y="128" width="592" height="212" filter="url(#brush)" opacity="${p.brush}" style="mix-blend-mode:overlay"/><rect x="24" y="128" width="592" height="212" fill="url(#${f}-sheen)"/></g>`;
  b += `<rect x="24.75" y="128.75" width="590.5" height="210.5" rx="15.5" fill="none" stroke="url(#${f}-edge)" stroke-width="1.5"/>`;
  b += `<path d="M24 138H616" stroke="#000" stroke-opacity=".3" stroke-width="1"/><path d="M24 139H616" stroke="#fff" stroke-opacity=".12"/>`;
  // six windows
  for (const i of COLS) {
    const x0 = 56 + 90 * i, c = cx(i);
    b += `<path d="${arch(x0 - 4, 143, 86, 124)}" fill="url(#${f}-well)"/>`;
    b += `<path d="${arch(x0, 148, 78, 114)}" fill="url(#glass)"/>`;
    b += `<rect x="${c - 8}" y="196" width="16" height="56" rx="8" fill="url(#capsule)"/>`;
    b += `<rect x="${c - 5}" y="200" width="3" height="40" rx="1.5" fill="#fff" opacity=".12"/>`;
    b += `<rect x="${x0 + 7}" y="176" width="6" height="74" rx="3" fill="#fff" opacity=".07"/>`;
    b += `<path d="${arch(x0, 148, 78, 114)}" fill="none" stroke="#000" stroke-opacity=".55" stroke-width="2.5"/>`;
    b += `<path d="M${x0 - 3} 268.5H${x0 + 81}" stroke="${p.edge}" stroke-opacity=".5"/>`;
    // knob well
    b += `<circle cx="${c}" cy="302" r="31" fill="url(#${f}-well)"/>`;
    b += `<circle cx="${c}" cy="302" r="31" fill="none" stroke="${p.edge}" stroke-opacity=".4" stroke-width="1"/>`;
    b += `<circle cx="${c}" cy="302" r="27" fill="#000" opacity=".5"/>`;
  }
  // screws
  [[41, 154, 25], [599, 154, 110], [41, 322, 80], [599, 322, 150]].forEach(([x, y, a]) => {
    b += `<g transform="translate(${x} ${y}) rotate(${a})"><circle r="5" fill="#000" opacity=".4" cx="0" cy="1"/><circle r="4.2" fill="${p.screw}" opacity=".85"/><path d="M-3.3 0H3.3" stroke="#000" stroke-opacity=".6" stroke-width="1.4"/></g>`;
  });
  return `<defs>${s}</defs><symbol id="lamp-${f}" viewBox="0 0 ${VB_W} ${VB_H}">${b}</symbol>`;
}

export function defs() {
  const shared = `
<filter id="sh" x="-10%" y="-200%" width="120%" height="500%"><feGaussianBlur stdDeviation="7"/></filter>
<filter id="sh2" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur stdDeviation="3"/></filter>
<filter id="brush" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.004 0.5" numOctaves="2" seed="7"/><feColorMatrix type="saturate" values="0"/></filter>
<clipPath id="clip-body"><rect x="24" y="128" width="592" height="212" rx="16"/></clipPath>
<linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2b1c"/><stop offset=".55" stop-color="#271b10"/><stop offset="1" stop-color="#1a1008"/></linearGradient>
<linearGradient id="capsule" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d4528"/><stop offset="1" stop-color="#2f200e"/></linearGradient>`;
  return `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>${shared}</defs>${symbol('brass')}${symbol('black')}</svg>`;
}

const pct = (n, d) => (Math.round((n / d) * 100000) / 1000) + '%';

/** Markup for one lamp. lit: array of indexes that glow. */
export function lamp({ id, lit = [], finish = 'brass', label = 'Porchlight', wall = true, shelf = true, extra = '' }) {
  let halos = '', cols = '';
  for (const i of COLS) {
    const on = lit.includes(i);
    halos += `<i class="halo${on ? ' on' : ''}" data-i="${i}" style="left:${pct(cx(i), VB_W)}"></i>`;
    cols += `<button type="button" class="sw" data-i="${i}" aria-pressed="${on}" aria-label="${label}, switch ${i + 1} of 6" style="left:${pct(cx(i) - 45, VB_W)}"><i class="pane"></i><i class="knob"></i></button>`;
  }
  return `<div class="lamp${finish === 'black' ? ' black' : ''}" data-lamp="${id}" data-n="${lit.length}" style="--n:${lit.length}">`
    + (wall ? `<i class="wall"></i>` : '')
    + (shelf ? `<i class="shelf"></i>` : '')
    + `<svg class="body" viewBox="0 0 ${VB_W} ${VB_H}" aria-hidden="true" focusable="false"><use href="#lamp-${finish}"/></svg>`
    + `<i class="spill"></i>`
    + halos
    + `<div class="row" role="group" aria-label="${label}: six switches">${cols}</div>`
    + extra
    + `</div>`;
}

/** The view from the top of the stairs: a drawn hallway, a banister in the foreground, a Porchlight by the door. */
export function hall() {
  const lit = [0, 2, 3];
  let panes = '', halos = '';
  for (const i of lit) {
    panes += `<path d="${arch(56 + 90 * i, 148, 78, 114)}" fill="url(#h-lit)"/>`;
    halos += `<circle cx="${cx(i)}" cy="205" r="200" fill="url(#h-halo)"/>`;
  }
  let knobs = '';
  for (const i of COLS) knobs += `<circle cx="${cx(i)}" cy="302" r="23" fill="url(#h-knob)"/>${lit.includes(i) ? `<circle cx="${cx(i)}" cy="302" r="26" fill="none" stroke="#ffbe5a" stroke-width="3" opacity=".9"/>` : ''}`;
  let bal = '';
  for (let k = 0; k < 6; k++) { const x = 24 + 62 * k; bal += `<rect x="${x}" y="408" width="16" height="300" rx="3"/><rect x="${x + 14}" y="408" width="2.5" height="300" fill="#ffc872" opacity=".22"/>`; }
  return `<svg class="hall-svg" viewBox="0 0 1800 700" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
<defs>
<linearGradient id="h-wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#120d08"/><stop offset="1" stop-color="#1d140c"/></linearGradient>
<linearGradient id="h-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#22170d"/><stop offset="1" stop-color="#0a0705"/></linearGradient>
<linearGradient id="h-door" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0f0a06"/><stop offset=".6" stop-color="#241810"/><stop offset="1" stop-color="#3b2815"/></linearGradient>
<linearGradient id="h-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3219"/><stop offset="1" stop-color="#1c120a"/></linearGradient>
<radialGradient id="h-lit" cx=".5" cy=".6" r=".62"><stop offset="0" stop-color="#fffef4"/><stop offset=".3" stop-color="#ffe8a8"/><stop offset=".62" stop-color="#ffb64c"/><stop offset="1" stop-color="#e57f1b"/></radialGradient>
<radialGradient id="h-halo"><stop offset="0" stop-color="#ffc870" stop-opacity=".75"/><stop offset=".35" stop-color="#ffa040" stop-opacity=".28"/><stop offset="1" stop-color="#ff8a20" stop-opacity="0"/></radialGradient>
<radialGradient id="h-glow"><stop offset="0" stop-color="#ffb457" stop-opacity=".5"/><stop offset=".4" stop-color="#ff9a3a" stop-opacity=".18"/><stop offset="1" stop-color="#ff8a20" stop-opacity="0"/></radialGradient>
<radialGradient id="h-pool"><stop offset="0" stop-color="#ffb457" stop-opacity=".55"/><stop offset="1" stop-color="#ff9a3a" stop-opacity="0"/></radialGradient>
<radialGradient id="h-knob" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fbe6ad"/><stop offset=".5" stop-color="#d29a40"/><stop offset="1" stop-color="#7c501a"/></radialGradient>
<filter id="h-blur"><feGaussianBlur stdDeviation="14"/></filter>
<clipPath id="h-doorclip"><rect x="560" y="120" width="320" height="440"/></clipPath>
</defs>
<rect width="1800" height="700" fill="url(#h-wall)"/>
<circle cx="1160" cy="330" r="640" fill="url(#h-glow)" style="mix-blend-mode:screen"/>
<rect y="560" width="1800" height="140" fill="url(#h-floor)"/>
<path d="M0 596H1800M0 640H1800M0 690H1800" stroke="#000" stroke-opacity=".35"/>
<rect y="548" width="1800" height="14" fill="#2a1c10"/><rect y="548" width="1800" height="2" fill="#ffc872" opacity=".14"/>
<ellipse cx="1160" cy="610" rx="560" ry="70" fill="url(#h-pool)"/>
<!-- door -->
<rect x="540" y="100" width="360" height="460" fill="#1c130b"/>
<rect x="560" y="120" width="320" height="440" fill="url(#h-door)"/>
<g clip-path="url(#h-doorclip)"><circle cx="1160" cy="330" r="520" fill="url(#h-glow)" style="mix-blend-mode:screen"/></g>
<g fill="#000" fill-opacity=".22" stroke="#000" stroke-opacity=".6" stroke-width="2">
<rect x="590" y="150" width="120" height="180"/><rect x="730" y="150" width="120" height="180"/><rect x="590" y="350" width="120" height="170"/><rect x="730" y="350" width="120" height="170"/></g>
<g stroke="#ffc872" stroke-opacity=".16" stroke-width="2"><path d="M712 152V332M852 152V332M712 352V522M852 352V522"/></g>
<rect x="848" y="318" width="14" height="52" rx="7" fill="#3a2a15"/><circle cx="855" cy="345" r="8" fill="#e6bd6a"/><circle cx="852" cy="342" r="3" fill="#fff3c9" opacity=".8"/>
<!-- console -->
<ellipse cx="1160" cy="566" rx="250" ry="12" fill="#000" opacity=".5" filter="url(#h-blur)"/>
<rect x="960" y="462" width="18" height="98" fill="#1b110a"/><rect x="1342" y="462" width="18" height="98" fill="#241811"/>
<rect x="952" y="436" width="416" height="26" fill="#150d07"/>
<rect x="940" y="420" width="440" height="18" rx="2" fill="url(#h-wood)"/><rect x="940" y="420" width="440" height="2" fill="#ffd79a" opacity=".5"/>
<!-- the lamp -->
<use href="#lamp-brass" x="1010" y="248" width="300" height="180"/>
<g transform="translate(1010 248) scale(.46875)">${panes}${knobs}</g>
<g transform="translate(1010 248) scale(.46875)" style="mix-blend-mode:screen">${halos}</g>
<ellipse cx="1160" cy="428" rx="170" ry="7" fill="#ffc872" opacity=".4" filter="url(#h-blur)"/>
<!-- banister, nearest the viewer -->
<g fill="#050302">
<rect x="-40" y="372" width="480" height="38" rx="19"/>${bal}
<rect x="392" y="50" width="64" height="660" rx="5"/><rect x="382" y="40" width="84" height="26" rx="9"/><circle cx="424" cy="26" r="26"/></g>
<g fill="#ffc872"><rect x="452" y="70" width="3" height="640" opacity=".3"/><rect x="-40" y="373" width="480" height="2.5" opacity=".24"/><rect x="396" y="22" width="3" height="40" opacity=".3"/></g>
</svg>`;
}
