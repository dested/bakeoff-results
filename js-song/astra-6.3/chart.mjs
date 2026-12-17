// Bass, electric piano, guitar, string section. MIDI pitches, C4 = 60.
// The inversions keep a lot of common tones across the changes.
const chords = {
  Fsm9:  [30,[49,52,57,61,68], [57,61,64,68], [68,73,76]],
  Fs7:   [30,[52,58,62,66], [58,62,66,70], [64,70,74]],
  B13:   [35,[51,57,61,68], [57,63,68,73], [69,73,75]],
  Bm9:   [35,[50,54,57,61,66], [57,61,66,74], [69,73,78]],
  Dmaj9: [38,[49,54,57,64], [57,61,64,66], [66,69,76]],
  E69:   [28,[47,52,56,61,66], [59,61,66,68], [68,71,78]],
  E7:    [28,[50,56,61,66], [59,62,66,68], [68,71,74]],
  Em9:   [28,[50,55,59,66], [59,62,66,67], [67,71,74]],
  A13:   [33,[49,55,59,66], [55,61,66,71], [67,69,73]],
  Csm7:  [37,[47,52,56,61,64], [59,64,68,73], [68,71,76]],
  Sus:   [37,[47,54,56,61,66], [59,61,66,68], [68,71,78]],
  Cs7:   [37,[47,53,57,61,65], [57,61,65,71], [69,71,77]],
  Fsm6:  [30,[49,51,57,61,68], [57,63,68,73], [69,73,80]]
}
const A = ['Fsm9','B13','Dmaj9','Sus Cs7','Fsm9','B13','Em9 A13','Dmaj9 E7']
const lift = ['Dmaj9','Csm7 Fs7','Bm9','Sus Cs7']
const hook = ['Dmaj9','E69','Csm7','Fsm9','Dmaj9','E69','Cs7','Fsm9 A13']
export const bars = [
  'Dmaj9','E69','Csm7','Sus Cs7',
  ...A, ...lift, ...hook,
  ...A, ...lift, ...hook.slice(0,-1),'Fsm9',
  'Bm9','Csm7','Dmaj9','Sus Cs7',
  ...hook.slice(0,-1),'Fsm9', 'Bm9 Cs7','Fsm6'
]
export function chord(bar,step = 0) {
  const names = bars[bar].split(' ')
  const id = step >= 8 && names.length > 1 ? names[1] : names[0]
  const [root,ep,gtr,pad] = chords[id]
  return {id,root,ep,gtr,pad}
}

export function section(b) {
  if (b<4) return ['opening',b,0]
  if (b<12) return ['verse',b-4,0]
  if (b<16) return ['lift',b-12,0]
  if (b<24) return ['hook',b-16,0]
  if (b<32) return ['verse',b-24,1]
  if (b<36) return ['lift',b-32,1]
  if (b<44) return ['hook',b-36,1]
  if (b<48) return ['break',b-44,0]
  if (b<56) return ['hook',b-48,2]
  return ['tag',b-56,0]
}
