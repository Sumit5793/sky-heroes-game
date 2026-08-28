'use strict';
// ---- Global game state + tiny helpers ----
window.G = {
  W: 960, H: 540, canvas: null, ctx: null, dpr: 1,
  time: 0, dt: 0,
  camX: 0, shake: 0, flash: 0,
  fighters: [], projs: [], px: [],
  arena: { type: 'desert', w: 1700, groundY: 470 },
  player: null,
};

const TAU = Math.PI * 2;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const easeOut = t => 1 - (1 - t) * (1 - t);

function rr(c, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}
function circ(c, x, y, r) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); }
function limb(c, x1, y1, x2, y2, w, col) {
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round';
  c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke();
}

// ---- particles ----
function addPx(p) {
  const cap = G.fxLow ? 170 : 360;
  if (G.px.length < cap) G.px.push(Object.assign(
    { x: 0, y: 0, vx: 0, vy: 0, life: .5, t: 0, size: 4, col: '#fff', grav: 0, shape: 'circle', rot: rand(TAU), vr: rand(-3, 3) }, p));
}
function burst(x, y, n, col, sp = 180, size = 4, life = .5, grav = 0, shape = 'circle') {
  for (let i = 0; i < n; i++) {
    const a = rand(TAU), s = rand(sp * .3, sp);
    addPx({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, col: Array.isArray(col) ? col[i % col.length] : col, size: rand(size * .5, size), life: rand(life * .6, life), grav, shape });
  }
}
function updatePx(dt) {
  for (let i = G.px.length - 1; i >= 0; i--) {
    const p = G.px[i]; p.t += dt;
    if (p.t >= p.life) { G.px.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.grav * dt; p.rot += p.vr * dt;
  }
}
function drawPx(c) {
  for (const p of G.px) {
    const k = 1 - p.t / p.life;
    c.globalAlpha = Math.min(1, k * 1.4);
    c.fillStyle = p.col;
    if (p.shape === 'petal') {
      c.save(); c.translate(p.x, p.y); c.rotate(p.rot);
      c.beginPath(); c.ellipse(0, 0, p.size, p.size * .55, 0, 0, TAU); c.fill(); c.restore();
    } else if (p.shape === 'rain') {
      c.strokeStyle = p.col; c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - 3, p.y - 13); c.stroke();
    } else if (p.shape === 'star') {
      const s = p.size * k + 1;
      c.fillRect(p.x - s, p.y - 1, s * 2, 2);
      c.fillRect(p.x - 1, p.y - s, 2, s * 2);
    } else {
      circ(c, p.x, p.y, p.size * k + .5); c.fill();
    }
  }
  c.globalAlpha = 1;
}
function shakeCam(n) { G.shake = Math.max(G.shake, n); }
