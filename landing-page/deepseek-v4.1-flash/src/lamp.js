import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const NUMBER_WORDS = ['No one', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
const DEFAULT_ACTIVE = [1, 4];
const PANE_COUNT = 6;

function makeGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, 128, 256);
  const gradient = ctx.createRadialGradient(64, 148, 4, 64, 140, 126);
  gradient.addColorStop(0, '#ffefca');
  gradient.addColorStop(0.2, '#ffd18c');
  gradient.addColorStop(0.46, '#ffad55');
  gradient.addColorStop(0.78, '#d56c1f');
  gradient.addColorStop(1, '#4a1f06');
  ctx.save();
  ctx.translate(64, 128);
  ctx.scale(0.62, 1.0);
  ctx.translate(-64, -128);
  ctx.fillStyle = gradient;
  ctx.fillRect(-64, -160, 256, 520);
  ctx.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeSpriteTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gradient.addColorStop(0, 'rgba(255, 224, 174, 0.95)');
  gradient.addColorStop(0.25, 'rgba(255, 179, 92, 0.62)');
  gradient.addColorStop(0.55, 'rgba(255, 141, 54, 0.22)');
  gradient.addColorStop(1, 'rgba(255, 130, 40, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function makeFloorTexture(inner, mid, outer) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.save();
  ctx.translate(128, 128);
  ctx.scale(1, 0.5);
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 128);
  gradient.addColorStop(0, inner);
  gradient.addColorStop(0.55, mid);
  gradient.addColorStop(1, outer);
  ctx.fillStyle = gradient;
  ctx.fillRect(-128, -128, 256, 256);
  ctx.restore();
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export async function initLamp() {
  const stage = document.querySelector('[data-stage]');
  const canvas = stage?.querySelector('[data-lamp-canvas]');
  if (!stage || !canvas) return;

  const switchButtons = [...stage.querySelectorAll('[data-switch]')];
  const finishButtons = [...stage.querySelectorAll('[data-finish]')];
  const statusEl = stage.querySelector('[data-status]');
  const arch = stage.querySelector('.stage__arch');

  const active = new Set(DEFAULT_ACTIVE);
  let finish = 'brass';
  let lamp = null;
  let reducing = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', (event) => {
    reducing = event.matches;
    if (lamp) lamp.setReduced(reducing);
  });

  function paintUI() {
    for (const button of switchButtons) {
      const index = Number(button.dataset.switch);
      button.setAttribute('aria-pressed', String(active.has(index)));
    }
    for (const button of finishButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.finish === finish));
    }
    stage.dataset.variant = finish;
    const count = active.size;
    stage.classList.toggle('is-lit', count > 0);
    stage.style.setProperty('--lit', String(count));
    if (statusEl) {
      if (count === 0) statusEl.textContent = 'The house is dark.';
      else if (count === 6) statusEl.textContent = 'Everyone is home.';
      else statusEl.textContent = `${NUMBER_WORDS[count]} ${count === 1 ? 'person is' : 'people are'} home.`;
    }
    if (lamp) lamp.sync();
  }

  function toggle(index) {
    if (active.has(index)) active.delete(index);
    else active.add(index);
    paintUI();
  }

  function setFinish(next) {
    finish = next;
    paintUI();
  }

  for (const button of switchButtons) {
    button.addEventListener('click', () => toggle(Number(button.dataset.switch)));
  }
  for (const button of finishButtons) {
    button.addEventListener('click', () => setFinish(button.dataset.finish));
  }

  paintUI();

  try {
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    if (!renderer.capabilities.isWebGL2) throw new Error('WebGL2 is not available');
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.92;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 40);
    const target = new THREE.Vector3(0, 1.27, 0);
    const cameraBase = new THREE.Vector3(2.5, 2.28, 7.35);
    camera.position.copy(cameraBase);
    camera.lookAt(target);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const environment = new RoomEnvironment();
    const envTexture = pmrem.fromScene(environment, 0.035).texture;
    scene.environment = envTexture;
    scene.environmentIntensity = 0.46;
    environment.dispose?.();
    pmrem.dispose();

    const keyLight = new THREE.DirectionalLight(0xfff0da, 1.5);
    keyLight.position.set(4.5, 6, 5.5);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xb9cfff, 0.5);
    fillLight.position.set(-5, 3.2, 4);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xffc98a, 1.1);
    rimLight.position.set(-2.5, 4.5, -4.5);
    scene.add(rimLight);

    const paneLight = new THREE.PointLight(0xff9d4a, 0, 5, 2);
    paneLight.position.set(0, 1.3, 1.15);
    scene.add(paneLight);

    const brass = new THREE.MeshPhysicalMaterial({
      color: 0xd0a05b,
      metalness: 1,
      roughness: 0.27,
      clearcoat: 0.22,
      clearcoatRoughness: 0.3,
      envMapIntensity: 1.05,
    });
    const brassKey = new THREE.MeshPhysicalMaterial({
      color: 0xdea95e,
      metalness: 1,
      roughness: 0.22,
      clearcoat: 0.3,
      clearcoatRoughness: 0.25,
      envMapIntensity: 1.15,
    });
    const brassDeep = new THREE.MeshPhysicalMaterial({
      color: 0x866335,
      metalness: 0.95,
      roughness: 0.36,
      envMapIntensity: 0.8,
    });
    const black = new THREE.MeshPhysicalMaterial({
      color: 0x181817,
      metalness: 0.55,
      roughness: 0.34,
      clearcoat: 0.55,
      clearcoatRoughness: 0.32,
      envMapIntensity: 1.35,
    });
    const blackKey = new THREE.MeshPhysicalMaterial({
      color: 0x222220,
      metalness: 0.5,
      roughness: 0.28,
      clearcoat: 0.6,
      clearcoatRoughness: 0.28,
      envMapIntensity: 1.4,
    });
    const blackDeep = new THREE.MeshPhysicalMaterial({
      color: 0x0c0c0b,
      metalness: 0.4,
      roughness: 0.48,
      envMapIntensity: 0.8,
    });
    const dotOffBrass = new THREE.MeshStandardMaterial({ color: 0x4b351b, roughness: 0.45, metalness: 0.6 });
    const dotOffBlack = new THREE.MeshStandardMaterial({ color: 0x10100f, roughness: 0.45, metalness: 0.4 });
    const dotOn = new THREE.MeshStandardMaterial({
      color: 0xfff0d2,
      emissive: 0xffb358,
      emissiveIntensity: 2.6,
      roughness: 0.35,
      toneMapped: true,
    });

    const finishes = { brass, key: brassKey, deep: brassDeep };
    const finishesBlack = { brass: black, key: blackKey, deep: blackDeep };
    const frameMeshes = [];
    const keyMeshes = [];

    function frameMesh(geometry, type, position) {
      const mesh = new THREE.Mesh(geometry, finishes[type]);
      mesh.position.set(position[0], position[1], position[2]);
      mesh.userData.finishType = type;
      frameMeshes.push(mesh);
      return mesh;
    }

    const lampGroup = new THREE.Group();
    scene.add(lampGroup);

    const body = new THREE.Group();
    lampGroup.add(body);

    const addFrame = (geometry, type, x, y, z) => {
      const mesh = frameMesh(geometry, type, [x, y, z]);
      body.add(mesh);
      return mesh;
    };

    const depthBase = 0.92;
    const baseTop = 0.075 + 0.43;
    const glassTop = 2.195;
    const glassHeight = glassTop - 0.575;
    const glassCenterY = (glassTop + 0.575) / 2;

    addFrame(new RoundedBoxGeometry(1.78, 0.085, 0.74, 3, 0.03), 'deep', 0, 0.0425, 0);
    addFrame(new RoundedBoxGeometry(2.08, 0.43, depthBase, 5, 0.11), 'brass', 0, 0.075 + 0.215, 0);
    addFrame(new RoundedBoxGeometry(1.93, 0.07, 0.8, 4, 0.035), 'brass', 0, baseTop + 0.035, 0.02);
    addFrame(new RoundedBoxGeometry(2.16, 0.24, 0.9, 5, 0.075), 'brass', 0, glassTop + 0.12, 0);
    addFrame(new RoundedBoxGeometry(1.48, 0.11, 0.56, 4, 0.055), 'brass', 0, glassTop + 0.24 + 0.055, 0);

    const paneGeometry = new RoundedBoxGeometry(0.25333, glassHeight, 0.66, 4, 0.034);
    const mullionGeometry = new RoundedBoxGeometry(0.03, glassHeight, 0.7, 3, 0.012);
    const postGeometry = new RoundedBoxGeometry(0.085, glassHeight, 0.085, 3, 0.028);
    const railGeometry = new RoundedBoxGeometry(1.76, 0.055, 0.71, 4, 0.025);

    const paneCenters = [];
    for (let i = 0; i < PANE_COUNT; i += 1) {
      paneCenters.push(-0.708333 + i * 0.283333);
    }

    const glowTexture = makeGlowTexture();
    const spriteTexture = makeSpriteTexture();
    const offColor = new THREE.Color(0x8b867b);
    const onColor = new THREE.Color(0xffd18a);

    const panes = paneCenters.map((x) => {
      const material = new THREE.MeshPhysicalMaterial({
        color: offColor.clone(),
        roughness: 0.46,
        metalness: 0,
        clearcoat: 0.4,
        clearcoatRoughness: 0.5,
        envMapIntensity: 0.55,
        emissive: 0xffffff,
        emissiveMap: glowTexture,
        emissiveIntensity: 0,
      });
      const mesh = new THREE.Mesh(paneGeometry, material);
      mesh.position.set(x, glassCenterY, 0);
      body.add(mesh);
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: spriteTexture,
          color: 0xffffff,
          transparent: true,
          opacity: 0,
          depthWrite: false,
          depthTest: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }),
      );
      sprite.position.set(x, glassCenterY - 0.02, 0.5);
      sprite.scale.set(0.98, 2.34, 1);
      sprite.renderOrder = 4;
      body.add(sprite);
      return { mesh, material, sprite, value: 0 };
    });

    const sideGlassMaterial = new THREE.MeshPhysicalMaterial({
      color: offColor.clone(),
      roughness: 0.5,
      metalness: 0,
      clearcoat: 0.35,
      clearcoatRoughness: 0.55,
      envMapIntensity: 0.5,
      emissive: 0xffffff,
      emissiveMap: glowTexture,
      emissiveIntensity: 0,
    });
    const sideGeometry = new RoundedBoxGeometry(0.05, glassHeight - 0.05, 0.59, 3, 0.024);
    const sideLeft = new THREE.Mesh(sideGeometry, sideGlassMaterial);
    sideLeft.position.set(-0.874, glassCenterY, 0);
    body.add(sideLeft);
    const sideRight = new THREE.Mesh(sideGeometry, sideGlassMaterial.clone());
    sideRight.position.set(0.874, glassCenterY, 0);
    body.add(sideRight);
    const sidePanes = [sideLeft, sideRight];

    for (const boundary of [-0.566667, -0.283333, 0, 0.283333, 0.566667]) {
      addFrame(mullionGeometry, 'brass', boundary, glassCenterY, 0.005);
    }
    for (const side of [-1, 1]) {
      addFrame(postGeometry, 'brass', side * 0.8775, glassCenterY, 0.335);
      addFrame(postGeometry, 'brass', side * 0.8775, glassCenterY, -0.335);
    }
    addFrame(railGeometry, 'brass', 0, 0.605, 0.02);
    addFrame(railGeometry, 'brass', 0, glassTop - 0.035, 0.02);

    const keyGeometry = new RoundedBoxGeometry(0.168, 0.21, 0.12, 4, 0.045);
    const dotGeometry = new THREE.SphereGeometry(0.022, 18, 12);
    const keys = paneCenters.map((x, index) => {
      const key = new THREE.Mesh(keyGeometry, finishes.key);
      key.position.set(x, 0.305, 0.5);
      key.userData.finishType = 'key';
      key.userData.switchIndex = index;
      frameMeshes.push(key);
      body.add(key);
      const dot = new THREE.Mesh(dotGeometry, finishes.deep === brassDeep ? dotOffBrass : dotOffBlack);
      dot.position.set(x, 0.305, 0.562);
      dot.userData.switchIndex = index;
      body.add(dot);
      keyMeshes.push(key);
      return { key, dot, pressed: 0 };
    });

    const floorShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.35, 1.45),
      new THREE.MeshBasicMaterial({
        map: makeFloorTexture('rgba(0,0,0,0.72)', 'rgba(0,0,0,0.36)', 'rgba(0,0,0,0)'),
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    floorShadow.rotation.x = -Math.PI / 2;
    floorShadow.position.set(0.06, 0.002, 0.1);
    scene.add(floorShadow);

    const floorGlow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.9, 1.9),
      new THREE.MeshBasicMaterial({
        map: makeFloorTexture('rgba(255,203,132,0.8)', 'rgba(255,151,69,0.34)', 'rgba(255,130,40,0)'),
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    );
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.position.set(0.05, 0.004, 0.14);
    scene.add(floorGlow);

    let width = 1;
    let height = 1;
    function resize() {
      const rect = canvas.parentElement.getBoundingClientRect();
      width = Math.max(1, Math.round(rect.width));
      height = Math.max(1, Math.round(rect.height));
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(canvas.parentElement);
    resize();

    let pointerX = 0;
    let pointerY = 0;
    let tiltX = 0;
    let tiltY = 0;
    let disposed = false;
    let visible = true;
    let lastTime = performance.now();

    function applyFinish() {
      const set = finish === 'brass' ? finishes : finishesBlack;
      for (const mesh of frameMeshes) mesh.material = set[mesh.userData.finishType];
      const dotOff = finish === 'brass' ? dotOffBrass : dotOffBlack;
      for (const { dot } of keys) {
        if (dot.material !== dotOn) dot.material = dotOff;
      }
    }

    function syncState() {
      applyFinish();
      for (const keyState of keys) {
        const index = keyState.key.userData.switchIndex;
        const on = active.has(index);
        keyState.dot.material = on ? dotOn : finish === 'brass' ? dotOffBrass : dotOffBlack;
        if (reducing) {
          keyState.pressed = on ? 1 : 0;
          keyState.key.position.z = 0.5 - keyState.pressed * 0.034;
          keyState.dot.position.z = 0.562 - keyState.pressed * 0.034;
        }
      }
    }

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPoint = null;

    function pick(event) {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(keyMeshes, false);
      if (!hits.length) return -1;
      return hits[0].object.userData.switchIndex;
    }

    canvas.addEventListener('pointerdown', (event) => {
      downPoint = { x: event.clientX, y: event.clientY };
    });
    canvas.addEventListener('pointerup', (event) => {
      if (!downPoint) return;
      const moved = Math.hypot(event.clientX - downPoint.x, event.clientY - downPoint.y);
      downPoint = null;
      if (moved > 8) return;
      const hit = pick(event);
      if (hit >= 0) toggle(hit);
    });
    canvas.addEventListener('pointermove', (event) => {
      if (event.pointerType === 'mouse') {
        const rect = arch.getBoundingClientRect();
        pointerX = Math.max(-1, Math.min(1, ((event.clientX - rect.left) / rect.width) * 2 - 1));
        pointerY = Math.max(-1, Math.min(1, ((event.clientY - rect.top) / rect.height) * 2 - 1));
        canvas.style.cursor = pick(event) >= 0 ? 'pointer' : 'default';
      }
    });
    arch.addEventListener('pointerleave', () => {
      pointerX = 0;
      pointerY = 0;
    });

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
      },
      { threshold: 0.01 },
    );
    intersectionObserver.observe(stage);

    function render() {
      renderer.render(scene, camera);
    }

    function update(time) {
      if (disposed) return;
      const elapsed = (time - lastTime) / 1000;
      const dt = Number.isFinite(elapsed) && elapsed > 0 ? Math.min(0.05, elapsed) : 0.016;
      lastTime = time;
      if (visible && !document.hidden) {
        const smooth = reducing ? 1 : 1 - Math.exp(-dt * 8.5);
        let litTotal = 0;
        for (let i = 0; i < panes.length; i += 1) {
          const pane = panes[i];
          const on = active.has(i) ? 1 : 0;
          pane.value += (on - pane.value) * (reducing ? 1 : 1 - Math.exp(-dt * (on ? 7.5 : 9)));
          if (Math.abs(on - pane.value) < 0.001) pane.value = on;
          pane.value = Math.max(0, Math.min(1, pane.value));
          litTotal += pane.value;
          const v = pane.value;
          pane.material.emissiveIntensity = 0.025 + v * v * 1.62;
          pane.material.color.copy(offColor).lerp(onColor, v * 0.88);
          pane.sprite.material.opacity = Math.pow(v, 1.2) * 0.62;
          const keyState = keys[i];
          const targetPress = on;
          if (!reducing) keyState.pressed += (targetPress - keyState.pressed) * (1 - Math.exp(-dt * 18));
          else keyState.pressed = targetPress;
          keyState.key.position.z = 0.5 - keyState.pressed * 0.034;
          keyState.dot.position.z = 0.562 - keyState.pressed * 0.034;
        }
        const avg = Math.min(1, litTotal / PANE_COUNT);
        const sideGlow = Math.min(1, litTotal / 2.5);
        for (const side of sidePanes) {
          side.material.emissiveIntensity = 0.025 + sideGlow * sideGlow * 2.1;
          side.material.color.copy(offColor).lerp(onColor, sideGlow * 0.8);
        }
        paneLight.intensity = litTotal * 4.6 + avg * 2.2;
        floorGlow.material.opacity = Math.min(1, litTotal * 0.7) * 0.55;

        const targetTiltY = reducing ? 0 : pointerX * 0.11;
        const targetTiltX = reducing ? 0 : pointerY * 0.035;
        tiltY += (targetTiltY - tiltY) * smooth;
        tiltX += (targetTiltX - tiltX) * smooth;
        lampGroup.rotation.y = tiltY;
        lampGroup.rotation.x = tiltX;
        render();
      }
      requestAnimationFrame(update);
    }

    function setReduced(value) {
      if (value) {
        for (const pane of panes) pane.value = active.has(panes.indexOf(pane)) ? 1 : 0;
        pointerX = 0;
        pointerY = 0;
        tiltX = 0;
        tiltY = 0;
        lampGroup.rotation.set(0, 0, 0);
      }
    }

    lamp = {
      sync: syncState,
      setReduced,
      capture() {
        renderer.render(scene, camera);
        return canvas.toDataURL('image/png');
      },
      dispose() {
        disposed = true;
        observer.disconnect();
        intersectionObserver.disconnect();
        renderer.dispose();
      },
      get ready() {
        return true;
      },
    };

    syncState();
    render();
    stage.classList.add('has-webgl');
    requestAnimationFrame(update);

    window.__porchlightLamp = {
      capture(mode = 'default') {
        if (mode === 'empty') active.clear();
        else if (mode === 'default') {
          active.clear();
          DEFAULT_ACTIVE.forEach((value) => active.add(value));
        }
        paintUI();
        for (const pane of panes) pane.value = active.has(panes.indexOf(pane)) ? 1 : 0;
        syncState();
        // settle pressed keys immediately
        for (const keyState of keys) {
          const on = active.has(keyState.key.userData.switchIndex);
          keyState.pressed = on ? 1 : 0;
          keyState.key.position.z = 0.5 - keyState.pressed * 0.034;
          keyState.dot.position.z = 0.562 - keyState.pressed * 0.034;
        }
        return lamp.capture();
      },
      toggle,
      setFinish,
    };
  } catch (error) {
    stage.classList.add('is-fallback');
    console.warn('Porchlight lamp: using still illustration.', error);
    lamp = null;
  }
}
