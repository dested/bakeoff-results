// "Second Wind": compose, synthesise, mix, master, write song.wav.
// Tracks and reverbs are rendered in worker threads; every one of them has its
// own seeded noise source, so the result does not depend on the thread count.
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const { Worker, isMainThread, parentPort } = require('worker_threads');
const { SR, rng, stereo, plate, pingPong } = require('./dsp');
const I = require('./instruments');
const { compose } = require('./song');
const { inserts, mixdown, master, truePeaks } = require('./mix');

// What plays on each mixer track: [part name, noise seed, how to sound one event]
const TRACKS = {
  kick: [['kick', 1, (b, e, r) => I.kick(b, e.t, e.vel, r, { f: e.bar >= 52 ? 49 : 43.65 })]],
  snares: [
    ['clap', 2, (b, e, r) => I.clap(b, e.t, e.vel, r)],
    ['snare', 3, (b, e, r) => I.snare(b, e.t, e.vel, r, (r() - 0.5) * 0.2)],
    ['tom', 4, (b, e, r) => I.tom(b, e.t, e.vel, r, e.f, e.pan)],
  ],
  hats: [
    ['hat', 5, (b, e, r) => I.hat(b, e.t, e.vel, r, { open: e.open })],
    ['shaker', 6, (b, e, r) => I.shaker(b, e.t, e.vel, r)],
    ['tamb', 7, (b, e, r) => I.tambourine(b, e.t, e.vel, r)],
    ['cymbal', 8, (b, e, r) => I.cymbal(b, e.t, e.vel, r, { ride: e.ride })],
  ],
  perc: [['conga', 9, (b, e, r) => I.conga(b, e.t, e.vel, r, e.f, e.pan, e.slap)]],
  fx: [['riser', 10, (b, e, r) => I.riser(b, e.t, e.dur, e.vel, r, { down: e.down })]],
  bass: [['bass', 11, (b, e, r) => I.bass(b, e, r)]],
  rhodes: [['rhodes', 12, (b, e, r) => I.epiano(b, e, r)]],
  guitar: [['guitar', 13, (b, e, r) => I.pluckString(b, e.t, e.midi, e.vel, r, { muted: e.muted, dur: e.dur, pan: 0.46 })]],
  strings: [['strings', 14, (b, e, r) => I.strings(b, e, r)]],
  brass: [['brass', 15, (b, e, r) => I.brass(b, e, r)]],
  bell: [['bell', 16, (b, e, r) => I.bell(b, e, r)]],
  choir: [['choir', 17, (b, e, r) => I.choir(b, e, r)]],
  lead: [],
  harm: [],
};

/** One unit of work, run inside a worker. */
function work(job) {
  if (job.kind === 'plate') return plate(job.input, job.opts);
  if (job.kind === 'echo') return pingPong(job.input, ...job.opts);
  const song = compose();
  const buf = stereo(Math.ceil(song.duration * SR));
  for (const [part, seed, sound] of TRACKS[job.name]) {
    const r = rng(seed * 134651);
    for (const e of song.parts[part]) sound(buf, e, r);
  }
  if (job.name === 'lead') I.talkbox(buf, song.parts.lead, rng(424242));
  if (job.name === 'harm') I.talkbox(buf, song.parts.harm, rng(171717));
  return inserts(job.name, buf);
}

/** A tiny thread pool: returns run(job) -> Promise of a stereo buffer. */
function pool(size) {
  const queue = [];
  const idle = [];
  let live = 0;
  const pump = () => {
    while (queue.length && (idle.length || live < size)) {
      const w = idle.pop() || (live++, new Worker(__filename));
      const { job, resolve, reject } = queue.shift();
      w.ref();
      const done = (msg) => {
        w.removeAllListeners('message');
        w.removeAllListeners('error');
        w.unref();
        idle.push(w);
        resolve(msg);
        pump();
      };
      w.once('message', done);
      w.once('error', reject);
      w.postMessage(job);
    }
  };
  return (job) => new Promise((resolve, reject) => { queue.push({ job, resolve, reject }); pump(); });
}

function writeWav(file, buf) {
  const n = buf.L.length;
  const data = Buffer.alloc(44 + n * 4);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + n * 4, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(2, 22);
  data.writeUInt32LE(SR, 24);
  data.writeUInt32LE(SR * 4, 28);
  data.writeUInt16LE(4, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(n * 4, 40);
  const r = rng(77);
  const pcm = new Int16Array(data.buffer, data.byteOffset + 44, n * 2); // little-endian hosts
  const { L, R } = buf;
  for (let i = 0; i < n; i++) {
    // triangular dither, one least-significant bit
    const a = Math.round(L[i] * 32767 + r() - r());
    const b = Math.round(R[i] * 32767 + r() - r());
    pcm[2 * i] = a > 32767 ? 32767 : a < -32768 ? -32768 : a;
    pcm[2 * i + 1] = b > 32767 ? 32767 : b < -32768 ? -32768 : b;
  }
  fs.writeFileSync(file, data);
}

async function main() {
  const t0 = process.hrtime.bigint();
  const lap = (label) => process.stderr.write(`  ${label.padEnd(10)} ${(Number(process.hrtime.bigint() - t0) / 1e9).toFixed(1)}s\n`);
  const song = compose();
  const run = pool(Math.max(1, Math.min(6, os.availableParallelism())));
  // heaviest first, so the threads finish together
  const names = ['strings', 'lead', 'harm', 'guitar', 'rhodes', 'hats', 'choir', 'bass', 'snares', 'brass', 'bell', 'kick', 'perc', 'fx'];
  const bufs = await Promise.all(names.map((name) => run({ kind: 'track', name })));
  const tracks = Object.fromEntries(names.map((name, i) => [name, bufs[i]]));
  lap('tracks');
  // STEMS_DIR (optional, for inspection only) receives each processed track.
  const stemDir = process.env.STEMS_DIR;
  if (stemDir) {
    fs.mkdirSync(stemDir, { recursive: true });
    for (const name of names) writeWav(path.join(stemDir, `${name}.wav`), tracks[name]);
  }
  const mix = await mixdown(tracks, song, run);
  for (const ch of [mix.L, mix.R]) if (!ch.every(Number.isFinite)) throw new Error('non-finite sample in the mix');
  lap('mix');
  const { out, lufs } = master(mix);
  for (const ch of [out.L, out.R]) if (!ch.every(Number.isFinite)) throw new Error('non-finite sample in the master');
  lap('master');
  // the last 60 ms of reverb tail go to true zero, so the file never ends on a step
  const n = out.L.length;
  const edge = Math.round(0.06 * SR);
  for (const ch of [out.L, out.R]) for (let i = n - edge; i < n; i++) ch[i] *= (n - 1 - i) / edge;
  const file = path.resolve(__dirname, '..', 'song.wav');
  writeWav(file, out);
  let pk = 0;
  for (const v of truePeaks(out)) if (v > pk) pk = v;
  const secs = out.L.length / SR;
  console.log(`song.wav  ${Math.floor(secs / 60)}:${(secs % 60).toFixed(1).padStart(4, '0')}  ${lufs.toFixed(2)} LUFS  true peak ${(20 * Math.log10(pk)).toFixed(2)} dBFS`);
}

if (isMainThread) main();
else parentPort.on('message', (job) => parentPort.postMessage(work(job)));
