const GAME_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'KeyQ', 'KeyG', 'KeyM', 'KeyR', 'KeyF', 'ShiftLeft', 'ShiftRight', 'Space',
]);

function deadzone(value, zone = 0.16) {
  return Math.abs(value) < zone ? 0 : value;
}

export class InputController {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.pressed = new Set();
    this.pointer = { x: innerWidth / 2, y: innerHeight / 2, active: false };
    this.attackQueued = 0;
    this.prevPadButtons = new Map();
    this.activePad = null;

    window.addEventListener('keydown', (event) => {
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
      if (GAME_KEYS.has(event.code)) event.preventDefault();
    }, { passive: false });

    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
      if (GAME_KEYS.has(event.code)) event.preventDefault();
    }, { passive: false });

    canvas.addEventListener('pointermove', (event) => {
      this.pointer.x = event.clientX;
      this.pointer.y = event.clientY;
      this.pointer.active = true;
    });

    canvas.addEventListener('pointerdown', (event) => {
      this.pointer.x = event.clientX;
      this.pointer.y = event.clientY;
      this.pointer.active = true;
      if (event.button === 0) this.attackQueued = Math.min(3, this.attackQueued + 1);
    });

    canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.pressed.clear();
      this.attackQueued = 0;
    });
  }

  buttonEdge(pad, index) {
    if (!pad || !pad.buttons[index]) return false;
    const key = `${pad.index}:${index}`;
    const now = !!pad.buttons[index].pressed;
    const before = !!this.prevPadButtons.get(key);
    this.prevPadButtons.set(key, now);
    return now && !before;
  }

  update() {
    let moveX = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0)
      - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
    let moveZ = (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0)
      - (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0);

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    let pad = null;
    for (const candidate of pads) {
      if (candidate && candidate.connected) { pad = candidate; break; }
    }
    this.activePad = pad;

    let aimStickX = 0;
    let aimStickZ = 0;
    let padAttack = false;
    let padAoe = false;
    let padCheckpoint = false;
    let padSprint = false;
    let padSprintHeld = false;

    if (pad) {
      const axisX = deadzone(pad.axes[0] || 0);
      const axisZ = deadzone(pad.axes[1] || 0);
      if (axisX || axisZ) {
        moveX = axisX;
        moveZ = axisZ;
      }
      aimStickX = deadzone(pad.axes[2] || 0, 0.2);
      aimStickZ = deadzone(pad.axes[3] || 0, 0.2);
      padAttack = this.buttonEdge(pad, 0) || this.buttonEdge(pad, 7);
      padAoe = this.buttonEdge(pad, 1) || this.buttonEdge(pad, 5);
      padCheckpoint = this.buttonEdge(pad, 2) || this.buttonEdge(pad, 3);
      padSprint = this.buttonEdge(pad, 4) || this.buttonEdge(pad, 10);
      padSprintHeld = !!(pad.buttons[4]?.pressed || pad.buttons[10]?.pressed);
    }

    const length = Math.hypot(moveX, moveZ);
    if (length > 1) {
      moveX /= length;
      moveZ /= length;
    }

    const state = {
      moveX,
      moveZ,
      aimStickX,
      aimStickZ,
      pointerX: this.pointer.x,
      pointerY: this.pointer.y,
      pointerActive: this.pointer.active,
      attack: this.attackQueued > 0 || padAttack,
      switchWeapon: this.pressed.has('KeyQ'),
      order: this.pressed.has('KeyG'),
      mute: this.pressed.has('KeyM'),
      clicks: this.attackQueued,
      aoe: this.pressed.has('KeyR') || padAoe,
      checkpoint: this.pressed.has('KeyF') || padCheckpoint,
      sprintPressed: this.pressed.has('ShiftLeft') || this.pressed.has('ShiftRight') || padSprint,
      sprintHeld: this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || padSprintHeld,
      gamepadActive: !!pad,
    };

    this.attackQueued = 0;
    this.pressed.clear();
    return state;
  }

  pulse(duration = 90, strength = 0.42) {
    const actuator = this.activePad?.vibrationActuator;
    if (!actuator?.playEffect) return;
    actuator.playEffect('dual-rumble', {
      duration,
      strongMagnitude: strength,
      weakMagnitude: strength * 0.65,
    }).catch(() => {});
  }
}
