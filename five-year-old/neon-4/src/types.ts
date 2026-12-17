export type SceneId = 'meadow' | 'salon' | 'concert' | 'castle';

export type FartStyle =
  | 'squeaker'
  | 'raspberry'
  | 'bubbly'
  | 'tuba'
  | 'rapid'
  | 'balloon'
  | 'mega';

export type TreatId =
  | 'bean'
  | 'soapberry'
  | 'chili'
  | 'soda'
  | 'cupcake'
  | 'giggleberry'
  | 'icecream'
  | 'crownapple'
  | 'marshmallow'
  | 'mooncookie';

export type HatId =
  | 'none'
  | 'crown'
  | 'tiara'
  | 'frog'
  | 'cupcake'
  | 'ducky'
  | 'poopcrown'
  | 'flower'
  | 'wizard'
  | 'bow';

export type GlassesId = 'none' | 'stars' | 'hearts' | 'rainbow' | 'round';

export type WingId = 'none' | 'pegasus' | 'butterfly' | 'fairy' | 'rainbow';

export type CapeId = 'none' | 'royal' | 'starry' | 'rainbow' | 'tutu';

export type HornStyleId = 'classic' | 'crystal' | 'candycane' | 'icecream' | 'flower';

export type PatternId = 'solid' | 'stars' | 'hearts' | 'dots' | 'rainbow' | 'galaxy';

export type CoatColorId =
  | 'cream'
  | 'cottonpink'
  | 'lavender'
  | 'sky'
  | 'mint'
  | 'butter'
  | 'peach'
  | 'galaxy';

export type ManeColorId =
  | 'rainbow'
  | 'berry'
  | 'cotton'
  | 'ocean'
  | 'sunset'
  | 'gold'
  | 'galaxy';

export interface UnicornOutfit {
  coat: CoatColorId;
  mane: ManeColorId;
  pattern: PatternId;
  horn: HornStyleId;
  hat: HatId;
  glasses: GlassesId;
  wings: WingId;
  cape: CapeId;
}

export type UnicornEmotion =
  | 'happy'
  | 'giggle'
  | 'surprised'
  | 'cheeky'
  | 'blush'
  | 'eating'
  | 'spicy'
  | 'dizzy'
  | 'sleepy'
  | 'sleeping'
  | 'proud'
  | 'frosty';

export type UnicornAction =
  | 'idle'
  | 'walk'
  | 'jump'
  | 'spin'
  | 'rocket'
  | 'balloon'
  | 'slide'
  | 'bubbleTrapped'
  | 'dance'
  | 'bow'
  | 'hide'
  | 'bath'
  | 'tucked';

export interface Unicorn {
  id: number;
  archetype: 'buttercup' | 'berry' | 'sky' | 'mochi';
  unlocked: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetX: number;
  targetY: number;
  facing: 1 | -1;
  scale: number;
  baseScale: number;
  squashX: number;
  squashY: number;
  rotation: number;
  angularVel: number;

  outfit: UnicornOutfit;
  emotion: UnicornEmotion;
  emotionTimer: number;
  action: UnicornAction;
  actionTimer: number;

  // Comedy & physics state
  beanCount: number;
  pendingFartTimer: number;
  pendingFartStyle: FartStyle;
  mudLevel: number; // 0..1
  foamLevel: number; // 0..1
  sparkleCleanTimer: number;
  balloonScale: number; // 1..1.85
  bouncyTimer: number;
  trappedBubbleId: number | null;
  slideRainbowId: number | null;
  slideT: number;

  // Animation helpers
  blinkTimer: number;
  blinkOpen: number;
  walkPhase: number;
  breathPhase: number;
  maneWave: number;
  lookX: number;
  lookY: number;
  tongueOut: number;
  cheekPuff: number;
  earSteam: number;
  tuckedIn: boolean;
  snoreTimer: number;
  pitchVoice: number;
  favoriteFart: FartStyle;
}

export type CritterKind =
  | 'dragon'
  | 'cloudcat'
  | 'frogprince'
  | 'duckling'
  | 'narwhal'
  | 'bunny'
  | 'jellycorn'
  | 'babyPega';

export interface Critter {
  id: number;
  kind: CritterKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  bouncePhase: number;
  squash: number;
  actionTimer: number;
  sneezeTimer: number;
  hue: number;
}

export interface MysteryEgg {
  id: number;
  x: number;
  y: number;
  taps: number;
  wobble: number;
  wobbleVel: number;
  hue: number;
  pattern: number;
  critterKind: CritterKind;
  hatched: boolean;
  respawnTimer: number;
}

export interface Bubble {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  wobblePhase: number;
  wobbleAmp: number;
  hueShift: number;
  kind: 'soap' | 'fart' | 'rainbow' | 'dream' | 'note';
  trappedUnicornId: number | null;
  life: number;
  maxLife: number;
  popping: boolean;
  popProgress: number;
}

export interface RainbowPoint {
  x: number;
  y: number;
}

export interface RainbowRibbon {
  id: number;
  points: RainbowPoint[];
  life: number;
  maxLife: number;
  width: number;
  shimmerPhase: number;
  isComplete: boolean;
}

export interface FlyingTreat {
  id: number;
  treat: TreatId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  scale: number;
  targetUnicornId: number | null;
  pointerId: number | null;
  life: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  kind: 'sparkle' | 'star' | 'heart' | 'confetti' | 'puff' | 'drop' | 'note' | 'moon' | 'foam' | 'mud' | 'ring';
  rotation: number;
  vRot: number;
  gravity: number;
}

export interface CloudProp {
  id: number;
  x: number; // normalized 0..1 of world width or px
  y: number;
  scale: number;
  speed: number;
  puff: number;
  blush: number;
  sneezeTimer: number;
  faceMood: 'calm' | 'happy' | 'silly' | 'sleepy';
  noteIndex: number; // for concert xylophone clouds
}

export interface ToadstoolProp {
  id: number;
  xNorm: number;
  scale: number;
  hue: number;
  inflate: number;
  bounceVel: number;
  frogPeek: number;
  noteIndex: number;
}

export interface FlowerProp {
  xNorm: number;
  yOffset: number;
  scale: number;
  hue: number;
  swayPhase: number;
  bloom: number;
  spin: number;
}

export type IngredientId =
  | 'rainbowDrop'
  | 'soapBubble'
  | 'chiliBean'
  | 'glitterStar'
  | 'giggleBerry'
  | 'cloudFluff'
  | 'musicNote'
  | 'crownJewel';

export type SpellEffectId =
  | 'none'
  | 'zeroGravity'
  | 'giantHeads'
  | 'rainbowDisco'
  | 'fartTornado'
  | 'tinyTeacup'
  | 'jellyBounce'
  | 'crownRain'
  | 'bubbleStorm';

export interface ActiveSpell {
  kind: SpellEffectId;
  timer: number;
  duration: number;
}

export interface CauldronState {
  ingredients: IngredientId[];
  bubblePhase: number;
  swirlColor: string;
  eruptTimer: number;
  splashAmount: number;
}

export interface TouchRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface ActivePointer {
  id: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  downTime: number;
  mode: 'sky' | 'dragTreat' | 'scrub' | 'pet' | 'ui' | 'parentHold';
  rainbowId: number | null;
  dragTreatId: number | null;
  petUnicornId: number | null;
  hue: number;
  trailTimer: number;
}

export interface SavedFavourite {
  id: string;
  archetype: Unicorn['archetype'];
  outfit: UnicornOutfit;
}

export interface ParentSettings {
  sessionMinutes: number; // 0 = endless, else 5, 10, 15, 20
  volume: 'quiet' | 'normal' | 'loud';
  fartLevel: 'full' | 'gentle';
}

export interface PlayStats {
  bubblesPopped: number;
  rainbowsPainted: number;
  treatsFed: number;
  tootsGiggled: number;
  crittersHatched: number;
  spellsCast: number;
  sessionsPlayed: number;
}

export interface IdleHint {
  active: boolean;
  x: number;
  y: number;
  icon: 'crown' | 'bubble' | 'bean' | 'rainbow' | 'egg' | 'cauldron' | 'sponge' | 'horn' | 'blanket' | 'sun';
  pulse: number;
}

export type SalonCategory = 'coat' | 'mane' | 'hat' | 'wings' | 'glasses' | 'cape' | 'bath';

export interface LayoutMetrics {
  width: number;
  height: number;
  isPortrait: boolean;
  isCompact: boolean;
  groundY: number;
  dockHeight: number;
  safeTop: number;
  safeBottom: number;
  buttonScale: number;
}

export interface UIHitZone {
  id: string;
  kind:
    | 'scene'
    | 'treat'
    | 'salonCat'
    | 'salonItem'
    | 'salonFavSave'
    | 'salonFavLoad'
    | 'salonUnicorn'
    | 'concertCmd'
    | 'ingredient'
    | 'wand'
    | 'crownPickup'
    | 'sunWake'
    | 'blanketTuck'
    | 'summonFriend'
    | 'parentCorner';
  x: number;
  y: number;
  r: number; // circular hit radius (or half-width)
  w?: number;
  h?: number;
  payload: string;
  bounce: number;
}
