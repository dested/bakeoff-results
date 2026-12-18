// Time-sliced background work. Startup jobs (reverb IR, crowd loops, announcer lines, SFX cache) are generator functions that
// `yield` every ~0.3-1 ms of work; the queue runs them in slices of at most `sliceMs` separated by `gapMs`, so the main thread
// is never blocked for more than a couple of milliseconds (no frame hitch while the game is starting).

export function createIdleQueue({ sliceMs = 2.2, gapMs = 7, sync = false } = {}) {
  const tasks = [];
  let timer = 0;
  const step = (g) => {
    try { return g.next(); } catch (e) { console.warn('[audio] background task failed', e); return { done: true }; }
  };
  function pump() {
    timer = 0;
    const t0 = performance.now();
    while (tasks.length && performance.now() - t0 < sliceMs) {
      if (step(tasks[0]).done) tasks.shift();
    }
    if (tasks.length) timer = setTimeout(pump, gapMs);
  }
  return {
    /** Queue a generator (call with the generator object). Offline/sync queues run it to completion immediately. */
    add(gen) {
      if (sync) { while (!step(gen).done); return; }
      tasks.push(gen);
      if (!timer) timer = setTimeout(pump, 0);
    },
    get pending() { return tasks.length; },
    cancel() { tasks.length = 0; clearTimeout(timer); timer = 0; },
  };
}
