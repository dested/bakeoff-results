// A tiny procedural "arena at night" environment, baked once through PMREM for glossy reflections everywhere
// (court sheen, backboard glass, rims, players, ball).
import * as THREE from 'three';

function hdr(r, g, b) { return new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace); }

export function createEnvironment(renderer) {
  const sc = new THREE.Scene();

  // gradient dome (vertex coloured)
  const dome = new THREE.SphereGeometry(60, 32, 20);
  const pos = dome.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const top = hdr(0.01, 0.012, 0.03), mid = hdr(0.035, 0.03, 0.08), low = hdr(0.1, 0.06, 0.04), floor = hdr(0.5, 0.33, 0.18);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 60;
    if (y > 0.25) c.copy(mid).lerp(top, Math.min(1, (y - 0.25) / 0.7));
    else if (y > -0.05) c.copy(low).lerp(mid, (y + 0.05) / 0.3);
    else c.copy(low).lerp(floor, Math.min(1, (-y - 0.05) / 0.3));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  dome.setAttribute('color', new THREE.BufferAttribute(col, 3));
  sc.add(new THREE.Mesh(dome, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));

  const panel = (w, h, color, x, y, z, rx = 0, ry = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.rotation.set(rx, ry, 0);
    sc.add(m);
  };
  // overhead soft boxes (the court lights), warm white
  const warm = hdr(9, 7.6, 5.6);
  for (let ix = -2; ix <= 2; ix++) for (let iz = -1; iz <= 1; iz++) panel(5, 3, warm, ix * 14, 34, iz * 14, Math.PI / 2);
  // big cool/magenta/cyan neon walls
  panel(60, 5, hdr(0.5, 6, 8), 0, 8, -50, 0, 0);
  panel(60, 5, hdr(8, 0.6, 4.5), 0, 8, 50, 0, 0);
  panel(40, 4, hdr(7, 0.5, 4), -50, 5, 0, 0, Math.PI / 2);
  panel(40, 4, hdr(0.4, 5, 8), 50, 5, 0, 0, Math.PI / 2);
  // LED ribbons low around the horizon
  panel(90, 1.0, hdr(3, 3.2, 4), 0, 2.5, -45, 0, 0);
  panel(90, 1.0, hdr(3, 3.2, 4), 0, 2.5, 45, 0, 0);

  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(sc, 0.03, 0.1, 200, { size: 64 });
  pm.dispose();
  sc.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  return rt.texture;
}
