'use strict';
// ---- unified keyboard + touch input ----
window.Input = {
  mx: 0, my: 0, jump: false, atk: false, p1: false, p2: false, sp: false,
  _just: {}, _k: {}, joy: { mx: 0, my: 0 }, tbtn: {}, _joyUp: false,
  press(n) { this._just[n] = true; },
  just(n) { return !!this._just[n]; },
  endFrame() { this._just = {}; },
  poll() {
    const k = this._k, j = this.joy, b = this.tbtn;
    this.mx = clamp((k.right ? 1 : 0) - (k.left ? 1 : 0) + j.mx, -1, 1);
    this.my = clamp((k.down ? 1 : 0) - (k.up ? 1 : 0) + j.my, -1, 1);
    this.jump = !!k.up || !!b.jump || j.my < -.4;
    this.atk = !!k.atk || !!b.atk;
    this.p1 = !!k.p1 || !!b.p1;
    this.p2 = !!k.p2 || !!b.p2;
    this.sp = !!k.sp || !!b.sp;
  },
};

const KEYMAP = {
  arrowleft: 'left', a: 'left', arrowright: 'right', d: 'right',
  arrowup: 'up', w: 'up', ' ': 'up', arrowdown: 'down', s: 'down',
  j: 'atk', z: 'atk', k: 'p1', x: 'p1', l: 'p2', c: 'p2', i: 'sp', v: 'sp',
  enter: 'ok', p: 'pause', escape: 'pause',
};
addEventListener('keydown', e => {
  const n = KEYMAP[e.key.toLowerCase()];
  if (!n) return;
  if (e.key !== 'F5') e.preventDefault();
  if (!Input._k[n]) {
    Input._k[n] = true;
    Input.press(n);
    if (n === 'atk') Input.press('ok');
    // double-tap left/right = dash
    if (n === 'left' || n === 'right') {
      const now = performance.now();
      if (Input._lastDir === n && now - Input._lastDirT < 280) Input.press('dash_' + n);
      Input._lastDir = n; Input._lastDirT = now;
    }
  }
});
addEventListener('keyup', e => {
  const n = KEYMAP[e.key.toLowerCase()];
  if (n) Input._k[n] = false;
});
addEventListener('blur', () => { Input._k = {}; Input.joy.mx = Input.joy.my = 0; Input.tbtn = {}; });

// ---- touch controls ----
Input.bindTouch = function () {
  const zone = document.getElementById('joyZone');
  const knob = document.getElementById('joyKnob');
  let pid = null, ox = 0, oy = 0;
  const setKnob = (dx, dy) => { knob.style.transform = `translate(${dx}px,${dy}px)`; };
  zone.addEventListener('pointerdown', e => {
    SFX.init(); pid = e.pointerId; ox = e.clientX; oy = e.clientY;
    zone.setPointerCapture(pid);
  });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId !== pid) return;
    let dx = (e.clientX - ox), dy = (e.clientY - oy);
    const m = Math.hypot(dx, dy), max = 46;
    if (m > max) { dx = dx / m * max; dy = dy / m * max; }
    setKnob(dx, dy);
    const pmx = Input.joy.mx;
    Input.joy.mx = Math.abs(dx / max) > .22 ? dx / max : 0;
    Input.joy.my = Math.abs(dy / max) > .22 ? dy / max : 0;
    // quick flick to full tilt = dash
    if (Math.abs(pmx) < .35 && Math.abs(Input.joy.mx) > .88) {
      const now = performance.now();
      if (now - (Input._flickT || 0) > 500) {
        Input._flickT = now;
        Input.press(Input.joy.mx > 0 ? 'dash_right' : 'dash_left');
      }
    }
    if (Input.joy.my < -.5 && !Input._joyUp) { Input._joyUp = true; Input.press('up'); }
    if (Input.joy.my > -.3) Input._joyUp = false;
  });
  const end = e => {
    if (e.pointerId !== pid) return;
    pid = null; Input.joy.mx = Input.joy.my = 0; Input._joyUp = false; setKnob(0, 0);
  };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);

  [['btnAtk', 'atk'], ['btnP1', 'p1'], ['btnP2', 'p2'], ['btnSp', 'sp']].forEach(([id, name]) => {
    const el = document.getElementById(id);
    el.addEventListener('pointerdown', e => {
      e.preventDefault(); SFX.init();
      Input.tbtn[name] = true; Input.press(name);
      if (name === 'atk') Input.press('ok');
      el.classList.add('on');
    });
    const off = () => { Input.tbtn[name] = false; el.classList.remove('on'); };
    el.addEventListener('pointerup', off);
    el.addEventListener('pointercancel', off);
    el.addEventListener('pointerleave', off);
  });
  document.getElementById('btnPause').addEventListener('pointerdown', e => {
    e.preventDefault(); Input.press('pause');
  });
};
