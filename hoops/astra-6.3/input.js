const down = new Set(),
  edge = new Set()
const keySets = [
  ['KeyA', 'KeyD', 'KeyW', 'KeyS', 'KeyF', 'KeyG', 'KeyH', 'Space'],
  ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'KeyK', 'KeyL', 'Semicolon', 'ShiftRight'],
]
let pads = [],
  changes = []
const button = (pad, i) => pad?.buttons[i]?.pressed
export function listen(press, click, hover) {
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (e.code.startsWith('Arrow') || e.code === 'Space' || e.code === 'Enter') e.preventDefault()
    if (e.repeat) return
    down.add(e.code)
    edge.add(e.code)
    press(e.code)
  })
  addEventListener('keyup', (e) => down.delete(e.code))
  addEventListener('blur', () => {
    edge.clear()
    down.clear()
  })
  addEventListener('pointerdown', (e) => click(e.clientX, e.clientY))
  addEventListener('pointermove', (e) => hover(e.clientX, e.clientY))
}
export function poll(press) {
  const current = Array.from(navigator.getGamepads?.() || [])
    .filter(Boolean)
    .map((p) => ({
      axes: [...p.axes],
      buttons: p.buttons.map((b) => ({ pressed: b.pressed })),
    }))
  const menus = [
    'Enter',
    'Escape',
    'KeyH',
    'KeyG',
    null,
    null,
    null,
    null,
    'KeyM',
    'Escape',
    null,
    null,
    'ArrowUp',
    'ArrowDown',
    'ArrowLeft',
    'ArrowRight',
  ]
  changes = current.map((pad, j) => {
    const a = pad.buttons.map((b, i) => b.pressed && !button(pads[j], i))
    for (let i = 0; i < menus.length; i++) if (a[i] && menus[i]) press(menus[i], j, i)
    for (let i = 0; i < 4; i++) {
      const d = i < 2 ? 1 : 0,
        s = i % 2 ? 1 : -1
      if (pad.axes[d] * s > 0.62 && !(pads[j]?.axes[d] * s > 0.62)) press(menus[12 + i], j, 12 + i)
    }
    return a.map((pressed, i) => pressed || !!changes[j]?.[i])
  })
  pads = current
}
export function read() {
  let inputs = keySets.map(([l, r, u, d, shoot, pass, steal, turbo], j) => {
    let pad = pads[j]
    const b = (i) => button(pad, i),
      tap = (i) => changes[j]?.[i]
    let x = +(down.has(r) || !!b(15)) - (down.has(l) || !!b(14)),
      z = +(down.has(d) || !!b(13)) - (down.has(u) || !!b(12))
    if (pad && Math.hypot(pad.axes[0], pad.axes[1]) > 0.2) {
      x = pad.axes[0]
      z = pad.axes[1]
    }
    let mag = Math.max(1, Math.hypot(x, z))
    let pressed = edge.has(shoot) || tap(0)
    return {
      x: x / mag,
      z: z / mag,
      pressed,
      shoot: pressed || down.has(shoot) || b(0),
      pass: edge.has(pass) || tap(2),
      steal: edge.has(steal) || tap(1),
      turbo: down.has(turbo) || edge.has(turbo) || b(7) || b(5),
    }
  })
  edge.clear()
  changes = []
  return inputs
}
