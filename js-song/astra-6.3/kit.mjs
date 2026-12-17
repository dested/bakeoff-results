import {instrument, sin, exp, tanh, filter, gate, noise, rnd, jiggle, dt, tau, saw, min, max} from './engine.mjs'

const bd = instrument('kick'), sd = instrument('snare'), hands = instrument('clap')
const hh = instrument('hats'), cym = instrument('brass'), shells = instrument('toms')
const sand = instrument('shaker'), swish = instrument('air')
export const kicks = []

// Two stages to the pitch sweep. The first four milliseconds supply
// the slap, the slower drop lets the drum settle around G#1.
export function kick(time,v = 1) {
  kicks.push([time,v])
  const beater = filter(3400,.8,1), top = filter(7500)
  const f = 51.4 + jiggle(.6)
  let ph = .12
  bd(time,.44,v,0,t => {
    ph += dt*tau*(f + 78*exp(-t/.028) + 460*exp(-t/.0036))
    const drum = sin(ph) + .19*sin(2*ph+.35)*exp(-t/.06)
    const hit = (1.0*beater(noise())+.23*sin(4.07*ph))*exp(-t/.008)
    return min(1,t*3500)*top(tanh(1.65*drum*exp(-t/.143)+hit))
      * exp(-max(0,t-.145)/.055)
  })
}

export function snare(time,v = 1,clap = 1) {
  const wires = filter(3800,.65,1), snap = filter(1400,1.3,1), tone = filter(10500)
  const f = rnd(183,189)
  sd(time,.43,v,-.032,t => {
    const p = tau*(f*t+1.48*(1-exp(-t*82)))
    const shell = (sin(p)+.39*sin(1.73*p+.6)*exp(-t/.047))*exp(-t/.066)
    const n = noise()
    const skin = (.33*snap(n)+1.10*wires(n))*exp(-t/.075)
    return min(1,t*3100)*tone(tanh(1.50*shell+skin*(1+.82*exp(-t/.011)))) * min(1,(.43-t)*50)
  })
  if (!clap) return
  for (const side of [-1,1]) {
    const bp = filter(rnd(980,1240), 1.1,1), hp = filter(860,.75,2), lp = filter(7600)
    const d1 = rnd(.007,.011), d2 = d1+rnd(.008,.013), d3 = d2+rnd(.007,.011)
    hands(time-.011+jiggle(.004),.55,clap*v,side*.69,t => {
      const a = t<d1 ? t : t<d2 ? t-d1 : t<d3 ? t-d2 : t-d3
      const burst = exp(-a/.0036) + (t>=d3 ? .58*exp(-a/.083) : 0)
      const n = noise()
      return (1.25*bp(n)+.58*lp(hp(n))) * burst
    })
  }
}

// A little bank of inharmonic pulse trains inside the cymbal noise.
function alloy(f,spread) {
  const modes = [1,1.342,1.779,2.241,2.86,3.287].map(m => m*f*rnd(.99,1.01)*dt)
  const p = modes.map(() => rnd())
  return () => {
    let x = 0
    for (let j = 0; j<6; j++) {
      let u = p[j]+modes[j]
      if (u>=1) u--
      p[j] = u
      x += saw(u,modes[j])-saw(u<.5 ? u+.5 : u-.5,modes[j])
    }
    return x*spread+noise()
  }
}

export function hat(time,v,duration = 0,pan = .24) {
  const open = duration>0
  const hi = filter(rnd(6400,7200),.87,2), bell = filter(rnd(8150,9900), 2.1,1)
  const mid = filter(4670,2.2,1), roll = filter(13700)
  const metal = alloy(504,open ? .29 : .23)
  const d = open ? .154 : rnd(.018,.029)*(.7+.34*v)
  const len = open ? duration : .115
  hh(time,len+.04,v,pan+jiggle(.065), t => {
    const x = metal()
    const env = (.79*exp(-t/d)+.49*exp(-t/.009))*gate(t,len,.00045,.006)
    return roll(hi(x)*.69+bell(x)*.58+mid(x)*.21)*env
  })
}

export function shake(time,v,accent) {
  const bc = filter(accent ? 7900 : 6400,1.24,1), hp = filter(4700,.68,2)
  const a = rnd(.008,.019)
  sand(time-a,.162,v,-.55+jiggle(.13), t => {
    const y = hp(bc(noise()))
    return y*gate(t,a,a,accent ? .025 : .017)
  })
}

export function tom(time,v,f) {
  const top = filter(2300,.6,1)
  shells(time,.68,v,(156-f)*.0075,t => {
    const ph = tau*(f*t+.62*(1-exp(-t/.025))+ .22*(1-exp(-t/.003)))
    const x = sin(ph)+.39*sin(ph*1.512+.48)*exp(-t/.09)+.31*sin(ph*2.24)*exp(-t/.029)
    return tanh(1.4*x+.87*top(noise())*exp(-t/.014)) * gate(t,.03,.00065,.096)
  })
}

export function crash(time,v,pan) {
  const metal = alloy(317,.42)
  const hi = filter(4700,.68,2), body = filter(3910,1.1,1), edge = filter(11200)
  cym(time,2.83,v,pan,t => {
    const x = metal()
    return edge(.82*hi(x)+body(x)*(.34+.09*sin(t*28)))*
      (.64*gate(t,.024,.009,.43)+.8*exp(-t/.039))*min(1,t*800)
  })
}

// Air sucked backwards into a downbeat, with the centre frequency
// rising from a low murmur to the hat band.
export function intake(end,len,v) {
  for (const p of [-.85,.85]) {
    const bp = filter(350,1.5,1), lp = filter(10300)
    swish(end-len,len+.3,v,p,(t,i) => {
      const x = min(1,t/len)
      if ((i&31) === 0) bp.tune(340+7100*x**2)
      return lp(bp(noise())) * x*x*gate(t,len,.006,.042)
    })
  }
}

const leather = instrument('conga')
// Pitched head modes and the hand hitting the skin. The heel of the
// hand damps one of the two sounds almost immediately.
export function conga(time,v,low,mute) {
  const f = (low ? 164 : 221)*rnd(.986,1.02), slap = filter(1850,1.35,1)
  const ring = mute ? .024 : .085, tone = filter(4100)
  leather(time,mute ? .195 : .60,v,low ? .48 : .28,t => {
    const p = tau*(f*t+.30*(1-exp(-t/.014)))
    const x = (sin(p)+.19*sin(1.53*p))*exp(-t/ring)
    const y = (.7*sin(2.036*p+.2)+.41*sin(3.63*p))*exp(-t/(ring*.52))
    const touch = slap(noise())*(mute ? 1.63 : .84)*exp(-t/.017)
    return tone(tanh(.85*(x+y+touch)))*min(t*1800,1)
  })
}
