// Keyboard + touch + gamepad, all merged into one friendly steering wheel.
// Little racers use huge buttons; the touch layer is wired up by hud.js.

export class Input {
  constructor() {
    this.keys = new Set();
    this.edges = new Set();          // one-shot presses: 'hop', 'horn', 'pause', 'mute', 'confirm'
    this.touch = { left: false, right: false, gas: false, brake: false };
    this.touchEdges = { hop: false, horn: false };
    this.padPrev = {};
    this.lastDevice = 'keyboard';
  }

  attach() {
    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      const k = e.key.toLowerCase();
      this.keys.add(k);
      this.lastDevice = 'keyboard';
      if (k === ' ' || k === 'arrowup' || k === 'arrowdown' || k === 'arrowleft' || k === 'arrowright') e.preventDefault();
      if (k === ' ') this.edges.add('hop');
      if (k === 'h' || k === 'q' || k === 'x') this.edges.add('horn');
      if (k === 'p' || k === 'escape') this.edges.add('pause');
      if (k === 'm') this.edges.add('mute');
      if (k === 'enter') this.edges.add('confirm');
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
  }

  // Called by hud.js when a big touch button is pressed / released.
  setTouch(name, on) {
    if (name in this.touch) this.touch[name] = on;
    if (name in this.touchEdges && on) this.touchEdges[name] = true;
    this.lastDevice = 'touch';
  }

  // Consume a one-shot event (true once per press).
  pressed(name) {
    if (this.edges.has(name)) { this.edges.delete(name); return true; }
    if (this.touchEdges[name]) { this.touchEdges[name] = false; return true; }
    return false;
  }

  // Call at the very end of each frame so stale edges don't leak.
  endFrame() {
    this.edges.clear();
    this.touchEdges.hop = false;
    this.touchEdges.horn = false;
  }

  get steer() {
    let s = 0;
    if (this.keys.has('arrowleft') || this.keys.has('a')) s -= 1;
    if (this.keys.has('arrowright') || this.keys.has('d')) s += 1;
    if (this.touch.left) s -= 1;
    if (this.touch.right) s += 1;
    const pad = this.pollPad();
    if (pad) s += pad.steer;
    return Math.max(-1, Math.min(1, s));
  }

  get throttle() {
    if (this.keys.has('arrowup') || this.keys.has('w')) return true;
    if (this.touch.gas) return true;
    const pad = this.pollPad();
    return !!(pad && pad.gas);
  }

  get brake() {
    if (this.keys.has('arrowdown') || this.keys.has('s')) return true;
    if (this.touch.brake) return true;
    return false;
  }

  // Auto-throttle option: little kids (and autopilot) just hold on for the ride.
  get autoGas() { return this.autoGasEnabled === true; }

  pollPad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && [...pads].find((p) => p && p.connected);
    if (!pad) return null;
    this.lastDevice = 'gamepad';
    const steer = Math.abs(pad.axes[0] || 0) > 0.25 ? pad.axes[0] : 0;
    const dpadL = pad.buttons[14]?.pressed, dpadR = pad.buttons[15]?.pressed;
    const gas = pad.buttons[7]?.pressed || pad.buttons[0]?.pressed;
    const brake = pad.buttons[6]?.pressed;
    const hopPressed = pad.buttons[2]?.pressed || pad.buttons[3]?.pressed;
    const hornPressed = pad.buttons[1]?.pressed;
    const startPressed = pad.buttons[9]?.pressed;
    if (hopPressed && !this.padPrev.hop) this.edges.add('hop');
    if (hornPressed && !this.padPrev.horn) this.edges.add('horn');
    if (startPressed && !this.padPrev.start) this.edges.add('confirm');
    this.padPrev = { hop: hopPressed, horn: hornPressed, start: startPressed };
    return { steer: steer + (dpadR ? 1 : 0) - (dpadL ? 1 : 0), gas, brake };
  }
}
