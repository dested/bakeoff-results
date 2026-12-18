// Procedural canvas art for the arena: court floor, league logo, LED ads, scoreboard, shot clock, fan signs.
import type { TeamDef } from '../../sim/types';
import {
  COURT_HALF_L, COURT_HALF_W, KEY_HALF_W, FT_LINE_DIST, CENTER_CIRCLE_R, THREE_R, THREE_CORNER_Z, HOOP_X,
} from '../../sim/constants';
import { FLOOR } from './layout';
import { rng, css, luma, ctx2d, fitText, FONT, FONT_COND, hexRgb } from './util';

// ---------------------------------------------------------------------------------------------
// Team colour helpers
// ---------------------------------------------------------------------------------------------
export function apronColors(t: TeamDef): { apron: string; text: string; trim: string } {
  const p = t.colors.primary, s = t.colors.secondary;
  const useSec = luma(s) < luma(p);
  const base = useSec ? s : p;
  const k = Math.min(1, 0.2 / Math.max(luma(base), 0.01));
  const apron = css(base, k);
  let textHex = useSec ? p : s;
  if (Math.abs(luma(textHex) - luma(base) * k) < 0.3) textHex = '#ffffff';
  const trim = t.colors.accent;
  return { apron, text: textHex, trim };
}

// ---------------------------------------------------------------------------------------------
// League logo: "OBL" / OVERDRIVE badge
// ---------------------------------------------------------------------------------------------
export function drawLeagueLogo(g: CanvasRenderingContext2D, cx: number, cy: number, R: number, alpha = 1) {
  g.save();
  g.globalAlpha = alpha;
  g.translate(cx, cy);
  // outer ring
  g.beginPath(); g.arc(0, 0, R, 0, Math.PI * 2);
  g.fillStyle = '#0d1640'; g.fill();
  g.lineWidth = R * 0.05; g.strokeStyle = '#ffb81c'; g.stroke();
  g.beginPath(); g.arc(0, 0, R * 0.9, 0, Math.PI * 2);
  g.lineWidth = R * 0.018; g.strokeStyle = '#ffffff'; g.stroke();
  // basketball
  const br = R * 0.56;
  const grad = g.createRadialGradient(-br * 0.3, -br * 0.3, br * 0.1, 0, 0, br);
  grad.addColorStop(0, '#ff9a3c'); grad.addColorStop(1, '#d4520c');
  g.beginPath(); g.arc(0, 0, br, 0, Math.PI * 2); g.fillStyle = grad; g.fill();
  g.lineWidth = br * 0.05; g.strokeStyle = '#1b0f08';
  g.stroke();
  g.beginPath(); g.moveTo(-br, 0); g.lineTo(br, 0); g.stroke();
  g.beginPath(); g.moveTo(0, -br); g.lineTo(0, br); g.stroke();
  g.beginPath(); g.ellipse(-br * 0.95, 0, br * 0.55, br * 0.85, 0, -Math.PI / 2, Math.PI / 2); g.stroke();
  g.beginPath(); g.ellipse(br * 0.95, 0, br * 0.55, br * 0.85, 0, Math.PI / 2, Math.PI * 1.5); g.stroke();
  // lightning bolt
  g.beginPath();
  const b = br * 1.05;
  g.moveTo(0.18 * b, -1.0 * b); g.lineTo(-0.42 * b, 0.12 * b); g.lineTo(-0.04 * b, 0.12 * b);
  g.lineTo(-0.22 * b, 1.0 * b); g.lineTo(0.46 * b, -0.18 * b); g.lineTo(0.06 * b, -0.18 * b); g.closePath();
  g.fillStyle = '#fff23a'; g.fill();
  g.lineWidth = br * 0.05; g.strokeStyle = '#0d1640'; g.stroke();
  // OBL letters
  fitText(g, 'OBL', 0, R * 0.04, R * 1.5, `italic 900 ${Math.round(R * 0.62)}px ${FONT}`, '#ffffff', '#0d1640', R * 0.1, -0.18);
  // arc texts
  arcText(g, 'OVERDRIVE', R * 0.74, -Math.PI / 2, R * 0.2, '#ffffff', true);
  arcText(g, 'BASKETBALL LEAGUE', R * 0.74, Math.PI / 2, R * 0.11, '#ffb81c', false);
  g.restore();
}

function arcText(g: CanvasRenderingContext2D, text: string, r: number, mid: number, size: number, color: string, top: boolean) {
  g.save();
  g.font = `900 ${Math.round(size)}px ${FONT}`;
  g.fillStyle = color;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const widths = [...text].map(ch => g.measureText(ch).width * 1.05);
  const total = widths.reduce((a, b) => a + b, 0);
  let ang = mid + (top ? -1 : 1) * (total / r) / 2;
  for (let i = 0; i < text.length; i++) {
    const w = widths[i];
    const a = ang + (top ? 1 : -1) * (w / r) / 2;
    g.save();
    g.translate(Math.cos(a) * r, Math.sin(a) * r);
    g.rotate(a + (top ? Math.PI / 2 : -Math.PI / 2));
    g.fillText(text[i], 0, 0);
    g.restore();
    ang += (top ? 1 : -1) * w / r;
  }
  g.restore();
}

// ---------------------------------------------------------------------------------------------
// Court floor
// ---------------------------------------------------------------------------------------------
export const FLOOR_TEX_W = 4096;
export const FLOOR_TEX_H = Math.round(4096 * FLOOR.H / FLOOR.W);

let woodCache: HTMLCanvasElement | null = null;

function paintWood(W: number, H: number): HTMLCanvasElement {
  if (woodCache && woodCache.width === W && woodCache.height === H) return woodCache;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = ctx2d(c);
  const R = rng(7);
  const plank = 7; // px (~5.6 cm)
  for (let y = 0; y < H; y += plank) {
    let x = -R() * 320;
    while (x < W) {
      const len = 140 + R() * 300;
      const l = 59 + (R() - 0.5) * 9 + (R() < 0.08 ? -5 : 0);
      const hu = 31 + (R() - 0.5) * 6;
      const sa = 54 + (R() - 0.5) * 14;
      g.fillStyle = `hsl(${hu.toFixed(1)},${sa.toFixed(1)}%,${l.toFixed(1)}%)`;
      g.fillRect(x, y, len, plank);
      // grain streaks along the board
      const n = 2 + Math.floor(R() * 4);
      for (let k = 0; k < n; k++) {
        const dark = R() < 0.6;
        g.fillStyle = dark ? `rgba(110,62,25,${(0.05 + R() * 0.12).toFixed(3)})` : `rgba(255,225,170,${(0.04 + R() * 0.08).toFixed(3)})`;
        const gx = x + R() * len * 0.4;
        g.fillRect(gx, y + Math.floor(R() * plank), len * (0.3 + R() * 0.7), 1);
      }
      // occasional tiny knot / mineral streak
      if (R() < 0.05) {
        g.fillStyle = 'rgba(90,50,20,0.25)';
        g.fillRect(x + R() * len, y + 1, 6 + R() * 18, plank - 2);
      }
      // butt joint
      g.fillStyle = 'rgba(55,30,12,0.45)';
      g.fillRect(Math.floor(x), y, 1, plank);
      x += len;
    }
    g.fillStyle = 'rgba(70,38,14,0.28)';
    g.fillRect(0, y, W, 1);
  }
  // broad, low-frequency tone variation (sanded panels / lighting irregularities)
  for (let i = 0; i < 40; i++) {
    const cx = R() * W, cy = R() * H, rr = 200 + R() * 600;
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, rr);
    const a = (0.03 + R() * 0.04).toFixed(3);
    gr.addColorStop(0, R() < 0.5 ? `rgba(255,230,190,${a})` : `rgba(120,60,20,${a})`);
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr;
    g.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
  }
  woodCache = c;
  return c;
}

/** Paint the whole floor (wood, aprons, paint, logos, wordmarks). Court lines are drawn analytically in the shader. */
export function paintFloor(c: HTMLCanvasElement, home: TeamDef, away: TeamDef) {
  const W = c.width, H = c.height;
  const g = ctx2d(c);
  const S = W / FLOOR.W;
  const X = (x: number) => (x + FLOOR.W / 2) * S;
  const Z = (z: number) => (z + FLOOR.H / 2) * S;
  const L = COURT_HALF_L, CW = COURT_HALF_W;

  g.drawImage(paintWood(W, H), 0, 0);

  const ha = apronColors(home), aa = apronColors(away);

  // --- stain inside the three-point arcs (two-tone floor)
  for (const s of [-1, 1]) {
    const hx = s * HOOP_X;
    const th = Math.asin(THREE_CORNER_Z / THREE_R);
    const xArc = hx - s * Math.cos(th) * THREE_R;
    g.beginPath();
    g.moveTo(X(s * L), Z(-THREE_CORNER_Z));
    g.lineTo(X(xArc), Z(-THREE_CORNER_Z));
    // arc around the hoop, through the side facing the centre
    const a0 = s > 0 ? Math.PI + th : -th;
    const a1 = s > 0 ? Math.PI - th : th;
    g.arc(X(hx), Z(0), THREE_R * S, a0, a1, s > 0);
    g.lineTo(X(s * L), Z(THREE_CORNER_Z));
    g.closePath();
    g.fillStyle = 'rgba(120,55,15,0.16)';
    g.fill();
  }

  // --- aprons
  g.save();
  g.globalAlpha = 0.93;
  g.fillStyle = ha.apron;
  g.beginPath(); g.rect(0, 0, W, H); g.rect(X(-L), Z(-CW), 2 * L * S, 2 * CW * S); g.fill('evenodd');
  // baseline aprons in each team's colours
  g.fillStyle = ha.apron; g.fillRect(0, Z(-CW), X(-L), 2 * CW * S);
  g.fillStyle = aa.apron; g.fillRect(X(L), Z(-CW), W - X(L), 2 * CW * S);
  g.restore();
  // pinstripes: accent trim around the outer edge of the apron
  g.save();
  g.globalAlpha = 0.85;
  const inset = 0.35 * S, sw = 0.06 * S;
  g.strokeStyle = css(home.colors.accent);
  g.lineWidth = sw;
  g.strokeRect(inset, inset, W - 2 * inset, H - 2 * inset);
  g.restore();

  // --- keys (home primary, darkened)
  g.save();
  g.globalAlpha = 0.9;
  // very light primaries (e.g. white jerseys) would paint a washed-out grey key: use the secondary colour instead
  const keyBase = luma(home.colors.primary) > 0.75 ? home.colors.secondary : home.colors.primary;
  g.fillStyle = css(keyBase, 0.8);
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? L - FT_LINE_DIST : -L;
    g.fillRect(X(x0), Z(-KEY_HALF_W), FT_LINE_DIST * S, 2 * KEY_HALF_W * S);
  }
  g.restore();

  // --- centre circle + league logo
  g.save();
  g.globalAlpha = 0.92;
  g.beginPath(); g.arc(X(0), Z(0), CENTER_CIRCLE_R * S, 0, Math.PI * 2);
  g.fillStyle = ha.apron; g.fill();
  g.restore();
  drawLeagueLogo(g, X(0), Z(0), (CENTER_CIRCLE_R - 0.12) * S, 0.95);

  // --- baseline wordmarks (city small + name big), reading from the court towards that baseline
  const baseline = (t: TeamDef, s: number, cols: { apron: string; text: string; trim: string }) => {
    g.save();
    g.translate(X(s * (L + 1.08)), Z(0));
    g.rotate(s < 0 ? -Math.PI / 2 : Math.PI / 2);
    g.globalAlpha = 0.95;
    const txt = css(cols.text);
    fitText(g, t.city.toUpperCase(), 0, -0.6 * S, 9 * S, `italic 900 ${Math.round(0.5 * S)}px ${FONT}`, txt, null, 0, -0.15);
    fitText(g, t.name.toUpperCase(), 0, 0.22 * S, 13 * S, `italic 900 ${Math.round(1.05 * S)}px ${FONT}`,
      txt, css(cols.trim), 0.07 * S, -0.15);
    g.restore();
  };
  baseline(home, -1, ha);
  baseline(away, 1, aa);

  // --- sideline aprons: league name far side, home wordmark near side (upright for the broadcast camera)
  g.save();
  g.globalAlpha = 0.9;
  const htxt = css(ha.text);
  fitText(g, 'OVERDRIVE BASKETBALL LEAGUE', X(0), Z(-CW - 0.78), 11 * S, `italic 900 ${Math.round(0.55 * S)}px ${FONT}`, htxt, null, 0, -0.15);
  fitText(g, home.name.toUpperCase(), X(0), Z(CW + 0.9), 10 * S, `italic 900 ${Math.round(0.95 * S)}px ${FONT}`, htxt, css(home.colors.accent), 0.06 * S, -0.15);
  for (const s of [-1, 1]) {
    fitText(g, 'RIMSHAKERS', X(s * 10.2), Z(-CW - 0.78), 5 * S, `italic 900 ${Math.round(0.45 * S)}px ${FONT}`, css(ha.text, 1, 0.85), null, 0, -0.15);
    drawLeagueLogo(g, X(s * 10.5), Z(CW + 0.95), 0.62 * S, 0.9);
  }
  g.restore();
}

// ---------------------------------------------------------------------------------------------
// Seven-segment digits
// ---------------------------------------------------------------------------------------------
const SEGS: Record<string, number> = {
  '0': 0x3f, '1': 0x06, '2': 0x5b, '3': 0x4f, '4': 0x66, '5': 0x6d, '6': 0x7d, '7': 0x07, '8': 0x7f, '9': 0x6f,
  '-': 0x40, ' ': 0,
};

function segPoly(g: CanvasRenderingContext2D, horiz: boolean, x0: number, y0: number, len: number, t: number) {
  const h = t / 2;
  g.beginPath();
  if (horiz) {
    g.moveTo(x0, y0); g.lineTo(x0 + h, y0 - h); g.lineTo(x0 + len - h, y0 - h);
    g.lineTo(x0 + len, y0); g.lineTo(x0 + len - h, y0 + h); g.lineTo(x0 + h, y0 + h);
  } else {
    g.moveTo(x0, y0); g.lineTo(x0 + h, y0 + h); g.lineTo(x0 + h, y0 + len - h);
    g.lineTo(x0, y0 + len); g.lineTo(x0 - h, y0 + len - h); g.lineTo(x0 - h, y0 + h);
  }
  g.closePath();
  g.fill();
}

/** Draw one 7-seg digit with its top-left at (x, y). */
export function seg7(g: CanvasRenderingContext2D, ch: string, x: number, y: number, w: number, h: number, on: string, off: string | null) {
  const bits = SEGS[ch] ?? 0;
  const t = w * 0.2, gap = t * 0.18;
  const hh = h / 2;
  const segs: [boolean, number, number, number][] = [
    [true, x + gap, y, w - 2 * gap],            // a
    [false, x + w, y + gap, hh - 2 * gap],      // b
    [false, x + w, y + hh + gap, hh - 2 * gap], // c
    [true, x + gap, y + h, w - 2 * gap],        // d
    [false, x, y + hh + gap, hh - 2 * gap],     // e
    [false, x, y + gap, hh - 2 * gap],          // f
    [true, x + gap, y + hh, w - 2 * gap],       // g
  ];
  for (let i = 0; i < 7; i++) {
    const lit = (bits >> i) & 1;
    if (!lit && !off) continue;
    g.fillStyle = lit ? on : (off as string);
    const sgm = segs[i];
    segPoly(g, sgm[0], sgm[1], sgm[2], sgm[3], t);
  }
}

/** Draw a string of 7-seg chars (digits, ':', '.', ' '), centred at cx, top at y. Returns width. */
export function segString(g: CanvasRenderingContext2D, str: string, cx: number, y: number, w: number, h: number,
  on: string, off: string | null, skew = -0.08) {
  const adv = w * 1.45, narrow = w * 0.55;
  let total = 0;
  for (const ch of str) total += (ch === ':' || ch === '.') ? narrow : adv;
  total -= adv - w;
  g.save();
  g.translate(cx, y);
  g.transform(1, 0, skew, 1, 0, 0);
  let x = -total / 2;
  const t = w * 0.2;
  for (const ch of str) {
    if (ch === ':') {
      g.fillStyle = on;
      g.fillRect(x + narrow / 2 - t / 2 - w * 0.2, h * 0.27, t, t);
      g.fillRect(x + narrow / 2 - t / 2 - w * 0.2, h * 0.67, t, t);
      x += narrow;
    } else if (ch === '.') {
      g.fillStyle = on;
      g.fillRect(x + narrow / 2 - t / 2 - w * 0.2, h - t / 2, t, t);
      x += narrow;
    } else {
      seg7(g, ch, x, 0, w, h, on, off);
      x += adv;
    }
  }
  g.restore();
  return total;
}

// ---------------------------------------------------------------------------------------------
// Shot clock face (256 x 128)
// ---------------------------------------------------------------------------------------------
export function paintShotClock(c: HTMLCanvasElement, text: string) {
  const g = ctx2d(c);
  const W = c.width, H = c.height;
  g.fillStyle = '#050505'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#1d1d1d'; g.lineWidth = 6; g.strokeRect(3, 3, W - 6, H - 6);
  const digits = text.length ? text : '  ';
  segString(g, digits, W / 2 + 4, H * 0.14, W * 0.24, H * 0.7, '#ff2414', 'rgba(70,10,6,0.9)', -0.06);
}

// ---------------------------------------------------------------------------------------------
// Scoreboard / jumbotron face (1024 x 576)
// ---------------------------------------------------------------------------------------------
export interface BoardInfo { homeAbbr: string; awayAbbr: string; homeScore: number; awayScore: number; period: string; clock: string; }

function ledMask(g: CanvasRenderingContext2D, W: number, H: number, pitch = 4, a = 0.32) {
  g.save();
  g.fillStyle = `rgba(0,0,0,${a})`;
  for (let x = 0; x < W; x += pitch) g.fillRect(x, 0, 1, H);
  for (let y = 0; y < H; y += pitch) g.fillRect(0, y, W, 1);
  g.restore();
}

export function paintScoreboard(c: HTMLCanvasElement, info: BoardInfo, home: TeamDef, away: TeamDef) {
  const g = ctx2d(c);
  const W = c.width, H = c.height;
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0a0f22'); bg.addColorStop(1, '#04060c');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // header
  const hg = g.createLinearGradient(0, 0, W, 0);
  hg.addColorStop(0, '#1b2a8a'); hg.addColorStop(0.5, '#6a1bb0'); hg.addColorStop(1, '#1b2a8a');
  g.fillStyle = hg; g.fillRect(0, 0, W, 74);
  g.fillStyle = '#ffb81c'; g.fillRect(0, 74, W, 5);
  fitText(g, 'OVERDRIVE BASKETBALL LEAGUE', W / 2, 39, W - 200, `italic 900 44px ${FONT}`, '#ffffff', '#0d1640', 6, -0.15);
  drawLeagueLogo(g, 48, 39, 32);
  drawLeagueLogo(g, W - 48, 39, 32);

  const panel = (t: TeamDef, abbr: string, score: number, x0: number) => {
    const pw = 360;
    g.fillStyle = css(t.colors.primary);
    g.fillRect(x0, 96, pw, 86);
    g.fillStyle = css(t.colors.secondary);
    g.fillRect(x0, 182, pw, 6);
    const txt = luma(t.colors.primary) > 0.55 ? '#0b0b0b' : '#ffffff';
    fitText(g, abbr.toUpperCase(), x0 + pw / 2, 141, pw - 30, `italic 900 72px ${FONT}`, txt, null, 0, -0.15);
    g.fillStyle = '#000000'; g.fillRect(x0, 196, pw, 222);
    g.strokeStyle = '#26304a'; g.lineWidth = 4; g.strokeRect(x0 + 2, 198, pw - 4, 218);
    segString(g, String(Math.max(0, Math.min(999, score | 0))), x0 + pw / 2, 220, 82, 176, '#ffb21a', 'rgba(60,35,6,0.85)');
  };
  panel(home, info.homeAbbr, info.homeScore, 20);
  panel(away, info.awayAbbr, info.awayScore, W - 380);

  // centre column: period
  fitText(g, 'PERIOD', W / 2, 112, 200, `900 26px ${FONT}`, '#9fb3ff');
  g.fillStyle = '#000'; g.fillRect(W / 2 - 100, 132, 200, 96);
  fitText(g, info.period.toUpperCase(), W / 2, 182, 180, `italic 900 70px ${FONT_COND}`, '#41ff7a');
  // game clock
  fitText(g, 'GAME CLOCK', W / 2, 262, 260, `900 24px ${FONT}`, '#9fb3ff');
  g.fillStyle = '#000'; g.fillRect(W / 2 - 230, 432 - 150, 460, 150);
  segString(g, info.clock, W / 2, 300, 58, 118, '#ff3020', 'rgba(70,12,8,0.85)');
  // bottom bar: cities
  g.fillStyle = '#0b1230'; g.fillRect(0, 456, W, H - 456);
  g.fillStyle = '#ffb81c'; g.fillRect(0, 452, W, 4);
  fitText(g, home.city.toUpperCase() + ' ' + home.name.toUpperCase(), 210, 500, 380, `italic 900 34px ${FONT}`, css(home.colors.primary, 1.2), null, 0, -0.15);
  fitText(g, away.city.toUpperCase() + ' ' + away.name.toUpperCase(), W - 210, 500, 380, `italic 900 34px ${FONT}`, css(away.colors.primary, 1.2), null, 0, -0.15);
  fitText(g, 'VS', W / 2, 500, 120, `italic 900 40px ${FONT}`, '#ffffff');
  fitText(g, 'TURBO COLA  ·  VOLT-O-MATIC  ·  HYPERWAVE ARCADE', W / 2, 548, W - 80, `900 22px ${FONT}`, '#7f8fc8');
  ledMask(g, W, H);
}

/** Alternate jumbotron face shown when the crowd is going wild. */
export function paintHype(c: HTMLCanvasElement, home: TeamDef, frame: number) {
  const g = ctx2d(c);
  const W = c.width, H = c.height;
  const p = home.colors.primary, s = home.colors.secondary;
  const bg = g.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W * 0.7);
  bg.addColorStop(0, frame ? css(p, 1.0) : '#ffffff');
  bg.addColorStop(0.5, frame ? css(p, 0.6) : css(p, 0.9));
  bg.addColorStop(1, '#05030a');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // sunburst rays
  g.save(); g.translate(W / 2, H / 2);
  for (let i = 0; i < 24; i++) {
    g.rotate(Math.PI / 12);
    g.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(W, -60); g.lineTo(W, 60); g.closePath(); g.fill();
  }
  g.restore();
  const tx = luma(p) > 0.6 ? '#101010' : '#ffffff';
  const st = luma(s) > 0.6 && luma(p) > 0.6 ? '#101010' : css(s);
  fitText(g, frame ? 'MAKE SOME' : 'GET', W / 2, 150, W - 120, `italic 900 120px ${FONT}`, tx, st, 14, -0.18);
  fitText(g, frame ? 'NOISE!' : 'LOUD!', W / 2, 300, W - 80, `italic 900 190px ${FONT}`, '#fff23a', '#101010', 16, -0.18);
  fitText(g, home.name.toUpperCase(), W / 2, 470, W - 200, `italic 900 90px ${FONT}`, tx, st, 12, -0.18);
  ledMask(g, W, H, 4, 0.28);
}

// ---------------------------------------------------------------------------------------------
// LED ad strip (2048 x 512 = 4 rows of 4 slots; rows 0-1 ads, rows 2-3 crowd hype)
// ---------------------------------------------------------------------------------------------
export function paintAds(c: HTMLCanvasElement, home: TeamDef, away: TeamDef) {
  const g = ctx2d(c);
  const W = c.width, H = c.height;
  const sw = W / 4, sh = H / 4;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  const slot = (col: number, row: number, draw: (x: number, y: number, w: number, h: number) => void) => {
    g.save();
    const x = col * sw, y = row * sh;
    g.beginPath(); g.rect(x, y + 3, sw, sh - 6); g.clip();
    draw(x, y + 3, sw, sh - 6);
    g.restore();
  };
  const f = (px: number) => `italic 900 ${px}px ${FONT}`;
  const stripes = (x: number, y: number, w: number, h: number, col: string, n: number) => {
    g.fillStyle = col;
    for (let i = 0; i < n; i++) {
      g.beginPath(); const sx = x + (i / n) * w * 1.3 - w * 0.15;
      g.moveTo(sx, y + h); g.lineTo(sx + h * 0.5, y); g.lineTo(sx + h * 0.5 + 10, y); g.lineTo(sx + 10, y + h); g.fill();
    }
  };
  const bolt = (x: number, y: number, s: number, col: string) => {
    g.fillStyle = col; g.beginPath();
    g.moveTo(x + 0.2 * s, y); g.lineTo(x - 0.3 * s, y + 0.55 * s); g.lineTo(x, y + 0.55 * s);
    g.lineTo(x - 0.2 * s, y + s); g.lineTo(x + 0.35 * s, y + 0.4 * s); g.lineTo(x + 0.05 * s, y + 0.4 * s); g.closePath(); g.fill();
  };
  // row 0
  slot(0, 0, (x, y, w, h) => {
    g.fillStyle = '#d4101c'; g.fillRect(x, y, w, h);
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(x, y + h * 0.78);
    g.bezierCurveTo(x + w * 0.3, y + h * 0.55, x + w * 0.6, y + h * 1.0, x + w, y + h * 0.7); g.lineTo(x + w, y + h); g.lineTo(x, y + h); g.fill();
    fitText(g, 'TURBO COLA', x + w / 2, y + h * 0.42, w - 40, f(78), '#ffffff', '#7a0008', 8, -0.2);
  });
  slot(1, 0, (x, y, w, h) => {
    g.fillStyle = '#0c0c0c'; g.fillRect(x, y, w, h);
    stripes(x, y, w, h, 'rgba(255,230,0,0.18)', 7);
    bolt(x + 40, y + 12, h - 24, '#ffe600'); bolt(x + w - 40, y + 12, h - 24, '#ffe600');
    fitText(g, 'VOLT-O-MATIC', x + w / 2, y + h / 2, w - 130, f(66), '#ffe600', '#000', 6, -0.2);
  });
  slot(2, 0, (x, y, w, h) => {
    const gr = g.createLinearGradient(x, y, x, y + h); gr.addColorStop(0, '#ffcf1f'); gr.addColorStop(1, '#ff6a00');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    fitText(g, 'BLAZE', x + w / 2, y + h * 0.36, w - 60, f(58), '#8a0c00', '#fff3c0', 5, -0.2);
    fitText(g, 'BURGERS', x + w / 2, y + h * 0.76, w - 60, f(40), '#ffffff', '#8a0c00', 6, -0.2);
  });
  slot(3, 0, (x, y, w, h) => {
    const gr = g.createLinearGradient(x, y, x + w, y); gr.addColorStop(0, '#3a0a8a'); gr.addColorStop(1, '#00b3c8');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(255,255,255,${0.06 + i * 0.02})`; g.fillRect(x, y + h - 8 - i * 14, w, 3); }
    fitText(g, 'HYPERWAVE', x + w / 2, y + h * 0.4, w - 50, f(60), '#ff4af0', '#ffffff', 4, -0.2);
    fitText(g, 'ARCADE', x + w / 2, y + h * 0.8, w - 50, `900 34px ${FONT}`, '#ffffff');
  });
  // row 1
  slot(0, 1, (x, y, w, h) => {
    g.fillStyle = '#f4f4f4'; g.fillRect(x, y, w, h);
    g.fillStyle = '#111'; g.beginPath(); g.moveTo(x + 20, y + h * 0.75); g.quadraticCurveTo(x + w * 0.5, y + h * 1.05, x + w - 20, y + h * 0.3);
    g.lineTo(x + w - 30, y + h * 0.5); g.quadraticCurveTo(x + w * 0.5, y + h * 1.15, x + 20, y + h * 0.75); g.fill();
    fitText(g, 'GRAVITY KICKS', x + w / 2, y + h * 0.4, w - 40, f(56), '#111111', null, 0, -0.2);
  });
  slot(1, 1, (x, y, w, h) => {
    g.fillStyle = '#062d18'; g.fillRect(x, y, w, h);
    stripes(x, y, w, h, 'rgba(60,255,110,0.25)', 5);
    fitText(g, 'ROCKET FUEL', x + w / 2, y + h * 0.42, w - 40, f(60), '#3cff6e', '#001a08', 6, -0.2);
    fitText(g, 'ENERGY DRINK', x + w / 2, y + h * 0.82, w - 140, `900 26px ${FONT}`, '#ffffff');
  });
  slot(2, 1, (x, y, w, h) => {
    g.fillStyle = '#0b3fd6'; g.fillRect(x, y, w, h);
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + 60, y + h / 2, 38, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0b3fd6'; g.beginPath(); g.arc(x + 60, y + h / 2, 22, 0, Math.PI * 2); g.fill();
    fitText(g, 'QUASAR PC', x + w / 2 + 40, y + h / 2, w - 150, f(62), '#ffffff', null, 0, -0.2);
  });
  slot(3, 1, (x, y, w, h) => {
    g.fillStyle = '#ffd400'; g.fillRect(x, y, w, h);
    g.fillStyle = '#e3001b'; g.fillRect(x, y + h - 22, w, 22); g.fillRect(x, y, w, 10);
    fitText(g, 'MEGA-MART', x + w / 2, y + h * 0.45, w - 40, f(70), '#e3001b', '#ffffff', 6, -0.2);
  });
  // rows 2-3: hype
  const hp = home.colors.primary, hs = home.colors.secondary;
  const hypeSlot = (col: number, row: number, text: string, bgc: string, fg: string, st: string) => slot(col, row, (x, y, w, h) => {
    g.fillStyle = bgc; g.fillRect(x, y, w, h);
    stripes(x, y, w, h, 'rgba(255,255,255,0.12)', 8);
    fitText(g, text, x + w / 2, y + h / 2, w - 30, f(70), fg, st, 6, -0.2);
  });
  const txtOnP = luma(hp) > 0.6 ? '#111111' : '#ffffff';
  hypeSlot(0, 2, 'MAKE SOME NOISE', '#c2002a', '#ffffff', '#000');
  hypeSlot(1, 2, home.name.toUpperCase() + '!', css(hp), txtOnP, css(hs));
  hypeSlot(2, 2, 'DEFENSE!', '#101010', '#ffe600', '#000');
  hypeSlot(3, 2, 'RIMSHAKERS', '#4b00b0', '#ffffff', '#ff2bd6');
  hypeSlot(0, 3, 'GET LOUD!', '#ff6a00', '#ffffff', '#5a1800');
  hypeSlot(1, 3, home.city.toUpperCase(), css(hs, luma(hs) > 0.5 ? 0.5 : 1), '#ffffff', css(hp));
  hypeSlot(2, 3, 'OVERDRIVE!', '#0033cc', '#ffe600', '#000');
  hypeSlot(3, 3, away.abbr.toUpperCase() + ' WHO?', '#111111', '#ff3a3a', '#000');
  ledMask(g, W, H, 4, 0.3);
}

// ---------------------------------------------------------------------------------------------
// Fan signs atlas (512 x 320: 4 x 4 cells of 128 x 80)
// ---------------------------------------------------------------------------------------------
export function paintSigns(c: HTMLCanvasElement, home: TeamDef, away: TeamDef) {
  const g = ctx2d(c);
  const cw = c.width / 4, ch = c.height / 4;
  const R = rng(99);
  const hp = home.colors.primary, hs = home.colors.secondary;
  const texts: [string, string, string][] = [
    ['DEFENSE!', '#ffffff', '#d00000'],
    ['SLAM IT!', '#ffe600', '#101010'],
    ['OBL!', '#ffffff', '#1b2a8a'],
    ['GO ' + home.abbr, css(hp), luma(hp) > 0.6 ? '#111' : '#fff'],
    [home.name.toUpperCase(), '#ffffff', css(hp, luma(hp) > 0.6 ? 0.5 : 1)],
    ['NOISE!', '#ff2bd6', '#ffffff'],
    ['JAM!!', '#00e5ff', '#101010'],
    ['#1 FAN', '#ffffff', '#0a7a2a'],
    ['HI MOM', '#ffffff', '#ff6a00'],
    ['BOOM!', '#ff3a3a', '#ffffff'],
    ['RIM-SHAKE!', '#101010', '#ffe600'],
    ['3!', '#ffe600', '#d00000'],
    [away.abbr + ' GO HOME', '#ffffff', '#101010'],
    ['DUNK CITY', css(hs, luma(hs) < 0.3 ? 1.6 : 1), '#101010'],
    ['LOUDER!', '#3cff6e', '#101010'],
    ['GO ' + away.abbr, css(away.colors.primary), luma(away.colors.primary) > 0.6 ? '#111' : '#fff'],
  ];
  for (let i = 0; i < 16; i++) {
    const x = (i % 4) * cw, y = Math.floor(i / 4) * ch;
    const [t, bgc, fg] = texts[i];
    g.fillStyle = bgc; g.fillRect(x, y, cw, ch);
    g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 4; g.strokeRect(x + 2, y + 2, cw - 4, ch - 4);
    if (R() < 0.5) { g.fillStyle = fg; g.globalAlpha = 0.25; g.fillRect(x + 6, y + ch - 14, cw - 12, 6); g.globalAlpha = 1; }
    fitText(g, t, x + cw / 2, y + ch / 2, cw - 14, `italic 900 34px ${FONT}`, fg, null, 0, -0.15);
  }
}

// ---------------------------------------------------------------------------------------------
// Stanchion pad wrap (512 x 256)
// ---------------------------------------------------------------------------------------------
export function paintPad(c: HTMLCanvasElement, home: TeamDef) {
  const g = ctx2d(c);
  const W = c.width, H = c.height;
  const ap = apronColors(home);
  g.fillStyle = ap.apron; g.fillRect(0, 0, W, H);
  g.fillStyle = css(home.colors.primary); g.fillRect(0, H - 36, W, 14); g.fillRect(0, 22, W, 8);
  drawLeagueLogo(g, 70, H / 2, 52);
  fitText(g, 'RIMSHAKERS', W / 2 + 50, H / 2, W - 160, `italic 900 64px ${FONT}`, '#ffffff', css(home.colors.primary), 6, -0.18);
}

// ---------------------------------------------------------------------------------------------
// Rafter banners (1024 x 256, 8 banners of 128 x 256)
// ---------------------------------------------------------------------------------------------
export function paintBanners(c: HTMLCanvasElement, home: TeamDef) {
  const g = ctx2d(c);
  const bw = c.width / 8, bh = c.height;
  g.fillStyle = '#05060a'; g.fillRect(0, 0, c.width, c.height);
  const p = home.colors.primary, s = home.colors.secondary;
  const [pr, pg, pb] = hexRgb(p);
  const dark = luma(p) < 0.5;
  const years = ['1989', '1993', '1994', '1998', '2003', '2011'];
  for (let i = 0; i < 8; i++) {
    const x = i * bw;
    g.beginPath();
    g.moveTo(x + 6, 0); g.lineTo(x + bw - 6, 0); g.lineTo(x + bw - 6, bh * 0.82); g.lineTo(x + bw / 2, bh - 4); g.lineTo(x + 6, bh * 0.82); g.closePath();
    g.fillStyle = `rgb(${pr},${pg},${pb})`; g.fill();
    g.lineWidth = 6; g.strokeStyle = css(s); g.stroke();
    const tc = dark ? '#ffffff' : '#111111';
    if (i < 6) {
      fitText(g, 'OBL', x + bw / 2, 40, bw - 24, `italic 900 30px ${FONT}`, tc);
      fitText(g, 'CHAMPIONS', x + bw / 2, 78, bw - 20, `900 20px ${FONT}`, css(s, luma(s) < 0.25 && dark ? 2.5 : 1));
      fitText(g, years[i], x + bw / 2, 128, bw - 20, `italic 900 40px ${FONT}`, tc);
      fitText(g, home.name.toUpperCase(), x + bw / 2, 172, bw - 20, `900 16px ${FONT}`, tc);
    } else {
      fitText(g, i === 6 ? '13' : '42', x + bw / 2, 90, bw - 16, `italic 900 72px ${FONT}`, tc, css(s), 4);
      fitText(g, i === 6 ? 'FLASH' : 'THE WALL', x + bw / 2, 160, bw - 16, `900 18px ${FONT}`, tc);
    }
  }
}
