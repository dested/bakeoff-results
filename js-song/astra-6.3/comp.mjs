import {piano, guitar, strings, stab} from './band.mjs'
import {chord, section, bars} from './chart.mjs'
import {when, beat, rnd, jiggle} from './engine.mjs'

// The three comping instruments share the changes but take different
// subdivisions. Durations here are in sixteenths.
function keyboard(b,s,d,v = 1,roll = .007,low = false) {
  const time = when(b*4+s*.25,.009)
  const {ep,root} = chord(b,s)
  const notes = low ? [root,...ep] : ep
  notes.forEach((n,i) => {
    const pan = (n-55)*.019+jiggle(.095)
    piano(time+roll*i+jiggle(.005), n,d*beat*.25*rnd(.94,1.02),
      v*rnd(.86,1.02)*(i === notes.length-1 ? 1.11 : 1), pan)
  })
}

function strum(b,i,len,v,mute,side,up) {
  const time = when(b*4+i*.25,side<0 ? -.009 : .004)
  const hand = [...chord(b,i).gtr]
  if (up) hand.reverse()
  if (mute || up) hand.pop()
  const speed = rnd(.003,.007)
  hand.forEach((n,k) => guitar(time+k*speed,n+(side>0 ? .04 : 0), len*beat*.25,
    v*rnd(.8,1.08), side+jiggle(.045), mute))
}

function horn(b,i,d,v = 1) {
  const time = when(b*4+i*.25,-.008)
  const notes = chord(b,i).gtr
  notes.forEach((n,k) => stab(time+jiggle(.011), k === 3 ? n-12 : n,d*.25*beat*rnd(.92,1.09), v*rnd(.87,1.05),[-.61,.67,-.33,.34][k]))
}

function arco(b,s,d,v = .83,attack = .23,oct = 0) {
  const {pad} = chord(b,s)
  pad.forEach((n,k) => strings(when(b*4+s*.25,-attack*.32,.026), n+oct,d*.25*beat,
    v*(k === 2 ? .86 : 1),[-.52,.02,.56][k],attack))
}

const A = [
  [[0,5.3], [7,1.26,.75], [10,2.6,.84]],
  [[0,2.54,.89], [6,4.5,.94], [13,1.4,.79]],
  [[0,4.86], [6,1.42,.87], [11,3.5,.82]],
  [[0,5.62], [8,3.25], [14,1.28,.78]],
  [[0,2.64], [3,1.25,.74], [6,4.8,.94], [13,1.7,.7]],
  [[0,5.4,.92], [7,1.1,.78], [10,3.6]],
  [[0,4.26], [6,1.16,.8], [8,4.6], [14,1.31,.82]],
  [[0,5.65], [8,3.3], [12,1.65,.79]]
]
// Fretted strokes are numbered by sixteenth. x means mute, - means let ring.
const strokes = [
  '2 4x 5x 7 9x 10- 13 15x',
  '0x 1x 3 5x 6- 9x 11 12x 14',
  '1x 2- 5 7x 8x 10 12x 13x 15',
  '0 2x 3 5x 6 9x 10- 13x 14',
  '0x 2 3x 5 7x 9x 11- 14 15x',
  '1x 3- 5x 6 8x 10 11x 13 15x'
]

export function comp() {
  // Short bows climbing across the last two beats of a phrase.
  for (const [bar,start,notes] of [
    [9,10,[75,78,80,81,83,85]],
    [19,8,[69,73,76,78,80,81]],
    [33,8,[70,73,76,78,82,85]],
    [39,9,[81,80,78,76,73]],
    [45,10,[68,71,73,76,80,83]],
    [51,8,[69,73,76,78,80,81,83,85]]
  ]) {
    notes.forEach((n,k) => {
      const time = when(bar*4+(start+k)*.25,-.027,.012)
      strings(time,n,.095,.67+.04*k,.21,.042)
    })
  }
  for (let b = 0; b<bars.length; b++) {
    const [part,j,pass] = section(b)
    const multi = bars[b].includes(' ')
    let pattern = -1
    switch (part) {
      case 'opening':
        keyboard(b,0,j<2 ? 11.1 : 5.8,1.08,.012)
        if (j<2) {
          keyboard(b,j ? 13 : 12,1.78,.73)
          arco(b,0,14,.61,.56,-12)
        } else {
          if (j === 2) {keyboard(b,7,1.3,.72); keyboard(b,10,3.7)}
          else {keyboard(b,8,3.7); horn(b,8,3.1,.78)}
          pattern = j
        }
        break
      case 'verse':
        for (const [s,d,v] of A[j]) keyboard(b,s,d,v)
        pattern = (j+pass*3)%strokes.length
        if (j === 6 || j === 7) {
          horn(b,0,1.23,.82)
          horn(b,j === 6 ? 8 : 10,1.64,.76)
        }
        if (pass && j === 2) horn(b,13,1.47,.86)
        if (pass && j === 5) horn(b,10,2.44,.84)
        break
      case 'lift':
        keyboard(b,0,multi ? 6.3 : 10)
        if (multi) keyboard(b,8,j === 3 ? 3.55 : 5.55)
        else keyboard(b,11,3.64,.84)
        arco(b,0,multi ? 7.64 : 15,.86)
        if (multi) arco(b,8,j === 3 ? 3.65 : 7,.94,.105)
        if (j === 3) {
          for (const i of [0,3,6,8,10,12]) horn(b,i,i === 12 ? .74 : 1.17,.62+.033*i)
        } else {
          for (const i of [2,6,10,14]) strum(b,i,1.46,.79,false,-.59,false)
        }
        break
      case 'hook':
        keyboard(b,0,5.77,.87)
        keyboard(b,multi ? 8 : 10,j === 7 ? 2.56 : 4.8,.74)
        pattern = (j%2)+pass%2*2
        horn(b,0,1.76,.94)
        if (j%4 !== 3) {
          horn(b,6,1.64,.86)
          if (pass !== 0 || j%2) horn(b,11,1.23,.71)
        } else {
          horn(b,3,1.1,.77)
          horn(b,8,2.8,.94)
        }
        if (pass === 2 || j>=4 || j === 0) {
          arco(b,0,multi ? 7 : 14.5,pass === 2 ? .93 : .77,.26)
          if (multi) arco(b,8,6.47,.74,.12)
        }
        break
      case 'break':
        keyboard(b,0,multi ? 6 : 12.48,.97,.028,j<2)
        if (j === 3) {keyboard(b,8,3.59); horn(b,8,3.5,.83)}
        if (j === 2) pattern = 1
        if (j>0) arco(b,0,j === 3 ? 7 : 14,.7,.48)
        break
      case 'tag':
        if (j === 0) {
          for (const i of [0,6,8]) {
            keyboard(b,i,i === 6 ? 1 : 2.6)
            horn(b,i,i === 6 ? .79 : 2)
            strum(b,i,1.64,1,false,-.47,false)
          }
        } else {
          keyboard(b,0,15,1.05,.016)
          strum(b,0,9,1,false,-.44,false)
          horn(b,0,5.5,1)
          arco(b,0,10.5,.84,.13)
        }
    }
    if (pattern>=0) {
      for (const stroke of strokes[pattern].split(' ')) {
        const i = parseInt(stroke)
        if ((b === 3 || b === 43 || b === 55) && i>=8) continue
        const x = stroke.endsWith('x')
        const len = x ? .26 : stroke.endsWith('-') ? 1.58 : rnd(.48,.87)
        const up = i%2 === 1
        strum(b,i,len,x ? .59 : up ? .89 : 1,x,-.57,up)
        if (!x && (part === 'hook' || i%4 === 2 || b === 24))
          strum(b,i,len*.91,part === 'hook' ? .84 : .66,x,.71,!up)
      }
    }
  }
}
