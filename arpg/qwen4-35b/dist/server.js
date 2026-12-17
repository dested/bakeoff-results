#!/usr/bin/env node

// src/server/index.ts
import http from "node:http";
import fs2 from "node:fs";
import path2 from "node:path";
import { WebSocketServer } from "ws";

// src/shared/config.ts
var CLASSES = {
  warden: {
    id: "warden",
    name: "Warden",
    title: "the Bulwark of Emberhold",
    blurb: "Steel and oath. Stands in the way, hits like a falling gate, and keeps others alive.",
    color: "#c8a24a",
    color2: "#7d8794",
    hp: 160,
    mp: 60,
    armor: 14,
    dmg: [9, 14],
    atkSpeed: 1.15,
    moveSpeed: 5.2,
    crit: 0.05,
    critMult: 2,
    hpPerLevel: 26,
    mpPerLevel: 5,
    armorPerLevel: 2.4,
    dmgPerLevel: 1.7,
    weapon: "sword",
    spawn: { x: 0, y: 6 }
  },
  emberwright: {
    id: "emberwright",
    name: "Emberwright",
    title: "keeper of the last flame",
    blurb: "Fire given a shape. Burns from across the room and turns the ground into a weapon.",
    color: "#ff7a33",
    color2: "#ffd166",
    hp: 110,
    mp: 140,
    armor: 5,
    dmg: [12, 17],
    atkSpeed: 0.95,
    moveSpeed: 5,
    crit: 0.06,
    critMult: 2.1,
    hpPerLevel: 15,
    mpPerLevel: 14,
    armorPerLevel: 1,
    dmgPerLevel: 2.2,
    weapon: "staff",
    spawn: { x: 3, y: 6 }
  },
  nightblade: {
    id: "nightblade",
    name: "Nightblade",
    title: "the quiet between heartbeats",
    blurb: "Fast, dirty, and gone before the echo. Poisons what it cuts and vanishes into ash.",
    color: "#9d6bff",
    color2: "#3ef0c0",
    hp: 125,
    mp: 90,
    armor: 8,
    dmg: [8, 12],
    atkSpeed: 1.6,
    moveSpeed: 5.8,
    crit: 0.14,
    critMult: 2.2,
    hpPerLevel: 19,
    mpPerLevel: 8,
    armorPerLevel: 1.5,
    dmgPerLevel: 1.5,
    weapon: "dagger",
    spawn: { x: -3, y: 6 }
  }
};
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
var EMPTY_MODS = {
  dmgPct: 0,
  hpPct: 0,
  armorFlat: 0,
  atkSpeedPct: 0,
  moveSpeedPct: 0,
  critPct: 0,
  critDmg: 0,
  cdrPct: 0,
  lifeSteal: 0,
  regen: 0,
  mpPct: 0,
  firePct: 0,
  shadowPct: 0,
  frostPct: 0,
  xpPct: 0,
  goldPct: 0,
  dr: 0,
  thorns: 0,
  evasion: 0
};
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
var RARITY = {
  common: { name: "Common", color: "#c9c9c9", affixes: 1, mult: 1, weight: 46 },
  uncommon: { name: "Uncommon", color: "#5ad46a", affixes: 2, mult: 1.25, weight: 30 },
  rare: { name: "Rare", color: "#4aa8ff", affixes: 3, mult: 1.6, weight: 16 },
  epic: { name: "Epic", color: "#c07bff", affixes: 4, mult: 2.1, weight: 6.5 },
  legendary: { name: "Legendary", color: "#ff9a2e", affixes: 5, mult: 2.9, weight: 1.5 }
};
var SLOTS = ["weapon", "offhand", "helm", "chest", "boots", "ring", "amulet"];
var BASES = [
  // weapons
  { slot: "weapon", name: "Rusted Sword", weapon: "sword", armor: 0, dmg: [6, 10], atk: 1.1, level: 1 },
  { slot: "weapon", name: "Ashwood Staff", weapon: "staff", armor: 0, dmg: [8, 12], atk: 0.95, level: 1 },
  { slot: "weapon", name: "Notched Daggers", weapon: "dagger", armor: 0, dmg: [5, 8], atk: 1.5, level: 1 },
  { slot: "weapon", name: "Iron Greatsword", weapon: "sword", armor: 0, dmg: [11, 17], atk: 1, level: 6 },
  { slot: "weapon", name: "Emberglass Staff", weapon: "staff", armor: 0, dmg: [14, 20], atk: 0.9, level: 10 },
  { slot: "weapon", name: "Whisperblades", weapon: "dagger", armor: 0, dmg: [9, 13], atk: 1.7, level: 12 },
  { slot: "weapon", name: "Kingsplitter", weapon: "sword", armor: 0, dmg: [18, 27], atk: 1.05, level: 18 },
  { slot: "weapon", name: "Pyreglass Rod", weapon: "staff", armor: 0, dmg: [21, 30], atk: 0.92, level: 18 },
  { slot: "weapon", name: "Needlefangs", weapon: "dagger", armor: 0, dmg: [13, 18], atk: 1.9, level: 18 },
  // offhand
  { slot: "offhand", name: "Buckler", armor: 5, level: 1 },
  { slot: "offhand", name: "Tower Shield", armor: 11, level: 8 },
  { slot: "offhand", name: "Bone Codex", armor: 2, level: 6 },
  { slot: "offhand", name: "Ash Lantern", armor: 3, level: 12 },
  // armour
  { slot: "helm", name: "Leather Cap", armor: 3, level: 1 },
  { slot: "helm", name: "Iron Helm", armor: 7, level: 6 },
  { slot: "helm", name: "Cinder Crown", armor: 12, level: 14 },
  { slot: "chest", name: "Padded Tunic", armor: 6, level: 1 },
  { slot: "chest", name: "Chainmail", armor: 13, level: 6 },
  { slot: "chest", name: "Emberplate", armor: 22, level: 14 },
  { slot: "boots", name: "Wrapped Boots", armor: 2, level: 1 },
  { slot: "boots", name: "Striders", armor: 5, level: 8 },
  { slot: "boots", name: "Cinderwalkers", armor: 9, level: 15 },
  // jewellery
  { slot: "ring", name: "Copper Ring", armor: 0, level: 1 },
  { slot: "ring", name: "Signet of Ash", armor: 1, level: 8 },
  { slot: "amulet", name: "Bone Charm", armor: 1, level: 1 },
  { slot: "amulet", name: "Hollow Pendant", armor: 2, level: 10 }
];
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
var LEGENDARY_SPECIALS = [
  { id: "ls_cinder", name: "Cinderheart", desc: "Your burns deal 40% more damage", mods: { firePct: 0.4 } },
  { id: "ls_king", name: "Kingsorrow", desc: "+15% damage against bosses", mods: { dmgPct: 0.08 } },
  { id: "ls_quicksilver", name: "Quicksilver", desc: "+18% move speed, +10% attack speed", mods: { moveSpeedPct: 0.18, atkSpeedPct: 0.1 } },
  { id: "ls_embercrown", name: "Embercrown", desc: "+25% max health, regenerate 6/s", mods: { hpPct: 0.25, regen: 6 } },
  { id: "ls_nightfall", name: "Nightfall", desc: "+12% crit chance, +40% crit damage", mods: { critPct: 0.12, critDmg: 0.4 } }
];
var POTION = { id: "potion", name: "Ember Draught", heal: 0.45, cd: 6, gold: 25 };
var XP_TABLE = (level) => Math.floor(60 * Math.pow(level, 1.75) + 40 * level);
var MAX_LEVEL = 20;

// src/shared/protocol.ts
var VERSION = "1.0.0";

// src/server/game.ts
import fs from "node:fs";
import path from "node:path";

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
var clamp = (v, a, b) => v < a ? a : v > b ? b : v;
var dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
var dist2 = (ax, ay, bx, by) => (ax - bx) ** 2 + (ay - by) ** 2;
var pick = (arr, r) => arr[Math.floor(r() * arr.length)];
var randRange = (r, a, b) => a + r() * (b - a);
function dirIndex(dx, dy) {
  const a = Math.atan2(dy, dx);
  return Math.round((a + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2) * DIRS_N) % DIRS_N;
}
var DIRS_N = 8;

// src/shared/props.ts
var SOLID = {
  house: 2.4,
  well: 1.3,
  rock: 1,
  tree: 0.7,
  deadtree: 0.6,
  pillar: 0.8,
  obelisk: 1,
  throne: 2.6,
  crystal: 0.8,
  grave: 0.9,
  ruin: 1.6,
  lamp: 0.35,
  barrel: 0.55,
  crate: 0.6,
  brazier: 0.7,
  ember: 0,
  grass: 0,
  bone: 0,
  lava: 0,
  banner: 0.3
};
function solidRadius(type) {
  return SOLID[type] ?? 0;
}
function hash(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
var cache = {};
function generateProps(area) {
  if (cache[area]) return cache[area];
  const def = AREAS[area];
  const rng = mulberry32(hash(area));
  const out = [];
  const half = def.w / 2 - 3, halfY = def.h / 2 - 3;
  const portals = def.portals.map((p) => ({ x: p.x, y: p.y }));
  const ok = (x, y, min) => {
    for (const p of portals) if (Math.hypot(p.x - x, p.y - y) < 6) return false;
    if (area === "town") {
      if (Math.hypot(x, y) < 7) return false;
      if (Math.abs(x) < 3.5 && y > 4) return false;
      if (Math.abs(x) < 3.5 && y < -4) return false;
    }
    for (const o of out) {
      const r = SOLID[o.type] || 0.4;
      if (Math.hypot(o.x - x, o.y - y) < r + min) return false;
    }
    return true;
  };
  for (const spec of def.props) {
    const family = spec.type;
    for (let i = 0; i < spec.count; i++) {
      let x = 0, y = 0, tries = 0;
      do {
        x = (rng() * 2 - 1) * half;
        y = (rng() * 2 - 1) * halfY;
        tries++;
      } while (!ok(x, y, family === "grass" || family === "ember" || family === "bone" || family === "lava" ? 0.2 : 1.4) && tries < 40);
      if (tries >= 40) continue;
      out.push({ type: family, variant: Math.floor(rng() * 4), x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 });
    }
  }
  cache[area] = out;
  return out;
}
function solidsFor(area) {
  return generateProps(area).filter((p) => solidRadius(p.type) > 0).map((p) => ({ x: p.x, y: p.y, r: solidRadius(p.type) }));
}

// src/server/items.ts
function mergeMods(a, b) {
  const out = { ...a };
  for (const k of Object.keys(b)) out[k] = (out[k] || 0) + (b[k] || 0);
  return out;
}
function computeStats(p) {
  const c = CLASSES[p.cls];
  const lv = p.level - 1;
  let hp = c.hp + c.hpPerLevel * lv;
  let mp = c.mp + c.mpPerLevel * lv;
  let armor = c.armor + c.armorPerLevel * lv;
  let dmgMin = c.dmg[0] + c.dmgPerLevel * lv;
  let dmgMax = c.dmg[1] + c.dmgPerLevel * lv * 1.15;
  let atkSpeed = c.atkSpeed;
  let moveSpeed = c.moveSpeed;
  let crit = c.crit;
  let critMult = c.critMult;
  let mods = { ...EMPTY_MODS };
  for (const bid of p.boons) {
    const b = BOON_MAP[bid];
    if (b) mods = mergeMods(mods, b.mods);
  }
  for (const slot of SLOTS) {
    const it = p.eq[slot];
    if (!it) continue;
    if (it.armor) armor += it.armor;
    if (it.dmg) {
      dmgMin += it.dmg[0];
      dmgMax += it.dmg[1];
    }
    if (it.atk) atkSpeed = (atkSpeed + it.atk) / 2;
    for (const af of it.affixes) applyAffix(mods, af);
    if (it.special) {
      const sp = LEGENDARY_SPECIALS.find((s) => s.id === it.special);
      if (sp) mods = mergeMods(mods, sp.mods);
    }
  }
  hp *= 1 + mods.hpPct;
  mp *= 1 + mods.mpPct;
  armor += mods.armorFlat;
  dmgMin *= 1 + mods.dmgPct;
  dmgMax *= 1 + mods.dmgPct;
  atkSpeed *= 1 + mods.atkSpeedPct;
  moveSpeed *= 1 + mods.moveSpeedPct;
  crit += mods.critPct;
  critMult += mods.critDmg;
  return {
    hpMax: Math.round(hp),
    mpMax: Math.round(mp),
    armor: Math.round(armor),
    dmgMin: Math.round(dmgMin * 10) / 10,
    dmgMax: Math.round(dmgMax * 10) / 10,
    atkSpeed: Math.round(atkSpeed * 100) / 100,
    moveSpeed: Math.round(moveSpeed * 100) / 100,
    crit: Math.round(crit * 1e3) / 1e3,
    critMult: Math.round(critMult * 100) / 100,
    firePct: mods.firePct,
    frostPct: mods.frostPct,
    shadowPct: mods.shadowPct,
    lifeSteal: mods.lifeSteal,
    cdrPct: mods.cdrPct,
    regen: mods.regen,
    dr: mods.dr,
    thorns: mods.thorns,
    evasion: mods.evasion,
    xpPct: mods.xpPct,
    goldPct: mods.goldPct
  };
}
function applyAffix(mods, af) {
  switch (af.stat) {
    case "dmgPct":
      mods.dmgPct += af.val / 100;
      break;
    case "atkSpeedPct":
      mods.atkSpeedPct += af.val / 100;
      break;
    case "critPct":
      mods.critPct += af.val / 100;
      break;
    case "critDmg":
      mods.critDmg += af.val / 100;
      break;
    case "hpPct":
      mods.hpPct += af.val / 100;
      break;
    case "moveSpeedPct":
      mods.moveSpeedPct += af.val / 100;
      break;
    case "cdrPct":
      mods.cdrPct += af.val / 100;
      break;
    case "lifeSteal":
      mods.lifeSteal += af.val / 100;
      break;
    case "firePct":
      mods.firePct += af.val / 100;
      break;
    case "frostPct":
      mods.frostPct += af.val / 100;
      break;
    case "shadowPct":
      mods.shadowPct += af.val / 100;
      break;
    case "xpPct":
      mods.xpPct += af.val / 100;
      break;
    case "goldPct":
      mods.goldPct += af.val / 100;
      break;
    case "dmgFlat":
      break;
    case "hpFlat":
      break;
    case "armorFlat":
      mods.armorFlat += af.val;
      break;
    case "mpFlat":
      break;
    case "regen":
      mods.regen += af.val;
      break;
    case "thorns":
      mods.thorns += af.val;
      break;
  }
}
function finalizeStats(p, s) {
  let mods = { ...EMPTY_MODS };
  for (const bid of p.boons) {
    const b = BOON_MAP[bid];
    if (b) mods = mergeMods(mods, b.mods);
  }
  let dmgFlat = 0, hpFlat = 0, mpFlat = 0;
  for (const slot of SLOTS) {
    const it = p.eq[slot];
    if (!it) continue;
    for (const af of it.affixes) {
      if (af.stat === "dmgFlat") dmgFlat += af.val;
      if (af.stat === "hpFlat") hpFlat += af.val;
      if (af.stat === "mpFlat") mpFlat += af.val;
    }
  }
  return {
    ...s,
    dmgMin: s.dmgMin + dmgFlat,
    dmgMax: s.dmgMax + dmgFlat,
    hpMax: s.hpMax + Math.round(hpFlat),
    mpMax: s.mpMax + Math.round(mpFlat)
  };
}
var RARITY_ORDER = ["common", "uncommon", "rare", "epic", "legendary"];
function rollRarity(rng, ilvl, bonus = 0) {
  const weights = RARITY_ORDER.map((r, i) => {
    let w = RARITY[r].weight;
    const bias = Math.min(3, ilvl / 8 + bonus);
    if (i > 0) w *= 1 + bias * 0.35 * i;
    if (i < 2) w *= Math.max(0.25, 1 - bias * 0.2);
    return w;
  });
  const total = weights.reduce((a, b) => a + b, 0);
  let roll = rng() * total;
  for (let i = 0; i < weights.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return RARITY_ORDER[i];
  }
  return "common";
}
var UID = 1;
function nextUid() {
  return UID++;
}
function setUidSeed(v) {
  UID = Math.max(UID, v);
}
var PREFIX = {
  common: ["Plain", "Worn", "Rough"],
  uncommon: ["Good", "Keen", "Stout"],
  rare: ["Runebred", "Etched", "Gleaming"],
  epic: ["Dread", "Soulbound", "Voidkissed"],
  legendary: ["Kingsbane", "Ashforged", "Worldsunder", "Hollowborn"]
};
function rollItem(rng, ilvl, slot, rarity) {
  const r = rarity || rollRarity(rng, ilvl);
  const slots = slot ? [slot] : SLOTS;
  const s = pick(slots, rng);
  const pool = BASES.filter((b) => b.slot === s && b.level <= Math.max(1, ilvl + 2));
  const base = pool.length ? pick(pool, rng) : BASES.filter((b) => b.slot === s)[0];
  const def = RARITY[r];
  const nAff = Math.min(def.affixes, base.slot === "weapon" ? 4 : 4);
  const affixes = [];
  const used = /* @__PURE__ */ new Set();
  for (let i = 0; i < nAff; i++) {
    let a = pick(AFFIX_MAP ? Object.values(AFFIX_MAP) : [], rng);
    let guard = 0;
    while (used.has(a.stat) && guard++ < 20) a = pick(Object.values(AFFIX_MAP), rng);
    used.add(a.stat);
    const scale = def.mult * (1 + (ilvl - 1) * 0.16);
    let val = randRange(rng, a.min, a.max) * scale;
    val = Math.max(1, Math.round(val * 10) / 10);
    affixes.push({ stat: a.stat, name: a.name, val });
  }
  const special = r === "legendary" ? pick(LEGENDARY_SPECIALS, rng).id : void 0;
  const armorMult = base.slot === "weapon" ? 0 : def.mult;
  const dmg = base.dmg ? [Math.round(base.dmg[0] * (1 + (def.mult - 1) * 0.6)), Math.round(base.dmg[1] * (1 + (def.mult - 1) * 0.6))] : void 0;
  const name = `${pick(PREFIX[r], rng)} ${base.name}`;
  const gold = Math.max(2, Math.round((8 + ilvl * 3) * def.mult * (1 + affixes.length * 0.15)));
  return {
    uid: nextUid(),
    base: base.name,
    slot: s,
    rarity: r,
    ilvl,
    armor: Math.round(base.armor * armorMult),
    dmg,
    atk: base.atk,
    weapon: base.weapon,
    affixes,
    special,
    name,
    gold
  };
}
function xpForLevel(level) {
  return level >= MAX_LEVEL ? Infinity : XP_TABLE(level);
}
function starterKit(cls) {
  const rng = mulberry32(1234 + cls.length);
  const eq = { weapon: null, offhand: null, helm: null, chest: null, boots: null, ring: null, amulet: null };
  const inv = [];
  const wep = rollItem(rng, 1, "weapon", "common");
  wep.base = cls === "warden" ? "Rusted Sword" : cls === "emberwright" ? "Ashwood Staff" : "Notched Daggers";
  wep.weapon = cls === "warden" ? "sword" : cls === "emberwright" ? "staff" : "dagger";
  wep.name = "Worn " + wep.base;
  eq.weapon = wep;
  eq.chest = rollItem(rng, 1, "chest", "common");
  eq.boots = rollItem(rng, 1, "boots", "common");
  if (cls === "warden") eq.offhand = rollItem(rng, 1, "offhand", "common");
  inv.push(rollItem(rng, 2, "ring", "common"));
  return { inv, eq };
}

// src/server/game.ts
var VIEW = 34;
var RESPAWN_MS = 8e3;
var Game = class {
  t = 0;
  // ms since start
  nextId = 1;
  players = /* @__PURE__ */ new Map();
  byToken = /* @__PURE__ */ new Map();
  monsters = /* @__PURE__ */ new Map();
  loots = /* @__PURE__ */ new Map();
  projs = /* @__PURE__ */ new Map();
  npcs = /* @__PURE__ */ new Map();
  parties = /* @__PURE__ */ new Map();
  trades = /* @__PURE__ */ new Map();
  solids = {};
  events = [];
  boss = null;
  bossMemory = [];
  bossRespawnAt = 0;
  saveTimer = null;
  rng = mulberry32(Date.now() & 4294967295);
  chatId = 1;
  version = "1.0.0";
  constructor() {
    for (const a of Object.keys(AREAS)) this.solids[a] = solidsFor(a);
    this.spawnNpcs();
    for (const a of Object.keys(AREAS)) {
      for (const s of AREAS[a].spawns) this.spawnPack(a, s.id, s.count, s.x, s.y, s.r);
    }
    this.spawnBoss();
  }
  // ------------------------------------------------------------------ persistence
  save() {
    try {
      const data = {
        v: 1,
        uid: 0,
        players: [...this.byToken.values()].map((p) => ({
          token: p.token,
          name: p.name,
          cls: p.cls,
          level: p.level,
          xp: p.xp,
          gold: p.gold,
          potions: p.potions,
          boons: p.boons,
          pendingBoons: p.pendingBoons,
          hp: p.hp,
          mp: p.mp,
          area: p.area,
          x: p.x,
          y: p.y,
          inv: p.inv,
          eq: p.eq,
          createdAt: p.createdAt
        })),
        boss: this.boss ? { memory: this.bossMemory, respawnAt: this.bossRespawnAt, kills: this.bossKills } : null
      };
      const fsx = fs;
      const pathx = path;
      const dir = pathx.join(process.cwd(), "data");
      fsx.mkdirSync(dir, { recursive: true });
      const tmp = pathx.join(dir, "save.json.tmp");
      fsx.writeFileSync(tmp, JSON.stringify(data));
      fsx.renameSync(tmp, pathx.join(dir, "save.json"));
    } catch (e) {
      console.error("save failed", e);
    }
  }
  bossKills = 0;
  load() {
    try {
      const f = path.join(process.cwd(), "data", "save.json");
      if (!fs.existsSync(f)) return;
      const data = JSON.parse(fs.readFileSync(f, "utf8"));
      if (data.uid) setUidSeed(data.uid);
      for (const rec of data.players || []) {
        const p = this.createPlayer(rec.name, rec.cls, rec.token, rec);
        if (p) this.byToken.set(rec.token, p);
      }
      if (data.boss) {
        this.bossMemory = data.boss.memory || [];
        this.bossRespawnAt = data.boss.respawnAt || 0;
        this.bossKills = data.boss.kills || 0;
      }
      console.log(`[cinderreach] loaded ${this.byToken.size} saved characters`);
    } catch (e) {
      console.error("load failed", e);
    }
  }
  // ------------------------------------------------------------------ entities
  createPlayer(name, cls, token, rec) {
    let nm = name;
    const taken = new Set([...this.players.values()].map((p2) => p2.name.toLowerCase()));
    let i = 2;
    while (taken.has(nm.toLowerCase())) nm = `${name}${i++}`;
    const kit = starterKit(cls);
    const p = {
      id: this.nextId++,
      kind: "player",
      conn: null,
      name: nm,
      cls,
      token,
      area: "town",
      x: CLASSES[cls].spawn.x,
      y: CLASSES[cls].spawn.y,
      dir: 2,
      anim: "idle",
      animT: 0,
      dead: false,
      deadT: 0,
      hp: 1,
      hpMax: 1,
      mp: 1,
      mpMax: 1,
      level: rec?.level || 1,
      xp: rec?.xp || 0,
      gold: rec?.gold ?? 50,
      potions: rec?.potions ?? 3,
      boons: rec?.boons || [],
      pendingBoons: rec?.pendingBoons || 0,
      inv: rec?.inv || kit.inv,
      eq: rec?.eq || kit.eq,
      tx: 0,
      ty: 0,
      moving: false,
      stats: {},
      cds: {},
      atkT: 0,
      buffs: [],
      statuses: [],
      lastSeq: 0,
      msgTimes: [],
      createdAt: rec?.createdAt || Date.now(),
      invites: [],
      attackT: 0,
      castT: 0
    };
    for (const s of SLOTS) if (!p.eq[s]) p.eq[s] = null;
    if (rec) {
      p.area = rec.area || "town";
      p.x = rec.x ?? p.x;
      p.y = rec.y ?? p.y;
    }
    this.recompute(p);
    p.hp = clamp(rec?.hp ?? p.hpMax, 1, p.hpMax);
    p.mp = clamp(rec?.mp ?? p.mpMax, 0, p.mpMax);
    p.tx = p.x;
    p.ty = p.y;
    this.players.set(p.id, p);
    this.byToken.set(token, p);
    return p;
  }
  recompute(p) {
    const s = finalizeStats(p, computeStats(p));
    const wasMax = p.hpMax;
    p.stats = s;
    p.hpMax = s.hpMax;
    p.mpMax = s.mpMax;
    if (p.hp > p.hpMax) p.hp = p.hpMax;
    if (p.mp > p.mpMax) p.mp = p.mpMax;
    if (wasMax !== s.hpMax && p.hp < wasMax) p.hp = Math.min(p.hpMax, p.hp);
    this.send(p, { t: "stats", stats: s, hp: Math.round(p.hp), mp: Math.round(p.mp) });
  }
  spawnPack(area, type, count, cx, cy, r) {
    const def = MONSTER_MAP[type];
    if (!def) return;
    const n = def.leader ? Math.max(1, Math.round(count * 0.4)) : count;
    for (let i = 0; i < n; i++) {
      const isLeader = def.leader && i === 0;
      const m = this.spawnMonster(
        area,
        type,
        cx + (this.rng() * 2 - 1) * r,
        cy + (this.rng() * 2 - 1) * r,
        isLeader
      );
      if (def.packChance && !def.leader && this.rng() < def.packChance) {
        const extra = Math.floor(this.rng() * (def.packSize || 2));
        for (let k = 0; k < extra; k++) {
          const mm = this.spawnMonster(area, type, m.x + (this.rng() * 2 - 1) * 3, m.y + (this.rng() * 2 - 1) * 3, false);
          mm.packId = m.id;
          mm.leader = m.id;
        }
      }
    }
  }
  spawnMonster(area, type, x, y, leader = false) {
    const def = MONSTER_MAP[type];
    const half = AREAS[area].w / 2 - 4;
    const m = {
      id: this.nextId++,
      kind: "monster",
      area,
      x: clamp(x, -half, half),
      y: clamp(y, -half, half),
      dir: Math.floor(this.rng() * 8),
      anim: "idle",
      animT: 0,
      hp: 1,
      hpMax: 1,
      dead: false,
      deadT: 0,
      type,
      def,
      level: def.level + (leader ? 2 : 0),
      name: def.name,
      hx: x,
      hy: y,
      state: "idle",
      atkT: 0,
      windupUntil: 0,
      dashUntil: 0,
      dashVx: 0,
      dashVy: 0,
      respawnAt: 0,
      statuses: [],
      wanderT: 0,
      wx: x,
      wy: y,
      bossPhase: 1,
      bossT: 0,
      summoned: false,
      threat: /* @__PURE__ */ new Map()
    };
    this.recomputeMonster(m);
    this.monsters.set(m.id, m);
    return m;
  }
  recomputeMonster(m) {
    const d = m.def;
    const scale = 1 + (this.players.size > 0 ? Math.min(0.5, this.players.size * 6e-3) : 0);
    m.hpMax = Math.round(d.hp * (m.leader ? 1.7 : 1) * scale);
    m.hp = m.hpMax;
  }
  spawnBoss() {
    const def = MONSTER_MAP["hollow_king"];
    const b = {
      id: this.nextId++,
      kind: "monster",
      area: "throne",
      x: 0,
      y: -6,
      dir: 2,
      anim: "idle",
      animT: 0,
      hp: def.hp,
      hpMax: def.hp,
      dead: false,
      deadT: 0,
      type: "hollow_king",
      def,
      level: def.level,
      name: def.name,
      hx: 0,
      hy: -6,
      state: "idle",
      atkT: 0,
      windupUntil: 0,
      dashUntil: 0,
      dashVx: 0,
      dashVy: 0,
      respawnAt: this.bossRespawnAt,
      statuses: [],
      wanderT: 0,
      wx: 0,
      wy: -6,
      bossPhase: 1,
      bossT: 0,
      summoned: false,
      threat: /* @__PURE__ */ new Map()
    };
    this.boss = b;
    this.monsters.set(b.id, b);
  }
  spawnNpcs() {
    const spots = [
      ["smith", -8, -6],
      ["apothecary", 8, -6],
      ["broker", 0, -10]
    ];
    for (const [t, x, y] of spots) {
      const n = { id: this.nextId++, kind: "npc", area: "town", x, y, dir: 2, anim: "idle", animT: 0, hp: 1, hpMax: 1, dead: false, deadT: 0, npcType: t, wx: x, wy: y, wanderT: 0, tx: x, ty: y };
      this.npcs.set(n.id, n);
    }
    for (let i = 0; i < 12; i++) {
      const a = this.rng() * Math.PI * 2, r = 4 + this.rng() * 12;
      const n = { id: this.nextId++, kind: "npc", area: "town", x: Math.cos(a) * r, y: Math.sin(a) * r, dir: 0, anim: "idle", animT: 0, hp: 1, hpMax: 1, dead: false, deadT: 0, npcType: "villager", wx: 0, wy: 0, wanderT: this.rng() * 4, tx: 0, ty: 0 };
      n.tx = n.x;
      n.ty = n.y;
      this.npcs.set(n.id, n);
    }
  }
  // ------------------------------------------------------------------ events
  ev(e) {
    this.events.push(e);
    if (this.events.length > 4e3) this.events.splice(0, this.events.length - 4e3);
  }
  sysMsg(text) {
    const msg = { from: "", text, ch: "system", id: this.chatId++, t: Date.now() };
    for (const q of this.players.values()) this.send(q, { t: "chat", msg });
  }
  sysMsgLocal(p, text) {
    const msg = { from: "", text, ch: "system", id: this.chatId++, t: Date.now() };
    this.send(p, { t: "chat", msg });
  }
  detach(p) {
    const rec = {
      token: p.token,
      name: p.name,
      cls: p.cls,
      level: p.level,
      xp: p.xp,
      gold: p.gold,
      potions: p.potions,
      boons: p.boons,
      pendingBoons: p.pendingBoons,
      hp: p.hp,
      mp: p.mp,
      area: p.area,
      x: p.x,
      y: p.y,
      inv: p.inv,
      eq: p.eq,
      createdAt: p.createdAt
    };
    this.byToken.set(p.token, rec);
    this.players.delete(p.id);
    if (p.partyId) this.leaveParty(p);
    p.conn = null;
    this.save();
  }
  chat(p, text, ch = "say", to) {
    const msg = { from: p.name, text, ch, to, id: this.chatId++, t: Date.now() };
    const targets = this.playersInArea(p.area);
    for (const q of targets) {
      if (ch === "whisper" && q.name !== to && q.name !== p.name) continue;
      if (ch === "party") {
        if (q.partyId !== p.partyId || !p.partyId) continue;
      }
      this.send(q, { t: "chat", msg });
    }
    this.ev({ k: "chat", from: p.name, text, ch, id: msg.id, to, area: p.area });
  }
  playersInArea(a) {
    return [...this.players.values()].filter((p) => p.area === a && !p.dead);
  }
  send(p, m) {
    if (p.conn && p.conn.readyState === 1) {
      try {
        p.conn.send(JSON.stringify(m));
      } catch {
      }
    }
  }
  broadcast(m, area) {
    for (const p of this.players.values()) {
      if (area && p.area !== area) continue;
      this.send(p, m);
    }
  }
  // ------------------------------------------------------------------ main loop
  tick(dt) {
    this.t += dt * 1e3;
    const nowMs = Date.now();
    for (const p of this.players.values()) this.tickPlayer(p, dt, nowMs);
    for (const m of this.monsters.values()) this.tickMonster(m, dt, nowMs);
    for (const pr of this.projs.values()) this.tickProj(pr, dt);
    for (const n of this.npcs.values()) this.tickNpc(n, dt);
    for (const l of this.loots.values()) l.bob += dt;
    if (this.boss && this.boss.dead && nowMs > this.bossRespawnAt) this.respawnBoss();
  }
  tickPlayer(p, dt, nowMs) {
    if (p.moving && !p.dead) {
      const spd = this.playerSpeed(p);
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.12) {
        p.moving = false;
        p.anim = "idle";
      } else {
        const step = Math.min(d, spd * dt);
        p.x += dx / d * step;
        p.y += dy / d * step;
        p.dir = dirIndex(dx, dy);
        if (p.anim !== "attack" && p.castT <= 0) p.anim = "walk";
        this.collide(p);
      }
    }
    p.animT += dt;
    if (p.castT > 0) {
      p.castT -= dt;
    }
    if (p.attackT > 0) p.attackT -= dt;
    if (p.castT > 0) p.anim = "cast";
    else if (p.attackT > 0) p.anim = "attack";
    else if (p.moving) p.anim = "walk";
    else p.anim = "idle";
    if (p.dead) p.anim = "dead";
    const s = p.stats;
    if (p.hp < p.hpMax) p.hp = Math.min(p.hpMax, p.hp + (2 + s.regen) * dt * 0.5 + p.hpMax * 4e-3 * dt);
    if (p.mp < p.mpMax) p.mp = Math.min(p.mpMax, p.mp + (3 + p.level * 0.4) * dt);
    if (p.burn && nowMs > p.burn.until) p.burn = void 0;
    if (p.poison && nowMs > p.poison.until) p.poison = void 0;
    if (p.burn) this.damage(p, p.burn.dps * dt, void 0, { silent: true, el: "fire" });
    if (p.poison) this.damage(p, p.poison.dps * dt, void 0, { silent: true, el: "shadow" });
    p.buffs = p.buffs.filter((b) => b.until > nowMs);
    p.statuses = p.statuses.filter((st) => st.until > nowMs);
  }
  playerSpeed(p) {
    let s = p.stats.moveSpeed;
    for (const b of p.buffs) if (b.stat === "moveSpeed") s *= 1 + b.pct;
    for (const st of p.statuses) if (st.kind === "slow") s *= 1 - st.power;
    if (p.dead) s = 0;
    return s;
  }
  collide(e) {
    const area = e.area;
    const solids = this.solids[area] || [];
    for (const s of solids) {
      const dx = e.x - s.x, dy = e.y - s.y;
      const d = Math.hypot(dx, dy);
      const min = s.r + 0.35;
      if (d < min && d > 1e-4) {
        e.x = s.x + dx / d * min;
        e.y = s.y + dy / d * min;
      }
    }
    const half = AREAS[area].w / 2 - 1.5;
    e.x = clamp(e.x, -half, half);
    e.y = clamp(e.y, -half, half);
  }
  tickMonster(m, dt, nowMs) {
    if (m.dead) {
      m.deadT += dt;
      if (m.type !== "hollow_king" && nowMs > m.respawnAt) this.respawnMonster(m);
      return;
    }
    if (m.statuses.some((s) => s.kind === "stun" && s.until > nowMs)) {
      m.anim = "hurt";
      return;
    }
    m.animT += dt;
    if (m.atkT > 0) m.atkT -= dt;
    m.statuses = m.statuses.filter((s) => s.until > nowMs);
    if (m.burn && nowMs > m.burn.until) m.burn = void 0;
    if (m.poison && nowMs > m.poison.until) m.poison = void 0;
    if (m.burn) this.damage(m, m.burn.dps * dt, void 0, { silent: true, el: "fire" });
    if (m.poison) this.damage(m, m.poison.dps * dt, void 0, { silent: true, el: "shadow" });
    if (m.dead) return;
    const players = this.playersInArea(m.area);
    let target = null;
    let best = 1e9;
    for (const p of players) {
      const d = dist(p.x, p.y, m.x, m.y);
      const aggro = m.def.aggro * (m.type === "hollow_king" ? 1.4 : 1);
      if (d < aggro && d < best) {
        best = d;
        target = p;
      }
    }
    if (m.def.boss) {
      this.tickBoss(m, dt, nowMs, target, players);
      return;
    }
    if (target) {
      m.targetId = target.id;
      const d = best;
      if (m.state === "windup") {
        if (nowMs >= m.windupUntil) {
          this.monsterAttack(m, target);
          m.state = "chase";
        }
      } else if (m.dashUntil > nowMs) {
        m.x += m.dashVx * dt;
        m.y += m.dashVy * dt;
        this.collide(m);
        m.anim = "walk";
        if (dist(m.x, m.y, target.x, target.y) < m.def.atkRange + 0.4) {
          this.monsterAttack(m, target);
          m.dashUntil = 0;
        }
      } else if (d > m.def.atkRange) {
        m.state = "chase";
        m.anim = "walk";
        const spd = m.def.speed * (m.statuses.some((s) => s.kind === "root") ? 0 : 1);
        const dx = target.x - m.x, dy = target.y - m.y;
        const dd = Math.hypot(dx, dy) || 1;
        m.x += dx / dd * spd * dt;
        m.y += dy / dd * spd * dt;
        m.dir = dirIndex(dx, dy);
        this.collide(m);
        if (m.def.kind === "ranged" && d < m.def.atkRange * 0.6) {
          m.x -= dx / dd * spd * dt;
          m.y -= dy / dd * spd * dt;
          this.collide(m);
        }
      } else {
        if (m.atkT <= 0) {
          m.state = "windup";
          m.windupUntil = nowMs + (m.def.telegraph ? m.def.telegraph * 1e3 : 250);
          m.atkT = m.def.atkCd;
          m.anim = "attack";
          m.dir = dirIndex(target.x - m.x, target.y - m.y);
          if (m.def.kind === "charger") {
            const dd = Math.hypot(target.x - m.x, target.y - m.y) || 1;
            m.dashVx = (target.x - m.x) / dd * m.def.speed * 3.2;
            m.dashVy = (target.y - m.y) / dd * m.def.speed * 3.2;
            m.dashUntil = nowMs + 600;
          }
        } else {
          m.state = "chase";
          m.anim = "idle";
        }
      }
    } else {
      m.targetId = void 0;
      m.wanderT -= dt;
      if (m.wanderT <= 0) {
        m.wanderT = 2 + this.rng() * 4;
        m.wx = m.hx + (this.rng() * 2 - 1) * 6;
        m.wy = m.hy + (this.rng() * 2 - 1) * 6;
      }
      const d = dist(m.x, m.y, m.wx, m.wy);
      if (d > 0.5) {
        m.anim = "walk";
        const spd = m.def.speed * 0.5;
        const dx = m.wx - m.x, dy = m.wy - m.y;
        const dd = Math.hypot(dx, dy) || 1;
        m.x += dx / dd * spd * dt;
        m.y += dy / dd * spd * dt;
        m.dir = dirIndex(dx, dy);
        this.collide(m);
      } else m.anim = "idle";
      if (dist(m.x, m.y, m.hx, m.hy) > 26) {
        m.hx = m.x;
        m.hy = m.y;
      }
    }
  }
  monsterAttack(m, target) {
    const d = dist(m.x, m.y, target.x, target.y);
    this.ev({ k: "fx", id: m.def.fx, x: m.x, y: m.y, tx: target.x, ty: target.y, area: m.area });
    this.ev({ k: "sfx", id: m.def.sfx, x: m.x, y: m.y, area: m.area });
    if (m.def.kind === "ranged") {
      const dd = Math.hypot(target.x - m.x, target.y - m.y) || 1;
      const pr = {
        id: this.nextId++,
        kind: "proj",
        area: m.area,
        x: m.x,
        y: m.y,
        dir: dirIndex(target.x - m.x, target.y - m.y),
        anim: "fly",
        animT: 0,
        hp: 1,
        hpMax: 1,
        dead: false,
        deadT: 0,
        from: m.id,
        vx: (target.x - m.x) / dd,
        vy: (target.y - m.y) / dd,
        speed: 12,
        dmg: m.def.dmg,
        pierce: 0,
        life: 2,
        hitIds: []
      };
      this.projs.set(pr.id, pr);
    } else {
      if (d <= m.def.atkRange + 0.6) this.hitPlayer(m, target, m.def.dmg);
    }
  }
  tickBoss(m, dt, nowMs, target, players) {
    if (m.dead) return;
    const frac = m.hp / m.hpMax;
    const wantPhase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
    if (wantPhase !== m.bossPhase) {
      m.bossPhase = wantPhase;
      this.ev({ k: "boss", phase: wantPhase, hp: m.hp, hpMax: m.hpMax, name: m.name, enrage: wantPhase === 3, area: m.area });
      this.broadcast({ t: "err", code: "boss", msg: `The Hollow King enters phase ${wantPhase}${wantPhase === 3 ? " - enraged" : ""}.` });
      this.ev({ k: "sfx", id: "boss_phase", x: m.x, y: m.y, area: m.area });
      this.ev({ k: "shake", v: 1, area: m.area });
      if (wantPhase >= 2) this.spawnAdds(m, wantPhase === 3 ? 4 : 2);
    }
    m.bossT += dt;
    if (!target) {
      m.anim = "idle";
      return;
    }
    const d = dist(m.x, m.y, target.x, target.y);
    const rage = m.bossPhase === 3 ? 1.35 : m.bossPhase === 2 ? 1.12 : 1;
    if (m.state === "windup") {
      if (nowMs >= m.windupUntil) {
        m.state = "chase";
        this.ev({ k: "fx", id: "slam", x: m.x, y: m.y, r: 6, area: m.area });
        this.ev({ k: "sfx", id: "smash", x: m.x, y: m.y, area: m.area });
        this.ev({ k: "shake", v: 0.8, area: m.area });
        for (const p of players) {
          const pd = dist(p.x, p.y, m.x, m.y);
          if (pd < 6) this.hitPlayer(m, p, m.def.dmg * (1 + (6 - pd) / 12), true);
        }
        if (m.bossPhase >= 2 && this.rng() < 0.5) this.fireNova(m);
      }
      return;
    }
    if (d > m.def.atkRange) {
      m.anim = "walk";
      const spd = m.def.speed * rage;
      const dx = target.x - m.x, dy = target.y - m.y;
      const dd = Math.hypot(dx, dy) || 1;
      m.x += dx / dd * spd * dt;
      m.y += dy / dd * spd * dt;
      m.dir = dirIndex(dx, dy);
      this.collide(m);
    } else if (m.atkT <= 0) {
      m.atkT = m.def.atkCd / rage;
      m.state = "windup";
      m.windupUntil = nowMs + (m.def.telegraph || 0.9) * 1e3 * (m.bossPhase === 3 ? 0.7 : 1);
      m.anim = "attack";
      m.dir = dirIndex(target.x - m.x, target.y - m.y);
      if (m.bossPhase === 3 && this.rng() < 0.25) {
        m.x = target.x + (this.rng() * 2 - 1) * 3;
        m.y = target.y + (this.rng() * 2 - 1) * 3;
        this.ev({ k: "fx", id: "nova", x: m.x, y: m.y, r: 4, area: m.area });
      }
    } else {
      m.anim = "idle";
      m.state = "chase";
    }
  }
  fireNova(m) {
    this.ev({ k: "fx", id: "nova", x: m.x, y: m.y, r: 9, area: m.area });
    this.ev({ k: "sfx", id: "nova", x: m.x, y: m.y, area: m.area });
    for (const p of this.playersInArea(m.area)) {
      if (dist(p.x, p.y, m.x, m.y) < 9) this.hitPlayer(m, p, m.def.dmg * 0.7, true);
    }
  }
  spawnAdds(m, n) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const g = this.spawnMonster("throne", "king_guard", m.x + Math.cos(a) * 5, m.y + Math.sin(a) * 5, false);
      g.summoned = true;
      this.ev({ k: "spawn", i: g.id, t: "m", x: g.x, y: g.y, c: g.type, l: g.level, n: g.name, area: "throne" });
    }
  }
  respawnBoss() {
    if (!this.boss) return;
    const b = this.boss;
    b.dead = false;
    b.hp = b.hpMax;
    b.bossPhase = 1;
    b.state = "idle";
    b.summoned = false;
    b.x = 0;
    b.y = -6;
    b.respawnAt = 0;
    this.ev({ k: "spawn", i: b.id, t: "m", x: b.x, y: b.y, c: b.type, l: b.level, n: b.name, area: "throne" });
    this.broadcast({ t: "err", code: "boss", msg: "The Hollow King rises again on his throne." });
  }
  respawnMonster(m) {
    m.dead = false;
    m.hp = m.hpMax;
    m.state = "idle";
    m.x = m.hx;
    m.y = m.hy;
    m.statuses = [];
    m.burn = void 0;
    m.poison = void 0;
    this.ev({ k: "spawn", i: m.id, t: "m", x: m.x, y: m.y, c: m.type, l: m.level, n: m.name, area: m.area });
  }
  tickProj(pr, dt) {
    pr.life -= dt;
    pr.x += pr.vx * pr.speed * dt;
    pr.y += pr.vy * pr.speed * dt;
    if (pr.life <= 0) {
      this.projs.delete(pr.id);
      return;
    }
    if (pr.from >= 0 && this.monsters.has(pr.from)) {
      for (const p of this.playersInArea(pr.area)) {
        if (dist(p.x, p.y, pr.x, pr.y) < 0.8) {
          const m = this.monsters.get(pr.from);
          this.hitPlayer(m, p, pr.dmg);
          this.projs.delete(pr.id);
          return;
        }
      }
    } else {
      for (const m of this.monsters.values()) {
        if (m.area !== pr.area || m.dead) continue;
        if (pr.hitIds.includes(m.id)) continue;
        if (dist(m.x, m.y, pr.x, pr.y) < 0.9 + m.def.scale * 0.4) {
          const src = this.players.get(pr.from);
          this.hitMonster(src, m, pr.dmg, pr.skill, pr.el);
          pr.hitIds.push(m.id);
          if (pr.pierce-- <= 0) {
            this.projs.delete(pr.id);
            return;
          }
        }
      }
    }
    const half = AREAS[pr.area].w / 2;
    if (Math.abs(pr.x) > half || Math.abs(pr.y) > half) this.projs.delete(pr.id);
  }
  tickNpc(n, dt) {
    n.wanderT -= dt;
    if (n.wanderT <= 0) {
      n.wanderT = 3 + this.rng() * 6;
      if (this.rng() < 0.5) {
        n.tx = n.x;
        n.ty = n.y;
      } else {
        n.tx = n.wx + (this.rng() * 2 - 1) * 6;
        n.ty = n.wy + (this.rng() * 2 - 1) * 6;
      }
    }
    const d = dist(n.x, n.y, n.tx, n.ty);
    if (d > 0.3) {
      n.anim = "walk";
      const spd = 1.6;
      const dx = n.tx - n.x, dy = n.ty - n.y;
      const dd = Math.hypot(dx, dy) || 1;
      n.x += dx / dd * spd * dt;
      n.y += dy / dd * spd * dt;
      n.dir = dirIndex(dx, dy);
      this.collide(n);
    } else n.anim = "idle";
    n.animT += dt;
  }
  // ------------------------------------------------------------------ combat
  armorMult(armor) {
    return 1 - armor / (armor + 70);
  }
  hitPlayer(m, p, raw, ignoreRange = false) {
    if (p.dead) return;
    const ev = p.buffs.filter((b) => b.stat === "evasion").reduce((a, b) => a + b.pct, 0) + p.stats.evasion;
    if (this.rng() < Math.min(0.75, ev)) {
      this.ev({ k: "dmg", a: p.id, b: m.id, v: 0, kind: "miss", area: p.area, pos: { x: p.x, y: p.y } });
      this.ev({ k: "sfx", id: "miss", x: p.x, y: p.y, area: p.area });
      return;
    }
    let dmg = raw * this.armorMult(p.stats.armor);
    const dr = p.buffs.filter((b) => b.stat === "dr").reduce((a, b) => a + b.pct, 0) + p.stats.dr;
    dmg *= 1 - Math.min(0.8, dr);
    const shred = p.statuses.filter((s) => s.kind === "shred").reduce((a, s) => a + s.power, 0);
    dmg *= 1 + Math.min(1, shred / 100);
    this.damage(p, dmg, m);
    const th = p.stats.thorns + p.buffs.filter((b) => b.stat === "thorns").reduce((a, b) => a + b.pct * 30, 0);
    if (th > 0 && !m.dead) this.damage(m, th, p, { silent: true });
    if (m.type === "leech" && !m.dead) {
      m.hp = Math.min(m.hpMax, m.hp + dmg * 0.3);
    }
  }
  damage(target, amount, source, opts) {
    if (target.dead) return;
    amount = Math.max(0, amount);
    target.hp -= amount;
    if (!opts?.silent && source && source.kind === "player") {
      this.ev({ k: "dmg", a: source.id, b: target.id, v: Math.round(amount), crit: opts?.crit, el: opts?.el, area: target.area, pos: { x: target.x, y: target.y } });
    } else if (!opts?.silent) {
      this.ev({ k: "dmg", a: -1, b: target.id, v: Math.round(amount), area: target.area, pos: { x: target.x, y: target.y } });
    }
    if (target.hp <= 0) this.kill(target, source);
  }
  kill(target, source) {
    target.dead = true;
    target.deadT = 0;
    target.hp = 0;
    if (target.kind === "player") {
      const p = target;
      this.ev({ k: "die", i: p.id, cls: p.cls, area: p.area, pos: { x: p.x, y: p.y } });
      this.ev({ k: "sfx", id: "death", x: p.x, y: p.y, area: p.area });
      const loss = Math.min(p.gold, Math.floor(5 + p.level * 2));
      p.gold -= loss;
      setTimeout(() => this.respawnPlayer(p), RESPAWN_MS);
      this.send(p, { t: "err", code: "dead", msg: "You died. The ash takes a little of you." });
      this.sysMsg(`${p.name} has fallen in the ${AREAS[p.area].name}.`);
      this.leaveParty(p);
      return;
    }
    if (target.kind === "monster") {
      const m = target;
      this.ev({ k: "die", i: m.id, area: m.area, pos: { x: m.x, y: m.y }, by: source?.id });
      this.ev({ k: "sfx", id: "death", x: m.x, y: m.y, area: m.area });
      if (m.type === "hollow_king") {
        this.onBossDeath(m, source);
        return;
      }
      m.respawnAt = Date.now() + 45e3 + this.rng() * 3e4;
      this.dropLoot(m, source);
      const xpBase = m.def.xp * (m.leader ? 1.5 : 1);
      this.awardXp(source, xpBase, m);
      if (m.type === "wisp") {
        this.ev({ k: "fx", id: "nova", x: m.x, y: m.y, r: 3, area: m.area });
        for (const p of this.playersInArea(m.area)) if (dist(p.x, p.y, m.x, m.y) < 3) this.damage(p, 6, m, { el: "fire" });
      }
    }
  }
  onBossDeath(m, source) {
    this.bossRespawnAt = Date.now() + 18e4;
    this.bossKills++;
    const contrib = [...m.threat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
    for (const [pid, dmg] of contrib) {
      const p = this.players.get(pid);
      if (!p) continue;
      let mem = this.bossMemory.find((b) => b.name === p.name);
      if (!mem) {
        mem = { name: p.name, kills: 0, last: 0 };
        this.bossMemory.push(mem);
      }
      mem.kills++;
      mem.last = Date.now();
      this.ev({ k: "msg", text: `${p.name} is remembered by the Hollow King.`, kind: "boss", area: m.area });
    }
    this.bossMemory.sort((a, b) => b.kills - a.kills);
    this.bossMemory = this.bossMemory.slice(0, 12);
    this.ev({ k: "msg", text: "The Hollow King falls. Emberhold will sing of this.", kind: "boss", area: m.area });
    this.broadcast({ t: "err", code: "boss", msg: "The Hollow King has been slain." });
    this.ev({ k: "sfx", id: "boss_die", x: m.x, y: m.y, area: m.area });
    this.ev({ k: "shake", v: 1.5, area: m.area });
    const drops = 3 + Math.floor(this.rng() * 3);
    for (let i = 0; i < drops; i++) {
      const it = rollItem(this.rng, 20, void 0, i === 0 ? "legendary" : void 0);
      this.spawnLoot(m.area, m.x + (this.rng() * 2 - 1) * 3, m.y + (this.rng() * 2 - 1) * 3, { item: it });
    }
    const gl = this.spawnLoot(m.area, m.x, m.y + 2, { gold: 500 + Math.floor(this.rng() * 500) });
    gl.owner = source?.id;
    gl.ownerT = Date.now();
    this.save();
  }
  dropLoot(m, source) {
    const d = m.def.drops || { gold: [1, 3], itemChance: 0.1, potionChance: 0.1 };
    const gold = Math.round((d.gold[0] + this.rng() * (d.gold[1] - d.gold[0])) * (1 + m.level * 0.1));
    if (gold > 0) {
      const g = this.spawnLoot(m.area, m.x + (this.rng() * 2 - 1), m.y + (this.rng() * 2 - 1), { gold });
      g.owner = source?.id;
      g.ownerT = Date.now();
    }
    if (this.rng() < d.potionChance) {
      const po = this.spawnLoot(m.area, m.x + (this.rng() * 2 - 1), m.y + (this.rng() * 2 - 1), { potion: 1 });
      po.owner = source?.id;
      po.ownerT = Date.now();
    }
    if (this.rng() < d.itemChance * (m.leader ? 1 : 1)) {
      const it = rollItem(this.rng, m.level + (m.leader ? 4 : 0), void 0, m.leader ? void 0 : void 0);
      const l = this.spawnLoot(m.area, m.x + (this.rng() * 2 - 1), m.y + (this.rng() * 2 - 1), { item: it });
      l.owner = source?.id;
      l.ownerT = Date.now();
    }
  }
  spawnLoot(area, x, y, what) {
    const l = {
      id: this.nextId++,
      kind: "loot",
      area,
      x,
      y,
      dir: 0,
      anim: "idle",
      animT: 0,
      hp: 1,
      hpMax: 1,
      dead: false,
      deadT: 0,
      bob: this.rng() * 6,
      item: what.item,
      gold: what.gold,
      potion: what.potion
    };
    this.loots.set(l.id, l);
    this.ev({ k: "spawn", i: l.id, t: "o", x, y, area });
    return l;
  }
  awardXp(p, base, m) {
    if (!p || p.dead) return;
    let targets = [p];
    if (p.partyId) {
      const party = this.parties.get(p.partyId);
      if (party) targets = party.members.map((id) => this.players.get(id)).filter((q) => !!q && q.area === m.area && !q.dead);
      if (!targets.length) targets = [p];
    }
    const share = Math.ceil(base / Math.max(1, targets.length));
    for (const q of targets) {
      const amt = Math.round(base * (q === p ? 1 : 0.8) * (1 + q.stats.xpPct));
      q.xp += amt;
      this.send(q, { t: "you", you: { xp: q.xp } });
      this.ev({ k: "xp", v: amt, toId: q.id });
      while (q.level < MAX_LEVEL && q.xp >= xpForLevel(q.level)) {
        q.xp -= xpForLevel(q.level);
        q.level++;
        q.pendingBoons++;
        this.recompute(q);
        q.hp = q.hpMax;
        q.mp = q.mpMax;
        this.ev({ k: "lvl", lv: q.level, toId: q.id });
        this.ev({ k: "sfx", id: "levelup", x: q.x, y: q.y, area: q.area });
        this.ev({ k: "fx", id: "levelup", x: q.x, y: q.y, area: q.area });
        this.sendBoons(q);
        this.sysMsg(`${q.name} reached level ${q.level}.`);
      }
    }
  }
  sendBoons(p) {
    const pool = [...Object.values(BOON_MAP)].filter((b) => b.cls === "any" || b.cls === p.cls);
    const opts = [];
    const copy = [...pool];
    while (opts.length < 3 && copy.length) {
      const i = Math.floor(this.rng() * copy.length);
      opts.push(copy.splice(i, 1)[0].id);
    }
    this.send(p, { t: "boons", options: opts, pending: p.pendingBoons });
  }
  // ------------------------------------------------------------------ player actions
  hitMonster(src, m, raw, skill, el, crit) {
    if (m.dead || !src) return;
    m.threat.set(src.id, (m.threat.get(src.id) || 0) + raw);
    let dmg = raw * this.armorMult(m.def.armor);
    const shred = m.statuses.filter((s) => s.kind === "shred").reduce((a, s) => a + s.power, 0);
    dmg *= 1 + Math.min(1, shred / 100);
    if (m.leader && this.monsters.get(m.leader) && !this.monsters.get(m.leader).dead) dmg *= 0.9;
    this.damage(m, dmg, src, { el, crit });
    if (src.stats.lifeSteal > 0 && !m.dead) src.hp = Math.min(src.hpMax, src.hp + dmg * src.stats.lifeSteal);
  }
  doAttack(p, targetId, tx, ty) {
    if (p.dead || p.attackT > 0) return;
    const s = p.stats;
    p.attackT = 1 / Math.max(0.4, s.atkSpeed);
    p.anim = "attack";
    p.attackT = p.attackT;
    p.animT = 0;
    let target = targetId ? this.monsters.get(targetId) : void 0;
    if (target && (target.dead || target.area !== p.area || dist(p.x, p.y, target.x, target.y) > 2.6 + target.def.scale)) target = void 0;
    if (!target) {
      const ang = p.dir * Math.PI / 4;
      let best;
      let bd = 1e9;
      for (const m of this.monsters.values()) {
        if (m.area !== p.area || m.dead) continue;
        const d = dist(p.x, p.y, m.x, m.y);
        if (d > 2.6 + m.def.scale) continue;
        const a = Math.atan2(m.y - p.y, m.x - p.x);
        let da = Math.abs((a - ang + Math.PI * 3) % (Math.PI * 2) - Math.PI);
        if (da < 1.2 && d < bd) {
          bd = d;
          best = m;
        }
      }
      target = best;
    }
    this.ev({ k: "sfx", id: "swing", x: p.x, y: p.y, area: p.area });
    if (target) {
      let dmg = s.dmgMin + this.rng() * (s.dmgMax - s.dmgMin);
      const isCrit = this.rng() < s.crit;
      if (isCrit) dmg *= s.critMult;
      const el = p.cls === "emberwright" ? "fire" : p.cls === "nightblade" ? "shadow" : void 0;
      if (el === "fire") dmg *= 1 + s.firePct;
      if (el === "shadow") dmg *= 1 + s.shadowPct;
      this.hitMonster(p, target, dmg, void 0, el, isCrit);
      this.ev({ k: "fx", id: "slash", x: target.x, y: target.y, area: p.area });
      this.ev({ k: "sfx", id: isCrit ? "crit" : "hit_light", x: target.x, y: target.y, area: p.area });
      if (isCrit) this.ev({ k: "shake", v: 0.25, area: p.area });
    } else {
      this.ev({ k: "fx", id: "slash", x: p.x + Math.cos(p.dir * Math.PI / 4) * 1.5, y: p.y + Math.sin(p.dir * Math.PI / 4) * 1.5, area: p.area });
    }
  }
  useSkill(p, id, targetId, tx, ty) {
    const sk = SKILL_MAP[id];
    if (!sk || p.dead) return;
    if (sk.level > p.level) {
      this.send(p, { t: "err", code: "locked", msg: `${sk.name} unlocks at level ${sk.level}.` });
      return;
    }
    const nowMs = Date.now();
    if ((p.cds[id] || 0) > nowMs) return;
    if (p.mp < sk.mana) {
      this.send(p, { t: "err", code: "mana", msg: "Not enough focus." });
      return;
    }
    let target = targetId ? this.monsters.get(targetId) || this.players.get(targetId) : void 0;
    const tX = tx ?? (target ? target.x : p.x + Math.cos(p.dir * Math.PI / 4) * sk.range);
    const tY = ty ?? (target ? target.y : p.y + Math.sin(p.dir * Math.PI / 4) * sk.range);
    if (!sk.self && target && dist(p.x, p.y, tX, tY) > sk.range + 1.5) {
      this.send(p, { t: "err", code: "range", msg: "Out of range." });
      return;
    }
    p.cds[id] = nowMs + sk.cd * 1e3 * (1 - Math.min(0.6, p.stats.cdrPct));
    p.mp -= sk.mana;
    p.dir = dirIndex(tX - p.x, tY - p.y);
    if (sk.cast) {
      p.castT = sk.cast;
      p.anim = "cast";
    } else {
      p.anim = "attack";
      p.animT = 0;
    }
    this.ev({ k: "cd", id, t: p.cds[id] - nowMs });
    this.send(p, { t: "stats", stats: p.stats, hp: Math.round(p.hp), mp: Math.round(p.mp) });
    const el = id.startsWith("e_") ? "fire" : id === "n_poison" || id === "n_mark" || id === "n_strike" || id === "n_execute" || id === "n_fan" || id === "n_veil" ? "shadow" : id === "e_nova" ? "frost" : void 0;
    const mult = el === "fire" ? 1 + p.stats.firePct : el === "shadow" ? 1 + p.stats.shadowPct : el === "frost" ? 1 + p.stats.frostPct : 1;
    const base = (sk.dmg + sk.scale * p.level) * mult;
    const inRadius = (cx, cy, r) => [...this.monsters.values()].filter((m) => m.area === p.area && !m.dead && dist(m.x, m.y, cx, cy) <= r + m.def.scale * 0.5);
    const inCone = (cx, cy, ang, cone, r) => [...this.monsters.values()].filter((m) => {
      if (m.area !== p.area || m.dead) return false;
      const d = dist(m.x, m.y, cx, cy);
      if (d > r + m.def.scale * 0.5) return false;
      const a = Math.atan2(m.y - cy, m.x - cx);
      let da = Math.abs((a - ang + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      return da <= cone / 2;
    });
    switch (sk.kind) {
      case "melee": {
        const tgt = target && target.kind === "monster" ? target : void 0;
        const list = sk.cone ? inCone(p.x, p.y, p.dir * Math.PI / 4, sk.cone, sk.range) : tgt ? [tgt] : inCone(p.x, p.y, p.dir * Math.PI / 4, 1.6, sk.range);
        for (const m of list) {
          let dmg = base * (sk.hits ? 1 : 1);
          if (id === "w_verdict" && m.hp < m.hpMax * 0.5) dmg *= 1.6;
          const isCrit = this.rng() < p.stats.crit;
          if (isCrit) dmg *= p.stats.critMult;
          this.hitMonster(p, m, dmg, id, el, isCrit);
          this.applyStatus(m, sk);
        }
        this.ev({ k: "sfx", id: sk.sfx, x: p.x, y: p.y, area: p.area });
        break;
      }
      case "aoe": {
        const cx = sk.aoeSelf ? p.x : tX, cy = sk.aoeSelf ? p.y : tY;
        const r = sk.radius || 3;
        const ticks = sk.hits || 1;
        for (let h = 0; h < ticks; h++) {
          setTimeout(() => {
            if (p.dead) return;
            for (const m of inRadius(cx, cy, r)) {
              const isCrit = this.rng() < p.stats.crit;
              let dmg = base / Math.max(1, ticks * 0.6) * (isCrit ? p.stats.critMult : 1);
              this.hitMonster(p, m, dmg, id, el, isCrit);
              this.applyStatus(m, sk);
            }
          }, h * 180);
        }
        this.ev({ k: "fx", id: sk.fx, x: cx, y: cy, r, area: p.area });
        this.ev({ k: "sfx", id: sk.sfx, x: cx, y: cy, area: p.area });
        if (sk.status?.kind === "knock") {
          for (const m of inRadius(cx, cy, r)) {
            const d = dist(m.x, m.y, cx, cy) || 1;
            m.x += (m.x - cx) / d * sk.status.power;
            m.y += (m.y - cy) / d * sk.status.power;
            this.collide(m);
          }
        }
        break;
      }
      case "proj": {
        const d = Math.hypot(tX - p.x, tY - p.y) || 1;
        const pr = {
          id: this.nextId++,
          kind: "proj",
          area: p.area,
          x: p.x,
          y: p.y,
          dir: dirIndex(tX - p.x, tY - p.y),
          anim: "fly",
          animT: 0,
          hp: 1,
          hpMax: 1,
          dead: false,
          deadT: 0,
          from: p.id,
          vx: (tX - p.x) / d,
          vy: (tY - p.y) / d,
          speed: sk.proj?.speed || 14,
          dmg: base,
          skill: id,
          pierce: sk.proj?.pierce || 0,
          life: sk.proj?.life || 1.2,
          el,
          hitIds: []
        };
        this.projs.set(pr.id, pr);
        this.ev({ k: "fx", id: sk.fx, x: p.x, y: p.y, tx: tX, ty: tY, area: p.area });
        this.ev({ k: "sfx", id: sk.sfx, x: p.x, y: p.y, area: p.area });
        break;
      }
      case "dash": {
        const tgt = target && target.kind === "monster" ? target : void 0;
        const d = sk.dashDist || 6;
        if (tgt) {
          const a = Math.atan2(tgt.y - p.y, tgt.x - p.x);
          p.x = tgt.x + Math.cos(a) * -1.2;
          p.y = tgt.y + Math.sin(a) * -1.2;
        } else {
          p.x += Math.cos(p.dir * Math.PI / 4) * d;
          p.y += Math.sin(p.dir * Math.PI / 4) * d;
        }
        this.collide(p);
        for (const m of inRadius(p.x, p.y, 2.6)) {
          const isCrit = this.rng() < p.stats.crit;
          this.hitMonster(p, m, base * (isCrit ? p.stats.critMult : 1), id, el, isCrit);
        }
        this.ev({ k: "fx", id: sk.fx, x: p.x, y: p.y, area: p.area });
        this.ev({ k: "sfx", id: sk.sfx, x: p.x, y: p.y, area: p.area });
        break;
      }
      case "buff": {
        if (sk.buff) p.buffs.push({ stat: sk.buff.stat, pct: sk.buff.pct, until: nowMs + sk.buff.dur * 1e3 });
        if (sk.status) this.applyStatus(p, sk);
        this.ev({ k: "fx", id: sk.fx, x: p.x, y: p.y, area: p.area });
        this.ev({ k: "sfx", id: sk.sfx, x: p.x, y: p.y, area: p.area });
        break;
      }
      case "heal": {
        const near = this.playersInArea(p.area).filter((q) => dist(q.x, q.y, p.x, p.y) < 9);
        for (const q of near) {
          const amt = q.hpMax * (sk.healPct || 0.2);
          q.hp = Math.min(q.hpMax, q.hp + amt);
          this.ev({ k: "heal", a: q.id, v: Math.round(amt), area: p.area, pos: { x: q.x, y: q.y } });
        }
        this.ev({ k: "fx", id: sk.fx, x: p.x, y: p.y, r: 9, area: p.area });
        this.ev({ k: "sfx", id: sk.sfx, x: p.x, y: p.y, area: p.area });
        break;
      }
      case "summon": {
        if (sk.summons) for (let i = 0; i < sk.summons.count; i++) {
          const a = this.rng() * Math.PI * 2;
          const g = this.spawnMonster(p.area, sk.summons.id, p.x + Math.cos(a) * 2, p.y + Math.sin(a) * 2, false);
          this.ev({ k: "spawn", i: g.id, t: "m", x: g.x, y: g.y, c: g.type, l: g.level, n: g.name, area: p.area });
        }
        break;
      }
    }
    this.send(p, { t: "stats", stats: p.stats, hp: Math.round(p.hp), mp: Math.round(p.mp) });
  }
  applyStatus(m, sk) {
    if (sk.status) {
      const st = m.statuses || [];
      st.push({ kind: sk.status.kind, until: Date.now() + sk.status.dur * 1e3, power: sk.status.power });
      m.statuses = st;
      if (sk.status.kind === "burn") m.burn = { until: Date.now() + sk.status.dur * 1e3, dps: sk.status.power };
      if (sk.status.kind === "poison") m.poison = { until: Date.now() + sk.status.dur * 1e3, dps: sk.status.power * 1.2 };
    }
    if (sk.dot && m.kind === "monster") {
      m.poison = { until: Date.now() + sk.dot.dur * 1e3, dps: sk.dot.dps };
    }
  }
  respawnPlayer(p) {
    p.dead = false;
    p.hp = p.hpMax;
    p.mp = p.mpMax;
    p.area = "town";
    p.x = CLASSES[p.cls].spawn.x;
    p.y = CLASSES[p.cls].spawn.y;
    p.tx = p.x;
    p.ty = p.y;
    p.moving = false;
    p.buffs = [];
    p.statuses = [];
    p.burn = void 0;
    p.poison = void 0;
    this.ev({ k: "res", i: p.id, x: p.x, y: p.y, area: "town" });
    this.send(p, { t: "area", id: "town", name: AREAS.town.name, sub: AREAS.town.sub });
    this.send(p, { t: "you", you: { hp: p.hp, mp: p.mp, area: "town", x: p.x, y: p.y } });
    this.send(p, { t: "stats", stats: p.stats, hp: p.hp, mp: p.mp });
  }
  // ------------------------------------------------------------------ inventory
  equip(p, uid) {
    const idx = p.inv.findIndex((i) => i.uid === uid);
    if (idx < 0) return;
    const it = p.inv[idx];
    if (it.cls && it.cls !== p.cls) {
      this.send(p, { t: "err", code: "cls", msg: "Only your class can wield that." });
      return;
    }
    const cur = p.eq[it.slot];
    p.inv.splice(idx, 1);
    p.eq[it.slot] = it;
    if (cur) p.inv.push(cur);
    this.recompute(p);
    this.sendInv(p);
    this.ev({ k: "equip", toId: p.id });
  }
  unequip(p, slot) {
    const it = p.eq[slot];
    if (!it) return;
    p.eq[slot] = null;
    p.inv.push(it);
    this.recompute(p);
    this.sendInv(p);
  }
  sendInv(p) {
    this.send(p, { t: "inv", inv: p.inv, eq: p.eq, gold: p.gold, potions: p.potions });
  }
  sell(p, uids) {
    let gained = 0;
    for (const uid of uids) {
      const i = p.inv.findIndex((x) => x.uid === uid);
      if (i >= 0) {
        gained += p.inv[i].gold;
        p.inv.splice(i, 1);
      } else {
        for (const slot of SLOTS) {
          const it = p.eq[slot];
          if (it && it.uid === uid) {
            p.eq[slot] = null;
            gained += it.gold;
          }
        }
      }
    }
    p.gold += gained;
    this.recompute(p);
    this.sendInv(p);
    this.send(p, { t: "gold", v: gained, total: p.gold });
    this.ev({ k: "sfx", id: "gold", toId: p.id });
  }
  buy(p, baseName) {
    const cost = 20 + baseName.length * 3 + p.level * 4;
    if (p.gold < cost) {
      this.send(p, { t: "err", code: "gold", msg: "Not enough gold." });
      return;
    }
    const rng = mulberry32(Date.now() & 65535);
    const it = rollItem(rng, Math.max(1, p.level), void 0, "uncommon");
    it.base = baseName;
    it.name = baseName;
    p.gold -= cost;
    p.inv.push(it);
    this.sendInv(p);
    this.send(p, { t: "gold", v: -cost, total: p.gold });
  }
  usePotion(p) {
    if (p.potions <= 0) {
      this.send(p, { t: "err", code: "potion", msg: "No draughts left." });
      return;
    }
    if ((p.cds["__potion"] || 0) > Date.now()) return;
    p.potions--;
    p.cds["__potion"] = Date.now() + POTION.cd * 1e3;
    const amt = p.hpMax * POTION.heal;
    p.hp = Math.min(p.hpMax, p.hp + amt);
    this.ev({ k: "heal", a: p.id, v: Math.round(amt), area: p.area, pos: { x: p.x, y: p.y } });
    this.ev({ k: "sfx", id: "potion", toId: p.id });
    this.sendInv(p);
    this.send(p, { t: "stats", stats: p.stats, hp: Math.round(p.hp), mp: Math.round(p.mp) });
  }
  pickup(p, id) {
    const l = this.loots.get(id);
    if (!l || l.area !== p.area || p.dead) return;
    if (dist(p.x, p.y, l.x, l.y) > 3) {
      this.send(p, { t: "err", code: "range", msg: "Too far." });
      return;
    }
    if (l.owner && l.owner !== p.id && Date.now() - (l.ownerT || 0) < 8e3) {
      this.send(p, { t: "err", code: "loot", msg: "Someone else claimed that." });
      return;
    }
    this.loots.delete(id);
    this.ev({ k: "despawn", i: id, area: p.area });
    if (l.item) {
      p.inv.push(l.item);
      this.sendInv(p);
      this.ev({ k: "loot", item: l.item, toId: p.id });
      this.ev({ k: "sfx", id: "loot", toId: p.id });
    }
    if (l.gold) {
      p.gold += l.gold;
      this.sendInv(p);
      this.ev({ k: "gold", v: l.gold, total: p.gold, toId: p.id });
    }
    if (l.potion) {
      p.potions += l.potion;
      this.sendInv(p);
      this.ev({ k: "loot", potion: l.potion, toId: p.id });
    }
  }
  // ------------------------------------------------------------------ portals / areas
  usePortal(p, id) {
    const def = AREAS[p.area];
    const portal = def.portals.find((x) => x.id === id);
    if (!portal) return;
    if (portal.level && p.level < portal.level) {
      this.send(p, { t: "err", code: "level", msg: `${portal.label} requires level ${portal.level}.` });
      return;
    }
    const from = p.area;
    p.area = portal.to;
    const back = AREAS[portal.to].portals.find((x) => x.to === from);
    p.x = back ? back.x + 2 : 0;
    p.y = back ? back.y + 2 : 0;
    this.collide(p);
    p.tx = p.x;
    p.ty = p.y;
    p.moving = false;
    this.send(p, { t: "area", id: p.area, name: AREAS[p.area].name, sub: AREAS[p.area].sub });
    this.ev({ k: "sfx", id: "portal", toId: p.id });
    this.ev({ k: "fx", id: "portal", x: p.x, y: p.y, area: p.area });
    this.send(p, { t: "stats", stats: p.stats, hp: Math.round(p.hp), mp: Math.round(p.mp) });
  }
  // ------------------------------------------------------------------ parties
  partyOp(p, op, name, id) {
    if (op === "invite") {
      const q = [...this.players.values()].find((x) => x.name.toLowerCase() === (name || "").toLowerCase());
      if (!q) {
        this.send(p, { t: "err", code: "party", msg: "No one by that name." });
        return;
      }
      if (!q.invites.includes(p.id)) q.invites.push(p.id);
      this.send(q, { t: "party", op: "invite", text: `${p.name} invites you to a party. Type /accept to join.` });
      this.send(p, { t: "err", code: "party", msg: `Invited ${q.name}.` });
      return;
    }
    if (op === "accept") {
      const inviterId = p.invites.shift();
      const src = inviterId ? this.players.get(inviterId) : void 0;
      if (!src || src.dead) {
        this.send(p, { t: "err", code: "party", msg: "No pending invite." });
        return;
      }
      this.joinParty(p, src);
      this.sysMsg(`${p.name} joined ${src.name}'s party.`);
      return;
    }
    if (op === "leave") this.leaveParty(p);
  }
  joinParty(a, b) {
    let party = this.parties.get(a.partyId || -1);
    if (!party) party = this.parties.get(b.partyId || -1);
    if (!party) {
      party = { id: this.nextId++, members: [], leader: a.id };
      this.parties.set(party.id, party);
    }
    if (!party.members.includes(a.id)) party.members.push(a.id);
    if (!party.members.includes(b.id)) party.members.push(b.id);
    a.partyId = party.id;
    b.partyId = party.id;
    this.sendParty(party);
  }
  leaveParty(p) {
    if (!p.partyId) return;
    const party = this.parties.get(p.partyId);
    p.partyId = void 0;
    if (party) {
      party.members = party.members.filter((id) => id !== p.id);
      if (!party.members.length) this.parties.delete(party.id);
      else {
        if (party.leader === p.id) party.leader = party.members[0];
        this.sendParty(party);
      }
    }
    this.send(p, { t: "party", op: "leave", text: "You leave the party.", members: [] });
  }
  sendParty(party) {
    for (const id of party.members) {
      const p = this.players.get(id);
      if (!p) continue;
      this.send(p, {
        t: "party",
        op: "state",
        text: "",
        members: party.members.map((mid) => {
          const q = this.players.get(mid);
          return { id: q.id, name: q.name, level: q.level, hp: Math.round(q.hp), hpMax: q.hpMax, cls: q.cls, leader: party.leader === mid };
        })
      });
    }
  }
  // ------------------------------------------------------------------ trading
  tradeKey(a, b) {
    return a < b ? `${a}:${b}` : `${b}:${a}`;
  }
  tradeState(p) {
    for (const [k, v] of this.trades) if (v.a === p.id || v.b === p.id) return v;
    return void 0;
  }
  tradeOp(p, op, targetId, uid, gold) {
    if (op === "request") {
      const q = this.players.get(targetId || -1);
      if (!q || q === p || q.dead) {
        this.send(p, { t: "err", code: "trade", msg: "No such player." });
        return;
      }
      if (this.tradeState(p)) {
        this.send(p, { t: "err", code: "trade", msg: "Already trading." });
        return;
      }
      const st2 = { a: p.id, b: q.id, ga: 0, gb: 0, ia: [], ib: [], ra: false, rb: false };
      this.trades.set(this.tradeKey(p.id, q.id), st2);
      this.sendTrade(st2);
      this.send(q, { t: "err", code: "trade", msg: `${p.name} wants to trade. /trade accept to join.` });
      this.tradePending = this.tradePending || /* @__PURE__ */ new Map();
      this.tradePending.set(q.id, p.id);
      return;
    }
    const st = this.tradeState(p);
    if (op === "accept") {
      const pend = this.tradePending?.get(p.id);
      if (!pend) {
        this.send(p, { t: "err", code: "trade", msg: "No trade request." });
        return;
      }
      const q = this.players.get(pend);
      if (!q) return;
      this.tradePending?.delete(p.id);
      const key = this.tradeKey(p.id, q.id);
      let s = this.trades.get(key);
      if (!s) {
        s = { a: p.id, b: q.id, ga: 0, gb: 0, ia: [], ib: [], ra: false, rb: false };
        this.trades.set(key, s);
      }
      this.sendTrade(s);
      return;
    }
    if (!st) {
      this.send(p, { t: "err", code: "trade", msg: "Not trading." });
      return;
    }
    const mine = st.a === p.id ? "a" : "b";
    if (op === "add" && uid != null) {
      const i = p.inv.findIndex((x) => x.uid === uid);
      if (i < 0) return;
      const it = p.inv.splice(i, 1)[0];
      st[mine === "a" ? "ia" : "ib"].push(it.uid);
      st["item_" + mine] = st["item_" + mine] || [];
      st["item_" + mine].push(it);
      st.ra = false;
    } else if (op === "remove" && uid != null) {
      const arr = st["item_" + mine];
      if (arr) {
        const i = arr.findIndex((x) => x.uid === uid);
        if (i >= 0) {
          const it = arr.splice(i, 1)[0];
          p.inv.push(it);
          st.ra = false;
        }
      }
    } else if (op === "ready") {
      if (mine === "a") st.ra = true;
      else st.rb = true;
      if (st.ra && st.rb) this.completeTrade(st);
    } else if (op === "gold") {
      const amt = clamp(Math.floor(gold || 0), 0, p.gold);
      if (mine === "a") st.ga = amt;
      else st.gb = amt;
      st.ra = false;
    } else if (op === "cancel") {
      this.cancelTrade(st);
      return;
    }
    this.sendTrade(st);
  }
  tradePending = null;
  cancelTrade(st) {
    for (const id of [st.a, st.b]) {
      const p = this.players.get(id);
      if (!p) continue;
      const mine = st.a === id ? "a" : "b";
      const arr = st["item_" + mine];
      if (arr) for (const it of arr) p.inv.push(it);
      p.gold += mine === "a" ? st.ga : st.gb;
      this.sendInv(p);
      this.send(p, { t: "trade", op: "cancel", text: "Trade cancelled.", state: null });
    }
    this.trades.delete(this.tradeKey(st.a, st.b));
  }
  completeTrade(st) {
    const A = this.players.get(st.a), B = this.players.get(st.b);
    if (!A || !B) {
      this.trades.delete(this.tradeKey(st.a, st.b));
      return;
    }
    const ia = st.item_a || [];
    const ib = st.item_b || [];
    for (const it of ia) B.inv.push(it);
    for (const it of ib) A.inv.push(it);
    A.gold -= st.ga;
    B.gold -= st.gb;
    A.gold += st.gb;
    B.gold += st.ga;
    A.tradeWith = void 0;
    B.tradeWith = void 0;
    this.trades.delete(this.tradeKey(st.a, st.b));
    for (const p of [A, B]) {
      this.sendInv(p);
      this.recompute(p);
      this.send(p, { t: "trade", op: "done", text: "Trade complete.", state: null });
    }
    this.sysMsg(`${A.name} and ${B.name} finished trading.`);
  }
  sendTrade(st) {
    const pack = (st2) => ({
      a: st2.a,
      b: st2.b,
      ga: st2.ga,
      gb: st2.gb,
      ra: st2.ra,
      rb: st2.rb,
      ia: (st2.item_a || []).map((it) => it),
      ib: (st2.item_b || []).map((it) => it)
    });
    for (const id of [st.a, st.b]) {
      const p = this.players.get(id);
      if (!p) continue;
      this.send(p, { t: "trade", op: "state", text: "", state: pack(st) });
    }
  }
  // ------------------------------------------------------------------ snapshots
  snapshot(p) {
    const out = [];
    const cx = p.x, cy = p.y;
    out.push({ i: p.id, x: r2(p.x), y: r2(p.y), d: p.dir, a: animCode(p), h: p.hpMax ? p.hp / p.hpMax : 1, t: "p", c: p.cls, l: p.level, n: p.name, e: equipSig(p) });
    for (const q of this.players.values()) {
      if (q === p || q.area !== p.area) continue;
      if (dist2(q.x, q.y, cx, cy) > VIEW * VIEW) continue;
      out.push({ i: q.id, x: r2(q.x), y: r2(q.y), d: q.dir, a: animCode(q), h: q.hpMax ? q.hp / q.hpMax : 1, t: "p", c: q.cls, l: q.level, n: q.name, e: equipSig(q) });
    }
    for (const m of this.monsters.values()) {
      if (m.area !== p.area || m.dead) continue;
      if (dist2(m.x, m.y, cx, cy) > VIEW * VIEW) continue;
      out.push({ i: m.id, x: r2(m.x), y: r2(m.y), d: m.dir, a: animCode(m), h: m.hpMax ? m.hp / m.hpMax : 1, t: "m", c: m.type, l: m.level, n: m.name, b: m.bossPhase, s: statusBits(m) });
    }
    for (const n of this.npcs.values()) {
      if (n.area !== p.area) continue;
      if (dist2(n.x, n.y, cx, cy) > VIEW * VIEW) continue;
      out.push({ i: n.id, x: r2(n.x), y: r2(n.y), d: n.dir, a: animCode(n), h: 1, t: "n", c: n.npcType, n: npcName(n.npcType) });
    }
    for (const l of this.loots.values()) {
      if (l.area !== p.area) continue;
      if (dist2(l.x, l.y, cx, cy) > VIEW * VIEW) continue;
      out.push({ i: l.id, x: r2(l.x), y: r2(l.y), d: 0, a: 0, h: 1, t: "n", c: l.item ? "drop_item" : l.gold ? "drop_gold" : "drop_potion", n: l.item ? l.item.name : "" });
    }
    for (const pr of this.projs.values()) {
      if (pr.area !== p.area) continue;
      out.push({ i: pr.id, x: r2(pr.x), y: r2(pr.y), d: pr.dir, a: 0, h: 1, t: "n", c: "proj_" + (pr.el || "phys") });
    }
    return out;
  }
  flushEvents() {
    const evs = this.events;
    this.events = [];
    return evs;
  }
};
function r2(v) {
  return Math.round(v * 100) / 100;
}
function animCode(e) {
  switch (e.anim) {
    case "idle":
      return 0;
    case "walk":
      return 1;
    case "attack":
      return 2;
    case "cast":
      return 3;
    case "hurt":
      return 4;
    case "dead":
      return 5;
    default:
      return 0;
  }
}
function equipSig(p) {
  const w = p.eq.weapon?.weapon === "sword" ? 1 : p.eq.weapon?.weapon === "staff" ? 2 : p.eq.weapon?.weapon === "dagger" ? 3 : 0;
  const armorTier = Math.min(3, Math.floor((p.eq.chest?.ilvl || 0) / 6));
  let glow = 0;
  for (const s of SLOTS) {
    const r = p.eq[s]?.rarity;
    if (r === "epic") glow = Math.max(glow, 1);
    if (r === "legendary") glow = Math.max(glow, 2);
  }
  return w | armorTier << 2 | glow << 4;
}
function statusBits(m) {
  let b = 0;
  const now = Date.now();
  for (const s of m.statuses) {
    if (s.until <= now) continue;
    if (s.kind === "stun") b |= 1;
    if (s.kind === "root") b |= 2;
    if (s.kind === "burn") b |= 4;
    if (s.kind === "poison") b |= 8;
    if (s.kind === "shred") b |= 16;
  }
  return b;
}
function npcName(t) {
  return t === "smith" ? "Hask the Smith" : t === "apothecary" ? "Mora" : t === "broker" ? "Old Renn" : "Townsfolk";
}

// src/server/index.ts
var DIST = path2.join(process.cwd(), "dist");
var MIME = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".css": "text/css",
  ".png": "image/png",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".wasm": "application/wasm"
};
var game = new Game();
var server = http.createServer((req, res) => {
  let url = (req.url || "/").split("?")[0];
  if (url === "/") url = "/index.html";
  const file = path2.join(DIST, url);
  if (!file.startsWith(DIST)) {
    res.writeHead(403);
    res.end();
    return;
  }
  fs2.readFile(file, (err, buf) => {
    if (err) {
      res.writeHead(404, { "content-type": "text/plain" });
      res.end("not found");
      return;
    }
    res.writeHead(200, { "content-type": MIME[path2.extname(file)] || "application/octet-stream", "cache-control": "no-cache" });
    res.end(buf);
  });
});
var wss = new WebSocketServer({ noServer: true });
server.on("upgrade", (req, socket, head) => {
  wss.handleUpgrade(req, socket, head, (ws) => {
    wss.emit("connection", ws, req);
  });
});
var conns = /* @__PURE__ */ new Map();
function send(conn, m) {
  if (conn.ws.readyState === 1) {
    try {
      conn.ws.send(JSON.stringify(m));
    } catch {
    }
  }
}
function worldInfo() {
  return {
    areas: Object.values(AREAS).map((a) => ({ id: a.id, name: a.name, sub: a.sub, minLevel: a.minLevel })),
    players: game.players.size,
    uptime: Math.floor(game.t / 1e3),
    version: VERSION,
    bossHp: game.boss && !game.boss.dead ? Math.round(game.boss.hp) : 0,
    bossMax: game.boss?.hpMax || 0,
    bossName: game.boss?.name,
    bossPhase: game.boss?.bossPhase || 0,
    remembers: game.bossMemory
  };
}
function youInfo(p) {
  return {
    id: p.id,
    name: p.name,
    cls: p.cls,
    level: p.level,
    xp: p.xp,
    xpNext: xpForLevel(p.level),
    hp: Math.round(p.hp),
    hpMax: p.hpMax,
    mp: Math.round(p.mp),
    mpMax: p.mpMax,
    gold: p.gold,
    stats: p.stats,
    inv: p.inv,
    eq: p.eq,
    boons: p.boons,
    area: p.area,
    token: p.token,
    potions: p.potions,
    skillLevels: {},
    pendingBoons: p.pendingBoons
  };
}
wss.on("connection", (ws) => {
  const conn = { ws, player: null, msgs: [], alive: true };
  conns.set(ws, conn);
  ws.on("pong", () => {
    conn.alive = true;
  });
  ws.on("message", (raw) => {
    let msg;
    try {
      msg = JSON.parse(String(raw));
    } catch {
      return;
    }
    const nowMs = Date.now();
    conn.msgs = conn.msgs.filter((t) => nowMs - t < 1e3);
    if (conn.msgs.length > 40) {
      send(conn, { t: "err", code: "rate", msg: "Slow down." });
      return;
    }
    conn.msgs.push(nowMs);
    handle(conn, msg);
  });
  ws.on("close", () => {
    conns.delete(ws);
    const p = conn.player;
    if (p) {
      game.detach(p);
    }
  });
  ws.on("error", () => {
  });
});
function handle(conn, msg) {
  if (msg.t === "hello") {
    if (conn.player) return;
    const name = String(msg.name || "").replace(/[^\w \-'’]/g, "").trim().slice(0, 16);
    const cls = CLASSES[msg.cls] ? msg.cls : "warden";
    if (!name || name.length < 2) {
      send(conn, { t: "err", code: "name", msg: "Name must be 2-16 characters." });
      conn.ws.close();
      return;
    }
    let p2 = null;
    if (msg.token && game.byToken.has(msg.token)) {
      const rec = game.byToken.get(msg.token);
      const online = [...game.players.values()].find((q) => q.token === msg.token);
      if (online) {
        const oc = [...conns.entries()].find(([, c]) => c.player === online);
        if (oc) {
          oc[1].ws.close();
          conns.delete(oc[0]);
        }
        game.detach(online);
      }
      p2 = game.createPlayer(rec.name, rec.cls, msg.token, rec);
    } else {
      p2 = game.createPlayer(name, cls, "tok_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36));
    }
    if (!p2) {
      send(conn, { t: "err", code: "join", msg: "Could not join." });
      conn.ws.close();
      return;
    }
    conn.player = p2;
    p2.conn = conn.ws;
    p2.dead = false;
    send(conn, { t: "welcome", you: youInfo(p2), world: worldInfo(), tick: game.t });
    send(conn, { t: "inv", inv: p2.inv, eq: p2.eq, gold: p2.gold, potions: p2.potions });
    send(conn, { t: "stats", stats: p2.stats, hp: Math.round(p2.hp), mp: Math.round(p2.mp) });
    send(conn, { t: "area", id: p2.area, name: AREAS[p2.area].name, sub: AREAS[p2.area].sub });
    if (p2.pendingBoons > 0) game.sendBoons(p2);
    game.sysMsg(`${p2.name} arrives in Emberhold.`);
    game.save();
    return;
  }
  const p = conn.player;
  if (!p) return;
  if (p.dead && msg.t !== "respawn" && msg.t !== "ping" && msg.t !== "chat") return;
  switch (msg.t) {
    case "move": {
      const x = Number(msg.x), y = Number(msg.y);
      if (!isFinite(x) || !isFinite(y)) return;
      p.tx = Math.max(-100, Math.min(100, x));
      p.ty = Math.max(-100, Math.min(100, y));
      p.moving = true;
      break;
    }
    case "stop":
      p.moving = false;
      break;
    case "attack":
      game.doAttack(p, msg.target, msg.x, msg.y);
      break;
    case "skill":
      game.useSkill(p, String(msg.id), msg.target, msg.x, msg.y);
      break;
    case "pickup":
      game.pickup(p, Number(msg.i));
      break;
    case "interact": {
      if (msg.kind === "portal") game.usePortal(p, String(msg.id));
      else if (msg.kind === "vendor" && p.area === "town") {
        send(conn, { t: "shop", items: shopItems(p) });
      }
      break;
    }
    case "chat": {
      const text = String(msg.text || "").slice(0, 200);
      if (!text.trim()) break;
      if (text.startsWith("/")) {
        handleSlash(p, text);
        break;
      }
      if (msg.ch === "party") {
        if (!p.partyId) {
          send(conn, { t: "err", code: "chat", msg: "You are not in a party." });
          break;
        }
        game.chat(p, text, "party");
        break;
      }
      game.chat(p, text, "say");
      break;
    }
    case "party":
      game.partyOp(p, msg.op, msg.name, msg.id);
      break;
    case "trade":
      game.tradeOp(p, msg.op, msg.target, msg.uid, msg.gold);
      break;
    case "equip":
      game.equip(p, Number(msg.uid));
      break;
    case "unequip":
      game.unequip(p, String(msg.slot));
      break;
    case "sell":
      game.sell(p, (msg.uids || []).map(Number));
      break;
    case "buy":
      game.buy(p, String(msg.base));
      break;
    case "potion":
      game.usePotion(p);
      break;
    case "boon": {
      if (p.pendingBoons <= 0) break;
      p.boons.push(String(msg.id));
      p.pendingBoons--;
      game.recompute(p);
      send(conn, { t: "you", you: { boons: p.boons, pendingBoons: p.pendingBoons } });
      game.sendBoons(p);
      break;
    }
    case "respawn":
      if (p.dead) game.respawnPlayer(p);
      break;
    case "ping":
      send(conn, { t: "pong", ts: msg.ts });
      break;
    case "emote":
      break;
  }
}
function handleSlash(p, text) {
  const parts = text.trim().split(/\s+/);
  const cmd = parts[0].toLowerCase();
  if (cmd === "/accept") game.partyOp(p, "accept");
  else if (cmd === "/leave") game.leaveParty(p);
  else if (cmd === "/p") {
    const t = parts.slice(1).join(" ");
    if (t && p.partyId) game.chat(p, t, "party");
  } else if (cmd === "/w") {
    const [to, ...rest] = parts.slice(1);
    const t = rest.join(" ");
    const q = [...game.players.values()].find((x) => x.name.toLowerCase() === (to || "").toLowerCase());
    if (q && t) game.chat(p, t, "whisper", q.name);
  } else if (cmd === "/help") {
    game.sysMsgLocal(p, "Commands: /p <msg> party, /w <name> <msg> whisper, /accept, /leave, /trade <name>, /who");
  } else if (cmd === "/who") {
    game.sysMsgLocal(p, "Online: " + [...game.players.values()].map((q) => `${q.name}(${q.level})`).join(", "));
  } else {
    game.sysMsgLocal(p, "Unknown command. /help");
  }
}
function shopItems(p) {
  return [
    { base: "Iron Greatsword", slot: "weapon", cost: 120 + p.level * 6 },
    { base: "Emberglass Staff", slot: "weapon", cost: 120 + p.level * 6 },
    { base: "Whisperblades", slot: "weapon", cost: 120 + p.level * 6 },
    { base: "Tower Shield", slot: "offhand", cost: 90 + p.level * 5 },
    { base: "Chainmail", slot: "chest", cost: 100 + p.level * 5 },
    { base: "Iron Helm", slot: "helm", cost: 70 + p.level * 4 },
    { base: "Striders", slot: "boots", cost: 60 + p.level * 4 },
    { base: "Signet of Ash", slot: "ring", cost: 80 + p.level * 4 },
    { base: "Hollow Pendant", slot: "amulet", cost: 90 + p.level * 5 }
  ];
}
var TICK_MS = 50;
var last = Date.now();
setInterval(() => {
  const nowMs = Date.now();
  let dt = (nowMs - last) / 1e3;
  last = nowMs;
  dt = Math.min(0.12, dt);
  game.tick(dt);
}, TICK_MS);
setInterval(() => {
  const evs = game.flushEvents();
  for (const [, conn] of conns) {
    const p = conn.player;
    if (!p || !p.conn) continue;
    const ents = game.snapshot(p);
    const ev = evs.filter((e) => {
      if (e.toId != null) return e.toId === p.id;
      if (e.area) return e.area === p.area;
      if (e.pos) return Math.hypot(e.pos.x - p.x, e.pos.y - p.y) < 46;
      return true;
    });
    send(conn, { t: "snap", s: Math.floor(game.t / 66), time: Date.now(), ents, ev });
  }
}, 1e3 / 15);
setInterval(() => game.save(), 1e4);
setInterval(() => {
  for (const [ws, c] of conns) {
    if (!c.alive) {
      try {
        ws.terminate();
      } catch {
      }
      conns.delete(ws);
      continue;
    }
    c.alive = false;
    try {
      ws.ping();
    } catch {
    }
  }
}, 15e3);
function shutdown() {
  try {
    game.save();
  } catch {
  }
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
var port = Number(process.argv.includes("--port") ? process.argv[process.argv.indexOf("--port") + 1] : process.env.PORT || 8080);
server.listen(port, "127.0.0.1", () => {
  console.log(`[cinderreach] listening on http://127.0.0.1:${port}/  (ws on same port)`);
});
