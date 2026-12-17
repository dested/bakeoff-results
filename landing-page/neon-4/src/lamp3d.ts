import * as THREE from 'three';
import type { Ambience, Finish } from './state';

export interface Lamp3DOptions {
  container: HTMLElement;
  initialSwitches: boolean[];
  initialFinish: Finish;
  initialAmbience: Ambience;
  reducedMotion: boolean;
  onToggleSwitch: (index: number) => void;
  onHoverSwitch?: (index: number | null) => void;
}

export interface Lamp3DController {
  setSwitches: (switches: boolean[]) => void;
  setFinish: (finish: Finish) => void;
  setAmbience: (ambience: Ambience) => void;
  setReducedMotion: (reduced: boolean) => void;
  resetView: () => void;
  dispose: () => void;
}

const SWITCH_X = [-1.95, -1.17, -0.39, 0.39, 1.17, 1.95] as const;

// Front face geometry constants derived from body cross-section profile
const FACE_NORMAL_Z = 0.9472;
const FACE_NORMAL_Y = 0.3206;
const FACE_TILT_X = Math.atan2(FACE_NORMAL_Z, FACE_NORMAL_Y); // ~1.2444 rad (71.3 deg)
const SWITCH_CENTER_Z = 0.796;
const SWITCH_CENTER_Y = 0.597;
const DOME_Z = -0.07;
const DECK_Y = 0.968;

function createBrushedMetalMaps(): {
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  rCtx.fillStyle = '#565656';
  rCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  // Deterministic pseudo-random generator for reproducible brushed satin grain
  let seed = 13379;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Fine horizontal machining / hand-brushed streaks
  for (let i = 0; i < 1600; i++) {
    const y = rand() * h;
    const x = rand() * w;
    const len = 40 + rand() * 240;
    const alpha = 0.04 + rand() * 0.11;
    const bright = rand() > 0.5;

    rCtx.fillStyle = bright
      ? `rgba(115, 115, 115, ${alpha})`
      : `rgba(55, 55, 55, ${alpha})`;
    rCtx.fillRect(x, y, len, 1);
    if (x + len > w) rCtx.fillRect(x - w, y, len, 1);

    bCtx.fillStyle = bright
      ? `rgba(168, 168, 168, ${alpha * 1.1})`
      : `rgba(88, 88, 88, ${alpha * 1.1})`;
    bCtx.fillRect(x, y, len, 1);
    if (x + len > w) bCtx.fillRect(x - w, y, len, 1);
  }

  // Subtle patina / tonal clouds across solid unlacquered brass
  for (let i = 0; i < 24; i++) {
    const cx = rand() * w;
    const cy = rand() * h;
    const rad = 28 + rand() * 70;
    const g = rCtx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    const v = rand() > 0.5 ? 105 : 62;
    g.addColorStop(0, `rgba(${v},${v},${v},0.09)`);
    g.addColorStop(1, `rgba(${v},${v},${v},0)`);
    rCtx.fillStyle = g;
    rCtx.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
  }

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 1);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 1);

  return { roughnessMap, bumpMap };
}

function createMatteBlackMaps(): {
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 256;
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(size, size);

  let seed = 42071;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < size * size; i++) {
    const n = rand();
    const rv = Math.floor(138 + n * 34); // Fine powder-coat matte roughness ~0.54-0.67
    const bv = Math.floor(110 + n * 36);
    const idx = i * 4;
    rImg.data[idx] = rv;
    rImg.data[idx + 1] = rv;
    rImg.data[idx + 2] = rv;
    rImg.data[idx + 3] = 255;

    bImg.data[idx] = bv;
    bImg.data[idx + 1] = bv;
    bImg.data[idx + 2] = bv;
    bImg.data[idx + 3] = 255;
  }

  rCtx.putImageData(rImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(6, 3);

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(6, 3);

  return { roughnessMap, bumpMap };
}

function createOakTableTextures(): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 256;

  const colCanvas = document.createElement('canvas');
  colCanvas.width = w;
  colCanvas.height = h;
  const cCtx = colCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = w;
  rCanvas.height = h;
  const rCtx = rCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = w;
  bCanvas.height = h;
  const bCtx = bCanvas.getContext('2d')!;

  // Warm smoked white-oak entryway table tone
  cCtx.fillStyle = '#251e18';
  cCtx.fillRect(0, 0, w, h);

  rCtx.fillStyle = '#8e8e8e';
  rCtx.fillRect(0, 0, w, h);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  let seed = 88123;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  // Broad organic oak cathedral grain waves
  for (let i = 0; i < 420; i++) {
    const yBase = rand() * h;
    const amp = 1.5 + rand() * 5.5;
    const freq = 0.005 + rand() * 0.011;
    const phase = rand() * Math.PI * 2;
    const dark = rand() > 0.42;
    const alpha = 0.05 + rand() * 0.14;

    cCtx.strokeStyle = dark
      ? `rgba(18, 13, 10, ${alpha})`
      : `rgba(68, 52, 39, ${alpha * 0.85})`;
    cCtx.lineWidth = 0.8 + rand() * 2.4;
    cCtx.beginPath();
    for (let x = 0; x <= w; x += 24) {
      const y = yBase + Math.sin(x * freq + phase) * amp;
      if (x === 0) cCtx.moveTo(x, y);
      else cCtx.lineTo(x, y);
    }
    cCtx.stroke();

    rCtx.strokeStyle = dark
      ? `rgba(175, 175, 175, ${alpha * 0.8})`
      : `rgba(112, 112, 112, ${alpha * 0.7})`;
    rCtx.lineWidth = 1.2;
    rCtx.stroke();

    bCtx.strokeStyle = dark
      ? `rgba(92, 92, 92, ${alpha})`
      : `rgba(155, 155, 155, ${alpha * 0.8})`;
    bCtx.lineWidth = 1.0;
    bCtx.stroke();
  }

  // Fine oak pores
  for (let i = 0; i < 1400; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 8 + rand() * 34;
    cCtx.fillStyle = 'rgba(14, 10, 8, 0.22)';
    cCtx.fillRect(x, y, len, 1);
    bCtx.fillStyle = 'rgba(72, 72, 72, 0.25)';
    bCtx.fillRect(x, y, len, 1);
  }

  const map = new THREE.CanvasTexture(colCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2.2, 1.4);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2.2, 1.4);

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2.2, 1.4);

  return { map, roughnessMap, bumpMap };
}

function createPlasterWallTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#25211d';
  ctx.fillRect(0, 0, size, size);

  let seed = 91821;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 90; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 30 + rand() * 90;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const v = rand() > 0.5 ? 46 : 31;
    g.addColorStop(0, `rgba(${v + 4}, ${v + 1}, ${v - 2}, 0.16)`);
    g.addColorStop(1, 'rgba(37, 33, 29, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);

  // Soft outer ambient shadow + tight dark foot shadow directly under lamp
  const drawRoundedRect = (
    x: number,
    y: number,
    rw: number,
    rh: number,
    rad: number
  ) => {
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + rw - rad, y);
    ctx.quadraticCurveTo(x + rw, y, x + rw, y + rad);
    ctx.lineTo(x + rw, y + rh - rad);
    ctx.quadraticCurveTo(x + rw, y + rh, x + rw - rad, y + rh);
    ctx.lineTo(x + rad, y + rh);
    ctx.quadraticCurveTo(x, y + rh, x, y + rh - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  };

  ctx.save();
  ctx.filter = 'blur(26px)';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
  drawRoundedRect(58, 52, 396, 152, 26);
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.filter = 'blur(9px)';
  ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
  drawRoundedRect(76, 66, 360, 124, 18);
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHaloTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const g = ctx.createRadialGradient(
    size / 2,
    size / 2,
    0,
    size / 2,
    size / 2,
    size / 2
  );
  g.addColorStop(0.0, 'rgba(255, 224, 162, 0.92)');
  g.addColorStop(0.18, 'rgba(255, 178, 86, 0.56)');
  g.addColorStop(0.45, 'rgba(242, 130, 36, 0.20)');
  g.addColorStop(0.75, 'rgba(210, 96, 20, 0.045)');
  g.addColorStop(1.0, 'rgba(200, 88, 16, 0.0)');

  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createEngravingTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(24, 18, 12, 0.52)';
  ctx.font = '500 28px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PORCHLIGHT   ·   DULUTH, MINNESOTA', w / 2, h / 2 - 14);
  ctx.font = '400 18px monospace';
  ctx.fillStyle = 'rgba(24, 18, 12, 0.36)';
  ctx.fillText('FOUR AA BATTERIES   ·   NO APP   ·   OWN RADIO', w / 2, h / 2 + 24);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  daylight: boolean
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(daylight ? 0x2c2824 : 0x0b0a09);

  // Overhead broad warm softbox strip (creates sleek lengthwise sheen along brass chamfers)
  const topStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(18, 4.6),
    new THREE.MeshBasicMaterial({
      color: daylight ? new THREE.Color(0xfff5e6).multiplyScalar(2.7) : new THREE.Color(0xffe3bd).multiplyScalar(1.85),
      side: THREE.DoubleSide,
    })
  );
  topStrip.position.set(0, 7.2, 2.2);
  topStrip.rotation.x = Math.PI / 2 + 0.22;
  envScene.add(topStrip);

  // Soft warm front-upper hallway bounce card so the angled brass front face gleams clearly in evening light
  const frontUpperBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 3.2),
    new THREE.MeshBasicMaterial({
      color: daylight ? new THREE.Color(0xf7efe3).multiplyScalar(1.9) : new THREE.Color(0xe6be8a).multiplyScalar(0.95),
      side: THREE.DoubleSide,
    })
  );
  frontUpperBounce.position.set(-1.5, 4.2, 8.8);
  frontUpperBounce.lookAt(0, 0.8, 0);
  envScene.add(frontUpperBounce);

  // Soft entryway sidelight window panel on upper-left (cool-warm Minnesota dusk/daylight contrast!)
  const leftWindow = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5, 8.5),
    new THREE.MeshBasicMaterial({
      color: daylight ? new THREE.Color(0xf6f2ea).multiplyScalar(2.45) : new THREE.Color(0xaec2d8).multiplyScalar(1.12),
      side: THREE.DoubleSide,
    })
  );
  leftWindow.position.set(-9.5, 3.8, 4.5);
  leftWindow.lookAt(0, 1.0, 0);
  envScene.add(leftWindow);

  // Warm living-room bounce panel on right side (gives rich golden warmth to right brass chamfer)
  const rightWarm = new THREE.Mesh(
    new THREE.PlaneGeometry(7.5, 6.5),
    new THREE.MeshBasicMaterial({
      color: daylight ? new THREE.Color(0xffdfa8).multiplyScalar(1.85) : new THREE.Color(0xffbc6b).multiplyScalar(1.55),
      side: THREE.DoubleSide,
    })
  );
  rightWarm.position.set(9.2, 2.5, 3.5);
  rightWarm.lookAt(0, 1.0, 0);
  envScene.add(rightWarm);

  // Low warm rim strip behind to separate silhouette edge
  const backRim = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 2.5),
    new THREE.MeshBasicMaterial({
      color: daylight ? new THREE.Color(0xffe9c8).multiplyScalar(1.3) : new THREE.Color(0xdca05a).multiplyScalar(0.65),
      side: THREE.DoubleSide,
    })
  );
  backRim.position.set(0, 3.2, -9.0);
  backRim.lookAt(0, 1.0, 0);
  envScene.add(backRim);

  // Dark negative-fill front-low card so brushed brass reads with crisp dark-to-gold metallic contrast
  const negFill = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 5),
    new THREE.MeshBasicMaterial({
      color: 0x050404,
      side: THREE.DoubleSide,
    })
  );
  negFill.position.set(0, 0.5, 9.5);
  negFill.lookAt(0, 1.0, 0);
  envScene.add(negFill);

  const target = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  return target.texture;
}

function createBodyGeometry(): THREE.BufferGeometry {
  // Cross-section in (sX -> world Z, sY -> world Y) with smooth corner fillets
  const shape = new THREE.Shape();
  const r = 0.035;

  shape.moveTo(-0.78 + r, 0.14);
  shape.lineTo(0.84 - r, 0.14);
  shape.quadraticCurveTo(0.84, 0.14, 0.84, 0.14 + r);
  shape.lineTo(0.84, 0.25);
  // Sloped front face up to top deck
  shape.lineTo(0.62, 0.90 - r);
  shape.quadraticCurveTo(0.612, 0.90, 0.62 - r, 0.90);
  shape.lineTo(-0.78 + r, 0.90);
  shape.quadraticCurveTo(-0.78, 0.90, -0.78, 0.90 - r);
  shape.lineTo(-0.78, 0.14 + r);
  shape.quadraticCurveTo(-0.78, 0.14, -0.78 + r, 0.14);

  const innerWidth = 4.88;
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: innerWidth,
    bevelEnabled: true,
    bevelThickness: 0.072,
    bevelSize: 0.07,
    bevelOffset: 0,
    bevelSegments: 7,
    curveSegments: 12,
  });

  // Center extrusion along Z, then rotate -90 deg around Y so extrusion runs along X and shape X runs along +Z
  geom.translate(0, 0, -innerWidth / 2);
  geom.rotateY(-Math.PI / 2);
  geom.computeVertexNormals();

  // Compute clean tri-planar / cylindrical-friendly UVs for crisp horizontal brushed brass streaks
  const pos = geom.attributes.position;
  const norm = geom.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    const pz = pos.getZ(i);
    const nx = Math.abs(norm.getX(i));
    const ny = Math.abs(norm.getY(i));
    if (nx > 0.72) {
      // Side end-caps: horizontal brush lines along depth
      uv[i * 2] = (pz + 1.0) * 0.45;
      uv[i * 2 + 1] = py * 0.85;
    } else if (ny > 0.72) {
      // Top deck: brush lines along lamp length (X)
      uv[i * 2] = (px + 2.6) * 0.28;
      uv[i * 2 + 1] = (pz + 1.0) * 0.55;
    } else {
      // Front angled face and rear wall: brush lines along lamp length (X)
      uv[i * 2] = (px + 2.6) * 0.28;
      uv[i * 2 + 1] = py * 0.95;
    }
  }
  geom.setAttribute('uv', new THREE.BufferAttribute(uv, 2));

  return geom;
}

function createCollarGeometry(): THREE.LatheGeometry {
  // Turned stepped brass gallery collar cradling each frosted glass dome
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.215, 0.0),
    new THREE.Vector2(0.286, 0.0),
    new THREE.Vector2(0.286, 0.032),
    new THREE.Vector2(0.272, 0.052),
    new THREE.Vector2(0.264, 0.056),
    new THREE.Vector2(0.264, 0.072),
    new THREE.Vector2(0.254, 0.088),
    new THREE.Vector2(0.244, 0.132),
    new THREE.Vector2(0.232, 0.144),
    new THREE.Vector2(0.221, 0.144),
    new THREE.Vector2(0.218, 0.09),
  ];
  return new THREE.LatheGeometry(pts, 44);
}

function createGlassDomeGeometry(): THREE.LatheGeometry {
  // Thick sandblasted borosilicate opal-glass capsule rising out of the collar
  const pts: THREE.Vector2[] = [];
  const radius = 0.216;
  const stemHeight = 0.34;
  const domeHeight = 0.225;

  pts.push(new THREE.Vector2(radius * 0.96, 0.0));
  pts.push(new THREE.Vector2(radius, 0.04));
  pts.push(new THREE.Vector2(radius, stemHeight));

  const steps = 20;
  for (let i = 1; i <= steps; i++) {
    const t = (i / steps) * (Math.PI / 2);
    const r = Math.cos(t) * radius;
    const y = stemHeight + Math.sin(t) * domeHeight;
    pts.push(new THREE.Vector2(Math.max(0.0001, r), y));
  }

  return new THREE.LatheGeometry(pts, 44);
}

function createSwitchBezelGeometry(): THREE.LatheGeometry {
  // Machined countersunk bezel ring around each push-button
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.136, -0.025),
    new THREE.Vector2(0.194, -0.025),
    new THREE.Vector2(0.194, 0.012),
    new THREE.Vector2(0.180, 0.032),
    new THREE.Vector2(0.156, 0.032),
    new THREE.Vector2(0.146, 0.018),
    new THREE.Vector2(0.142, -0.025),
  ];
  return new THREE.LatheGeometry(pts, 36);
}

function createSwitchPlungerGeometry(): THREE.LatheGeometry {
  // Turned cylindrical push-plunger with chamfered rim and tactile concave thumb dish
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.126, -0.14),
    new THREE.Vector2(0.128, 0.095),
    new THREE.Vector2(0.120, 0.108),
    new THREE.Vector2(0.102, 0.111),
    new THREE.Vector2(0.072, 0.103),
    new THREE.Vector2(0.036, 0.097),
    new THREE.Vector2(0.0001, 0.095),
  ];
  return new THREE.LatheGeometry(pts, 36);
}

function createGlassDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uGlow: { value: 0.0 },
      uDaylight: { value: 0.0 },
      uHover: { value: 0.0 },
      uNeighborGlow: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalWorld;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalWorld = normalize(mat3(modelMatrix) * normal);
        vec4 mvPos = viewMatrix * worldPos;
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uGlow;
      uniform float uDaylight;
      uniform float uHover;
      uniform float uNeighborGlow;

      varying vec3 vNormalWorld;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 N = normalize(vNormalWorld);
        vec3 Vw = normalize(vViewPos);
        // Transform world normal to view space for Fresnel accuracy
        vec3 Nv = normalize((viewMatrix * vec4(N, 0.0)).xyz);
        float ndotv = clamp(dot(Nv, Vw), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.6);

        // Micro frosted glass grain (very subtle sandblasted matte quartz feel)
        float grain = (hash(floor(vLocalPos * 140.0)) - 0.5) * 0.028;

        // Normalized height along glass capsule (0 at brass collar, 1 at top crown)
        float h = clamp(vLocalPos.y / 0.565, 0.0, 1.0);
        float collarShadow = smoothstep(0.0, 0.19, h);

        // Unlit frosted milk-glass shading
        vec3 Lkey = normalize(vec3(-0.45, 0.85, 0.65));
        vec3 Lfill = normalize(vec3(0.75, 0.45, 0.35));
        float diffKey = clamp(dot(N, Lkey) * 0.5 + 0.5, 0.0, 1.0);
        float diffFill = clamp(dot(N, Lfill) * 0.5 + 0.5, 0.0, 1.0);

        vec3 unlitEvening = vec3(0.145, 0.138, 0.130) * (0.55 + 0.65 * diffKey)
                          + vec3(0.07, 0.065, 0.062) * diffFill
                          + vec3(0.16, 0.15, 0.14) * fresnel;

        vec3 unlitDay = vec3(0.76, 0.73, 0.68) * (0.62 + 0.46 * diffKey)
                      + vec3(0.14, 0.13, 0.12) * diffFill
                      + vec3(0.24, 0.23, 0.21) * fresnel;

        vec3 baseGlass = mix(unlitEvening, unlitDay, uDaylight);
        baseGlass *= (0.48 + 0.52 * collarShadow);

        // Subtle warm spill from lit adjacent capsules onto unlit milk glass
        baseGlass += vec3(0.24, 0.12, 0.03) * uNeighborGlow * (0.4 + 0.6 * (1.0 - h)) * (1.0 - uGlow * 0.8);

        // Lit subsurface incandescent glow from inner filament core at y ~ 0.24
        vec3 corePos = vec3(0.0, 0.23, 0.0);
        float distCore = length((vLocalPos - corePos) * vec3(1.15, 0.92, 1.15));
        float coreFalloff = exp(-distCore * 3.1);

        // Rich physical amber gradient: warm cream-gold center -> molten honey -> deep amber rim
        vec3 deepAmber = vec3(0.95, 0.38, 0.05);
        vec3 honeyGold = vec3(1.18, 0.68, 0.18);
        vec3 creamCore = vec3(1.55, 1.24, 0.72);

        // Center of dome viewed head-on shows deeper internal warmth; grazing edges show thicker amber glass
        float innerTrans = clamp(coreFalloff * 0.92 + ndotv * 0.48, 0.0, 1.0);
        vec3 litColor = mix(deepAmber, honeyGold, smoothstep(0.12, 0.72, innerTrans));
        litColor = mix(litColor, creamCore, smoothstep(0.58, 1.0, innerTrans * (0.55 + 0.45 * ndotv)));

        // Subtle vertical luminance gradient so the top crown glows warmly from above (visible from top of stairs!)
        float crownWarmth = 0.82 + 0.28 * smoothstep(0.15, 0.85, h);
        litColor *= crownWarmth * (0.52 + 0.48 * collarShadow);

        // Slightly deeper amber along Fresnel silhouette edge for thick-glass realism
        litColor = mix(litColor, deepAmber * 1.05, fresnel * 0.48);

        // Scale intensity gently for evening vs daylight readability
        float glowBoost = mix(1.22, 1.02, uDaylight);
        vec3 color = mix(baseGlass, litColor * glowBoost, uGlow);

        // Soft studio glass specular highlight (keeps tactile frosted glass look even when lit)
        vec3 H1 = normalize(normalize((viewMatrix * vec4(Lkey, 0.0)).xyz) + Vw);
        float spec1 = pow(max(dot(Nv, H1), 0.0), 26.0) * mix(0.24, 0.42, uDaylight);
        vec3 H2 = normalize(normalize((viewMatrix * vec4(vec3(0.55, 0.65, 0.55), 0.0)).xyz) + Vw);
        float spec2 = pow(max(dot(Nv, H2), 0.0), 18.0) * 0.12;
        color += vec3(1.0, 0.96, 0.90) * (spec1 + spec2);

        // Subtle interactive hover highlight
        color += vec3(0.18, 0.14, 0.09) * uHover * (0.4 + 0.6 * fresnel);

        color += grain;

        // Soft filmic shoulder to prevent flat clipping inside shader before ACES tone mapping
        gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
      }
    `,
  });
}

export function mountLamp3D(options: Lamp3DOptions): Lamp3DController | null {
  const { container } = options;

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch {
    return null;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.position = 'relative';
  renderer.domElement.style.zIndex = '1';
  renderer.domElement.setAttribute('aria-hidden', 'true');

  container.innerHTML = '';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const eveningBg = new THREE.Color(0x141210);
  const daylightBg = new THREE.Color(0x23201c); // Soft warm sunlit plaster backdrop while maintaining crisp frame integration
  scene.background = eveningBg.clone();
  scene.fog = new THREE.FogExp2(0x141210, 0.064);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);

  // Environment maps for evening and daylight
  const eveningEnv = createStudioEnvironment(renderer, false);
  const daylightEnv = createStudioEnvironment(renderer, true);
  scene.environment = options.initialAmbience === 'daylight' ? daylightEnv : eveningEnv;

  // Procedural material maps
  const brushedMaps = createBrushedMetalMaps();
  const matteMaps = createMatteBlackMaps();
  const oakMaps = createOakTableTextures();
  const plasterTex = createPlasterWallTexture();
  const shadowTex = createContactShadowTexture();
  const haloTex = createHaloTexture();
  const engravingTex = createEngravingTexture();

  // Shared finishes
  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: 0xd0a25a,
    metalness: 0.91,
    roughness: 0.31,
    roughnessMap: brushedMaps.roughnessMap,
    bumpMap: brushedMaps.bumpMap,
    bumpScale: 0.008,
    envMapIntensity: 1.18,
  });

  const collarMaterial = new THREE.MeshStandardMaterial({
    color: 0xd8ad66,
    metalness: 0.93,
    roughness: 0.25,
    roughnessMap: brushedMaps.roughnessMap,
    bumpMap: brushedMaps.bumpMap,
    bumpScale: 0.005,
    envMapIntensity: 1.25,
  });

  const accentBrassMaterial = new THREE.MeshStandardMaterial({
    color: 0xd8aa5e,
    metalness: 0.94,
    roughness: 0.22,
    envMapIntensity: 1.3,
  });

  const plungerMaterial = new THREE.MeshStandardMaterial({
    color: 0xd7ab63,
    metalness: 0.92,
    roughness: 0.26,
    roughnessMap: brushedMaps.roughnessMap,
    bumpMap: brushedMaps.bumpMap,
    bumpScale: 0.006,
    envMapIntensity: 1.2,
  });

  const throatMaterial = new THREE.MeshStandardMaterial({
    color: 0x16120e,
    metalness: 0.35,
    roughness: 0.72,
  });

  const footMaterial = new THREE.MeshStandardMaterial({
    color: 0x171411,
    metalness: 0.05,
    roughness: 0.94,
  });

  const pipMaterial = new THREE.MeshStandardMaterial({
    color: 0x3b3123,
    metalness: 0.5,
    roughness: 0.65,
  });

  const applyFinishMaterials = (finish: Finish) => {
    if (finish === 'brass') {
      bodyMaterial.color.setHex(0xcfa056);
      bodyMaterial.metalness = 0.91;
      bodyMaterial.roughness = 0.31;
      bodyMaterial.roughnessMap = brushedMaps.roughnessMap;
      bodyMaterial.bumpMap = brushedMaps.bumpMap;
      bodyMaterial.bumpScale = 0.008;
      bodyMaterial.envMapIntensity = 1.18;

      collarMaterial.color.setHex(0xdab068);
      collarMaterial.metalness = 0.93;
      collarMaterial.roughness = 0.24;
      collarMaterial.roughnessMap = brushedMaps.roughnessMap;
      collarMaterial.bumpMap = brushedMaps.bumpMap;
      collarMaterial.envMapIntensity = 1.26;

      plungerMaterial.color.setHex(0xd6a85f);
      plungerMaterial.metalness = 0.92;
      plungerMaterial.roughness = 0.26;
      plungerMaterial.roughnessMap = brushedMaps.roughnessMap;
      plungerMaterial.bumpMap = brushedMaps.bumpMap;
      plungerMaterial.envMapIntensity = 1.22;

      pipMaterial.color.setHex(0x4b381e);
    } else {
      // Matte blackened metal (deep warm charcoal, micro-grain powder-coat)
      bodyMaterial.color.setHex(0x232220);
      bodyMaterial.metalness = 0.28;
      bodyMaterial.roughness = 0.64;
      bodyMaterial.roughnessMap = matteMaps.roughnessMap;
      bodyMaterial.bumpMap = matteMaps.bumpMap;
      bodyMaterial.bumpScale = 0.009;
      bodyMaterial.envMapIntensity = 0.95;

      collarMaterial.color.setHex(0x282624);
      collarMaterial.metalness = 0.34;
      collarMaterial.roughness = 0.52;
      collarMaterial.roughnessMap = matteMaps.roughnessMap;
      collarMaterial.bumpMap = matteMaps.bumpMap;
      collarMaterial.envMapIntensity = 1.05;

      plungerMaterial.color.setHex(0x262422);
      plungerMaterial.metalness = 0.32;
      plungerMaterial.roughness = 0.54;
      plungerMaterial.roughnessMap = matteMaps.roughnessMap;
      plungerMaterial.bumpMap = matteMaps.bumpMap;
      plungerMaterial.envMapIntensity = 1.02;

      pipMaterial.color.setHex(0xb89355);
    }
    bodyMaterial.needsUpdate = true;
    collarMaterial.needsUpdate = true;
    plungerMaterial.needsUpdate = true;
    pipMaterial.needsUpdate = true;
  };

  applyFinishMaterials(options.initialFinish);

  // Environment stage: smoked oak entryway console table + soft lime-plaster wall
  const tableMesh = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.4, 9.5),
    new THREE.MeshStandardMaterial({
      map: oakMaps.map,
      roughnessMap: oakMaps.roughnessMap,
      bumpMap: oakMaps.bumpMap,
      bumpScale: 0.015,
      roughness: 0.56,
      metalness: 0.04,
      envMapIntensity: 0.65,
    })
  );
  tableMesh.position.set(0, -0.2, 0.8);
  scene.add(tableMesh);

  // Crisp front edge molding detail on console table
  const tableLip = new THREE.Mesh(
    new THREE.BoxGeometry(24, 0.04, 0.06),
    new THREE.MeshStandardMaterial({
      color: 0x1b1510,
      roughness: 0.65,
      metalness: 0.05,
    })
  );
  tableLip.position.set(0, -0.015, 5.55);
  scene.add(tableLip);

  const wallMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(28, 12),
    new THREE.MeshStandardMaterial({
      map: plasterTex,
      roughness: 0.86,
      metalness: 0.02,
      envMapIntensity: 0.34,
    })
  );
  wallMesh.position.set(0, 4.2, -1.32);
  scene.add(wallMesh);

  // Contact shadow right beneath lamp on oak console
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(6.4, 2.8),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.92,
    })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.set(0, 0.002, 0.02);
  scene.add(contactShadow);

  // Lamp root group
  const lampGroup = new THREE.Group();
  scene.add(lampGroup);

  // Recessed dark cork/rubber shadow foot
  const footMesh = new THREE.Mesh(
    new THREE.BoxGeometry(4.74, 0.08, 1.38),
    footMaterial
  );
  footMesh.position.set(0, 0.04, 0.02);
  lampGroup.add(footMesh);

  // Solid machined main body
  const bodyGeom = createBodyGeometry();
  const bodyMesh = new THREE.Mesh(bodyGeom, bodyMaterial);
  lampGroup.add(bodyMesh);

  // Subtle recessed top deck inlay channel framing the 6 lanterns
  const deckGroove = new THREE.Mesh(
    new THREE.BoxGeometry(4.68, 0.012, 0.68),
    throatMaterial
  );
  deckGroove.position.set(0, DECK_Y - 0.001, DOME_Z);
  lampGroup.add(deckGroove);

  // Rear engraving plate ("PORCHLIGHT · DULUTH, MINNESOTA") visible when orbiting
  const rearEngraving = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.65),
    new THREE.MeshBasicMaterial({
      map: engravingTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    })
  );
  rearEngraving.position.set(0, 0.52, -0.852);
  rearEngraving.rotation.y = Math.PI;
  lampGroup.add(rearEngraving);

  // Tiny recessed machined brass fasteners on the rear corners
  const screwGeom = new THREE.CylinderGeometry(0.036, 0.036, 0.014, 16);
  screwGeom.rotateX(Math.PI / 2);
  const screwCoords: [number, number][] = [
    [-2.18, 0.24],
    [2.18, 0.24],
    [-2.18, 0.80],
    [2.18, 0.80],
  ];
  for (const [sx, sy] of screwCoords) {
    const screw = new THREE.Mesh(screwGeom, accentBrassMaterial);
    screw.position.set(sx, sy, -0.848);
    lampGroup.add(screw);
  }

  // Shared unit geometries for the 6 stations
  const collarGeom = createCollarGeometry();
  const brassWitnessGeom = new THREE.TorusGeometry(0.228, 0.009, 12, 40);
  brassWitnessGeom.rotateX(Math.PI / 2);
  const switchWitnessGeom = new THREE.TorusGeometry(0.145, 0.007, 10, 32);
  switchWitnessGeom.rotateX(Math.PI / 2);
  const domeGeom = createGlassDomeGeometry();
  const bezelGeom = createSwitchBezelGeometry();
  const plungerGeom = createSwitchPlungerGeometry();
  const pipGeom = new THREE.CylinderGeometry(0.019, 0.019, 0.008, 16);
  const hitboxGeom = new THREE.BoxGeometry(0.72, 1.38, 1.25);

  interface SwitchUnit {
    index: number;
    targetOn: boolean;
    glow: number;
    press: number;
    hover: number;
    domeMat: THREE.ShaderMaterial;
    plungerMesh: THREE.Mesh;
    pointLight: THREE.PointLight;
    haloSprite: THREE.Sprite;
    haloMat: THREE.SpriteMaterial;
    tableGlowMesh: THREE.Mesh;
    tableGlowMat: THREE.MeshBasicMaterial;
  }

  const units: SwitchUnit[] = [];
  const interactiveMeshes: THREE.Object3D[] = [];

  for (let i = 0; i < 6; i++) {
    const x = SWITCH_X[i];

    // 1. Turned collar at top deck
    const collar = new THREE.Mesh(collarGeom, collarMaterial);
    collar.position.set(x, DECK_Y - 0.002, DOME_Z);
    collar.userData.switchIndex = i;
    lampGroup.add(collar);

    // Subtle thin brass witness ring at the glass seat (gleams especially nicely on Black edition)
    const collarRing = new THREE.Mesh(brassWitnessGeom, accentBrassMaterial);
    collarRing.position.set(x, DECK_Y + 0.136, DOME_Z);
    lampGroup.add(collarRing);

    // 2. Thick frosted opal-glass capsule
    const domeMat = createGlassDomeMaterial();
    const initialOn = Boolean(options.initialSwitches[i]);
    domeMat.uniforms.uGlow.value = initialOn ? 1.0 : 0.0;
    domeMat.uniforms.uDaylight.value = options.initialAmbience === 'daylight' ? 1.0 : 0.0;

    const dome = new THREE.Mesh(domeGeom, domeMat);
    dome.position.set(x, DECK_Y + 0.06, DOME_Z);
    dome.userData.switchIndex = i;
    lampGroup.add(dome);
    interactiveMeshes.push(dome);

    // 3. Soft warm halo sprite around lit glass dome
    const haloMat = new THREE.SpriteMaterial({
      map: haloTex,
      color: 0xffa642,
      transparent: true,
      opacity: initialOn ? 0.56 : 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const haloSprite = new THREE.Sprite(haloMat);
    haloSprite.position.set(x, DECK_Y + 0.36, DOME_Z + 0.02);
    haloSprite.scale.set(1.65, 1.55, 1);
    lampGroup.add(haloSprite);

    // 4. Warm real-time PointLight illuminating brass deck, oak console, and plaster wall
    const pointLight = new THREE.PointLight(0xff9b38, initialOn ? 2.85 : 0.0, 6.6, 1.65);
    pointLight.position.set(x, DECK_Y + 0.44, DOME_Z - 0.02);
    lampGroup.add(pointLight);

    // 5. Soft additive amber spill directly onto the oak surface in front of each dome
    const tableGlowMat = new THREE.MeshBasicMaterial({
      map: haloTex,
      color: 0xff9430,
      transparent: true,
      opacity: initialOn ? 0.16 : 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const tableGlowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.3), tableGlowMat);
    tableGlowMesh.rotation.x = -Math.PI / 2;
    tableGlowMesh.position.set(x, 0.004, 0.72);
    scene.add(tableGlowMesh);

    // 6. Angled front mechanical push switch station
    const switchHolder = new THREE.Group();
    switchHolder.position.set(x, SWITCH_CENTER_Y, SWITCH_CENTER_Z);
    switchHolder.rotation.x = FACE_TILT_X;
    lampGroup.add(switchHolder);

    const bezel = new THREE.Mesh(bezelGeom, collarMaterial);
    bezel.userData.switchIndex = i;
    switchHolder.add(bezel);

    const throat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.144, 0.144, 0.02, 24),
      throatMaterial
    );
    throat.position.y = 0.008;
    switchHolder.add(throat);

    const switchRing = new THREE.Mesh(switchWitnessGeom, accentBrassMaterial);
    switchRing.position.y = 0.024;
    switchHolder.add(switchRing);

    const plungerMesh = new THREE.Mesh(plungerGeom, plungerMaterial);
    plungerMesh.position.y = initialOn ? -0.028 : 0.048;
    plungerMesh.userData.switchIndex = i;
    switchHolder.add(plungerMesh);
    interactiveMeshes.push(plungerMesh);

    // Minimal machined index dot beneath switch
    const pip = new THREE.Mesh(pipGeom, pipMaterial);
    pip.position.set(0, 0.002, 0.255);
    switchHolder.add(pip);

    // Generous invisible hitbox spanning both the front button and its dome for effortless clicking
    const hitbox = new THREE.Mesh(
      hitboxGeom,
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.set(x, 0.95, 0.35);
    hitbox.userData.switchIndex = i;
    lampGroup.add(hitbox);
    interactiveMeshes.push(hitbox);

    units.push({
      index: i,
      targetOn: initialOn,
      glow: initialOn ? 1.0 : 0.0,
      press: initialOn ? 1.0 : 0.0,
      hover: 0.0,
      domeMat,
      plungerMesh,
      pointLight,
      haloSprite,
      haloMat,
      tableGlowMesh,
      tableGlowMat,
    });
  }

  // Room lighting rig (smoothly interpolates between Evening twilight and Daylight morning)
  const hemiLight = new THREE.HemisphereLight(0xd8cbb8, 0x1d1712, 0.34);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffe9cc, 0.92);
  keyLight.position.set(-4.2, 6.2, 5.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xb8c8de, 0.38);
  rimLight.position.set(5.5, 4.0, -3.5);
  scene.add(rimLight);

  const frontFill = new THREE.DirectionalLight(0xffe1b8, 0.28);
  frontFill.position.set(1.8, 2.2, 6.5);
  scene.add(frontFill);

  // State variables
  let ambienceTarget = options.initialAmbience === 'daylight' ? 1.0 : 0.0;
  let ambienceCurr = ambienceTarget;
  let reducedMotion = options.reducedMotion;
  let hoveredIndex: number | null = null;

  // Camera orbit state (graceful damped spherical framing)
  const DEFAULT_AZIMUTH = -0.26; // Gentle three-quarter hero angle showing machined side bevel + all 6 switches
  const DEFAULT_POLAR = 1.15; // Slightly above eye-level so both frosted crowns and front buttons read unmistakably
  let targetAzimuth = DEFAULT_AZIMUTH;
  let targetPolar = DEFAULT_POLAR;
  let currAzimuth = DEFAULT_AZIMUTH;
  let currPolar = DEFAULT_POLAR;
  let pointerOffsetX = 0;
  let pointerOffsetY = 0;

  let cameraDist = 7.9;
  const lookTarget = new THREE.Vector3(0, 0.80, 0.05);

  let rafId = 0;
  let lastTime = performance.now();
  let needsRender = true;
  let disposed = false;

  const updateCameraFraming = (width: number, height: number) => {
    const aspect = Math.max(width / Math.max(height, 1), 0.55);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();

    // Adapt camera distance so the full 5.2-unit lamp always sits comfortably inside viewport from 320px to 1920px
    const vFovRad = THREE.MathUtils.degToRad(camera.fov);
    const hFovRad = 2 * Math.atan(Math.tan(vFovRad / 2) * aspect);
    const desiredWidth = 6.55;
    const distForWidth = desiredWidth / (2 * Math.tan(hFovRad / 2));
    const distForHeight = 3.15 / (2 * Math.tan(vFovRad / 2));
    cameraDist = Math.max(6.8, Math.min(12.8, Math.max(distForWidth, distForHeight)));
  };

  const resize = () => {
    const rect = container.getBoundingClientRect();
    const width = Math.max(1, Math.floor(rect.width));
    const height = Math.max(1, Math.floor(rect.height));
    renderer.setSize(width, height, false);
    updateCameraFraming(width, height);
    needsRender = true;
  };

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(container);
  resize();

  // Pointer interaction: raycast click to toggle switch, drag to gently inspect brass chamfers
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let isDragging = false;
  let dragMoved = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartAz = 0;
  let dragStartPol = 0;

  const getHitSwitch = (clientX: number, clientY: number): number | null => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(interactiveMeshes, false);
    if (hits.length > 0) {
      const idx = hits[0].object.userData.switchIndex;
      if (typeof idx === 'number') return idx;
    }
    return null;
  };

  const setHovered = (idx: number | null) => {
    if (hoveredIndex === idx) return;
    hoveredIndex = idx;
    renderer.domElement.style.cursor = isDragging
      ? 'grabbing'
      : idx !== null
        ? 'pointer'
        : 'grab';
    options.onHoverSwitch?.(idx);
    needsRender = true;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    isDragging = true;
    dragMoved = false;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragStartAz = targetAzimuth;
    dragStartPol = targetPolar;
    renderer.domElement.setPointerCapture(e.pointerId);
    renderer.domElement.style.cursor = 'grabbing';
  };

  const onPointerMove = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0 && !reducedMotion) {
      pointerOffsetX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.08;
      pointerOffsetY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.05;
      needsRender = true;
    }

    if (isDragging) {
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      if (Math.hypot(dx, dy) > 6) {
        dragMoved = true;
      }
      if (dragMoved) {
        targetAzimuth = THREE.MathUtils.clamp(
          dragStartAz - dx * 0.0055,
          -1.15,
          1.15
        );
        targetPolar = THREE.MathUtils.clamp(
          dragStartPol - dy * 0.0042,
          0.62,
          1.40
        );
        needsRender = true;
      }
      return;
    }

    const hit = getHitSwitch(e.clientX, e.clientY);
    setHovered(hit);
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!isDragging) return;
    isDragging = false;
    if (renderer.domElement.hasPointerCapture(e.pointerId)) {
      renderer.domElement.releasePointerCapture(e.pointerId);
    }

    if (!dragMoved) {
      const hit = getHitSwitch(e.clientX, e.clientY);
      if (hit !== null) {
        options.onToggleSwitch(hit);
      }
    }

    const hitAfter = getHitSwitch(e.clientX, e.clientY);
    renderer.domElement.style.cursor = hitAfter !== null ? 'pointer' : 'grab';
    setHovered(hitAfter);
  };

  const onPointerLeave = () => {
    if (!isDragging) {
      pointerOffsetX = 0;
      pointerOffsetY = 0;
      setHovered(null);
      needsRender = true;
    }
  };

  const onDoubleClick = () => {
    targetAzimuth = DEFAULT_AZIMUTH;
    targetPolar = DEFAULT_POLAR;
    needsRender = true;
  };

  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointercancel', onPointerUp);
  renderer.domElement.addEventListener('pointerleave', onPointerLeave);
  renderer.domElement.addEventListener('dblclick', onDoubleClick);

  // Render loop: smoothly animates transitions and rests quietly when settled
  const applyRoomLighting = (dayMix: number) => {
    hemiLight.intensity = THREE.MathUtils.lerp(0.42, 1.32, dayMix);
    keyLight.intensity = THREE.MathUtils.lerp(1.12, 2.55, dayMix);
    rimLight.intensity = THREE.MathUtils.lerp(0.48, 0.92, dayMix);
    frontFill.intensity = THREE.MathUtils.lerp(0.42, 0.88, dayMix);
    renderer.toneMappingExposure = THREE.MathUtils.lerp(1.12, 1.18, dayMix);
    scene.background = eveningBg.clone().lerp(daylightBg, dayMix);
    (scene.fog as THREE.FogExp2).color.copy(scene.background as THREE.Color);
    scene.environment = dayMix > 0.5 ? daylightEnv : eveningEnv;
  };

  applyRoomLighting(ambienceCurr);

  const tick = (now: number) => {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    let activeMotion = false;

    // 1. Ambience interpolation
    if (Math.abs(ambienceTarget - ambienceCurr) > 0.001) {
      ambienceCurr = reducedMotion
        ? ambienceTarget
        : THREE.MathUtils.damp(ambienceCurr, ambienceTarget, 5.5, dt);
      applyRoomLighting(ambienceCurr);
      activeMotion = true;
    }

    // 2. Per-switch glow, plunger detent travel, halo, and light intensity
    for (let i = 0; i < 6; i++) {
      const u = units[i];
      const glowTarget = u.targetOn ? 1.0 : 0.0;
      const pressTarget = u.targetOn ? 1.0 : 0.0;
      const hoverTarget = hoveredIndex === i ? 1.0 : 0.0;

      if (reducedMotion) {
        if (u.glow !== glowTarget || u.press !== pressTarget || u.hover !== hoverTarget) {
          u.glow = glowTarget;
          u.press = pressTarget;
          u.hover = hoverTarget;
          activeMotion = true;
        }
      } else {
        // Organic incandescent warm-up & soft decay
        const glowRate = glowTarget > u.glow ? 8.2 : 5.4;
        if (Math.abs(glowTarget - u.glow) > 0.0008) {
          u.glow = THREE.MathUtils.damp(u.glow, glowTarget, glowRate, dt);
          activeMotion = true;
        } else {
          u.glow = glowTarget;
        }

        // Crisp tactile mechanical plunger travel
        if (Math.abs(pressTarget - u.press) > 0.0008) {
          u.press = THREE.MathUtils.damp(u.press, pressTarget, 18.0, dt);
          activeMotion = true;
        } else {
          u.press = pressTarget;
        }

        if (Math.abs(hoverTarget - u.hover) > 0.001) {
          u.hover = THREE.MathUtils.damp(u.hover, hoverTarget, 10.0, dt);
          activeMotion = true;
        } else {
          u.hover = hoverTarget;
        }
      }

      // Compute subtle cross-bleed from immediate neighbors
      const leftGlow = i > 0 ? units[i - 1].glow : 0;
      const rightGlow = i < 5 ? units[i + 1].glow : 0;
      const neighborGlow = Math.min(1.0, (leftGlow + rightGlow) * 0.65);

      u.domeMat.uniforms.uGlow.value = u.glow;
      u.domeMat.uniforms.uDaylight.value = ambienceCurr;
      u.domeMat.uniforms.uHover.value = u.hover;
      u.domeMat.uniforms.uNeighborGlow.value = neighborGlow;

      // Plunger physical travel: proud (+0.048) when OFF, latched inward (-0.028) when ON
      u.plungerMesh.position.y = THREE.MathUtils.lerp(0.048, -0.028, u.press);

      // Warm point light intensity and atmospheric halo
      const lightScale = THREE.MathUtils.lerp(2.95, 1.5, ambienceCurr);
      u.pointLight.intensity = u.glow * lightScale;

      const haloScale = THREE.MathUtils.lerp(0.58, 0.24, ambienceCurr);
      u.haloMat.opacity = u.glow * haloScale;
      const s = 1.35 + u.glow * 0.44;
      u.haloSprite.scale.set(s, s * 0.92, 1);

      u.tableGlowMat.opacity = u.glow * THREE.MathUtils.lerp(0.17, 0.06, ambienceCurr);
    }

    // 3. Camera smooth framing
    const goalAz = targetAzimuth + (reducedMotion ? 0 : pointerOffsetX);
    const goalPol = targetPolar + (reducedMotion ? 0 : pointerOffsetY);

    if (
      Math.abs(goalAz - currAzimuth) > 0.0005 ||
      Math.abs(goalPol - currPolar) > 0.0005
    ) {
      if (reducedMotion) {
        currAzimuth = targetAzimuth;
        currPolar = targetPolar;
      } else {
        currAzimuth = THREE.MathUtils.damp(currAzimuth, goalAz, 6.5, dt);
        currPolar = THREE.MathUtils.damp(currPolar, goalPol, 6.5, dt);
      }
      activeMotion = true;
    }

    const sinP = Math.sin(currPolar);
    camera.position.set(
      lookTarget.x + cameraDist * sinP * Math.sin(currAzimuth),
      lookTarget.y + cameraDist * Math.cos(currPolar),
      lookTarget.z + cameraDist * sinP * Math.cos(currAzimuth)
    );
    camera.lookAt(lookTarget);

    if (activeMotion || needsRender) {
      renderer.render(scene, camera);
      needsRender = false;
    }
  };

  // Immediate synchronous first render for instant visual paint
  {
    const sinP = Math.sin(currPolar);
    camera.position.set(
      lookTarget.x + cameraDist * sinP * Math.sin(currAzimuth),
      lookTarget.y + cameraDist * Math.cos(currPolar),
      lookTarget.z + cameraDist * sinP * Math.cos(currAzimuth)
    );
    camera.lookAt(lookTarget);
    renderer.render(scene, camera);
  }

  rafId = requestAnimationFrame(tick);

  return {
    setSwitches(switches: boolean[]) {
      for (let i = 0; i < 6; i++) {
        units[i].targetOn = Boolean(switches[i]);
      }
      needsRender = true;
    },
    setFinish(finish: Finish) {
      applyFinishMaterials(finish);
      needsRender = true;
    },
    setAmbience(ambience: Ambience) {
      ambienceTarget = ambience === 'daylight' ? 1.0 : 0.0;
      needsRender = true;
    },
    setReducedMotion(reduced: boolean) {
      reducedMotion = reduced;
      if (reduced) {
        pointerOffsetX = 0;
        pointerOffsetY = 0;
      }
      needsRender = true;
    },
    resetView() {
      targetAzimuth = DEFAULT_AZIMUTH;
      targetPolar = DEFAULT_POLAR;
      needsRender = true;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointercancel', onPointerUp);
      renderer.domElement.removeEventListener('pointerleave', onPointerLeave);
      renderer.domElement.removeEventListener('dblclick', onDoubleClick);
      eveningEnv.dispose();
      daylightEnv.dispose();
      renderer.dispose();
    },
  };
}
