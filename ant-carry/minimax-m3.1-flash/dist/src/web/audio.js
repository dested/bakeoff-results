// Sound for the ant movie.
//
// Everything is synthesised: a filtered noise bed for the scramble of feet,
// a low drone for the room, a strained tone while the load is caught, and
// short hits when the load gets through a slit.

export function createAudio() {
  let ctx = null;
  let master = null;
  let bed = null;
  let bedGain = null;
  let bedFilter = null;
  let drone = null;
  let droneGain = null;
  let strain = null;
  let strainGain = null;
  let sink = null;
  let started = false;
  let muted = false;
  let unlocked = false;

  function noiseBuffer(seconds = 2) {
    const n = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < n; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      d[i] = last * 3.2;
    }
    return buf;
  }

  function start() {
    if (started) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.9;
    master.connect(ctx.destination);
    // A tap that a screen recorder can pick up, so the movie has sound.
    sink = ctx.createMediaStreamDestination();
    master.connect(sink);

    // foot-f scramble bed
    bed = ctx.createBufferSource();
    bed.buffer = noiseBuffer(3);
    bed.loop = true;
    bedFilter = ctx.createBiquadFilter();
    bedFilter.type = 'bandpass';
    bedFilter.frequency.value = 1400;
    bedFilter.Q.value = 0.7;
    bedGain = ctx.createGain();
    bedGain.gain.value = 0.0;
    bedGain.gain.value = 0;
    bed.connect(bedFilter).connect(bedGain).connect(master);
    bed.start();

    // room drone
    drone = ctx.createOscillator();
    drone.type = 'sine';
    drone.frequency.value = 58;
    droneGain = ctx.createGain();
    droneGain.gain.value = 0.05;
    drone.connect(droneGain).connect(master);
    drone.start();

    // strain tone, only audible while the load is stuck
    strain = ctx.createOscillator();
    strain.type = 'triangle';
    strain.frequency.value = 190;
    strainGain = ctx.createGain();
    strainGain.gain.value = 0;
    strain.connect(strainGain).connect(master);
    strain.start();

    started = true;
  }

  function unlock() {
    if (!started) start();
    if (!ctx) return false;
    if (ctx.state === 'suspended') ctx.resume();
    unlocked = ctx.state === 'running';
    return unlocked;
  }

  function blip(freq, dur, type = 'sine', vol = 0.25, slide = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function thud(vol = 0.5) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(120, t);
    o.frequency.exponentialRampToValueAtTime(38, t + 0.28);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
    o.connect(g).connect(master);
    o.start(t);
    o.stop(t + 0.45);
    blip(1600, 0.09, 'square', 0.05, -900);
  }

  return {
    get unlocked() { return unlocked; },
    // A media stream with the same sound, for recording.
    stream() {
      if (!started) start();
      return sink ? sink.stream : null;
    },
    get muted() { return muted; },
    start,
    unlock,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.9;
      return muted;
    },
    // Called every frame with the state of the world.
    update(world, dt) {
      if (!ctx || !started) return;
      const t = ctx.currentTime;
      let moving = 0;
      for (const a of world.ants) {
        if (a.grip) moving += Math.min(1, a.pull / 0.055);
        else moving += Math.min(1, a.speed / 1.2) * 0.45;
      }
      const loadSpeed = Math.hypot(world.body.vx, world.body.vy);
      const strainAmt = world.through < 2 && loadSpeed < 0.12 && moving > 2 ? 1 : 0;
      bedGain.gain.setTargetAtTime(Math.min(0.34, 0.020 * moving), t, 0.25);
      bedFilter.frequency.setTargetAtTime(900 + loadSpeed * 900, t, 0.3);
      strainGain.gain.setTargetAtTime(strainAmt ? 0.075 : 0, t, 0.4);
      strain.frequency.setTargetAtTime(170 + (1 - strainAmt) * 60, t, 0.5);
      droneGain.gain.setTargetAtTime(world.done ? 0.14 : 0.075, t, 0.6);
    },
    wallPassed() { thud(0.55); },
    arrived() {
      thud(0.45);
      blip(520, 0.5, 'triangle', 0.18, 260);
      setTimeout(() => blip(780, 0.6, 'triangle', 0.14, 200), 120);
    },
    click() { blip(900, 0.05, 'square', 0.06); },
  };
}
