# VENT — Abyssal Defense

Theme: Deep-sea hydrothermal vent at 3000m. Defend the vent from abyssal horrors. No medieval, no space.

## How to play
- Click Start. Place towers on pale reef plates (glowing squares). 
- Hotkeys 1-6 pick towers, Space pause, N next wave, Z undo, X sell, U upgrade.
- Pause and build, 1×/2×/4× speeds.
- Watch synergy: Kelp slow + Puffer AoE / Mantis pierce shreds armor / Angler chains stun groups / Urchin DoT kills bosses.

## Towers (6)
- **Anemone** cheap rapid; upgrades: poison or double-shot
- **Mantis** sniper armor-ignore; pierce or reveal-stealth
- **Puffer** AoE blast; bigger blast or double fire
- **Kelp** slow; stun or vulnerable aura (+40% dmg)
- **Angler** chain lightning; 6-chain or stun
- **Urchin** poison DoT; slow+amp or AoE cloud

## Enemies (8+)
Minnow, Shellcrab (armor), Jelly (splits), Eel (dodge), Leviathan (regen boss), Swarm (6-pack), Phantom (stealth), Bulwark (shield), Siphon (healer).

## Balance
- Spamming only Anemone loses ~wave 11 (fails to pierce armor/shield/stealth).
- Mixed build with upgrades wins seed 1 with ~20 lives left.
- Try removing Kelp — swarms overwhelm. Try no Mantis — armor blocks you.

## What to try first
1. Build Anemone×2 → Kelp → Puffer. Watch Puffer clear swarms.
2. Add Mantis with Perch upgrade to see stealth Phantoms.
3. Pause on wave 15, sell/upgrade, hear sounds tell you leaks vs kills.

## Film
Open `/?film=1` — autoplay win run starts immediately with sound (WebAudio).

## Unfinished
- No save/load, no level editor, single map.
- Visual effects are canvas-only (no sprites).

## Files
- `index.html` — entire game (offline, no CDNs)
- `win.json` / `lazy.json` — scripts for `window.__td.play(seed, orders)`
