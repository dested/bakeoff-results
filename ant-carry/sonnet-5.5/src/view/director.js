// The camera operator for ?film=1. It chooses where to look, how fast to play and
// when to look inside. It has no say over the ants: it only reads the world.
//
// To time the film it is told when the chosen seed clears each wall (FILM_MARKS,
// which ./build checks against the simulation). The run itself is computed live.

export const FILM_SEED = 94;
export const FILM_MARKS = { first: 26.1, through: 100.1 };

const INTRO = 7;       // film seconds at real speed, close in
const ARRIVE = 49;     // film second at which the load should be through
const INSIDE = [22.5, 31.5];   // film seconds spent looking inside
const INSPECT = [24.5, 30.5];  // and reading one ant's mind

export function createDirector(marks) {
  // Stretches of the run that are shown slowly.
  const slow = [
    [marks.first - 3, marks.first + 1.2],
    [marks.through - 5, marks.through],
  ];
  const SLOW = 1.25;

  function speedAt(film, t) {
    if (film < INTRO) return 1;
    if (t >= marks.through) return 2;
    if (slow.some(([a, b]) => t >= a && t < b)) return SLOW;
    let slowLeft = 0;
    for (const [a, b] of slow) slowLeft += Math.max(0, b - Math.max(a, t));
    const sim = marks.through - t - slowLeft;
    const room = ARRIVE - film - slowLeft / SLOW;
    return Math.max(1, Math.min(14, sim / Math.max(2, room)));
  }

  return {
    // film: seconds since the film began. Returns what to do this frame.
    cue(film, world) {
      const { body, arena, cfg } = world;
      const speed = speedAt(film, world.time);
      const inside = film >= INSIDE[0] && film < INSIDE[1];
      const inspect = film >= INSPECT[0] && film < INSPECT[1];

      const wall = arena.walls[Math.min(world.through, arena.walls.length - 1)];
      let cam;
      if (film < 4.5) {
        cam = { x: body.x, y: body.y, zoom: 2.35 - film * 0.04, ease: 3 };
      } else if (film < 11) {
        cam = { x: arena.W / 2, y: arena.H / 2, zoom: 1.0, ease: 1.3 };
      } else if (world.through < 2) {
        const near = Math.abs(body.x - wall.x) < 9;
        // Close in on the last fight at the second wall.
        const closeUp = film > 35 && film < 43 && near;
        const lean = closeUp ? 0.55 : world.through === 0 ? 0.3 : 0.25;
        cam = {
          x: body.x + (wall.x - body.x) * lean,
          y: body.y + (wall.slitY - body.y) * lean * 0.6,
          zoom: closeUp ? 2.15 : inside ? 1.75 : near ? 1.65 : 1.42,
          ease: 1.4,
        };
      } else if (film < 54) {
        cam = { x: (body.x + cfg.nest.x) / 2, y: (body.y + cfg.nest.y) / 2, zoom: 1.5, ease: 1.1 };
      } else {
        // pull back to show the whole journey, pressed into the sand
        cam = { x: arena.W / 2, y: arena.H / 2, zoom: 1.0, ease: 0.9 };
      }
      return { speed, inside, inspect, cam };
    },
  };
}
