// node audio/bake.mjs <outfile>   Renders every sound in the game to one binary.
// File: "QTS1" | u32 header bytes | JSON header | samples.
// Header: { sounds: { name: [{ r: rate, n: samples, o: byte offset, c: codec, m?: midi root, v?: voice, s?: sustained, l?: loops }] } }
// Codec 0 = PCM16 LE. Codec 1 = block floating point: per 64 samples one exponent byte + 64 signed bytes.
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { SR, rng, hash, resample } from './dsp.mjs'
import { farts } from './farts.mjs'
import { voices } from './voice.mjs'
import { effects } from './fx.mjs'
import { instruments, drums } from './inst.mjs'

export function renderAll(only) {
  const out = []
  const count = {}
  const emit = (name, make, o = {}) => {
    const k = count[name] = (count[name] ?? -1) + 1
    if (only && !only(name, k, o)) return
    const R = rng(hash(name + '/' + k)), rate = o.rate || 24000
    out.push({ name, k, o, rate, data: resample(make(R), rate, !!o.loop) })
  }
  farts(emit); voices(emit); effects(emit); instruments(emit); drums(emit)
  return out
}

function pcm16(x) {
  const b = Buffer.alloc(x.length * 2)
  for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(x[i] * 32767))), i * 2)
  return b
}
function block8(x) {
  const B = 64, nb = Math.ceil(x.length / B), b = Buffer.alloc(nb + x.length)
  let o = 0
  for (let k = 0; k < nb; k++) {
    const s = k * B, e = Math.min(x.length, s + B)
    let m = 0
    for (let i = s; i < e; i++) m = Math.max(m, Math.abs(x[i]))
    const ex = Math.max(0, Math.min(255, Math.floor(-16 * Math.log2(Math.max(m, 1.6e-5))))), sc = 2 ** (-ex / 16) / 127
    b.writeUInt8(ex, o++)
    for (let i = s; i < e; i++) b.writeInt8(Math.max(-127, Math.min(127, Math.round(x[i] / sc))), o++)
  }
  return b
}

export function pack(list) {
  const sounds = {}, parts = []
  let off = 0
  for (const { name, o, rate, data } of list) {
    const c = o.hq ? 0 : 1, b = c ? block8(data) : pcm16(data), e = { r: rate, n: data.length, o: off, c }
    if (o.m != null) e.m = o.m
    if (o.v != null) e.v = o.v
    if (o.s != null) e.s = o.s
    if (o.loop) e.l = 1
    ;(sounds[name] ||= []).push(e)
    parts.push(b); off += b.length
    if (off & 1) { parts.push(Buffer.alloc(1)); off++ }
  }
  let h = Buffer.from(JSON.stringify({ sounds }))
  if (h.length & 1) h = Buffer.concat([h, Buffer.from(' ')])
  const head = Buffer.alloc(8)
  head.write('QTS1', 0, 'latin1'); head.writeUInt32LE(h.length, 4)
  return Buffer.concat([head, h, ...parts])
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const file = process.argv[2]
  if (!file) { console.error('usage: node audio/bake.mjs <outfile>'); process.exit(1) }
  const t = process.cpuUsage(), list = renderAll(), b = pack(list), u = process.cpuUsage(t)
  mkdirSync(dirname(resolve(file)), { recursive: true })
  writeFileSync(file, b)
  const sec = list.reduce((s, x) => s + x.data.length / x.rate, 0)
  console.log(`audio: ${list.length} clips, ${new Set(list.map(x => x.name)).size} names, ${sec.toFixed(0)} s, ${(b.length / 1048576).toFixed(2)} MB, ${((u.user + u.system) / 1e6).toFixed(1)} s cpu`)
}
