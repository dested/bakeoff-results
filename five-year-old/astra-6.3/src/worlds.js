// The sky friends always live in the same two corners.
export const worlds = [
  {
    id: 'sky',
    sky: [0x4267f1, 0x71ecff, 0xc6fff5],
    land: 0xfff6fc,
    clouds: 0xffe6f7,
    accent: 0xff90d8,
    snacks: ['berry', 'donut', 'chilli', 'ice', 'banana', 'melon'],
    hats: ['crown', 'bow', 'party', 'sundae'],
    critters: ['duck', 'bunny', 'chick'],
    shower: 'star',
    tune: 0,
  },
  {
    id: 'reef',
    sky: [0x2168ca, 0x11dacc, 0x92fff0],
    land: 0xffe5a7,
    clouds: 0x66c6eb,
    accent: 0xff858d,
    snacks: ['melon', 'pineapple', 'lemon', 'soda', 'banana', 'ice'],
    hats: ['pirate', 'flower', 'snail', 'crown'],
    critters: ['whale', 'fish', 'octo'],
    shower: 'drop',
    tune: 5,
  },
  {
    id: 'cake',
    sky: [0xac64ed, 0xff92c4, 0xffd0ae],
    land: 0xffedf0,
    clouds: 0xffc4cc,
    accent: 0x80efff,
    snacks: ['cupcake', 'lolly', 'donut', 'cookie', 'cherries', 'soda'],
    hats: ['party', 'sundae', 'bow', 'propeller'],
    critters: ['pig', 'kitty', 'chick'],
    shower: 'heart',
    tune: 2,
  },
  {
    id: 'cosmos',
    sky: [0x241670, 0x8c49cb, 0xfa8ead],
    land: 0xc7b8ff,
    clouds: 0x866ee0,
    accent: 0xffb443,
    snacks: ['grapes', 'soda', 'cookie', 'corn', 'lemon', 'chilli'],
    hats: ['headphones', 'halo', 'propeller', 'tiara'],
    critters: ['panda', 'octo', 'kitty'],
    shower: 'star',
    tune: -3,
  },
  {
    id: 'meadow',
    sky: [0x2299ef, 0xbaffdc, 0xfffca5],
    land: 0xaffe7b,
    clouds: 0x83e6a9,
    accent: 0xffffcd,
    snacks: ['carrot', 'apple', 'broccoli', 'corn', 'berry', 'grapes'],
    hats: ['flower', 'snail', 'cowboy', 'cactus'],
    critters: ['bee', 'frog', 'chicklet'],
    shower: 'daisy',
    tune: 7,
  },
  {
    id: 'spooky',
    sky: [0x44247c, 0xff8450, 0xffdb73],
    land: 0xce94fb,
    clouds: 0xa465c5,
    accent: 0xffb43e,
    snacks: ['chilli', 'broccoli', 'lolly', 'apple', 'grapes', 'donut'],
    hats: ['witch', 'tophat', 'sundae', 'cactus'],
    critters: ['bat', 'kitty', 'frog'],
    shower: 'note',
    tune: -2,
  },
  {
    id: 'snow',
    sky: [0x4974d2, 0x8de7ff, 0xffc5ec],
    land: 0xfaffff,
    clouds: 0x9eacff,
    accent: 0x6affff,
    snacks: ['ice', 'cherries', 'cookie', 'carrot', 'cupcake', 'pineapple'],
    hats: ['beanie', 'tiara', 'tophat', 'halo'],
    critters: ['penguin', 'seal', 'bear'],
    shower: 'snow',
    tune: 4,
  },
  {
    id: 'sunset',
    sky: [0xf46398, 0xffaf6a, 0xfff59c],
    land: 0xffccae,
    clouds: 0xff9886,
    accent: 0x86ffcf,
    snacks: ['corn', 'banana', 'chilli', 'lemon', 'pineapple', 'cherries'],
    hats: ['cowboy', 'cactus', 'headphones', 'bow'],
    critters: ['bear', 'bunny', 'pig'],
    shower: 'note',
    tune: -5,
  },
  {
    id: 'dream',
    sky: [0x201749, 0x7451bc, 0xfeafb0],
    land: 0xc7c8ff,
    clouds: 0x8278d9,
    accent: 0xffff9e,
    snacks: [],
    hats: [],
    critters: [],
    shower: 'star',
    tune: 0,
  },
]
export const bed = worlds.length - 1
export function layout(w, h) {
  let tall = w / h < 1.03
  const gap = Math.min(w * 0.297, 4.79)
  const party = [0, 1, 2].map((i) => {
    const s = i === 1 ? 1.214 : 0.966
    return {
      x: (i - 1) * (tall ? w * 0.244 : gap),
      y: tall ? (i === 1 ? Math.min(1.929, h * 0.115) : h * 0.409) : i === 1 ? 1.272 : 1.821,
      scale: tall ? s * Math.min(w / (i === 1 ? 9.4 : 10.8), h / 17) : s,
      turn: [0.65, -0.49, -0.696][i],
    }
  })
  const slots = [0, 1, 2, 3].map((i) => {
    const di = i - 1.5,
      outside = Math.abs(di) > 1
    let r = tall ? Math.min(1.15, w * 0.1) : 1.018
    return {
      x: di * (tall ? w * 0.238 : Math.min(3.275, w * 0.187)),
      y: tall ? h - (outside ? 3.93 : 2.47) : h - (outside ? 2.616 : 1.51),
      r,
    }
  })
  let skyY = tall ? h - 1.63 : h - 1.24
  let skyX = w / 2 - (tall ? 1.49 : 1.414)
  return { w, h, tall, party, slots, cloud: { x: -skyX, y: skyY }, sun: { x: skyX, y: skyY } }
}
