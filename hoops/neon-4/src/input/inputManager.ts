import type { ControlInput, GameMode } from '../core/types';

interface SlotPrev {
  shootDown: boolean;
  passDown: boolean;
  shoveDown: boolean;
  pauseDown: boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private prev: [SlotPrev, SlotPrev] = [
    { shootDown: false, passDown: false, shoveDown: false, pauseDown: false },
    { shootDown: false, passDown: false, shoveDown: false, pauseDown: false },
  ];
  private pauseQueued = false;
  private muteQueued = false;
  private p1UsedKeyboard = false;
  private onAnyInteraction?: () => void;

  constructor(onAnyInteraction?: () => void) {
    this.onAnyInteraction = onAnyInteraction;

    window.addEventListener('keydown', (e) => {
      this.onAnyInteraction?.();
      if (
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)
      ) {
        e.preventDefault();
      }
      if (!this.keys.has(e.code)) {
        if (e.code === 'Escape' || e.code === 'KeyP') {
          this.pauseQueued = true;
        }
        if (e.code === 'KeyM') {
          this.muteQueued = true;
        }
        if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH'].includes(e.code)) {
          this.p1UsedKeyboard = true;
        }
      }
      this.keys.add(e.code);
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
    });

    window.addEventListener('pointerdown', () => {
      this.onAnyInteraction?.();
    });
  }

  public consumePause(): boolean {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < 2; i++) {
      const gp = pads[i];
      const startNow = Boolean(gp && gp.buttons[9]?.pressed);
      if (startNow && !this.prev[i].pauseDown) {
        this.pauseQueued = true;
      }
      this.prev[i].pauseDown = startNow;
    }
    const q = this.pauseQueued;
    this.pauseQueued = false;
    return q;
  }

  public consumeMute(): boolean {
    const q = this.muteQueued;
    this.muteQueued = false;
    return q;
  }

  public getConnectedGamepadCount(): number {
    if (!navigator.getGamepads) return 0;
    let count = 0;
    for (const gp of navigator.getGamepads()) {
      if (gp && gp.connected) count++;
    }
    return count;
  }

  public sample(mode: GameMode): Record<0 | 1, ControlInput> {
    const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter((g): g is Gamepad => Boolean(g && g.connected)) : [];

    // Smart gamepad assignment:
    // - 2+ pads: pad[0] -> P1, pad[1] -> P2
    // - 1 pad in 2P mode: if P1 is actively on WASD, let pad[0] control P2 seamlessly! Otherwise pad[0] -> P1.
    let pad0: Gamepad | null = pads[0] ?? null;
    let pad1: Gamepad | null = pads[1] ?? null;
    if ((mode === '2p_vs' || mode === '2p_coop') && pads.length === 1 && this.p1UsedKeyboard) {
      pad0 = null;
      pad1 = pads[0];
    }

    const p1 = this.sampleSlot(0, mode, pad0);
    const p2 = this.sampleSlot(1, mode, pad1);
    return { 0: p1, 1: p2 };
  }

  private sampleSlot(slot: 0 | 1, mode: GameMode, gp: Gamepad | null): ControlInput {
    const k = this.keys;
    let moveX = 0;
    let moveZ = 0;
    let turbo = false;
    let shootDown = false;
    let passDown = false;
    let shoveDown = false;

    if (slot === 0) {
      // P1 Keyboard
      if (k.has('KeyA')) moveX -= 1;
      if (k.has('KeyD')) moveX += 1;
      if (k.has('KeyW')) moveZ -= 1;
      if (k.has('KeyS')) moveZ += 1;

      shootDown = k.has('KeyF') || k.has('KeyV');
      passDown = k.has('KeyG') || k.has('KeyB');
      shoveDown = k.has('KeyH') || k.has('KeyN');
      turbo = k.has('ShiftLeft') || k.has('KeyE');

      // In 1P mode, ALSO accept Arrows + Space/Z/X/C/J/K/L/RShift for effortless comfort!
      if (mode === '1p') {
        if (k.has('ArrowLeft')) moveX -= 1;
        if (k.has('ArrowRight')) moveX += 1;
        if (k.has('ArrowUp')) moveZ -= 1;
        if (k.has('ArrowDown')) moveZ += 1;
        shootDown = shootDown || k.has('Space') || k.has('KeyZ') || k.has('KeyJ');
        passDown = passDown || k.has('KeyX') || k.has('KeyK');
        shoveDown = shoveDown || k.has('KeyC') || k.has('KeyL') || k.has('KeyQ');
        turbo = turbo || k.has('ShiftRight');
      }
    } else {
      // P2 Keyboard (Right half — zero overlap with P1!)
      if (k.has('ArrowLeft')) moveX -= 1;
      if (k.has('ArrowRight')) moveX += 1;
      if (k.has('ArrowUp')) moveZ -= 1;
      if (k.has('ArrowDown')) moveZ += 1;

      shootDown = k.has('Comma') || k.has('Numpad1') || k.has('KeyJ');
      passDown = k.has('Period') || k.has('Numpad2') || k.has('KeyK');
      shoveDown = k.has('Slash') || k.has('Numpad3') || k.has('KeyL');
      turbo = k.has('ShiftRight') || k.has('Numpad0') || k.has('KeyO') || k.has('Semicolon');
    }

    // Merge Gamepad input if present
    if (gp) {
      const axX = gp.axes[0] ?? 0;
      const axY = gp.axes[1] ?? 0;
      if (Math.abs(axX) > 0.18) moveX = axX;
      if (Math.abs(axY) > 0.18) moveZ = axY;

      // D-pad
      if (gp.buttons[14]?.pressed) moveX = -1;
      if (gp.buttons[15]?.pressed) moveX = 1;
      if (gp.buttons[12]?.pressed) moveZ = -1;
      if (gp.buttons[13]?.pressed) moveZ = 1;

      // Standard layout: A(0)/X(2)=Shoot/Block, B(1)=Pass/Steal, Y(3)=Shove/Oop, Shoulders/Triggers=Turbo
      shootDown = shootDown || Boolean(gp.buttons[0]?.pressed || gp.buttons[2]?.pressed);
      passDown = passDown || Boolean(gp.buttons[1]?.pressed);
      shoveDown = shoveDown || Boolean(gp.buttons[3]?.pressed);
      turbo =
        turbo ||
        Boolean(
          gp.buttons[4]?.pressed ||
            gp.buttons[5]?.pressed ||
            gp.buttons[6]?.pressed ||
            gp.buttons[7]?.pressed
        );
    }

    const prev = this.prev[slot];
    const shootPressed = shootDown && !prev.shootDown;
    const shootReleased = !shootDown && prev.shootDown;
    const passPressed = passDown && !prev.passDown;
    const shovePressed = shoveDown && !prev.shoveDown;

    prev.shootDown = shootDown;
    prev.passDown = passDown;
    prev.shoveDown = shoveDown;

    return {
      moveX: Math.max(-1, Math.min(1, moveX)),
      moveZ: Math.max(-1, Math.min(1, moveZ)),
      turbo,
      shootDown,
      shootPressed,
      shootReleased,
      passPressed,
      shovePressed,
    };
  }
}
