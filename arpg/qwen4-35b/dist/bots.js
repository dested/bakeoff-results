#!/usr/bin/env node

// src/bots/index.ts
import WebSocket from "ws";

// src/shared/config.ts
var SKILLS = [
  // ---------------- WARDEN ----------------
  {
    id: "w_bash",
    cls: "warden",
    name: "Shield Bash",
    level: 1,
    cd: 5,
    mana: 8,
    range: 2.6,
    kind: "melee",
    dmg: 12,
    scale: 2.2,
    fx: "bash",
    sfx: "bash",
    desc: "Slam the shield forward: damage in a short cone and a 1.2s stun.",
    status: { kind: "stun", dur: 1.2, power: 1 }
  },
  {
    id: "w_cleave",
    cls: "warden",
    name: "Cleave",
    level: 2,
    cd: 7,
    mana: 12,
    range: 3,
    cone: 1.9,
    kind: "melee",
    dmg: 16,
    scale: 2.8,
    fx: "cleave",
    sfx: "swing",
    desc: "A wide sweep that hits everything in front of you."
  },
  {
    id: "w_slam",
    cls: "warden",
    name: "Ground Slam",
    level: 4,
    cd: 12,
    mana: 20,
    range: 0,
    radius: 5,
    kind: "aoe",
    aoeSelf: true,
    dmg: 26,
    scale: 3.4,
    cast: 0.5,
    fx: "slam",
    sfx: "slam",
    desc: "Leap and crush the ground: heavy damage in a circle and a knockback.",
    status: { kind: "knock", dur: 0.4, power: 9 }
  },
  {
    id: "w_bulwark",
    cls: "warden",
    name: "Bulwark",
    level: 6,
    cd: 22,
    mana: 18,
    range: 0,
    kind: "buff",
    self: true,
    dmg: 0,
    scale: 0,
    fx: "bulwark",
    sfx: "buff",
    desc: "Raise the tower shield: 45% damage reduction and +15 armor for 8s.",
    buff: { stat: "dr", pct: 0.45, dur: 8 },
    status: { kind: "shred", dur: 8, power: 15 }
  },
  {
    id: "w_rally",
    cls: "warden",
    name: "Rally",
    level: 8,
    cd: 30,
    mana: 25,
    range: 9,
    kind: "heal",
    dmg: 0,
    scale: 0,
    healPct: 0.28,
    fx: "rally",
    sfx: "heal",
    desc: "Belt out a challenge: heals you and everyone nearby for 28% of their health."
  },
  {
    id: "w_verdict",
    cls: "warden",
    name: "Verdict",
    level: 10,
    cd: 45,
    mana: 35,
    range: 3.2,
    kind: "melee",
    dmg: 60,
    scale: 6,
    fx: "verdict",
    sfx: "verdict",
    desc: "One enormous overhead blow. Deals 60% more damage to targets below half health.",
    status: { kind: "stun", dur: 1.6, power: 1 }
  },
  // ---------------- EMBERWRIGHT ----------------
  {
    id: "e_bolt",
    cls: "emberwright",
    name: "Firebolt",
    level: 1,
    cd: 2.2,
    mana: 7,
    range: 14,
    kind: "proj",
    dmg: 15,
    scale: 2.6,
    fx: "firebolt",
    sfx: "firebolt",
    desc: "A searing bolt that leaves burning ground where it lands.",
    proj: { speed: 17, life: 1.2 },
    status: { kind: "burn", dur: 3, power: 4 }
  },
  {
    id: "e_flame",
    cls: "emberwright",
    name: "Ashen Cone",
    level: 2,
    cd: 8,
    mana: 18,
    range: 8,
    cone: 0.9,
    kind: "aoe",
    dmg: 9,
    scale: 1.5,
    hits: 5,
    fx: "cone",
    sfx: "flame",
    desc: "Breathe a cone of flame: five ticks of burning damage.",
    status: { kind: "burn", dur: 4, power: 5 }
  },
  {
    id: "e_nova",
    cls: "emberwright",
    name: "Frost Nova",
    level: 4,
    cd: 14,
    mana: 22,
    range: 0,
    radius: 5.5,
    kind: "aoe",
    aoeSelf: true,
    dmg: 20,
    scale: 2.6,
    fx: "nova",
    sfx: "nova",
    desc: "A ring of cold that damages and roots everything around you.",
    status: { kind: "root", dur: 2.2, power: 1 }
  },
  {
    id: "e_meteor",
    cls: "emberwright",
    name: "Meteor",
    level: 6,
    cd: 20,
    mana: 34,
    range: 13,
    radius: 4.2,
    kind: "aoe",
    dmg: 55,
    scale: 5.2,
    cast: 0.9,
    fx: "meteor",
    sfx: "meteor",
    desc: "Call down a burning stone. Huge damage where it lands.",
    status: { kind: "burn", dur: 5, power: 9 }
  },
  {
    id: "e_chain",
    cls: "emberwright",
    name: "Chain Lightning",
    level: 8,
    cd: 11,
    mana: 26,
    range: 12,
    kind: "proj",
    dmg: 22,
    scale: 3,
    fx: "chain",
    sfx: "chain",
    proj: { speed: 30, pierce: 4, life: 0.8 },
    desc: "A bolt that arcs through up to four enemies."
  },
  {
    id: "e_ward",
    cls: "emberwright",
    name: "Ember Ward",
    level: 10,
    cd: 28,
    mana: 30,
    range: 0,
    kind: "buff",
    self: true,
    dmg: 0,
    scale: 0,
    fx: "ward",
    sfx: "buff",
    desc: "Wrap yourself in flame: reflects damage and burns attackers for 10s.",
    buff: { stat: "thorns", pct: 0.35, dur: 10 },
    status: { kind: "burn", dur: 10, power: 6 }
  },
  // ---------------- NIGHTBLADE ----------------
  {
    id: "n_strike",
    cls: "nightblade",
    name: "Shadow Strike",
    level: 1,
    cd: 4,
    mana: 8,
    range: 9,
    kind: "dash",
    dmg: 18,
    scale: 2.4,
    fx: "strike",
    sfx: "strike",
    dashDist: 7,
    desc: "Fade into shadow and reappear behind your target, cutting as you arrive."
  },
  {
    id: "n_fan",
    cls: "nightblade",
    name: "Fan of Knives",
    level: 2,
    cd: 8,
    mana: 16,
    range: 0,
    radius: 4,
    kind: "aoe",
    aoeSelf: true,
    dmg: 13,
    scale: 2,
    fx: "fan",
    sfx: "knives",
    desc: "Throw blades in every direction at once."
  },
  {
    id: "n_poison",
    cls: "nightblade",
    name: "Creeping Rot",
    level: 4,
    cd: 10,
    mana: 14,
    range: 3,
    kind: "melee",
    dmg: 8,
    scale: 1.2,
    fx: "poison",
    sfx: "poison",
    desc: "Cut for little, then let the poison do the work.",
    dot: { dps: 9, dur: 8 },
    status: { kind: "poison", dur: 8, power: 1 }
  },
  {
    id: "n_veil",
    cls: "nightblade",
    name: "Smoke Veil",
    level: 6,
    cd: 24,
    mana: 20,
    range: 0,
    kind: "buff",
    self: true,
    dmg: 0,
    scale: 0,
    fx: "veil",
    sfx: "veil",
    desc: "Step into smoke: 50% evasion and +30% move speed for 6s.",
    buff: { stat: "evasion", pct: 0.5, dur: 6 },
    status: { kind: "slow", dur: 6, power: 0 }
  },
  {
    id: "n_mark",
    cls: "nightblade",
    name: "Marked for Death",
    level: 8,
    cd: 26,
    mana: 22,
    range: 12,
    kind: "melee",
    dmg: 20,
    scale: 2.2,
    fx: "mark",
    sfx: "mark",
    desc: "Mark a target: it takes 25% more damage from everyone for 10s.",
    status: { kind: "shred", dur: 10, power: 25 }
  },
  {
    id: "n_execute",
    cls: "nightblade",
    name: "Thousand Cuts",
    level: 10,
    cd: 40,
    mana: 32,
    range: 3.4,
    kind: "melee",
    dmg: 11,
    scale: 1.6,
    hits: 8,
    fx: "execute",
    sfx: "execute",
    desc: "Eight blindingly fast cuts. Each one crits if the target is below 30% health."
  }
];
var SKILL_MAP = Object.fromEntries(SKILLS.map((s) => [s.id, s]));
var BOONS = [
  { id: "b_w_power", cls: "warden", name: "Oathbreaker", desc: "+14% weapon damage, -6% max health", mods: { dmgPct: 0.14, hpPct: -0.06 } },
  { id: "b_w_stone", cls: "warden", name: "Stonehide", desc: "+18% max health, +6 armor", mods: { hpPct: 0.18, armorFlat: 6 } },
  { id: "b_w_tempo", cls: "warden", name: "Iron Tempo", desc: "+12% attack speed, +5% crit", mods: { atkSpeedPct: 0.12, critPct: 0.05 } },
  { id: "b_w_jugg", cls: "warden", name: "Juggernaut", desc: "+10% damage reduction, +8% move speed", mods: { dr: 0.1, moveSpeedPct: 0.08 } },
  { id: "b_e_pyre", cls: "emberwright", name: "Pyre", desc: "+20% fire damage, +8% crit damage", mods: { firePct: 0.2, critDmg: 0.25 } },
  { id: "b_e_well", cls: "emberwright", name: "Deep Well", desc: "+25% mana, +8% cooldown reduction", mods: { mpPct: 0.25, cdrPct: 0.08 } },
  { id: "b_e_soul", cls: "emberwright", name: "Soulfeed", desc: "+5% life steal, +10% damage", mods: { lifeSteal: 0.05, dmgPct: 0.1 } },
  { id: "b_e_wind", cls: "emberwright", name: "Cinder Step", desc: "+12% move speed, +10% cast speed", mods: { moveSpeedPct: 0.12, cdrPct: 0.05 } },
  { id: "b_n_venom", cls: "nightblade", name: "Creeping Venom", desc: "+18% shadow damage, poison lasts 3s longer", mods: { shadowPct: 0.18 } },
  { id: "b_n_edge", cls: "nightblade", name: "Whetted Edge", desc: "+12% attack speed, +8% crit", mods: { atkSpeedPct: 0.12, critPct: 0.08 } },
  { id: "b_n_shade", cls: "nightblade", name: "Second Shade", desc: "+15% evasion chance, +8% max health", mods: { evasion: 0.08, hpPct: 0.15 } },
  { id: "b_n_hunt", cls: "nightblade", name: "The Hunt", desc: "+14% damage, +15% experience", mods: { dmgPct: 0.14, xpPct: 0.15 } },
  { id: "b_any_ward", cls: "any", name: "Ashen Ward", desc: "+8% damage reduction, +4 armor", mods: { dr: 0.08, armorFlat: 4 } },
  { id: "b_any_greed", cls: "any", name: "Gravedigger", desc: "+20% gold, +10% experience", mods: { goldPct: 0.2, xpPct: 0.1 } },
  { id: "b_any_vit", cls: "any", name: "Deep Breath", desc: "+12% max health, +2 health per second", mods: { hpPct: 0.12, regen: 2 } }
];
var BOON_MAP = Object.fromEntries(BOONS.map((b) => [b.id, b]));
var MONSTERS = [
  // --- Ashen Fields ---
  {
    id: "husk",
    name: "Rustling Husk",
    area: "fields",
    level: 1,
    hp: 42,
    dmg: 6,
    speed: 2.6,
    armor: 0,
    aggro: 6,
    atkRange: 1.5,
    atkCd: 1.6,
    xp: 9,
    kind: "melee",
    packChance: 0.45,
    packSize: 3,
    scale: 1,
    color: "#8a7f6a",
    color2: "#4a4438",
    fx: "claw",
    sfx: "growl",
    desc: "A walking bundle of old clothes and older teeth.",
    drops: { gold: [1, 4], itemChance: 0.1, potionChance: 0.1 }
  },
  {
    id: "crawler",
    name: "Thorn Crawler",
    area: "fields",
    level: 2,
    hp: 30,
    dmg: 5,
    speed: 4.4,
    armor: 0,
    aggro: 7,
    atkRange: 1.3,
    atkCd: 1,
    xp: 10,
    kind: "swarm",
    packChance: 0.6,
    packSize: 5,
    scale: 0.7,
    color: "#5f7a3a",
    color2: "#2f3d1c",
    fx: "claw",
    sfx: "skitter",
    desc: "Fast, weak, and never alone.",
    drops: { gold: [1, 3], itemChance: 0.08, potionChance: 0.12 }
  },
  {
    id: "toad",
    name: "Bog Toad",
    area: "fields",
    level: 3,
    hp: 55,
    dmg: 8,
    speed: 2,
    armor: 2,
    aggro: 9,
    atkRange: 8,
    atkCd: 2.2,
    xp: 14,
    kind: "ranged",
    scale: 0.9,
    color: "#6b8f5e",
    color2: "#3b5230",
    fx: "spit",
    sfx: "spit",
    desc: "Spits acid from a distance. Keep moving.",
    drops: { gold: [2, 6], itemChance: 0.14, potionChance: 0.1 }
  },
  {
    id: "boar",
    name: "Ashen Boar",
    area: "fields",
    level: 4,
    hp: 90,
    dmg: 12,
    speed: 3.2,
    armor: 4,
    aggro: 7,
    atkRange: 1.6,
    atkCd: 2,
    xp: 20,
    kind: "charger",
    telegraph: 0.7,
    scale: 1.15,
    color: "#7a6248",
    color2: "#3d2f22",
    fx: "charge",
    sfx: "boar",
    desc: "Winds up, then charges in a straight line. Sidestep it.",
    drops: { gold: [3, 8], itemChance: 0.18, potionChance: 0.12 }
  },
  {
    id: "wolf",
    name: "Dire Wolf",
    area: "fields",
    level: 3,
    hp: 60,
    dmg: 9,
    speed: 4,
    armor: 1,
    aggro: 8,
    atkRange: 1.5,
    atkCd: 1.2,
    xp: 15,
    kind: "melee",
    packChance: 0.7,
    packSize: 4,
    scale: 1,
    color: "#9aa0a8",
    color2: "#4c5259",
    fx: "claw",
    sfx: "howl",
    desc: "Hunts in packs with a leader that buffs them.",
    drops: { gold: [2, 7], itemChance: 0.16, potionChance: 0.1 }
  },
  {
    id: "wolf_alpha",
    name: "Wolf Alpha",
    area: "fields",
    level: 6,
    hp: 220,
    dmg: 16,
    speed: 4.2,
    armor: 6,
    aggro: 10,
    atkRange: 1.8,
    atkCd: 1.3,
    xp: 70,
    kind: "melee",
    leader: true,
    scale: 1.5,
    color: "#d8dee6",
    color2: "#6a737d",
    fx: "claw",
    sfx: "howl",
    desc: "Pack leader. Nearby wolves hit harder while it lives.",
    drops: { gold: [12, 25], itemChance: 0.85, potionChance: 0.5 }
  },
  // --- Sunken Hollow ---
  {
    id: "sentry",
    name: "Bone Sentry",
    area: "hollow",
    level: 7,
    hp: 95,
    dmg: 13,
    speed: 2.2,
    armor: 6,
    aggro: 10,
    atkRange: 11,
    atkCd: 2,
    xp: 26,
    kind: "ranged",
    scale: 1.05,
    color: "#d9d2c2",
    color2: "#6d6656",
    fx: "arrow",
    sfx: "bow",
    desc: "Still guarding a wall that fell a hundred years ago.",
    drops: { gold: [5, 12], itemChance: 0.22, potionChance: 0.14 }
  },
  {
    id: "rot",
    name: "Grave Rot",
    area: "hollow",
    level: 8,
    hp: 180,
    dmg: 15,
    speed: 1.8,
    armor: 10,
    aggro: 6,
    atkRange: 1.7,
    atkCd: 2.2,
    xp: 34,
    kind: "melee",
    scale: 1.25,
    color: "#5c6b46",
    color2: "#2c3521",
    fx: "claw",
    sfx: "groan",
    desc: "Slow, heavily armoured, hits like a door.",
    drops: { gold: [6, 14], itemChance: 0.24, potionChance: 0.16 }
  },
  {
    id: "leech",
    name: "Cave Leech",
    area: "hollow",
    level: 8,
    hp: 70,
    dmg: 11,
    speed: 4.6,
    armor: 2,
    aggro: 9,
    atkRange: 1.3,
    atkCd: 0.9,
    xp: 28,
    kind: "melee",
    packChance: 0.5,
    packSize: 4,
    scale: 0.8,
    color: "#7d4a63",
    color2: "#3a2130",
    fx: "bite",
    sfx: "squish",
    desc: "Fast and drains life with every bite.",
    drops: { gold: [4, 10], itemChance: 0.2, potionChance: 0.2 }
  },
  {
    id: "wraith",
    name: "Hollow Wraith",
    area: "hollow",
    level: 10,
    hp: 120,
    dmg: 20,
    speed: 3.6,
    armor: 3,
    aggro: 11,
    atkRange: 6,
    atkCd: 1.8,
    xp: 46,
    kind: "caster",
    scale: 1.1,
    color: "#8fb6d9",
    color2: "#33506b",
    fx: "wraith",
    sfx: "wail",
    desc: "Phases through stone. Hard to hit, hurts a lot.",
    drops: { gold: [8, 18], itemChance: 0.3, potionChance: 0.18 }
  },
  {
    id: "crypt_warden",
    name: "Crypt Warden",
    area: "hollow",
    level: 12,
    hp: 420,
    dmg: 24,
    speed: 2.4,
    armor: 14,
    aggro: 9,
    atkRange: 2,
    atkCd: 1.9,
    xp: 130,
    kind: "melee",
    leader: true,
    telegraph: 0.6,
    scale: 1.6,
    color: "#b9a86a",
    color2: "#5a4f28",
    fx: "smash",
    sfx: "smash",
    desc: "Keeper of the deep crypt. Leads the sentries and shrugs off arrows.",
    drops: { gold: [30, 60], itemChance: 1, potionChance: 0.8 }
  },
  // --- Cinder Wastes ---
  {
    id: "wisp",
    name: "Ash Wisp",
    area: "wastes",
    level: 13,
    hp: 85,
    dmg: 16,
    speed: 5,
    armor: 0,
    aggro: 12,
    atkRange: 1.4,
    atkCd: 1.1,
    xp: 44,
    kind: "swarm",
    packChance: 0.55,
    packSize: 5,
    scale: 0.75,
    color: "#ffb35c",
    color2: "#a34b12",
    fx: "zap",
    sfx: "zap",
    desc: "Erratic, fast, explodes when it dies.",
    drops: { gold: [6, 14], itemChance: 0.24, potionChance: 0.14 }
  },
  {
    id: "golem",
    name: "Ember Golem",
    area: "wastes",
    level: 15,
    hp: 320,
    dmg: 26,
    speed: 1.9,
    armor: 20,
    aggro: 7,
    atkRange: 2,
    atkCd: 2.4,
    xp: 78,
    kind: "melee",
    scale: 1.5,
    color: "#8c4a2f",
    color2: "#3a1c10",
    fx: "smash",
    sfx: "golem",
    desc: "Walking slag. Very armoured - burn it or bleed it.",
    drops: { gold: [14, 30], itemChance: 0.34, potionChance: 0.2 }
  },
  {
    id: "brute",
    name: "Slag Brute",
    area: "wastes",
    level: 16,
    hp: 260,
    dmg: 30,
    speed: 3,
    armor: 10,
    aggro: 9,
    atkRange: 1.8,
    atkCd: 2,
    xp: 86,
    kind: "charger",
    telegraph: 0.8,
    scale: 1.45,
    color: "#a35a34",
    color2: "#4a2413",
    fx: "charge",
    sfx: "boar",
    desc: "Charges across the wastes. The wind-up is your warning.",
    drops: { gold: [12, 28], itemChance: 0.32, potionChance: 0.2 }
  },
  {
    id: "cinderbat",
    name: "Cinder Bat",
    area: "wastes",
    level: 14,
    hp: 60,
    dmg: 14,
    speed: 5.2,
    armor: 0,
    aggro: 10,
    atkRange: 1.2,
    atkCd: 0.8,
    xp: 38,
    kind: "swarm",
    packChance: 0.6,
    packSize: 6,
    scale: 0.6,
    color: "#c25a3c",
    color2: "#5c2415",
    fx: "bite",
    sfx: "screech",
    desc: "Swarm flier. Kite them or burn them.",
    drops: { gold: [5, 12], itemChance: 0.2, potionChance: 0.16 }
  },
  {
    id: "magma_hound",
    name: "Magma Hound",
    area: "wastes",
    level: 17,
    hp: 200,
    dmg: 28,
    speed: 4.4,
    armor: 8,
    aggro: 11,
    atkRange: 1.6,
    atkCd: 1.2,
    xp: 92,
    kind: "melee",
    packChance: 0.4,
    packSize: 3,
    scale: 1.2,
    color: "#e0662c",
    color2: "#6b2408",
    fx: "firebreath",
    sfx: "howl",
    desc: "Runs in packs and leaves fire where it runs.",
    drops: { gold: [12, 26], itemChance: 0.34, potionChance: 0.2 }
  },
  // --- Boss ---
  {
    id: "hollow_king",
    name: "The Hollow King",
    area: "throne",
    level: 20,
    hp: 5200,
    dmg: 42,
    speed: 3,
    armor: 18,
    aggro: 16,
    atkRange: 3,
    atkCd: 1.7,
    xp: 2200,
    kind: "boss",
    boss: true,
    phases: 3,
    scale: 2.6,
    color: "#c9b26a",
    color2: "#2a2438",
    fx: "royal",
    sfx: "king",
    desc: "He remembers every group that ever tried him.",
    telegraph: 0.9,
    drops: { gold: [400, 900], itemChance: 1, potionChance: 1 }
  },
  {
    id: "king_guard",
    name: "Hollow Guard",
    area: "throne",
    level: 18,
    hp: 300,
    dmg: 30,
    speed: 3.2,
    armor: 12,
    aggro: 12,
    atkRange: 1.8,
    atkCd: 1.4,
    xp: 120,
    kind: "melee",
    scale: 1.3,
    color: "#a89a63",
    color2: "#3b3423",
    fx: "smash",
    sfx: "groan",
    desc: "Summoned by the King in his third phase.",
    drops: { gold: [10, 24], itemChance: 0.4, potionChance: 0.3 }
  }
];
var MONSTER_MAP = Object.fromEntries(MONSTERS.map((m) => [m.id, m]));
var AREAS = {
  town: {
    id: "town",
    name: "Emberhold",
    sub: "the last town before the ash",
    minLevel: 0,
    w: 46,
    h: 46,
    ground: "#4a4034",
    ground2: "#5c5040",
    fog: "#1a1410",
    light: "#ffcf9a",
    ambient: "#2a2018",
    props: [
      { type: "house", count: 14 },
      { type: "lamp", count: 10 },
      { type: "tree", count: 16 },
      { type: "well", count: 2 },
      { type: "banner", count: 8 },
      { type: "crate", count: 20 },
      { type: "barrel", count: 16 },
      { type: "rock", count: 10 },
      { type: "grass", count: 60 }
    ],
    spawns: [],
    portals: [{ id: "gate", to: "fields", x: 0, y: 20, label: "North Gate" }]
  },
  fields: {
    id: "fields",
    name: "Ashen Fields",
    sub: "where the road gives up",
    minLevel: 1,
    w: 90,
    h: 90,
    ground: "#4d4a33",
    ground2: "#5e5a3c",
    fog: "#221f16",
    light: "#e8c98a",
    ambient: "#2b2a1c",
    props: [
      { type: "tree", count: 40 },
      { type: "rock", count: 40 },
      { type: "grass", count: 220 },
      { type: "deadtree", count: 26 },
      { type: "ruin", count: 10 },
      { type: "bone", count: 24 }
    ],
    spawns: [
      { id: "husk", count: 14, x: 0, y: -14, r: 14 },
      { id: "crawler", count: 12, x: 18, y: -20, r: 14 },
      { id: "wolf", count: 8, x: -22, y: -24, r: 14 },
      { id: "toad", count: 8, x: 26, y: 8, r: 12 },
      { id: "boar", count: 7, x: -26, y: 10, r: 14 },
      { id: "wolf_alpha", count: 2, x: -22, y: -24, r: 10 }
    ],
    portals: [
      { id: "back", to: "town", x: 0, y: 42, label: "Emberhold" },
      { id: "toHollow", to: "hollow", x: 40, y: -36, label: "Sunken Hollow", level: 5 }
    ]
  },
  hollow: {
    id: "hollow",
    name: "Sunken Hollow",
    sub: "a crypt with the roof taken off",
    minLevel: 5,
    w: 90,
    h: 90,
    ground: "#3a3a42",
    ground2: "#484852",
    fog: "#14141a",
    light: "#9ab6d8",
    ambient: "#1b1c24",
    props: [
      { type: "pillar", count: 30 },
      { type: "ruin", count: 24 },
      { type: "bone", count: 60 },
      { type: "crystal", count: 26 },
      { type: "rock", count: 30 },
      { type: "grave", count: 20 }
    ],
    spawns: [
      { id: "sentry", count: 12, x: -18, y: -18, r: 16 },
      { id: "rot", count: 10, x: 20, y: -22, r: 16 },
      { id: "leech", count: 12, x: 0, y: 20, r: 18 },
      { id: "wraith", count: 8, x: -28, y: 14, r: 16 },
      { id: "crypt_warden", count: 2, x: 24, y: 24, r: 10 }
    ],
    portals: [
      { id: "back", to: "fields", x: -40, y: 36, label: "Ashen Fields" },
      { id: "toWastes", to: "wastes", x: 40, y: -38, label: "Cinder Wastes", level: 12 }
    ]
  },
  wastes: {
    id: "wastes",
    name: "Cinder Wastes",
    sub: "the ground still remembers burning",
    minLevel: 12,
    w: 96,
    h: 96,
    ground: "#4a2c22",
    ground2: "#5e382a",
    fog: "#1c0f0a",
    light: "#ff9a5c",
    ambient: "#2a140c",
    props: [
      { type: "deadtree", count: 24 },
      { type: "rock", count: 50 },
      { type: "lava", count: 22 },
      { type: "obelisk", count: 12 },
      { type: "bone", count: 30 },
      { type: "ember", count: 80 }
    ],
    spawns: [
      { id: "wisp", count: 14, x: -20, y: -20, r: 18 },
      { id: "cinderbat", count: 12, x: 22, y: -18, r: 16 },
      { id: "golem", count: 9, x: 0, y: 22, r: 16 },
      { id: "brute", count: 8, x: -28, y: 16, r: 16 },
      { id: "magma_hound", count: 8, x: 26, y: 24, r: 16 }
    ],
    portals: [
      { id: "back", to: "hollow", x: -42, y: 38, label: "Sunken Hollow" },
      { id: "throne", to: "throne", x: 44, y: -40, label: "The Hollow Throne", level: 18 }
    ]
  },
  throne: {
    id: "throne",
    name: "The Hollow Throne",
    sub: "he is still holding court",
    minLevel: 18,
    w: 60,
    h: 60,
    ground: "#2e2a33",
    ground2: "#3a3440",
    fog: "#0d0b12",
    light: "#d8c88a",
    ambient: "#191522",
    props: [
      { type: "pillar", count: 18 },
      { type: "throne", count: 1 },
      { type: "bone", count: 40 },
      { type: "crystal", count: 14 },
      { type: "brazier", count: 10 }
    ],
    spawns: [],
    boss: "hollow_king",
    portals: [{ id: "back", to: "wastes", x: -26, y: 26, label: "Cinder Wastes" }]
  }
};
var AFFIXES = [
  { stat: "dmgFlat", name: "Sharpened", min: 1, max: 3, perLevel: 0.55 },
  { stat: "dmgPct", name: "Keen", min: 4, max: 9, perLevel: 0.25 },
  { stat: "atkSpeedPct", name: "Swift", min: 4, max: 10, perLevel: 0.15 },
  { stat: "critPct", name: "Precise", min: 2, max: 6, perLevel: 0.12 },
  { stat: "critDmg", name: "Brutal", min: 8, max: 18, perLevel: 0.3 },
  { stat: "hpFlat", name: "Sturdy", min: 6, max: 16, perLevel: 1.6 },
  { stat: "hpPct", name: "Vigorous", min: 4, max: 9, perLevel: 0.2 },
  { stat: "armorFlat", name: "Plate", min: 2, max: 6, perLevel: 0.35 },
  { stat: "mpFlat", name: "Deep", min: 8, max: 20, perLevel: 1.1 },
  { stat: "moveSpeedPct", name: "Fleet", min: 3, max: 8, perLevel: 0.1 },
  { stat: "lifeSteal", name: "Vampiric", min: 1, max: 3, perLevel: 0.06 },
  { stat: "cdrPct", name: "Channeling", min: 3, max: 8, perLevel: 0.14 },
  { stat: "regen", name: "Mending", min: 1, max: 3, perLevel: 0.12 },
  { stat: "firePct", name: "Blazing", min: 4, max: 10, perLevel: 0.2 },
  { stat: "frostPct", name: "Frostborn", min: 4, max: 10, perLevel: 0.2 },
  { stat: "shadowPct", name: "Umbral", min: 4, max: 10, perLevel: 0.2 },
  { stat: "xpPct", name: "Learned", min: 3, max: 8, perLevel: 0.12 },
  { stat: "goldPct", name: "Greedy", min: 5, max: 14, perLevel: 0.2 },
  { stat: "thorns", name: "Barbed", min: 2, max: 6, perLevel: 0.25 }
];
var AFFIX_MAP = Object.fromEntries(AFFIXES.map((a) => [a.stat, a]));

// src/shared/util.ts
function mulberry32(seed) {
  let a = seed >>> 0;
  return function() {
    a |= 0;
    a = a + 1831565813 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
var pick = (arr, r) => arr[Math.floor(r() * arr.length)];
var SYL_A = ["Ash", "Cor", "Vel", "Mor", "Bran", "Sil", "Thorn", "Grim", "Hal", "Kor", "Ysol", "Dae", "Fen", "Rag", "Wen", "Ulf", "Bael", "Cae", "Dorn", "Ely"];
var SYL_B = ["va", "ren", "dor", "ith", "wyn", "mar", "sk", "lin", "gath", "zul", "beth", "ric", "ahn", "ora", "vel", "tus", "mir", "dal", "kesh", "vay"];
var SYL_C = ["", " the Ash", " Emberborn", " of Hollow", " Ninefingers", " the Quiet", " Duskwalker", " Cinderhand", " the Grey", " Two-Tones"];
function genName(r) {
  const n = pick(SYL_A, r) + pick(SYL_B, r);
  return r() < 0.18 ? n + pick(SYL_C, r) : n;
}

// src/bots/index.ts
function parseArgs() {
  const a = process.argv.slice(2);
  const get = (k, d) => {
    const i = a.indexOf(k);
    return i >= 0 && a[i + 1] ? a[i + 1] : d;
  };
  return {
    port: Number(get("--port", "8080")),
    count: Number(get("--count", "4")),
    seconds: Number(get("--seconds", "60")),
    host: get("--host", "127.0.0.1"),
    verbose: a.includes("--verbose")
  };
}
var CLS = ["warden", "emberwright", "nightblade"];
function send(ws, m) {
  try {
    ws.send(JSON.stringify(m));
  } catch {
  }
}
function makeBot(idx, args) {
  const rng = mulberry32(1e3 + idx * 77);
  return {
    ws: null,
    id: -1,
    name: genName(rng) + idx,
    cls: CLS[idx % 3],
    me: null,
    ents: /* @__PURE__ */ new Map(),
    kills: 0,
    loot: 0,
    deaths: 0,
    errors: 0,
    seq: 0,
    state: "join",
    target: null,
    lastMove: null,
    joined: false,
    died: false,
    respawnAt: 0,
    rng,
    skillT: 0,
    joinedAt: 0,
    lastSnapAt: 0,
    potionT: 0,
    potions: 0
  };
}
function connect(bot, args) {
  const url = `ws://${args.host}:${args.port}/ws`;
  let ws;
  try {
    ws = new WebSocket(url);
  } catch {
    bot.errors++;
    return;
  }
  bot.ws = ws;
  ws.on("open", () => {
    send(ws, { t: "hello", name: bot.name, cls: bot.cls });
  });
  ws.on("message", (raw) => {
    let m;
    try {
      m = JSON.parse(String(raw));
    } catch {
      bot.errors++;
      return;
    }
    onMsg(bot, m, args);
  });
  ws.on("error", () => {
    bot.errors++;
  });
  ws.on("close", () => {
  });
}
function onMsg(bot, m, args) {
  switch (m.t) {
    case "welcome":
      bot.me = m.you;
      bot.id = m.you.id;
      bot.joined = true;
      bot.joinedAt = Date.now();
      bot.potions = m.you.potions ?? 0;
      send(bot.ws, { t: "move", x: bot.me.x ?? 0, y: (bot.me.y ?? 0) + 1, seq: ++bot.seq });
      break;
    case "snap": {
      bot.lastSnapAt = Date.now();
      for (const e of m.ents) bot.ents.set(e.i, e);
      if (bot.ents.size > 400) {
        const me = bot.ents.get(bot.id);
        for (const [k, v] of bot.ents) if (k !== bot.id && me && Math.hypot(v.x - me.x, v.y - me.y) > 60) bot.ents.delete(k);
      }
      for (const ev of m.ev) handleEvent(bot, ev, args);
      break;
    }
    case "err":
      break;
    case "chat":
      break;
    case "area":
      if (bot.me) {
        bot.me.area = m.id;
        bot.state = m.id === "town" ? "sell" : "fight";
      }
      break;
    case "you":
      if (bot.me) Object.assign(bot.me, m.you);
      break;
    default:
      break;
  }
}
function handleEvent(bot, ev, args) {
  if (ev.k === "die") {
    if (ev.by === bot.id) bot.kills++;
    if (ev.i === bot.id) {
      bot.deaths++;
      bot.died = true;
      bot.respawnAt = Date.now() + 8500;
    }
  } else if (ev.k === "loot" && ev.toId === bot.id) {
    if (ev.item) bot.loot++;
    if (ev.gold) bot.loot++;
    if (ev.potion) {
      bot.loot++;
      bot.potions += ev.potion;
    }
  } else if (ev.k === "gold" && ev.toId === bot.id) {
    bot.loot++;
  } else if (ev.k === "res" && ev.i === bot.id) {
    bot.died = false;
  } else if (ev.k === "resp") {
    bot.died = false;
  }
}
function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function tick(bot, args) {
  if (!bot.joined || !bot.me) return;
  const nowMs = Date.now();
  if (bot.died) {
    if (nowMs > bot.respawnAt) {
      send(bot.ws, { t: "respawn" });
      bot.died = false;
      bot.state = "toGate";
    }
    return;
  }
  const me = bot.ents.get(bot.id);
  if (!me) return;
  const area = bot.me.area;
  const hpFrac = me.h ?? 1;
  if (hpFrac < 0.55 && bot.potions > 0 && nowMs > bot.potionT) {
    send(bot.ws, { t: "potion" });
    bot.potionT = nowMs + 2e3;
    bot.potions--;
  }
  if (hpFrac < 0.22 && bot.state === "fight") {
    bot.state = "return";
    return;
  }
  if (bot.state === "toGate") {
    const gate = AREAS.town.portals[0];
    if (area !== "town") {
      bot.state = "fight";
      return;
    }
    moveToward(bot, gate.x, gate.y);
    if (dist(me, gate) < 2.2) {
      send(bot.ws, { t: "interact", kind: "portal", id: "gate" });
      bot.state = "fight";
    }
    return;
  }
  if (bot.state === "return") {
    if (area === "town") {
      bot.state = "sell";
      return;
    }
    const def = AREAS[area];
    const back = def?.portals.find((p) => p.to === "town" || p.to === "fields" || p.to === "hollow" || p.to === "wastes");
    if (back) {
      moveToward(bot, back.x, back.y);
      if (dist(me, back) < 2.2) send(bot.ws, { t: "interact", kind: "portal", id: back.id });
    } else moveToward(bot, 0, 0);
    return;
  }
  if (bot.state === "sell") {
    const uids = (bot.me.inv || []).map((i) => i.uid);
    if (uids.length) send(bot.ws, { t: "sell", uids });
    bot.state = "toGate";
    return;
  }
  if (bot.state === "fight") {
    if (area === "town") {
      bot.state = "toGate";
      return;
    }
    let drop = null;
    let dd = 1e9;
    for (const e of bot.ents.values()) {
      if (e.t !== "n") continue;
      if (e.c !== "drop_item" && e.c !== "drop_gold" && e.c !== "drop_potion") continue;
      const d = dist(me, e);
      if (d < dd) {
        dd = d;
        drop = e;
      }
    }
    if (drop && dd < 6) {
      moveToward(bot, drop.x, drop.y);
      if (dd < 2.4) {
        send(bot.ws, { t: "pickup", i: drop.i });
      }
      return;
    }
    const myLv = bot.me.level || 1;
    let best = null;
    let bd = 1e9;
    let alt = null;
    let ald = 1e9;
    for (const e of bot.ents.values()) {
      if (e.t !== "m" || e.h <= 0) continue;
      const d = dist(me, e);
      if ((e.l || 1) <= myLv + 1) {
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      if (d < ald) {
        ald = d;
        alt = e;
      }
    }
    if (!best) best = alt;
    if (!best) {
      const def = AREAS[area];
      let cx = 0, cy = 0, bd2 = 1e9;
      for (const s of def?.spawns || []) {
        const d = Math.hypot(s.x - me.x, s.y - me.y);
        if (d < bd2) {
          bd2 = d;
          cx = s.x;
          cy = s.y;
        }
      }
      moveToward(bot, cx + (bot.rng() * 2 - 1) * 4, cy + (bot.rng() * 2 - 1) * 4);
      return;
    }
    bot.target = best.i;
    const skill = pickSkill(bot);
    if (bd > 2.2) moveToward(bot, best.x, best.y);
    else {
      send(bot.ws, { t: "stop" });
      if (skill && nowMs > bot.skillT) {
        send(bot.ws, { t: "skill", id: skill, target: best.i, seq: ++bot.seq });
        bot.skillT = nowMs + 900;
      } else send(bot.ws, { t: "attack", target: best.i, seq: ++bot.seq });
    }
    if (bot.rng() < 2e-3 || (bot.me.gold || 0) > 400) {
      bot.state = "return";
    }
    return;
  }
  if (bot.state === "loot") {
    bot.state = "fight";
  }
}
function moveToward(bot, x, y) {
  const me = bot.ents.get(bot.id);
  if (!me) return;
  if (bot.lastMove && Math.hypot(bot.lastMove.x - x, bot.lastMove.y - y) < 0.4) return;
  bot.lastMove = { x, y };
  send(bot.ws, { t: "move", x, y, seq: ++bot.seq });
}
function pickSkill(bot) {
  const lv = bot.me.level || 1;
  const avail = SKILLS.filter((s) => s.cls === bot.cls && s.level <= lv);
  if (!avail.length) return null;
  return avail[Math.floor(bot.rng() * avail.length)].id;
}
async function main() {
  const args = parseArgs();
  console.error(`[bots] connecting ${args.count} bots to ${args.host}:${args.port} for ${args.seconds}s`);
  const bots = [];
  for (let i = 0; i < args.count; i++) {
    const b = makeBot(i, args);
    bots.push(b);
    connect(b, args);
  }
  const iv = setInterval(() => {
    for (const b of bots) {
      try {
        tick(b, args);
      } catch {
        b.errors++;
      }
    }
  }, 120);
  const start = Date.now();
  await new Promise((res) => setTimeout(res, args.seconds * 1e3));
  clearInterval(iv);
  for (const b of bots) {
    try {
      b.ws.close();
    } catch {
    }
  }
  await new Promise((res) => setTimeout(res, 300));
  const out = {
    joined: bots.filter((b) => b.joined).length,
    kills: bots.reduce((a, b) => a + b.kills, 0),
    loot: bots.reduce((a, b) => a + b.loot, 0),
    deaths: bots.reduce((a, b) => a + b.deaths, 0),
    errors: bots.reduce((a, b) => a + b.errors, 0)
  };
  console.log(JSON.stringify(out));
  process.exit(0);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
