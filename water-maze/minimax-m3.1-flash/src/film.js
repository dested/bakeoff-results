// Scripted 60 second film timeline.  The film is the app playing itself:
// it pours, watches the water find the route, then starts a fresh maze.

export const FILM = {
  TITLE_IN: 1.0,
  TITLE_OUT: 6.5,
  CLICK_AT: 12.5,
  SECOND_MAZE: 46.0,
  END_CARD: 57.0,
  END: 60.0,
}

export function filmCamera(t, solved) {
  // slow push-in that drifts downwards as the water front descends
  const p = Math.min(1, Math.max(0, (t - 2) / 40))
  let zoom = 1.0 + 0.055 * p
  let cy = 0.46 - 0.10 * p
  if (solved) {
    const s = Math.min(1, (t - 0) / 1)
    zoom = 1.055 - 0.02 * s
  }
  return { x: 0.5, y: cy, zoom }
}

export function filmOverlay(t, solved, solveTime) {
  if (t < FILM.TITLE_IN) return { kind: 'none' }
  if (t < FILM.TITLE_OUT) return { kind: 'title' }
  if (solved && t < FILM.SECOND_MAZE) {
    return { kind: 'solved', solveTime }
  }
  if (t >= FILM.SECOND_MAZE && t < FILM.END_CARD) return { kind: 'run2' }
  if (t >= FILM.END_CARD) return { kind: 'end' }
  return { kind: 'none' }
}
