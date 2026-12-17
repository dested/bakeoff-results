import type { GameEngine } from './engine';

interface FilmCue {
  time: number;
  fired?: boolean;
  run: (engine: GameEngine, director: FilmDirector) => void;
}

interface ActiveFilmDrag {
  pointerId: number;
  startTime: number;
  duration: number;
  points: Array<{ x: number; y: number }>;
  started: boolean;
}

/**
 * 60-second autonomous player for `?film=1` (1920x1080 with sound).
 * Plays the REAL game through real pointerDown / pointerMove / pointerUp events,
 * showcasing all 4 worlds, rainbow sliding, hilarious fart-treat comedy, giant bubbles,
 * Royal Dress-Up & Bubble Bath, Castle Eggs & Magic Cauldron, Concert Fart Symphony,
 * and a cozy Starlight Twilight bedtime wind-down!
 */
export class FilmDirector {
  private elapsed: number = 0;
  private cues: FilmCue[] = [];
  private activeDrags: ActiveFilmDrag[] = [];
  private nextPid: number = 7000;

  constructor() {
    this.buildStoryboard();
  }

  private tapZone(engine: GameEngine, predicate: (id: string, kind: string, payload: string) => boolean): void {
    const z = engine.uiZones.find((uz) => predicate(uz.id, uz.kind, uz.payload));
    if (!z) return;
    const pid = this.nextPid++;
    engine.handlePointerDown(pid, z.x, z.y);
    engine.handlePointerUp(pid);
  }

  private tapPoint(engine: GameEngine, x: number, y: number): void {
    const pid = this.nextPid++;
    engine.handlePointerDown(pid, x, y);
    engine.handlePointerUp(pid);
  }

  public startDrag(
    duration: number,
    points: Array<{ x: number; y: number }>
  ): void {
    this.activeDrags.push({
      pointerId: this.nextPid++,
      startTime: this.elapsed,
      duration,
      points,
      started: false,
    });
  }

  private buildStoryboard(): void {
    this.cues = [
      // === ACT 1 (0:00 - 0:06): Sunbeam Meadow — Being In Charge! ===
      {
        time: 0.4,
        run: (e) => {
          e.sound.unlock();
          // Start bright fresh morning & show off floating Golden Crown!
          this.tapZone(e, (_id, kind) => kind === 'crownPickup');
        },
      },
      {
        time: 2.1,
        run: (e) => {
          // Tap the smiling Sun -> cool shades & dancing unicorns!
          const s = e.getSunPos();
          this.tapPoint(e, s.x, s.y);
        },
      },
      {
        time: 3.6,
        run: (e) => {
          // Tap Buttercup's rump -> cheeky giggle & rainbow squeak-toot!
          const u = e.unicorns[0];
          this.tapPoint(e, u.x - u.facing * 26, u.y - 34);
        },
      },
      {
        time: 4.9,
        run: (e) => {
          // Summon Sky (Pegasus friend!) via the glowing Friend Heart!
          this.tapZone(e, (_id, kind) => kind === 'summonFriend');
        },
      },

      // === ACT 2 (0:06 - 0:15): Living Rainbow Painting & Rainbow Slide! ===
      {
        time: 6.2,
        run: (e, d) => {
          const { width, groundY } = e.layout;
          // Silky 24-point parabolic storybook rainbow arch!
          const arcPts: Array<{ x: number; y: number }> = [];
          for (let i = 0; i <= 24; i++) {
            const t = i / 24;
            arcPts.push({
              x: width * (0.14 + t * 0.72),
              y: groundY * (0.62 - Math.sin(t * Math.PI) * 0.41),
            });
          }
          d.startDrag(1.85, arcPts);
        },
      },
      {
        time: 9.6,
        run: (e) => {
          // Tap bouncy toadstool -> cheeky frog peeks out + bassoon toot!
          const t = e.toadstools[0];
          this.tapPoint(e, t.xNorm * e.layout.width, e.layout.groundY - 12);
        },
      },
      {
        time: 11.1,
        run: (e) => {
          // Tap a sky cloud -> rainbow sneeze shower!
          const cl = e.clouds[2];
          this.tapPoint(e, cl.x * e.layout.width, cl.y * e.layout.height);
        },
      },
      {
        time: 12.6,
        run: (e) => {
          // Summon Mochi (chubby baby unicorn!) so all 4 are here!
          this.tapZone(e, (_id, kind) => kind === 'summonFriend');
        },
      },

      // === ACT 3 (0:14 - 0:24): Hilarious Food Comedy & MEGA RAINBOW FART! ===
      {
        time: 14.0,
        run: (e) => {
          // Feed Rainbow Bean #1!
          this.tapZone(e, (_id, kind, pl) => kind === 'treat' && pl === 'bean');
        },
      },
      {
        time: 16.0,
        run: (e) => {
          // Feed Rainbow Bean #2!
          this.tapZone(e, (_id, kind, pl) => kind === 'treat' && pl === 'bean');
        },
      },
      {
        time: 17.8,
        run: (e) => {
          // Feed Rainbow Bean #3 -> MEGA RAINBOW SUPER-TOOT!
          this.tapZone(e, (_id, kind, pl) => kind === 'treat' && pl === 'bean');
        },
      },
      {
        time: 20.1,
        run: (e) => {
          // Feed Sparkle Chili Pepper -> Rocket loop-de-loop!
          this.tapZone(e, (_id, kind, pl) => kind === 'treat' && pl === 'chili');
        },
      },
      {
        time: 22.3,
        run: (e) => {
          // Feed Fizzy Soda-Cloud -> Giant inflated balloon unicorn!
          this.tapZone(e, (_id, kind, pl) => kind === 'treat' && pl === 'soda');
        },
      },

      // === ACT 4 (0:24 - 0:31): Giant Iridescent Bubbles & Popping Spree! ===
      {
        time: 24.4,
        run: (e) => {
          // Smash the giant Bubble Wand in the Meadow dock for a sky full of giant bubbles!
          this.tapZone(e, (_id, kind) => kind === 'wand');
        },
      },
      {
        time: 25.5,
        run: (e) => {
          const pond = e.getPondBounds();
          this.tapPoint(e, pond.x, pond.y);
        },
      },
      {
        time: 27.0,
        run: (e) => {
          // Multi-finger pop 3 giant bubbles!
          const pops = e.bubbles.filter((b) => !b.popping).slice(0, 3);
          pops.forEach((b) => this.tapPoint(e, b.x, b.y));
        },
      },
      {
        time: 28.4,
        run: (e) => {
          const pops = e.bubbles.filter((b) => !b.popping).slice(0, 3);
          pops.forEach((b) => this.tapPoint(e, b.x, b.y));
        },
      },
      {
        time: 29.8,
        run: (e) => {
          // Feed Soapberries for a bubble hiccup explosion!
          this.tapZone(e, (_id, kind, pl) => kind === 'treat' && pl === 'soapberry');
        },
      },

      // === ACT 5 (0:31 - 0:40): Royal Dress-Up & Bubble Bath Salon! ===
      {
        time: 31.4,
        run: (e) => {
          this.tapZone(e, (_id, kind, pl) => kind === 'scene' && pl === 'salon');
        },
      },
      {
        time: 32.6,
        run: (e) => {
          // Put on hilarious Rainbow Poop-Swirl Crown!
          this.tapZone(e, (_id, kind, pl) => kind === 'salonItem' && pl === 'poopcrown');
        },
      },
      {
        time: 33.9,
        run: (e) => {
          this.tapZone(e, (_id, kind, pl) => kind === 'salonCat' && pl === 'wings');
        },
      },
      {
        time: 34.7,
        run: (e) => {
          this.tapZone(e, (_id, kind, pl) => kind === 'salonItem' && pl === 'rainbow');
        },
      },
      {
        time: 35.8,
        run: (e) => {
          this.tapZone(e, (_id, kind, pl) => kind === 'salonCat' && pl === 'glasses');
        },
      },
      {
        time: 36.5,
        run: (e) => {
          this.tapZone(e, (_id, kind, pl) => kind === 'salonItem' && pl === 'stars');
        },
      },
      {
        time: 37.5,
        run: (e) => {
          // Save this awesome look to Favourites with the glowing Heart!
          this.tapZone(e, (_id, kind) => kind === 'salonFavSave');
        },
      },
      {
        time: 38.6,
        run: (e) => {
          // Bubble Bath tab + comical tub bubble-fart!
          this.tapZone(e, (_id, kind, pl) => kind === 'salonCat' && pl === 'bath');
        },
      },
      {
        time: 39.4,
        run: (e) => {
          this.tapZone(e, (_id, kind, pl) => kind === 'salonItem' && pl === 'tub_fart');
        },
      },

      // === ACT 6 (0:41 - 0:48): Starlight Castle Hatchery & Magic Cauldron! ===
      {
        time: 41.0,
        run: (e) => {
          this.tapZone(e, (_id, kind, pl) => kind === 'scene' && pl === 'castle');
        },
      },
      {
        time: 42.0,
        run: (e) => {
          const egg = e.eggs[1] || e.eggs[0];
          if (egg) this.tapPoint(e, egg.x, egg.y - 24);
        },
      },
      {
        time: 42.7,
        run: (e) => {
          const egg = e.eggs[1] || e.eggs[0];
          if (egg) this.tapPoint(e, egg.x, egg.y - 24);
        },
      },
      {
        time: 43.4,
        run: (e) => {
          const egg = e.eggs[1] || e.eggs[0];
          if (egg) this.tapPoint(e, egg.x, egg.y - 24);
        },
      },
      {
        time: 44.1,
        run: (e) => {
          // Ensure egg hatches cleanly even if a drifting bubble intercepted an earlier tap!
          const egg = e.eggs[1] || e.eggs[0];
          if (egg && !egg.hatched) this.tapPoint(e, egg.x, egg.y - 24);
        },
      },
      {
        time: 44.7,
        run: (e) => {
          const egg = e.eggs[1] || e.eggs[0];
          if (egg && !egg.hatched) this.tapPoint(e, egg.x, egg.y - 24);
        },
      },
      {
        time: 45.2,
        run: (e) => {
          // Toss Glitter Star + Bubble into Magic Cauldron -> Bubble Storm & Zero-G!
          this.tapZone(e, (_id, kind, pl) => kind === 'ingredient' && pl === 'soapBubble');
        },
      },
      {
        time: 46.2,
        run: (e) => {
          this.tapZone(e, (_id, kind, pl) => kind === 'ingredient' && pl === 'cloudFluff');
        },
      },

      // === ACT 7 (0:48 - 0:54): Cloud Concert & Fart Symphony! ===
      {
        time: 48.2,
        run: (e) => {
          this.tapZone(e, (_id, kind, pl) => kind === 'scene' && pl === 'concert');
        },
      },
      {
        time: 49.4,
        run: (e, d) => {
          // Sweep finger across the Rainbow Xylophone Clouds!
          const { width, height } = e.layout;
          d.startDrag(1.3, [
            { x: width * 0.1, y: height * 0.17 },
            { x: width * 0.35, y: height * 0.22 },
            { x: width * 0.65, y: height * 0.17 },
            { x: width * 0.9, y: height * 0.23 },
          ]);
        },
      },
      {
        time: 51.1,
        run: (e) => {
          // COMMAND ALL 4 UNICORNS: SYNCHRONIZED RAINBOW FART SYMPHONY!!
          this.tapZone(e, (_id, kind, pl) => kind === 'concertCmd' && pl === 'fartBand');
        },
      },
      {
        time: 53.0,
        run: (e) => {
          // Bubble Cannon Finale!
          this.tapZone(e, (_id, kind, pl) => kind === 'concertCmd' && pl === 'bubbleCannon');
        },
      },

      // === ACT 8 (0:54.5 - 1:00): Cozy Starlight Twilight Bedtime Wind-Down ===
      {
        time: 54.6,
        run: (e) => {
          e.triggerBedtimeNow();
        },
      },
      {
        time: 56.1,
        run: (e) => {
          const bed = e.getBedPos();
          this.tapPoint(e, bed.x, bed.y);
        },
      },
      {
        time: 57.1,
        run: (e) => {
          const bed = e.getBedPos();
          this.tapPoint(e, bed.x, bed.y);
        },
      },
      {
        time: 58.0,
        run: (e) => {
          const bed = e.getBedPos();
          this.tapPoint(e, bed.x, bed.y);
        },
      },
      {
        time: 58.9,
        run: (e) => {
          const bed = e.getBedPos();
          this.tapPoint(e, bed.x, bed.y);
        },
      },
    ];
  }

  public step(dt: number, engine: GameEngine): void {
    this.elapsed += dt;

    // Continuously ensure Web Audio is unlocked in ?film=1 mode!
    engine.sound.unlock();

    // Advance scheduled cues
    for (const cue of this.cues) {
      if (!cue.fired && this.elapsed >= cue.time) {
        cue.fired = true;
        cue.run(engine, this);
      }
    }

    // Smoothly interpolate any active autonomous finger drags
    for (let i = this.activeDrags.length - 1; i >= 0; i--) {
      const d = this.activeDrags[i];
      const t = Math.min(1, (this.elapsed - d.startTime) / Math.max(0.05, d.duration));
      const pt = samplePolyline(d.points, t);

      if (!d.started) {
        d.started = true;
        engine.handlePointerDown(d.pointerId, pt.x, pt.y);
      } else {
        engine.handlePointerMove(d.pointerId, pt.x, pt.y);
      }

      if (t >= 1) {
        engine.handlePointerUp(d.pointerId);
        this.activeDrags.splice(i, 1);
      }
    }
  }
}

function samplePolyline(
  pts: Array<{ x: number; y: number }>,
  t: number
): { x: number; y: number } {
  if (pts.length === 1) return pts[0];
  const idxF = t * (pts.length - 1);
  const i0 = Math.floor(idxF);
  const i1 = Math.min(pts.length - 1, i0 + 1);
  const frac = idxF - i0;
  return {
    x: pts[i0].x + (pts[i1].x - pts[i0].x) * frac,
    y: pts[i0].y + (pts[i1].y - pts[i0].y) * frac,
  };
}
