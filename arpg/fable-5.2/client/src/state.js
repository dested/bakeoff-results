// The one shared client-side game state object. net.js fills it from the server,
// the renderer / UI / audio read it and listen to its events. See PROTOCOL.md.
import { getWorld } from '../../shared/world.js';

export function createState() {
  const listeners = new Map();
  const G = {
  world: getWorld(),
  now: 0,            // client clock in seconds (performance.now()/1000), set once per frame
  dt: 0,
  connected: false,
  joined: false,
  realm: 'main',
  film: false,

  myId: 0,
  me: null,          // own player entity (same object as entities.get(myId)); x/y are client-predicted
  entities: new Map(),     // id -> Ent
  projectiles: new Map(),  // pid -> {id, kind, x, y, vx, vy, ttl, owner, born, homing}

  char: null,        // character sheet (see PROTOCOL.md "Char")
  inv: null,         // { items: Array(INV_SIZE) of item|null, equip: {slot: item|null} }
  cds: {},           // skillId|'flask' -> { end: seconds on G.now clock, dur: seconds }
  party: null,       // { id, leader, members:[{id,name,cls,lvl}] } | null
  partyPos: new Map(), // id -> {x,y,hp,mhp,lvl,zone}
  invites: [],       // pending party invites [{id,name}]
  trade: null,       // trade window state | null
  tradeReqs: [],     // pending trade requests [{id,name}]
  chatLog: [],       // [{ch, from, fromId, text, t}]
  zone: 0,           // zone id the player is standing in
  dead: false,
  boss: null,        // {id, hp, mhp, phase, name} while the boss is in view
  ping: 0,           // ms round trip

  mouse: { x: 0, y: 0, wx: 0, wy: 0, hover: 0, down: false },  // screen px, world point under cursor, hovered entity id
  cam: { zoom: 1, shake: 0, lookX: 0, lookY: 0, yaw: 0 },         // film/juice controls read by the renderer
  settings: { sfx: 0.8, music: 0.5, shake: true },

  on(evt, fn) { let a = listeners.get(evt); if (!a) listeners.set(evt, (a = [])); a.push(fn); return fn; },
  off(evt, fn) { const a = listeners.get(evt); if (a) { const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } },
  emit(evt, a, b, c, d) { const l = listeners.get(evt); if (l) for (let i = 0; i < l.length; i++) { try { l[i](a, b, c, d); } catch (e) { console.error('listener', evt, e); } } },

  send(msg) {},      // replaced by net.js: send a protocol message (array)
  act: {},           // high level actions, filled by net.js / input.js (see PROTOCOL.md)
  };
  return G;
}

// The browser game uses this singleton. Bots and film extras create their own with createState().
export const G = createState();
if (typeof window !== 'undefined') window.G = G;
