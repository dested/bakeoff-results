# Audio contract (`client/audio.js`)

All sound is synthesised in code with the Web Audio API (no sample files, no downloads). Mood: perpetual dusk — warm lantern
town, eerie forest, drowned marsh, volcanic ruin, and a dread-filled boss lair. Music is **generative** (scheduled notes,
seeded PRNG, never a repeating 8-second loop that is obviously a loop).

## API (ES module, `export const Sound`, also `export default Sound`)
```js
Sound.init()                  // idempotent; creates AudioContext lazily; never throws if Web Audio is unavailable
Sound.unlock()                // idempotent; calls init(), tries ctx.resume() NOW, and also installs one-shot window listeners
                              // (pointerdown, keydown, touchstart, mousedown, wheel, mousemove) that call resume() until running.
                              // The game's ?film=1 mode relies on this to start sound with no user input, so be as aggressive as the browser allows
                              // (e.g. also retry resume() on a 250ms interval until ctx.state === 'running').
Sound.getState()              // { running:boolean, ctxState:string, sfxPlayed:number }
Sound.setListener(x, y)       // world position (game units) of the player, used to pan/attenuate spatial sfx
Sound.sfx(name, opts?)        // opts = { x?, y?, vol=1, rate=1 (pitch/speed multiplier), seed? }.  If x,y given => spatial:
                              //   pan = clamp(((x-lx) - (y-ly)) / 26, -1, 1)  (isometric screen-x),  gain falls from 1 (<=6 units) to 0 (>=42 units).
                              //   Unknown names are ignored silently (console.warn once).  Max ~40 simultaneous voices; drop the quietest/oldest.
                              //   Rate-limit identical names to at most one new voice per ~35 ms.
Sound.music.setZone(key)      // 'title' | 'town' | 'gloamwood' | 'reach' | 'vaults' | 'lair' — crossfades over ~3s
Sound.music.setIntensity(v)   // 0..1 combat intensity (adds percussion/pulse/darker layers; smooth it internally)
Sound.setLowHealth(v)         // 0..1 -> heartbeat thump + muffled low-pass on the music, louder as v -> 1; v=0 off
Sound.setBossMode(on)         // boss fight layer (extra dread drone + taiko pulse) on top of the zone music
Sound.setVolumes({master, music, sfx, ambience})   // each 0..1 (defaults 0.8, 0.55, 0.9, 0.6)
Sound.mute(bool)
Sound.names                   // array of every sfx name implemented
Sound.renderOffline(name, seconds=2, opts) // -> Promise<AudioBuffer> using an OfflineAudioContext (for testing: tools can dump WAV and inspect it)
```
Every zone also has an **ambience bed** (wind & distant crows/crickets in town, wind in dead trees + owls, frogs/water drip + low reed noise in the Reach,
lava rumble + crackle in the Vaults, deep wind/heartbeat-like drone in the lair) that crossfades together with the music.

## SFX names that MUST exist (the game calls these literally; add more if you like)
UI/economy: `ui_click ui_open ui_close ui_error ui_hover coin buy sell equip unequip potion levelup chat party_invite trade_open trade_done waypoint portal_open portal_use revive skill_learn`
Loot: `drop_common drop_magic drop_rare drop_relic` (item hits the ground; rare/relic are more dramatic with a shimmering rising chime) and `pickup_common pickup_magic pickup_rare pickup_relic`
Player combat: `swing_light swing_heavy hit_flesh hit_metal hit_crit block arrow_release arrow_hit trap_set trap_trigger dash leap_land slam whirlwind warcry shield_bash
fire_cast fire_hit fire_explode frost_cast frost_nova ice_shatter lightning_zap chain_lightning meteor_fall meteor_impact blink barrier_up heal buff debuff poison_hit
player_hurt player_death footstep_stone footstep_grass footstep_water`
Monsters (family = beast, undead, construct, spirit, insect, demon, slime, plant): `growl_<family> hurt_<family> death_<family>` for each family (so 24 names), plus
`howl screech spit summon shield_up tidal_burst slam_ring charge_rumble fire_patch explosion_small explosion_big telegraph_warn monster_swing monster_arrow monster_fireball`
Boss: `boss_roar boss_phase boss_slam boss_death boss_cast boss_enrage brazier_light brazier_snuff victory`
Make the *categories* clearly different from each other by ear: sharp noise bursts for blades, filtered-noise whooshes for dashes, FM bells for magic, sub-bass thumps for slams, formant-ish growls for beasts, etc.
Keep them short (most 0.1–0.8 s; boss ones up to 3 s), normalised to similar loudness, no clipping (use a master compressor/limiter).

## Quality bar
* Pre-generate shared noise buffers once; don't allocate big buffers per call. Voices must disconnect/stop themselves (no leaks over a 1-hour session).
* Add light convolution reverb (procedurally generated impulse response) as a send, stronger in the lair/vaults.
* Verify offline: render each sfx and each zone's music (10+ seconds) through `renderOffline`/OfflineAudioContext, dump WAVs under /tmp, and check with a script
  that: no NaN, peak <= 1.0 (ideally -1 dBFS), RMS in a sane range, not silent, no DC offset; use ffmpeg `showspectrumpic`/`showwavespic` to eyeball spectrograms (you can view PNGs).
