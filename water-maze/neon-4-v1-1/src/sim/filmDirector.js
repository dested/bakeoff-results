// Autonomous 60-second Film Director (?film=1).
// Plays the real application the way an enthusiastic expert user would —
// zero fake slides, zero captions, 100% genuine real-time fluid physics & controls!

export class FilmDirector {
  constructor(actions) {
    this.actions = actions; // { setPreset, setViewMode, setFaucetRate, triggerDyePulse, carveAt, setHoverBrush }
    this.elapsed = 0;
    this.act = 1;
    this.act1SolvedAt = null;
    this.act2SolvedAt = null;
    this.didAct1Dye = false;
    this.didPressureView = false;
    this.didParticlesView = false;
    this.didBackToWater = false;
    this.didBreach = false;
    this.didBreachDye = false;
    this.didAct2Switch = false;
    this.didAct2Dye = false;
    this.didAct2Bio = false;
    this.breachAnimT = -1;
  }

  start() {
    this.elapsed = 0;
    this.actions.setFaucetRate(1.90);
    this.actions.setViewMode(0);
  }

  update(dt, stats, maze) {
    this.elapsed += dt;
    const t = this.elapsed;

    // =========================================================================
    // ACT 1 (0s .. ~36s): Classic Hydro-Labyrinth — Pascal U-Bends, Breakthrough,
    //                     Fluorescein Solution River, Optical Modes, & Live Breach
    // =========================================================================
    if (this.act === 1) {
      // Track exact real breakthrough timestamp
      if (stats.solved && this.act1SolvedAt === null) {
        this.act1SolvedAt = t;
      }

      // If still exploring near 12s, ensure full tap pressure so Act 1 stays brisk & thrilling
      if (!stats.solved && t > 11.5) {
        this.actions.setFaucetRate(2.0);
      }

      // After real breakthrough: launch luminous tracer pulse straight down the solved river!
      const sinceSolve = this.act1SolvedAt !== null ? t - this.act1SolvedAt : -1;

      if (sinceSolve >= 1.2 && !this.didAct1Dye) {
        this.didAct1Dye = true;
        this.actions.triggerDyePulse(3.4);
      }

      // Showcase live Hydrostatic Pressure field (Pascal's Law U-bends + streamlines)
      if ((sinceSolve >= 6.0 || (this.act1SolvedAt === null && t >= 22.0)) && !this.didPressureView) {
        this.didPressureView = true;
        this.actions.setViewMode(2);
      }

      // Showcase Raw Million-Particle Cloud inspector (proves millions of real discrete drops!)
      if ((sinceSolve >= 9.6 || (this.act1SolvedAt === null && t >= 25.5)) && !this.didParticlesView) {
        this.didParticlesView = true;
        this.actions.setViewMode(3);
      }

      // Return to Crystal Water right before Live Shortcut Wall Breach!
      if ((sinceSolve >= 12.6 || (this.act1SolvedAt === null && t >= 28.5)) && !this.didBackToWater) {
        this.didBackToWater = true;
        this.actions.setViewMode(0);
      }

      // Interactive Live Breach: glide cursor to shortcut wall, carve it open, watch water re-solve!
      if ((sinceSolve >= 14.2 || (this.act1SolvedAt === null && t >= 30.0)) && !this.didBreach) {
        this.didBreach = true;
        if (maze.breachHint) {
          this.breachAnimT = 0;
        }
      }

      if (this.breachAnimT >= 0 && maze.breachHint) {
        this.breachAnimT += dt;
        const bh = maze.breachHint;
        if (this.breachAnimT < 0.85) {
          // Smoothly hover reticle onto target wall
          const p = this.breachAnimT / 0.85;
          const ease = p * p * (3 - 2 * p);
          const sx = maze.inlet.cx + (bh.x - maze.inlet.cx) * ease;
          const sy = maze.inlet.y + 40 + (bh.y - (maze.inlet.y + 40)) * ease;
          this.actions.setHoverBrush(sx, sy, bh.radius, 3);
        } else if (this.breachAnimT < 1.15) {
          // Carve the shortcut opening!
          this.actions.setHoverBrush(bh.x, bh.y, bh.radius, 3);
          this.actions.carveAt(bh.x, bh.y, bh.radius);
        } else {
          this.actions.setHoverBrush(0, 0, 14, 0);
          this.breachAnimT = -1;
          if (!this.didBreachDye) {
            this.didBreachDye = true;
            this.actions.triggerDyePulse(3.2);
          }
        }
      }

      // Transition cleanly into Act 2 around t = 35.5s (or 18s after breakthrough)
      if ((sinceSolve >= 18.0 && t >= 34.0) || t >= 36.5) {
        this.act = 2;
        this.didAct2Switch = true;
        this.actions.setHoverBrush(0, 0, 14, 0);
        this.actions.setPreset('aqueduct');
        this.actions.setViewMode(0);
        this.actions.setFaucetRate(1.90);
      }
      return;
    }

    // =========================================================================
    // ACT 2 (~36.5s .. 60s): Dense 25x13 Braided Aqueduct Multi-Path Race +
    //                        Bioluminescent Fluorescein Grand Finale!
    // =========================================================================
    if (this.act === 2) {
      if (stats.solved && this.act2SolvedAt === null) {
        this.act2SolvedAt = t;
      }
      const sinceSolve2 = this.act2SolvedAt !== null ? t - this.act2SolvedAt : -1;

      if ((sinceSolve2 >= 0.8 || t >= 51.0) && !this.didAct2Dye) {
        this.didAct2Dye = true;
        this.actions.triggerDyePulse(5.0);
      }

      if ((sinceSolve2 >= 2.2 || t >= 53.0) && !this.didAct2Bio) {
        this.didAct2Bio = true;
        this.actions.setViewMode(1); // Bioluminescent Fluorescein grand finale!
      }
    }
  }
}
