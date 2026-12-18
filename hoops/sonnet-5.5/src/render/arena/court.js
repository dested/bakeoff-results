// The glossy parquet floor: tiled plank texture + painted-line map + planar reflection of the arena (high/medium quality).
import * as THREE from 'three';
import { FLOOR_W, FLOOR_H, WOOD_TILE, makeCanvas, makeWoodCanvas, paintCourt, canvasTexture } from './textures.js';

export function createCourt({ renderer, q, group, hideInReflection }) {
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const paintW = q.paintRes, paintH = Math.round((paintW * FLOOR_H) / FLOOR_W);
  const paintCanvas = makeCanvas(paintW, paintH);
  const paintTex = canvasTexture(paintCanvas, { premultiply: true, aniso });
  const woodTex = canvasTexture(makeWoodCanvas(q.woodRes), { repeat: true, aniso });

  // planar reflection target (mip-mapped so we can blur by sampling a higher LOD)
  const useRefl = q.reflection > 0;
  let reflRT = null;
  if (useRefl) {
    reflRT = new THREE.WebGLRenderTarget(512, 288, {
      type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      depthBuffer: true,
    });
  }
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1);
  blank.needsUpdate = true;

  const uniforms = {
    uPaint: { value: paintTex }, uWood: { value: woodTex }, uRefl: { value: reflRT ? reflRT.texture : blank },
    uReflMatrix: { value: new THREE.Matrix4() }, uReflAmt: { value: useRefl ? 1 : 0 },
    uFocus: { value: new THREE.Vector2() }, uWoodTile: { value: 1 / WOOD_TILE }, uGlow: { value: 0 },
    uLodBias: { value: useRefl ? Math.log2(0.5 / q.reflection) : 0 }, // keeps the reflection blur the same at every reflection resolution
  };

  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.24, metalness: 0.0, envMapIntensity: 1.0 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec2 vFloorUv; varying vec3 vFloorPos; varying vec4 vReflCoord; uniform mat4 uReflMatrix;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFloorUv = uv; vec4 fwp = modelMatrix * vec4(transformed, 1.0); vFloorPos = fwp.xyz; vReflCoord = uReflMatrix * fwp;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vFloorUv; varying vec3 vFloorPos; varying vec4 vReflCoord;
        uniform sampler2D uPaint, uWood, uRefl; uniform float uReflAmt, uWoodTile, uGlow, uLodBias; uniform vec2 uFocus;
        float fhash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(fhash(i), fhash(i+vec2(1,0)), f.x), mix(fhash(i+vec2(0,1)), fhash(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `
        vec3 fWood = texture2D(uWood, vFloorPos.xz * uWoodTile).rgb;
        vec4 fPaint = texture2D(uPaint, vFloorUv);
        float fL = dot(fWood, vec3(0.299, 0.587, 0.114));
        vec3 fBase = fWood * (1.0 - fPaint.a) + fPaint.rgb * mix(1.0, fL / 0.34, 0.5);
        float fN = fnoise(vFloorPos.xz * 0.22) * 0.6 + fnoise(vFloorPos.xz * 1.3) * 0.4;
        float fWear = fnoise(vFloorPos.xz * 3.1 + 7.0) * fnoise(vFloorPos.xz * 0.45);
        vec2 fd = vFloorPos.xz - uFocus;
        float fPool = exp(-dot(fd, fd) / 160.0);
        fBase *= 0.8 * (0.90 + 0.14 * fN) * (0.7 + 0.45 * fPool);
        diffuseColor.rgb *= fBase;`)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = clamp(roughness * (0.85 + 0.5 * fWear) + (1.0 - fL) * 0.06 - fPaint.a * 0.03, 0.12, 0.9);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec3 fV = normalize(vViewPosition);
          float fNoV = clamp(dot(normal, fV), 0.0, 1.0);
          float fFres = 0.05 + 0.95 * pow(1.0 - fNoV, 4.0);
          vec2 fr = vReflCoord.xy / vReflCoord.w;
          fr += (fWood.rg - vec2(0.45, 0.3)) * 0.006;
          float fLod = max(0.0, 0.5 + roughnessFactor * 3.2 - uLodBias);
          vec3 fRefl = textureLod(uRefl, fr, fLod).rgb;
          totalEmissiveRadiance += fRefl * (0.3 + 0.8 * fFres) * uReflAmt * (1.15 - roughnessFactor) * (0.85 + 0.3 * fWear);
          totalEmissiveRadiance += vec3(1.0, 0.7, 0.4) * uGlow * 0.05 * fPool;
        }`);
  };

  const geo = new THREE.PlaneGeometry(FLOOR_W, FLOOR_H);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'court';
  mesh.receiveShadow = true;
  group.add(mesh);

  // ---- planar reflection (Reflector-style, specialised for the plane y = 0) ----------------------------------------
  const rcam = new THREE.PerspectiveCamera();
  const camPos = new THREE.Vector3(), fwd = new THREE.Vector3(), up = new THREE.Vector3(), tgt = new THREE.Vector3();
  const rot = new THREE.Matrix4(), size = new THREE.Vector2();
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  let rtW = 0, rtH = 0, reflFrame = -1;

  if (useRefl) {
    mesh.onBeforeRender = (rend, scene, camera) => {
      if (camera === rcam || !uniforms.uReflAmt.value) return;
      rend.getDrawingBufferSize(size);
      const w = Math.max(64, Math.floor(size.x * q.reflection)), h = Math.max(64, Math.floor(size.y * q.reflection));
      if (w !== rtW || h !== rtH) { reflRT.setSize(w, h); rtW = w; rtH = h; }
      camera.updateMatrixWorld();
      camPos.setFromMatrixPosition(camera.matrixWorld);
      rot.extractRotation(camera.matrixWorld);
      fwd.set(0, 0, -1).applyMatrix4(rot);
      up.set(0, 1, 0).applyMatrix4(rot);
      rcam.position.set(camPos.x, -camPos.y, camPos.z);
      rcam.up.set(up.x, -up.y, up.z);
      tgt.set(camPos.x + fwd.x, -(camPos.y + fwd.y), camPos.z + fwd.z);
      rcam.lookAt(tgt);
      rcam.far = camera.far; rcam.near = camera.near;
      rcam.updateMatrixWorld();
      rcam.projectionMatrix.copy(camera.projectionMatrix);
      rcam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      uniforms.uReflMatrix.value.copy(bias).multiply(rcam.projectionMatrix).multiply(rcam.matrixWorldInverse);

      mesh.visible = false;
      for (let i = 0; i < hideInReflection.length; i++) { hideInReflection[i]._rv = hideInReflection[i].visible; hideInReflection[i].visible = false; }
      const prevRT = rend.getRenderTarget(), prevAuto = rend.shadowMap.autoUpdate, prevXr = rend.xr.enabled;
      rend.xr.enabled = false;
      rend.shadowMap.autoUpdate = false;
      rend.setRenderTarget(reflRT);
      rend.state.buffers.depth.setMask(true);
      rend.clear();
      rend.render(scene, rcam);
      rend.setRenderTarget(prevRT);
      rend.shadowMap.autoUpdate = prevAuto;
      rend.xr.enabled = prevXr;
      for (let i = 0; i < hideInReflection.length; i++) hideInReflection[i].visible = hideInReflection[i]._rv;
      mesh.visible = true;
    };
  }

  function setTeams(sides) {
    paintCourt(paintCanvas, sides);
    paintTex.needsUpdate = true;
  }

  return {
    mesh, uniforms, setTeams, reflRT,
    setFocus(x, z) { uniforms.uFocus.value.set(x, z); },
    dispose() { geo.dispose(); mat.dispose(); paintTex.dispose(); woodTex.dispose(); blank.dispose(); if (reflRT) reflRT.dispose(); },
  };
}
