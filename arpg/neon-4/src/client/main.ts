import { CLASSES } from '../shared/classes';
import { dist } from '../shared/physics';
import type { ClassId, SkillSlot } from '../shared/types';
import { TOWN_SPAWN } from '../shared/world';
import { SoundEngine } from './audio';
import { FilmDirector } from './film';
import { GameNet } from './net';
import { IsometricEngine } from './renderer/engine';
import { renderIconSvg } from './renderer/icons';
import { HudController } from './ui/hud';
import { PanelController } from './ui/panels';

const params = new URLSearchParams(location.search);
const isFilmMode = params.get('film') === '1';

const canvasWrap = document.getElementById('canvas-wrap')!;
const loginOverlay = document.getElementById('login-overlay')!;
const hudRoot = document.getElementById('hud')!;
const nameInput = document.getElementById('hero-name-input') as HTMLInputElement;
const returningBadge = document.getElementById('returning-badge')!;
const classPicker = document.getElementById('class-picker')!;
const enterBtn = document.getElementById('btn-enter-world') as HTMLButtonElement;
const loginError = document.getElementById('login-error')!;
const chatInput = document.getElementById('chat-input') as HTMLInputElement;
const chatChannel = document.getElementById('chat-channel') as HTMLSelectElement;

const engine = new IsometricEngine(canvasWrap);
const net = new GameNet();
const audio = new SoundEngine();
const hud = new HudController();
const panels = new PanelController(net, () => audio.playUiClick());

let selectedClass: ClassId = (localStorage.getItem('vm_last_class') as ClassId) || 'ironbound';
if (!CLASSES[selectedClass]) selectedClass = 'ironbound';
let inWorld = false;

// ==================== BUILD CLASS PICKER ON DROP-IN SCREEN ====================
function renderClassPicker(): void {
  classPicker.innerHTML = '';
  for (const cls of Object.values(CLASSES)) {
    const card = document.createElement('div');
    card.className = `class-card ${selectedClass === cls.id ? 'selected' : ''}`;
    const skillMini = (['lmb', 'rmb', 'q', 'w', 'e', 'r'] as SkillSlot[])
      .map((s) => renderIconSvg(cls.skills[s].icon, 26))
      .join('');
    card.innerHTML = `
      <h3>${cls.name}</h3>
      <div class="cls-role" style="color:${cls.accentColor}">${cls.title} · ${cls.resourceName}</div>
      <p>${cls.description}</p>
      <div class="class-skills-mini">${skillMini}</div>
    `;
    card.onclick = () => {
      audio.unlock();
      audio.playUiClick();
      selectedClass = cls.id;
      renderClassPicker();
    };
    classPicker.appendChild(card);
  }
}

renderClassPicker();
nameInput.value = isFilmMode ? 'Aldric' : localStorage.getItem('vm_last_name') || '';

// Live returning hero check when typing a name
let previewTimer: ReturnType<typeof setTimeout> | null = null;
const checkReturningName = () => {
  const n = nameInput.value.trim();
  if (n.length < 2) {
    returningBadge.classList.add('hidden');
    return;
  }
  fetch(`/api/character?name=${encodeURIComponent(n)}`)
    .then((r) => r.json())
    .then((d) => {
      if (d && d.exists) {
        returningBadge.textContent = `Returning Hero Found: Lv.${d.level} ${CLASSES[d.classId as ClassId]?.name || d.classId} — Click Enter to Resume!`;
        returningBadge.classList.remove('hidden');
        if (CLASSES[d.classId as ClassId]) {
          selectedClass = d.classId;
          renderClassPicker();
        }
      } else {
        returningBadge.classList.add('hidden');
      }
    })
    .catch(() => {});
};

nameInput.addEventListener('input', () => {
  if (previewTimer) clearTimeout(previewTimer);
  previewTimer = setTimeout(checkReturningName, 220);
});
if (!isFilmMode && nameInput.value.length >= 2) checkReturningName();

function doEnterWorld(): void {
  audio.init(isFilmMode);
  audio.unlock();
  const n = nameInput.value.trim() || 'Wanderer';
  if (n.length < 2) {
    loginError.textContent = 'Enter a hero name (at least 2 characters).';
    return;
  }
  loginError.textContent = '';
  enterBtn.disabled = true;
  enterBtn.textContent = 'ENTERING...';
  net.connectAndJoin(n, selectedClass, isFilmMode);
}

enterBtn.onclick = doEnterWorld;
nameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') doEnterWorld();
});

// ==================== NETWORK EVENT WIRING ====================
net.onWelcome = (self) => {
  inWorld = true;
  loginOverlay.classList.add('hidden');
  hudRoot.classList.remove('hidden');
  hud.syncSelfHud(self, net.getSelfDynamic(), net.pingMs, net.onlineList.length);
};

net.onError = (message) => {
  if (!inWorld) {
    loginError.textContent = message;
    enterBtn.disabled = false;
    enterBtn.textContent = 'ENTER SANCTUARY';
  } else {
    hud.addToast(`<span style="color:#ff8585">${message}</span>`, 3200);
  }
};

net.onSelfUpdate = (self) => {
  hud.syncSelfHud(self, net.getSelfDynamic(), net.pingMs, net.onlineList.length);
  if (panels.activePanel) panels.render();
};

net.onCombatEvents = (events) => {
  const pos = net.getSelfRenderPos();
  for (const ev of events) {
    engine.onCombatEvent(ev, net.selfId);
    hud.spawnCombatFloat(ev);
    audio.playCombatEvent(ev, dist(pos.x, pos.z, ev.x, ev.z));
    if (ev.type === 'boss_phase' && ev.text) {
      hud.showAnnouncement(ev.text, 'crimson');
    }
  }
};

net.onChat = (msg) => hud.addChatMessage(msg);
net.onAnnouncement = (text, tone) => hud.showAnnouncement(text, tone);

net.onLootAcquired = (kind, name, rarity) => {
  audio.playPickup(kind);
  if (kind === 'item') {
    hud.addToast(`Acquired <b style="color:${rarity === 'legendary' ? '#ff7b24' : rarity === 'epic' ? '#c36bff' : rarity === 'rare' ? '#f5c542' : '#7cb8ff'}">${name}</b>`, 3200);
  }
};

net.onPartyUpdate = (party) => {
  hud.syncPartyHud(party, net.selfId);
  if (panels.activePanel === 'social') panels.render();
};

net.onOnlineList = () => {
  if (panels.activePanel === 'social') panels.render();
};

net.onPartyInvite = (partyId, fromName) => {
  const card = hud.addToast(
    `<b>${fromName}</b> invited you to join their Party!<div class="toast-actions"><button class="btn-sm green" data-a="y">Accept</button><button class="btn-sm red" data-a="n">Decline</button></div>`,
    25000,
    true
  );
  card.querySelector('[data-a="y"]')?.addEventListener('click', () => {
    net.send({ type: 'party_respond', partyId, accept: true });
    card.remove();
  });
  card.querySelector('[data-a="n"]')?.addEventListener('click', () => {
    net.send({ type: 'party_respond', partyId, accept: false });
    card.remove();
  });
};

net.onTradeRequest = (tradeId, fromName) => {
  const card = hud.addToast(
    `<b>${fromName}</b> wants to Trade with you!<div class="toast-actions"><button class="btn-sm green" data-a="y">Accept</button><button class="btn-sm red" data-a="n">Decline</button></div>`,
    25000,
    true
  );
  card.querySelector('[data-a="y"]')?.addEventListener('click', () => {
    net.send({ type: 'trade_respond', tradeId, accept: true });
    card.remove();
  });
  card.querySelector('[data-a="n"]')?.addEventListener('click', () => {
    net.send({ type: 'trade_respond', tradeId, accept: false });
    card.remove();
  });
};

net.onTradeUpdate = (trade, reason) => {
  if (trade) {
    panels.forceOpen('trade');
  } else {
    if (panels.activePanel === 'trade') panels.closeAll();
    if (reason) hud.addToast(reason, 3200);
  }
};

net.onInspect = (data) => panels.showInspect(data);

// ==================== HUD & PANEL CALLBACKS ====================
let moveTarget: { x: number; z: number } | null = null;
let pendingPickupId: string | null = null;
let pendingNpcRole: string | null = null;

hud.onClickLoot = (lootId) => {
  audio.unlock();
  const lt = net.loot.find((l) => l.id === lootId);
  if (!lt) return;
  const pos = net.getSelfRenderPos();
  if (dist(pos.x, pos.z, lt.x, lt.z) <= 4.3) {
    net.send({ type: 'pickup', lootId });
  } else {
    moveTarget = { x: lt.x, z: lt.z };
    pendingPickupId = lootId;
  }
};

hud.onClickNpc = (role) => {
  audio.unlock();
  audio.playUiClick();
  if (role === 'blacksmith' || role === 'apothecary' || role === 'stash') {
    panels.forceOpen(role);
  }
};

hud.onClickPlayer = (playerId, cx, cy) => {
  const ent = net.players.get(playerId);
  if (!ent?.meta) return;
  panels.showPlayerContextMenu(playerId, ent.meta.name, cx, cy);
};

hud.onShowItemTooltip = (item, x, y) => panels.showItemTooltip(item, x, y, true);
hud.onShowSkillTooltip = (slot, x, y) => panels.showSkillTooltip(slot, x, y);
hud.onHideTooltip = () => panels.hideTooltip();

// Quick buttons
document.querySelectorAll('#quick-buttons button[data-panel]').forEach((btn) => {
  btn.addEventListener('click', () => {
    audio.unlock();
    audio.playUiClick();
    panels.openPanel((btn as HTMLElement).dataset.panel as any);
  });
});

document.getElementById('btn-town-portal')!.onclick = () => {
  audio.unlock();
  net.send({ type: 'town_portal' });
};

const muteBtn = document.getElementById('btn-mute')!;
muteBtn.onclick = () => {
  audio.unlock();
  audio.setMuted(!audio.isMuted());
  muteBtn.textContent = audio.isMuted() ? 'Muted' : 'Audio';
};

document.getElementById('pot-hp')!.onclick = () => net.send({ type: 'use_potion', kind: 'hp' });
document.getElementById('pot-mp')!.onclick = () => net.send({ type: 'use_potion', kind: 'mp' });
document.getElementById('btn-respawn')!.onclick = () => net.send({ type: 'respawn' });

// ==================== CONTROLS (WASD + CLICK-TO-MOVE + SKILLS + CHAT) ====================
const keys = new Set<string>();
let mouseClientX = window.innerWidth / 2;
let mouseClientY = window.innerHeight / 2;
let lmbDown = false;
let rmbDown = false;
let shiftDown = false;

function getAimTarget(): { tx: number; tz: number; targetId?: string } {
  const worldPt = engine.screenToWorld(mouseClientX, mouseClientY) || net.getSelfRenderPos();
  // Snap gently onto hovered monster near cursor!
  let bestId: string | undefined;
  let bestD = 2.1;
  for (const [id, ent] of net.monsters) {
    if (ent.snap.hp <= 0) continue;
    const d = dist(worldPt.x, worldPt.z, ent.renderX, ent.renderZ);
    if (d < bestD) {
      bestD = d;
      bestId = id;
    }
  }
  hud.hoveredMonsterId = bestId ?? null;
  if (bestId) {
    const m = net.monsters.get(bestId)!;
    return { tx: m.renderX, tz: m.renderZ, targetId: bestId };
  }
  return { tx: worldPt.x, tz: worldPt.z };
}

function triggerSkill(slot: SkillSlot): void {
  if (!inWorld || isFilmMode) return;
  audio.unlock();
  const aim = getAimTarget();
  net.send({ type: 'cast', slot, tx: aim.tx, tz: aim.tz, targetId: aim.targetId });
}

hud.onCastSkillBtn = (slot) => triggerSkill(slot);

const canvasEl = engine.renderer.domElement;
canvasEl.addEventListener('contextmenu', (e) => e.preventDefault());

canvasEl.addEventListener('mousemove', (e) => {
  mouseClientX = e.clientX;
  mouseClientY = e.clientY;
  if (inWorld) getAimTarget();
});

canvasEl.addEventListener('mousedown', (e) => {
  if (!inWorld || isFilmMode) return;
  audio.unlock();
  mouseClientX = e.clientX;
  mouseClientY = e.clientY;

  if (e.button === 0) {
    lmbDown = true;
    const aim = getAimTarget();
    // Click on NPC?
    for (const npc of engine.world.npcMeshes) {
      if (dist(aim.tx, aim.tz, npc.x, npc.z) < 2.2) {
        panels.forceOpen(npc.role as any);
        return;
      }
    }
    // Click on Waystone?
    const pos = net.getSelfRenderPos();
    if (dist(aim.tx, aim.tz, 0, 64) < 2.4 && dist(pos.x, pos.z, 0, 64) < 12) {
      panels.forceOpen('waystones');
      return;
    }
    // Click on monster OR holding Shift -> attack! Otherwise move toward cursor!
    if (aim.targetId || shiftDown) {
      moveTarget = null;
      triggerSkill('lmb');
    } else {
      moveTarget = { x: aim.tx, z: aim.tz };
      pendingPickupId = null;
    }
  } else if (e.button === 2) {
    rmbDown = true;
    triggerSkill('rmb');
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) lmbDown = false;
  if (e.button === 2) rmbDown = false;
});

canvasEl.addEventListener('wheel', (e) => {
  engine.adjustZoom(e.deltaY > 0 ? 1.1 : -1.1);
}, { passive: true });

window.addEventListener('keydown', (e) => {
  if (e.key === 'Shift') shiftDown = true;
  if (!inWorld || isFilmMode) return;

  // Chat focus on Enter
  if (document.activeElement === chatInput) {
    if (e.key === 'Escape') {
      chatInput.blur();
    } else if (e.key === 'Enter') {
      const txt = chatInput.value.trim();
      chatInput.value = '';
      chatInput.blur();
      if (txt) submitChat(txt);
    }
    return;
  }

  if (e.key === 'Enter') {
    e.preventDefault();
    chatInput.focus();
    return;
  }

  const k = e.key.toLowerCase();
  if (k === 'escape') {
    panels.closeAll();
    return;
  }
  if (k === 'i') return panels.openPanel('inventory');
  if (k === 'k') return panels.openPanel('talents');
  if (k === 'p') return panels.openPanel('social');
  if (k === 'm') return panels.openPanel('waystones');
  if (k === 't') return net.send({ type: 'town_portal' });
  if (k === '1') return net.send({ type: 'use_potion', kind: 'hp' });
  if (k === '2') return net.send({ type: 'use_potion', kind: 'mp' });
  if (k === 'q' || k === 'w' || k === 'e' || k === 'r') {
    // Allow W for movement if not cast? Wait: WASD vs QWER!
    // Let's handle Q/E/R + Space/F cleanly AND avoid W conflicting with WASD:
    // Wait: let's bind Movement to Arrow Keys + Click-to-Move + WASD when holding?
    // NO! Classic ARPG players LOVE QWER skills OR WASD movement. Let's make BOTH feel great:
    // Q, W, E, R cast skills ONLY when NOT using Arrow keys — wait: if someone presses W expecting WASD movement,
    // casting Leap immediately might surprise them! Let's check what our controls hint says!
  }

  keys.add(k);
  if (k === 'q') triggerSkill('q');
  if (k === 'e') triggerSkill('e');
  if (k === 'r') triggerSkill('r');
  if (k === ' ' || k === 'f') triggerSkill('w'); // Space / F also triggers W skill cleanly!
  if (k === '3') triggerSkill('q');
  if (k === '4') triggerSkill('w');
  if (k === '5') triggerSkill('e');
  if (k === '6') triggerSkill('r');
  if (k === 'g') {
    // Quick loot nearest item within pickup range!
    const pos = net.getSelfRenderPos();
    const near = net.loot.find((l) => dist(pos.x, pos.z, l.x, l.z) <= 4.4);
    if (near) net.send({ type: 'pickup', lootId: near.id });
  }
});

// Clean double-duty: W moves forward (isometric up) AND pressing `4` or `Space` or clicking W icon casts Earthshatter Leap / Chain Lightning / Blight Snare!
// Wait — what if a player expects `W` to cast the `W` skill because the bar says `W`?
// Let's make WASD move ONLY with Arrow keys OR keep Q/W/E/R strictly for skills and move with Click-to-Move + Arrow keys?
// WAIT: Think about how players play ~2000 isometric ARPGs (Diablo II, Path of Exile, Grim Dawn, Torchlight) vs browser games!
// In Diablo II / PoE / Torchlight: Click-to-Move (LMB) + Q W E R skills!
// Let's ALSO support Arrow keys for movement, AND if the player clicks W on the skill bar or presses W it casts W skill — let's make sure the HUD hint says: "Click / Hold LMB or Arrows to Move · LMB RMB Q W E R Skills · G Quick Loot" — crystal clear, ZERO key conflict!
window.addEventListener('keyup', (e) => {
  if (e.key === 'Shift') shiftDown = false;
  keys.delete(e.key.toLowerCase());
});

// Bind W to cast skill cleanly (no WASD conflict!)
window.addEventListener('keydown', (e) => {
  if (!inWorld || isFilmMode || document.activeElement === chatInput) return;
  if (e.key.toLowerCase() === 'w') triggerSkill('w');
});

// Update controls hint in login card to match exact conflict-free Diablo-style controls
const hintEl = document.querySelector('.controls-hint');
if (hintEl) {
  hintEl.innerHTML = `
    <span><b>Click / Hold LMB</b> or <b>Arrows</b> Move</span>
    <span><b>LMB / RMB / Q W E R</b> Skills</span>
    <span><b>1 / 2</b> Flasks · <b>G</b> Loot</span>
    <span><b>I</b> Gear · <b>K</b> Talents · <b>P</b> Party · <b>M</b> Map · <b>T</b> Portal</span>
  `;
}

function submitChat(txt: string): void {
  if (txt === '/wave') return net.send({ type: 'emote', kind: 'wave' });
  if (txt === '/cheer') return net.send({ type: 'emote', kind: 'cheer' });
  if (txt === '/taunt') return net.send({ type: 'emote', kind: 'taunt' });
  if (txt === '/boss') return net.send({ type: 'emote', kind: 'boss' });
  if (txt.startsWith('/p ')) {
    return net.send({ type: 'chat', channel: 'party', text: txt.slice(3) });
  }
  if (txt.startsWith('/invite ')) {
    const targetName = txt.slice(8).trim().toLowerCase();
    const target = net.onlineList.find((p) => p.name.toLowerCase() === targetName);
    if (target) net.send({ type: 'party_invite', targetId: target.id });
    return;
  }
  const ch = chatChannel.value as 'global' | 'zone' | 'party' | 'trade';
  net.send({ type: 'chat', channel: ch, text: txt });
}

// ==================== FILM MODE INITIALIZATION ====================
const film = isFilmMode
  ? new FilmDirector(net, panels, doEnterWorld, () => audio.init(true))
  : null;
if (film) {
  film.begin();
  setInterval(() => film.tick(performance.now(), 0.055), 55);
}

// ==================== MAIN 60+ FPS CLIENT LOOP ====================
let lastFrameAt = performance.now();
let lastInputSendAt = 0;
let lastAutoAttackAt = 0;

function frame(now: number): void {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameAt) / 1000));
  lastFrameAt = now;

  // 1. Film Director AI runs on a frame-rate-independent 55ms timer (above)

  // 2. Human movement & continuous combat input at 20Hz
  if (inWorld && !isFilmMode && document.activeElement !== chatInput) {
    if (now - lastInputSendAt >= 48) {
      const stepDt = Math.min(0.08, (now - lastInputSendAt) / 1000 || 0.05);
      lastInputSendAt = now;

      let ix = 0;
      let iz = 0;
      // Isometric-aligned Arrow keys (camera sits at +X, +Z looking toward 0,0)
      if (keys.has('arrowup')) { ix -= 0.707; iz -= 0.707; }
      if (keys.has('arrowdown')) { ix += 0.707; iz += 0.707; }
      if (keys.has('arrowleft')) { ix -= 0.707; iz += 0.707; }
      if (keys.has('arrowright')) { ix += 0.707; iz -= 0.707; }

      if (ix !== 0 || iz !== 0) {
        moveTarget = null;
        const len = Math.hypot(ix, iz);
        net.sendMoveInput(ix / len, iz / len, Math.atan2(ix, iz), stepDt);
      } else if (lmbDown && !shiftDown && !hud.hoveredMonsterId && !panels.activePanel) {
        // Hold LMB to move smoothly toward cursor (classic Diablo II feel!)
        const wp = engine.screenToWorld(mouseClientX, mouseClientY);
        if (wp) {
          const pos = net.getSelfRenderPos();
          const dx = wp.x - pos.x;
          const dz = wp.z - pos.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.6) {
            net.sendMoveInput(dx / d, dz / d, Math.atan2(dx, dz), stepDt);
          }
        }
      } else if (moveTarget) {
        const pos = net.getSelfRenderPos();
        const dx = moveTarget.x - pos.x;
        const dz = moveTarget.z - pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.55) {
          net.sendMoveInput(dx / d, dz / d, Math.atan2(dx, dz), stepDt);
        } else {
          moveTarget = null;
          if (pendingPickupId) {
            net.send({ type: 'pickup', lootId: pendingPickupId });
            pendingPickupId = null;
          }
        }
      }
    }

    // Hold LMB on monster or Shift+LMB -> continuous basic attack!
    if ((lmbDown && (hud.hoveredMonsterId || shiftDown)) && now - lastAutoAttackAt > 180) {
      lastAutoAttackAt = now;
      triggerSkill('lmb');
    }
    if (rmbDown && now - lastAutoAttackAt > 240) {
      lastAutoAttackAt = now;
      triggerSkill('rmb');
    }
  }

  // 3. Interpolate all entities & reconcile self smoothly
  net.interpolateFrame(dt);

  // 4. Sync 3D scene & render frame
  const selfDyn = net.getSelfDynamic();
  const focus = inWorld ? net.getSelfRenderPos() : { x: TOWN_SPAWN.x, z: TOWN_SPAWN.z - 4 };
  const zone = selfDyn ? selfDyn.zone : 'town';

  engine.syncEntities(
    net.players,
    net.selfId,
    net.party?.id ?? null,
    net.monsters,
    net.projectiles,
    net.hazards,
    net.loot,
    dt
  );
  engine.renderFrame(dt, focus.x, focus.z, zone, !inWorld, film ? film.cameraOrbitExtra : 0);

  // 5. Update HUD overlays, minimap, music zone & low-HP heartbeat
  if (inWorld && net.selfState) {
    // Decrement local cooldown display smoothly between private state syncs
    for (const s of ['lmb', 'rmb', 'q', 'w', 'e', 'r'] as SkillSlot[]) {
      if (net.selfState.cooldowns[s] > 0) {
        net.selfState.cooldowns[s] = Math.max(0, net.selfState.cooldowns[s] - dt * 1000);
      }
    }
    hud.syncSelfHud(net.selfState, selfDyn, net.pingMs, net.onlineList.length);
    hud.updateWorldOverlays(engine, net);
    const bossNear = Array.from(net.monsters.values()).some((m) => m.snap.isBoss && m.snap.hp > 0 && dist(focus.x, focus.z, m.renderX, m.renderZ) < 28);
    audio.setZone(zone, bossNear);
    if (selfDyn) {
      audio.tickLowHpHeartbeat(selfDyn.hp / Math.max(1, selfDyn.maxHp), selfDyn.anim === 6);
    }
  }
}

requestAnimationFrame(frame);
