import { paint } from './touch.js'

// A performance of the three brushes. Coordinates are in the dish. This
// changes only the user's input and camera, never any rule of the colony.
const gestures = [
  [3.76, 7.18, 1, 0, [0.255, 0.344, 0.283, 0.532, 0.42, 0.53, 0.39, 0.365]],
  [9.42, 11.65, 3, 1, [0.565, 0.34, 0.61, 0.516, 0.5, 0.62, 0.462, 0.53]],
  [14.99, 18.32, 1, 1, [0.555, 0.434, 0.355, 0.45, 0.47, 0.725, 0.579, 0.583]],
  [22.5, 23.92, 2, 0, [0.82, 0.82, 0.565, 0.7, 0.62, 0.38, 0.302, 0.209]],
  [25.32, 27.98, 3, 0, [0.374, 0.245, 0.68, 0.38, 0.51, 0.65, 0.765, 0.746]],
  [30.03, 33.49, 1, 0, [0.582, 0.53, 0.754, 0.767, 0.79, 0.323, 0.623, 0.36]],
  [37.53, 39.38, 3, 2, [0.332, 0.608, 0.49, 0.699, 0.415, 0.38, 0.581, 0.38]],
  [41.28, 44.87, 1, 0, [0.512, 0.464, 0.417, 0.378, 0.359, 0.65, 0.519, 0.633]],
  [46.89, 48.39, 2, 0, [0.355, 0.787, 0.245, 0.61, 0.494, 0.42, 0.686, 0.292]],
  [49.73, 51.68, 3, 1, [0.62, 0.314, 0.434, 0.484, 0.485, 0.518, 0.341, 0.619]],
  [52.49, 56.14, 1, 0, [0.469, 0.465, 0.614, 0.353, 0.693, 0.51, 0.577, 0.573]]
]
function curve(t, p) {
  const r = 1 - t
  return [0, 1].map(
    (i) => r ** 3 * p[i] + 3 * r * r * t * p[i + 2] + 3 * r * t * t * p[i + 4] + t ** 3 * p[i + 6]
  )
}
export function performanceMode(sim, cam, sound) {
  let previous,
    last = -1
  return {
    update(elapsed) {
      const t = elapsed % 60
      const phase = (t * 2 * Math.PI) / 60
      const push = 0.5 - 0.5 * Math.cos(phase)
      const zoom = 1 + push * (0.99 - 0.46 * Math.cos(phase * 2.6))
      const reach = 0.5 - 0.5 / zoom
      cam.focus(zoom, 0.5 - 0.79 * reach * Math.sin(phase), 0.5 - 0.39 * reach * Math.sin(phase * 2))
      sim.brush[0] = 0
      for (const action of gestures) {
        const [start, end, mode, species, path] = action
        if (t < start || t > end + (mode === 1 ? 0.94 : 0)) continue
        const a = Math.min(1, (t - start) / (end - start))
        const pos = curve(a * a * (3 - 2 * a), path)
        const first = previous?.action !== action
        const force =
          ((start > 13 && start < 20) || (start > 39 && start < 46) ? -1 : 1) *
          Math.min(1, (end + 0.94 - t) / 0.94)
        paint(sim, mode, first ? pos : previous.pos, pos, species, force, first)
        previous = { action, pos }
        if (first || (t - last > 0.935 && t <= end)) {
          last = t
          sound.touch(mode, pos, species, first)
        }
        return
      }
      previous = null
    }
  }
}
