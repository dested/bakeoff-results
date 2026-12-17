export type TeamId = 0 | 1;
export type Difficulty = 'rookie' | 'allstar' | 'legend';
export type GameMode = '1p' | '2p_vs' | '2p_coop' | 'demo' | 'film';

export type MatchPhase =
  | 'tipoff'
  | 'live'
  | 'inbound'
  | 'replay'
  | 'quarter_break'
  | 'overtime_break'
  | 'final';

export type HairStyle =
  | 'flattop'
  | 'shaved_goatee'
  | 'goggles_fade'
  | 'mohawk'
  | 'ponytail'
  | 'beard_buzz'
  | 'spiked_mohawk'
  | 'bleached_crop'
  | 'tall_afro'
  | 'locs'
  | 'spiky'
  | 'mustache_band';

export interface PlayerStatsRating {
  speed: number;  // 1-10
  dunk: number;   // 1-10
  threePt: number;// 1-10
  power: number;  // 1-10
  block: number;  // 1-10
  steal: number;  // 1-10
}

export interface PlayerAppearance {
  height: number;      // meters (1.80 - 2.13)
  bulk: number;        // 0.78 (lean) to 1.28 (hulking)
  armReach: number;    // 0.92 to 1.15
  skinColor: string;
  hairColor: string;
  hairStyle: HairStyle;
  hasHeadband?: boolean;
  headbandColor?: string;
  hasGoggles?: boolean;
  hasArmSleeve?: boolean;
  hasKneePads?: boolean;
  hasHighSocks?: boolean;
  shoeAccent: string;
}

export interface PlayerProfile {
  id: string;
  teamKey: string;
  firstName: string;
  nickname: string;
  lastName: string;
  number: number;
  position: string;
  archetype: string;
  stats: PlayerStatsRating;
  appearance: PlayerAppearance;
}

export interface TeamProfile {
  key: string;
  city: string;
  name: string;
  shortName: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  jerseyTextColor: string;
  emblemType: 'bolt' | 'flare' | 'fang' | 'phantom';
  tagline: string;
  defaultDuo: [number, number]; // indices into players[]
  players: PlayerProfile[];
}

export type DunkId =
  | 'tomahawk'
  | 'two_hand_slam'
  | 'windmill_360'
  | 'between_legs'
  | 'reverse_double'
  | 'superman_meteor'
  | 'helicopter_720'
  | 'shatter_monster';

export interface DunkDefinition {
  id: DunkId;
  name: string;
  callout: string;
  voiceLine: string;
  tier: 1 | 2 | 3;
  minDunk: number;
  minPower: number;
  minDist: number;
  maxDist: number;
  peakHeight: number;
  duration: number;
  rimFlex: number;
  replayScore: number;
  requiresTurbo?: boolean;
  requiresFireOrHighDunk?: boolean;
}

export type PlayerAction =
  | 'idle'
  | 'run'
  | 'shoot_charge'
  | 'shoot_release'
  | 'pump_fake'
  | 'layup'
  | 'dunk'
  | 'alley_oop_jump'
  | 'pass'
  | 'steal'
  | 'shove'
  | 'block'
  | 'rebound'
  | 'knockdown'
  | 'celebrate';

export type ShotTimingGrade =
  | 'PERFECT'
  | 'GOOD'
  | 'EARLY'
  | 'LATE'
  | 'VERY_EARLY'
  | 'VERY_LATE';

export type ContestGrade =
  | 'WIDE_OPEN'
  | 'LIGHT'
  | 'CONTESTED'
  | 'SMOTHERED';

export interface ShotFeedback {
  playerIndex: number;
  timing: ShotTimingGrade;
  contest: ContestGrade;
  chancePct: number;
  isThree: boolean;
  isLayup: boolean;
  onFire: boolean;
  made: boolean | null; // null while in flight
  reason: string;
  timer: number;
}

export interface PlayerBoxScore {
  points: number;
  fgm: number;
  fga: number;
  tpm: number;
  tpa: number;
  dunks: number;
  alleyOops: number;
  rebounds: number;
  assists: number;
  steals: number;
  blocks: number;
  shoves: number;
  turnovers: number;
}

export interface PlayerState {
  index: number; // 0,1 = Team 0; 2,3 = Team 1
  team: TeamId;
  slot: 0 | 1;
  profile: PlayerProfile;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: number; // radians around Y (0 = +X, PI = -X)
  turbo: number;  // 0..100
  turboUsing: boolean;
  action: PlayerAction;
  actionTimer: number;
  actionDuration: number;
  // Jump shot / dunk / layup state
  shotCharge: number; // 0..1
  shotSweetMin: number;
  shotSweetMax: number;
  shotIsThree: boolean;
  dunkId: DunkId | null;
  dunkStartX: number;
  dunkStartZ: number;
  dunkRimX: number;
  dunkPeakY: number;
  dunkSlammed: boolean;
  dunkAlleyOop: boolean;
  dunkContestedBy: number;
  // Cooldowns & status
  stealCooldown: number;
  shoveCooldown: number;
  pickupLockTimer: number;
  pumpFakeStun: number; // defender jumped on pump fake
  knockdownTimer: number;
  dribblePhase: number;
  runCycle: number;
  // Fire streak
  streak: number;
  heatingUp: boolean;
  onFire: boolean;
  fireTimer: number;
  // Control & AI hints
  isHuman: boolean;
  humanSlot: 0 | 1 | null; // 0 = P1, 1 = P2
  aiRoleTimer: number;
  aiTargetX: number;
  aiTargetZ: number;
  aiCutToRim: boolean;
  aiShotDelay: number;
  aiDesireAction: 'none' | 'drive' | 'shoot' | 'pass' | 'oop';
  box: PlayerBoxScore;
}

export type BallMode =
  | 'tipoff'
  | 'held'
  | 'pass'
  | 'alley_oop'
  | 'shot'
  | 'loose'
  | 'dead_score'
  | 'inbound';

export interface BallState {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  mode: BallMode;
  holder: number; // -1 if none
  lastTouchPlayer: number;
  lastTouchTeam: TeamId | -1;
  // Pass / lob info
  passFrom: number;
  passTo: number;
  passProgress: number;
  passDuration: number;
  passStartX: number;
  passStartY: number;
  passStartZ: number;
  passEndX: number;
  passEndY: number;
  passEndZ: number;
  passArcHeight: number;
  // Shot tracking
  shooter: number;
  shooterTeam: TeamId | -1;
  assister: number;
  assistWindow: number; // seconds remaining for an assist
  shotPoints: 2 | 3;
  shotIsLayup: boolean;
  shotWillMake: boolean;
  shotSwish: boolean;
  shotHitRim: boolean;
  shotDescending: boolean;
  shotTargetX: number;
  shotTargetZ: number;
  shotBuzzerLive: boolean; // released before clock hit 0
  shotOnFire: boolean;
  rimBounceCount: number;
  onFireVisual: boolean;
}

export interface ControlInput {
  moveX: number; // -1..1
  moveZ: number; // -1..1
  turbo: boolean;
  shootDown: boolean;
  shootPressed: boolean;
  shootReleased: boolean;
  passPressed: boolean;
  shovePressed: boolean; // Shove on D, Alley-Oop on O
}

export interface GameEvent {
  type:
    | 'tipoff'
    | 'dribble'
    | 'squeak'
    | 'shot_release'
    | 'swish'
    | 'rim_hit'
    | 'backboard_hit'
    | 'score'
    | 'dunk'
    | 'alley_oop'
    | 'posterize'
    | 'block'
    | 'goaltend'
    | 'steal'
    | 'shove'
    | 'rebound'
    | 'pass'
    | 'pump_fake'
    | 'heating_up'
    | 'on_fire'
    | 'fire_out'
    | 'shot_clock_violation'
    | 'quarter_end'
    | 'overtime'
    | 'buzzer_beater'
    | 'match_end'
    | 'replay_start'
    | 'replay_end';
  playerIndex?: number;
  victimIndex?: number;
  team?: TeamId;
  x?: number;
  y?: number;
  z?: number;
  points?: number;
  dunkId?: DunkId;
  callout?: string;
  subCallout?: string;
  voiceLine?: string;
  intensity?: number; // 0..1
}

export interface ReplayPlayerSnapshot {
  x: number;
  y: number;
  z: number;
  facing: number;
  action: PlayerAction;
  actionTimer: number;
  actionDuration: number;
  dunkId: DunkId | null;
  runCycle: number;
  onFire: boolean;
  heatingUp: boolean;
  knockdownTimer: number;
}

export interface ReplayFrame {
  players: ReplayPlayerSnapshot[];
  ballX: number;
  ballY: number;
  ballZ: number;
  ballOnFire: boolean;
  ballMode: BallMode;
  ballHolder: number;
  rimFlexLeft: number;
  rimFlexRight: number;
  netWhipLeft: number;
  netWhipRight: number;
}

export interface MatchConfig {
  seed: number | string;
  mode: GameMode;
  difficulty: Difficulty;
  teamKeys: [string, string];
  duos?: [[number, number], [number, number]];
  headless?: boolean;
  enableReplays?: boolean;
  autoAdvanceBreaks?: boolean;
}

export interface SimResult {
  score: [number, number];
  quarters: number;
  dunks: number;
  seconds: number;
}

export interface GameState {
  seed: number;
  mode: GameMode;
  difficulty: Difficulty;
  teams: [TeamProfile, TeamProfile];
  phase: MatchPhase;
  quarter: number; // 1..4, 5+ = OT
  clock: number;   // seconds remaining in current period
  elapsedGameSeconds: number;
  shotClock: number;
  score: [number, number];
  quarterScores: Array<[number, number]>;
  possession: TeamId | -1;
  inboundTeam: TeamId;
  inboundTimer: number;
  inboundPasser: number;
  phaseTimer: number;
  tipoffTimer: number;
  tipoffDone: boolean;
  done: boolean;
  winner: TeamId | -1;
  // Visual / feel signals read by renderer
  rimFlex: [number, number];     // left hoop (0), right hoop (1)
  rimFlexVel: [number, number];
  netWhip: [number, number];
  backboardLight: [number, number]; // red buzzer LED timer
  crowdExcitement: number;       // 0..1
  hitstopTimer: number;
  cameraShake: number;
  // Active feedback & callouts
  lastShotFeedback: ShotFeedback | null;
  calloutText: string;
  calloutSub: string;
  calloutColor: string;
  calloutTimer: number;
  // Players & ball
  players: PlayerState[];
  ball: BallState;
  // Replay state
  replayActive: boolean;
  replayFrames: ReplayFrame[];
  replayCursor: number;
  replayFocalRim: 0 | 1;
  replayDunkName: string;
  replayCooldown: number;
  // Stats
  totalDunks: number;
  lastDunkIds: DunkId[];
  // Per-step events drained by audio/VFX layer
  events: GameEvent[];
}
