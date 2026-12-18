# The bankdelver — *Orycteronyx riparius* (invented)

A ~55 kg digging mammal of temperate floodplain forest. It roots through the soft silt of
riverbanks for beetle larvae, earthworms, freshwater mussels and starchy rhizomes, and digs
its burrows into the cut banks above the water.

## How the body shows it

| Trait | Why |
|---|---|
| Hump of muscle over the shoulders, thick forearms, three long curved fore-claws | Digging is done with the forelimbs; the muscles that power the stroke (trapezius, rhomboids, the scapular group, triceps) anchor on the shoulder blade and spine, so they bulge over the withers. |
| Broad forefoot that lands on its pads; claws lifted clear in stance | The claws are kept sharp by not walking on them. At push-off it pivots on the claw tips, which grip in mud. |
| Long, tapering snout ending in a flat cartilage disc, with slit nostrils | Rooting in leaf litter and silt, like a pig's rhinarium. Slit nostrils can close against mud. |
| Small eyes set high and back, under a heavy brow, in a dark mask; horizontally oval pupils | Lets it watch the bank with its nose in the ground. The mask cuts glare off water, and the pupil shape suits a prey animal scanning the horizon. |
| Small round ears | They fold flat while digging and lose little heat. |
| Low, deep chest and a hanging gut | A large fermenting gut for roots and rhizomes. The belly moves on its own bone and lags the stride. |
| Heavy, muscular tail | Used as a prop when it rears to dig into a bank. |
| Hindquarters with broken pale bars; dark lower legs, mud on the feet and claws | Disruptive colouring for dappled light under the canopy. The muddy feet are where it works. |

## The walk

This is a slow **lateral-sequence four-beat walk** (left hind, left fore, right hind, right fore),
with a duty factor of 0.66, a 1.0 s cycle and a 0.62 m stride (0.62 m/s, Froude number about 0.09).
That suits a heavy, short-legged animal that spends its day foraging.

- Every frame is solved analytically. Body motion comes first: inverted-pendulum bob over each
  pair of legs, pelvis and chest roll and yaw, lateral sway, and a surge after each push-off.
  Next come the world-space foot paths, then two-bone IK for the upper limb.
- Planted feet are fixed in world space for their whole stance. Feet roll off over the claw
  tips at the end of stance.
- The shoulder blades swing with the forelimbs and rise under load, so the hump rolls.
- The neck partly stabilises the head against the shoulders and nods with each forefoot impact.
  It lags by a few frames, and the tail carries a follow-through wave.
- The scene runs from frame 1 to 300 (10 s at 30 fps), which is exactly 10 cycles. The in-place
  motion loops perfectly, and the root moves forward 6.2 m.

## Build

`./build` runs `blender --background --factory-startup --python make.py`. From an empty file it
does the following:

1. Builds the body as a signed-distance field of 111 smooth-unioned muscle masses,
   bones and features (numpy). Surface nets mesh it at 5 mm, and the vertices are projected
   onto the isosurface and relaxed. The result is one closed quad mesh of about 134k vertices,
   with the eyeballs joined in.
2. Builds the armature (37 bones, with `foot_fl`, `foot_fr`, `foot_hl`, `foot_hr`) and the skin
   weights. Each flesh primitive belongs to a body part. Weights within a part follow bone
   proximity, and within the trunk, neck and tail they follow the body axis. Each bone has a
   reach limit, the weights are smoothed over the surface, and each vertex keeps at most four
   influences. A dropped influence is merged into its nearest kept ancestor.
3. Keys every bone on every frame (linear interpolation).
4. Makes the procedural materials (no image files): coat colour from painted vertex
   attributes, noise mottling and hair streaks, sheen, subsurface for the still only, a wet
   nose disc, dark keratin claws, and an eye with iris, pupil and a wet coat layer. It also
   makes the riverbank set and footprints that appear as each foot lands.
5. Writes `creature.blend`, `creature.glb` (skinned mesh plus the 300-frame walk; the coat is
   baked to vertex colours because glTF cannot carry node textures), `still.png` (1600×1200)
   and `walk.mp4`. The film is 1280×720 at 30 fps for 10 s: side camera for the first 5 s,
   three-quarter camera for the last 5 s. It is rendered by two Blender worker processes.
   If the GPU is slow they reduce samples so the build stays under 30 minutes.

`check.py` is a QA script (`blender -b creature.blend --python check.py`). It reports
foot slide while planted and edge stretch over the walk.

Last measured on this build machine:

- **Foot slide while planted:** at most 0.6 mm for every foot bone, head and tail.
- **Build time:** 6.5–9 minutes on a shared RTX 4090.

## Honest status / known limits

- The coat is shading only (sheen, hair-streak bump and colour). There are no hair curves.
- The eyelids are part of the skin and do not blink. The jaw only moves a little.
- The skinning is linear-blend, with no corrective shapes or helper bones.
  - **Rest pose:** the skin does not intersect itself (3 tiny face pairs at the eyelids).
  - **Peak swing:** about 350 of roughly 270k face pairs intersect at the deepest elbow, knee
    and stifle flexion. These are small pinches behind the elbow and knee and where the stifle
    meets the belly.
  - **Compression:** a few edges at the hip and shoulder compress strongly at the extremes of
    the stride. It looks like skin folding and reads smoothly in the renders.
- Render times depend on how busy the shared GPU is. On a slow GPU the film's sample count
  drops automatically, so it may be noisier.
