# Art contract (procedural three.js models)

Game: "Candlewick" — online isometric action RPG, mood = **perpetual dusk** (purple/teal sky, amber lantern glow,
mist, ember-orange accents, bruised greens). All art is generated in code. No downloaded assets. three.js r180
(`import * as THREE from 'three'`; bundled by esbuild — see `scripts/devbundle.mjs`).

The game camera is **orthographic isometric** (elevation ~40deg, azimuth 45deg), the view is ~ 40 x 22 world units.
A human is ~1.8 units tall, so a character is ~90px tall on screen: **silhouette and colour blocking matter far more than detail.**
Think chunky, readable, slightly stylised low-poly (Diablo-II-meets-low-poly), flat-shaded faces, strong rim of colour.

## Style rules
* Build from primitives (box, cylinder, cone, sphere, capsule-ish, lathe, extrude) with **per-vertex colours**
  (BufferGeometry `color` attribute). No image textures required (tiny canvas-generated ones are OK).
* Lit material: `new THREE.MeshStandardMaterial({ vertexColors:true, flatShading:true, roughness:0.85, metalness:0.05 })`.
  Metal parts may use lower roughness through *vertex colour brightness*, not separate materials, to keep draw calls low.
* **Glowing parts** (eyes, lantern flames, runes, gems, embers, crown flame) use a separate `THREE.MeshBasicMaterial({vertexColors:true})`
  mesh (or `color`), so the game's bloom picks them up. Use `toneMapped:false` on glow materials.
* Merge static parts that never move relative to each other into one geometry (`BufferGeometryUtils.mergeGeometries`
  from `three/examples/jsm/utils/BufferGeometryUtils.js`) — draw-call budget: **<= ~8 meshes per character/monster**,
  **<= 3 per prop** (props are instanced by the game via InstancedMesh, so props must be returned as geometry, see below).
* Animate procedurally with nested `THREE.Group` joints (rotate limbs with sin() cycles). No skeleton/skinning.
* Everything is generated deterministically from an integer `variant`/seed (use a small mulberry32 PRNG you write locally;
  do **not** use Math.random for geometry).
* Dispose properly: `dispose()` frees geometries/materials created per-instance (shared module-level geometry/material caches
  are fine and encouraged: create each template geometry once and reuse across instances).
* Performance: ~150 monsters/players may be on screen; keep each instance cheap (<= ~1500 triangles for monsters/characters,
  boss <= 6000). Props: <= ~400 triangles each.

## Coordinate conventions
* Y is up. Model origin = **centre of the feet on the ground (y=0)**. Local **+Z is the model's forward**. The game sets `root.rotation.y`.
* Characters: human height ~1.8. Monsters: sized to their `radius` (see monster list; collision radius in world units).

## Common "actor" interface (characters AND monsters)
```js
const m = createXxxModel(...);       // factory (see per-module docs)
m.root        // THREE.Group, add to scene, game moves/rotates it. Also set root.userData.model = m? (not required)
m.height      // top of model in world units (for floating bars / labels)
m.radius      // body radius
m.attach      // { head, chest, hand_r, hand_l, weapon_tip, feet, root }  named Object3D anchors (children of the rig)
              // so the game can parent VFX (sparks, auras) to them. All must exist (use root-relative empties if n/a).
m.update(dt, st)   // call every frame. st = {
              //   speed: current ground speed in units/s (0 = standing),
              //   anim:  string (see below) - the CURRENT action animation, or 'idle',
              //   animT: seconds elapsed since that anim started,
              //   animDur: nominal duration of that anim in seconds (windup/strike lengths come from the game),
              //   dead: boolean (stay in final dead pose / fade),
              //   time: global seconds (for idle breathing offsets), id: integer entity id (to de-sync idles) }
m.flash(a)    // a in 0..1: hit flash (set emissive on this instance's lit material(s), e.g. 0xff5533 * a); a=0 clears.
m.setScale(s) // optional uniform scale multiplier on root (elite packs use 1.35)
m.dispose()
```
`update` must be cheap and allocation-free (no `new` per frame).
The model must look good *standing still*, and in motion; attack anims must have a readable **anticipation -> strike -> recovery**:
for `animT/animDur` in 0..1 the strike hits around 60% of the way. Telegraph-style monster attacks use `windup` which should be
a clear wind-up pose that *holds and intensifies* over `animDur` (the game keeps `animT` growing until the strike).

### Character anims (`st.anim`)
`idle`(speed==0) / `run` is derived from `speed`; action anims: `attack` `attack2` (melee swings, alternate), `shoot` (bow/crossbow draw+release),
`cast` (staff/wand raise & thrust), `slam` (overhead smash), `spin` (whirlwind spin, loops while animT < animDur), `dash` (lunge/roll/leap pose),
`buff` (arms raised shout/prayer), `hit` (flinch, ~0.25s), `die` (fall, then `dead:true` holds the pose), `emote_wave`, `emote_dance`, `emote_cheer`, `emote_sit`.
Action anims play on the upper body while legs keep running if speed>0.

### Monster anims (`st.anim`)
`idle` / `walk` (derived from `speed`), action anims: `windup` (telegraph pose, intensifies over animDur), `strike` (fast hit, ~0.25s),
`cast` (spell gesture), `special` (monster-specific: howl, burrow-emerge, charge, shield-up...), `hit` (flinch ~0.2s), `stun` (dazed, loops),
`die` (collapse; then `dead:true`), `rise` (emerge from the ground, ~1s — used on spawn / ambush),
`burrowed` (nearly invisible/underground: used by ambushers).

## Equipment visual descriptors (what the server tells clients)
Per slot `{ type: string, tier: 0..4, rarity: 0..3 }` or null:
* weapon types: `sword axe mace greatsword greataxe` (Warden) · `bow longbow crossbow` (Stalker) · `staff wand` (Emberist)
* offhand types: `shield buckler` (Warden) · `quiver` (Stalker) · `orb tome` (Emberist)
* head: `cap hood helm crown`   * chest: `robe leather plate`   * hands: `gloves gauntlets`   * feet: `boots greaves`
* `tier` 0 = rough (wood/iron/rags) .. 4 = radiant (ember-gold & black steel). Higher tier = fancier shape/trim and richer material colours.
* `rarity` 0 common, 1 magic (cool blue trim), 2 rare (gold trim + small glow gems), 3 relic (bright orange-white glow, emissive runes/flames).
Chest/head/hands/feet change the *colour and silhouette* of the matching body part (plate => pauldrons+breastplate, robe => long skirt, hood => cowl ...).
