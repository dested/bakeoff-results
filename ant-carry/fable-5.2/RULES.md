# The rules the ants follow

180 ants carry a T through two slits. No ant knows the plan, and neither does the program. This file lists everything an ant can sense, everything it remembers, every rule it follows, and how ten seeds went.

**Result: ten of ten seeds got the load through both slits. None failed.** Details are at the end.

## Where to check this in the code

| File | What it does |
|---|---|
| `src/sim/brain.ts` | Every decision an ant makes. It imports only arithmetic and the random generator. |
| `src/sim/world.ts` | Measures what each ant can feel, asks it to decide, and turns the answer into a force. |
| `src/sim/body.ts` | The load as a rigid body: mass, friction, wall contacts. |
| `src/sim/room.ts` | The room, the T and the scent. |
| `src/sim/referee.ts` | Counts cleared slits for the screen. The world and the ants never import it. |

`world.ts` has to know where the load and walls are, because it is the physics. What matters is what it passes on: only the two small sets of senses below, always measured from the ant's own body.

## What an ant can sense

All directions are relative to the ant's own body (ahead, left). It has no compass. An ant is 0.3 cm long.

**While holding the load**

| Input | Meaning | Reach |
|---|---|---|
| `moveF`, `moveL` | Its own movement as the load drags it along | its grip |
| `turn` | How fast it is being turned | its own body |
| `bend` | How far its tail is swung from straight out of the load | its own body |
| `smellL`, `smellR`, `smellC` | Scent at the left antenna, right antenna and head, each with about 1% random error | 0.3 cm |

**While walking**

| Input | Meaning | Reach |
|---|---|---|
| `wallF`, `wallL`, `wallR` | Distance to a wall along three feelers | 0.6 cm (2 body lengths) |
| `load`, `loadF`, `loadL` | Whether the load's edge is near, and which way | 0.9 cm (3 body lengths) |
| `spot` | Whether there is room to bite right here | 0.2 cm |
| `smellL`, `smellR`, `smellC` | Scent, as above. Only its strength is used (rule 9). | 0.3 cm |

**The scent** falls off with straight-line distance from the nest door and ignores walls. Across one ant's head it changes by about 2%, against 1% error, so a single reading points roughly the right way: half are within 21°, one in five is more than 44° off.

An ant is never given its position, the load's position or angle, the walls' layout, the slits, the exit, progress so far, or what any other ant wants.

## What an ant remembers

- The direction it wants to go.
- How **sure** it is of that direction, from 0 to 1.
- Its **doubt**, from 0 to 1, and how many seconds of useless straining it will take this time.
- How it has been moving over the last half second.
- Three countdowns: to the next scent test, to tiring, and to being willing to bite again.
- While walking, its current habit of veering left or right.

## The rules

Ants decide 20 times a second. Times marked "about" are random with that average.

**Holding the load**

1. **Test the scent.** On biting, and then about every 16 s, an ant compares its three scent readings, wants to go the way the scent climbs, and is completely sure.
2. **Follow.** Sureness fades over about 3 s. The less sure an ant is, the faster it comes to want whatever way it feels itself being moved. Its wanted direction also drifts a little at random.
3. **Doubt.** If it is not moving the way it wants (less than 0.07 cm/s), doubt builds. After 1.5 to 4.5 s it gives up on that direction. Usually it turns its want roughly backward, with a wide random spread (about 50°), and is sure again. One time in eight it lets go instead.
4. **Tire.** It lets go after about 26 s.
5. **Pull or lift.** An ant can only pull tail-first, away from the load. If its want lies on the open side (within 89° of straight out), it swings its tail toward it, up to 77°, and pulls along its body. If the load is in the way of where it wants to go, it lifts.

**Walking**

6. **Search.** Walk at 2.6 cm/s, veering at random.
7. **Feel along walls.** Turn away from whichever feeler touches, and slow down when one is dead ahead.
8. **Bite.** If the load's edge is near, turn to it and bite where there is room. After letting go, ignore the load for about 4 s.

**Both**

9. **Home.** When the scent is strong enough (within about 4.6 cm of the nest door), let go, stop biting, and sometimes walk in. Ants inside come out again after a while.

### What their bodies do, without deciding

- Each pulling ant applies one unit of force at its grip, along its body. The force fades as the load approaches 1.6 cm/s.
- Each lifting ant takes weight off the floor. Friction falls from 9 units toward 2.5 as more ants lift, so one or two ants cannot shift the load.
- A holding ant's tail bends around a wall. With no room left, it is squeezed off.
- Walking ants cannot pass through walls. They can climb over the load, and they keep slightly apart.

## The load

- It is a rigid T, 6.5 cm long with a 4 cm crossbar, 1 cm thick. The slits are 3.2 cm wide and the walls 4.7 cm apart.
- It has mass and a moment of inertia. The only calls that add force to it are the pulling ants'.
- Contacts are solved against the exact shapes. Every step ends with an overlap test, and a step that would end inside a wall is cut short. In the ten runs below it never came closer than 0.0038 cm, and it never overlapped.
- With no ants it does not move at all.

## Why it works

The way through needs three things: get one end in, back out when the crossbar jams, and go in again at another angle. The rules make the crowd do that without anyone intending it.

- **Jam.** Everyone smells the nest and pulls. The stem goes through both slits, the crossbar hits the first wall, and nothing moves.
- **Hesitate.** Doubt grows at a different rate in every ant. They turn one by one, the pulls stop adding up, and the load shivers.
- **Back out.** The load slips a little one way. Unsure ants feel that and follow, which makes it move more. Now the whole crowd is backing up.
- **Try again.** Scent tests slowly turn them back toward the nest. By then the load has swung, and it arrives at a new angle.

## Results

### Ten seeds

180 ants, seeds 1 to 10, given up to one simulated hour. Repeat it with `npm run seeds`. The same seeds give the same times in the browser.

| Seed | First slit cleared | Both cleared | Slipped back into slit 1 |
|---:|---:|---:|---:|
| 1 | 510 s | **566 s** | 1 |
| 2 | 78 s | **106 s** | 0 |
| 3 | 60 s | **81 s** | 0 |
| 4 | 532 s | **748 s** | 7 |
| 5 | 43 s | **67 s** | 0 |
| 6 | 87 s | **114 s** | 0 |
| 7 | 317 s | **392 s** | 1 |
| 8 | 200 s | **221 s** | 0 |
| 9 | 42 s | **66 s** | 0 |
| 10 | 26 s | **96 s** | 1 |

**Through: 10 of 10. Failed: none.** The slowest was seed 4, at twelve and a half minutes. It cleared the first slit and slid back into it seven times.

### More seeds

Seeds 1 to 150 at 180 ants: 150 of 150 through. Half took two and a half minutes or less. The slowest took just under 15.

### Fewer or more ants

Twenty seeds each, up to one hour. This is where it fails.

| Ants | Through | Typical (median) |
|---:|---:|---:|
| 40 | **0 of 20** | never: too few to overcome friction and turn the load |
| 60 | **19 of 20** | 11 min |
| 80 | 20 of 20 | 3.7 min |
| 120 | 20 of 20 | 2.9 min |
| 300 | 20 of 20 | 3.2 min |
| 500 | 20 of 20 | 3.3 min |

### Taking rules away

180 ants, twenty seeds each, up to one hour.

| Change | Through | Typical (median) |
|---|---:|---:|
| Follow only the scent (test it every second) | **0 of 20** | stuck for good |
| Never follow the load's movement | 19 of 20 | 9 min |
| Never test the scent again after biting | 20 of 20 | 4.8 min |
| Never doubt | 20 of 20 | 3.5 min |

The first row is the important one: the scent alone always gets the load stuck. The last row surprised me. Doubt makes the crowd quicker and gives it its hesitation, but fresh ants and random drift can do the job without it.

## How the numbers were chosen

By trial. I ran batches of seeds from 100 up, changed one number at a time, and kept values that got through reliably. They are the same for every ant and every seed. Seeds 1 to 10 were run repeatedly during development, so they are not a blind test. The 150-seed run is the better evidence.

The room was checked once for being solvable, with a separate throwaway script that tested which poses of the T connect. It also showed which slit widths are too tight. That script is not in this folder, and nothing from it reaches the simulation except the room's dimensions.

## What is simpler than real ants

- Ants do not lay scent trails or signal each other, except through the load.
- Every ant has the same strength and the same numbers. Only chance makes them differ.
- Ants walk over the load freely and do not weigh it down.
- The motion is flat: the load never tips or lifts off at one end.
