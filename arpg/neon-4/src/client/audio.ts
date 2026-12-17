import type { CombatEvent, Rarity, ZoneId } from '../shared/types';

/**
 * 100% Procedural Web Audio API Gothic ARPG Sound & Music Engine.
 * Zero external audio files — all ambience, medieval harp/drone music, combat SFX,
 * boss drums, low-HP heartbeat, and Diablo-style loot chimes synthesized in real time.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private reverbNode: ConvolverNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private currentZone: ZoneId = 'town';
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private stepIdx = 0;
  private inBossFight = false;
  private lastHeartbeatAt = 0;
  private lastSfxAt = new Map<string, number>();

  public init(autoStart: boolean = false): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;

    this.ctx = new AC();
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 5;
    comp.attack.value = 0.005;
    comp.release.value = 0.18;

    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.62;
    this.masterGain.connect(comp);
    comp.connect(this.ctx.destination);

    this.noiseBuffer = this.buildNoiseBuffer(2.0);
    this.reverbNode = this.ctx.createConvolver();
    this.reverbNode.buffer = this.buildHallImpulse(1.85);
    const revGain = this.ctx.createGain();
    revGain.gain.value = 0.28;
    this.reverbNode.connect(revGain);
    revGain.connect(this.masterGain);

    this.startDroneAndMusic();

    if (autoStart) {
      this.ctx.resume().catch(() => {});
      const retry = setInterval(() => {
        if (!this.ctx) return clearInterval(retry);
        if (this.ctx.state === 'running') clearInterval(retry);
        else this.ctx.resume().catch(() => {});
      }, 350);
    }
  }

  public unlock(): void {
    this.init(false);
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.62, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setZone(zone: ZoneId, bossActive: boolean = false): void {
    this.currentZone = zone;
    this.inBossFight = bossActive || zone === 'sanctum';
    if (this.ctx && this.droneOsc1 && this.droneOsc2) {
      const rootFreq =
        zone === 'town' ? 73.42 : zone === 'barrow' ? 65.41 : zone === 'ossuary' ? 61.74 : 55.0; // D2, C2, B1, A1
      this.droneOsc1.frequency.setTargetAtTime(rootFreq, this.ctx.currentTime, 1.2);
      this.droneOsc2.frequency.setTargetAtTime(rootFreq * 1.5, this.ctx.currentTime, 1.2);
    }
  }

  private buildNoiseBuffer(seconds: number): AudioBuffer {
    const sr = this.ctx!.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx!.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.04 * white) / 1.04;
      data[i] = white * 0.6 + last * 1.4;
    }
    return buf;
  }

  private buildHallImpulse(seconds: number): AudioBuffer {
    const sr = this.ctx!.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx!.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const decay = Math.pow(1 - i / len, 2.6);
        d[i] = (Math.random() * 2 - 1) * decay;
      }
    }
    return buf;
  }

  private startDroneAndMusic(): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;

    // Warm low bowed gothic cello/organ drone
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.095;

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.setValueAtTime(73.42, t); // D2

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.setValueAtTime(110.0, t); // A2

    this.droneOsc1.connect(filter);
    this.droneOsc2.connect(filter);
    filter.connect(this.droneGain);
    this.droneGain.connect(this.masterGain);
    if (this.reverbNode) this.droneGain.connect(this.reverbNode);

    this.droneOsc1.start(t);
    this.droneOsc2.start(t);

    // Generative dark-fantasy harp/lute & war-drum pulse sequencer
    const townScale = [293.66, 329.63, 349.23, 440.0, 493.88, 523.25, 587.33]; // D Dorian
    const wildScale = [261.63, 293.66, 311.13, 392.0, 415.3, 466.16, 523.25]; // C Minor
    const bossScale = [220.0, 233.08, 261.63, 329.63, 349.23, 440.0]; // A Phrygian

    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
      this.stepIdx++;
      if (this.inBossFight || this.currentZone === 'bastion') {
        // Driving gothic war-drum pulse!
        if (this.stepIdx % 2 === 0) {
          this.playDrumHit(this.stepIdx % 8 === 0 ? 64 : 52, this.stepIdx % 8 === 0 ? 0.24 : 0.14);
        }
        if (this.stepIdx % 4 === 0) {
          const note = bossScale[Math.floor(Math.random() * bossScale.length)];
          this.playPluck(note * 0.5, 0.12, 1.3);
        }
      } else if (this.currentZone === 'town') {
        // Cozy melancholic Tristram-inspired harp/lute arpeggio!
        const pattern = [0, 2, 3, 5, 3, 2, 1, 4];
        if (this.stepIdx % 2 === 0) {
          const n = townScale[pattern[(this.stepIdx / 2) % pattern.length]];
          this.playPluck(n, 0.095, 1.8);
        }
        // Subtle hearth crackle pop
        if (Math.random() < 0.35) {
          this.playNoiseBurst(0.03, 2400, 0.025);
        }
      } else {
        // Eerie dark wilds motif
        if (this.stepIdx % 3 === 0 && Math.random() < 0.72) {
          const n = wildScale[Math.floor(Math.random() * wildScale.length)];
          this.playPluck(n, 0.085, 2.2);
        }
      }
    }, 340);
  }

  private playPluck(freq: number, gainAmt: number, decay: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, t);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(freq * 4.5, t);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.1, t + decay);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainAmt, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    if (this.reverbNode) g.connect(this.reverbNode);

    osc.start(t);
    osc2.start(t);
    osc.stop(t + decay + 0.05);
    osc2.stop(t + decay + 0.05);
  }

  private playDrumHit(freq: number, vol: number): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.8, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.65, t + 0.22);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
    osc.connect(g);
    g.connect(this.masterGain);
    if (this.reverbNode) g.connect(this.reverbNode);
    osc.start(t);
    osc.stop(t + 0.3);
  }

  private playNoiseBurst(dur: number, filterFreq: number, vol: number, q = 1.5, reverb = false): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(filterFreq, t);
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    if (reverb && this.reverbNode) g.connect(this.reverbNode);
    src.start(t, Math.random() * 0.8, dur);
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    reverb = false
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, t);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.masterGain);
    if (reverb && this.reverbNode) g.connect(this.reverbNode);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private throttle(key: string, minMs: number): boolean {
    const now = performance.now();
    const last = this.lastSfxAt.get(key) || 0;
    if (now - last < minMs) return false;
    this.lastSfxAt.set(key, now);
    return true;
  }

  public tickLowHpHeartbeat(hpRatio: number, dead: boolean): void {
    if (dead || hpRatio <= 0 || hpRatio > 0.28 || !this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const now = performance.now();
    if (now - this.lastHeartbeatAt > 860) {
      this.lastHeartbeatAt = now;
      this.playDrumHit(56, 0.22);
      setTimeout(() => this.playDrumHit(48, 0.16), 190);
    }
  }

  public playCombatEvent(ev: CombatEvent, distToSelf: number): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    const atten = Math.max(0.15, 1 - distToSelf / 36);

    if (ev.type === 'damage') {
      if (!this.throttle('hit', 45)) return;
      // Weighty punch + crisp crit ring!
      this.playTone(ev.crit ? 150 : 120, 42, 0.11, 'sine', 0.24 * atten);
      this.playNoiseBurst(0.07, ev.crit ? 1900 : 950, 0.16 * atten, 1.4);
      if (ev.crit) {
        this.playTone(980, 1460, 0.18, 'triangle', 0.16 * atten, true);
      }
      return;
    }

    if (ev.type === 'level_up') {
      const notes = [293.66, 369.99, 440.0, 587.33];
      notes.forEach((n, idx) => {
        setTimeout(() => this.playTone(n, n, 0.9, 'triangle', 0.22, true), idx * 95);
      });
      return;
    }

    if (ev.type === 'boss_phase') {
      this.playTone(95, 36, 1.35, 'sawtooth', 0.34, true);
      this.playNoiseBurst(0.9, 320, 0.28, 0.8, true);
      return;
    }

    if (ev.type === 'loot_drop' && ev.rarity) {
      this.playLootDrop(ev.rarity);
      return;
    }

    if (ev.type === 'death') {
      if (!this.throttle('death', 70)) return;
      this.playTone(170, 52, 0.25, 'sawtooth', 0.16 * atten);
      this.playNoiseBurst(0.18, 600, 0.15 * atten);
      return;
    }

    if (ev.type === 'skill_fx') {
      const key = `sk_${ev.skill}`;
      if (!this.throttle(key, 65)) return;
      switch (ev.skill) {
        case 'cleave':
        case 'cleave_heavy':
          this.playNoiseBurst(0.14, 1500, 0.22 * atten, 1.8);
          this.playTone(ev.skill === 'cleave_heavy' ? 180 : 240, 85, 0.16, 'triangle', 0.18 * atten);
          break;
        case 'shield_bash':
          this.playTone(320, 95, 0.24, 'square', 0.22 * atten, true);
          this.playNoiseBurst(0.12, 1100, 0.22 * atten);
          break;
        case 'whirlwind_tick':
          this.playNoiseBurst(0.16, 1850, 0.16 * atten, 2.4);
          break;
        case 'earthshatter_leap':
          this.playDrumHit(54, 0.38 * atten);
          this.playNoiseBurst(0.32, 420, 0.26 * atten, 0.9, true);
          break;
        case 'war_banner':
          this.playTone(220, 220, 0.65, 'sawtooth', 0.14 * atten, true);
          this.playTone(330, 330, 0.65, 'triangle', 0.16 * atten, true);
          break;
        case 'aegis_embers':
        case 'aegis_pulse':
          this.playTone(440, 660, 0.36, 'triangle', 0.16 * atten, true);
          this.playNoiseBurst(0.24, 900, 0.14 * atten);
          break;
        case 'aether_bolt':
          this.playTone(760, 420, 0.13, 'sine', 0.13 * atten);
          break;
        case 'cinder_orb':
        case 'fire_explosion':
        case 'telegraph_boom':
          this.playDrumHit(58, 0.34 * atten);
          this.playNoiseBurst(0.36, 480, 0.28 * atten, 0.85, true);
          break;
        case 'frost_nova':
          this.playNoiseBurst(0.26, 3600, 0.24 * atten, 2.2, true);
          this.playTone(1320, 680, 0.32, 'sine', 0.18 * atten, true);
          break;
        case 'chain_lightning':
          this.playNoiseBurst(0.15, 2900, 0.22 * atten, 3.0);
          this.playTone(1150, 310, 0.16, 'sawtooth', 0.15 * atten);
          break;
        case 'phase_blink':
        case 'shadowstep':
          this.playTone(540, 1220, 0.18, 'sine', 0.16 * atten, true);
          this.playNoiseBurst(0.14, 1600, 0.14 * atten);
          break;
        case 'singularity':
          this.playTone(140, 58, 0.85, 'sine', 0.26 * atten, true);
          break;
        case 'silver_shot':
        case 'phantom_barrage':
          this.playTone(620, 290, 0.08, 'triangle', 0.14 * atten);
          this.playNoiseBurst(0.06, 2600, 0.12 * atten);
          break;
        case 'fan_daggers':
          for (let i = 0; i < 3; i++) {
            setTimeout(() => this.playNoiseBurst(0.06, 3100 + i * 400, 0.14 * atten, 2.5), i * 32);
          }
          break;
        case 'blight_snare':
          this.playNoiseBurst(0.28, 1700, 0.18 * atten, 1.5);
          break;
        case 'mark_prey':
          this.playTone(392, 196, 0.52, 'sine', 0.2 * atten, true);
          break;
        case 'town_portal':
          this.playTone(330, 880, 0.55, 'sine', 0.18, true);
          break;
      }
    }
  }

  public playLootDrop(rarity: Rarity): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    if (rarity === 'legendary') {
      // Iconic resonant cathedral gong + shimmering arpeggio!
      this.playTone(146.8, 144, 1.8, 'triangle', 0.34, true);
      this.playTone(293.66, 293.66, 1.4, 'sine', 0.24, true);
      [587.33, 739.99, 880.0, 1174.66].forEach((f, i) => {
        setTimeout(() => this.playTone(f, f, 0.7, 'sine', 0.18, true), i * 85);
      });
    } else if (rarity === 'epic' || rarity === 'rare') {
      this.playTone(587.33, 587.33, 0.45, 'triangle', 0.18, true);
      setTimeout(() => this.playTone(880, 880, 0.55, 'sine', 0.16, true), 90);
    }
  }

  public playPickup(kind: 'gold' | 'potion' | 'item'): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    if (kind === 'gold') {
      this.playTone(1850, 2100, 0.08, 'sine', 0.14);
      setTimeout(() => this.playTone(2350, 2500, 0.1, 'sine', 0.12), 55);
    } else if (kind === 'potion') {
      this.playTone(620, 880, 0.12, 'sine', 0.14);
    } else {
      this.playTone(440, 660, 0.12, 'triangle', 0.16);
    }
  }

  public playUiClick(): void {
    if (!this.ctx || this.ctx.state !== 'running' || this.muted) return;
    this.playTone(520, 380, 0.045, 'triangle', 0.09);
  }
}
