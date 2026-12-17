/** The dot-matrix display in the backbox. 192 x 48 dots, drawn small on a canvas, then lit dot by dot in a shader. */
import * as THREE from 'three';
import { fmt, type Game } from '../engine/game';
import { color, mkCanvas } from './art';
import type { TableDef } from '../engine/types';

export const DW = 192, DH = 48;
interface Msg { text: string; sub?: string; ms: number; fx?: string; t: number; at: number }

export class Dmd {
  canvas: HTMLCanvasElement; private x: CanvasRenderingContext2D; tex: THREE.CanvasTexture; mat: THREE.ShaderMaterial;
  private q: Msg[] = []; private cur: Msg | null = null; private shown = 0; private t = 0; private acc = 0; private def: TableDef | null = null;
  constructor() {
    [this.canvas, this.x] = mkCanvas(DW, DH); this.x = this.canvas.getContext('2d', { willReadFrequently: true })!;
    this.tex = new THREE.CanvasTexture(this.canvas); this.tex.minFilter = THREE.NearestFilter; this.tex.magFilter = THREE.NearestFilter; this.tex.generateMipmaps = false;
    this.mat = new THREE.ShaderMaterial({
      uniforms: { m: { value: this.tex }, c: { value: new THREE.Color('#ff8a2a') }, gain: { value: 1 } },
      vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform sampler2D m;uniform vec3 c;uniform float gain;
        void main(){ vec2 g=vec2(${DW}.,${DH}.); vec2 p=u*g; vec2 f=fract(p)-.5; vec2 id=(floor(p)+.5)/g; float v=texture2D(m,id).r; v=floor(v*15.+.5)/15.;
          float px=length(fwidth(p)); float d=1.-smoothstep(.40-px*.5,.40+px*.6,length(f)); d=mix(d,.5,smoothstep(.55,1.2,px));
          vec3 off=c*.018+vec3(.004); vec3 on=c*v*v*3.0*gain+vec3(1.)*pow(v,6.)*.35*gain; gl_FragColor=vec4((off+on)*d+vec3(.002),1.); }`,
    });
  }
  setTable(def: TableDef) { this.def = def; this.mat.uniforms.c.value.set(color(def, def.theme.display, '#ff8a2a')); this.q = []; this.cur = null; }
  /** News beats history: a new message replaces whatever was still waiting, except what was said in the same breath. */
  say(text: string, sub: string | undefined, ms: number, fx?: string) {
    const last = this.q[this.q.length - 1] ?? this.cur; if (last && last.text === text && this.t - last.t < 0.4) { last.sub = sub; return; }
    this.q = this.q.filter((m) => this.t - m.at < 0.12); this.q.push({ text, sub, ms, fx, t: this.t, at: this.t });
    if (this.cur) { const shown = (this.t - this.cur.t) * 1000; this.cur.ms = Math.min(this.cur.ms, this.t - this.cur.at < 0.12 ? 1100 : shown + 120); }
  }
  clear() { this.q = []; this.cur = null; }

  update(dt: number, g: Game | null, attract: boolean, high: number) {
    this.t += dt; this.acc += dt; if (this.acc < 1 / 40) return; this.acc = 0;
    const x = this.x; x.globalAlpha = 1; x.fillStyle = '#000'; x.fillRect(0, 0, DW, DH); x.textBaseline = 'middle'; x.textAlign = 'center';
    const target = g?.score ?? 0; const diff = target - this.shown; this.shown = diff > 0 && diff < 5e7 ? this.shown + Math.ceil(diff * 0.28) : target;
    if (this.cur && (this.t - this.cur.t) * 1000 > this.cur.ms) this.cur = null;
    if (!this.cur && this.q.length) { this.cur = this.q.shift()!; this.cur.t = this.t; if (this.q.length) this.cur.ms = Math.min(this.cur.ms, 1100); }
    if (this.cur) this.message(this.cur); else if (attract || !g) this.attract(high); else this.scoreboard(g);
    this.tex.needsUpdate = true;
  }
  private text(s: string, cx: number, cy: number, size: number, b: number, font = 'Jersey 10', max = DW - 8) { const x = this.x; let z = size; x.font = `${z}px "${font}"`; while (z > 10 && x.measureText(s).width > max) { z -= 2; x.font = `${z}px "${font}"`; } const v = Math.round(Math.max(0, Math.min(1, b)) * 255); x.fillStyle = `rgb(${v},${v},${v})`; x.fillText(s, Math.round(cx), Math.round(cy)); }
  private scoreboard(g: Game) {
    const x = this.x, s = fmt(this.shown), pulse = this.shown !== g.score ? 1 : 0.86; this.text(s, DW / 2, 18, s.length > 10 ? 34 : 42, pulse, 'Jersey 15');
    x.textAlign = 'left'; this.text(`BALL ${Math.max(1, g.ball)}`, 4, 42, 12, 0.5); x.textAlign = 'center'; let mid = ''; if (g.multiball) mid = Math.sin(this.t * 10) > 0 ? 'MULTIBALL' : ''; else if (g.world.time < g.saveUntil && g.phase === 'live') mid = Math.sin(this.t * 8) > -0.3 ? 'BALL SAVE' : ''; else if (g.phase === 'plunge') mid = Math.sin(this.t * 4) > -0.4 ? 'PULL THE PLUNGER' : ''; if (mid) this.text(mid, DW / 2, 42, 12, 0.8);
    x.textAlign = 'right'; this.text((g.vars.mult ?? 1) > 1 ? `PLAYFIELD ${g.vars.mult}X` : g.bonusX > 1 ? `BONUS ${g.bonusX}X` : '', DW - 4, 42, 12, 0.5); x.textAlign = 'center';
    if (g.phase === 'plunge' && g.pull > 0) { x.fillStyle = '#666'; x.fillRect(20, 33, 152, 3); x.fillStyle = '#fff'; x.fillRect(20, 33, 152 * g.pull, 3); }
  }
  private attract(high: number) {
    const k = this.t % 12, d = this.def; if (!d) return; if (k < 5) { const w = Math.min(1, k * 1.5); this.x.save(); this.x.beginPath(); this.x.rect(0, 0, DW * w, DH); this.x.clip(); this.bg('waves', 0.25); this.text(d.name.toUpperCase(), DW / 2, 25, 40, 1, d.theme.font ?? 'Bungee'); this.x.restore(); } else if (k < 8) { this.text('HIGH SCORE', DW / 2, 11, 14, 0.6); this.text(high ? fmt(high) : '0', DW / 2, 31, 30, 1, 'Jersey 15'); } else { const b = Math.sin(this.t * 5) > -0.2 ? 1 : 0.15; this.text('PRESS START', DW / 2, 25, 36, b, 'Jersey 15'); }
  }
  private bg(fx: string | undefined, k = 1) {
    const x = this.x, t = this.t; if (!fx) return; const c = (b: number) => { const v = Math.round(255 * Math.max(0, Math.min(1, b * k))); return `rgb(${v},${v},${v})`; };
    switch (fx) {
      case 'burst': case 'rays': for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283 + t * (fx === 'rays' ? 0.6 : 2); x.fillStyle = c(i % 2 ? 0.34 : 0.1); x.beginPath(); x.moveTo(DW / 2, DH / 2); x.arc(DW / 2, DH / 2, 120, a, a + 0.26); x.fill(); } break;
      case 'waves': for (let r = 0; r < 5; r++) { x.strokeStyle = c(0.16 + r * 0.08); x.lineWidth = 2; x.beginPath(); for (let i = 0; i <= DW; i += 4) x.lineTo(i, 12 + r * 9 + Math.sin(i * 0.06 + t * (3 + r) + r * 2) * 4); x.stroke(); } break;
      case 'zoom': for (let i = 0; i < 6; i++) { const r = ((t * 90 + i * 22) % 132); x.strokeStyle = c(0.4 * (1 - r / 132)); x.lineWidth = 3; x.strokeRect(DW / 2 - r, DH / 2 - r * 0.3, r * 2, r * 0.6); } break;
      case 'sparks': case 'rain': for (let i = 0; i < 46; i++) { const s = Math.sin(i * 127.1) * 43758.5, f = s - Math.floor(s), y = fx === 'rain' ? (f * 60 + t * (60 + f * 60)) % 52 : DH / 2 + Math.sin(i * 3.1) * ((t * 60 + f * 50) % 60), px = fx === 'rain' ? (i * 37) % DW : DW / 2 + Math.cos(i * 3.1) * ((t * 100 + f * 90) % 110); x.fillStyle = c(0.5); x.fillRect(Math.round(px), Math.round(y), 1, fx === 'rain' ? 4 : 2); } break;
      case 'shake': break;
    }
  }
  private message(m: Msg) {
    const x = this.x, e = this.t - m.t, inn = Math.min(1, e / 0.14), jig = m.fx === 'shake' || e < 0.3 ? Math.round(Math.sin(e * 90) * 2 * (m.fx === 'shake' ? 1 : 1 - e / 0.3)) : 0; this.bg(m.fx);
    const blink = e < 0.5 && Math.floor(e * 16) % 2 ? 0.45 : 1, big = m.sub ? 34 : 44; x.save(); const s = 0.4 + 0.6 * inn; x.translate(DW / 2 + jig, m.sub ? 18 : 25); x.scale(1, s);
    x.lineWidth = 5; x.lineJoin = 'round'; let z = big; x.font = `${z}px "Jersey 15"`; while (z > 12 && x.measureText(m.text).width > DW - 8) { z -= 1; x.font = `${z}px "Jersey 15"`; } x.strokeStyle = '#000'; x.strokeText(m.text, 0, 0); const v = Math.round(255 * blink); x.fillStyle = `rgb(${v},${v},${v})`; x.fillText(m.text, 0, 0); x.restore(); if (m.sub) { x.font = '16px "Jersey 10"'; x.lineWidth = 4; x.strokeStyle = '#000'; x.strokeText(m.sub, DW / 2, 40); this.text(m.sub, DW / 2, 40, 16, 0.75); }
  }
}
