import {instrument, sin, exp, tanh, sqrt, filter, gate, noise, rnd, jiggle, dt, tau, saw, min, freq, bound} from './engine.mjs'

const low = instrument('bass'), keys = instrument('piano'), string = instrument('guitar')
const ensemble = instrument('strings'), synth = instrument('stabs'), chime = instrument('bell')

export function bass(time,midi,len,v = 1,slide = 0,bite = 1) {
  // Blend a pulse with the ramp. The sine is phase locked to both.
  // Even a very short ghost note has a little pitch on its front.
  let p = .055, dp = 0, width = .31
  const f = freq(midi), A = filter(800,1.22), B = filter(800,.73), edge = filter(2200,1,1)
  const brightness = rnd(.94,1.04)*bite*(.52+v*v*.53)
  low(time,len+.110,v,0,(t,i) => {
    if ((i&7) === 0) {
      const pitch = .56*exp(-t/.012) + slide*bound(1-t/.091)**2
      dp = f*dt*2**(pitch/12)
      const open = f*3.4+ brightness*(175+1680*exp(-t/.067)+710*exp(-t/.013))
      A.tune(open)
      B.tune(open*1.24)
      width = .29+.18*exp(-t/.095)
    }
    p += dp
    if (p>=1)p--
    const s = saw(p,dp), square = s-saw((p+width)%1,dp)
    const a = -.68*s-.32*square
    const tone = B(A(a*1.34))+.50*sin(tau*p)
    const attack = .15*edge(noise())*exp(-t/.012)*bite
    return tanh((tone+attack)*1.16)*(.71+.37*exp(-t/.118))*gate(t,len,.002,.0145)
  })
}

// Tine and pickup. Modulation falls away faster than the note. Velocity
// determines how much the "bark" excites the sidebands.
export function piano(time,n,len,v,pan) {
  const f = freq(n+jiggle(.043)), drift = rnd(-.35,.35), hardness = v*v
  const ring = rnd(1.15,1.85)*(55/n)**2, bite = filter(1700,1.6,1)
  const start = rnd(-.3,.3)
  keys(time,len+.77,v,pan,t => {
    const p = tau*(t*f+.005*sin(t*27+start))
    const mod = sin(2*p+.34*sin(p*3)*exp(-t/.07))
    const a = sin(p+mod*(.16+.85*hardness*exp(-t/.235)))
    const b = sin(2*p+start+.12*mod)
    const bell = sin(p*7.002+tau*drift*t)*.084*exp(-t/.148)
    const x = (a+.25*b*exp(-t/.55))*exp(-t/ring) + bell + .045*bite(noise())*exp(-t/.013)
    return tanh(x*1.18)*gate(t,len,.0028,.104)
  })
}

// Plucked string as individually decaying modes. The two sines in each
// amplitude are the pick and pickup positions along the string.
export function guitar(time,n,len,v,pan,mute = false) {
  const f = freq(n+jiggle(.085)), pick = rnd(.08,.154), pickup = rnd(.128,.175)
  const count = min(23,Math.floor(10600/f))
  const modes = []
  for (let h = 1; h<=count; h++) {
    const w = tau*f*h*sqrt(1+.000029*h*h)*dt
    const amp = sin(pick*Math.PI*h)*sin(pickup*Math.PI*h)/h**1.12
    const fall = exp(-dt*((mute ? 92 : 3.8)+.32*h+.102*h*h))
    modes.push({p:0,w,a:amp,fall})
  }
  const pickNoise = filter(rnd(2400,4100), 1.4,1), amp = filter(5170,.95), cab = filter(470,.68,2)
  const scrapeTone = filter(rnd(960,1470), 2.5,1), scratch = filter(6100,.77,1)
  string(time,len+.083,v,pan,t => {
    let y = 0
    const bend = 1+(mute ? .066 : .013)*exp(-t/.019)
    for (const m of modes) {
      m.p += m.w*bend
      y += sin(m.p)*m.a
      m.a *= m.fall
    }
    const r = noise()
    const rasp = scratch(r)
    const scrape = (.38*pickNoise(r)+.17*rasp)*(exp(-t/.007)+.31*exp(-Math.abs(t-len)/.009))
    if (mute) y = y*.48+(.82*scrapeTone(r)+.23*rasp)*exp(-t/.02)
    return amp(cab(tanh((y+scrape)*1.68)))*gate(t,len,.00064,.013)
  })
}

// Each desk has its own bow attack, detune and vibrato.
export function strings(time,n,len,v,pan,attack = .22) {
  for (const side of [-1,1]) {
    const f = freq(n+.065*side+jiggle(.043)), wob = rnd(26,36), phi = rnd(0,tau)
    const a = attack*rnd(.73,1.13)
    let p = rnd(), q = rnd(), u = 0
    const lp = filter(400), hp = filter(285,.66,2)
    ensemble(time+rnd(0,.02), len+1.48,v*.64,side*.61+pan*.34,(t,i) => {
      if (!(i&31)) {
        const depth = bound(t*2.6)
        u = f*dt*(1+.0035*sin(t*wob+phi)*depth+.002*sin(5*t+phi))
        lp.tune(740+(1390+430*sin(3.7*t+phi))*bound(t/a)*v)
      }
      p += u
      q += u*.994
      if (p>=1)p--
      if (q>=1)q--
      const x = hp(lp(saw(p,u)+.63*saw(q,u*.994)))
      return x * gate(t,len,a,.21)*(.9+.1*sin(4*t+phi))
    })
  }
}

export function stab(time,n,len,v,pan) {
  // A fast attack on the filter and a slow attack on pitch give a
  // little 'pwah' to the brass section.
  const f = freq(n+jiggle(.045)), lp = filter(430,1.1), lp2 = filter(3800)
  let p = rnd(), q = rnd(), d = 0
  synth(time,len+.36,v,pan,(t,i) => {
    if (!(i&7)) {
      d = f*dt*(1-.043*exp(-t/.029))
      lp.tune(550+v*(2550*exp(-t/.152)+425)*bound(t/.031))
    }
    p += d*1.005
    q += d*.994
    if (p>=1)p--
    if (q>=1)q--
    return lp2(tanh(lp(saw(p,d)+saw(q,d))))*gate(t,len,.021,.056)
  })
}

export function bell(time,n,len,v,pan,trill = 0) {
  const f = freq(n)
  chime(time,len+1.4,v,pan,t => {
    const p = tau*f*t
    const a = sin(p+.28*sin(2.001*p)*exp(-t/.17))+.38*sin(p*1.003)
    const b = .31*sin(2.006*p)+.18*sin(p*3.946)+.092*sin(p*5.87)
    const ringer = 1+trill*sin(tau*16*t)*exp(-t/.43)
    return (a*exp(-t/.54)+b*exp(-t/.148))*gate(t,len,.004,.188)*ringer
  })
}
