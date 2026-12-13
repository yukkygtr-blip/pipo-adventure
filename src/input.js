// Keyboard, mouse and gamepad input merged into one state.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered this frame
    this.mouseDX = 0; this.mouseDY = 0;
    this.dragging = false;
    this.clickAttack = false;
    this.prevPad = {};
    addEventListener('keydown', (e) => {
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) { this.dragging = true; this.downAt = performance.now(); this.moved = 0; }
      if (e.button === 2) this.clickAttack = true;
    });
    addEventListener('mouseup', (e) => {
      if (e.button === 0 && this.dragging) {
        if (this.moved < 6 && performance.now() - this.downAt < 250) this.clickAttack = true;
        this.dragging = false;
      }
    });
    addEventListener('mousemove', (e) => {
      if (this.dragging) { this.mouseDX += e.movementX; this.mouseDY += e.movementY; this.moved += Math.abs(e.movementX) + Math.abs(e.movementY); }
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  poll() {
    const k = (c) => this.keys.has(c);
    const p = (c) => this.pressed.has(c);
    let mx = (k('KeyD') || k('ArrowRight') ? 1 : 0) - (k('KeyA') || k('ArrowLeft') ? 1 : 0);
    let my = (k('KeyW') || k('ArrowUp') ? 1 : 0) - (k('KeyS') || k('ArrowDown') ? 1 : 0);
    let camX = (k('KeyE') ? 1 : 0) - (k('KeyQ') ? 1 : 0);
    let camY = 0;
    let jumpHeld = k('Space');
    let jumpPressed = p('Space');
    let attack = p('KeyJ') || p('ShiftLeft') || p('ShiftRight') || p('KeyK') || this.clickAttack;
    let pause = p('Escape') || p('KeyP');

    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      const dz = (v) => (Math.abs(v) < 0.18 ? 0 : v);
      const ax = dz(gp.axes[0]), ay = dz(gp.axes[1]);
      if (ax || ay) { mx = ax; my = -ay; }
      camX += dz(gp.axes[2] || 0) * 1.4;
      camY += dz(gp.axes[3] || 0) * 1.0;
      const b = (i) => gp.buttons[i] && gp.buttons[i].pressed;
      const prev = this.prevPad[gp.index] || {};
      const now = { a: b(0), x: b(2) || b(1), start: b(9), l: b(14), r: b(15) };
      if (now.a) jumpHeld = true;
      if (now.a && !prev.a) jumpPressed = true;
      if (now.x && !prev.x) attack = true;
      if (now.start && !prev.start) pause = true;
      if (b(14)) mx = -1; if (b(15)) mx = 1; if (b(12)) my = 1; if (b(13)) my = -1;
      this.prevPad[gp.index] = now;
    }
    const len = Math.hypot(mx, my);
    if (len > 1) { mx /= len; my /= len; }
    const out = { mx, my, camX, camY, jumpHeld, jumpPressed, attack, pause, mouseDX: this.mouseDX, mouseDY: this.mouseDY };
    this.pressed.clear();
    this.mouseDX = this.mouseDY = 0;
    this.clickAttack = false;
    return out;
  }
}
