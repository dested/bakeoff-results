import {kick, snare, hat, shake, crash, intake, tom, conga} from './kit.mjs'
import {bass} from './band.mjs'
import {section, chord, bars} from './chart.mjs'
import {when, beat, rnd, at} from './engine.mjs'

// Fills replace the backbeat, beginning at the first indicated step.
// s = snare, the three drum sizes are h, m and l.
const fills = {
   3:'8s 10h 11h 12m 14l',
   7:'13s 15s',
  11:'12s 13h 14m 15l',
  15:'8s 9s 10s 11s 12s',
  19:'14s 15s',
  23:'10h 11h 12s 14l',
  27:'13h 15m',
  31:'12s 14s 15s',
  35:'8s 9s 10s 11h 12m 13l',
  39:'14m 15l',
  43:'10s 11s 12s',
  47:'8h 9h 10m 11m 12l',
  51:'13s 14s 15s',
  55:'10h 11h 12s 14m 15l'
}

export function drummer() {
  for (let b = 0; b<bars.length; b++) {
    const [part,j,pass] = section(b)
    const hook = part === 'hook', lift = part === 'lift', verse = part === 'verse'
    const q = b*4
    const feel = (s,late = 0,w = .006) => when(q+s/4,late,w)
    const k = (s,v = 1) => kick(feel(s,0,.0022), v*rnd(.975,1.015))
    const s = (i,v = 1,clap = 1) => snare(feel(i,.011), v*rnd(.94,1.04), clap)
    if (b === 57) { k(0); crash(feel(0),.65,-.42); continue }
    if (b === 56) {
      k(0); s(0,.82); hat(feel(0),.93,.17)
      k(6); s(6,.89); hat(feel(6), 1,.18)
      k(8); s(8,1); crash(feel(8),.46,.48)
      continue
    }
    if (b === 0 || b === 44) continue
    if (b === 1 || b === 45) {
      for (let i = 0; i<4; i++) hat(feel(2+4*i),.33+.11*i)
      if (b === 45) s(12,.52,.35)
      continue
    }
    const build = b === 3 || b === 47 || (lift && j === 3)
    const stop = build || b === 43
    const early = b<4 || part === 'break'
    const vol = early ? .81 : lift ? .94 : hook ? 1.01 : .97
    const fill = fills[b]?.split(' ') ?? []
    const last = fill.length ? parseInt(fill[0]) : 16
    // The extra kicks are softer, often underneath a passing bass note.
    k(0,vol)
    // Thin the groove out underneath the solo. Bring the four back
    // when the formant synth answers in bar 29.
    const broken = verse && pass === 1 && j<4
    if (b === 32 || b === 33) k(6,.63)
    else if (broken) {
      k(6,.89)
      if (j%2 === 0) k(11,.78)
      else k(14,.73)
    } else if (!early || build) k(4,vol*.93)
    if ((!stop && b !== 32) || b === 35 || b === 3) k(8,vol*.99)
    if (!stop && !early && !broken && b !== 32 && b !== 33) k(12,vol*.94)
    if ((verse && !broken && [0,4,6].includes(j)) || b === 21 || b === 53) k(10,.57)
    if ((hook && j === 1) || b === 13 || b === 30) k(15,.53)
    if (b === 46 || b === 2) k(6,.66)
    if (b !== 24 && b !== 32) s(4,vol,hook ? 1 : broken ? .28 : .73)
    if (b === 32) s(8,.86,.61)
    if (last>12 && b !== 32) s(12,vol*1.02,hook ? 1 : broken ? .42 : .82)
    if (!early && j%2 === 0 && last>11) s(pass ? 9 : 11,rnd(.18,.26), 0)
    if ((b%4 === 1 || b === 54) && !early) s(2,.19,0)
    for (let h = 0; h<fill.length; h++) {
      const x = fill[h], i = parseInt(x), which = x.at(-1)
      if (which === 's') {
        const v = i === 12 ? 1 : build ? .44+h*.09 : (h%2 ? .49 : .62)
        s(i,v,(i === 12 || build) ? .69 : 0)
      } else tom(feel(i,.006), h%2 ? .71 : .86,{h : 207,m : 150,l : 108}[which])
    }

    for (let i = 0; i<16; i++) {
      if ((stop && i>=8) || i>=last+1) break
      if (i%2 === 0) {
        const off = i%4 === 2
        const open = off && (hook || i === 14 || (i === 6 && !early && !broken) || (b%2 === 1 && i === 2))
        const len = open ? beat*rnd(.27,.43) : 0
        const v = off ? open ? .94 : .81 : (i%8 === 0 ? .55 : .41)
        hat(feel(i,-.004), v*vol*rnd(.91,1.08), len)
      } else if (!early && (i === 1 || i === 9 || (verse && (i === 7 || i === 15)) || rnd()<.13)) {
        hat(feel(i,-.002), rnd(.21,.4))
      }
      if (hook || lift || (verse && j>=4) || b === 46) {
        const dyn = [.46,.29,.66,.39][i%4]*(hook ? 1 : .79)
        shake(feel(i,.009,.012), dyn*rnd(.76,1.18), i%4 === 2)
      }
    }
  }
  percussion()
  for (const b of [4,12,16,20,24,32,36,40,44,48,52]) {
    crash(when(4*b),[16,36,48].includes(b) ? 1 : .62,b%8 === 0 ? -.46 : .54)
  }
  for (const [b,beats,v] of [[4,2,.7], [12,1,.5], [16,5,1], [24,1.5,.52], [32,2,.62], [36,5,1], [44,2,.53], [48,6,1.1], [56,1,.55]]) {
    const gap = [16,36,48].includes(b) ? .44 : 0
    intake(at(4*b)-gap,beats*beat,v)
  }
}

// [sixteenth, pitch, length in sixteenths, accent, slide in semitones].
// Short low notes between the octaves are the left-hand mutes.
const verseLines = [
  [[0,30,2.7], [3,42,.74], [5,30,.52,.57], [6,40,1.37], [8,42,2.35,1,-2], [11,37,.8,.81], [12,30,.8], [14,33,1.1], [15.5,34,.41,.66]],
  [[0,35,1.6], [2,35,.62,.79], [3,47,1.49], [6,42,1.77], [8,33,.77,.78], [10,35,2.4], [13,47,.7], [15,37,.72,.85]],
  [[0,38,2.53], [3,45,.87], [5,38,.56,.61], [6,49,1.66], [8,50,1.65,.98,-1], [11,45,.83], [12,38,1.46], [14,35,.73,.78], [15,36,.8,.91]],
  [[0,37,1.6], [3,44,1.48], [5,37,.6,.6], [6,49,1.2], [8,37,2.78], [12,35,.78], [13,33,.72,.86], [14,32,1.68]],
  [[0,30,1.58], [2,30,.67,.7], [3,42,1.72], [6,40,1.56], [8,42,1.55,1,-2], [10,45,.71,.81], [11,42,.76], [13,37,1.4], [15,33,.78,.87]],
  [[0,35,2.6], [3,47,.78], [5,35,.64,.63], [6,42,1.25], [8,35,1.51], [10,39,1.67], [12,42,.84], [14,35,1.55,.95,3]],
  [[0,28,2.5], [3,40,.75], [6,35,1.56], [8,33,1.53], [10,45,1.55], [13,33,.7,.73], [14,37,1.64]],
  [[0,38,2.8], [3,45,1.7], [6,38,1.58], [8,40,2.42], [11,35,.7,.8], [12,32,1.54], [14,35,1.53]]
]
const lifts = [
  [[0,38,5.4,1,-3], [6,45,1.36], [8,50,1.63], [10,38,2.69], [14,40,1.57]],
  [[0,37,2.44], [3,49,.76], [6,44,1.51], [8,30,2.75], [11,42,1.31], [13,40,.78], [14,38,1.55]],
  [[0,35,4.66], [6,42,1.65], [8,47,1.66], [10,45,1.56], [12,38,1.25], [14,35,.72], [15,36,.76]],
  [[0,37,2.6], [3,49,.72], [4,37,1.44], [6,44,1.64], [8,37,3.86]]
]
const turn = [
  [[11,38,.78,.77], [12,33,1.48], [14,37,1.67]],
  [[11,35,.8,.84], [13,40,1.26], [15,35,.78]],
  [[11,37,.83], [12,35,1.35], [14,32,1.38]],
  [[10,45,1.75], [13,40,.72], [14,37,1.64]],
  [[10,45,1.57], [12,38,.79], [14,35,.81], [15,33,.74]],
  [[10,40,1.48], [12,35,1.34], [14,40,.8], [15,38,.78]],
  [[11,37,.74], [12,41,.78], [14,44,1.42]],
  [[11,45,.77], [12,33,2.44]]
]
function chorusLine(b,j,pass) {
  const r = chord(b).root
  // The D and C# come up to meet the second octave of the E and F#.
  const high = r>=37
  const a = high ? r-12 : r, t = high ? r : r+12
  const fifth = r+7
  const line = [[0,r,2.5], [3,r+12,.83,.91], [5,a,.58,.68], [6,t,1.53,1,-.74], [8,r,1.46,.94]]
  if ((j+pass)%3 === 1) {
    line[0][2] = 1.48
    line[1] = [2,fifth,1.57,.87]
    line[2] = [4,r,1.27,.86]
  }
  if (pass === 2 && j%2 === 0) {
    line[1] = [3,t+12,.72,.82]
    line[2] = [4,r,.82,.92]
  }
  if (j === 7) {
    if (pass === 0) return [...line.slice(0,-1),[8,33,2.59],...turn[7], [15,32,.74,.71]]
    if (pass === 1) return [...line.slice(0,-1),[8,30,4.56,1,2]]
    return [...line,[10,42,1.54], [12,40,.81], [13,37,.67,.8], [14,33,1.5]]
  }
  return [...line,...turn[j]]
}

export function bassist() {
  for (let b = 0; b<bars.length; b++) {
    const [part,j,pass] = section(b)
    let notes
    switch (part) {
      case 'verse':
        notes = verseLines[j]
        if (pass && j<6) {
          const r = chord(b).root
          notes = [[0,r,1.47], [2,r+7,.81], [3,r+12,1.48], [6,r,1.44],...notes.filter(x => x[0]>=8)]
        }
        break
      case 'hook': notes = chorusLine(b,j,pass); break
      case 'lift': notes = lifts[j]; break
      default:
        notes = {
          0:[[0,38,6,.65]], 1:[[0,40,5,.72], [6,35,1.6,.61]],
          2:[[0,37,5], [6,44,1.7], [8,49,2], [11,37,1.8]],
          3:[[0,37,2.4], [3,49,.78], [6,44,1.58], [8,37,3.78], [14,32,1.74]],
          44:[[0,35,6,.72]],45:[[0,37,6,.74]],
          46:lifts[0],47:lifts[3],
          56:[[0,35,2.35], [6,47,.88], [8,37,3.3,1,-2]],
          57:[[0,30,13,1.06,-2]]
        }[b]
    }
    const bite = part === 'opening' && j<2 ? .34 : part === 'break' ? .57 : part === 'hook' ? 1.1 : .94
    for (const [i,n,len,v = 1,glide = 0] of notes) {
      bass(when(b*4+i/4,.004,.005), n,beat*.25*len*rnd(.955,1.014), v*rnd(.93,1.035), glide,bite)
    }
  }
}


// Tumba and conga weave around the backbeat.
function percussion() {
  const figures = [
    [[1,.48,0,1], [3,.85], [6,.64,0,1], [7,.50,0,1], [10,.69,1], [11,.69,1], [14,.91]],
    [[2,.77,1], [5,.62,0,1], [7,.91], [9,.53,0,1], [13,.63,1], [14,.84,1]],
    [[3,.66,0,1], [5,.9], [8,.51,0,1], [11,.89,1], [13,.5,0,1], [15,.62,0,1]],
    [[2,.81], [3,.71], [7,.61,1], [10,.72], [11,.68,1]]
  ]
  for (const b of [8,9,10,11,20,21,22,24,25,26,27,28,29,30,31,36,37,38,39,40,41,42,48,49,50,51,52,53,54]) {
    const pattern = figures[(b+Math.floor(b/8))%4]
    for (const [i,v,low,mute] of pattern) {
      if (fills[b] && i>=parseInt(fills[b])) continue
      const level = b>=24 && b<28 ? 1 : .67
      conga(when(4*b+i/4,.008,.013), v*level*rnd(.86,1.04), low,mute)
    }
  }
}
