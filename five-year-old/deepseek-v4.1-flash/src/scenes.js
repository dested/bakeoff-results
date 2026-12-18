// Background worlds, all drawn procedurally as inline SVG.
import { starPath, heartPath } from './puff.js';

function cloud(x, y, s, fill = '#ffffff', opacity = 1, cls = '') {
  return `<g class="sc-cloud ${cls}" transform="translate(${x} ${y}) scale(${s})" fill="${fill}" opacity="${opacity}">
    <ellipse cx="0" cy="0" rx="110" ry="42"/>
    <ellipse cx="-74" cy="10" rx="66" ry="34"/>
    <ellipse cx="72" cy="12" rx="76" ry="36"/>
    <ellipse cx="-26" cy="-34" rx="56" ry="42"/>
    <ellipse cx="38" cy="-26" rx="48" ry="36"/>
    <ellipse cx="0" cy="18" rx="120" ry="30"/>
  </g>`;
}

function star4(x, y, r, fill = '#fff7c8', opacity = 0.9, cls = '') {
  return `<path class="${cls}" d="M${x},${y - r} Q${x + r * 0.16},${y - r * 0.16} ${x + r},${y} Q${x + r * 0.16},${y + r * 0.16} ${x},${y + r} Q${x - r * 0.16},${y + r * 0.16} ${x - r},${y} Q${x - r * 0.16},${y - r * 0.16} ${x},${y - r} Z" fill="${fill}" opacity="${opacity}"/>`;
}

function dot(x, y, r, fill, opacity = 1, cls = '') {
  return `<circle class="${cls}" cx="${x}" cy="${y}" r="${r}" fill="${fill}" opacity="${opacity}"/>`;
}

function daisy(x, y, s, petal = '#ffffff', center = '#ffd84f', line = '#7a56c8') {
  let out = `<g transform="translate(${x} ${y}) scale(${s})">`;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    out += `<ellipse cx="${(Math.cos(a) * 13).toFixed(1)}" cy="${(Math.sin(a) * 13).toFixed(1)}" rx="10" ry="7" transform="rotate(${((a * 180) / Math.PI).toFixed(0)} ${(Math.cos(a) * 13).toFixed(1)} ${(Math.sin(a) * 13).toFixed(1)})" fill="${petal}" stroke="${line}" stroke-width="2.4" opacity="0.96"/>`;
  }
  out += `<circle cx="0" cy="0" r="7.5" fill="${center}" stroke="${line}" stroke-width="2.4"/></g>`;
  return out;
}

function grass(x, y, s, color = '#3fae84') {
  return `<path d="M${x},${y} q${-10 * s},${-26 * s} ${-28 * s},${-34 * s} M${x},${y} q${2 * s},${-30 * s} ${-4 * s},${-48 * s} M${x},${y} q${12 * s},${-24 * s} ${30 * s},${-32 * s} M${x + 14 * s},${y} q${12 * s},-18 ${30 * s},-20" fill="none" stroke="${color}" stroke-width="${6 * s}" stroke-linecap="round"/>`;
}

function palm(x, y, s, lean = 1) {
  return `<g transform="translate(${x} ${y}) scale(${s * lean} ${s})">
    <path d="M0,0 C-8,-90 20,-180 68,-252 L94,-240 C48,-170 30,-84 38,0 Z" fill="url(#lag-trunk)" stroke="#3a6a9a" stroke-width="9" stroke-linejoin="round"/>
    <path d="M22,-42 q26,-8 48,-2 M34,-98 q26,-6 44,2 M44,-152 q22,-4 38,4 M58,-200 q18,-4 32,4" fill="none" stroke="#3a6a9a" stroke-width="5" stroke-linecap="round" opacity="0.45"/>
    <g transform="translate(82 -250)">
      <path d="M0,0 C-60,-58 -130,-56 -168,-14 C-116,-26 -68,-18 -30,16 Z" fill="#63d9b8" stroke="#2f8d86" stroke-width="8" stroke-linejoin="round"/>
      <path d="M0,0 C-20,-78 -84,-120 -148,-112 C-96,-82 -62,-44 -36,12 Z" fill="#8ff0c4" stroke="#2f8d86" stroke-width="8" stroke-linejoin="round"/>
      <path d="M0,0 C48,-76 120,-88 176,-48 C122,-48 74,-22 30,16 Z" fill="#48c9b0" stroke="#2f8d86" stroke-width="8" stroke-linejoin="round"/>
      <path d="M0,0 C62,-46 128,-28 158,22 C110,0 62,2 20,26 Z" fill="#ff9fcf" stroke="#2f8d86" stroke-width="8" stroke-linejoin="round"/>
      <path d="M0,0 C6,60 54,104 112,112 C76,74 48,34 28,2 Z" fill="#6fe0bc" stroke="#2f8d86" stroke-width="8" stroke-linejoin="round"/>
      <circle cx="-14" cy="14" r="17" fill="#ffcf6b" stroke="#9c6b2c" stroke-width="5"/>
      <circle cx="12" cy="18" r="15" fill="#ffb07a" stroke="#9c6b2c" stroke-width="5"/>
    </g>
  </g>`;
}

function balloon(x, y, s, c1, c2, cls = '') {
  return `<g class="${cls}" transform="translate(${x} ${y}) scale(${s})">
    <path d="M0,-96 C64,-96 92,-44 92,0 C92,44 48,86 0,112 C-48,86 -92,44 -92,0 C-92,-44 -64,-96 0,-96 Z" fill="${c1}" stroke="#fff7fb" stroke-width="7" stroke-opacity="0.85"/>
    <path d="M0,-96 C28,-96 46,-44 46,0 C46,44 24,86 0,112 C-24,86 -46,44 -46,0 C-46,-44 -28,-96 0,-96 Z" fill="${c2}" opacity="0.9"/>
    <path d="M-76,44 Q0,66 76,44 L60,74 Q0,92 -60,74 Z" fill="${c1}" opacity="0.95"/>
    <path d="M-30,112 L-22,142 M30,112 L22,142" stroke="#fff7fb" stroke-width="6" stroke-linecap="round"/>
    <path d="M-32,140 L32,140 L24,176 L-24,176 Z" fill="#d9a06a" stroke="#8a5a35" stroke-width="6" stroke-linejoin="round"/>
    <path d="M-22,140 L-16,176 M0,140 L0,176 M22,140 L16,176" stroke="#b77f4e" stroke-width="4" opacity="0.7"/>
  </g>`;
}

function waves(y, color, opacity, cls = '', amp = 10, count = 4) {
  let d = `M-60,${y}`;
  for (let i = 0; i < count; i++) d += ` q100,${-amp} 200,0 t200,0`;
  return `<path class="${cls}" d="${d} L1400,${y + 300} L-60,${y + 300} Z" fill="${color}" opacity="${opacity}"/>`;
}

// =====================================================================
// MEADOW
// =====================================================================
function meadowSVG() {
  const flowers = [
    [110, 860, 1.15, '#fffdf5'], [210, 918, 0.9, '#ffe6f3'], [330, 838, 1.0, '#fffdf5'], [460, 910, 1.1, '#fff7c9'],
    [1110, 900, 1.1, '#fffdf5'], [1240, 840, 0.95, '#ffe6f3'], [1370, 915, 1.15, '#fffdf5'], [1500, 850, 1.0, '#fff7c9'],
    [590, 946, 0.95, '#ffe6f3'], [990, 950, 1.0, '#fffdf5'], [70, 965, 1.05, '#fff7c9'], [1530, 965, 1.1, '#fffdf5'],
    [760, 978, 0.85, '#fffdf5'], [880, 972, 0.9, '#ffe6f3'],
  ];
  const flowersNear = flowers.map(([x, y, s, c], i) => daisy(x, y, s, c, '#ffd84f', '#7a56c8')).join('');
  const stars = [[220, 90, 13], [640, 70, 10], [980, 130, 12], [1180, 56, 9], [1430, 110, 14], [780, 200, 8], [1060, 250, 9], [520, 250, 8], [1520, 300, 10], [130, 270, 9]]
    .map(([x, y, r], i) => star4(x, y, r, '#ffffff', 0.85, `sc-twinkle sc-tw${i % 4}`)).join('');
  const clouds = [
    cloud(190, 160, 1.05, '#ffffff', 0.92, 'sc-drift-a'),
    cloud(720, 112, 0.7, '#fff4fb', 0.9, 'sc-drift-b'),
    cloud(1120, 176, 1.0, '#ffffff', 0.92, 'sc-drift-c'),
    cloud(1500, 120, 0.85, '#fff2fa', 0.9, 'sc-drift-b'),
    cloud(420, 330, 0.52, '#ffffff', 0.75, 'sc-drift-c'),
    cloud(1340, 356, 0.6, '#fff6fc', 0.72, 'sc-drift-a'),
  ].join('');
  return `
<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="md-sky" x1="0" y1="0" x2="0.25" y2="1">
      <stop offset="0" stop-color="#7fd4ff"/><stop offset="0.38" stop-color="#bfdcff"/><stop offset="0.66" stop-color="#ffdcec"/><stop offset="1" stop-color="#ffedc9"/>
    </linearGradient>
    <radialGradient id="md-sunhalo" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff6b8" stop-opacity="0.95"/><stop offset="0.45" stop-color="#ffe996" stop-opacity="0.45"/><stop offset="1" stop-color="#ffe996" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="md-mtn" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0" stop-color="#d9c4ff"/><stop offset="1" stop-color="#b9a6f5"/>
    </linearGradient>
    <linearGradient id="md-hill1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#b8f5d8"/><stop offset="1" stop-color="#7fe2b9"/>
    </linearGradient>
    <linearGradient id="md-hill2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#a6eecb"/><stop offset="1" stop-color="#67d6a6"/>
    </linearGradient>
    <linearGradient id="md-fore" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#98ecc0"/><stop offset="1" stop-color="#58c996"/>
    </linearGradient>
  </defs>
  <rect width="1600" height="1000" fill="url(#md-sky)"/>
  <circle cx="470" cy="200" r="330" fill="url(#md-sunhalo)"/>
  <g class="sc-sunspin" style="transform-origin:470px 200px">
    ${Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return `<line x1="${(470 + Math.cos(a) * 108).toFixed(1)}" y1="${(200 + Math.sin(a) * 108).toFixed(1)}" x2="${(470 + Math.cos(a) * 148).toFixed(1)}" y2="${(200 + Math.sin(a) * 148).toFixed(1)}" stroke="#ffe27a" stroke-width="13" stroke-linecap="round" opacity="0.75"/>`; }).join('')}
  </g>
  <circle cx="470" cy="200" r="76" fill="#fff0a0" stroke="#ffd76a" stroke-width="10"/>
  <circle cx="470" cy="200" r="62" fill="#ffe680" opacity="0.65"/>
  <circle cx="446" cy="188" r="7" fill="#9a6a2c" opacity="0.55"/><circle cx="494" cy="188" r="7" fill="#9a6a2c" opacity="0.55"/>
  <path d="M446,212 Q470,232 494,212" fill="none" stroke="#9a6a2c" stroke-width="7" stroke-linecap="round" opacity="0.55"/>

  <!-- far rainbow -->
  <g opacity="0.38" fill="none" stroke-linecap="round">
    <path d="M120,820 A690,690 0 0 1 1500,820" stroke="#ff9fb6" stroke-width="30"/>
    <path d="M148,820 A662,662 0 0 1 1472,820" stroke="#ffc28f" stroke-width="30"/>
    <path d="M176,820 A634,634 0 0 1 1444,820" stroke="#ffe58f" stroke-width="30"/>
    <path d="M204,820 A606,606 0 0 1 1416,820" stroke="#9fe6b8" stroke-width="30"/>
    <path d="M232,820 A578,578 0 0 1 1388,820" stroke="#93d9ff" stroke-width="30"/>
    <path d="M260,820 A550,550 0 0 1 1360,820" stroke="#c6adff" stroke-width="30"/>
  </g>
  ${stars}
  ${clouds}

  <!-- distant mountains -->
  <path d="M-40,650 L150,520 L290,610 L470,470 L650,626 L810,540 L960,638 L1140,500 L1310,620 L1470,520 L1640,640 L1640,860 L-40,860 Z" fill="url(#md-mtn)" opacity="0.9"/>
  <path d="M470,470 L515,507 L488,512 L468,492 L446,520 L424,504 Z" fill="#fff6ff" opacity="0.85"/>
  <path d="M1140,500 L1184,538 L1152,540 L1134,520 L1112,546 L1096,528 Z" fill="#fff6ff" opacity="0.85"/>
  <path d="M150,520 L186,552 L162,554 L146,538 L128,558 L112,546 Z" fill="#fff6ff" opacity="0.8"/>

  <!-- mid hills -->
  <path d="M-40,700 C160,610 380,590 580,652 C760,708 920,640 1130,614 C1320,590 1500,628 1640,676 L1640,1000 L-40,1000 Z" fill="url(#md-hill1)"/>
  <path d="M-40,780 C180,706 420,710 620,760 C820,812 1010,748 1240,728 C1430,712 1560,744 1640,768 L1640,1000 L-40,1000 Z" fill="url(#md-hill2)" opacity="0.95"/>

  <!-- blossom tree left -->
  <g transform="translate(208 760)">
    <path d="M-16,0 C-10,-80 -28,-150 -4,-220 L30,-214 C14,-150 26,-74 26,0 Z" fill="#c98f6b" stroke="#7c4a5c" stroke-width="8" stroke-linejoin="round"/>
    <path d="M8,-156 C-30,-196 -64,-208 -92,-206 M12,-178 C50,-214 78,-224 104,-220" fill="none" stroke="#7c4a5c" stroke-width="13" stroke-linecap="round"/>
    <g stroke="#c56aa0" stroke-width="6">
      <circle cx="-64" cy="-244" r="62" fill="#ffd0e8"/><circle cx="18" cy="-282" r="70" fill="#ffc2e2"/><circle cx="96" cy="-244" r="56" fill="#ffe0f0"/>
      <circle cx="-112" cy="-198" r="40" fill="#ffd9ec"/><circle cx="-6" cy="-214" r="66" fill="#ffe6f3"/><circle cx="62" cy="-196" r="48" fill="#ffd0e8"/>
    </g>
    <g fill="#fff7fb" opacity="0.75"><circle cx="-58" cy="-266" r="11"/><circle cx="28" cy="-302" r="9"/><circle cx="92" cy="-264" r="8"/><circle cx="-8" cy="-230" r="10"/></g>
  </g>

  <!-- candy tree right -->
  <g transform="translate(1372 752)">
    <path d="M-18,0 C-8,-90 -34,-176 -10,-262 L30,-252 C14,-176 30,-86 30,0 Z" fill="#d6a27e" stroke="#7c4a5c" stroke-width="9" stroke-linejoin="round"/>
    <circle cx="8" cy="-330" r="88" fill="#bdf5d3" stroke="#3e9a7a" stroke-width="8"/>
    <circle cx="-66" cy="-290" r="56" fill="#9fe9bd" stroke="#3e9a7a" stroke-width="8"/>
    <circle cx="82" cy="-284" r="60" fill="#d3f8e0" stroke="#3e9a7a" stroke-width="8"/>
    <circle cx="-24" cy="-364" r="9" fill="#ff8fc8"/><circle cx="40" cy="-338" r="9" fill="#ffd84f"/><circle cx="92" cy="-302" r="8" fill="#ff8fc8"/><circle cx="-62" cy="-308" r="8" fill="#ff8fc8"/><circle cx="10" cy="-286" r="8" fill="#ffd84f"/>
  </g>

  <!-- foreground meadow -->
  <path d="M-40,872 C180,802 420,824 660,862 C900,900 1120,824 1350,822 C1490,820 1580,842 1640,858 L1640,1040 L-40,1040 Z" fill="url(#md-fore)"/>
  <ellipse cx="800" cy="912" rx="330" ry="52" fill="#c9f7dd" opacity="0.45"/>
  ${grass(120, 880, 1.3)}${grass(320, 900, 1.05)}${grass(520, 884, 0.9)}${grass(1060, 900, 1.0)}${grass(1260, 878, 1.25)}${grass(1470, 908, 1.1)}${grass(720, 992, 1.0)}${grass(930, 984, 0.9)}
  ${flowersNear}
  <g opacity="0.9">
    <path d="M183,330 q22,-26 44,0 q-22,-12 -44,0 Z" fill="#ff9fd0"/><path d="M189,330 q16,-16 32,0 q-16,-8 -32,0 Z" fill="#fff"/>
    <path d="M1270,300 q20,-24 40,0 q-20,-11 -40,0 Z" fill="#b399ff"/><path d="M1276,300 q14,-14 28,0 q-14,-7 -28,0 Z" fill="#fff"/>
  </g>
</svg>`;
}

// =====================================================================
// LAGOON
// =====================================================================
function lagoonSVG() {
  const shimmer = [];
  for (let i = 0; i < 15; i++) {
    const y = 592 + i * 26;
    const x = 120 + ((i * 317) % 1280);
    const w = 70 + (i % 4) * 34;
    shimmer.push(`<path class="sc-wave sc-wave${i % 3}" d="M${x},${y} q${w * 0.25},-7 ${w * 0.5},0 t${w * 0.5},0" fill="none" stroke="#ffffff" stroke-width="${4 + (i % 3) * 2}" stroke-linecap="round" opacity="${0.22 + (i % 4) * 0.08}"/>`);
  }
  const refl = [];
  for (let i = 0; i < 9; i++) {
    const y = 588 + i * 34;
    const w = 150 - i * 9;
    refl.push(`<ellipse cx="1168" cy="${y}" rx="${w}" ry="${9 - i * 0.4}" fill="#fff2b0" opacity="${0.42 - i * 0.03}"/>`);
  }
  const stars = [[180, 100, 12], [420, 60, 9], [760, 160, 11], [1040, 80, 9], [1310, 130, 13], [1500, 70, 9], [600, 280, 8], [1000, 330, 8], [300, 320, 8]]
    .map(([x, y, r], i) => star4(x, y, r, '#fffbe0', 0.85, `sc-twinkle sc-tw${i % 4}`)).join('');
  return `
<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="lag-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#68c8ff"/><stop offset="0.34" stop-color="#a9dcff"/><stop offset="0.62" stop-color="#ffd3de"/><stop offset="0.86" stop-color="#ffe7b8"/><stop offset="1" stop-color="#fff1c9"/>
    </linearGradient>
    <radialGradient id="lag-sunhalo" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff7c2" stop-opacity="1"/><stop offset="0.4" stop-color="#ffe89a" stop-opacity="0.6"/><stop offset="1" stop-color="#ffe89a" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="lag-water" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8df2e2"/><stop offset="0.28" stop-color="#45d3dd"/><stop offset="0.7" stop-color="#20b0d2"/><stop offset="1" stop-color="#178fc2"/>
    </linearGradient>
    <linearGradient id="lag-trunk" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ffd7a8"/><stop offset="0.5" stop-color="#f2b27a"/><stop offset="1" stop-color="#d78f62"/>
    </linearGradient>
    <linearGradient id="lag-sand" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffe9b8"/><stop offset="1" stop-color="#ffcf94"/>
    </linearGradient>
    <linearGradient id="lag-isle" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8e8be0"/><stop offset="1" stop-color="#6d7fd8"/>
    </linearGradient>
  </defs>
  <rect width="1600" height="1000" fill="url(#lag-sky)"/>
  <circle cx="1170" cy="548" r="340" fill="url(#lag-sunhalo)"/>
  <circle cx="1170" cy="548" r="92" fill="#fff2b4" stroke="#ffe08a" stroke-width="10"/>
  <circle cx="1144" cy="534" r="8" fill="#9a6a2c" opacity="0.42"/><circle cx="1196" cy="534" r="8" fill="#9a6a2c" opacity="0.42"/>
  <path d="M1144,560 Q1170,580 1196,560" fill="none" stroke="#9a6a2c" stroke-width="7" stroke-linecap="round" opacity="0.42"/>
  ${stars}
  ${cloud(220, 180, 1.05, '#fff3f8', 0.92, 'sc-drift-a')}
  ${cloud(640, 120, 0.72, '#fff8fb', 0.88, 'sc-drift-b')}
  ${cloud(980, 290, 0.6, '#fff0f6', 0.78, 'sc-drift-c')}
  ${cloud(1460, 200, 0.9, '#fff2f8', 0.9, 'sc-drift-a')}

  <!-- distant islands -->
  <path d="M-40,584 C80,520 220,506 350,548 C450,578 520,588 620,590 L620,620 L-40,620 Z" fill="url(#lag-isle)" opacity="0.9"/>
  <path d="M980,590 C1080,556 1190,560 1290,540 C1400,518 1530,540 1640,574 L1640,620 L980,620 Z" fill="url(#lag-isle)" opacity="0.88"/>
  <g transform="translate(250 540)">
    <path d="M0,0 C0,-60 -8,-110 -22,-152" fill="none" stroke="#5e5fb8" stroke-width="12" stroke-linecap="round"/>
    <path d="M-22,-152 C-58,-178 -96,-172 -112,-150 C-84,-152 -54,-140 -34,-122 Z" fill="#7376cf"/><path d="M-22,-152 C6,-184 44,-184 66,-164 C40,-160 16,-144 -6,-124 Z" fill="#7376cf"/>
    <path d="M-22,-152 C-28,-190 -8,-214 18,-220 C4,-196 2,-172 4,-148 Z" fill="#8285dc"/>
  </g>
  <g transform="translate(1390 548)">
    <path d="M0,0 C4,-48 0,-92 -14,-128" fill="none" stroke="#5e5fb8" stroke-width="10" stroke-linecap="round"/>
    <path d="M-14,-128 C-46,-152 -78,-146 -92,-126 C-66,-128 -40,-118 -24,-102 Z" fill="#7c7fd6"/><path d="M-14,-128 C10,-156 44,-156 62,-138 C38,-134 16,-120 -4,-104 Z" fill="#7c7fd6"/>
  </g>

  <!-- water -->
  <rect x="0" y="560" width="1600" height="440" fill="url(#lag-water)"/>
  <path d="M0,562 C200,552 360,570 560,562 C780,552 980,572 1180,560 C1360,550 1500,564 1600,558 L1600,580 L0,580 Z" fill="#c9fff2" opacity="0.55"/>
  ${refl.join('')}
  ${shimmer.join('')}
  <g opacity="0.5" fill="none" stroke="#187fa8" stroke-width="6" stroke-linecap="round">
    <path class="sc-fishline" d="M300,730 q22,-14 44,0 q-22,14 -44,0 l-14,-10 M344,730 l-12,10" transform="translate(0 0)"/>
    <path class="sc-fishline2" d="M1250,812 q24,-15 48,0 q-24,15 -48,0 l-15,-11 M1298,812 l-13,11"/>
  </g>

  <!-- left shore -->
  <path d="M-40,790 C90,742 250,756 360,812 C440,852 480,902 470,1040 L-40,1040 Z" fill="url(#lag-sand)"/>
  <path d="M-40,800 C90,756 230,772 330,820 C260,816 150,828 60,860 Z" fill="#fff3d4" opacity="0.65"/>
  ${palm(170, 820, 1.02, 1)}
  ${palm(360, 880, 0.62, 1)}
  <!-- starfish & shells -->
  <g transform="translate(150 928) rotate(-12)">
    <path d="${starPath(0, 0, 40, 19, 5)}" fill="#ff9bc8" stroke="#b85a92" stroke-width="5" stroke-linejoin="round"/>
    <circle cx="-8" cy="-4" r="3.4" fill="#ffd9ec"/><circle cx="7" cy="-5" r="3.4" fill="#ffd9ec"/><circle cx="0" cy="7" r="3.4" fill="#ffd9ec"/>
  </g>
  <path d="M268,944 C270,914 312,906 328,930 C334,942 322,954 304,952 M304,952 L298,968 M304,952 L316,964" fill="none" stroke="#ffb08f" stroke-width="7" stroke-linecap="round"/>

  <!-- right shore -->
  <path d="M1640,800 C1510,760 1360,790 1270,848 C1200,892 1160,936 1170,1040 L1640,1040 Z" fill="url(#lag-sand)"/>
  <path d="M1640,812 C1520,778 1400,802 1310,850 C1390,832 1500,822 1640,846 Z" fill="#fff3d4" opacity="0.6"/>
  ${palm(1480, 842, 0.98, -1)}
  ${palm(1260, 918, 0.55, -1)}
  <g transform="translate(1508 934) rotate(18)">
    <path d="${starPath(0, 0, 36, 17, 5)}" fill="#ffd46b" stroke="#b07a2a" stroke-width="5" stroke-linejoin="round"/>
  </g>

  <!-- soft foreground waves -->
  <path class="sc-wave sc-wave0" d="M-40,1000 C180,950 360,986 560,1004 L560,1040 L-40,1040 Z" fill="#178fc2" opacity="0.75"/>
  <path class="sc-wave sc-wave1" d="M1640,1004 C1420,954 1260,990 1080,1008 L1080,1040 L1640,1040 Z" fill="#178fc2" opacity="0.7"/>
  <path d="M-40,1008 C200,968 420,990 640,1018 C880,1044 1080,1000 1260,1008 C1440,1016 1560,1000 1640,1012 L1640,1040 L-40,1040 Z" fill="#117fb4" opacity="0.55"/>
  ${star4(540, 620, 12, '#ffffff', 0.8, 'sc-twinkle')}${star4(860, 660, 10, '#ffffff', 0.75, 'sc-twinkle sc-tw1')}${star4(700, 740, 11, '#ffffff', 0.7, 'sc-twinkle sc-tw2')}
</svg>`;
}

// =====================================================================
// SKY
// =====================================================================
function skySVG() {
  const stars = [[140, 90, 13], [360, 190, 10], [560, 70, 12], [760, 150, 9], [980, 70, 13], [1200, 150, 10], [1430, 80, 14], [1520, 240, 10], [260, 340, 9], [690, 300, 8], [1110, 300, 9], [1340, 380, 10]]
    .map(([x, y, r], i) => star4(x, y, r, '#ffffff', 0.9, `sc-twinkle sc-tw${i % 4}`)).join('');
  const cloudBank = [];
  const bankPos = [[-40, 820, 2.2], [230, 860, 2.0], [560, 830, 1.9], [820, 870, 2.3], [1110, 840, 2.0], [1380, 850, 2.2], [1600, 820, 1.8], [90, 960, 2.2], [420, 980, 2.1], [760, 950, 2.4], [1080, 980, 2.2], [1420, 960, 2.3]];
  bankPos.forEach(([x, y, s], i) => cloudBank.push(cloud(x, y, s, i % 2 ? '#fff7ff' : '#ffffff', 0.97, '')));
  const lowerBank = cloudBank.join('');
  return `
<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="sky-sky" x1="0" y1="0" x2="0.15" y2="1">
      <stop offset="0" stop-color="#4fb4ff"/><stop offset="0.3" stop-color="#82c8ff"/><stop offset="0.56" stop-color="#b9b9ff"/><stop offset="0.78" stop-color="#ffd0ec"/><stop offset="1" stop-color="#ffeecb"/>
    </linearGradient>
    <radialGradient id="sky-glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fff7d4" stop-opacity="0.9"/><stop offset="0.5" stop-color="#ffe0f0" stop-opacity="0.35"/><stop offset="1" stop-color="#ffe0f0" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sky-isl" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0" stop-color="#fffaff"/><stop offset="0.6" stop-color="#eadfff"/><stop offset="1" stop-color="#cdb8f5"/>
    </linearGradient>
    <linearGradient id="sky-fall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fff3d0"/><stop offset="0.25" stop-color="#ffc2e2"/><stop offset="0.5" stop-color="#ffe58f"/><stop offset="0.75" stop-color="#a9f0c4"/><stop offset="1" stop-color="#9fdcff" stop-opacity="0.2"/>
    </linearGradient>
  </defs>
  <rect width="1600" height="1000" fill="url(#sky-sky)"/>
  <circle cx="360" cy="260" r="420" fill="url(#sky-glow)"/>
  ${stars}

  <!-- rainbow behind -->
  <g opacity="0.5" fill="none" stroke-linecap="round">
    <path d="M90,830 A720,720 0 0 1 1530,830" stroke="#ff9fc4" stroke-width="34"/>
    <path d="M122,830 A688,688 0 0 1 1498,830" stroke="#ffc58f" stroke-width="34"/>
    <path d="M154,830 A656,656 0 0 1 1466,830" stroke="#ffe78f" stroke-width="34"/>
    <path d="M186,830 A624,624 0 0 1 1434,830" stroke="#9fe6b8" stroke-width="34"/>
    <path d="M218,830 A592,592 0 0 1 1402,830" stroke="#93d9ff" stroke-width="34"/>
    <path d="M250,830 A560,560 0 0 1 1370,830" stroke="#c6adff" stroke-width="34"/>
  </g>

  ${balloon(520, 260, 0.72, '#ff9fcf', '#fff0f8', 'sc-float-a')}
  ${balloon(1180, 210, 0.6, '#7fe0e6', '#f4ffff', 'sc-float-b')}
  ${balloon(1470, 360, 0.48, '#ffd46b', '#fff8dc', 'sc-float-c')}

  <!-- left floating island -->
  <g class="sc-float-b">
    <ellipse cx="260" cy="560" rx="190" ry="60" fill="url(#sky-isl)"/>
    <ellipse cx="190" cy="540" rx="86" ry="52" fill="#ffffff"/><ellipse cx="322" cy="536" rx="92" ry="56" fill="#fff7ff"/><ellipse cx="260" cy="520" rx="82" ry="56" fill="#ffffff"/>
    <path d="M120,566 C150,620 200,660 260,712 C320,660 370,620 400,566 Z" fill="#b7a2ea" opacity="0.65"/>
    <g transform="translate(250 470)">
      <path d="M-46,0 L-46,-74 L-30,-74 L-30,-98 L-14,-120 L2,-98 L2,-74 L18,-74 L18,-60 L34,-60 L34,-18 L46,-18 L46,60 L-46,60 Z" fill="#b399ff" stroke="#7a5fc8" stroke-width="7" stroke-linejoin="round"/>
      <path d="M-14,-120 L-14,-146 L0,-146 L0,-120 Z" fill="#ff8fc8" stroke="#7a5fc8" stroke-width="6"/><path d="M0,-146 L24,-140 L0,-132 Z" fill="#ffd84f" stroke="#7a5fc8" stroke-width="4"/>
      <rect x="-8" y="-44" width="18" height="24" rx="9" fill="#ffe58f" stroke="#7a5fc8" stroke-width="4"/>
      <rect x="22" y="-36" width="14" height="20" rx="7" fill="#ffd0ec" stroke="#7a5fc8" stroke-width="4"/>
    </g>
    <path d="M150,548 q18,-18 36,0 q-18,-9 -36,0 Z" fill="#8ee6a8"/>
  </g>

  <!-- right floating island with rainbow waterfall -->
  <g class="sc-float-a">
    <ellipse cx="1350" cy="514" rx="210" ry="62" fill="url(#sky-isl)"/>
    <ellipse cx="1272" cy="496" rx="94" ry="54" fill="#ffffff"/><ellipse cx="1430" cy="492" rx="98" ry="56" fill="#fff7ff"/><ellipse cx="1352" cy="476" rx="92" ry="58" fill="#ffffff"/>
    <path d="M1340,520 C1348,600 1332,690 1344,840 L1462,840 C1448,690 1462,600 1452,520 Z" fill="url(#sky-fall)" opacity="0.8" class="sc-waterfall"/>
    <path d="M1352,524 C1358,610 1344,700 1356,830 M1396,524 C1402,606 1390,700 1400,830 M1434,524 C1442,610 1430,710 1440,830" fill="none" stroke="#ffffff" stroke-width="7" stroke-linecap="round" opacity="0.5"/>
    <g transform="translate(1350 434)">
      <path d="M-40,26 L-40,-34 L-24,-34 L-24,-58 L-8,-82 L10,-58 L10,-34 L28,-34 L28,-14 L42,-14 L42,26 Z" fill="#ffb3d1" stroke="#b060a0" stroke-width="7" stroke-linejoin="round"/>
      <path d="M-12,-82 L-12,-108 L4,-108 L4,-82 Z" fill="#ffe06b" stroke="#b060a0" stroke-width="6"/>
      <rect x="-2" y="-22" width="16" height="22" rx="8" fill="#fff3b0" stroke="#b060a0" stroke-width="4"/>
    </g>
  </g>

  <!-- clouds under islands -->
  ${cloud(220, 700, 1.1, '#ffffff', 0.85, 'sc-drift-a')}
  ${cloud(600, 640, 0.72, '#ffffff', 0.7, 'sc-drift-c')}
  ${cloud(1070, 690, 0.85, '#fff9ff', 0.8, 'sc-drift-b')}
  ${cloud(1560, 660, 0.95, '#ffffff', 0.8, 'sc-drift-a')}
  ${cloud(840, 570, 0.55, '#ffffff', 0.55, 'sc-drift-b')}

  <!-- giant cloud sea bottom -->
  <g class="sc-cloudsea">
    ${lowerBank}
  </g>
  ${star4(740, 380, 11, '#ffffff', 0.8, 'sc-twinkle')}${star4(900, 300, 9, '#ffffff', 0.75, 'sc-twinkle sc-tw2')}
</svg>`;
}

// =====================================================================
// DISCO
// =====================================================================
function discoSVG() {
  let ballTiles = '';
  for (let i = 0; i < 5; i++) ballTiles += `<ellipse cx="800" cy="${118 - 66 + i * 33}" rx="${84 - Math.abs(i - 2) * 12}" ry="10" fill="none" stroke="#5a3fae" stroke-width="3.5" opacity="0.45"/>`;
  for (let i = -2; i <= 2; i++) ballTiles += `<ellipse cx="800" cy="118" rx="${Math.abs(i) * 22 + 8}" ry="82" fill="none" stroke="#5a3fae" stroke-width="3.5" opacity="0.38"/>`;
  const skyStars = [];
  for (let i = 0; i < 46; i++) {
    const x = (i * 197 + 73) % 1580 + 10, y = (i * 113 + 41) % 520 + 10;
    const r = 1.6 + (i % 5) * 0.8;
    skyStars.push(`<circle class="sc-twinkle sc-tw${i % 4}" cx="${x}" cy="${y}" r="${r}" fill="${['#ffffff', '#ffe6a8', '#ffc4f0', '#a8f0ff'][i % 4]}" opacity="${0.55 + (i % 3) * 0.15}"/>`);
  }
  const skyline = [];
  const cols = ['#1c0b4f', '#26106a', '#30147a', '#1f0d58'];
  for (let i = 0; i < 15; i++) {
    const x = -40 + i * 118;
    const w = 86 + (i % 3) * 26;
    const h = 90 + ((i * 53) % 170);
    const y = 770 - h;
    skyline.push(`<rect x="${x}" y="${y}" width="${w}" height="${h + 80}" fill="${cols[i % 4]}"/>`);
    if (i % 3 === 0) skyline.push(`<path d="M${x - 8},${y} L${x + w / 2},${y - 54} L${x + w + 8},${y} Z" fill="${cols[(i + 1) % 4]}"/>`);
    if (i % 4 === 1) skyline.push(`<path d="M${x + w * 0.2},${y} Q${x + w / 2},${y - 74} ${x + w * 0.8},${y} Z" fill="${cols[(i + 2) % 4]}"/>`);
    const wn = 2 + (i % 3);
    for (let j = 0; j < wn; j++) {
      const wx = x + 18 + (j * (w - 36)) / Math.max(1, wn - 1 || 1);
      const wy = y + 28 + ((i * 17 + j * 31) % Math.max(30, h - 50));
      skyline.push(`<rect x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="12" height="17" rx="4" fill="${['#ffe36b', '#ff8fd8', '#7fe9ff', '#ffb56b'][(i + j) % 4]}" opacity="0.85" class="sc-window sc-tw${(i + j) % 4}"/>`);
    }
  }
  let floor = '';
  const vpX = 800, vpY = 700;
  const floorTop = 742;
  for (let i = -9; i <= 9; i++) {
    const xb = vpX + i * 150;
    const xt = vpX + i * 150 * ((floorTop - vpY) / (1010 - vpY));
    floor += `<line x1="${xt.toFixed(1)}" y1="${floorTop}" x2="${xb}" y2="1010" stroke="${i % 2 ? '#7fe9ff' : '#ff7fd8'}" stroke-width="5" opacity="0.5"/>`;
  }
  for (let k = 0; k < 6; k++) {
    const y = floorTop + Math.pow(k / 5, 1.7) * 250;
    floor += `<line x1="0" y1="${y.toFixed(1)}" x2="1600" y2="${y.toFixed(1)}" stroke="${k % 2 ? '#ff7fd8' : '#7fe9ff'}" stroke-width="${4 + k * 0.6}" opacity="0.42"/>`;
  }
  return `
<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="dis-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#110637"/><stop offset="0.32" stop-color="#281065"/><stop offset="0.6" stop-color="#541b92"/><stop offset="0.82" stop-color="#b234a5"/><stop offset="1" stop-color="#e858a6"/>
    </linearGradient>
    <radialGradient id="dis-glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ff8fe0" stop-opacity="0.6"/><stop offset="0.55" stop-color="#9a5cff" stop-opacity="0.22"/><stop offset="1" stop-color="#9a5cff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="dis-ball" cx="0.36" cy="0.3" r="0.8">
      <stop offset="0" stop-color="#ffffff"/><stop offset="0.32" stop-color="#d9c8ff"/><stop offset="0.7" stop-color="#9d86e8"/><stop offset="1" stop-color="#5e42b8"/>
    </radialGradient>
    <linearGradient id="dis-floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2b1168" stop-opacity="0.15"/><stop offset="1" stop-color="#160a48" stop-opacity="0.95"/>
    </linearGradient>
    <radialGradient id="dis-centerglow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ff9fe6" stop-opacity="0.38"/><stop offset="0.6" stop-color="#8f6bff" stop-opacity="0.12"/><stop offset="1" stop-color="#8f6bff" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="dis-ballclip"><circle cx="800" cy="118" r="82"/></clipPath>
  </defs>
  <rect width="1600" height="1000" fill="url(#dis-sky)"/>
  <circle cx="800" cy="480" r="560" fill="url(#dis-glow)"/>
  ${skyStars.join('')}
  <!-- sweeping beams -->
  <g class="sc-beam-a"><path d="M160,1000 L60,1000 L660,110 L790,180 Z" fill="#ff6fd8" opacity="0.13"/></g>
  <g class="sc-beam-b"><path d="M1440,1000 L1540,1000 L940,110 L810,180 Z" fill="#5fe6ff" opacity="0.13"/></g>
  <g class="sc-beam-c"><path d="M720,1000 L880,1000 L980,120 L860,100 Z" fill="#ffe36b" opacity="0.07"/></g>
  <ellipse cx="800" cy="540" rx="540" ry="330" fill="url(#dis-centerglow)"/>

  <!-- disco ball -->
  <g class="sc-ballsway" style="transform-origin:800px 0px">
    <line x1="800" y1="0" x2="800" y2="42" stroke="#d9c8ff" stroke-width="7"/>
    <circle cx="800" cy="118" r="116" fill="#c9a8ff" opacity="0.22" class="sc-ballglow"/>
    <g clip-path="url(#dis-ballclip)">
      <circle cx="800" cy="118" r="84" fill="url(#dis-ball)"/>
      ${ballTiles}
      <ellipse cx="770" cy="80" rx="26" ry="17" fill="#ffffff" opacity="0.8" transform="rotate(-26 770 80)"/>
      <ellipse cx="838" cy="142" rx="16" ry="10" fill="#ffffff" opacity="0.45" transform="rotate(30 838 142)"/>
    </g>
    <circle cx="800" cy="118" r="82" fill="none" stroke="#efe4ff" stroke-width="6" opacity="0.9"/>
    <rect x="788" y="32" width="24" height="16" rx="6" fill="#d9c8ff" stroke="#6c4fc4" stroke-width="4"/>
  </g>
  ${star4(676, 76, 17, '#fff7c8', 0.95, 'sc-twinkle')}${star4(924, 152, 14, '#fff7c8', 0.9, 'sc-twinkle sc-tw1')}${star4(900, 60, 10, '#ffd0f5', 0.85, 'sc-twinkle sc-tw2')}${star4(680, 176, 10, '#a8f0ff', 0.85, 'sc-twinkle sc-tw3')}

  <!-- skyline -->
  ${skyline.join('')}
  <!-- horizon glow -->
  <rect x="0" y="700" width="1600" height="80" fill="#ff8fd8" opacity="0.14"/>

  <!-- dance floor -->
  <path d="M0,742 L1600,742 L1600,1000 L0,1000 Z" fill="url(#dis-floor)"/>
  ${floor}
  <g opacity="0.5">
    <path d="M0,742 L1600,742" stroke="#ffd1f5" stroke-width="5"/>
  </g>
  <ellipse cx="800" cy="912" rx="320" ry="44" fill="#ff9fe6" opacity="0.12" class="sc-pulse"/>
  <g class="sc-twinkle sc-tw1" opacity="0.9">${star4(120, 860, 12, '#8ff0ff')}${star4(380, 930, 9, '#ffd0f5')}${star4(1230, 880, 12, '#ffe36b')}${star4(1490, 928, 10, '#8ff0ff')}${star4(600, 820, 8, '#ffd0f5')}${star4(1030, 830, 8, '#ffe36b')}</g>
</svg>`;
}

// =====================================================================
// CASTLE
// =====================================================================
function castleSVG() {
  const stars = [];
  for (let i = 0; i < 70; i++) {
    const x = (i * 211 + 57) % 1560 + 20, y = (i * 97 + 31) % 640 + 12;
    const r = 1.2 + (i % 6) * 0.75;
    stars.push(`<circle class="sc-twinkle sc-tw${i % 4}" cx="${x}" cy="${y}" r="${r}" fill="${['#ffffff', '#fff0c2', '#d8c8ff', '#bfeaff'][i % 4]}" opacity="${0.5 + (i % 4) * 0.13}"/>`);
  }
  for (let i = 0; i < 12; i++) {
    const x = (i * 347 + 90) % 1500 + 40, y = (i * 131 + 52) % 460 + 20;
    stars.push(star4(x, y, 8 + (i % 4) * 2.5, '#fff7d4', 0.9, `sc-twinkle sc-tw${i % 4}`));
  }
  const windows = [];
  const wpos = [[1040, 540], [1090, 500], [1150, 470], [1220, 560], [1260, 500], [1310, 470], [1360, 560], [1120, 610], [1230, 620], [1300, 612], [1060, 620]];
  wpos.forEach(([x, y], i) => windows.push(`<rect class="sc-window sc-tw${i % 4}" x="${x}" y="${y}" width="15" height="24" rx="7" fill="#ffe58f" stroke="#ffb84d" stroke-width="3" opacity="0.92"/>`));
  const fireflies = [[140, 760, 6], [290, 690, 4.5], [460, 820, 5], [620, 742, 4], [980, 790, 5], [1150, 850, 4.5], [1360, 760, 6], [1490, 820, 4.5], [760, 880, 4], [360, 900, 4], [1240, 900, 5]]
    .map(([x, y, r], i) => `<circle class="sc-firefly sc-ff${i % 3}" cx="${x}" cy="${y}" r="${r}" fill="#fff3a8" filter="url(#cas-blur)"/><circle class="sc-twinkle sc-tw${i % 4}" cx="${x}" cy="${y}" r="${r * 0.55}" fill="#fffbe0"/>`).join('');
  return `
<svg viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="cas-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0f0b38"/><stop offset="0.3" stop-color="#221862"/><stop offset="0.58" stop-color="#48308b"/><stop offset="0.82" stop-color="#8753ab"/><stop offset="1" stop-color="#d594b9"/>
    </linearGradient>
    <linearGradient id="cas-aur1" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#6ff0e0" stop-opacity="0"/><stop offset="0.3" stop-color="#6ff0e0" stop-opacity="0.55"/><stop offset="0.65" stop-color="#9a8cff" stop-opacity="0.45"/><stop offset="1" stop-color="#ff8fd0" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="cas-aur2" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#ff8fd0" stop-opacity="0"/><stop offset="0.35" stop-color="#ff9fdc" stop-opacity="0.42"/><stop offset="0.7" stop-color="#8f9cff" stop-opacity="0.35"/><stop offset="1" stop-color="#6ff0e0" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="cas-castle" x1="0" y1="0" x2="0.2" y2="1">
      <stop offset="0" stop-color="#8a6ad8"/><stop offset="0.5" stop-color="#6945b4"/><stop offset="1" stop-color="#452b85"/>
    </linearGradient>
    <linearGradient id="cas-roof" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ff9fd8"/><stop offset="1" stop-color="#c05fb8"/>
    </linearGradient>
    <linearGradient id="cas-cloudbank" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9a7bdc"/><stop offset="0.4" stop-color="#6c4dae"/><stop offset="1" stop-color="#3a276f"/>
    </linearGradient>
    <radialGradient id="cas-softglow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#ffb8e0" stop-opacity="0.28"/><stop offset="1" stop-color="#ffb8e0" stop-opacity="0"/>
    </radialGradient>
    <filter id="cas-blur" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="cas-soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="3"/></filter>
  </defs>
  <rect width="1600" height="1000" fill="url(#cas-sky)"/>
  ${stars.join('')}

  <!-- aurora -->
  <g class="sc-aurora-a" opacity="0.85">
    <path d="M-80,250 C220,120 420,330 700,200 C960,80 1180,260 1680,140 L1680,250 C1200,350 960,200 700,310 C420,430 220,240 -80,360 Z" fill="url(#cas-aur1)" filter="url(#cas-soft)"/>
  </g>
  <g class="sc-aurora-b" opacity="0.7">
    <path d="M-80,420 C200,320 460,470 760,360 C1040,260 1300,400 1680,310 L1680,400 C1300,480 1040,360 760,450 C460,540 200,420 -80,510 Z" fill="url(#cas-aur2)" filter="url(#cas-soft)"/>
  </g>

  <!-- distant mountains / hills -->
  <path d="M-40,760 C140,690 300,700 480,748 C660,796 820,730 1000,738 C1220,748 1420,690 1640,742 L1640,1000 L-40,1000 Z" fill="#3a2a80" opacity="0.85"/>
  <path d="M-40,800 C180,752 380,766 580,806 C820,852 1040,790 1260,794 C1440,798 1560,826 1640,842 L1640,1000 L-40,1000 Z" fill="#2c2069" opacity="0.9"/>

  <!-- castle glow -->
  <ellipse cx="1180" cy="620" rx="440" ry="280" fill="url(#cas-softglow)"/>

  <!-- main castle -->
  <g stroke="#2b1c62" stroke-width="7" stroke-linejoin="round">
    <!-- side towers -->
    <rect x="920" y="560" width="74" height="250" fill="url(#cas-castle)"/>
    <path d="M912,566 L957,468 L1002,566 Z" fill="url(#cas-roof)"/>
    <rect x="1378" y="590" width="70" height="220" fill="url(#cas-castle)"/>
    <path d="M1370,596 L1413,506 L1456,596 Z" fill="url(#cas-roof)"/>
    <!-- main keep -->
    <rect x="1010" y="520" width="330" height="290" fill="url(#cas-castle)"/>
    <path d="M1010,526 L1034,520 L1034,480 L1058,480 L1058,520 L1175,440 L1292,520 L1292,480 L1316,480 L1316,520 L1340,526 L1340,560 L1010,560 Z" fill="#56389f"/>
    <path d="M1000,524 L1090,410 L1180,436 L1270,410 L1360,524 L1310,534 L1175,468 L1040,534 Z" fill="url(#cas-roof)"/>
    <!-- tall towers -->
    <rect x="1060" y="370" width="92" height="300" fill="url(#cas-castle)"/>
    <path d="M1048,378 L1106,250 L1164,378 Z" fill="url(#cas-roof)"/>
    <line x1="1106" y1="250" x2="1106" y2="206" stroke="#ffe58f" stroke-width="7"/><path d="M1106,206 L1146,220 L1106,236 Z" fill="#ffe36b" stroke="#b57b2a" stroke-width="5"/>
    <rect x="1208" y="330" width="100" height="340" fill="url(#cas-castle)"/>
    <path d="M1196,338 L1258,198 L1320,338 Z" fill="url(#cas-roof)"/>
    <line x1="1258" y1="198" x2="1258" y2="152" stroke="#ffe58f" stroke-width="7"/><path d="M1258,152 L1300,166 L1258,184 Z" fill="#8ff0ff" stroke="#4b7fb8" stroke-width="5"/>
    <!-- gate -->
    <path d="M1142,810 L1142,690 Q1175,652 1208,690 L1208,810 Z" fill="#3a2478"/>
    <path d="M1152,810 L1152,696 Q1175,668 1198,696 L1198,810 Z" fill="#ffcf7a" opacity="0.85" stroke="none"/>
    <!-- small banners -->
    <path d="M958,600 L958,640 L984,630 L958,620 Z" fill="#ff9fd8" stroke-width="4"/>
    <path d="M1413,624 L1413,664 L1439,654 L1413,644 Z" fill="#8ff0ff" stroke-width="4"/>
  </g>
  ${windows.join('')}

  <!-- little distant tower left -->
  <g opacity="0.7" transform="translate(260 520)">
    <rect x="0" y="120" width="64" height="200" fill="#4e3a96" stroke="#2b1c62" stroke-width="6"/>
    <path d="M-10,128 L32,40 L74,128 Z" fill="#9a5ab0" stroke="#2b1c62" stroke-width="6"/>
    <rect x="22" y="170" width="14" height="22" rx="7" fill="#ffe58f"/>
    <rect x="-128" y="200" width="84" height="130" fill="#46348c" stroke="#2b1c62" stroke-width="6"/>
    <path d="M-140,206 L-86,136 L-32,206 Z" fill="#8a54ac" stroke="#2b1c62" stroke-width="6"/>
    <rect x="-94" y="240" width="14" height="22" rx="7" fill="#ffd0ec"/>
  </g>

  <!-- cloud sea / terrace -->
  <g>
    ${cloud(120, 860, 2.0, '#7e63c4', 0.96)}
    ${cloud(480, 900, 2.0, '#8a70d2', 0.96)}
    ${cloud(800, 900, 2.15, '#977ee0', 0.97)}
    ${cloud(1130, 890, 2.05, '#8d73d6', 0.96)}
    ${cloud(1480, 870, 2.1, '#7e63c4', 0.97)}
    ${cloud(160, 990, 2.3, '#5a43a0', 1)}
    ${cloud(640, 1000, 2.4, '#6149a8', 1)}
    ${cloud(1080, 1010, 2.3, '#5e46a4', 1)}
    ${cloud(1500, 1000, 2.2, '#57409c', 1)}
  </g>
  <!-- pine silhouettes bottom corners -->
  <g fill="#2a1d64">
    <path d="M40,1000 L40,900 L70,940 L70,860 L104,916 L104,840 L138,912 L138,884 L172,942 L172,1000 Z"/>
    <path d="M1470,1000 L1470,918 L1500,952 L1500,880 L1532,934 L1532,856 L1564,920 L1564,888 L1600,946 L1600,1000 Z"/>
  </g>
  ${fireflies}
  <ellipse cx="800" cy="780" rx="380" ry="96" fill="#c4a8ff" opacity="0.16" filter="url(#cas-soft)"/>
</svg>`;
}

const BUILDERS = { meadow: meadowSVG, lagoon: lagoonSVG, sky: skySVG, disco: discoSVG, castle: castleSVG };
const cache = {};
export function landSVG(land) {
  if (!cache[land]) cache[land] = BUILDERS[land] ? BUILDERS[land]() : '';
  return cache[land];
}

// =====================================================================
// ICONS (wish bubbles, land tiles, portal, hints)
// =====================================================================
export function iconSVG(name, opts = {}) {
  const c = opts.color || '#ff7fc8';
  const ink = '#54329c';
  switch (name) {
    case 'bubbles':
      return `<svg viewBox="0 0 120 120"><circle cx="48" cy="66" r="30" fill="rgba(255,255,255,.42)" stroke="#fff" stroke-width="6"/><path d="M32,60 Q36,46 50,44" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".9"/><circle cx="86" cy="38" r="18" fill="rgba(255,255,255,.4)" stroke="#fff" stroke-width="5"/><circle cx="80" cy="32" r="4" fill="#fff"/><circle cx="88" cy="88" r="13" fill="rgba(255,255,255,.4)" stroke="#fff" stroke-width="5"/><path d="${starPath(26, 28, 11, 4.5)}" fill="#fff"/></svg>`;
    case 'rainbow':
      return `<svg viewBox="0 0 120 120" fill="none" stroke-linecap="round"><path d="M16,88 A46,46 0 0 1 104,88" stroke="#ff6fa5" stroke-width="10"/><path d="M25,88 A37,37 0 0 1 95,88" stroke="#ffb14f" stroke-width="10"/><path d="M34,88 A28,28 0 0 1 86,88" stroke="#ffe45c" stroke-width="10"/><path d="M43,88 A19,19 0 0 1 77,88" stroke="#6fdc98" stroke-width="10"/><path d="M52,88 A10,10 0 0 1 68,88" stroke="#65c8ff" stroke-width="10"/><circle cx="20" cy="92" r="13" fill="#fff"/><circle cx="100" cy="92" r="13" fill="#fff"/><path d="${starPath(94, 24, 12, 5)}" fill="#fff"/></svg>`;
    case 'toot':
      return `<svg viewBox="0 0 120 120"><path d="M26,74 C26,52 44,38 64,40 C84,42 96,58 92,76 C90,88 78,92 68,86 C62,96 44,100 32,90 C26,85 25,80 26,74 Z" fill="#eaffd6" stroke="#fff" stroke-width="6"/><path d="M38,68 Q50,56 64,62 Q76,68 72,78 Q62,86 50,80 Q40,78 38,68 Z" fill="#a6ef7e"/><path d="M14,62 Q6,58 8,50 M20,44 Q12,36 18,28 M42,26 Q44,16 54,16" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="98" cy="34" r="8" fill="#fff" opacity=".9"/><circle cx="82" cy="22" r="5" fill="#fff" opacity=".85"/></svg>`;
    case 'splash':
      return `<svg viewBox="0 0 120 120"><path d="M60,16 C74,38 92,54 92,76 C92,94 78,106 60,106 C42,106 28,94 28,76 C28,54 46,38 60,16 Z" fill="#d6f6ff" stroke="#fff" stroke-width="6"/><path d="M46,74 Q50,58 62,56" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><circle cx="24" cy="34" r="8" fill="#fff" opacity=".85"/><circle cx="98" cy="44" r="6" fill="#fff" opacity=".85"/></svg>`;
    case 'trumpet':
      return `<svg viewBox="0 0 120 120"><path d="M16,54 L58,44 L58,76 L16,66 Z" fill="#ffe27a" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M58,44 C72,32 88,30 104,38 C94,48 94,72 104,82 C88,90 72,88 58,76 Z" fill="#ffd15c" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><rect x="24" y="46" width="10" height="28" rx="5" fill="#fff" opacity=".85"/><path d="M14,40 Q8,34 10,26 M24,32 Q20,24 24,16" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="100" cy="24" r="7" fill="#fff" opacity=".8"/></svg>`;
    case 'bigbubble':
      return `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="42" fill="rgba(255,255,255,.32)" stroke="#fff" stroke-width="7"/><path d="M32,56 Q36,34 58,28" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round"/><path d="M100,72 Q108,82 104,94" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="${starPath(82, 86, 12, 5)}" fill="#fff"/></svg>`;
    case 'stars':
    case 'starwish':
      return `<svg viewBox="0 0 120 120"><path d="${starPath(56, 62, 40, 18)}" fill="#fff6b0" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M90,24 L106,10 M94,36 Q102,30 110,32" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><circle cx="26" cy="30" r="8" fill="#fff" opacity=".9"/><circle cx="100" cy="86" r="6" fill="#fff" opacity=".85"/></svg>`;
    case 'cloud':
      return `<svg viewBox="0 0 120 120"><path d="M30,82 C10,82 8,58 28,54 C28,34 56,28 66,46 C80,34 104,46 100,64 C114,66 114,84 96,84 Z" fill="#f2fbff" stroke="#fff" stroke-width="6" stroke-linejoin="round"/><path d="M36,96 Q26,104 18,100 M62,98 Q62,108 54,110 M88,96 Q98,104 106,98" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="${starPath(92, 24, 12, 5)}" fill="#fff"/></svg>`;
    case 'slide':
      return `<svg viewBox="0 0 120 120" fill="none" stroke-linecap="round"><path d="M22,30 C22,30 44,26 48,48 C52,72 68,88 98,92" stroke="#ff6fa5" stroke-width="11"/><path d="M22,42 C30,36 44,40 48,52 C54,74 70,90 98,102" stroke="#ffb14f" stroke-width="9"/><path d="M24,54 C34,48 46,54 50,60 C58,78 72,94 98,110" stroke="#ffe45c" stroke-width="8"/><path d="M20,26 Q44,14 62,26 Q80,38 96,28" stroke="#fff" stroke-width="6"/><path d="${starPath(86, 40, 12, 5)}" fill="#fff" stroke="none"/></svg>`;
    case 'dance':
      return `<svg viewBox="0 0 120 120"><path d="M46,80 L46,32 L92,22 L92,70" fill="none" stroke="#fff" stroke-width="10" stroke-linejoin="round"/><ellipse cx="34" cy="82" rx="17" ry="13" fill="#fff" transform="rotate(-18 34 82)"/><ellipse cx="80" cy="72" rx="17" ry="13" fill="#fff" transform="rotate(-18 80 72)"/><path d="M22,28 q6,-10 14,-6 M96,88 q8,2 8,12" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="${starPath(26, 58, 11, 5)}" fill="#fff"/></svg>`;
    case 'parade':
      return `<svg viewBox="0 0 120 120"><path d="M30,52 L46,18 L48,50 Z" fill="#ffd15c" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M26,76 C24,50 42,42 58,46 C74,50 78,66 72,82 C66,96 34,98 26,76 Z" fill="#fff" stroke="#fff" stroke-width="5"/><circle cx="50" cy="64" r="4" fill="${ink}"/><circle cx="68" cy="64" r="4" fill="${ink}"/><path d="M50,80 Q60,88 70,78" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/><path d="M58,44 C68,28 88,26 92,44 C94,56 84,64 76,60" fill="none" stroke="#ff8fd0" stroke-width="9" stroke-linecap="round"/><path d="M84,76 L102,24 L108,80 Z" fill="#ffe27a" stroke="#fff" stroke-width="5" stroke-linejoin="round"/><path d="M86,42 Q98,38 104,42" fill="none" stroke="#fff" stroke-width="5"/><circle cx="22" cy="94" r="8" fill="#fff" opacity=".8"/></svg>`;
    case 'dream':
      return `<svg viewBox="0 0 120 120"><circle cx="58" cy="62" r="40" fill="rgba(255,255,255,.36)" stroke="#fff" stroke-width="7"/><path d="M42,44 Q48,34 62,32" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="${starPath(72, 70, 18, 8)}" fill="#fff"/><path d="${heartPath(40, 76, 9)}" fill="#ffd0ec"/><path d="${heartPath(86, 30, 7)}" fill="#fff" opacity=".85"/><circle cx="94" cy="92" r="6" fill="#fff" opacity=".85"/></svg>`;
    case 'portal':
      return `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="44" fill="rgba(255,255,255,.35)" stroke="#fff" stroke-width="7"/><path d="M60,22 C86,22 102,44 96,68 C92,88 72,100 52,94 C34,88 24,68 32,50 C38,34 58,28 72,38 C84,46 86,64 74,74 C64,82 50,76 48,64 C46,56 54,50 62,52" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round"/><path d="${starPath(94, 26, 12, 5)}" fill="#fff"/><circle cx="24" cy="36" r="5" fill="#fff" opacity=".9"/></svg>`;
    default:
      return `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="40" fill="#fff" opacity=".8"/></svg>`;
  }
}

export function landIconSVG(land) {
  switch (land) {
    case 'meadow':
      return `<svg viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="#bfeaff"/><circle cx="86" cy="34" r="16" fill="#fff0a0"/><path d="M0,86 C24,68 44,72 60,84 C78,70 98,70 120,82 L120,120 L0,120 Z" fill="#8fe6b6"/><path d="M0,98 C30,86 60,96 84,100 C96,102 108,98 120,94 L120,120 L0,120 Z" fill="#65d6a2"/><g transform="translate(60 62)">${daisy(0, 0, 1.9, '#fff', '#ffd84f', '#7a56c8')}</g><path d="${starPath(26, 32, 9, 4)}" fill="#fff"/></svg>`;
    case 'lagoon':
      return `<svg viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="#8fdcff"/><circle cx="84" cy="36" r="16" fill="#fff0a8"/><rect y="62" width="120" height="58" fill="#2fc4d8"/><path d="M0,62 C24,56 40,68 60,62 C80,56 100,68 120,62 L120,76 L0,76 Z" fill="#aef7ea"/><path d="M14,86 q14,-10 28,0 t28,0 t28,0" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/><circle cx="48" cy="44" r="9" fill="rgba(255,255,255,.45)" stroke="#fff" stroke-width="4"/><circle cx="68" cy="24" r="6" fill="rgba(255,255,255,.45)" stroke="#fff" stroke-width="3.5"/></svg>`;
    case 'sky':
      return `<svg viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="#a9b8ff"/><g fill="none" stroke-linecap="round"><path d="M14,86 A50,50 0 0 1 106,86" stroke="#ff8fc4" stroke-width="10"/><path d="M25,86 A39,39 0 0 1 95,86" stroke="#ffe06b" stroke-width="10"/><path d="M36,86 A28,28 0 0 1 84,86" stroke="#8fe6b8" stroke-width="10"/><path d="M47,86 A17,17 0 0 1 73,86" stroke="#78d8ff" stroke-width="10"/></g><circle cx="26" cy="88" r="15" fill="#fff"/><circle cx="96" cy="88" r="15" fill="#fff"/><path d="${starPath(92, 26, 11, 5)}" fill="#fff"/></svg>`;
    case 'disco':
      return `<svg viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="#3a1878"/><line x1="60" y1="0" x2="60" y2="24" stroke="#e6d8ff" stroke-width="5"/><circle cx="60" cy="58" r="34" fill="#bda5ff" stroke="#efe4ff" stroke-width="5"/><ellipse cx="60" cy="46" rx="30" ry="6" fill="none" stroke="#5a3fae" stroke-width="3" opacity=".5"/><ellipse cx="60" cy="68" rx="31" ry="7" fill="none" stroke="#5a3fae" stroke-width="3" opacity=".5"/><ellipse cx="60" cy="58" rx="16" ry="33" fill="none" stroke="#5a3fae" stroke-width="3" opacity=".5"/><ellipse cx="48" cy="44" rx="8" ry="5" fill="#fff" opacity=".85" transform="rotate(-25 48 44)"/><path d="${starPath(96, 26, 10, 4.5)}" fill="#ffe36b"/><path d="${starPath(22, 92, 9, 4)}" fill="#8ff0ff"/><path d="${starPath(98, 96, 8, 3.5)}" fill="#ff8fd8"/></svg>`;
    case 'castle':
      return `<svg viewBox="0 0 120 120"><rect width="120" height="120" rx="60" fill="#2a1a6e"/><path d="M74,24 A22,22 0 1 0 98,52 A17,17 0 0 1 74,24 Z" fill="#fff0a8"/><g transform="translate(56 60)"><rect x="-34" y="-8" width="68" height="50" fill="#7a5cd0" stroke="#b9a0ff" stroke-width="4"/><rect x="-16" y="-40" width="32" height="84" fill="#8f73e0" stroke="#b9a0ff" stroke-width="4"/><path d="M-24,-40 L0,-72 L24,-40 Z" fill="#ff9fd8" stroke="#ffd0f0" stroke-width="3"/><path d="M-40,-8 L-26,-34 L-12,-8 Z" fill="#ff9fd8"/><path d="M12,-8 L26,-34 L40,-8 Z" fill="#ff9fd8"/><rect x="-7" y="-22" width="14" height="22" rx="7" fill="#ffe58f"/><rect x="-28" y="12" width="10" height="15" rx="5" fill="#ffe58f"/><rect x="18" y="12" width="10" height="15" rx="5" fill="#ffd0ec"/></g><path d="${starPath(26, 32, 9, 4)}" fill="#fff"/><ellipse cx="60" cy="104" rx="42" ry="12" fill="#7a5cd0"/></svg>`;
    default:
      return `<svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="#ffd0ec"/></svg>`;
  }
}

export const SCENE_BUILDERS = BUILDERS;
