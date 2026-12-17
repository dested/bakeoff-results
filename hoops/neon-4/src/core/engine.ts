import { computeAIInput, emptyInput } from './ai';
import {
  BACKBOARD_MAX_Y,
  BACKBOARD_MIN_Y,
  BACKBOARD_X,
  BALL_GRAVITY,
  BALL_RADIUS,
  COURT_HALF_X,
  COURT_HALF_Z,
  FIRE_MAX_DURATION,
  FIRE_STREAK_HEAT,
  FIRE_STREAK_ON,
  FIXED_DT,
  GRAVITY,
  INBOUND_DURATION,
  OT_SECONDS,
  PAINT_X_START,
  PLAYER_BOUND_X,
  PLAYER_BOUND_Z,
  PUMP_FAKE_MAX_HOLD,
  QUARTER_BREAK_AUTO_SECONDS,
  QUARTER_SECONDS,
  REPLAY_BUFFER_FRAMES,
  REPLAY_COOLDOWN_SECONDS,
  REPLAY_PLAYBACK_DURATION,
  RIM_RADIUS,
  RIM_X,
  RIM_Y,
  SHOT_CHARGE_DURATION,
  SHOT_CLOCK_SECONDS,
  THREE_PT_CORNER_Z,
  THREE_PT_RADIUS,
} from './constants';
import { DUNKS, pickDunkForPlayer } from './dunks';
import { hashSeed, PRNG } from './prng';
import { getTeamByKey } from './roster';
import type {
  ContestGrade,
  ControlInput,
  GameEvent,
  GameState,
  MatchConfig,
  PlayerBoxScore,
  PlayerProfile,
  PlayerState,
  ReplayFrame,
  ShotTimingGrade,
  SimResult,
  TeamId,
  TeamProfile,
} from './types';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function dist2D(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz);
}

function emptyBox(): PlayerBoxScore {
  return {
    points: 0,
    fgm: 0,
    fga: 0,
    tpm: 0,
    tpa: 0,
    dunks: 0,
    alleyOops: 0,
    rebounds: 0,
    assists: 0,
    steals: 0,
    blocks: 0,
    shoves: 0,
    turnovers: 0,
  };
}

function createPlayer(
  index: number,
  team: TeamId,
  slot: 0 | 1,
  profile: PlayerProfile,
  isHuman: boolean,
  humanSlot: 0 | 1 | null
): PlayerState {
  return {
    index,
    team,
    slot,
    profile,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing: team === 0 ? 0 : Math.PI,
    turbo: 100,
    turboUsing: false,
    action: 'idle',
    actionTimer: 0,
    actionDuration: 0,
    shotCharge: 0,
    shotSweetMin: 0.62,
    shotSweetMax: 0.78,
    shotIsThree: false,
    dunkId: null,
    dunkStartX: 0,
    dunkStartZ: 0,
    dunkRimX: 0,
    dunkPeakY: 2.5,
    dunkSlammed: false,
    dunkAlleyOop: false,
    dunkContestedBy: -1,
    stealCooldown: 0,
    shoveCooldown: 0,
    pickupLockTimer: 0,
    pumpFakeStun: 0,
    knockdownTimer: 0,
    dribblePhase: 0,
    runCycle: 0,
    streak: 0,
    heatingUp: false,
    onFire: false,
    fireTimer: 0,
    isHuman,
    humanSlot,
    aiRoleTimer: 0.2,
    aiTargetX: 0,
    aiTargetZ: 0,
    aiCutToRim: false,
    aiShotDelay: 0,
    aiDesireAction: 'drive',
    box: emptyBox(),
  };
}

export class MatchEngine {
  public state: GameState;
  private rng: PRNG;
  private headless: boolean;
  private enableReplays: boolean;
  private autoAdvanceBreaks: boolean;
  private replayRing: ReplayFrame[] = [];
  private replayPlaybackElapsed = 0;
  private replayPendingInboundTeam: TeamId = 0;
  private replayRecordToggle = 0;

  constructor(config: MatchConfig) {
    const numericSeed = hashSeed(config.seed);
    this.rng = new PRNG(numericSeed);
    this.headless = Boolean(config.headless);
    this.enableReplays = this.headless ? false : (config.enableReplays ?? true);
    this.autoAdvanceBreaks =
      this.headless ||
      config.mode === 'demo' ||
      config.mode === 'film' ||
      Boolean(config.autoAdvanceBreaks);

    const team0 = getTeamByKey(config.teamKeys[0]);
    const team1 = getTeamByKey(config.teamKeys[1]);
    const duo0 = config.duos?.[0] ?? team0.defaultDuo;
    const duo1 = config.duos?.[1] ?? team1.defaultDuo;

    const p0Human = config.mode === '1p' || config.mode === '2p_vs' || config.mode === '2p_coop';
    const p1Human = config.mode === '2p_coop';
    const p2Human = config.mode === '2p_vs';

    const players: PlayerState[] = [
      createPlayer(0, 0, 0, team0.players[duo0[0]], p0Human, p0Human ? 0 : null),
      createPlayer(1, 0, 1, team0.players[duo0[1]], p1Human, p1Human ? 1 : null),
      createPlayer(2, 1, 0, team1.players[duo1[0]], p2Human, p2Human ? 1 : null),
      createPlayer(3, 1, 1, team1.players[duo1[1]], false, null),
    ];

    this.state = {
      seed: numericSeed,
      mode: config.mode,
      difficulty: config.difficulty,
      teams: [team0, team1],
      phase: 'tipoff',
      quarter: 1,
      clock: QUARTER_SECONDS,
      elapsedGameSeconds: 0,
      shotClock: SHOT_CLOCK_SECONDS,
      score: [0, 0],
      quarterScores: [[0, 0]],
      possession: -1,
      inboundTeam: 0,
      inboundTimer: 0,
      inboundPasser: 0,
      phaseTimer: 0,
      tipoffTimer: 0,
      tipoffDone: false,
      done: false,
      winner: -1,
      rimFlex: [0, 0],
      rimFlexVel: [0, 0],
      netWhip: [0, 0],
      backboardLight: [0, 0],
      crowdExcitement: 0.28,
      hitstopTimer: 0,
      cameraShake: 0,
      lastShotFeedback: null,
      calloutText: '',
      calloutSub: '',
      calloutColor: '#FFD800',
      calloutTimer: 0,
      players,
      ball: {
        x: 0,
        y: 1.4,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        spinX: 0,
        spinY: 0,
        spinZ: 0,
        mode: 'tipoff',
        holder: -1,
        lastTouchPlayer: -1,
        lastTouchTeam: -1,
        passFrom: -1,
        passTo: -1,
        passProgress: 0,
        passDuration: 0.35,
        passStartX: 0,
        passStartY: 1.5,
        passStartZ: 0,
        passEndX: 0,
        passEndY: 1.5,
        passEndZ: 0,
        passArcHeight: 0.5,
        shooter: -1,
        shooterTeam: -1,
        assister: -1,
        assistWindow: 0,
        shotPoints: 2,
        shotIsLayup: false,
        shotWillMake: false,
        shotSwish: false,
        shotHitRim: false,
        shotDescending: false,
        shotTargetX: 0,
        shotTargetZ: 0,
        shotBuzzerLive: false,
        shotOnFire: false,
        rimBounceCount: 0,
        onFireVisual: false,
      },
      replayActive: false,
      replayFrames: [],
      replayCursor: 0,
      replayFocalRim: 1,
      replayDunkName: '',
      replayCooldown: 2.0,
      totalDunks: 0,
      lastDunkIds: [],
      events: [],
    };

    this.setupTipoff();
  }

  public advanceFromBreak(): void {
    const s = this.state;
    if (s.phase === 'quarter_break') {
      this.startNextQuarter();
    } else if (s.phase === 'overtime_break') {
      this.startOvertimePeriod();
    }
  }

  public skipReplay(): void {
    const s = this.state;
    if (s.phase === 'replay' && s.replayActive) {
      this.finishReplay();
    }
  }

  public step(
    dt: number = FIXED_DT,
    humanInputs?: Partial<Record<0 | 1, ControlInput>>
  ): void {
    const s = this.state;
    s.events = [];

    if (s.done) return;

    // Decay visual signals
    s.cameraShake = Math.max(0, s.cameraShake - dt * 2.6);
    s.crowdExcitement = Math.max(0.18, s.crowdExcitement - dt * 0.12);
    s.backboardLight[0] = Math.max(0, s.backboardLight[0] - dt);
    s.backboardLight[1] = Math.max(0, s.backboardLight[1] - dt);
    s.replayCooldown = Math.max(0, s.replayCooldown - dt);
    if (s.calloutTimer > 0) {
      s.calloutTimer = Math.max(0, s.calloutTimer - dt);
    }
    if (s.lastShotFeedback) {
      s.lastShotFeedback.timer -= dt;
      if (s.lastShotFeedback.timer <= 0) s.lastShotFeedback = null;
    }

    // Spring physics for breakaway rims & net whips
    for (let i = 0; i < 2; i++) {
      const k = 95;
      const damp = 9.5;
      const acc = -k * s.rimFlex[i] - damp * s.rimFlexVel[i];
      s.rimFlexVel[i] += acc * dt;
      s.rimFlex[i] += s.rimFlexVel[i] * dt;
      s.netWhip[i] = Math.max(0, s.netWhip[i] - dt * 1.9);
    }

    // Hitstop freeze frame (visual impact punch; skipped in headless)
    if (!this.headless && s.hitstopTimer > 0) {
      s.hitstopTimer = Math.max(0, s.hitstopTimer - dt);
      return;
    }

    // Handle Replay Phase
    if (s.phase === 'replay') {
      this.stepReplay(dt, humanInputs);
      return;
    }

    // Handle Quarter / OT Break Phases
    if (s.phase === 'quarter_break' || s.phase === 'overtime_break') {
      s.phaseTimer -= dt;
      const anySkip =
        humanInputs &&
        ((humanInputs[0]?.shootPressed || humanInputs[0]?.passPressed) ||
          (humanInputs[1]?.shootPressed || humanInputs[1]?.passPressed));
      if (this.headless || (this.autoAdvanceBreaks && s.phaseTimer <= 0) || (anySkip && s.phaseTimer < QUARTER_BREAK_AUTO_SECONDS - 0.5)) {
        this.advanceFromBreak();
      }
      return;
    }

    // Gather inputs for all 4 players
    this.updateHumanAssignments();
    const inputs: ControlInput[] = [];
    for (const p of s.players) {
      if (p.isHuman && p.humanSlot !== null && humanInputs?.[p.humanSlot]) {
        inputs.push(humanInputs[p.humanSlot]!);
      } else {
        inputs.push(computeAIInput(s, p, dt, this.rng));
      }
    }

    // Phase-specific stepping
    if (s.phase === 'tipoff') {
      this.stepTipoff(dt, inputs);
    } else if (s.phase === 'inbound') {
      this.stepInbound(dt, inputs);
    } else if (s.phase === 'live') {
      this.stepLive(dt, inputs);
    }

    // Record replay ring buffer during live play
    if (this.enableReplays && s.phase === 'live') {
      this.recordReplayFrame();
    }
  }

  private emit(ev: GameEvent): void {
    this.state.events.push(ev);
  }

  private triggerCallout(text: string, sub: string, color = '#FFD800', duration = 1.65): void {
    this.state.calloutText = text;
    this.state.calloutSub = sub;
    this.state.calloutColor = color;
    this.state.calloutTimer = duration;
  }

  private getTeamJumper(team: TeamId): PlayerState {
    const a = this.state.players[team * 2];
    const b = this.state.players[team * 2 + 1];
    return a.profile.appearance.height >= b.profile.appearance.height ? a : b;
  }

  private setupTipoff(): void {
    const s = this.state;
    s.phase = 'tipoff';
    s.tipoffTimer = 0;
    s.tipoffDone = false;
    s.possession = -1;
    s.shotClock = SHOT_CLOCK_SECONDS;

    // Taller player on each team takes center tip-off; guard lines up behind!
    const j0 = this.getTeamJumper(0);
    const g0 = s.players.find((p) => p.team === 0 && p.index !== j0.index)!;
    const j1 = this.getTeamJumper(1);
    const g1 = s.players.find((p) => p.team === 1 && p.index !== j1.index)!;

    const assign = (p: PlayerState, x: number, z: number, facing: number) => {
      p.x = x;
      p.y = 0;
      p.z = z;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.facing = facing;
      p.action = 'idle';
      p.actionTimer = 0;
      p.dunkId = null;
      p.knockdownTimer = 0;
      p.turbo = 100;
      p.shotCharge = 0;
    };

    assign(g0, -3.4, -1.6, 0);
    assign(j0, -0.85, 0.0, 0);
    assign(g1, 3.4, 1.6, Math.PI);
    assign(j1, 0.85, 0.0, Math.PI);

    s.ball.mode = 'tipoff';
    s.ball.holder = -1;
    s.ball.x = 0;
    s.ball.y = 1.5;
    s.ball.z = 0;
    s.ball.vx = 0;
    s.ball.vy = 8.4;
    s.ball.vz = 0;
    s.ball.onFireVisual = false;

    this.triggerCallout(
      s.quarter > 4 ? `OVERTIME ${s.quarter - 4}!` : 'TIP-OFF!',
      `${s.teams[0].name} vs ${s.teams[1].name}`,
      '#00E5FF',
      1.4
    );
    this.emit({ type: 'tipoff', x: 0, y: 2.0, z: 0, voiceLine: 'TIPOFF' });
  }

  private stepTipoff(dt: number, inputs: ControlInput[]): void {
    const s = this.state;
    const b = s.ball;
    s.tipoffTimer += dt;

    // Ball rises and falls at center
    b.vy -= BALL_GRAVITY * dt;
    b.y += b.vy * dt;
    b.spinX += dt * 7;

    // Jumpers (taller player per team, or human pressing shoot) can leap for the tip!
    const j0Idx = this.getTeamJumper(0).index;
    const j1Idx = this.getTeamJumper(1).index;
    for (let i = 0; i < 4; i++) {
      const p = s.players[i];
      const inp = inputs[i];
      const isJumper = p.index === j0Idx || p.index === j1Idx || p.isHuman;
      if (isJumper && inp.shootPressed && p.y <= 0.01 && s.tipoffTimer > 0.14) {
        const reachBoost = (p.profile.stats.block + p.profile.stats.dunk) * 0.08;
        p.vy = 6.7 + reachBoost;
        p.action = 'rebound';
        p.actionTimer = 0;
        p.actionDuration = 0.7;
      }
      if (p.y > 0 || p.vy > 0) {
        p.vy -= GRAVITY * dt;
        p.y += p.vy * dt;
        if (p.y <= 0) {
          p.y = 0;
          p.vy = 0;
          p.action = 'idle';
        }
      }
    }

    // Check if a jumper reaches the ball near its apex!
    if (s.tipoffTimer > 0.25) {
      let bestWinner = -1;
      let bestReach = -Infinity;
      for (const p of s.players) {
        const handY = p.y + p.profile.appearance.height * 1.18;
        const distXZ = Math.hypot(p.x - b.x, p.z - b.z);
        if (distXZ < 1.35 && Math.abs(handY - b.y) < 0.72) {
          const score = handY + p.profile.stats.block * 0.04 + this.rng.next() * 0.18;
          if (score > bestReach) {
            bestReach = score;
            bestWinner = p.index;
          }
        }
      }

      // Fallback if ball falls below 2.1m descending without tap
      if (bestWinner === -1 && b.vy < 0 && b.y <= 2.15) {
        const p1 = this.getTeamJumper(0);
        const p3 = this.getTeamJumper(1);
        const w1 = p1.profile.appearance.height + p1.profile.stats.block * 0.05 + this.rng.next() * 0.35;
        const w3 = p3.profile.appearance.height + p3.profile.stats.block * 0.05 + this.rng.next() * 0.35;
        bestWinner = w1 >= w3 ? p1.index : p3.index;
      }

      if (bestWinner !== -1) {
        const winner = s.players[bestWinner];
        const teammate = s.players.find((o) => o.team === winner.team && o.index !== winner.index)!;
        s.phase = 'live';
        s.possession = winner.team;
        s.shotClock = SHOT_CLOCK_SECONDS;
        this.launchPass(winner, teammate, false);
        this.emit({
          type: 'rebound',
          playerIndex: winner.index,
          team: winner.team,
          x: b.x,
          y: b.y,
          z: b.z,
        });
      }
    }
  }

  private setupInbound(team: TeamId, reason?: string): void {
    const s = this.state;
    s.phase = 'inbound';
    s.inboundTeam = team;
    s.inboundTimer = INBOUND_DURATION;
    s.possession = team;
    s.shotClock = SHOT_CLOCK_SECONDS;

    const atkDir = team === 0 ? 1 : -1;
    const baseX = -atkDir * (COURT_HALF_X - 0.65);

    const inboundTeamPlayers = s.players.filter((p) => p.team === team);
    const defTeamPlayers = s.players.filter((p) => p.team !== team);

    const passer = inboundTeamPlayers[1];
    const receiver = inboundTeamPlayers[0];
    s.inboundPasser = passer.index;

    for (const p of s.players) {
      p.y = 0;
      p.vx = 0;
      p.vy = 0;
      p.vz = 0;
      p.action = 'idle';
      p.actionTimer = 0;
      p.dunkId = null;
      p.shotCharge = 0;
      p.knockdownTimer = 0;
      p.pickupLockTimer = 0;
    }

    passer.x = baseX;
    passer.z = -1.6;
    passer.facing = atkDir > 0 ? 0 : Math.PI;

    receiver.x = baseX + atkDir * 2.8;
    receiver.z = 0.8;
    receiver.facing = atkDir > 0 ? Math.PI : 0;

    defTeamPlayers[0].x = -atkDir * 4.5;
    defTeamPlayers[0].z = 1.2;
    defTeamPlayers[0].facing = atkDir > 0 ? Math.PI : 0;

    defTeamPlayers[1].x = -atkDir * 2.2;
    defTeamPlayers[1].z = -1.6;
    defTeamPlayers[1].facing = atkDir > 0 ? Math.PI : 0;

    s.ball.mode = 'inbound';
    s.ball.holder = passer.index;
    s.ball.lastTouchPlayer = passer.index;
    s.ball.lastTouchTeam = team;
    s.ball.x = passer.x + atkDir * 0.4;
    s.ball.y = 1.35;
    s.ball.z = passer.z;
    s.ball.vx = 0;
    s.ball.vy = 0;
    s.ball.vz = 0;
    s.ball.onFireVisual = passer.onFire;
    s.ball.assister = -1;
    s.ball.assistWindow = 0;

    if (reason) {
      this.triggerCallout(reason, `${s.teams[team].name} BALL`, s.teams[team].primaryColor, 1.3);
    }
  }

  private stepInbound(dt: number, _inputs: ControlInput[]): void {
    const s = this.state;
    s.inboundTimer -= dt;
    const passer = s.players[s.inboundPasser];
    const receiver = s.players.find((p) => p.team === s.inboundTeam && p.index !== passer.index)!;

    // Keep ball in passer's hands
    const dir = s.inboundTeam === 0 ? 1 : -1;
    s.ball.x = passer.x + dir * 0.35;
    s.ball.y = 1.35;
    s.ball.z = passer.z;

    if (s.inboundTimer <= 0) {
      s.phase = 'live';
      this.launchPass(passer, receiver, false);
      // Slight steal grace on inbound receiver
      for (const p of s.players) {
        if (p.team !== s.inboundTeam) {
          p.stealCooldown = Math.max(p.stealCooldown, 0.55);
          p.shoveCooldown = Math.max(p.shoveCooldown, 0.55);
        }
      }
    }
  }

  private stepLive(dt: number, inputs: ControlInput[]): void {
    const s = this.state;
    const b = s.ball;

    // 1. Update Game Clock & Shot Clock
    const prevClock = s.clock;
    s.clock = Math.max(0, s.clock - dt);
    s.elapsedGameSeconds += prevClock - s.clock;

    if (b.assistWindow > 0) {
      b.assistWindow = Math.max(0, b.assistWindow - dt);
      if (b.assistWindow <= 0) b.assister = -1;
    }

    if (s.possession !== -1 && (b.mode === 'held' || b.mode === 'pass' || b.mode === 'alley_oop')) {
      s.shotClock = Math.max(0, s.shotClock - dt);
      if (s.shotClock <= 0) {
        // Shot clock violation!
        const violTeam = s.possession;
        const nextTeam: TeamId = violTeam === 0 ? 1 : 0;
        if (b.holder !== -1) s.players[b.holder].box.turnovers++;
        s.backboardLight[violTeam === 0 ? 1 : 0] = 1.4;
        this.emit({ type: 'shot_clock_violation', team: violTeam, voiceLine: 'VIOLATION' });
        this.setupInbound(nextTeam, 'SHOT CLOCK VIOLATION!');
        return;
      }
    }

    // 2. Fire timers
    for (const p of s.players) {
      if (p.onFire) {
        p.fireTimer -= dt;
        p.turbo = 100;
        if (p.fireTimer <= 0) {
          p.onFire = false;
          p.heatingUp = false;
          p.streak = 0;
          this.emit({ type: 'fire_out', playerIndex: p.index, team: p.team });
        }
      }
    }

    // 3. Step all 4 players
    for (let i = 0; i < 4; i++) {
      this.stepPlayer(s.players[i], inputs[i], dt);
    }

    // 4. Player-to-player soft body separation (prevents stacking inside each other)
    this.resolvePlayerCollisions();

    // 5. Step ball physics & catch/score/rebound resolution
    this.stepBall(dt);

    // 6. Check End of Quarter / Overtime!
    // Wait until any live shot or dunk in flight finishes so buzzer-beaters count!
    const dunkInFlight = s.players.some((p) => p.action === 'dunk' || p.action === 'layup');
    const shotInFlight = b.mode === 'shot' || b.mode === 'alley_oop';
    if (s.clock <= 0 && !shotInFlight && !dunkInFlight && s.phase === 'live') {
      this.handlePeriodEnd();
    }
  }

  private stepPlayer(p: PlayerState, inp: ControlInput, dt: number): void {
    const s = this.state;
    const b = s.ball;
    const stats = p.profile.stats;
    const hasBall = b.mode === 'held' && b.holder === p.index;
    const atkDir = p.team === 0 ? 1 : -1;
    const targetRimX = atkDir * RIM_X;

    p.stealCooldown = Math.max(0, p.stealCooldown - dt);
    p.shoveCooldown = Math.max(0, p.shoveCooldown - dt);
    p.pickupLockTimer = Math.max(0, p.pickupLockTimer - dt);
    p.pumpFakeStun = Math.max(0, p.pumpFakeStun - dt);

    // --- KNOCKDOWN STATE ---
    if (p.action === 'knockdown') {
      p.knockdownTimer -= dt;
      p.actionTimer += dt;
      p.x = clamp(p.x + p.vx * dt, -PLAYER_BOUND_X, PLAYER_BOUND_X);
      p.z = clamp(p.z + p.vz * dt, -PLAYER_BOUND_Z, PLAYER_BOUND_Z);
      p.vx *= Math.pow(0.06, dt);
      p.vz *= Math.pow(0.06, dt);
      if (p.y > 0 || p.vy > 0) {
        p.vy -= GRAVITY * dt;
        p.y = Math.max(0, p.y + p.vy * dt);
        if (p.y <= 0) p.vy = 0;
      }
      if (p.knockdownTimer <= 0) {
        p.action = 'idle';
        p.actionTimer = 0;
      }
      return;
    }

    // --- ACTIVE DUNK FLIGHT ---
    if (p.action === 'dunk' && p.dunkId) {
      this.stepDunk(p, dt);
      return;
    }

    // --- ACTIVE LAYUP FLIGHT ---
    if (p.action === 'layup') {
      this.stepLayup(p, dt);
      return;
    }

    // --- ACTIVE JUMP SHOT CHARGE ---
    if (p.action === 'shoot_charge') {
      p.actionTimer += dt;
      p.shotCharge = Math.min(1, p.actionTimer / SHOT_CHARGE_DURATION);

      // Rise into jump shot smoothly
      const jumpT = clamp((p.actionTimer - 0.06) / 0.44, 0, 1);
      p.y = Math.sin(jumpT * Math.PI * 0.85) * (0.95 + stats.dunk * 0.04);
      p.vx *= 0.84;
      p.vz *= 0.84;
      p.x = clamp(p.x + p.vx * dt, -PLAYER_BOUND_X, PLAYER_BOUND_X);
      p.z = clamp(p.z + p.vz * dt, -PLAYER_BOUND_Z, PLAYER_BOUND_Z);
      p.facing = Math.atan2(0 - p.z, targetRimX - p.x);

      // Quick tap < PUMP_FAKE_MAX_HOLD -> PUMP FAKE!
      if (inp.shootReleased && p.actionTimer <= PUMP_FAKE_MAX_HOLD && p.y < 0.25) {
        p.action = 'pump_fake';
        p.actionTimer = 0;
        p.actionDuration = 0.26;
        p.shotCharge = 0;
        p.y = 0;
        this.emit({ type: 'pump_fake', playerIndex: p.index, x: p.x, y: 1.5, z: p.z });
        return;
      }

      // Release jump shot!
      if (inp.shootReleased || p.shotCharge >= 1.0) {
        this.releaseJumpShot(p);
      }
      return;
    }

    // --- AIRBORNE ACTIONS (shoot_release, block, rebound, alley_oop_jump) ---
    if (
      p.action === 'shoot_release' ||
      p.action === 'block' ||
      p.action === 'rebound' ||
      p.action === 'alley_oop_jump'
    ) {
      p.actionTimer += dt;
      p.vy -= GRAVITY * dt;
      p.y += p.vy * dt;
      p.x = clamp(p.x + p.vx * dt, -PLAYER_BOUND_X, PLAYER_BOUND_X);
      p.z = clamp(p.z + p.vz * dt, -PLAYER_BOUND_Z, PLAYER_BOUND_Z);

      // Active block hitbox check against shots & dunks!
      if (p.action === 'block' && p.actionTimer > 0.05 && p.actionTimer < 0.44) {
        this.checkBlockContact(p);
      }
      // Active rebound catch check!
      if ((p.action === 'rebound' || p.action === 'block') && (b.mode === 'loose' || (b.mode === 'shot' && b.shotHitRim))) {
        this.checkReboundGrab(p);
      }

      if (p.y <= 0) {
        p.y = 0;
        p.vy = 0;
        p.action = 'idle';
        p.actionTimer = 0;
      }
      return;
    }

    // --- TIMED GROUND ACTIONS (pump_fake, pass, steal, shove) ---
    if (
      p.action === 'pump_fake' ||
      p.action === 'pass' ||
      p.action === 'steal' ||
      p.action === 'shove'
    ) {
      p.actionTimer += dt;
      p.x = clamp(p.x + p.vx * dt, -PLAYER_BOUND_X, PLAYER_BOUND_X);
      p.z = clamp(p.z + p.vz * dt, -PLAYER_BOUND_Z, PLAYER_BOUND_Z);
      p.vx *= Math.pow(0.05, dt);
      p.vz *= Math.pow(0.05, dt);
      if (p.actionTimer >= p.actionDuration) {
        p.action = 'idle';
        p.actionTimer = 0;
      }
      return;
    }

    // --- GROUND MOVEMENT + TURBO ---
    let mx = inp.moveX;
    let mz = inp.moveZ;
    const mag = Math.hypot(mx, mz);
    if (mag > 1) {
      mx /= mag;
      mz /= mag;
    }

    const wantTurbo = inp.turbo && mag > 0.15 && (p.turbo > 4 || p.onFire);
    p.turboUsing = wantTurbo;
    if (wantTurbo && !p.onFire) {
      p.turbo = Math.max(0, p.turbo - 34 * dt);
    } else if (!wantTurbo) {
      const regen = p.onFire ? 100 : 21;
      p.turbo = Math.min(100, p.turbo + regen * dt);
    }

    // Speed driven strongly by player's SPD stat!
    const baseSpeed = 4.2 + stats.speed * 0.24 + (p.onFire ? 0.5 : 0);
    const ballSlowdown = hasBall ? 0.92 : 1.0;
    const turboBoost = wantTurbo ? 1.32 : 1.0;
    const maxSpeed = baseSpeed * ballSlowdown * turboBoost;

    const targetVx = mx * maxSpeed;
    const targetVz = mz * maxSpeed;

    // Detect sharp direction cut for sneaker squeak SFX!
    const prevSpeed = Math.hypot(p.vx, p.vz);
    if (prevSpeed > 4.5 && mag > 0.4) {
      const dot = (p.vx * mx + p.vz * mz) / prevSpeed;
      if (dot < -0.2 && this.rng.chance(0.24)) {
        this.emit({ type: 'squeak', playerIndex: p.index, x: p.x, y: 0, z: p.z });
      }
    }

    // Crisp arcade acceleration
    const accel = 18.5;
    p.vx += (targetVx - p.vx) * Math.min(1, accel * dt);
    p.vz += (targetVz - p.vz) * Math.min(1, accel * dt);

    p.x = clamp(p.x + p.vx * dt, -PLAYER_BOUND_X, PLAYER_BOUND_X);
    p.z = clamp(p.z + p.vz * dt, -PLAYER_BOUND_Z, PLAYER_BOUND_Z);

    const spd = Math.hypot(p.vx, p.vz);
    if (spd > 0.35) {
      p.facing = Math.atan2(p.vz, p.vx);
      p.action = 'run';
      p.runCycle += spd * dt * 1.45;
    } else {
      p.action = 'idle';
      // Face ball or hoop when idle
      if (hasBall) {
        p.facing = Math.atan2(0 - p.z, targetRimX - p.x);
      } else {
        p.facing = Math.atan2(b.z - p.z, b.x - p.x);
      }
    }

    // Dribble audio rhythm when holding ball
    if (hasBall) {
      const prevPhase = p.dribblePhase;
      p.dribblePhase += dt * (spd > 1.0 ? 2.55 : 1.75);
      if (Math.floor(p.dribblePhase) > Math.floor(prevPhase)) {
        this.emit({ type: 'dribble', playerIndex: p.index, x: p.x, y: 0, z: p.z, intensity: spd > 4 ? 0.85 : 0.55 });
      }
    }

    // --- OFFENSE ACTIONS (WITH BALL) ---
    if (hasBall) {
      // 1. PASS
      if (inp.passPressed) {
        const tm = s.players.find((o) => o.team === p.team && o.index !== p.index)!;
        if (tm.action !== 'knockdown') {
          this.launchPass(p, tm, false);
          return;
        }
      }

      // 2. ALLEY-OOP LOB (Shove button on offense OR Turbo+Pass!)
      if (inp.shovePressed) {
        const tm = s.players.find((o) => o.team === p.team && o.index !== p.index)!;
        const tmDistRim = dist2D(tm.x, tm.z, targetRimX, 0);
        if (tm.action !== 'knockdown' && tmDistRim < 6.4 && p.x * atkDir > -2.0) {
          this.launchAlleyOop(p, tm);
          return;
        } else if (tm.action !== 'knockdown') {
          // If teammate is far from rim, treat as crisp lead pass!
          this.launchPass(p, tm, false);
          return;
        }
      }

      // 3. SHOOT / DUNK / LAYUP
      if (inp.shootPressed) {
        const distRim = dist2D(p.x, p.z, targetRimX, 0);
        const movingTowardRim = (targetRimX - p.x) * p.vx + (0 - p.z) * p.vz > 0.35;
        const dunkRange =
          2.05 + stats.dunk * 0.17 + (wantTurbo ? 0.6 : 0) + (p.onFire ? 0.65 : 0);

        if (distRim <= dunkRange && p.x * atkDir > PAINT_X_START - 1.2 && (movingTowardRim || distRim < 2.0)) {
          // Check if a rim protector is walling off the paint
          const defenderWall = s.players.some(
            (o) =>
              o.team !== p.team &&
              o.action !== 'knockdown' &&
              dist2D(o.x, o.z, targetRimX - atkDir * 1.15, 0) < 1.75
          );
          const canDunk =
            (wantTurbo && stats.dunk >= 6) ||
            p.onFire ||
            (stats.dunk >= 8 && !defenderWall && distRim < 3.1) ||
            (!defenderWall && distRim < 2.25);

          if (canDunk && (!defenderWall || wantTurbo || p.onFire || stats.power >= 8)) {
            this.startDunk(p, false);
          } else {
            this.startLayup(p);
          }
          return;
        } else {
          this.startJumpShot(p);
          return;
        }
      }
      return;
    }

    // --- OFF-BALL TEAMMATE ACTIONS (TEAM HAS BALL) ---
    if (b.holder !== -1 && s.players[b.holder].team === p.team) {
      const carrier = s.players[b.holder];
      // Human off-ball: Press Pass to call for pass!
      if (p.isHuman && inp.passPressed && carrier.action !== 'dunk' && carrier.action !== 'shoot_charge') {
        this.launchPass(carrier, p, false);
        return;
      }
      // Human off-ball near rim: Press Shoot or Shove/Oop to call for Alley-Oop!
      if (p.isHuman && (inp.shootPressed || inp.shovePressed)) {
        const dRim = dist2D(p.x, p.z, targetRimX, 0);
        if (dRim < 5.2 && carrier.action !== 'dunk' && carrier.action !== 'shoot_charge') {
          this.launchAlleyOop(carrier, p);
          return;
        }
      }
      // Screen shove off-ball!
      if (inp.shovePressed && p.shoveCooldown <= 0 && (p.turbo >= 24 || p.onFire)) {
        this.performShove(p);
        return;
      }
      return;
    }

    // --- DEFENSE / LOOSE BALL ACTIONS ---
    // 1. BLOCK / REBOUND JUMP
    if (inp.shootPressed) {
      const isReboundSituation = b.mode === 'loose' || (b.mode === 'shot' && b.shotHitRim);
      p.action = isReboundSituation ? 'rebound' : 'block';
      p.actionTimer = 0;
      p.actionDuration = 0.58;
      const leap = isReboundSituation
        ? 6.6 + (stats.power + stats.dunk) * 0.1
        : 6.9 + stats.block * 0.22 + (wantTurbo ? 0.55 : 0) + (p.onFire ? 0.65 : 0);
      p.vy = leap;
      // Nudge slightly toward ball/shooter
      const dx = b.x - p.x;
      const dz = b.z - p.z;
      const d = Math.hypot(dx, dz) || 1;
      if (d < 3.6) {
        p.vx = (dx / d) * 3.1;
        p.vz = (dz / d) * 3.1;
        p.facing = Math.atan2(dz, dx);
      }
      return;
    }

    // 2. STEAL SWIPE
    if (inp.passPressed && p.stealCooldown <= 0) {
      this.performSteal(p);
      return;
    }

    // 3. HEAVY SHOVE!
    if (inp.shovePressed && p.shoveCooldown <= 0 && (p.turbo >= 24 || p.onFire)) {
      this.performShove(p);
      return;
    }
  }

  private startJumpShot(p: PlayerState): void {
    const s = this.state;
    const atkDir = p.team === 0 ? 1 : -1;
    const targetRimX = atkDir * RIM_X;
    const distRim = dist2D(p.x, p.z, targetRimX, 0);
    const isThree =
      distRim > THREE_PT_RADIUS ||
      (Math.abs(p.z) > THREE_PT_CORNER_Z && p.x * atkDir > 5.0) ||
      p.x * atkDir < 0;

    // Sweet spot width scaled cleanly by 3PT stat + ON FIRE!
    const threeRating = p.profile.stats.threePt;
    const halfWidth =
      (isThree ? 0.055 : 0.075) +
      (threeRating / 10) * 0.065 +
      (p.onFire ? 0.06 : 0);

    const center = 0.7;
    p.action = 'shoot_charge';
    p.actionTimer = 0;
    p.shotCharge = 0;
    p.shotSweetMin = clamp(center - halfWidth, 0.42, 0.68);
    p.shotSweetMax = clamp(center + halfWidth, 0.72, 0.92);
    p.shotIsThree = isThree;
    p.aiShotDelay = 0;
    p.facing = Math.atan2(0 - p.z, targetRimX - p.x);

    // Ensure ball stays synced
    s.ball.onFireVisual = p.onFire;
  }

  private releaseJumpShot(p: PlayerState): void {
    const s = this.state;
    const b = s.ball;
    const atkDir = p.team === 0 ? 1 : -1;
    const targetRimX = atkDir * RIM_X;
    const distRim = dist2D(p.x, p.z, targetRimX, 0);
    const isThree = p.shotIsThree;
    const stats = p.profile.stats;

    // 1. Evaluate Timing Grade
    let timing: ShotTimingGrade;
    let timingBonus = 0;
    if (p.shotCharge >= p.shotSweetMin && p.shotCharge <= p.shotSweetMax) {
      timing = 'PERFECT';
      timingBonus = 0.26;
    } else if (
      p.shotCharge >= p.shotSweetMin - 0.09 &&
      p.shotCharge <= p.shotSweetMax + 0.09
    ) {
      timing = 'GOOD';
      timingBonus = 0.08;
    } else if (p.shotCharge < p.shotSweetMin - 0.22) {
      timing = 'VERY_EARLY';
      timingBonus = -0.34;
    } else if (p.shotCharge < p.shotSweetMin) {
      timing = 'EARLY';
      timingBonus = -0.17;
    } else if (p.shotCharge > p.shotSweetMax + 0.14) {
      timing = 'VERY_LATE';
      timingBonus = -0.32;
    } else {
      timing = 'LATE';
      timingBonus = -0.17;
    }

    // 2. Evaluate Defender Contest
    let contestVal = 0;
    for (const def of s.players) {
      if (def.team === p.team || def.action === 'knockdown') continue;
      const d = dist2D(p.x, p.z, def.x, def.z);
      if (d < 2.65) {
        // Stronger if defender is between shooter and basket and/or jumping
        const inFront = (targetRimX - p.x) * (def.x - p.x) >= -0.4;
        let c = (1 - d / 2.65) * (inFront ? 1.0 : 0.55);
        if (def.action === 'block' || def.y > 0.35) c *= 1.4;
        c *= 0.78 + def.profile.stats.block * 0.035;
        contestVal = Math.max(contestVal, c);
      }
    }

    let contest: ContestGrade;
    let contestMod = 0;
    if (contestVal < 0.22) {
      contest = 'WIDE_OPEN';
      contestMod = 0.11;
    } else if (contestVal < 0.52) {
      contest = 'LIGHT';
      contestMod = -0.07;
    } else if (contestVal < 0.85) {
      contest = 'CONTESTED';
      contestMod = -0.22;
    } else {
      contest = 'SMOTHERED';
      contestMod = -0.4;
    }

    // 3. Base Stat & Range Probability
    let baseProb = isThree
      ? 0.21 + (stats.threePt / 10) * 0.28
      : 0.44 + (stats.threePt / 10) * 0.21;

    // Deep logo 3 penalty
    const isDeep = distRim > 8.7;
    if (isDeep) {
      baseProb -= p.onFire ? 0.05 : 0.2;
    }
    if (distRim > 12.0) {
      baseProb -= 0.24; // Half-court heave!
    }

    const fireBonus = p.onFire ? 0.24 : p.heatingUp ? 0.07 : 0;
    const makeProb = clamp(baseProb + timingBonus + contestMod + fireBonus, 0.05, 0.95);

    const willMake = this.rng.chance(makeProb);
    const swish = willMake && (timing === 'PERFECT' || this.rng.chance(0.62));

    // Transparent feedback reason so player ALWAYS knows why!
    const timingLabel = timing.replace('_', ' ');
    const contestLabel = contest.replace('_', ' ');
    const reasonParts = [timingLabel, contestLabel];
    if (p.onFire) reasonParts.push('ON FIRE');
    else if (isDeep) reasonParts.push('DEEP 3');

    s.lastShotFeedback = {
      playerIndex: p.index,
      timing,
      contest,
      chancePct: Math.round(makeProb * 100),
      isThree,
      isLayup: false,
      onFire: p.onFire,
      made: null,
      reason: reasonParts.join(' • '),
      timer: 2.35,
    };

    // Update box score attempts
    p.box.fga++;
    if (isThree) p.box.tpa++;

    // Launch real parabolic ball trajectory!
    const startX = p.x + Math.cos(p.facing) * 0.38;
    const startY = p.y + p.profile.appearance.height * 1.08;
    const startZ = p.z + Math.sin(p.facing) * 0.38;

    // Aim point on/around rim based on make/miss reason!
    let targetX = targetRimX;
    let targetZ = 0;
    if (!willMake) {
      if (timing === 'EARLY' || timing === 'VERY_EARLY') {
        // Short front rim brick!
        targetX = targetRimX - atkDir * (RIM_RADIUS * 1.05);
        targetZ = this.rng.range(-0.14, 0.14);
      } else if (timing === 'LATE' || timing === 'VERY_LATE') {
        // Long back rim clank!
        targetX = targetRimX + atkDir * (RIM_RADIUS * 1.08);
        targetZ = this.rng.range(-0.14, 0.14);
      } else {
        // Side rim carom
        const side = this.rng.chance(0.5) ? 1 : -1;
        targetX = targetRimX + this.rng.range(-0.16, 0.18) * atkDir;
        targetZ = side * (RIM_RADIUS * 1.06);
      }
    } else if (!swish) {
      // Rim-rattle make
      targetX = targetRimX + atkDir * this.rng.range(-0.08, 0.11);
      targetZ = this.rng.range(-0.08, 0.08);
    }

    const flightTime = clamp(0.56 + distRim * 0.062, 0.58, 1.24);
    const vx = (targetX - startX) / flightTime;
    const vz = (targetZ - startZ) / flightTime;
    const vy = (RIM_Y + 0.08 - startY + 0.5 * BALL_GRAVITY * flightTime * flightTime) / flightTime;

    b.mode = 'shot';
    b.holder = -1;
    b.x = startX;
    b.y = startY;
    b.z = startZ;
    b.vx = vx;
    b.vy = vy;
    b.vz = vz;
    b.spinX = -atkDir * 11;
    b.spinY = 0;
    b.spinZ = 0;
    b.shooter = p.index;
    b.shooterTeam = p.team;
    b.lastTouchPlayer = p.index;
    b.lastTouchTeam = p.team;
    b.shotPoints = isThree ? 3 : 2;
    b.shotIsLayup = false;
    b.shotWillMake = willMake;
    b.shotSwish = swish;
    b.shotHitRim = false;
    b.shotDescending = false;
    b.shotTargetX = targetX;
    b.shotTargetZ = targetZ;
    b.shotBuzzerLive = s.clock <= 0.15;
    b.shotOnFire = p.onFire;
    b.rimBounceCount = 0;
    b.onFireVisual = p.onFire;

    // Shooter follow-through landing
    p.action = 'shoot_release';
    p.actionTimer = 0;
    p.actionDuration = 0.42;
    p.vy = Math.min(p.vy, 1.4);
    p.shotCharge = 0;

    this.emit({
      type: 'shot_release',
      playerIndex: p.index,
      team: p.team,
      x: startX,
      y: startY,
      z: startZ,
      intensity: timing === 'PERFECT' ? 1 : 0.5,
    });
  }

  private startLayup(p: PlayerState): void {
    const atkDir = p.team === 0 ? 1 : -1;
    const targetRimX = atkDir * RIM_X;

    p.action = 'layup';
    p.actionTimer = 0;
    p.actionDuration = 0.54;
    p.dunkStartX = p.x;
    p.dunkStartZ = p.z;
    p.dunkRimX = targetRimX;
    p.dunkSlammed = false;
    p.facing = Math.atan2(0 - p.z, targetRimX - p.x);
  }

  private stepLayup(p: PlayerState, dt: number): void {
    const s = this.state;
    const b = s.ball;
    const atkDir = p.team === 0 ? 1 : -1;
    const targetRimX = p.dunkRimX;

    p.actionTimer += dt;
    const t = clamp(p.actionTimer / p.actionDuration, 0, 1);

    // Smooth layup glide toward under-basket
    const endX = targetRimX - atkDir * 0.72;
    const endZ = clamp(p.dunkStartZ * 0.45, -0.95, 0.95);
    p.x = p.dunkStartX + (endX - p.dunkStartX) * t;
    p.z = p.dunkStartZ + (endZ - p.dunkStartZ) * t;
    p.y = Math.sin(t * Math.PI) * 1.42;

    if (!p.dunkSlammed && b.holder === p.index) {
      b.x = p.x + atkDir * 0.35;
      b.y = p.y + p.profile.appearance.height * 0.98;
      b.z = p.z;
      b.onFireVisual = p.onFire;
    }

    // Release soft finger roll at peak!
    if (!p.dunkSlammed && t >= 0.52) {
      p.dunkSlammed = true;
      // Evaluate contest
      let contestVal = 0;
      for (const def of s.players) {
        if (def.team === p.team || def.action === 'knockdown') continue;
        const d = dist2D(p.x, p.z, def.x, def.z);
        if (d < 1.9) {
          let c = (1 - d / 1.9) * (def.action === 'block' || def.y > 0.3 ? 1.4 : 0.8);
          c *= 0.75 + def.profile.stats.block * 0.035;
          contestVal = Math.max(contestVal, c);
        }
      }
      const contest: ContestGrade =
        contestVal < 0.25 ? 'WIDE_OPEN' : contestVal < 0.6 ? 'LIGHT' : contestVal < 0.95 ? 'CONTESTED' : 'SMOTHERED';
      const prob = clamp(
        0.79 + p.profile.stats.dunk * 0.015 - contestVal * 0.34 + (p.onFire ? 0.14 : 0),
        0.24,
        0.96
      );
      const willMake = this.rng.chance(prob);

      s.lastShotFeedback = {
        playerIndex: p.index,
        timing: 'GOOD',
        contest,
        chancePct: Math.round(prob * 100),
        isThree: false,
        isLayup: true,
        onFire: p.onFire,
        made: null,
        reason: `LAYUP • ${contest.replace('_', ' ')}${p.onFire ? ' • ON FIRE' : ''}`,
        timer: 2.0,
      };

      p.box.fga++;

      const startX = b.x;
      const startY = b.y;
      const startZ = b.z;
      const tx = willMake ? targetRimX : targetRimX + atkDir * 0.28;
      const tz = willMake ? 0 : (this.rng.chance(0.5) ? 0.25 : -0.25);
      const flight = 0.42;

      b.mode = 'shot';
      b.holder = -1;
      b.vx = (tx - startX) / flight;
      b.vz = (tz - startZ) / flight;
      b.vy = (RIM_Y + 0.12 - startY + 0.5 * BALL_GRAVITY * flight * flight) / flight;
      b.shooter = p.index;
      b.shooterTeam = p.team;
      b.lastTouchPlayer = p.index;
      b.lastTouchTeam = p.team;
      b.shotPoints = 2;
      b.shotIsLayup = true;
      b.shotWillMake = willMake;
      b.shotSwish = willMake && this.rng.chance(0.5);
      b.shotHitRim = false;
      b.shotDescending = false;
      b.shotTargetX = tx;
      b.shotTargetZ = tz;
      b.shotBuzzerLive = s.clock <= 0.15;
      b.shotOnFire = p.onFire;
      b.onFireVisual = p.onFire;

      this.emit({ type: 'shot_release', playerIndex: p.index, x: startX, y: startY, z: startZ, intensity: 0.6 });
    }

    if (t >= 1) {
      p.y = 0;
      p.vy = 0;
      p.action = 'idle';
      p.actionTimer = 0;
    }
  }

  private startDunk(p: PlayerState, isAlleyOop: boolean): void {
    const s = this.state;
    const atkDir = p.team === 0 ? 1 : -1;
    const targetRimX = atkDir * RIM_X;
    const distRim = dist2D(p.x, p.z, targetRimX, 0);
    const fromBaseline = Math.abs(p.z) > 2.25 && Math.abs(p.x) > 8.5;

    const def = pickDunkForPlayer(p, distRim, fromBaseline, s.lastDunkIds, this.rng);

    p.action = 'dunk';
    p.dunkId = def.id;
    p.actionTimer = 0;
    p.actionDuration = isAlleyOop ? def.duration * 0.85 : def.duration;
    p.dunkStartX = p.x;
    p.dunkStartZ = p.z;
    p.dunkRimX = targetRimX;
    p.dunkPeakY = def.peakHeight + (p.onFire ? 0.35 : 0);
    p.dunkSlammed = false;
    p.dunkAlleyOop = isAlleyOop;
    p.dunkContestedBy = -1;
    p.facing = Math.atan2(0 - p.z, targetRimX - p.x);

    if (!p.onFire) {
      p.turbo = Math.max(0, p.turbo - 14);
    }
    s.crowdExcitement = Math.min(1, s.crowdExcitement + 0.25);
  }

  private stepDunk(p: PlayerState, dt: number): void {
    const s = this.state;
    const b = s.ball;
    const def = DUNKS[p.dunkId!];
    const atkDir = p.team === 0 ? 1 : -1;
    const targetRimX = p.dunkRimX;

    p.actionTimer += dt;
    const t = clamp(p.actionTimer / p.actionDuration, 0, 1);

    // Soaring flight curve: launch -> hang peak near rim -> slam at t=0.76 -> drop landing!
    const slamT = 0.76;
    const rimFrontX = targetRimX - atkDir * 0.56;

    if (t <= slamT) {
      const u = t / slamT;
      // Ease out horizontally toward rim
      const easeH = 1 - Math.pow(1 - u, 1.65);
      p.x = p.dunkStartX + (rimFrontX - p.dunkStartX) * easeH;
      p.z = p.dunkStartZ * (1 - easeH);
      // High soaring arc reaching rim height!
      const arc = Math.sin(u * Math.PI * 0.78);
      p.y = Math.max(0, arc * p.dunkPeakY);
    } else {
      // Rim hang & drop!
      const u = (t - slamT) / (1 - slamT);
      p.x = rimFrontX + atkDir * 0.22 * u;
      p.z = 0;
      const slamY = Math.sin(0.78 * Math.PI) * p.dunkPeakY;
      p.y = Math.max(0, slamY * (1 - u * u));
    }

    // Keep ball tracked to dunker's hands until slam!
    if (!p.dunkSlammed) {
      b.mode = 'held';
      b.holder = p.index;
      b.x = p.x + atkDir * 0.42;
      b.y = p.y + p.profile.appearance.height * 1.05;
      b.z = p.z;
      b.onFireVisual = p.onFire;
    }

    // SLAM IMPACT AT t >= slamT!
    if (!p.dunkSlammed && t >= slamT) {
      p.dunkSlammed = true;
      p.box.fga++;

      // Was dunk heavily contested at the rim?
      let posterVictim = -1;
      let rimProtectorStrength = 0;
      for (const opp of s.players) {
        if (opp.team !== p.team && opp.action !== 'knockdown') {
          if (dist2D(opp.x, opp.z, targetRimX - atkDir * 0.85, 0) < 1.65) {
            posterVictim = opp.index;
            rimProtectorStrength = Math.max(
              rimProtectorStrength,
              opp.profile.stats.block + (opp.y > 0.25 ? 2.5 : 0)
            );
          }
        }
      }

      // Contested dunk can RIM OUT dramatically against elite rim protectors!
      const dunkFinishProb =
        posterVictim === -1
          ? 0.99
          : clamp(
              0.72 + (p.profile.stats.dunk + p.profile.stats.power * 0.4 - rimProtectorStrength) * 0.048 + (p.onFire ? 0.18 : 0) + (p.dunkAlleyOop ? 0.12 : 0),
              0.52,
              0.98
            );

      if (!this.rng.chance(dunkFinishProb)) {
        // DRAMATIC RIM-OUT CLANG!!
        const hoopIdx = p.team === 0 ? 1 : 0;
        b.mode = 'loose';
        b.holder = -1;
        b.x = targetRimX;
        b.y = RIM_Y + 0.15;
        b.z = 0;
        b.vx = -atkDir * this.rng.range(3.2, 5.5);
        b.vy = this.rng.range(5.2, 7.2);
        b.vz = this.rng.range(-2.8, 2.8);
        b.shotHitRim = true;
        b.onFireVisual = false;
        s.rimFlex[hoopIdx] = -0.55;
        s.shotClock = SHOT_CLOCK_SECONDS;
        s.lastShotFeedback = {
          playerIndex: p.index,
          timing: 'GOOD',
          contest: 'SMOTHERED',
          chancePct: Math.round(dunkFinishProb * 100),
          isThree: false,
          isLayup: false,
          onFire: p.onFire,
          made: false,
          reason: 'CONTESTED DUNK • RIMMED OUT!',
          timer: 2.1,
        };
        this.triggerCallout('CLANK!!', 'DUNK RIMMED OUT IN TRAFFIC!', '#FF9800', 1.25);
        this.emit({ type: 'rim_hit', x: targetRimX, y: RIM_Y, z: 0, intensity: 1.0 });
        return;
      }

      if (posterVictim !== -1) {
        const opp = s.players[posterVictim];
        const kb = 4.6 + p.profile.stats.power * 0.35;
        opp.vx = atkDir * kb;
        opp.vz = (opp.z >= 0 ? 1 : -1) * 2.4;
        opp.action = 'knockdown';
        opp.actionTimer = 0;
        opp.knockdownTimer = 0.72;
      }

      // Slam ball violently through the rim!
      const hoopIdx = p.team === 0 ? 1 : 0;
      b.mode = 'dead_score';
      b.holder = -1;
      b.x = targetRimX;
      b.y = RIM_Y - 0.12;
      b.z = 0;
      b.vx = atkDir * 0.8;
      b.vy = -8.2;
      b.vz = 0;
      b.shooter = p.index;
      b.shooterTeam = p.team;
      b.lastTouchPlayer = p.index;
      b.lastTouchTeam = p.team;
      b.shotPoints = 2;
      b.onFireVisual = p.onFire;

      // Rim flex & net whip!
      s.rimFlex[hoopIdx] = -def.rimFlex * (p.onFire ? 1.35 : 1.0);
      s.rimFlexVel[hoopIdx] = -4.2;
      s.netWhip[hoopIdx] = 1.4;
      s.cameraShake = Math.max(s.cameraShake, 0.45 + def.tier * 0.22 + (p.onFire ? 0.25 : 0));
      s.hitstopTimer = this.headless ? 0 : 0.055 + def.tier * 0.015;
      s.crowdExcitement = 1.0;

      // Track dunk variety & stats
      s.totalDunks++;
      p.box.dunks++;
      if (p.dunkAlleyOop) p.box.alleyOops++;
      s.lastDunkIds.push(def.id);
      if (s.lastDunkIds.length > 6) s.lastDunkIds.shift();

      const callout = p.dunkAlleyOop
        ? 'SKYLINE ALLEY-OOP!!'
        : posterVictim !== -1
          ? 'POSTERIZED!!'
          : def.callout;
      const voice = p.dunkAlleyOop
        ? 'ALLEY_OOP'
        : posterVictim !== -1
          ? 'MONSTER'
          : def.voiceLine;

      s.lastShotFeedback = {
        playerIndex: p.index,
        timing: 'PERFECT',
        contest: posterVictim !== -1 ? 'CONTESTED' : 'WIDE_OPEN',
        chancePct: 100,
        isThree: false,
        isLayup: false,
        onFire: p.onFire,
        made: true,
        reason: `${p.dunkAlleyOop ? 'ALLEY-OOP • ' : ''}${def.name}`,
        timer: 2.2,
      };

      this.emit({
        type: p.dunkAlleyOop ? 'alley_oop' : 'dunk',
        playerIndex: p.index,
        victimIndex: posterVictim !== -1 ? posterVictim : undefined,
        team: p.team,
        x: targetRimX,
        y: RIM_Y,
        z: 0,
        points: 2,
        dunkId: def.id,
        callout,
        subCallout: `${p.profile.firstName.toUpperCase()} "${p.profile.nickname}" ${p.profile.lastName.toUpperCase()}`,
        voiceLine: voice,
        intensity: Math.min(1, 0.55 + def.tier * 0.18),
      });
      if (posterVictim !== -1) {
        this.emit({ type: 'posterize', playerIndex: p.index, victimIndex: posterVictim, x: targetRimX, y: RIM_Y, z: 0 });
      }

      // Score points & potentially trigger Instant Replay!
      const wantReplay =
        this.enableReplays &&
        s.replayCooldown <= 0 &&
        s.clock > 3.0 &&
        (p.dunkAlleyOop || def.tier >= 2 || p.onFire || posterVictim !== -1) &&
        this.replayRing.length >= 60;

      this.registerScore(p, 2, true, callout, def.name, voice, wantReplay ? hoopIdx : -1);
    }

    if (t >= 1) {
      p.y = 0;
      p.vy = 0;
      p.action = 'idle';
      p.actionTimer = 0;
      p.dunkId = null;
      p.dunkAlleyOop = false;
    }
  }

  private launchPass(from: PlayerState, to: PlayerState, _bounce: boolean): void {
    const s = this.state;
    const b = s.ball;

    const leadX = clamp(to.x + to.vx * 0.22, -PLAYER_BOUND_X, PLAYER_BOUND_X);
    const leadZ = clamp(to.z + to.vz * 0.22, -PLAYER_BOUND_Z, PLAYER_BOUND_Z);
    const dist = dist2D(from.x, from.z, leadX, leadZ);
    const dur = clamp(dist / 17.5, 0.16, 0.52);

    b.mode = 'pass';
    b.holder = -1;
    b.passFrom = from.index;
    b.passTo = to.index;
    b.passProgress = 0;
    b.passDuration = dur;
    b.passStartX = from.x;
    b.passStartY = 1.4;
    b.passStartZ = from.z;
    b.passEndX = leadX;
    b.passEndY = 1.38;
    b.passEndZ = leadZ;
    b.passArcHeight = 0.25 + dist * 0.04;
    b.lastTouchPlayer = from.index;
    b.lastTouchTeam = from.team;
    b.assister = from.index;
    b.assistWindow = 3.2;
    b.onFireVisual = from.onFire;

    from.action = 'pass';
    from.actionTimer = 0;
    from.actionDuration = 0.18;
    from.facing = Math.atan2(leadZ - from.z, leadX - from.x);

    this.emit({ type: 'pass', playerIndex: from.index, x: from.x, y: 1.4, z: from.z });
  }

  private launchAlleyOop(passer: PlayerState, finisher: PlayerState): void {
    const s = this.state;
    const b = s.ball;
    const atkDir = passer.team === 0 ? 1 : -1;
    const targetRimX = atkDir * RIM_X;

    const catchX = targetRimX - atkDir * 1.15;
    const catchZ = clamp(finisher.z * 0.35, -0.8, 0.8);
    const dist = dist2D(passer.x, passer.z, catchX, catchZ);
    const dur = clamp(0.46 + dist * 0.032, 0.48, 0.78);

    b.mode = 'alley_oop';
    b.holder = -1;
    b.passFrom = passer.index;
    b.passTo = finisher.index;
    b.passProgress = 0;
    b.passDuration = dur;
    b.passStartX = passer.x;
    b.passStartY = 1.65;
    b.passStartZ = passer.z;
    b.passEndX = catchX;
    b.passEndY = 3.45;
    b.passEndZ = catchZ;
    b.passArcHeight = 1.65;
    b.lastTouchPlayer = passer.index;
    b.lastTouchTeam = passer.team;
    b.assister = passer.index;
    b.assistWindow = 3.5;
    b.onFireVisual = passer.onFire || finisher.onFire;

    passer.action = 'pass';
    passer.actionTimer = 0;
    passer.actionDuration = 0.24;
    passer.facing = Math.atan2(catchZ - passer.z, catchX - passer.x);

    // Finisher automatically leaps toward the oop catch point!
    finisher.action = 'alley_oop_jump';
    finisher.actionTimer = 0;
    finisher.actionDuration = dur + 0.25;
    finisher.vx = (catchX - finisher.x) / dur;
    finisher.vz = (catchZ - finisher.z) / dur;
    finisher.vy = 6.9;
    finisher.facing = Math.atan2(0 - finisher.z, targetRimX - finisher.x);

    this.triggerCallout('UP TOP!!', 'ALLEY-OOP LOB!', '#00E5FF', 0.9);
    this.emit({ type: 'pass', playerIndex: passer.index, x: passer.x, y: 1.7, z: passer.z, intensity: 1 });
  }

  private performSteal(p: PlayerState): void {
    const s = this.state;
    const b = s.ball;

    p.action = 'steal';
    p.actionTimer = 0;
    p.actionDuration = 0.36;
    p.stealCooldown = 1.65 - p.profile.stats.steal * 0.04;

    // Lunge slightly toward ball
    const dx = b.x - p.x;
    const dz = b.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    p.facing = Math.atan2(dz, dx);
    p.vx = (dx / d) * 5.2;
    p.vz = (dz / d) * 5.2;

    const reach = 1.25 + p.profile.stats.steal * 0.05 + p.profile.appearance.armReach * 0.2;

    // Steal from live ball-handler!
    if (b.mode === 'held' && b.holder !== -1) {
      const carrier = s.players[b.holder];
      if (carrier.team !== p.team && carrier.action !== 'dunk' && carrier.y < 0.45) {
        const dist = dist2D(p.x, p.z, carrier.x, carrier.z);
        if (dist <= reach) {
          const stlChance = clamp(
            0.14 +
              p.profile.stats.steal * 0.036 -
              carrier.profile.stats.speed * 0.015 -
              (carrier.onFire ? 0.16 : 0) +
              (p.onFire ? 0.14 : 0),
            0.08,
            0.52
          );
          if (this.rng.chance(stlChance)) {
            this.giveBallTo(p);
            p.box.steals++;
            carrier.box.turnovers++;
            carrier.pickupLockTimer = 0.6;
            s.crowdExcitement = Math.min(1, s.crowdExcitement + 0.3);
            this.triggerCallout('PICKPOCKET!!', `${p.profile.nickname} STEALS IT!`, s.teams[p.team].primaryColor, 1.2);
            this.emit({
              type: 'steal',
              playerIndex: p.index,
              victimIndex: carrier.index,
              team: p.team,
              x: p.x,
              y: 1.2,
              z: p.z,
              voiceLine: 'STEAL',
            });
            return;
          }
        }
      }
    }

    // Intercept pass in mid-air!
    if (b.mode === 'pass' && b.lastTouchTeam !== p.team) {
      if (dist2D(p.x, p.z, b.x, b.z) <= 1.05 && b.y < 2.25 && this.rng.chance(0.32 + p.profile.stats.steal * 0.04)) {
        this.giveBallTo(p);
        p.box.steals++;
        if (b.passFrom !== -1) s.players[b.passFrom].box.turnovers++;
        this.triggerCallout('INTERCEPTED!!', `${p.profile.nickname} READS THE LANE!`, s.teams[p.team].primaryColor, 1.3);
        this.emit({
          type: 'steal',
          playerIndex: p.index,
          team: p.team,
          x: b.x,
          y: b.y,
          z: b.z,
          voiceLine: 'STEAL',
        });
      }
    }
  }

  private performShove(p: PlayerState): void {
    const s = this.state;
    const b = s.ball;

    p.action = 'shove';
    p.actionTimer = 0;
    p.actionDuration = 0.38;
    p.shoveCooldown = 1.55;
    if (!p.onFire) p.turbo = Math.max(0, p.turbo - 34);

    // Find closest opponent to shove!
    let target: PlayerState | null = null;
    let bestD = 1.65;
    for (const opp of s.players) {
      if (opp.team === p.team || opp.action === 'knockdown' || opp.action === 'dunk') continue;
      const d = dist2D(p.x, p.z, opp.x, opp.z);
      if (d < bestD && opp.y < 0.7) {
        bestD = d;
        target = opp;
      }
    }

    if (target) {
      const dx = target.x - p.x;
      const dz = target.z - p.z;
      const d = Math.hypot(dx, dz) || 1;
      const nx = dx / d;
      const nz = dz / d;
      p.facing = Math.atan2(nz, nx);
      p.vx = nx * 4.5;
      p.vz = nz * 4.5;

      // PWR vs PWR determines knockback force & knockdown duration!
      const pwrDiff = (p.profile.stats.power + (p.onFire ? 3 : 0)) - target.profile.stats.power;
      const knockSpeed = clamp(6.6 + pwrDiff * 0.58, 3.8, 12.2);
      const downTime = clamp(0.68 + pwrDiff * 0.06, 0.42, 1.18);

      target.action = 'knockdown';
      target.actionTimer = 0;
      target.knockdownTimer = downTime;
      target.vx = nx * knockSpeed;
      target.vz = nz * knockSpeed;
      target.vy = 2.4;
      target.shotCharge = 0;
      target.pickupLockTimer = downTime + 0.25;

      p.box.shoves++;
      s.cameraShake = Math.max(s.cameraShake, 0.35);
      s.hitstopTimer = this.headless ? 0 : 0.04;
      s.crowdExcitement = Math.min(1, s.crowdExcitement + 0.22);

      // Jar ball loose if victim held it!
      let jarred = false;
      if (b.mode === 'held' && b.holder === target.index) {
        const jarChance = clamp(0.32 + pwrDiff * 0.045 - (target.onFire ? 0.18 : 0), 0.14, 0.72);
        if (this.rng.chance(jarChance)) {
          jarred = true;
          b.mode = 'loose';
          b.holder = -1;
          b.vx = nx * 4.2 + this.rng.range(-1.5, 1.5);
          b.vy = 4.4;
          b.vz = nz * 4.2 + this.rng.range(-1.5, 1.5);
          target.box.turnovers++;
          p.box.steals++;
        }
      }

      this.triggerCallout(
        jarred ? 'CRUSHED & STRIPPED!!' : 'BRUTAL SHOVE!!',
        'NO FOULS IN RIMSHOCK!',
        '#FF5722',
        1.15
      );
      this.emit({
        type: 'shove',
        playerIndex: p.index,
        victimIndex: target.index,
        team: p.team,
        x: target.x,
        y: 1.1,
        z: target.z,
        voiceLine: jarred ? 'SHOVED' : undefined,
        intensity: clamp(0.5 + pwrDiff * 0.08, 0.4, 1),
      });
    } else {
      // Whiff lunge forward
      p.vx = Math.cos(p.facing) * 3.8;
      p.vz = Math.sin(p.facing) * 3.8;
    }
  }

  private checkBlockContact(blocker: PlayerState): void {
    const s = this.state;
    const b = s.ball;
    const handY = blocker.y + blocker.profile.appearance.height * 1.18;
    const reach = 0.66 + blocker.profile.stats.block * 0.038 + blocker.profile.appearance.armReach * 0.14;

    // 1. Check blocking a live DUNK!
    for (const opp of s.players) {
      if (opp.team === blocker.team || opp.action !== 'dunk' || opp.dunkSlammed) continue;
      const dunkProgress = opp.actionTimer / Math.max(0.01, opp.actionDuration);
      if (dunkProgress < 0.34 || dunkProgress > 0.74) continue;
      const dXZ = dist2D(blocker.x, blocker.z, b.x, b.z);
      if (dXZ < reach + 0.25 && Math.abs(handY - b.y) < 0.85) {
        if (opp.dunkContestedBy === blocker.index) continue;
        opp.dunkContestedBy = blocker.index;

        const blockPower =
          blocker.profile.stats.block * 1.15 +
          (blocker.onFire ? 3.0 : 0) +
          this.rng.range(-1.8, 2.2);
        const dunkPower =
          opp.profile.stats.dunk * 1.05 +
          opp.profile.stats.power * 0.32 +
          (opp.onFire ? 3.5 : 0);

        if (blockPower > dunkPower) {
          // REJECTED AT THE RIM!!
          opp.action = 'knockdown';
          opp.actionTimer = 0;
          opp.knockdownTimer = 0.7;
          opp.dunkId = null;
          opp.box.fga++;
          const pushDir = opp.team === 0 ? -1 : 1;
          opp.vx = pushDir * 4.5;
          opp.vy = 2.0;

          b.mode = 'loose';
          b.holder = -1;
          b.vx = pushDir * 6.5 + this.rng.range(-2, 2);
          b.vy = 4.8;
          b.vz = this.rng.range(-3.5, 3.5);
          b.lastTouchPlayer = blocker.index;
          b.lastTouchTeam = blocker.team;

          blocker.box.blocks++;
          s.cameraShake = Math.max(s.cameraShake, 0.55);
          s.hitstopTimer = this.headless ? 0 : 0.065;
          s.crowdExcitement = 1.0;

          this.triggerCallout(
            'DENIED AT THE SUMMIT!!',
            `${blocker.profile.nickname} STUFFS THE DUNK!`,
            s.teams[blocker.team].primaryColor,
            1.6
          );
          this.emit({
            type: 'block',
            playerIndex: blocker.index,
            victimIndex: opp.index,
            team: blocker.team,
            x: b.x,
            y: b.y,
            z: b.z,
            voiceLine: 'REJECTED',
            intensity: 1,
          });
          return;
        }
      }
    }

    // 2. Check intercepting an ALLEY-OOP lob!
    if (b.mode === 'alley_oop' && b.lastTouchTeam !== blocker.team) {
      const dXZ = dist2D(blocker.x, blocker.z, b.x, b.z);
      if (dXZ < reach + 0.3 && Math.abs(handY - b.y) < 0.9) {
        const pushDir = blocker.team === 0 ? 1 : -1;
        b.mode = 'loose';
        b.holder = -1;
        b.vx = pushDir * 5.2;
        b.vy = 3.8;
        b.vz = this.rng.range(-2.8, 2.8);
        blocker.box.blocks++;
        this.triggerCallout('OOP BROKEN UP!!', `${blocker.profile.nickname} SWATS THE LOB!`, s.teams[blocker.team].primaryColor, 1.3);
        this.emit({ type: 'block', playerIndex: blocker.index, team: blocker.team, x: b.x, y: b.y, z: b.z, voiceLine: 'REJECTED', intensity: 0.85 });
        return;
      }
    }

    // 3. Check blocking / goaltending a live SHOT!
    if (b.mode === 'shot' && !b.shotHitRim && b.shooterTeam !== blocker.team) {
      const dXZ = dist2D(blocker.x, blocker.z, b.x, b.z);
      if (dXZ < reach && Math.abs(handY - b.y) < 0.56) {
        const ownRimX = blocker.team === 0 ? -RIM_X : RIM_X;
        const distToOwnRim = dist2D(b.x, b.z, ownRimX, 0);

        // GOALTENDING: Ball is descending toward the basket (or inside cylinder)!
        const isGoaltend =
          b.vy < -0.45 && distToOwnRim < 2.1 && b.y > RIM_Y - 0.12;

        if (isGoaltend) {
          const shooter = s.players[b.shooter];
          const pts = b.shotPoints;
          b.mode = 'dead_score';
          b.vx = 0;
          b.vy = -5.0;
          b.vz = 0;

          if (s.lastShotFeedback) {
            s.lastShotFeedback.made = true;
            s.lastShotFeedback.reason = `GOALTENDING • +${pts} AWARDED`;
          }

          this.emit({
            type: 'goaltend',
            playerIndex: blocker.index,
            team: shooter.team,
            x: b.x,
            y: b.y,
            z: b.z,
            points: pts,
            voiceLine: 'GOALTENDING',
          });
          this.registerScore(
            shooter,
            pts,
            false,
            `GOALTENDING!! +${pts}`,
            `BALL WAS ON THE WAY DOWN`,
            'GOALTENDING',
            -1
          );
          return;
        }

        // CLEAN BLOCK!
        const swatDir = blocker.team === 0 ? 1 : -1;
        b.mode = 'loose';
        b.holder = -1;
        b.shotHitRim = true;
        b.vx = swatDir * (6.8 + blocker.profile.stats.block * 0.25);
        b.vy = 4.2;
        b.vz = this.rng.range(-4.0, 4.0);
        b.lastTouchPlayer = blocker.index;
        b.lastTouchTeam = blocker.team;

        blocker.box.blocks++;
        s.cameraShake = Math.max(s.cameraShake, 0.42);
        s.hitstopTimer = this.headless ? 0 : 0.055;
        s.crowdExcitement = Math.min(1, s.crowdExcitement + 0.4);

        if (s.lastShotFeedback) {
          s.lastShotFeedback.made = false;
          s.lastShotFeedback.reason = `BLOCKED BY ${blocker.profile.nickname}!`;
        }

        this.triggerCallout(
          'REJECTED!!',
          `${blocker.profile.nickname} SENDS IT BACK!`,
          s.teams[blocker.team].primaryColor,
          1.45
        );
        this.emit({
          type: 'block',
          playerIndex: blocker.index,
          victimIndex: b.shooter,
          team: blocker.team,
          x: b.x,
          y: b.y,
          z: b.z,
          voiceLine: 'REJECTED',
          intensity: 0.9,
        });
      }
    }
  }

  private checkReboundGrab(p: PlayerState): void {
    const s = this.state;
    const b = s.ball;
    if (p.pickupLockTimer > 0) return;

    const handY = p.y + p.profile.appearance.height * 1.08;
    const reach = 1.05 + p.profile.stats.power * 0.04;
    if (dist2D(p.x, p.z, b.x, b.z) < reach && Math.abs(handY - b.y) < 0.85) {
      const wasShotReb = b.shotHitRim || b.shooter !== -1;
      this.giveBallTo(p);
      if (wasShotReb) {
        p.box.rebounds++;
        s.shotClock = SHOT_CLOCK_SECONDS;
        this.emit({
          type: 'rebound',
          playerIndex: p.index,
          team: p.team,
          x: b.x,
          y: b.y,
          z: b.z,
        });
      }
    }
  }

  private stepBall(dt: number): void {
    const s = this.state;
    const b = s.ball;

    // 1. HELD BY PLAYER
    if (b.mode === 'held' && b.holder !== -1) {
      const p = s.players[b.holder];
      if (p.action === 'dunk' || p.action === 'layup') return;
      const fCos = Math.cos(p.facing);
      const fSin = Math.sin(p.facing);
      const sideCos = -fSin;
      const sideSin = fCos;

      if (p.action === 'shoot_charge') {
        // Ball rises over shooter's head!
        b.x = p.x + fCos * 0.25;
        b.z = p.z + fSin * 0.25;
        b.y = p.y + p.profile.appearance.height * (0.85 + p.shotCharge * 0.28);
      } else {
        // Realistic rhythmic dribbling bounce!
        const bounce = Math.abs(Math.sin(p.dribblePhase * Math.PI));
        b.x = p.x + fCos * 0.38 + sideCos * 0.26;
        b.z = p.z + fSin * 0.38 + sideSin * 0.26;
        b.y = BALL_RADIUS + bounce * 0.88;
      }
      b.onFireVisual = p.onFire;
      return;
    }

    // 2. PASS OR ALLEY-OOP IN FLIGHT
    if (b.mode === 'pass' || b.mode === 'alley_oop') {
      b.passProgress += dt / Math.max(0.05, b.passDuration);
      const t = clamp(b.passProgress, 0, 1);
      const receiver = s.players[b.passTo];

      // Dynamically home slightly onto moving receiver for regular passes
      if (b.mode === 'pass' && receiver.action !== 'knockdown') {
        b.passEndX = receiver.x;
        b.passEndZ = receiver.z;
      }

      b.x = b.passStartX + (b.passEndX - b.passStartX) * t;
      b.z = b.passStartZ + (b.passEndZ - b.passStartZ) * t;
      const baseY = b.passStartY + (b.passEndY - b.passStartY) * t;
      b.y = baseY + Math.sin(t * Math.PI) * b.passArcHeight;
      b.spinX += dt * 10;

      if (t >= 1) {
        if (b.mode === 'alley_oop') {
          if (receiver.action !== 'knockdown' && dist2D(receiver.x, receiver.z, b.x, b.z) < 2.6) {
            // CATCH & SLAM ALLEY-OOP!!
            b.holder = receiver.index;
            b.mode = 'held';
            s.possession = receiver.team;
            this.startDunk(receiver, true);
          } else {
            // Missed connection -> loose ball
            b.mode = 'loose';
            b.vx = (b.passEndX - b.passStartX) * 0.3;
            b.vy = 1.8;
            b.vz = (b.passEndZ - b.passStartZ) * 0.3;
          }
        } else {
          // Regular pass caught!
          if (receiver.action !== 'knockdown') {
            this.giveBallTo(receiver, true);
          } else {
            b.mode = 'loose';
            b.vx = 0;
            b.vy = 2.0;
            b.vz = 0;
          }
        }
      }
      return;
    }

    // 3. LIVE JUMP SHOT / LAYUP BALLISTICS
    if (b.mode === 'shot') {
      b.vy -= BALL_GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.vy < 0) b.shotDescending = true;

      const hoopIdx = b.shooterTeam === 0 ? 1 : 0;
      const rimX = b.shooterTeam === 0 ? RIM_X : -RIM_X;
      const atkDir = b.shooterTeam === 0 ? 1 : -1;
      const distToRim = dist2D(b.x, b.z, rimX, 0);

      // Arrival at rim!
      if (!b.shotHitRim && b.vy < 0 && b.y <= RIM_Y + 0.16 && distToRim < 0.75) {
        b.shotHitRim = true;
        if (b.shotWillMake) {
          // SCORE!!
          const shooter = s.players[b.shooter];
          b.mode = 'dead_score';
          b.x = rimX;
          b.y = RIM_Y - 0.08;
          b.z = 0;
          b.vx = 0;
          b.vy = -4.2;
          b.vz = 0;
          s.netWhip[hoopIdx] = b.shotSwish ? 1.15 : 0.85;
          if (!b.shotSwish) {
            s.rimFlex[hoopIdx] = -0.25;
            this.emit({ type: 'rim_hit', x: rimX, y: RIM_Y, z: 0, intensity: 0.5 });
          } else {
            this.emit({ type: 'swish', playerIndex: shooter.index, x: rimX, y: RIM_Y, z: 0, intensity: b.shotPoints === 3 ? 1 : 0.7 });
          }

          if (s.lastShotFeedback) {
            s.lastShotFeedback.made = true;
          }

          const isBuzzer = s.clock <= 0.05;
          const isThree = b.shotPoints === 3;
          const callout = isBuzzer
            ? 'BUZZER BEATER!!'
            : isThree
              ? b.shotOnFire
                ? 'BLAZING DOWNTOWN!!'
                : b.shotSwish
                  ? 'FROM DOWNTOWN!!'
                  : 'SPLASH FOR THREE!!'
              : b.shotIsLayup
                ? 'SMOOTH LAYUP!'
                : b.shotSwish
                  ? 'NOTHING BUT NET!'
                  : 'BUCKETS!';
          const voice = isBuzzer
            ? 'BUZZER_BEATER'
            : isThree
              ? 'DOWNTOWN'
              : b.shotSwish
                ? 'SWISH'
                : undefined;

          this.registerScore(
            shooter,
            b.shotPoints,
            false,
            callout,
            s.lastShotFeedback?.reason ?? '',
            voice,
            -1
          );
          return;
        } else {
          // MISS! Real rim clank & lively rebound carom!
          s.rimFlex[hoopIdx] = -0.35;
          s.shotClock = SHOT_CLOCK_SECONDS;
          b.mode = 'loose';
          b.rimBounceCount++;
          const outDir = -atkDir;
          b.vx = outDir * this.rng.range(2.2, 4.8) + this.rng.range(-1.1, 1.1);
          b.vy = this.rng.range(3.6, 5.8);
          b.vz = this.rng.range(-3.2, 3.2);
          b.onFireVisual = false;

          if (s.lastShotFeedback) {
            s.lastShotFeedback.made = false;
          }
          this.emit({ type: 'rim_hit', x: rimX, y: RIM_Y, z: 0, intensity: 0.85 });
          return;
        }
      }

      // Safety: if shot falls below court height without reaching rim
      if (b.y <= BALL_RADIUS) {
        b.y = BALL_RADIUS;
        b.vy = Math.abs(b.vy) * 0.65;
        b.mode = 'loose';
        b.shotHitRim = true;
        if (s.lastShotFeedback && s.lastShotFeedback.made === null) {
          s.lastShotFeedback.made = false;
        }
      }
      return;
    }

    // 4. DEAD BALL DROPPING THROUGH NET AFTER SCORE
    if (b.mode === 'dead_score') {
      b.vy -= BALL_GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      if (b.y <= BALL_RADIUS) {
        b.y = BALL_RADIUS;
        b.vy = Math.abs(b.vy) * 0.45;
        b.vx *= 0.7;
        b.vz *= 0.7;
      }
      return;
    }

    // 5. LOOSE BALL / REBOUND PHYSICS!
    if (b.mode === 'loose') {
      b.vy -= BALL_GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      // Backboard bounces!
      for (const side of [-1, 1]) {
        const bbX = side * BACKBOARD_X;
        if (
          Math.abs(b.x - bbX) < BALL_RADIUS + 0.08 &&
          b.y >= BACKBOARD_MIN_Y &&
          b.y <= BACKBOARD_MAX_Y &&
          Math.abs(b.z) <= 1.0
        ) {
          b.vx = -side * Math.abs(b.vx) * 0.68 - side * 1.1;
          b.x = bbX - side * (BALL_RADIUS + 0.09);
          this.emit({ type: 'backboard_hit', x: b.x, y: b.y, z: b.z, intensity: 0.7 });
        }
      }

      // Floor bounce!
      if (b.y <= BALL_RADIUS) {
        b.y = BALL_RADIUS;
        if (Math.abs(b.vy) > 1.2) {
          this.emit({ type: 'dribble', x: b.x, y: 0, z: b.z, intensity: clamp(Math.abs(b.vy) / 9, 0.25, 1) });
          b.vy = Math.abs(b.vy) * 0.68;
          b.vx *= 0.85;
          b.vz *= 0.85;
        } else {
          b.vy = 0;
          b.vx *= 0.92;
          b.vz *= 0.92;
        }
      }

      // Arcade court walls keep loose balls in play smoothly
      if (Math.abs(b.x) > COURT_HALF_X - 0.35) {
        b.x = Math.sign(b.x) * (COURT_HALF_X - 0.35);
        b.vx = -b.vx * 0.72;
      }
      if (Math.abs(b.z) > COURT_HALF_Z - 0.35) {
        b.z = Math.sign(b.z) * (COURT_HALF_Z - 0.35);
        b.vz = -b.vz * 0.72;
      }

      // Ground pickup by closest eligible player!
      if (b.y < 1.55) {
        let bestP: PlayerState | null = null;
        let bestD = 1.05;
        for (const p of s.players) {
          if (p.action === 'knockdown' || p.pickupLockTimer > 0) continue;
          const d = dist2D(p.x, p.z, b.x, b.z);
          if (d < bestD && Math.abs(p.y + 0.7 - b.y) < 1.1) {
            bestD = d;
            bestP = p;
          }
        }
        if (bestP) {
          const wasReb = b.shotHitRim || b.shooter !== -1;
          this.giveBallTo(bestP);
          if (wasReb) {
            bestP.box.rebounds++;
            this.emit({ type: 'rebound', playerIndex: bestP.index, team: bestP.team, x: b.x, y: b.y, z: b.z });
          }
        }
      }
    }
  }

  private giveBallTo(p: PlayerState, keepAssist = false): void {
    const s = this.state;
    const b = s.ball;
    const changedTeam = s.possession !== p.team;

    b.mode = 'held';
    b.holder = p.index;
    b.lastTouchPlayer = p.index;
    b.lastTouchTeam = p.team;
    b.shooter = -1;
    b.shooterTeam = -1;
    b.shotHitRim = false;
    b.onFireVisual = p.onFire;

    if (!keepAssist) {
      b.assister = -1;
      b.assistWindow = 0;
    }

    s.possession = p.team;
    if (changedTeam) {
      s.shotClock = SHOT_CLOCK_SECONDS;
    }
  }

  private registerScore(
    scorer: PlayerState,
    points: 2 | 3,
    isDunk: boolean,
    callout: string,
    subCallout: string,
    voiceLine: string | undefined,
    replayHoopIdx: -1 | 0 | 1
  ): void {
    const s = this.state;
    const b = s.ball;
    const team = scorer.team;
    const oppTeam: TeamId = team === 0 ? 1 : 0;

    s.score[team] += points;
    const qIdx = s.quarter - 1;
    while (s.quarterScores.length <= qIdx) s.quarterScores.push([0, 0]);
    s.quarterScores[qIdx][team] += points;

    scorer.box.points += points;
    scorer.box.fgm++;
    if (points === 3) scorer.box.tpm++;

    // Assist check
    if (b.assister !== -1 && b.assister !== scorer.index && b.assistWindow > 0) {
      const assister = s.players[b.assister];
      if (assister && assister.team === team) {
        assister.box.assists++;
      }
    }
    b.assister = -1;
    b.assistWindow = 0;

    // Extinguish opponent fire!
    for (const p of s.players) {
      if (p.team === oppTeam) {
        if (p.onFire) {
          this.emit({ type: 'fire_out', playerIndex: p.index, team: oppTeam });
        }
        p.streak = 0;
        p.heatingUp = false;
        p.onFire = false;
        p.fireTimer = 0;
      }
    }

    // Update scorer's streak -> HEATING UP -> ON FIRE!
    for (const p of s.players) {
      if (p.team === team && p.index !== scorer.index) {
        // Teammate scored: reset non-scorer streak only if they aren't already on fire
        if (!p.onFire) {
          p.streak = 0;
          p.heatingUp = false;
        }
      }
    }

    scorer.streak++;
    let finalCallout = callout;
    let finalSub = subCallout;
    let finalColor = s.teams[team].primaryColor;
    let finalVoice = voiceLine;

    if (scorer.streak === FIRE_STREAK_HEAT && !scorer.onFire) {
      scorer.heatingUp = true;
      finalCallout = "HE'S HEATING UP!";
      finalSub = `${scorer.profile.nickname} • 2 IN A ROW!`;
      finalColor = '#FFC400';
      finalVoice = 'HEATING_UP';
      this.emit({ type: 'heating_up', playerIndex: scorer.index, team, voiceLine: 'HEATING_UP' });
    } else if (scorer.streak >= FIRE_STREAK_ON && !scorer.onFire) {
      scorer.onFire = true;
      scorer.heatingUp = false;
      scorer.fireTimer = FIRE_MAX_DURATION;
      scorer.turbo = 100;
      finalCallout = "HE'S ON FIRE!!";
      finalSub = `${scorer.profile.firstName.toUpperCase()} "${scorer.profile.nickname}" IS UNSTOPPABLE!`;
      finalColor = '#FF5722';
      finalVoice = 'ON_FIRE';
      s.crowdExcitement = 1.0;
      s.cameraShake = Math.max(s.cameraShake, 0.55);
      this.emit({ type: 'on_fire', playerIndex: scorer.index, team, voiceLine: 'ON_FIRE', intensity: 1 });
    } else if (scorer.onFire) {
      scorer.fireTimer = FIRE_MAX_DURATION; // Keep fire roaring while scoring!
    }

    if (s.clock <= 0.05) {
      this.emit({ type: 'buzzer_beater', playerIndex: scorer.index, team, points, voiceLine: 'BUZZER_BEATER' });
      finalCallout = 'BUZZER BEATER!!';
      finalColor = '#FFD800';
      finalVoice = 'BUZZER_BEATER';
    }

    this.triggerCallout(finalCallout, finalSub, finalColor, isDunk || scorer.onFire ? 1.85 : 1.35);
    this.emit({
      type: 'score',
      playerIndex: scorer.index,
      team,
      points,
      callout: finalCallout,
      subCallout: finalSub,
      voiceLine: finalVoice,
      intensity: isDunk || points === 3 || scorer.onFire ? 1 : 0.65,
    });

    s.crowdExcitement = Math.min(1, s.crowdExcitement + (isDunk || points === 3 ? 0.55 : 0.3));

    // If clock expired right on this buzzer beater, end period immediately
    if (s.clock <= 0) {
      this.handlePeriodEnd();
      return;
    }

    // Trigger Instant Replay on highlight dunks!
    if (replayHoopIdx !== -1) {
      this.startReplay(oppTeam, replayHoopIdx, subCallout);
    } else {
      this.setupInbound(oppTeam);
    }
  }

  private resolvePlayerCollisions(): void {
    const players = this.state.players;
    const minDist = 0.72;
    for (let i = 0; i < 4; i++) {
      for (let j = i + 1; j < 4; j++) {
        const a = players[i];
        const b = players[j];
        if (Math.abs(a.y - b.y) > 1.1) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.0001 && d < minDist) {
          const overlap = (minDist - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.x = clamp(a.x - nx * overlap, -PLAYER_BOUND_X, PLAYER_BOUND_X);
          a.z = clamp(a.z - nz * overlap, -PLAYER_BOUND_Z, PLAYER_BOUND_Z);
          b.x = clamp(b.x + nx * overlap, -PLAYER_BOUND_X, PLAYER_BOUND_X);
          b.z = clamp(b.z + nz * overlap, -PLAYER_BOUND_Z, PLAYER_BOUND_Z);
        }
      }
    }
  }

  private updateHumanAssignments(): void {
    const s = this.state;
    if (s.mode === 'demo' || s.mode === 'film' || this.headless) return;
    if (s.mode === '2p_coop') {
      // Permanent split: P1 owns 0, P2 owns 1
      return;
    }

    const b = s.ball;
    // Team 0 human (P1) controls ball carrier on offense, or nearest defender on defense
    this.assignTeamHuman(0, 0, b.holder);
    // Team 1 human (P2) in 2p_vs
    if (s.mode === '2p_vs') {
      this.assignTeamHuman(1, 1, b.holder);
    }
  }

  private assignTeamHuman(team: TeamId, humanSlot: 0 | 1, holderIdx: number): void {
    const s = this.state;
    const pA = s.players[team * 2];
    const pB = s.players[team * 2 + 1];

    if (holderIdx === pA.index) {
      pA.isHuman = true;
      pA.humanSlot = humanSlot;
      pB.isHuman = false;
      pB.humanSlot = null;
    } else if (holderIdx === pB.index) {
      pB.isHuman = true;
      pB.humanSlot = humanSlot;
      pA.isHuman = false;
      pA.humanSlot = null;
    } else if (s.ball.mode === 'pass' || s.ball.mode === 'alley_oop') {
      if (s.ball.passTo === pA.index) {
        pA.isHuman = true;
        pA.humanSlot = humanSlot;
        pB.isHuman = false;
        pB.humanSlot = null;
      } else if (s.ball.passTo === pB.index) {
        pB.isHuman = true;
        pB.humanSlot = humanSlot;
        pA.isHuman = false;
        pA.humanSlot = null;
      }
    } else {
      // On defense or loose ball, keep current human player unless they're knocked down and far away
      const cur = pA.isHuman ? pA : pB;
      const other = cur === pA ? pB : pA;
      const dCur = dist2D(cur.x, cur.z, s.ball.x, s.ball.z);
      const dOther = dist2D(other.x, other.z, s.ball.x, s.ball.z);
      if (cur.action === 'knockdown' || (dOther + 2.4 < dCur && s.ball.mode === 'held')) {
        other.isHuman = true;
        other.humanSlot = humanSlot;
        cur.isHuman = false;
        cur.humanSlot = null;
      }
    }
  }

  private handlePeriodEnd(): void {
    const s = this.state;
    s.backboardLight[0] = 2.0;
    s.backboardLight[1] = 2.0;

    if (s.quarter < 4) {
      s.phase = 'quarter_break';
      s.phaseTimer = QUARTER_BREAK_AUTO_SECONDS;
      const label = s.quarter === 2 ? 'HALFTIME' : `END OF Q${s.quarter}`;
      this.triggerCallout(label, `${s.teams[0].shortName} ${s.score[0]} — ${s.score[1]} ${s.teams[1].shortName}`, '#FFD800', 2.4);
      this.emit({ type: 'quarter_end', voiceLine: 'BUZZER' });
    } else if (s.score[0] === s.score[1]) {
      // OVERTIME!
      s.phase = 'overtime_break';
      s.phaseTimer = QUARTER_BREAK_AUTO_SECONDS;
      const otNum = s.quarter - 3;
      this.triggerCallout(
        otNum === 1 ? 'OVERTIME!!' : `OVERTIME ${otNum}!!`,
        `TIED AT ${s.score[0]}!`,
        '#FF5722',
        2.5
      );
      this.emit({ type: 'overtime', voiceLine: 'OVERTIME' });
    } else {
      // FINAL BUZZER — MATCH OVER!
      s.phase = 'final';
      s.done = true;
      s.winner = s.score[0] > s.score[1] ? 0 : 1;
      for (const p of s.players) {
        if (p.team === s.winner) {
          p.action = 'celebrate';
          p.actionTimer = 0;
        }
      }
      this.triggerCallout(
        `${s.teams[s.winner].city} ${s.teams[s.winner].name} WIN!`,
        `FINAL ${s.score[0]} — ${s.score[1]}`,
        s.teams[s.winner].primaryColor,
        5.0
      );
      this.emit({ type: 'match_end', team: s.winner, voiceLine: 'BUZZER' });
    }
  }

  private startNextQuarter(): void {
    const s = this.state;
    s.quarter++;
    s.clock = QUARTER_SECONDS;
    s.shotClock = SHOT_CLOCK_SECONDS;
    s.quarterScores.push([0, 0]);
    for (const p of s.players) {
      p.turbo = 100;
    }
    const inboundTeam: TeamId = s.quarter % 2 === 0 ? 1 : 0;
    this.setupInbound(inboundTeam, `QUARTER ${s.quarter}`);
  }

  private startOvertimePeriod(): void {
    const s = this.state;
    s.quarter++;
    s.clock = OT_SECONDS;
    s.shotClock = SHOT_CLOCK_SECONDS;
    s.quarterScores.push([0, 0]);
    for (const p of s.players) {
      p.turbo = 100;
    }
    this.setupTipoff();
  }

  private recordReplayFrame(): void {
    this.replayRecordToggle++;
    // Record every frame (60Hz) for buttery smooth slow-motion replays!
    const s = this.state;
    const frame: ReplayFrame = {
      players: s.players.map((p) => ({
        x: p.x,
        y: p.y,
        z: p.z,
        facing: p.facing,
        action: p.action,
        actionTimer: p.actionTimer,
        actionDuration: p.actionDuration,
        dunkId: p.dunkId,
        runCycle: p.runCycle,
        onFire: p.onFire,
        heatingUp: p.heatingUp,
        knockdownTimer: p.knockdownTimer,
      })),
      ballX: s.ball.x,
      ballY: s.ball.y,
      ballZ: s.ball.z,
      ballOnFire: s.ball.onFireVisual,
      ballMode: s.ball.mode,
      ballHolder: s.ball.holder,
      rimFlexLeft: s.rimFlex[0],
      rimFlexRight: s.rimFlex[1],
      netWhipLeft: s.netWhip[0],
      netWhipRight: s.netWhip[1],
    };
    this.replayRing.push(frame);
    if (this.replayRing.length > REPLAY_BUFFER_FRAMES) {
      this.replayRing.shift();
    }
  }

  private startReplay(nextInboundTeam: TeamId, hoopIdx: 0 | 1, dunkName: string): void {
    const s = this.state;
    // Capture the last ~95 frames (~1.6s leading up to and including the slam)
    const sliceCount = Math.min(this.replayRing.length, 92);
    s.replayFrames = this.replayRing.slice(this.replayRing.length - sliceCount);
    // Add current slam frame at the end
    this.recordReplayFrame();
    s.replayFrames.push(this.replayRing[this.replayRing.length - 1]);

    s.replayActive = true;
    s.replayCursor = 0;
    s.replayFocalRim = hoopIdx;
    s.replayDunkName = dunkName;
    s.replayCooldown = REPLAY_COOLDOWN_SECONDS;
    s.phase = 'replay';
    this.replayPlaybackElapsed = 0;
    this.replayPendingInboundTeam = nextInboundTeam;

    this.emit({ type: 'replay_start', callout: dunkName });
  }

  private stepReplay(dt: number, humanInputs?: Partial<Record<0 | 1, ControlInput>>): void {
    const s = this.state;
    this.replayPlaybackElapsed += dt;

    // Allow human players to skip replay after 0.45s
    const skip =
      this.replayPlaybackElapsed > 0.45 &&
      humanInputs &&
      ((humanInputs[0]?.shootPressed || humanInputs[0]?.passPressed) ||
        (humanInputs[1]?.shootPressed || humanInputs[1]?.passPressed));

    const total = s.replayFrames.length;
    if (total === 0 || skip || this.replayPlaybackElapsed >= REPLAY_PLAYBACK_DURATION) {
      this.finishReplay();
      return;
    }

    // Slow-mo playback speed (~0.4x) slowing even more right on the slam!
    const progress = clamp(this.replayPlaybackElapsed / REPLAY_PLAYBACK_DURATION, 0, 1);
    const eased = progress < 0.72 ? progress * 1.05 : 0.756 + (progress - 0.72) * 0.87;
    s.replayCursor = Math.min(total - 1, Math.floor(clamp(eased, 0, 1) * (total - 1)));
  }

  private finishReplay(): void {
    const s = this.state;
    s.replayActive = false;
    s.replayFrames = [];
    s.replayCursor = 0;
    this.replayRing = [];
    this.emit({ type: 'replay_end' });
    this.setupInbound(this.replayPendingInboundTeam);
  }
}

/**
 * Pure headless match simulator for window.__hoops.sim(seed)
 * Runs a complete 4-quarter (+ OT if tied) match without drawing.
 */
export function simulateMatch(seed: number | string): SimResult {
  const numSeed = hashSeed(seed);
  const rng = new PRNG(numSeed ^ 0x51a7b3);
  const teamKeys = ['volts', 'flares', 'jackals', 'phantoms'];
  const t0 = rng.int(0, teamKeys.length - 1);
  let t1 = rng.int(0, teamKeys.length - 2);
  if (t1 >= t0) t1++;

  const engine = new MatchEngine({
    seed: numSeed,
    mode: 'demo',
    difficulty: 'allstar',
    teamKeys: [teamKeys[t0], teamKeys[t1]],
    headless: true,
    enableReplays: false,
    autoAdvanceBreaks: true,
  });

  // Safety cap: 180,000 ticks = 50 minutes of game time (normal game ~30,000 ticks)
  let ticks = 0;
  const MAX_TICKS = 180000;
  while (!engine.state.done && ticks < MAX_TICKS) {
    engine.step(FIXED_DT);
    ticks++;
  }

  // Ultra-defensive tie-breaker if cap were ever hit (never happens in normal games)
  if (!engine.state.done) {
    if (engine.state.score[0] === engine.state.score[1]) {
      engine.state.score[0] += 2;
    }
    engine.state.done = true;
    engine.state.phase = 'final';
  }

  return {
    score: [engine.state.score[0], engine.state.score[1]],
    quarters: engine.state.quarter,
    dunks: engine.state.totalDunks,
    seconds: Math.round(engine.state.elapsedGameSeconds),
  };
}
