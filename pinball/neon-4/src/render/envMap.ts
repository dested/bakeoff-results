import * as THREE from 'three';
import type { TableConfig } from '../schema/tableSchema';

/**
 * Generates a balanced high-contrast procedural arcade studio environment map.
 * Carefully calibrated HDR intensities give chrome pinballs razor-sharp reflections
 * without blowing out flat metallic rails or causing milky bloom washout.
 */
export function createArcadeEnvMap(
  renderer: THREE.WebGLRenderer,
  theme: TableConfig['theme'],
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#03050a');

  // Crisp narrow overhead arcade light tubes (high contrast dark/bright bands for chrome balls!)
  const stripMatWhite = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.35, 2.6) });
  const stripGeo = new THREE.PlaneGeometry(12, 1.1);

  const topStrip1 = new THREE.Mesh(stripGeo, stripMatWhite);
  topStrip1.position.set(-4.8, 10, -2.5);
  topStrip1.rotation.x = Math.PI / 2;
  envScene.add(topStrip1);

  const topStrip2 = new THREE.Mesh(stripGeo, stripMatWhite);
  topStrip2.position.set(4.8, 10, 1.5);
  topStrip2.rotation.x = Math.PI / 2;
  envScene.add(topStrip2);

  // Overhead accent ring light for specular highlights on bumpers & chrome balls
  const ringLight = new THREE.Mesh(
    new THREE.RingGeometry(2.2, 2.8, 32),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.85, 1.8), side: THREE.DoubleSide }),
  );
  ringLight.position.set(0, 12, -1);
  ringLight.rotation.x = Math.PI / 2;
  envScene.add(ringLight);

  // Saturated theme neon side strips
  const primary = new THREE.Color(theme.primaryGlow).multiplyScalar(1.9);
  const secondary = new THREE.Color(theme.secondaryGlow).multiplyScalar(1.9);
  const tertiary = new THREE.Color(theme.tertiaryGlow).multiplyScalar(1.5);

  const leftNeon = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 2.4),
    new THREE.MeshBasicMaterial({ color: primary }),
  );
  leftNeon.position.set(-12, 4.5, 0);
  leftNeon.rotation.y = Math.PI / 2;
  envScene.add(leftNeon);

  const rightNeon = new THREE.Mesh(
    new THREE.PlaneGeometry(20, 2.4),
    new THREE.MeshBasicMaterial({ color: secondary }),
  );
  rightNeon.position.set(12, 4.5, 0);
  rightNeon.rotation.y = -Math.PI / 2;
  envScene.add(rightNeon);

  const backNeon = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 4.5),
    new THREE.MeshBasicMaterial({ color: tertiary }),
  );
  backNeon.position.set(0, 6, -14);
  envScene.add(backNeon);

  const rt = pmrem.fromScene(envScene, 0.025);
  pmrem.dispose();

  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      (obj.material as THREE.Material).dispose();
    }
  });

  return rt.texture;
}
