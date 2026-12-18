// Candlewick world props & town structures: merged, vertex-coloured, flat-shaded low-poly geometries.
// The game instances these (InstancedMesh); this module only returns geometry (+ light anchors) and shared materials.
import * as THREE from 'three';
import { registry, getCached } from './prop/kit.js';
import './prop/town.js';
import './prop/town2.js';
import './prop/gloam.js';
import './prop/reach.js';
import './prop/vaults.js';

/** { type: { name, footprint:[w,d], height, variants, biome, solid, hasGlow, hasLights } } */
export const PROP_TYPES = {};
for (const k of Object.keys(registry)) PROP_TYPES[k] = registry[k].meta;

/**
 * Memoised per (type, variant). Variant is wrapped modulo the declared variant count.
 * @returns {{lit:THREE.BufferGeometry, glow:THREE.BufferGeometry|null,
 *            lights:{x:number,y:number,z:number,color:number,intensity:number,distance:number}[],
 *            height:number, radius:number}}
 */
export function getPropGeometry(type, variant = 0) {
  const m = PROP_TYPES[type];
  if (!m) throw new Error('unknown prop type: ' + type);
  const n = m.variants || 1;
  const v = ((variant % n) + n) % n;
  return getCached(type, v);
}

let _mats = null;
export function propMaterials() {
  if (!_mats) {
    _mats = {
      lit: new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.88, metalness: 0.03 }),
      glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    };
  }
  return _mats;
}

/** Convenience for tests: Group of a lit Mesh + a glow Mesh (when present) using the shared materials. */
export function createStaticModel(type, variant = 0) {
  const g = getPropGeometry(type, variant), mats = propMaterials();
  const grp = new THREE.Group();
  grp.name = 'prop_' + type;
  const lit = new THREE.Mesh(g.lit, mats.lit); lit.name = 'lit'; grp.add(lit);
  if (g.glow) { const gl = new THREE.Mesh(g.glow, mats.glow); gl.name = 'glow'; grp.add(gl); }
  grp.userData = { type, variant, height: g.height, radius: g.radius, lights: g.lights };
  return grp;
}
