// Shared module-level materials (templates). Characters clone LIT per instance so flash() works.
import * as THREE from 'three';
export const LIT = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0.05 });
export const GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
