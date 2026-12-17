import type { BrushState, PresetName, ToolName } from './types';

interface StrokeResult {
  active: boolean;
  tool: ToolName;
  seedSpecies: number;
  x: number;
  y: number;
  radius: number;
  strength: number;
  preset?: PresetName;
}

function smooth01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

export class FilmDirector {
  private prevX = 0.5;
  private prevY = 0.5;
  private wasActive = false;

  update(time: number, brush: BrushState, onPreset: (p: PresetName) => void): void {
    // Smooth 60-second showcase arc (loops gently if watched past 60s)
    const t = time % 64.0;
    const s = this.evaluateChoreography(t);

    if (s.preset) {
      onPreset(s.preset);
    }

    brush.tool = s.tool;
    brush.seedSpecies = s.seedSpecies;
    brush.radius = s.radius;
    brush.strength = s.strength;
    brush.active = s.active;
    brush.cursorVisible = s.active;

    if (s.active) {
      if (!this.wasActive) {
        brush.prevX = s.x;
        brush.prevY = s.y;
        brush.velX = 0;
        brush.velY = 0;
      } else {
        brush.prevX = this.prevX;
        brush.prevY = this.prevY;
        brush.velX = (s.x - this.prevX) * 1920;
        brush.velY = (s.y - this.prevY) * 1080;
      }
      brush.currX = s.x;
      brush.currY = s.y;
      this.prevX = s.x;
      this.prevY = s.y;
    } else {
      brush.velX *= 0.6;
      brush.velY *= 0.6;
    }
    this.wasActive = s.active;
  }

  private evaluateChoreography(t: number): StrokeResult {
    const idle: StrokeResult = {
      active: false,
      tool: 'feed',
      seedSpecies: 4,
      x: 0.5,
      y: 0.5,
      radius: 86,
      strength: 1.0,
    };

    // 0s – 8.0s: Untouched emergent beauty (equilibrium symbiosis)
    if (t < 8.0) {
      return { ...idle, preset: t < 0.2 ? 'equilibrium' : undefined };
    }

    // 8.0s – 13.8s: Sweeping S-curve FEED nectar ribbon across the dish
    if (t >= 8.0 && t < 13.8) {
      const u = smooth01((t - 8.0) / 5.8);
      const x = 0.17 + u * 0.66;
      const y = 0.58 - Math.sin(u * Math.PI * 1.45) * 0.21 + (u - 0.5) * 0.08;
      return {
        active: true,
        tool: 'feed',
        seedSpecies: 4,
        x,
        y,
        radius: 92,
        strength: 1.05,
      };
    }

    // 13.8s – 17.5s: Let veins surge & devour the nectar bridges
    if (t < 17.5) return idle;

    // 17.5s – 19.6s: First surgical CUT slicing cleanly across the center-left arterial highway
    if (t >= 17.5 && t < 19.6) {
      const u = smooth01((t - 17.5) / 2.1);
      const x = 0.43 + u * 0.14 + Math.sin(u * Math.PI) * 0.03;
      const y = 0.20 + u * 0.60;
      return {
        active: true,
        tool: 'cut',
        seedSpecies: 4,
        x,
        y,
        radius: 78,
        strength: 1.15,
      };
    }

    // 20.1s – 21.7s: Second crisp diagonal CUT across right lobe
    if (t >= 20.1 && t < 21.7) {
      const u = smooth01((t - 20.1) / 1.6);
      const x = 0.60 + u * 0.20;
      const y = 0.68 - u * 0.36;
      return {
        active: true,
        tool: 'cut',
        seedSpecies: 4,
        x,
        y,
        radius: 72,
        strength: 1.15,
      };
    }

    // 21.7s – 26.2s: Watch severed stumps bead up and reroute around glowing dark trenches!
    if (t < 26.2) return idle;

    // 26.2s – 29.0s: SEED a bold pulsing Carminia predator arc (species 2)
    if (t >= 26.2 && t < 29.0) {
      const u = smooth01((t - 26.2) / 2.8);
      const ang = -0.8 + u * 3.1;
      const x = 0.64 + Math.cos(ang) * 0.11;
      const y = 0.50 + Math.sin(ang) * 0.16;
      return {
        active: true,
        tool: 'seed',
        seedSpecies: 2,
        x,
        y,
        radius: 82,
        strength: 1.05,
        preset: t < 26.4 ? 'predation' : undefined,
      };
    }

    // 29.5s – 32.3s: SEED twin Viridis emerald vortex eddies (species 3)
    if (t >= 29.5 && t < 32.3) {
      const u = smooth01((t - 29.5) / 2.8);
      const ang = u * Math.PI * 2.0;
      const x = 0.34 + Math.cos(ang) * 0.085;
      const y = 0.49 + Math.sin(ang) * 0.13;
      return {
        active: true,
        tool: 'seed',
        seedSpecies: 3,
        x,
        y,
        radius: 86,
        strength: 1.05,
      };
    }

    // 32.3s – 36.0s: Let magenta hunters & emerald spirals clash and dance!
    if (t < 36.0) return idle;

    // 36.0s – 43.2s: Grand fluid SWIRL (Lissajous figure-8 stir through heart of dish!)
    if (t >= 36.0 && t < 43.2) {
      const u = (t - 36.0) / 7.2;
      const theta = u * Math.PI * 2.0;
      const env = Math.sin(u * Math.PI);
      const x = 0.50 + Math.sin(theta) * 0.25 * (0.5 + 0.5 * env);
      const y = 0.50 + Math.sin(theta * 2.0) * 0.19 * (0.5 + 0.5 * env);
      return {
        active: true,
        tool: 'swirl',
        seedSpecies: 4,
        x,
        y,
        radius: 132,
        strength: 1.0,
        preset: t < 36.2 ? 'vortex' : undefined,
      };
    }

    // 43.2s – 46.2s: Watch the swirling nebula self-organize into spiral veins
    if (t < 46.2) return idle;

    // 46.2s – 46.9s: First resonant PULSE shockwave on left focus
    if (t >= 46.2 && t < 46.9) {
      return {
        active: true,
        tool: 'pulse',
        seedSpecies: 4,
        x: 0.36,
        y: 0.48,
        radius: 135,
        strength: 1.15,
        preset: t < 46.4 ? 'equilibrium' : undefined,
      };
    }

    // 47.4s – 48.1s: Second resonant PULSE shockwave on right focus
    if (t >= 47.4 && t < 48.1) {
      return {
        active: true,
        tool: 'pulse',
        seedSpecies: 4,
        x: 0.64,
        y: 0.52,
        radius: 135,
        strength: 1.15,
      };
    }

    // 48.6s – 52.2s: Luminous circular FEED crown around center -> radiant starburst regrowth!
    if (t >= 48.6 && t < 52.2) {
      const u = (t - 48.6) / 3.6;
      const ang = u * Math.PI * 2.15;
      const x = 0.50 + Math.cos(ang) * 0.18;
      const y = 0.50 + Math.sin(ang) * 0.25;
      return {
        active: true,
        tool: 'feed',
        seedSpecies: 4,
        x,
        y,
        radius: 84,
        strength: 1.0,
      };
    }

    // 52.2s – 64.0s: Pure luminous climax — let all 4 species breathe & shimmer untouched!
    return idle;
  }
}
