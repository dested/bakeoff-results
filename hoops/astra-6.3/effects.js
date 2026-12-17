import { T, mesh, group, plane, glowMap } from './geo.js'
import { clamp } from './game.js'

// A tapering billboard behind the hot player, with three layers of animated flames.
function flame(scene) {
  const uniforms = { time: { value: 0 } }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `
  varying vec2 tex;
  void main(){tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
  uniform float time;
  varying vec2 tex;
  void main(){
    float y=tex.y;
    float x=(tex.x*2.-1.);
    float s=time*8.;
    x+=.10*y*sin(11.*y-s);
    float tongues= .16*sin(15.*x-2.*y+s)+.09*sin(30.*x+2.*y-s*.65)+.05*sin(60.*x+8.*y-s);
    float d=1.-y-.83*abs(x)+tongues-.18;
    float a=smoothstep(.0,.06,d)*smoothstep(0.,.12,y)*smoothstep(1.,.74,abs(x));
    vec3 c=mix(vec3(1.,.105,.02),vec3(1.,.45,.015),smoothstep(.04,.09,d));
    c=mix(c,vec3(1.,.96,.09),smoothstep(.23,.30,d));
    gl_FragColor=vec4(c,a*.88);
  }`,
  })
  return plane(scene, mat, 0, 0, 0, 1, 1)
}
export function effects(scene) {
  const ember = Array.from({ length: 5 }, () => flame(scene))
  const streaks = []
  const tmp = new T.Vector3()
  for (let i = 0; i < 4; i++) {
    const root = group(scene)
    const mat = new T.MeshBasicMaterial({ transparent: true, opacity: 0.47, depthWrite: false })
    for (let j = 0; j < 3; j++) {
      let m = mesh(root, new T.OctahedronGeometry(1), mat, j === 1 ? -0.24 : 0.31, [0.17, 0.37, 0.56][j], -0.59)
      m.scale.set(0.058, 0.028, [0.75, 1, 0.55][j])
    }
    streaks.push(root)
  }
  const path = [],
    ghosts = []
  const gem = new T.SphereGeometry(1, 12, 8)
  for (let i = 0; i < 12; i++) {
    const mat = new T.MeshBasicMaterial({ color: '#ffdd27', transparent: true, depthWrite: false })
    ghosts.push(mesh(scene, gem, mat))
  }
  const shade = plane(
    scene,
    new T.MeshBasicMaterial({
      map: glowMap(),
      color: 0x240b21,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
    0,
    0.041,
    0,
    1.15,
    0.95,
  )
  shade.rotation.x = -Math.PI / 2
  const previous = new T.Vector3()
  let counter = 0
  return function (sceneTime, dt, match, cam, ball, hot, live) {
    for (const m of ember) m.visible = false
    for (const m of streaks) m.visible = false
    for (const m of ghosts) m.visible = false
    shade.visible = live
    if (!live) {
      path.length = 0
      return
    }
    shade.position.set(ball.x, 0.041, ball.z)
    shade.material.opacity = 0.78 - ball.y * 0.091
    function light(i, x, y, z, w, h) {
      const m = ember[i]
      m.visible = true
      m.material.uniforms.time.value = sceneTime + i * 2.3
      m.position.set(x, y + h * 0.47, z)
      tmp.copy(m.position).sub(cam.position)
      tmp.y = 0
      tmp.normalize()
      m.position.addScaledVector(tmp, w * 0.29)
      m.quaternion.copy(cam.quaternion)
      m.scale.set(w, h, 1)
    }
    for (let p of match.players) {
      if (p.fire > 0) light(p.id, p.x, p.y - 0.09, p.z, 1.98, 2.84)
      if (p.turbo && p.run > 4.5 && !p.action && match.phase === 'live') {
        const m = streaks[p.id]
        m.visible = true
        m.position.set(p.x, 0.03, p.z)
        m.rotation.y = p.angle
        m.scale.z = 0.67 + Math.sin(37 * sceneTime + p.id) * 0.17
        m.children[0].material.color.set(p.fire > 0 ? '#ffdc00' : match.teams[p.t].c)
      }
    }
    if (hot) light(4, ball.x, ball.y - 0.39, ball.z, 0.96, 1.42)
    const active =
      hot || ['shot', 'lob', 'pass'].includes(match.ball.mode) || match.players[match.ball.owner]?.action === 'dunk'
    if (!active || previous.distanceTo(ball) > 1.81) path.length = 0
    previous.copy(ball)
    if (!active) return
    counter += dt
    if (counter >= 1 / 80) {
      counter %= 1 / 80
      path.unshift(ball.clone())
      if (path.length > 12) path.pop()
    }
    const N = hot ? 12 : 7
    for (let i = 1; i < Math.min(path.length, N); i++) {
      const m = ghosts[i],
        k = 1 - i / N
      m.visible = true
      m.position.copy(path[i])
      m.scale.setScalar(k * (hot ? 0.26 : 0.197))
      m.material.opacity = k * (hot ? 0.61 : 0.41)
      m.material.color.set(hot ? (i < 5 ? '#ffeb0a' : '#ff4f00') : '#fff396')
    }
  }
}
