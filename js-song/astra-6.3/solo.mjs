import {instrument, sin, exp, tanh, filter, gate, noise, rnd, jiggle, dt, tau, saw, min, freq, bound, lerp} from './engine.mjs'

const talk = instrument('voice'), back = instrument('harmony'), mono = instrument('mono')

// Formant centres in Hz. The lip movement starts before the vowel
// opens up, then rounds off on the long notes.
const vowels = {
  a:[823,1220,2690], e:[610,1835,2640], i:[381,2020,2780],
  o:[523,946,2510], u:[352,824,2310], y:[485,1560,2640]
}

export function voice(time,n,len,v,slide,fall,syl,harmony = 0) {
  const [from,to,end] = [...syl].map(s => vowels[s])
  const base = freq(n+jiggle(.044)), wob = rnd(30,36), vibPhase = rnd(0,6)
  const speed = rnd(.057,.086), open = rnd(.042,.090)*min(1,len/.16)
  const f1 = filter(520,3,1), f2 = filter(1300,5.7,1), f3 = filter(2400,7,1)
  const dark = filter(1850), air = filter(4110,1.1,1), top = filter(6350)
  const airNoise = filter(3180,1.4,1), teeth = filter(6220,1.6,1), amount = rnd(.72,1.31)*(syl[0] === "y" ? 1.29 : 1)
  let p = 0,q = 0,d = 0
  const mic = harmony ? back : talk
  mic(time,len+.17,v,harmony,(t,i) => {
    if (!(i&7)) {
      const vib = bound((t-.087)/.176)*.175*sin(t*wob+vibPhase)
      const pitch = slide*bound(1-t/speed)**2+vib+fall*bound(1+(t-len)/.093)**2
      d = base*dt*2**(pitch/12)
      const a = bound(t/open), b = bound((t-len*.54)/min(.18,len*.46))
      const formant = j => lerp(lerp(from[j],to[j],a), end[j],b)
      f1.tune(formant(0))
      f2.tune(formant(1))
      f3.tune(formant(2))
    }
    p += d
    q += d*1.0045
    if (p>=1)p--
    if (q>=1)q--
    const buzz = -(saw(p,d)+.4*saw(q,d))/1.4
    const r = noise()
    const consonant = air(r)*(.05+.47*exp(-t/.024))
    const sibilance = amount*(teeth(r)+.62*airNoise(r))*(.017+.11*exp(-t/.028))
    const x = buzz+consonant
    const throat = 1.36*f1(x)+1.27*f2(x)+1.08*f3(x)
    const core = .39*dark(buzz)+.23*sin(p*tau)
    return top(tanh(1.28*(throat+core))+.26*consonant+sibilance)*gate(t,len,.006,.024)
      *(.83+.25*exp(-t/.099)+.071*sin(19*t+vibPhase))
  })
}

// A single-note singing synth, with a slightly hollow pulse and a
// brighter octave oscillator that comes out on the harder notes.
export function lead(time,n,len,v,slide,fall,bright = 1,pan = .09) {
  const f = freq(n+jiggle(.046)), vib = rnd(29,36), depth = rnd(.14,.25)
  const lp = filter(1400,.88), round = filter(3450), breath = filter(2900,.97,1)
  let p = .024,q = .22,dp = 0,w = 0
  mono(time,len+.235,v,pan,(t,i) => {
    if (!(i&7)) {
      const bend = slide*bound(1-t/.086)**2+depth*bound((t-.092)/.13)*sin(t*vib)
        +fall*bound(1+(t-len)/.094)**2
      dp = f*dt*2**(bend/12)
      w = .39+.061*sin(t*14)
      lp.tune(1.54*f + bright*(642+v*1380*exp(-t/.122))*(.65+.35*bound(t/.035)))
    }
    p = (p+dp)%1
    q = (q+2.009*dp)%1
    const s = saw(p,dp), pulse = s-saw((p+w)%1,dp)
    const x = .51*sin(tau*p)-.25*s-.25*pulse-.21*saw(q,2*dp)
    const hiss = breath(noise())*(.02+.098*exp(-t/.018))
    return round(tanh(1.4*lp(x+hiss)))*gate(t,len,.013,.034)*(.76+.34*exp(-t/.155))
  })
}
