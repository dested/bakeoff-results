# Wickhollow — shared design spec (internal)

## World & mood
The sun has not risen for a generation. The town of **Wickhollow** huddles around the **Great Wick**, a lantern-tower
whose flame holds back the **Gloam** (living darkness). Beyond the gate: ash fields, a drowned mire, ember vaults,
and the **Moth Cathedral**, where **the Pale Matriarch** (a colossal moth that eats light) waits.

Palette: warm amber lantern light (#ffb347, ember #ff6a1a) against cold blue-black night (#0b0d17), moon-pale
(#c8d0e0), sickly mire green (#7fae5a), gloom violet (#5b3a8a). Falling ash, moths, fog. Low-poly, chunky,
readable silhouettes (think hand-made miniatures lit by lanterns). Everything is generated in code — no downloaded assets.

Coordinates: 1 world unit = 1 metre = 1 map tile. Three.js: game (x, y) maps to three (x, z); y-up; ground at y=0.
Models face **+Z** in local space; the game sets `root.rotation.y = Math.atan2(dirX, dirZ)`.
Camera: perspective, ~35° fov, looking down at ~55° from about 25 units away (isometric-ish, Diablo-like). Things
are seen mostly from above at a diagonal — make silhouettes and tops readable from that angle.

## Zones (ids)
| id | name | level | theme |
|---|---|---|---|
| town | Wickhollow | 0 | cobbles, timber houses, lamp posts, the Great Wick tower in the square |
| fields | The Ashen Furrows | 1-4 | grey ash soil, dead wheat, dead trees, fences, graves, scarecrow posts |
| mire | The Weeping Mire | 4-8 | dark water/mud, willows, reeds, glowing mushrooms, fog, logs |
| vaults | The Cinder Vaults | 8-12 | dark basalt caves, glowing ember cracks/lava, crystals, kilns, chains |
| cathedral | The Moth Cathedral | 12 | broken cathedral floor, pillars, braziers, pale dust, moth cocoons |

## Classes (ids) and skills (ids)
Rarity index: 0 Common (#c8c8c8), 1 Charmed (#6c8cff), 2 Rare (#ffd54a), 3 Fabled (#c070ff), 4 Wickforged (#ff8a2a).

**warden** — melee, heavy armour, shield. Weapons: sword/axe/mace + shield.
- `strike` Cleaving Strike: wide horizontal arc in front.
- `bash` Shield Bash: shield shove, stuns one target.
- `leap` Ironfall Leap: jumps to a point (arc ~0.6s), slams the ground (shockwave ring, debris).
- `warcry` Rallying Cry: roar, golden ring expanding, buff aura on allies.
- `whirl` Iron Whirl: spins 3 times (1.2s) hitting all around.
- `quake` Earthsplitter: a line of rock eruptions travelling forward ~9 units.

**stalker** — ranged, bow/crossbow, agile hooded hunter.
- `shot` Quick Shot: one fast arrow (projectile `arrow`).
- `multi` Fan of Arrows: 5 arrows in a spread.
- `roll` Tumble: dash-roll ~5 units.
- `trap` Snare Trap: throws a trap; when triggered, roots in an area (thorny dark snare).
- `pierce` Gloam Bolt: charged violet bolt that pierces everything in a line (projectile `gloambolt`).
- `rain` Arrow Storm: arrows rain on an area (radius ~3.5) for 2s.

**lampwright** — caster of fire and light, robe, staff/wand + orb, a lantern on the hip.
- `ember` Ember Bolt: fire bolt (projectile `ember`), small splash.
- `flare` Flare: blinding white-gold nova around self (radius ~4.5), stuns.
- `mend` Kindle Life: warm healing ring, heals allies in radius.
- `blink` Wick Step: teleport — burst of sparks at origin and destination.
- `pillar` Sunpillar: target circle glows (0.6s), then a column of fire bursts down.
- `sentinel` Lantern Sentinel: summons a floating lantern turret (an entity) that shoots `ember`s for 12s.

## Monsters (kind ids)
| kind | name | zone | look | behaviour |
|---|---|---|---|---|
| husk | Ash Husk | fields | grey shambling ghoul, hunched, long arms, ash flaking | slow melee, packs |
| crow | Carrion Crow | fields | black crow, ~0.6 tall, flies at ~1.2 height | fast erratic, weak pecks |
| strawman | Strawman | fields | scarecrow: burlap sack head, stitched glowing eyes, straw limbs, hat | dormant, then leaps on you |
| harvester | Harvester | fields | big hooded brute with a huge scythe | wide telegraphed sweep (pack leader type) |
| bloater | Bloater | mire | swollen toad-thing, green-yellow pustules | slow; bursts into poison when killed |
| wisp | Mire Wisp | mire | floating pale-green flame orb with trailing tendrils | blinks around, slow homing orbs |
| hag | Mire Hag | mire | stooped witch, mossy shawl, staff with a skull lantern | heals allies, slowing hex |
| lurker | Lurker | mire | segmented leech-worm, ring of teeth | burrows, emerges under you |
| imp | Cinder Imp | vaults | small red-black imp, glowing cracks, horns | throws fire bolts, keeps distance |
| golem | Kiln Golem | vaults | big brick/clay golem with a furnace glowing in the chest | telegraphed line charge, armoured |
| knight | Ember Knight | vaults | knight in blackened armour, tower shield, glowing visor | blocks frontal damage — flank it |
| cocoon | Ash Cocoon | vaults/cathedral | pale hanging/standing cocoon ~1.6 tall, pulsing | stationary, spawns moths |
| moth | Ash Moth | vaults/cathedral | pale moth ~0.5 wingspan, fluttering at ~1.3 height | weak swarming |
| matriarch | The Pale Matriarch | cathedral | colossal pale moth (~6 tall, wingspan ~12), furry body, many eyes, dust | boss, 3 phases |

Pack leaders are the same kinds drawn ~1.3x scale with a coloured aura ring (game adds aura).

## NPCs (town)
`elder` (Keeper of the Wick, old robed figure with a lantern staff), `merchant` (round trader with a pack),
`smith` (big arms, apron, hammer), `curio` (mysterious veiled woman, sells gambles), `guard` (spearman with lantern).

## Item visuals (appearance passed to player models)
appearance = {
  cls: 'warden'|'stalker'|'lampwright',
  weapon:  { base, rarity } | null,   base ∈ sword, axe, mace, bow, crossbow, staff, wand
  offhand: { base, rarity } | null,   base ∈ shield, orb, quiver
  helm:    { base, rarity } | null,   base ∈ cap, helm, greathelm, hood, circlet
  chest:   { base, rarity } | null,   base ∈ robe, leather, mail, plate
  gloves:  { base, rarity } | null,   base ∈ gloves, gauntlets
  boots:   { base, rarity } | null,   base ∈ boots, greaves
  tier: 0|1|2  (optional per item: { base, rarity, tier } — higher tier = bigger/fancier silhouette)
}
Higher rarity => visible glow/emissive accents (rarity colour). Wickforged weapons get a flame-like glow.

## Projectile kinds
`arrow`, `gloambolt`, `ember`, `firebolt` (imp), `wisporb`, `hex` (hag), `dust` (boss), `poison` (lob).

## Sound/FX event names
See client/audio.js and client/render/fx.js exports.
