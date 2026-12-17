import {writeFileSync} from 'node:fs'
import {sr, dt, at, frame, beat, bound, length, db, gain, tanh, exp, max, min, abs, random, filter} from './engine.mjs'

// The snare before the telephone break winds down like a turntable.
// Read a fresh copy, easing the playback speed from unity to zero.
function brake(pair) {
  const first = frame(at(175)+.019), n = frame(beat*.87)
  for (const ch of pair) {
    const source = ch.slice(first,first+n)
    for (let i = 0; i<n; i++) {
      const x = i/n
      const p = i*(1-x*x*.33333333333), j = p|0
      const value = source[j]+(source[j+1]-source[j])*(p-j)
      const amount = bound((n-i)/700)
      ch[first+i] = value*amount+source[i]*(1-amount)
    }
  }
}

// Ride the level into each hook. During the middle eight beats the
// stereo image collapses to a tiny bandwidth and then opens back up.
function automate([l,r]) {
  const levels = [
    [0,0], [14,-.9], [16,-.72], [46,-.72], [48,-1.4], [60,-.5], [63,-.4],
    [64,1], [95,1], [96,-1.24], [127,-.62], [128,-1.3], [143,-.36],
    [144,1], [174,1], [176,0], [184,-.84], [191,-.39], [192,1.39],
    [223,1.39], [224,.65], [234,.65]
  ].map(([q,d]) => [frame(at(q)), gain(d)])
  levels.push([length,levels.at(-1)[1]])
  const trebleL = filter(2700,.63,2), trebleR = filter(2700,.63,2)
  const box = filter(540,.87,2), roll = filter(3160,.82)
  const begin = frame(at(176)), end = frame(at(184))
  let seg = 0
  for (let i = 0; i<length; i++) {
    if (i>levels[seg+1][0]) seg++
    const a = levels[seg], b = levels[seg+1]
    const ride = a[1]+(b[1]-a[1])*(i-a[0])/(b[0]-a[0])
    const x = l[i]+.28*trebleL(l[i]), y = r[i]+.28*trebleR(r[i])
    const side = .205*(x-y)
    const phone = bound((i-begin)/14000)*bound((end-i)/66000)
    const narrow = phone*1.58*roll(box(.5*(x+y)))
    l[i] = ride*((1-phone)*(x+side)+narrow)
    r[i] = ride*((1-phone)*(y-side)+narrow)
  }
}

// Stereo link both the slow RMS compressor and the peak limiter.
// The latter inspects the current and next 3 ms block. There is a
// whole block to ramp to the necessary attenuation before a peak hits.
function finish([l,r]) {
  const size = 132, blocks = Math.ceil(length/size)
  const peaks = new Float64Array(blocks+2)
  const slow = 1-exp(-dt/.104), quick = 1-exp(-dt/.016)
  let env = 0
  const dcL = filter(20,.67,2), dcR = filter(20,.67,2)
  for (let i = 0; i<length; i++) {
    const a = dcL(l[i]), b = dcR(r[i])
    const p = .5*(a*a+b*b)
    env += (p-env)*(p>env ? quick : slow)
    const g = gain(-.26*max(0,.5*db(env)+13.5))
    l[i] = 1.28*tanh(g*a/1.28)
    r[i] = 1.28*tanh(g*b/1.28)
    const j = (i/size)|0
    peaks[j] = max(peaks[j],abs(l[i]), abs(r[i]))
  }
  const ceiling = gain(-1.65), makeup = gain(-.27)
  let g = makeup, lowest = g, count = 0
  for (let b = 0; b<blocks; b++) {
    const next = min(makeup,ceiling/max(peaks[b],peaks[b+1]), g*1.041)
    lowest = min(lowest,next)
    if (next<makeup*.99) count++
    for (let j = 0; j<size; j++) {
      const i = b*size+j
      if (i>=length)break
      const amp = g+(next-g)*(j+1)/size
      l[i] *= amp
      r[i] *= amp
    }
    g = next
  }
  console.log('Max limiting',db(makeup/lowest).toFixed(2),'dB, active', (count*100/blocks).toFixed(1)+'%')
}

// Little endian PCM with triangular dither at the last quantization.
export function printMaster(pair) {
  brake(pair)
  automate(pair)
  finish(pair)
  const wav = Buffer.alloc(44+length*4)
  wav.write('RIFF',0)
  wav.writeUInt32LE(wav.length-8,4)
  wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16)
  wav.writeUInt16LE(1,20)
  wav.writeUInt16LE(2,22)
  wav.writeUInt32LE(sr,24)
  wav.writeUInt32LE(sr*4,28)
  wav.writeUInt16LE(4,32)
  wav.writeUInt16LE(16,34)
  wav.write('data',36)
  wav.writeUInt32LE(length*4,40)
  const rand = random(0x15b4a8)
  for (let i = 0; i<length; i++) {
    for (let ch = 0; ch<2; ch++) {
      const y = pair[ch][i]
      if (!(abs(y)<.89))throw Error('Invalid level at frame '+i)
      wav.writeInt16LE(Math.round(y*32768+rand()-rand()), 44+4*i+ch*2)
    }
  }
  writeFileSync('song.wav',wav)
}
