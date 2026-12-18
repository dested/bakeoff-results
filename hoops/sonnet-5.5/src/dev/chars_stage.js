// Shared stage for the character test pages: lights, a tiled floor (1 m tiles help judge foot sliding) and both hoops.
import * as THREE from 'three';
import { COURT } from '../shared/consts.js';

export function createStage(scene) {
  scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x6a4a30, 1.15));
  const key = new THREE.DirectionalLight(0xfff0dd, 2.6);
  key.position.set(-6, 14, 9); key.target.position.set(0, 0, 0);
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x9fbfff, 0.9);
  rim.position.set(8, 6, -10);
  scene.add(rim);
  const fill = new THREE.DirectionalLight(0xffe0c0, 0.5);
  fill.position.set(10, 3, 12);
  scene.add(fill);

  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#b57c46'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)'; g.fillRect(0, i * 32, 256, 32); }
  g.strokeStyle = 'rgba(40,20,5,0.55)'; g.lineWidth = 3; g.strokeRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(40,20,5,0.18)'; g.lineWidth = 1; for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(0, i * 32); g.lineTo(256, i * 32); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(40, 20); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

  for (const side of [1, -1]) {
    const hoop = new THREE.Group();
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.06, COURT.BOARD_H, COURT.BOARD_W), new THREE.MeshStandardMaterial({ color: 0xdfe9f5, transparent: true, opacity: 0.55, roughness: 0.2 }));
    board.position.set(side * (COURT.BOARD_X + 0.03), COURT.BOARD_Y0 + COURT.BOARD_H / 2, 0); hoop.add(board);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(COURT.RIM_R, COURT.RIM_TUBE, 8, 32), new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.4 }));
    ring.rotation.x = Math.PI / 2; ring.position.set(side * COURT.RIM_X, COURT.RIM_Y, 0); hoop.add(ring);
    const net = new THREE.Mesh(new THREE.CylinderGeometry(COURT.RIM_R, 0.15, 0.4, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.5 }));
    net.position.set(side * COURT.RIM_X, COURT.RIM_Y - 0.2, 0); hoop.add(net);
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.6, 0.2), new THREE.MeshStandardMaterial({ color: 0x333a48 }));
    pole.position.set(side * (COURT.BOARD_X + 0.9), 1.8, 0); hoop.add(pole);
    scene.add(hoop);
  }
}
