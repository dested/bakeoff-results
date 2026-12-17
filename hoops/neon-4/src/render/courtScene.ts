import * as THREE from 'three';
import {
  BACKBOARD_X,
  COURT_HALF_X,
  COURT_HALF_Z,
  RIM_RADIUS,
  RIM_X,
  RIM_Y,
} from '../core/constants';
import type { GameState, TeamProfile } from '../core/types';
import {
  createBackboardTexture,
  createCourtTexture,
  createNetTexture,
  DynamicRibbonTexture,
  DynamicShotClockTexture,
} from './textures';

interface HoopVisual {
  side: -1 | 1;
  rimPivot: THREE.Group;
  netGeometry: THREE.BufferGeometry;
  netBasePositions: Float32Array;
  buzzerLedMat: THREE.MeshBasicMaterial;
}

export class CourtArena {
  public group = new THREE.Group();
  private courtMesh: THREE.Mesh;
  private hoops: [HoopVisual, HoopVisual];
  private shotClockTex: DynamicShotClockTexture;
  private ribbonTex: DynamicRibbonTexture;
  private scrollTime = 0;

  constructor(home: TeamProfile, away: TeamProfile) {
    this.shotClockTex = new DynamicShotClockTexture();
    this.ribbonTex = new DynamicRibbonTexture();

    // 1. Arena floor surround (dark slate concrete apron)
    const apronGeo = new THREE.PlaneGeometry(52, 34);
    const apronMat = new THREE.MeshStandardMaterial({
      color: 0x0d1222,
      roughness: 0.78,
      metalness: 0.15,
    });
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.025;
    apron.receiveShadow = true;
    this.group.add(apron);

    // 2. Polished Maple Hardwood Court!
    const courtTex = createCourtTexture(home, away);
    const courtGeo = new THREE.PlaneGeometry(COURT_HALF_X * 2, COURT_HALF_Z * 2);
    const courtMat = new THREE.MeshStandardMaterial({
      map: courtTex,
      roughness: 0.28,
      metalness: 0.08,
    });
    this.courtMesh = new THREE.Mesh(courtGeo, courtMat);
    this.courtMesh.rotation.x = -Math.PI / 2;
    this.courtMesh.receiveShadow = true;
    this.group.add(this.courtMesh);

    // 3. Two Pro Hoop Assemblies (Left = 0, Right = 1)
    const bbTex = createBackboardTexture();
    this.hoops = [
      this.buildHoop(-1, home, bbTex),
      this.buildHoop(1, away, bbTex),
    ];

    // 4. Perimeter LED Ribbon Boards & Scorer's Table
    this.buildPerimeterRibbons();

    // 5. Tiered Arena Seating Bowl
    this.buildArenaBowl(home, away);

    // 6. Overhead Steel Lighting Truss + Volumetric Spot Cones + Banners
    this.buildOverheadRig(home, away);
  }

  public rebuildCourtForTeams(home: TeamProfile, away: TeamProfile): void {
    const oldMat = this.courtMesh.material as THREE.MeshStandardMaterial;
    oldMat.map?.dispose();
    oldMat.map = createCourtTexture(home, away);
    oldMat.needsUpdate = true;
  }

  private buildHoop(side: -1 | 1, team: TeamProfile, bbTex: THREE.CanvasTexture): HoopVisual {
    const g = new THREE.Group();
    const xDir = side; // -1 left hoop, +1 right hoop
    const bbX = xDir * BACKBOARD_X;
    const rimX = xDir * RIM_X;

    // Stanchion base + vertical column + diagonal neck
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x1d2330,
      roughness: 0.42,
      metalness: 0.65,
    });
    const padMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(team.secondaryColor),
      roughness: 0.65,
      metalness: 0.1,
    });
    const accentPadMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(team.primaryColor),
      roughness: 0.5,
      metalness: 0.2,
    });

    // Heavy padded base behind baseline
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.1, 1.3), padMat);
    base.position.set(xDir * (COURT_HALF_X + 1.35), 0.55, 0);
    base.castShadow = true;
    g.add(base);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.22, 1.34), accentPadMat);
    stripe.position.set(xDir * (COURT_HALF_X + 1.35), 0.85, 0);
    g.add(stripe);

    // Vertical main post
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.6, 0.38), padMat);
    post.position.set(xDir * (COURT_HALF_X + 1.0), 2.1, 0);
    post.castShadow = true;
    g.add(post);

    // Cantilevered horizontal neck into backboard
    const neckLen = Math.abs(xDir * (COURT_HALF_X + 1.0) - (bbX + xDir * 0.12));
    const neck = new THREE.Mesh(new THREE.BoxGeometry(neckLen, 0.28, 0.28), steelMat);
    neck.position.set((xDir * (COURT_HALF_X + 1.0) + bbX) * 0.5, 3.42, 0);
    g.add(neck);

    // Diagonal brace
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.65, 0.18), steelMat);
    brace.position.set(xDir * (COURT_HALF_X + 0.35), 2.75, 0);
    brace.rotation.z = xDir * 0.65;
    g.add(brace);

    // Tempered Glass Backboard
    const bbMat = new THREE.MeshStandardMaterial({
      map: bbTex,
      transparent: true,
      opacity: 0.78,
      roughness: 0.12,
      metalness: 0.25,
      side: THREE.DoubleSide,
    });
    const bb = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.14, 1.88), bbMat);
    bb.position.set(bbX, 3.45, 0);
    g.add(bb);

    // Outer metallic frame
    const frameMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e6, metalness: 0.8, roughness: 0.25 });
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 1.94), frameMat);
    topBar.position.set(bbX, 4.02, 0);
    g.add(topBar);
    const botBar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.94), padMat);
    botBar.position.set(bbX, 2.88, 0);
    g.add(botBar);

    // Buzzer LED border around backboard (lights up glowing red on buzzer/violation!)
    const buzzerLedMat = new THREE.MeshBasicMaterial({
      color: 0xff1744,
      transparent: true,
      opacity: 0.0,
    });
    const ledFrame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.2, 1.96), buzzerLedMat);
    ledFrame.position.set(bbX, 3.45, 0);
    g.add(ledFrame);

    // 3D Shot Clock box on top of backboard!
    const scHousing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.44, 0.78), steelMat);
    scHousing.position.set(bbX + xDir * 0.08, 4.35, 0);
    g.add(scHousing);

    const scFaceMat = new THREE.MeshBasicMaterial({ map: this.shotClockTex.texture });
    const scFace = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.36), scFaceMat);
    scFace.position.set(bbX - xDir * 0.09, 4.35, 0);
    scFace.rotation.y = xDir === 1 ? -Math.PI / 2 : Math.PI / 2;
    g.add(scFace);

    // Breakaway Rim Pivot (hinges right at backboard mount so dunks bend the rim down!)
    const rimPivot = new THREE.Group();
    rimPivot.position.set(bbX - xDir * 0.04, RIM_Y, 0);
    g.add(rimPivot);

    const rimOffset = rimX - (bbX - xDir * 0.04);
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xff4500,
      roughness: 0.32,
      metalness: 0.65,
      emissive: 0x330a00,
    });
    const rimRing = new THREE.Mesh(new THREE.TorusGeometry(RIM_RADIUS, 0.032, 12, 28), rimMat);
    rimRing.rotation.x = Math.PI / 2;
    rimRing.position.set(rimOffset, 0, 0);
    rimPivot.add(rimRing);

    // Rim mount plate
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.18), rimMat);
    plate.position.set(rimOffset * 0.25, -0.02, 0);
    rimPivot.add(plate);

    // Woven 3D Braided Nylon Net (textured open cylinder with deformable rings!)
    const netGeo = new THREE.CylinderGeometry(RIM_RADIUS * 0.94, RIM_RADIUS * 0.56, 0.48, 16, 5, true);
    netGeo.translate(rimOffset, -0.25, 0);
    const netBasePositions = new Float32Array(netGeo.attributes.position.array);
    const netMat = new THREE.MeshStandardMaterial({
      map: createNetTexture(),
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.65,
      emissive: 0x303848,
      side: THREE.DoubleSide,
    });
    const netMesh = new THREE.Mesh(netGeo, netMat);
    rimPivot.add(netMesh);

    this.group.add(g);
    return {
      side,
      rimPivot,
      netGeometry: netGeo,
      netBasePositions,
      buzzerLedMat,
    };
  }

  private buildPerimeterRibbons(): void {
    const ribMat = new THREE.MeshBasicMaterial({ map: this.ribbonTex.texture });

    // Far sideline LED scorer's table ribbon (facing camera at +Z)
    const farRibbon = new THREE.Mesh(new THREE.PlaneGeometry(25.0, 0.95), ribMat);
    farRibbon.position.set(0, 0.56, -COURT_HALF_Z - 1.35);
    this.group.add(farRibbon);

    // Backing desk box
    const deskMat = new THREE.MeshStandardMaterial({ color: 0x101626, roughness: 0.6 });
    const desk = new THREE.Mesh(new THREE.BoxGeometry(25.4, 1.05, 0.9), deskMat);
    desk.position.set(0, 0.52, -COURT_HALF_Z - 1.85);
    this.group.add(desk);

    // Baseline LED ribbons behind both hoops
    for (const side of [-1, 1]) {
      const endRib = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 0.85), ribMat);
      endRib.position.set(side * (COURT_HALF_X + 2.35), 0.52, 0);
      endRib.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      this.group.add(endRib);
    }
  }

  private buildArenaBowl(home: TeamProfile, away: TeamProfile): void {
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0x111728,
      roughness: 0.88,
      metalness: 0.1,
    });
    const railMat = new THREE.MeshStandardMaterial({
      color: 0x26324d,
      roughness: 0.5,
      metalness: 0.5,
    });

    // Far sideline tiered stands (6 risers stepping up & back in -Z)
    for (let r = 0; r < 6; r++) {
      const y = 0.65 + r * 0.72;
      const z = -COURT_HALF_Z - 2.9 - r * 1.18;
      const step = new THREE.Mesh(new THREE.BoxGeometry(34, 0.72, 1.22), concreteMat);
      step.position.set(0, y, z);
      this.group.add(step);
    }

    // Left & Right endzone stands behind both baselines
    for (const side of [-1, 1]) {
      for (let r = 0; r < 5; r++) {
        const y = 0.65 + r * 0.74;
        const x = side * (COURT_HALF_X + 3.4 + r * 1.18);
        const step = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.74, 20), concreteMat);
        step.position.set(x, y, -1.5);
        this.group.add(step);
      }
    }

    // Upper arena back wall with subtle neon light strips
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x070a14, roughness: 0.95 });
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(46, 12, 0.8), wallMat);
    backWall.position.set(0, 7.5, -COURT_HALF_Z - 10.6);
    this.group.add(backWall);

    // Neon arena accent strips along upper balcony
    const homeStrip = new THREE.Mesh(
      new THREE.BoxGeometry(17, 0.16, 0.16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(home.primaryColor) })
    );
    homeStrip.position.set(-9, 5.4, -COURT_HALF_Z - 9.8);
    this.group.add(homeStrip);

    const awayStrip = new THREE.Mesh(
      new THREE.BoxGeometry(17, 0.16, 0.16),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(away.primaryColor) })
    );
    awayStrip.position.set(9, 5.4, -COURT_HALF_Z - 9.8);
    this.group.add(awayStrip);

    // Front safety rail
    const rail = new THREE.Mesh(new THREE.BoxGeometry(28, 0.1, 0.1), railMat);
    rail.position.set(0, 1.15, -COURT_HALF_Z - 2.35);
    this.group.add(rail);
  }

  private buildOverheadRig(home: TeamProfile, away: TeamProfile): void {
    // 4 volumetric stadium light cones shining gently down onto the hardwood!
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xdff4ff,
      transparent: true,
      opacity: 0.045,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamGeo = new THREE.ConeGeometry(4.4, 13.5, 16, 1, true);

    const lightPositions: Array<[number, number]> = [
      [-8.5, -2.5],
      [0, -3.0],
      [8.5, -2.5],
    ];
    for (const [lx, lz] of lightPositions) {
      const cone = new THREE.Mesh(beamGeo, beamMat);
      cone.position.set(lx, 7.2, lz);
      this.group.add(cone);

      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.18, 0.7),
        new THREE.MeshBasicMaterial({ color: 0xffffff })
      );
      lamp.position.set(lx, 13.4, lz);
      this.group.add(lamp);
    }

    // Hanging championship banners in the rafters
    const bannerColors = [home.primaryColor, '#FFD800', '#FF5722', away.primaryColor];
    bannerColors.forEach((col, i) => {
      const banner = new THREE.Mesh(
        new THREE.PlaneGeometry(1.5, 2.6),
        new THREE.MeshStandardMaterial({
          color: new THREE.Color(col),
          roughness: 0.7,
          side: THREE.DoubleSide,
        })
      );
      banner.position.set(-10.5 + i * 7.0, 9.2, -COURT_HALF_Z - 9.2);
      this.group.add(banner);
    });
  }

  public update(state: GameState, dt: number, rimFlexOverride?: [number, number], netWhipOverride?: [number, number]): void {
    this.scrollTime += dt;

    // Update 3D Shot Clocks
    this.shotClockTex.update(state.shotClock, state.clock);

    // Update LED perimeter ribbons
    const banner = state.calloutTimer > 0 ? state.calloutText : '';
    const accent = state.calloutTimer > 0 ? state.calloutColor : '#00E5FF';
    this.ribbonTex.update(state.teams[0], state.teams[1], state.score, banner, accent, this.scrollTime);

    const flex = rimFlexOverride ?? state.rimFlex;
    const whip = netWhipOverride ?? state.netWhip;

    for (let i = 0; i < 2; i++) {
      const h = this.hoops[i];
      // Hinge rim down on thunderous dunks!
      h.rimPivot.rotation.z = h.side * flex[i] * 0.34;

      // Buzzer red backboard LED
      h.buzzerLedMat.opacity = state.backboardLight[i] > 0 ? 0.65 : 0.0;

      // Deform net mesh dynamically on swishes & slams!
      const w = whip[i];
      const posAttr = h.netGeometry.attributes.position as THREE.BufferAttribute;
      const base = h.netBasePositions;
      for (let v = 0; v < posAttr.count; v++) {
        const bx = base[v * 3];
        const by = base[v * 3 + 1];
        const bz = base[v * 3 + 2];
        // Depth below rim (0 at top ring, 1 at bottom ring)
        const depth = Math.max(0, Math.min(1, (-by - 0.02) / 0.44));
        if (w > 0.01 && depth > 0.05) {
          const wave = Math.sin(this.scrollTime * 28 + depth * 6.5) * w * 0.14 * depth;
          const flare = 1 + w * 0.38 * depth;
          // Push net slightly outward radially & kick upward!
          const rimCenterOffset = h.side === 1 ? -0.36 : 0.36;
          const rx = bx - rimCenterOffset;
          posAttr.setXYZ(
            v,
            rimCenterOffset + rx * flare + wave,
            by + w * 0.16 * depth * depth,
            bz * flare + Math.cos(this.scrollTime * 24 + v) * w * 0.06 * depth
          );
        } else {
          posAttr.setXYZ(v, bx, by, bz);
        }
      }
      posAttr.needsUpdate = true;
    }
  }
}
