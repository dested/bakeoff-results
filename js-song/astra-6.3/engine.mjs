// Time on the chart is in quarter notes. Inside a voice it's in seconds.
// The preroll leaves room for upstrokes in front of beat one.
export const sr = 44100, beat = 60 / 114, start = .075
export const length = Math.ceil(sr * (start + 58 * 4 * beat + 2.55))
export const at = q => start + beat*q
export const frame = t => Math.round(t * sr)
export const tau = 2 * Math.PI, dt = 1/sr
export const {sin, cos, exp, sqrt, tanh, abs, min, max} = Math
export const freq = n => 440 * 2 ** ((n - 69)/12)
export const bound = x => min(1, max(0, x))
export const lerp = (a,b,x) => a + (b-a)*x
export const db = x => 20 * Math.log10(max(x,1e-12))
export const gain = d => 10 ** (d/20)

// Different streams for the players and for audio noise.
export function random(seed) {
  return () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4294967296
  }
}
const rng = random(0xCAFED66)
export const rnd = (lo = 0, hi = 1) => lerp(lo,hi,rng())
export const jiggle = w => (rng()+rng()-1)*w
const rolls = random(0x13f7159)
export const noise = () => rolls()*2-1
// 54:46 sixteenths. Eighth notes stay on the grid.
export const when = (q, offset = 0, loose = .006) =>
  at(q) + (.5-.5*cos(4*Math.PI*q)) * beat*.020 + offset + jiggle(loose)

export function stereo() {
  return [new Float32Array(length), new Float32Array(length)]
}

export const tracks = {}
export function instrument(name) {
  const [l,r] = tracks[name] = stereo()
  return (time,duration,volume,pan,signal) => {
    const pos = frame(time), end = min(length-pos,frame(duration))
    const vl = volume*sqrt(1-pan), vr = volume*sqrt(1+pan)
    for (let i = max(0,-pos); i<end; i++) {
      const s = signal(i*dt,i)
      l[pos+i] += vl*s
      r[pos+i] += vr*s
    }
  }
}

// State-variable filter with trapezoidal integration. A call returns
// lowpass by default, mode 1 gives bandpass, mode 2 gives highpass.
export function filter(f, q = .707, mode = 0) {
  let a,b,c,k,s = 0,t = 0
  function tune(freq,Q = q) {
    const g = Math.tan(Math.PI*freq/sr)
    k = 1/Q
    a = 1/(1+g*(g+k))
    b = g*a
    c = g*b
  }
  tune(f)
  function run(x) {
    const v = x-t
    const bp = a*s+b*v, lp = t+b*s+c*v
    s = 2*bp-s + 1e-28 // keep states out of denormal range during rests
    t = 2*lp-t
    return mode === 0 ? lp : mode === 1 ? bp*k : x-k*bp-lp
  }
  run.tune = tune
  return run
}

// Band-limit the jump of a ramp oscillator by spreading it across
// the samples either side of its wrap (polynomial BLEP).
export function saw(phase, step) {
  let y = phase*2-1
  if (phase<step) y += (phase/step-1)**2
  else if (phase>1-step) y -= ((phase-1)/step+1)**2
  return y
}

export function gate(t,len,attack,release) {
  return min(1,t/attack) * (t>len ? exp((len-t)/release) : 1)
}
