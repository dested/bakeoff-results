import * as THREE from 'three';
import type { TableDef } from '../engine/types';
import { color } from './art';

export function texture(cv: HTMLCanvasElement, srgb = true, aniso = 16): THREE.CanvasTexture { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
const std = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o);
const phys = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o);
const TRIM: Record<string, string> = { chrome: '#f2f4f7', gold: '#f0c050', copper: '#e08a5a', black: '#30343a' };

export class Mats {
  chrome: THREE.Material; steel: THREE.Material; brushed: THREE.Material; trim: THREE.Material; rubber: THREE.Material; redRubber: THREE.Material; black: THREE.Material; white: THREE.Material; wood: THREE.Material; bulb: THREE.MeshBasicMaterial;
  private paints = new Map<string, THREE.Material>();
  all: THREE.Material[] = [];
  constructor(public def: TableDef) {
    const t = def.theme;
    this.chrome = this.k(std({ color: '#f4f6f8', metalness: 1, roughness: 0.13, envMapIntensity: 1.1 }));
    this.steel = this.k(std({ color: '#cfd3d8', metalness: 1, roughness: 0.24, envMapIntensity: 1.1 }));
    this.brushed = this.k(std({ color: '#aeb2b8', metalness: 1, roughness: 0.38 }));
    this.trim = this.k(std({ color: TRIM[t.trim ?? 'chrome'], metalness: 1, roughness: 0.27, envMapIntensity: 0.8 }));
    this.rubber = this.k(std({ color: color(def, t.rubber, '#f1ebdd'), roughness: 0.62 }));
    this.redRubber = this.k(std({ color: color(def, t.flipperRubber, '#d63a24'), roughness: 0.5 }));
    this.black = this.k(std({ color: '#0c0d0f', roughness: 0.45 }));
    this.white = this.k(phys({ color: '#f5f0e2', roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.1 }));
    this.wood = this.k(std({ color: '#6b4526', roughness: 0.5 }));
    this.bulb = this.k(new THREE.MeshBasicMaterial({ color: new THREE.Color(color(def, t.gi, '#ffd9a0')).multiplyScalar(3.2) })) as THREE.MeshBasicMaterial;
  }
  k<T extends THREE.Material>(m: T): T { this.all.push(m); return m; }
  paint(c: string, finish = 'paint'): THREE.Material {
    const key = c + finish; let m = this.paints.get(key); if (m) return m; const col = new THREE.Color(c);
    switch (finish) {
      case 'metal': m = std({ color: col, metalness: 1, roughness: 0.28 }); break;
      case 'chrome': m = std({ color: col, metalness: 1, roughness: 0.06, envMapIntensity: 1.3 }); break;
      case 'gold': m = std({ color: '#f2c14e', metalness: 1, roughness: 0.18 }); break;
      case 'glass': m = phys({ color: col, roughness: 0.04, transparent: true, opacity: 0.42, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.5 }); break;
      case 'glow': m = std({ color: '#000000', emissive: col, emissiveIntensity: 2.4 }); break;
      case 'matte': m = std({ color: col, roughness: 0.85 }); break;
      default: m = phys({ color: col, roughness: 0.34, clearcoat: 0.85, clearcoatRoughness: 0.12 });
    }
    this.paints.set(key, m); this.all.push(m); return m;
  }
  dispose() { for (const m of this.all) { const q = m as any; q.map?.dispose?.(); q.emissiveMap?.dispose?.(); m.dispose(); } }
}

/** The room the machine stands in, as far as its chrome is concerned: long warm tubes, a window, a dark ceiling. */
export function makeEnv(r: THREE.WebGLRenderer, a: string, b: string): THREE.WebGLRenderTarget {
  const s = new THREE.Scene(); const geo = new THREE.SphereGeometry(50, 48, 24);
  s.add(new THREE.Mesh(geo, new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(a) }, b: { value: new THREE.Color(b) } }, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;uniform vec3 a,b;void main(){float h=p.y*.5+.5;vec3 c=mix(a*.35,b*.55,smoothstep(.35,.75,h));c+=b*.5*exp(-pow(p.y*5.,2.));gl_FragColor=vec4(c*.55,1.);}' })));
  const lamp = (w: number, h: number, x: number, y: number, z: number, c: string, i: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  lamp(3.2, 26, -9, 20, -3, '#fff0d8', 13); lamp(3.2, 26, 9, 20, -3, '#fff0d8', 13); lamp(1.2, 22, 0, 24, -2, '#ffffff', 7);
  lamp(16, 7, 0, 10, 32, '#ffd9ac', 1.6); lamp(9, 14, -36, 10, -4, '#9fd0ff', 1.5); lamp(9, 14, 36, 8, 4, '#ffb07a', 1.5); lamp(30, 4, 0, 14, -38, '#fff3df', 3.2);
  for (let i = 0; i < 14; i++) { const t = (i / 14) * 6.283; lamp(1.1, 1.1, Math.cos(t) * 40, 3 + (i % 3) * 3, Math.sin(t) * 40, i % 2 ? '#ffce8a' : '#ff8a5a', 8); }
  const pm = new THREE.PMREMGenerator(r); const rt = pm.fromScene(s, 0.012); pm.dispose(); s.traverse((o: any) => { o.geometry?.dispose?.(); o.material?.dispose?.(); }); return rt;
}
