// Keyboard, mouse and touch, reduced to one small state object the game
// loop reads each frame. Keys are tracked by code, so WASD and arrows
// both steer; the mouse aims in canvas coordinates; a touch drag steers
// and auto-fires while the finger is down.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseX = 0;
    this.mouseY = 0;
    this.mouseDown = false;
    this.touchActive = false;
    this.touchX = 0;
    this.touchY = 0;
    this.pressed = new Set();
    this.canvas = canvas;
    this._bind(canvas);
  }

  _bind(canvas) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
      this.touchActive = false;
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = (e.clientX - r.left) * (canvas.width / r.width);
      this.mouseY = (e.clientY - r.top) * (canvas.height / r.height);
    });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) {
        this.mouseDown = true;
        this.pressed.add('Mouse0');
      }
    });
    window.addEventListener('mouseup', () => { this.mouseDown = false; });
    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      const r = canvas.getBoundingClientRect();
      this.touchActive = true;
      this.touchX = (t.clientX - r.left) * (canvas.width / r.width);
      this.touchY = (t.clientY - r.top) * (canvas.height / r.height);
      this.pressed.add('Touch0');
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const t = e.touches[0];
      const r = canvas.getBoundingClientRect();
      this.touchX = (t.clientX - r.left) * (canvas.width / r.width);
      this.touchY = (t.clientY - r.top) * (canvas.height / r.height);
    }, { passive: false });
    canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      if (e.touches.length === 0) this.touchActive = false;
    }, { passive: false });
  }

  // Edge-triggered: true once for the frame after the press, then cleared.
  wasPressed(code) { return this.pressed.has(code); }
  endFrame() { this.pressed.clear(); }

  down(...codes) { return codes.some((c) => this.keys.has(c)); }

  moveVector() {
    let x = 0;
    let y = 0;
    if (this.down('KeyA', 'ArrowLeft')) x -= 1;
    if (this.down('KeyD', 'ArrowRight')) x += 1;
    if (this.down('KeyW', 'ArrowUp')) y -= 1;
    if (this.down('KeyS', 'ArrowDown')) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.hypot(x, y);
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  get firing() {
    return this.mouseDown || this.down('Space') || this.touchActive;
  }
}
