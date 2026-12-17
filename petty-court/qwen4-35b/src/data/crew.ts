export type FaceSpec = {
  bg: string
  skin: string
  hair: 'crop' | 'curls' | 'bun' | 'long' | 'buzz' | 'waves' | 'beanie' | 'cap' | 'afro' | 'side'
  hairColour: string
  eyes: 'dots' | 'round' | 'sleepy' | 'wide' | 'lines'
  brows: 'flat' | 'raised' | 'angry' | 'worried'
  mouth: 'smile' | 'flat' | 'open' | 'smirk' | 'grin' | 'o'
  accessory?: 'glasses' | 'shades' | 'earrings' | 'beard' | 'moustache' | 'freckles' | 'headset'
}

export type Friend = {
  id: string
  name: string
  short: string
  handle: string
  tag: string
  blurb: string
  colour: string
  tint: string
  face: FaceSpec
  juror: {
    style: string
    speed: 'fast' | 'slow' | 'medium'
    bias: number
    notes: string
  }
  holds: string[]
  signature: string[]
}

export const ME = 'me'

export const CREW: Friend[] = [
  {
    id: 'mara',
    name: 'Mara Vintr',
    short: 'Mara',
    handle: '@mara.vintr',
    tag: 'The Dramatist',
    blurb: 'Will be "two minutes away" for the next forty minutes. Has a seating chart for every restaurant.',
    colour: '#C8402E',
    tint: '#F6D9D2',
    face: {
      bg: '#F6D9D2',
      skin: '#F7E3D6',
      hair: 'long',
      hairColour: '#2B2118',
      eyes: 'wide',
      brows: 'raised',
      mouth: 'open',
      accessory: 'earrings',
    },
    juror: { style: 'firebrand', speed: 'fast', bias: 0.64, notes: 'Votes before the charge is finished reading.' },
    holds: ['You said the quiz night was "your thing" and then did not go.', 'You used her name as a warning to someone else.'],
    signature: ['late', 'shower'],
  },
  {
    id: 'dev',
    name: 'Dev Anand',
    short: 'Dev',
    handle: '@devanand',
    tag: 'The Rationaliser',
    blurb: 'Has had your charger since March. Says it is "between homes". Believes strongly in nuance.',
    colour: '#2C7A70',
    tint: '#D3E7E2',
    face: {
      bg: '#D3E7E2',
      skin: '#E8CBAE',
      hair: 'crop',
      hairColour: '#1E1A16',
      eyes: 'lines',
      brows: 'flat',
      mouth: 'smirk',
      accessory: 'glasses',
    },
    juror: { style: 'pedant', speed: 'slow', bias: 0.41, notes: 'Asks for the charger. Then asks about the charger.' },
    holds: ['You returned his book as a different book.', 'You said "we should catch up" in November.'],
    signature: ['charger', 'book'],
  },
  {
    id: 'priya',
    name: 'Priya Raman',
    short: 'Priya',
    handle: '@priya.r',
    tag: 'The Autocrat',
    blurb: 'Runs the group chat like a border checkpoint. Has replied "k." to a paragraph of feelings.',
    colour: '#6B4A7E',
    tint: '#E4D9EC',
    face: {
      bg: '#E4D9EC',
      skin: '#D9B48F',
      hair: 'bun',
      hairColour: '#241A20',
      eyes: 'round',
      brows: 'angry',
      mouth: 'flat',
    },
    juror: { style: 'magistrate', speed: 'fast', bias: 0.7, notes: 'One word verdicts. Occasionally devastating.' },
    holds: ['You left a voice note of four minutes and twelve seconds.', 'You replied "lol" to her wedding photo.'],
    signature: ['k', 'voicename'],
  },
  {
    id: 'toby',
    name: 'Toby Lund',
    short: 'Toby',
    handle: '@tobylund',
    tag: 'The Inventor',
    blurb: 'Replaces your food with condiments. Genuinely believes this is an improvement.',
    colour: '#C08A2C',
    tint: '#F3E3C2',
    face: {
      bg: '#F3E3C2',
      skin: '#F0D2B4',
      hair: 'curls',
      hairColour: '#8A5A2B',
      eyes: 'dots',
      brows: 'worried',
      mouth: 'grin',
      accessory: 'freckles',
    },
    juror: { style: 'optimist', speed: 'medium', bias: 0.3, notes: 'Defends the indefensible with total sincerity.' },
    holds: ['You ate the last of the good biscuits and left the box.', 'You called his hot sauce "suspicious".'],
    signature: ['fridge', 'biscuits'],
  },
  {
    id: 'sana',
    name: 'Sana Kaur',
    short: 'Sana',
    handle: '@sana.k',
    tag: 'The Broadcaster',
    blurb: 'Plays audio in enclosed spaces. Believes the bus should know her music taste.',
    colour: '#3A5A9C',
    tint: '#D6DEF0',
    face: {
      bg: '#D6DEF0',
      skin: '#C99A72',
      hair: 'waves',
      hairColour: '#171310',
      eyes: 'round',
      brows: 'raised',
      mouth: 'smile',
      accessory: 'headset',
    },
    juror: { style: 'moralist', speed: 'medium', bias: 0.58, notes: 'Speaks as a citizen of the public square.' },
    holds: ['You rated her playlist "ambient insurance".', 'You sat next to her on the train and did not speak.'],
    signature: ['speaker', 'sunset'],
  },
  {
    id: 'ben',
    name: 'Ben Oti',
    short: 'Ben',
    handle: '@benotí',
    tag: 'The Optimist',
    blurb: 'Owes you eleven pounds across four platforms. Will "transfer it tomorrow", swear on it.',
    colour: '#5E7A34',
    tint: '#DEE7CE',
    face: {
      bg: '#DEE7CE',
      skin: '#8A5A3B',
      hair: 'buzz',
      hairColour: '#14100C',
      eyes: 'dots',
      brows: 'flat',
      mouth: 'smile',
      accessory: 'moustache',
    },
    juror: { style: 'follower', speed: 'medium', bias: 0.5, notes: 'Votes with the majority, then apologises to both sides.' },
    holds: ['You lent him a jacket in March and mentioned it in July.', 'You said his fantasy football league was "a cry for help".'],
    signature: ['money', 'jacket'],
  },
  {
    id: 'cleo',
    name: 'Cleo Mendes',
    short: 'Cleo',
    handle: '@cleo.mendes',
    tag: 'The Archivist',
    blurb: 'Took forty photos of one sunset. Has never sent one. Your arm is in all of them.',
    colour: '#D2604A',
    tint: '#F7DCD3',
    face: {
      bg: '#F7DCD3',
      skin: '#E3B98F',
      hair: 'side',
      hairColour: '#3A2418',
      eyes: 'sleepy',
      brows: 'raised',
      mouth: 'smirk',
      accessory: 'earrings',
    },
    juror: { style: 'abstracted', speed: 'slow', bias: 0.52, notes: 'Votes last. Says something unexpectedly profound.' },
    holds: ['You photobombbed her "candid" and then asked for the photo.', 'You called the sunset "fine".'],
    signature: ['photo', 'sunset'],
  },
  {
    id: 'gus',
    name: 'Gus Halloran',
    short: 'Gus',
    handle: '@gush',
    tag: 'The Provocateur',
    blurb: 'Says "on my way" from the shower. Has never lost a karaoke argument, has never been right.',
    colour: '#E0762C',
    tint: '#F8E0CB',
    face: {
      bg: '#F8E0CB',
      skin: '#F2D3B8',
      hair: 'cap',
      hairColour: '#4A3320',
      eyes: 'lines',
      brows: 'angry',
      mouth: 'grin',
      accessory: 'beard',
    },
    juror: { style: 'loud', speed: 'fast', bias: 0.66, notes: 'Confident. Wrong. Very loud about it.' },
    holds: ['You told him his karaoke choice was "a war crime".', 'You beat him at darts and wouldn’t let him rematch.'],
    signature: ['shower', 'karaoke'],
  },
  {
    id: 'rue',
    name: 'Rue Tanaka',
    short: 'Rue',
    handle: '@rue.t',
    tag: 'The Deadpan',
    blurb: 'Spoils the film, then minimises the achievement. Replies to everything in one word.',
    colour: '#4A5568',
    tint: '#DCDFE6',
    face: {
      bg: '#DCDFE6',
      skin: '#E8CBAE',
      hair: 'beanie',
      hairColour: '#2A2A2A',
      eyes: 'dots',
      brows: 'flat',
      mouth: 'flat',
    },
    juror: { style: 'dry', speed: 'medium', bias: 0.47, notes: 'Votes "not guilty" and explains why in four words.' },
    holds: ['You said her favourite show was "mid".', 'You borrowed her umbrella and returned it wet. On purpose.'],
    signature: ['spoiler', 'umbrella'],
  },
  {
    id: 'nan',
    name: 'Nan Feng',
    short: 'Nan',
    handle: '@nanfeng',
    tag: 'The Navigator',
    blurb: 'Takes a shortcut that adds forty minutes. Insists she has "a feel for it".',
    colour: '#8A6BAE',
    tint: '#E7DDF1',
    face: {
      bg: '#E7DDF1',
      skin: '#EED3B6',
      hair: 'afro',
      hairColour: '#1A1418',
      eyes: 'round',
      brows: 'worried',
      mouth: 'o',
      accessory: 'glasses',
    },
    juror: { style: 'wanderer', speed: 'slow', bias: 0.55, notes: 'Opens with a story about a time she was lost.' },
    holds: ['You said "I’ll drive" and then directed her into a bridge.', 'You ate the last dumpling and called it "lunch".'],
    signature: ['shortcut', 'dumpling'],
  },
]

export const byId = (id: string): Friend | undefined => CREW.find((f) => f.id === id)
export const friendName = (id: string) => (id === ME ? 'You' : byId(id)?.short ?? 'Someone')
export const YOU = {
  id: ME,
  name: 'You',
  short: 'You',
  handle: '@you',
  tag: 'The Complainant',
  blurb: 'Holds chargers, fries and grudges. Files when moved.',
  colour: '#22262E',
  tint: '#E3E0D6',
  face: {
    bg: '#E3E0D6',
    skin: '#E9C9A8',
    hair: 'side',
    hairColour: '#33281E',
    eyes: 'round',
    brows: 'raised',
    mouth: 'smile',
  } as FaceSpec,
  juror: { style: 'dry', speed: 'medium', bias: 0.5, notes: 'You. Obviously.' },
  holds: [],
  signature: [],
}
