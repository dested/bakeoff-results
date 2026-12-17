import {tracks, stereo, length, sr, at, frame, beat, gain, filter, dt, tau, sin, tanh, min, max, exp} from './engine.mjs'
import {kicks} from './kit.mjs'
import {printMaster} from './master.mjs'

// Fader (dB), high pass, kick ducking (dB), room, hall, echo, chorus,
// optional soft saturation threshold and low pass.
const desk = {
  kick:    [ -5.9, 24,  0, .047,    0,   0,   0],
  snare:   [-11.4,114,  0,  .29, .12,   0,   0],
  clap:    [ -6.7,490,  0,  .40, .18,   0,   0, 1.25,10400],
  hats:    [-10.8,560,  0,  .14, .04,   0,   0,    0,14300],
  brass:   [-11.9,590,  0,  .18, .23,   0,   0,    0,11700],
  toms:    [-10.5, 69,  1,  .32, .19,   0,   0],
  conga:   [-17.7,129,1.0,  .33, .13, .07,   0],
  shaker:  [ -7.5,650,  0,  .17, .06,   0,   0,    0,13400],
  air:     [-15.3,480,  1,  .07, .36,   0,   0],
  bass:    [-11.9, 29,6.8,  .015,  0,   0,   0],
  piano:   [-23.6,156,3.8,  .16, .18, .045,.39, 3.20, 7200],
  guitar:  [-14.9,405,1.8,  .20, .09, .056,.14, 1.38, 7300],
  strings: [-19.7,348,4.8,  .05, .29,   0, .20,    0, 5400],
  stabs:   [-21.0,284,3.5,  .24, .19, .064,.22, 2.35, 6500],
  bell:    [-22.8,370,1.5,  .06, .45, .34, .16, 2.56, 7300],
  voice:   [ -9.6,151,1.2,  .12, .22, .24, .32],
  harmony: [-16.6,153,2.1,  .11, .28, .15, .31],
  mono:    [-14.7,200,1.5,  .16, .28, .28, .32]
}

function ducking() {
  const env = new Float32Array(length)
  for (const [time,v] of kicks) {
    const pos = frame(time)
    for (let i = -320; i<14500; i++) {
      const t = i*dt, a = min(1,1+i/320)*exp(-max(0,t-.029)/.063)
      env[pos+i] = max(env[pos+i],v*v*a)
    }
  }
  return env
}

// Twin tape heads running at slightly different speeds.
function chorus(input,out) {
  const side = frame(.018)
  for (let ch = 0; ch<2; ch++) {
    const a = input[ch], b = input[1-ch], y = out[ch]
    const hp = filter(273,.67,2), lp = filter(6800)
    for (let i = side*2; i<length; i++) {
      const d = i-side-119*sin(i*(ch ? .49 : .53)*tau*dt+ch*2)-37*sin(i*1.07*tau*dt)
      const j = d|0,k = d-j
      y[i] += lp(hp((a[j]+.42*b[j])*(1-k)+(a[j+1]+.42*b[j+1])*k))
    }
  }
}

function echoes(src,out,send) {
  const delays = [frame(.75*beat), frame(.50*beat)]
  const hp = delays.map(() => filter(410,.67,2)), lp = delays.map(() => filter(4100))
  for (let i = 0; i<length; i++) {
    for (let c = 0; c<2; c++) {
      const j = i-delays[c]
      if (j<0)continue
      const y = lp[c](hp[c](src[c][j]))
      src[1-c][i] += y*.37
      out[c][i] += y*(c ? .77 : 1)
      send[c][i] += .28*y
    }
  }
}

function diffuser(n) {
  const ring = new Float32Array(n)
  let j = 0
  return x => {
    const v = ring[j]-.56*x
    ring[j] = x+.56*v
    if (++j === n)j = 0
    return v
  }
}

// Eight delays with an orthogonal feedback matrix. The losses depend
// on path length, for a roughly uniform midband decay time.
function reverb(src,out,long) {
  const delays = long ? [1627,1789,1949,2137,2311,2557,2741,2999] : [467,563,673,757,887,991,1063,1217]
  const damp = long ? .37 : .55, pred = long ? 845 : 75
  const cycles = delays.map(n => new Float32Array(n)), pos = new Int32Array(8)
  const g = delays.map(n => .001**(n*dt/(long ? 1.92 : .61)))
  const state = new Float64Array(8)
  const [a,b,c,d] = [113,239,163,313].map(n => diffuser(long ? n*2+1 : n))
  const h1 = filter(long ? 254 : 175,.7,2), h2 = filter(long ? 254 : 175,.7,2)
  const t1 = filter(7900), t2 = filter(7900)
  for (let i = pred; i<length; i++) {
    const l = a(b(t1(h1(src[0][i-pred])))), r = c(d(t2(h2(src[1][i-pred]))))
    let sum = 0
    for (let j = 0; j<8; j++) {
      state[j] += damp*(cycles[j][pos[j]]-state[j])
      sum += state[j]
    }
    const u = state[0],v = state[1],w = state[2],x = state[3]
    const y = state[4],z = state[5],p = state[6],q = state[7]
    out[0][i] += (u-v+w-x+y-z+p-q)*.31
    out[1][i] += (u+v-w-x-y-z+p+q)*.31
    for (let j = 0; j<8; j++) {
      const feed = j&1 ? r : l
      cycles[j][pos[j]] = (j&2 ? -feed : feed)+g[j]*(sum*.25-state[j])
      if (++pos[j] === delays[j])pos[j] = 0
    }
  }
}

export function mix() {
  const out = stereo(), early = stereo(), late = stereo(), echo = stereo(), wide = stereo()
  const env = ducking()
  for (const [id,[level,cut,duck,room,hall,delay,width,drive,treble]] of Object.entries(desk)) {
    const vol = gain(level)
    const reduction = 1-gain(-duck)
    for (let c = 0; c<2; c++) {
      const x = tracks[id][c],y = out[c],a = early[c],b = late[c],d = echo[c],e = wide[c]
      const hp = filter(cut,.707,2), lp = treble ? filter(treble) : null
      const wah = id === 'guitar' ? filter(1600,2,1) : null
      for (let i = 0; i<length; i++) {
        let z = hp(x[i])
        if (wah) {
          if (!(i&63)) wah.tune(1450+705*sin((i/sr-at(0))*tau/(2*beat)+.41*c))
          z = .84*z+.67*wah(z)
        }
        if (lp) z = lp(z)
        if (drive) z = drive*tanh(z/drive)
        z *= vol*(1-reduction*env[i])
        y[i] += z
        a[i] += z*room
        b[i] += z*hall
        d[i] += z*delay
        e[i] += z*width
      }
    }
  }
  chorus(wide,out)
  echoes(echo,out,late)
  reverb(early,out,false)
  reverb(late,out,true)
  printMaster(out)
}
