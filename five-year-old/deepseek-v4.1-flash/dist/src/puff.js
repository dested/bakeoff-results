// Puff the unicorn, drawn in code as an inline SVG with swappable expressions and accessories.

export const PUFF_PALETTES = {
  main: {
    body1: '#ffffff', body2: '#efe4ff', body3: '#dcc9ff', line: '#6b4bc2',
    ear: '#ffb8dd', cheek: '#ff9cc6',
    mane: ['#ff7fc9', '#ffa25e', '#ffe066', '#8ee6a8', '#78d8ff', '#b399ff'],
    tailA: '#b399ff', tailB: '#78d8ff', tailC: '#8ee6a8', tailD: '#ffe066', tailE: '#ffa25e', tailF: '#ff7fc9',
    horn1: '#fff7bf', horn2: '#ffc23d', hornLine: '#9b641d',
    hoof1: '#ffc4ea', hoof2: '#b48cff',
  },
  peach: {
    body1: '#fffaf3', body2: '#ffe8d6', body3: '#ffd4b8', line: '#9a5238',
    ear: '#ffb4b4', cheek: '#ff9888',
    mane: ['#ff8f6b', '#ffb85c', '#ffe07a', '#ff9ec4', '#ffc49a', '#ff7b7b'],
    tailA: '#ff7b7b', tailB: '#ffb85c', tailC: '#ffe07a', tailD: '#ff9ec4', tailE: '#ff8f6b', tailF: '#ffc49a',
    horn1: '#fff4c4', horn2: '#ffb347', hornLine: '#9b641d',
    hoof1: '#ffd0c2', hoof2: '#e58b6b',
  },
  mint: {
    body1: '#f7fffd', body2: '#dff8f0', body3: '#c1eedf', line: '#2f837c',
    ear: '#a8e8d8', cheek: '#7fd8cf',
    mane: ['#5fe0c0', '#68d8ff', '#a5f0a0', '#c1b5ff', '#7fe6e6', '#4fc8b0'],
    tailA: '#4fc8b0', tailB: '#68d8ff', tailC: '#a5f0a0', tailD: '#c1b5ff', tailE: '#5fe0c0', tailF: '#7fe6e6',
    horn1: '#f6ffd9', horn2: '#ffd06b', hornLine: '#8a6b2c',
    hoof1: '#bff3ea', hoof2: '#62c9c0',
  },
};

export function starPath(cx, cy, R, r, n = 5, rot = -Math.PI / 2) {
  let d = '';
  for (let i = 0; i < n * 2; i++) {
    const a = rot + (i * Math.PI) / n;
    const rr = i % 2 === 0 ? R : r;
    const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
    d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ',' + y.toFixed(1);
  }
  return d + 'Z';
}

export function heartPath(cx, cy, s) {
  return `M${cx},${cy + s * 0.85} C${cx - s * 1.25},${cy + s * 0.1} ${cx - s * 0.9},${cy - s * 0.95} ${cx},${cy - s * 0.28} C${cx + s * 0.9},${cy - s * 0.95} ${cx + s * 1.25},${cy + s * 0.1} ${cx},${cy + s * 0.85} Z`;
}

function daisy(cx, cy, r, petals, petalFill, centerFill, line) {
  let s = `<g transform="translate(${cx} ${cy})">`;
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2;
    s += `<ellipse cx="${(Math.cos(a) * r * 0.66).toFixed(1)}" cy="${(Math.sin(a) * r * 0.66).toFixed(1)}" rx="${(r * 0.46).toFixed(1)}" ry="${(r * 0.32).toFixed(1)}" transform="rotate(${((a * 180) / Math.PI).toFixed(0)} ${(Math.cos(a) * r * 0.66).toFixed(1)} ${(Math.sin(a) * r * 0.66).toFixed(1)})" fill="${petalFill}" stroke="${line}" stroke-width="3"/>`;
  }
  s += `<circle cx="0" cy="0" r="${(r * 0.34).toFixed(1)}" fill="${centerFill}" stroke="${line}" stroke-width="3"/></g>`;
  return s;
}

export function puffSVG(uid, palName = 'main') {
  const p = PUFF_PALETTES[palName] || PUFF_PALETTES.main;
  const m = p.mane;
  const tailSil = 'M138,228 C112,254 64,258 34,236 C16,222 8,198 20,180 C32,162 54,164 64,174 C52,150 62,122 86,114 C106,108 122,122 124,140 C126,122 138,104 156,104 C160,124 156,146 148,160 C162,180 162,208 150,224 Z';

  const glassStar1 = starPath(223, 134, 35, 17, 5, -Math.PI / 2);
  const glassStar2 = starPath(286, 130, 29, 14, 5, -Math.PI / 2);

  return `
<svg class="puff-svg" viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <defs>
    <linearGradient id="${uid}-body" x1="0.15" y1="0" x2="0.55" y2="1">
      <stop offset="0" stop-color="${p.body1}"/><stop offset="0.55" stop-color="${p.body2}"/><stop offset="1" stop-color="${p.body3}"/>
    </linearGradient>
    <linearGradient id="${uid}-horn" x1="0.2" y1="1" x2="0.8" y2="0">
      <stop offset="0" stop-color="${p.horn2}"/><stop offset="0.55" stop-color="${p.horn1}"/><stop offset="1" stop-color="#fffbe0"/>
    </linearGradient>
    <linearGradient id="${uid}-hoof" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${p.hoof1}"/><stop offset="1" stop-color="${p.hoof2}"/>
    </linearGradient>
    <linearGradient id="${uid}-glass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2a1258"/><stop offset="0.55" stop-color="#5a22a0"/><stop offset="1" stop-color="#c43cae"/>
    </linearGradient>
    <linearGradient id="${uid}-ring" x1="0" y1="0" x2="1" y2="0.4">
      <stop offset="0" stop-color="#ff8fc8"/><stop offset="0.5" stop-color="#fff4fb"/><stop offset="1" stop-color="#8fc9ff"/>
    </linearGradient>
    <linearGradient id="${uid}-cap" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#7f8cff"/><stop offset="0.6" stop-color="#a678ff"/><stop offset="1" stop-color="#e18bff"/>
    </linearGradient>
    <radialGradient id="${uid}-eye" cx="0.38" cy="0.32" r="0.8">
      <stop offset="0" stop-color="#8a5bd6"/><stop offset="0.5" stop-color="#4a2a8f"/><stop offset="1" stop-color="#2a145e"/>
    </radialGradient>
    <clipPath id="${uid}-tailclip"><path d="${tailSil}"/></clipPath>
    <clipPath id="${uid}-ringclip"><ellipse cx="209" cy="290" rx="134" ry="41"/></clipPath>
  </defs>

  <ellipse cx="216" cy="374" rx="116" ry="15" fill="#4b2b8f" opacity="0.16"/>

  <!-- TAIL -->
  <g class="puff-tail">
    <g clip-path="url(#${uid}-tailclip)">
      <rect x="0" y="90" width="180" height="180" fill="${p.tailA}"/>
      <path d="M160,110 C118,110 96,138 96,170 C96,198 78,220 40,236" fill="none" stroke="${p.tailB}" stroke-width="36" stroke-linecap="round"/>
      <path d="M170,150 C132,150 112,174 112,198 C112,220 88,240 52,246" fill="none" stroke="${p.tailC}" stroke-width="30" stroke-linecap="round"/>
      <path d="M172,192 C140,192 124,208 118,224 C112,240 86,252 58,254" fill="none" stroke="${p.tailD}" stroke-width="26" stroke-linecap="round"/>
      <path d="M162,118 C130,122 108,140 102,160" fill="none" stroke="#ffffff" stroke-width="10" stroke-linecap="round" opacity="0.35"/>
    </g>
    <path d="${tailSil}" fill="none" stroke="${p.line}" stroke-width="7.5" stroke-linejoin="round" stroke-linecap="round"/>
  </g>

  <!-- FAR LEGS -->
  <g class="puff-legs-far">
    <path d="M126,296 C120,318 120,342 126,354 C134,372 168,374 180,358 C186,346 186,318 182,296 Z" fill="${p.body3}" stroke="${p.line}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M122,344 C140,352 168,352 186,342 C186,362 172,374 152,374 C134,374 122,362 122,344 Z" fill="url(#${uid}-hoof)" stroke="${p.line}" stroke-width="6.5" stroke-linejoin="round"/>
    <path d="M246,294 C240,316 240,340 246,352 C254,370 288,372 300,356 C306,344 304,316 298,294 Z" fill="${p.body3}" stroke="${p.line}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M242,342 C260,350 288,350 304,340 C306,360 290,372 272,372 C254,372 242,360 242,342 Z" fill="url(#${uid}-hoof)" stroke="${p.line}" stroke-width="6.5" stroke-linejoin="round"/>
  </g>

  <!-- BODY -->
  <path class="puff-body" d="M96,268 C90,212 132,166 204,164 C278,162 316,210 314,264 C312,320 268,344 204,344 C140,344 100,320 96,268 Z" fill="url(#${uid}-body)" stroke="${p.line}" stroke-width="8" stroke-linejoin="round"/>
  <ellipse cx="156" cy="232" rx="46" ry="34" fill="#ffffff" opacity="0.45"/>
  <path d="M118,302 C140,322 178,330 212,330" fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" opacity="0.35"/>
  <!-- little star mark -->
  <path d="M262,242 l5.2,11.4 12.4,1.4 -9.2,8.4 2.6,12.2 -11,-6.2 -11,6.2 2.6,-12.2 -9.2,-8.4 12.4,-1.4 Z" fill="#ffd95e" stroke="#e0a52e" stroke-width="2.6" stroke-linejoin="round"/>

  <!-- NEAR LEGS -->
  <g class="puff-legs-near">
    <path d="M156,304 C148,328 148,354 156,366 C166,384 202,386 214,368 C222,354 218,324 210,302 Z" fill="url(#${uid}-body)" stroke="${p.line}" stroke-width="7.5" stroke-linejoin="round"/>
    <path d="M151,350 C170,360 200,360 218,347 C218,368 202,384 182,384 C164,384 151,370 151,350 Z" fill="url(#${uid}-hoof)" stroke="${p.line}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M252,300 C244,324 244,350 252,362 C262,380 296,382 310,364 C318,352 314,322 304,300 Z" fill="url(#${uid}-body)" stroke="${p.line}" stroke-width="7.5" stroke-linejoin="round"/>
    <path d="M247,346 C266,356 298,356 315,343 C316,364 300,380 280,380 C262,380 247,366 247,346 Z" fill="url(#${uid}-hoof)" stroke="${p.line}" stroke-width="7" stroke-linejoin="round"/>
  </g>

  <!-- EARS -->
  <g class="puff-ears">
    <path d="M196,88 C176,66 162,40 164,16 C190,22 210,46 212,84 Z" fill="url(#${uid}-body)" stroke="${p.line}" stroke-width="7.5" stroke-linejoin="round"/>
    <path d="M194,76 C182,58 174,42 174,30 C188,38 198,54 200,74 Z" fill="${p.ear}"/>
    <path d="M274,74 C280,46 296,24 312,14 C320,36 314,64 300,88 Z" fill="url(#${uid}-body)" stroke="${p.line}" stroke-width="7.5" stroke-linejoin="round"/>
    <path d="M284,72 C288,54 298,38 308,30 C310,46 304,62 296,76 Z" fill="${p.ear}"/>
  </g>

  <!-- HEAD -->
  <path class="puff-head" d="M150,144 C148,92 184,52 238,52 C296,50 330,94 326,150 C322,200 286,232 234,232 C182,232 152,198 150,144 Z" fill="url(#${uid}-body)" stroke="${p.line}" stroke-width="8.5" stroke-linejoin="round"/>
  <!-- muzzle -->
  <path d="M262,166 C284,148 338,152 352,186 C362,214 334,234 298,234 C262,234 244,200 262,166 Z" fill="#fffafd" stroke="${p.line}" stroke-width="8" stroke-linejoin="round"/>
  <ellipse cx="336" cy="184" rx="6.5" ry="4.4" fill="#c68bc9" transform="rotate(18 336 184)"/>
  <!-- cheeks -->
  <ellipse cx="236" cy="172" rx="22" ry="12" fill="${p.cheek}" opacity="0.55"/>
  <ellipse cx="316" cy="182" rx="12" ry="8" fill="${p.cheek}" opacity="0.5"/>

  <!-- EYES -->
  <g class="face face-idle">
    <g class="eyes-open">
      <ellipse cx="221" cy="136" rx="15.5" ry="20.5" fill="url(#${uid}-eye)"/>
      <circle cx="216" cy="128" r="5.4" fill="#ffffff"/><circle cx="227" cy="144" r="2.6" fill="#ffffff" opacity="0.85"/>
      <path d="M208,118 Q212,113 218,112" fill="none" stroke="${p.line}" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="286" cy="132" rx="12" ry="16.5" fill="url(#${uid}-eye)"/>
      <circle cx="282" cy="125" r="4.2" fill="#ffffff"/><circle cx="290" cy="139" r="2.1" fill="#ffffff" opacity="0.85"/>
    </g>
    <g class="eyes-happy">
      <path d="M206,137 Q220,122 236,137" fill="none" stroke="${p.line}" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M273,133 Q285,121 297,133" fill="none" stroke="${p.line}" stroke-width="6" stroke-linecap="round"/>
    </g>
    <g class="eyes-wink">
      <path d="M206,137 Q220,122 236,137" fill="none" stroke="${p.line}" stroke-width="6.5" stroke-linecap="round"/>
      <ellipse cx="286" cy="132" rx="12" ry="16.5" fill="url(#${uid}-eye)"/>
      <circle cx="282" cy="125" r="4.2" fill="#ffffff"/><circle cx="290" cy="139" r="2.1" fill="#ffffff" opacity="0.85"/>
    </g>
    <g class="eyes-sleepy">
      <path d="M206,136 Q220,146 236,136" fill="none" stroke="${p.line}" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M273,132 Q285,141 297,132" fill="none" stroke="${p.line}" stroke-width="6" stroke-linecap="round"/>
    </g>
    <g class="eyes-sleep">
      <path d="M206,134 Q220,145 236,134" fill="none" stroke="${p.line}" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M273,130 Q285,139 297,130" fill="none" stroke="${p.line}" stroke-width="6" stroke-linecap="round"/>
      <path d="M210,143 l-4,4 M228,144 l3,5" stroke="${p.line}" stroke-width="3.5" stroke-linecap="round"/>
    </g>
    <g class="eyes-toot">
      <path d="M208,127 L225,135 L208,143" fill="none" stroke="${p.line}" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M299,123 L282,131 L299,139" fill="none" stroke="${p.line}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
    <g class="mouth-smile">
      <path d="M286,194 Q303,208 322,194" fill="none" stroke="${p.line}" stroke-width="5.5" stroke-linecap="round"/>
    </g>
    <g class="mouth-open">
      <path d="M282,190 Q302,180 322,190 Q318,218 300,219 Q286,216 282,190 Z" fill="#7e2f68" stroke="${p.line}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M291,208 Q301,200 312,208 Q306,218 299,217 Q293,215 291,208 Z" fill="#ff8fbe"/>
    </g>
    <g class="mouth-o">
      <ellipse cx="305" cy="203" rx="9" ry="12" fill="#7e2f68" stroke="${p.line}" stroke-width="5"/>
      <ellipse cx="305" cy="209" rx="5" ry="4.5" fill="#ff8fbe"/>
    </g>
    <g class="mouth-toot">
      <ellipse cx="322" cy="200" rx="8" ry="10" fill="#7e2f68" stroke="${p.line}" stroke-width="5"/>
      <path d="M336,198 l8,-5 M337,206 l9,2" stroke="${p.line}" stroke-width="3.6" stroke-linecap="round"/>
      <circle cx="252" cy="182" r="13" fill="${p.cheek}" opacity="0.55"/>
    </g>
    <g class="mouth-yawn">
      <ellipse cx="304" cy="205" rx="12" ry="16" fill="#7e2f68" stroke="${p.line}" stroke-width="5"/>
      <ellipse cx="304" cy="213" rx="7" ry="6" fill="#ff8fbe"/>
    </g>
    <g class="mouth-sleep">
      <path d="M291,196 Q304,204 319,195" fill="none" stroke="${p.line}" stroke-width="5.2" stroke-linecap="round"/>
    </g>
  </g>

  <!-- HORN -->
  <g class="puff-horn-glow"><ellipse cx="290" cy="44" rx="44" ry="42" fill="#ffe98a" opacity="0.55"/></g>
  <g class="puff-horn">
    <path d="M254,80 C260,54 284,26 322,4 C324,36 312,68 290,94 C276,94 264,88 254,80 Z" fill="url(#${uid}-horn)" stroke="${p.hornLine}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M266,76 C278,62 290,52 304,44" fill="none" stroke="${p.hornLine}" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M274,62 C286,48 300,36 314,28" fill="none" stroke="${p.hornLine}" stroke-width="4.2" stroke-linecap="round"/>
    <path d="M284,46 C293,36 302,28 311,21" fill="none" stroke="${p.hornLine}" stroke-width="4" stroke-linecap="round"/>
    <path d="M270,76 C274,62 286,44 300,30" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.5"/>
  </g>
  <path d="M318,0 l3.4,8 8.6,0.8 -6.4,6 2,8.4 -7.6,-4.4 -7.6,4.4 2,-8.4 -6.4,-6 8.6,-0.8 Z" fill="#fff3a0" stroke="${p.hornLine}" stroke-width="2.2" stroke-linejoin="round"/>

  <!-- MANE (rainbow locks framing the face) -->
  <g class="puff-mane" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path d="M206,64 C178,52 150,64 144,92" stroke="${p.line}" stroke-width="34"/>
    <path d="M206,64 C178,52 150,64 144,92" stroke="${m[0]}" stroke-width="21"/>
    <path d="M190,88 C160,88 136,110 140,138 C143,158 162,168 180,162" stroke="${p.line}" stroke-width="33"/>
    <path d="M190,88 C160,88 136,110 140,138 C143,158 162,168 180,162" stroke="${m[1]}" stroke-width="20"/>
    <path d="M164,126 C134,140 122,166 130,192 C136,210 122,224 104,228" stroke="${p.line}" stroke-width="33"/>
    <path d="M164,126 C134,140 122,166 130,192 C136,210 122,224 104,228" stroke="${m[2]}" stroke-width="20"/>
    <path d="M156,162 C150,184 156,206 144,226" stroke="${p.line}" stroke-width="31"/>
    <path d="M156,162 C150,184 156,206 144,226" stroke="${m[4]}" stroke-width="18"/>
    <path d="M214,62 C204,72 194,78 186,78" stroke="${p.line}" stroke-width="25"/>
    <path d="M214,62 C204,72 194,78 186,78" stroke="${m[5]}" stroke-width="14"/>
    <path d="M170,96 C156,104 148,116 146,128" stroke="#ffffff" stroke-width="5" opacity="0.35"/>
  </g>

  <!-- ACCESSORY: meadow flower crown -->
  <g class="acc acc-meadow">
    ${daisy(172, 74, 20, 7, '#fffdf6', '#ffd94f', p.line)}
    ${daisy(142, 106, 14, 6, '#ffe3f3', '#ffd94f', p.line)}
    <path d="M152,88 C140,84 132,88 126,96 C136,100 146,98 154,94 Z" fill="#8ee6a8" stroke="${p.line}" stroke-width="3.4" stroke-linejoin="round"/>
  </g>

  <!-- ACCESSORY: sky goggles pushed up -->
  <g class="acc acc-sky">
    <path d="M158,102 C196,84 300,72 328,92" fill="none" stroke="#8a5a3b" stroke-width="10" stroke-linecap="round"/>
    <path d="M158,102 C196,84 300,72 328,92" fill="none" stroke="#c98b5e" stroke-width="4" stroke-linecap="round" opacity="0.6"/>
    <circle cx="222" cy="86" r="21" fill="#c6f2ff" stroke="#ffd36b" stroke-width="7"/>
    <circle cx="222" cy="86" r="21" fill="none" stroke="#9b641d" stroke-width="2.5"/>
    <path d="M209,82 Q214,72 226,72" fill="none" stroke="#ffffff" stroke-width="4.5" stroke-linecap="round" opacity="0.8"/>
    <circle cx="278" cy="82" r="18.5" fill="#c6f2ff" stroke="#ffd36b" stroke-width="7"/>
    <circle cx="278" cy="82" r="18.5" fill="none" stroke="#9b641d" stroke-width="2.5"/>
    <path d="M267,79 Q271,70 281,70" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.8"/>
    <path d="M241,88 Q245,83 252,86" fill="none" stroke="#ffd36b" stroke-width="6" stroke-linecap="round"/>
  </g>

  <!-- ACCESSORY: lagoon snorkel mask + float ring -->
  <g class="acc acc-lagoon">
    <path d="M344,164 C360,134 358,84 346,50 C340,34 354,24 366,40" fill="none" stroke="${p.line}" stroke-width="17" stroke-linecap="round"/>
    <path d="M344,164 C360,134 358,84 346,50 C340,34 354,24 366,40" fill="none" stroke="#7fe6ff" stroke-width="10" stroke-linecap="round"/>
    <path d="M344,164 C360,134 358,84 346,50" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity="0.55"/>
    <rect x="190" y="70" width="112" height="40" rx="20" fill="#9af2ff" stroke="#3f9dc4" stroke-width="7" opacity="0.92"/>
    <rect x="198" y="77" width="44" height="24" rx="11" fill="#ffffff" opacity="0.4"/>
    <path d="M162,92 C176,86 186,86 194,88" fill="none" stroke="#3f9dc4" stroke-width="8" stroke-linecap="round"/>
    <path d="M300,86 C310,86 318,84 324,80" fill="none" stroke="#3f9dc4" stroke-width="8" stroke-linecap="round"/>
  </g>
  <g class="acc acc-lagoon">
    <g clip-path="url(#${uid}-ringclip)">
      <ellipse cx="209" cy="290" rx="134" ry="41" fill="url(#${uid}-ring)"/>
      <path d="M90,270 C110,244 150,244 166,262 M252,262 C272,244 312,246 332,272 M200,250 C230,238 270,246 292,264" fill="none" stroke="#ffffff" stroke-width="13" stroke-linecap="round" opacity="0.8"/>
      <ellipse cx="209" cy="296" rx="84" ry="20" fill="${p.body2}" stroke="${p.line}" stroke-width="6"/>
    </g>
    <ellipse cx="209" cy="290" rx="134" ry="41" fill="none" stroke="${p.line}" stroke-width="7.5"/>
    <path d="M118,270 C138,254 164,252 184,258" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity="0.65"/>
  </g>

  <!-- ACCESSORY: disco star glasses -->
  <g class="acc acc-disco">
    <path d="M166,104 L192,120 M300,108 L322,98" stroke="#ffd1f5" stroke-width="7" stroke-linecap="round"/>
    <path d="${glassStar1}" fill="url(#${uid}-glass)" stroke="#ff8fe0" stroke-width="7" stroke-linejoin="round"/>
    <path d="${glassStar2}" fill="url(#${uid}-glass)" stroke="#8ff0ff" stroke-width="6.5" stroke-linejoin="round"/>
    <path d="M250,129 Q258,122 266,128" fill="none" stroke="#ffd1f5" stroke-width="6" stroke-linecap="round"/>
    <path d="${starPath(217, 130, 11, 5, 5)}" fill="#ffe36b" opacity="0.9"/>
    <path d="${starPath(281, 127, 9, 4, 5)}" fill="#8ff0ff" opacity="0.9"/>
    <path d="M209,116 l7,0 M273,113 l5,0" stroke="#ffffff" stroke-width="4" stroke-linecap="round" opacity="0.85"/>
  </g>

  <!-- ACCESSORY: castle nightcap -->
  <g class="acc acc-castle">
    <path d="M190,78 C192,58 174,30 140,8 C166,16 200,22 230,38 C260,46 282,62 290,82 C254,66 220,68 190,78 Z" fill="url(#${uid}-cap)" stroke="${p.line}" stroke-width="7.5" stroke-linejoin="round"/>
    <path d="M214,56 C204,46 192,36 178,26" fill="none" stroke="#ffe36b" stroke-width="8" stroke-linecap="round" opacity="0.85"/>
    <path d="M246,62 C232,50 216,40 200,32" fill="none" stroke="#8ff0ff" stroke-width="8" stroke-linecap="round" opacity="0.75"/>
    <path d="M186,78 C220,64 254,66 292,84" fill="none" stroke="#fff7ff" stroke-width="15" stroke-linecap="round"/>
    <path d="M186,78 C220,64 254,66 292,84" fill="none" stroke="${p.line}" stroke-width="3.4" stroke-linecap="round" opacity="0.25"/>
    <path d="${starPath(136, 12, 20, 9, 5)}" fill="#ffe36b" stroke="${p.line}" stroke-width="4.5" stroke-linejoin="round"/>
  </g>
</svg>`;
}

export const LAND_ICON_FILES = {};
