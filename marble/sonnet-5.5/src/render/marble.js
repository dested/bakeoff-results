// A glass cat's-eye marble: the view ray is refracted into the sphere and marched through
// three twisted ribbons of colour, then leaves through the far side into the room.
import * as THREE from 'three';

export const MARBLE_R = 0.385;

export function makeMarble() {
  const uniforms = {
    uSun: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() },
    uSunColor: { value: new THREE.Color('#fff0d0') },
    uTop: { value: new THREE.Color('#9fd0ff') },
    uHorizon: { value: new THREE.Color('#ffe8c8') },
    uGround: { value: new THREE.Color('#b08a60') },
    uA: { value: new THREE.Color('#ff5a2a') },
    uB: { value: new THREE.Color('#ffc21c') },
    uC: { value: new THREE.Color('#1f8fd8') },
    uGlow: { value: 0 },
    uSteps: { value: 18 },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vPos; varying vec3 vCam;
      void main() {
        vPos = position;
        vCam = (inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uSun, uSunColor, uTop, uHorizon, uGround, uA, uB, uC;
      uniform float uGlow; uniform int uSteps;
      uniform mat4 modelMatrix;
      varying vec3 vPos; varying vec3 vCam;

      vec3 room(vec3 d) {
        vec3 c = d.y > 0.0 ? mix(uHorizon, uTop, smoothstep(0.0, 0.8, d.y)) : mix(uHorizon * 0.8, uGround * 0.55, smoothstep(0.0, -0.35, d.y));
        // two tall windows and a lamp, so the glass has something to mirror
        float az = atan(d.x, -d.z + 1e-5);
        float win = smoothstep(0.22, 0.16, abs(az + 1.9)) + smoothstep(0.12, 0.07, abs(az - 1.3));
        win *= smoothstep(-0.02, 0.1, d.y) * smoothstep(0.75, 0.6, d.y);
        float bar = smoothstep(0.012, 0.03, abs(d.y - 0.34));
        c += win * bar * vec3(2.4, 2.25, 2.0);
        c += uSunColor * pow(max(dot(d, uSun), 0.0), 24.0) * 1.2;
        return c;
      }

      void main() {
        vec3 p0 = normalize(vPos);
        vec3 dir = normalize(vPos - vCam);
        vec3 n = p0;
        mat3 M = mat3(normalize(modelMatrix[0].xyz), normalize(modelMatrix[1].xyz), normalize(modelMatrix[2].xyz));

        vec3 r = refract(dir, n, 1.0 / 1.32);
        float len = max(0.0, -2.0 * dot(p0, r));
        float steps = float(uSteps);
        float dt = len / steps;
        vec3 acc = vec3(0.0); float alpha = 0.0;
        float jitter = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
        for (int i = 0; i < 26; i++) {
          if (i >= uSteps || alpha > 0.97) break;
          vec3 q = p0 + r * dt * (float(i) + 0.35 + 0.3 * jitter);
          float rr = length(q.xz);
          float belly = 0.7 * (1.0 - q.y * q.y * 1.15);
          if (rr < belly) {
            float a = atan(q.z, q.x + 1e-5) + q.y * 3.1;
            float sector = a / 2.0943951;
            float off = abs(fract(sector) - 0.5) * 2.0943951 * rr;
            float body = smoothstep(0.17, 0.07, off) * smoothstep(belly, belly - 0.14, rr);
            if (body > 0.01) {
              int k = int(mod(floor(sector), 3.0));
              vec3 col = k == 0 ? uA : (k == 1 ? uB : uC);
              col = mix(col, vec3(1.0, 0.96, 0.88), smoothstep(0.05, 0.0, off) * 0.55);
              float lit = 0.55 + 0.75 * clamp(dot(M * normalize(q + 0.001), uSun) * 0.5 + 0.5, 0.0, 1.0);
              float a1 = body * clamp(dt * 11.0, 0.0, 1.0);
              acc += (1.0 - alpha) * a1 * col * lit * (1.0 + uGlow * 1.4);
              alpha += (1.0 - alpha) * a1;
            }
          }
        }
        vec3 p1 = p0 + r * len;
        vec3 out1 = refract(r, -normalize(p1), 1.32);
        if (dot(out1, out1) < 0.01) out1 = reflect(r, -normalize(p1));
        vec3 behind = room(M * out1) * vec3(0.82, 0.95, 0.97);
        // the bright caustic a marble gathers on the side away from the sun
        float caustic = pow(max(dot(M * p1, -uSun), 0.0), 6.0);
        behind += caustic * uSunColor * 1.3;
        vec3 inside = acc + (1.0 - alpha) * behind * 0.72;

        float cosv = clamp(dot(-dir, n), 0.0, 1.0);
        float fres = 0.04 + 0.96 * pow(1.0 - cosv, 4.0);
        vec3 wn = M * n; vec3 wd = M * dir;
        vec3 refl = room(reflect(wd, wn));
        vec3 col = mix(inside * (0.55 + 0.45 * smoothstep(0.0, 0.5, cosv)), refl, fres);
        float spec = pow(max(dot(reflect(wd, wn), uSun), 0.0), 260.0);
        col += uSunColor * spec * 7.0;
        col += uB * uGlow * pow(1.0 - cosv, 2.0) * 1.6;
        // one bad pixel would be smeared into a white square by the bloom
        if (!(col.r >= 0.0 && col.g >= 0.0 && col.b >= 0.0)) col = uB;
        col = min(col, vec3(6.0));
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(MARBLE_R, 48, 32), material);
  mesh.castShadow = true;
  return { mesh, uniforms };
}
