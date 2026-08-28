'use strict';
// ---- 3D-render character sprites: loader, tints, and the sprite renderer ----
window.Sprites = {
  // display height per kind (world px); collision stays on Fighter.scale
  H: { boy: 118, girl: 112, boss: 182, raider: 116, jungle: 102, sky: 94, guru: 132 },
  img: {}, tint: {}, ready: false,
  map(kind) {
    if (kind === 'boy' || kind === 'girl' || kind === 'boss' || kind === 'guru') return kind;
    return 'minion';
  },
  load(cb) {
    const names = ['boy', 'girl', 'boss', 'minion', 'guru'];
    let left = names.length;
    const done = () => { if (--left === 0) { this.ready = true; cb && cb(); } };
    names.forEach(n => {
      const im = new Image();
      im.onload = () => {
        this.img[n] = im;
        this.tint[n] = {
          red: this._mkTint(im, '#ff5252'),
          blue: this._mkTint(im, '#9be7ff'),
        };
        done();
      };
      im.onerror = done; // guru.png optional — vector fallback
      im.src = 'assets/chars/' + n + '.png';
    });
  },
  _mkTint(im, col) {
    const cv = document.createElement('canvas');
    cv.width = im.width; cv.height = im.height;
    const c = cv.getContext('2d');
    c.drawImage(im, 0, 0);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = col; c.fillRect(0, 0, cv.width, cv.height);
    return cv;
  },
};

function drawFighterSprite(c, f, name) {
  const im = Sprites.img[name];
  const gy = G.arena.groundY;
  const sx = f.x - G.camX;
  if (sx < -160 || sx > G.W + 160) return;

  const H = Sprites.H[f.kind] || Sprites.H.sky;
  const W = H * im.width / im.height;
  const T = f.animT;

  // shadow
  const hgt = clamp((gy - f.y) / 220, 0, 1);
  c.fillStyle = `rgba(10,5,25,${.30 * (1 - hgt * .6)})`;
  c.beginPath(); c.ellipse(sx, gy + 6, W * .34 * (1 - hgt * .35), 7, 0, 0, TAU); c.fill();

  const st = f.dead ? 'dead'
    : f.pose ? f.pose
    : f.frozenT > 0 ? 'frozen'
    : f.sinkT > 0 ? 'sunk'
    : f.stunT > 0 ? 'hit'
    : f.atkT > 0 ? f.atkType
    : f.shield ? 'shield'
    : f.flying ? 'fly'
    : !f.grounded ? 'jump'
    : Math.abs(f.vx) > 20 ? 'run' : 'idle';

  const prog = f.atkT > 0 ? 1 - f.atkT / f.atkDur : 0;
  let rot = 0, bobY = 0, lungeX = 0, sqY = 1, centerPivot = false, alpha = 1;

  if (st === 'idle') { bobY = Math.sin(T * 2.2) * 2.5; rot = Math.sin(T * 2.2 + .7) * .02; }
  else if (st === 'run') { rot = f.face * .09; bobY = -Math.abs(Math.sin(T * 10)) * 4; sqY = 1 + Math.sin(T * 20) * .025; }
  else if (st === 'jump') { rot = -f.face * .05; sqY = 1.05; }
  else if (st === 'fly') { centerPivot = true; rot = f.face * .62; bobY = Math.sin(T * 6) * 3; }
  else if (st === 'melee0' || st === 'melee1') { lungeX = f.face * Math.sin(prog * Math.PI) * 15; rot = f.face * .08; }
  else if (st === 'melee2') { lungeX = f.face * Math.sin(prog * Math.PI) * 22; rot = -f.face * .07; }
  else if (st === 'eyefire') { rot = -f.face * .03; }
  else if (st === 'hands' || st === 'cast') { rot = -f.face * .05; lungeX = -f.face * 3; }
  else if (st === 'bow') { rot = f.face * .04; }
  else if (st === 'breath') { rot = f.face * .1; lungeX = f.face * 5; }
  else if (st === 'hit') { rot = -f.face * .12; lungeX = -f.face * 4; }
  else if (st === 'frozen') { rot = 0; }
  else if (st === 'sunk') { rot = Math.sin(T * 30) * .04; }
  else if (st === 'dead') { centerPivot = true; rot = -f.face * Math.min(1.5, f.deadT * 4 + .2); alpha = f.team === 'enemy' ? Math.max(0, 1 - f.deadT * 1.2) : 1; }
  else if (st === 'kneel') { rot = f.face * .16; sqY = .8; }
  else if (st === 'handsHips') { bobY = Math.sin(T * 2.5) * 2; }
  else if (st === 'win') { bobY = -Math.abs(Math.sin(T * 6)) * 7; rot = Math.sin(T * 12) * .05; }
  else if (st === 'point') { rot = f.face * .1; }
  else if (st === 'meditate') { bobY = Math.sin(T * 1.5) * 3; }

  // run dust
  if (st === 'run' && f.grounded) {
    f._dustT = (f._dustT || 0) + G.dt;
    if (f._dustT > .09) {
      f._dustT = 0;
      addPx({ x: f.x - f.face * W * .2, y: gy, vx: -f.face * rand(30, 80), vy: rand(-40, -10), col: 'rgba(220,200,170,.5)', size: rand(3, 5), life: .4 });
    }
  }
  // fly wind streaks
  if (st === 'fly' && Math.random() < .3) {
    addPx({ x: f.x - f.face * 30, y: f.y - H * .5 + rand(-20, 20), vx: -f.face * rand(180, 260), vy: 0, col: 'rgba(255,255,255,.35)', size: rand(2, 3), life: .25 });
  }

  const flick = f.iT > 0 && (f.t * 20 | 0) % 2 === 0;

  // afterimage trail (motion blur) while dashing or fast flight
  if (!G.fxLow) {
    const fast = (f.dashT > 0) || (f.flying && Math.abs(f.vx) > 220);
    if (fast) {
      f._gh = f._gh || [];
      if (!f._ghT || G.time - f._ghT > .04) {
        f._ghT = G.time;
        f._gh.push({ x: f.x, y: f.y, rot, face: f.face });
        if (f._gh.length > 3) f._gh.shift();
      }
    } else if (f._gh && f._gh.length) f._gh.shift();
    if (f._gh) f._gh.forEach((g2, i) => {
      c.save();
      c.translate(g2.x - G.camX, g2.y + bobY);
      if (centerPivot) { c.translate(0, -H * .5); c.rotate(g2.rot); c.translate(0, H * .5); }
      else c.rotate(g2.rot);
      c.scale(g2.face, sqY);
      c.globalAlpha = .07 + i * .05;
      c.drawImage(im, -W / 2, -H, W, H);
      c.restore();
    });
  }

  c.save();

  // sink: clip everything below ground line
  if (f.sinkOff > 0) {
    c.beginPath(); c.rect(sx - 120, -10, 240, gy + 18); c.clip();
  }

  c.translate(sx + lungeX, f.y + f.sinkOff + bobY);

  // aura (powered-up heroes) — behind sprite
  if (f.aura && !f.dead) {
    const pul = .8 + Math.sin(G.time * 5) * .2;
    const ag = c.createRadialGradient(0, -H * .5, 8, 0, -H * .5, H * .62 * pul);
    ag.addColorStop(0, f.aura + '55');
    ag.addColorStop(.7, f.aura + '22');
    ag.addColorStop(1, f.aura + '00');
    c.fillStyle = ag;
    c.beginPath(); c.ellipse(0, -H * .5, W * .85 * pul, H * .62 * pul, 0, 0, TAU); c.fill();
  }

  if (centerPivot) { c.translate(0, -H * .5); c.rotate(rot); c.translate(0, H * .5); }
  else c.rotate(rot);
  c.scale(f.face, sqY);
  if (flick) c.globalAlpha = .5;
  c.globalAlpha *= alpha;

  c.drawImage(im, -W / 2, -H, W, H);

  // hurt red flash
  if (f.iT > .3 && !f.dead) {
    c.globalAlpha = .45 * alpha;
    c.drawImage(Sprites.tint[name].red, -W / 2, -H, W, H);
    c.globalAlpha = alpha;
  }
  // frozen blue tint
  if (f.frozenT > 0) {
    c.globalAlpha = .5;
    c.drawImage(Sprites.tint[name].blue, -W / 2, -H, W, H);
    c.globalAlpha = 1;
  }

  // eye fire glow (boy)
  if (st === 'eyefire') {
    const ex = W * .07, ey = -H * .838;
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = 'rgba(255,150,40,.95)';
    circ(c, ex - 4, ey, 3.6); c.fill(); circ(c, ex + 5, ey, 3.6); c.fill();
    c.fillStyle = 'rgba(255,190,80,.3)';
    circ(c, ex, ey, 10); c.fill();
    c.globalCompositeOperation = 'source-over';
  }
  // casting hand glow
  if (st === 'hands' || st === 'cast' || st === 'bow') {
    const hx = W * .34, hy = -H * .48;
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = f.kind === 'girl' ? 'rgba(80,220,255,.5)' : f.team === 'enemy' ? 'rgba(255,80,80,.5)' : 'rgba(255,255,255,.45)';
    circ(c, hx, hy, 11 + Math.sin(G.time * 22) * 3); c.fill();
    c.globalCompositeOperation = 'source-over';
  }
  // mouth fire glow
  if (st === 'breath') {
    c.globalCompositeOperation = 'lighter';
    c.fillStyle = 'rgba(255,140,40,.6)';
    circ(c, W * .18, -H * .78, 10 + Math.sin(G.time * 25) * 3); c.fill();
    c.globalCompositeOperation = 'source-over';
  }
  // karate slash arc
  if ((st === 'melee0' || st === 'melee1' || st === 'melee2') && prog > .25 && prog < .85) {
    const k = (prog - .25) / .6;
    const R = H * (st === 'melee2' ? .5 : .42);
    const cy = -H * (st === 'melee2' ? .35 : .55);
    c.globalCompositeOperation = 'lighter';
    c.strokeStyle = `rgba(255,255,255,${.85 * (1 - k)})`;
    c.lineWidth = 7 * (1 - k * .5); c.lineCap = 'round';
    c.beginPath(); c.arc(W * .1, cy, R, -1.1 + k * 1.6, -.4 + k * 1.9); c.stroke();
    c.strokeStyle = `rgba(140,220,255,${.5 * (1 - k)})`;
    c.lineWidth = 13 * (1 - k * .5);
    c.beginPath(); c.arc(W * .1, cy, R * .93, -1 + k * 1.6, -.45 + k * 1.9); c.stroke();
    c.globalCompositeOperation = 'source-over';
  }

  c.restore();

  // ice block overlay (world space, unflipped)
  if (f.frozenT > 0) {
    c.save();
    c.translate(sx, f.y);
    c.fillStyle = 'rgba(140,215,255,.35)';
    rr(c, -W * .42, -H * 1.04, W * .84, H * 1.08, 12); c.fill();
    c.strokeStyle = 'rgba(230,248,255,.9)'; c.lineWidth = 2.5;
    rr(c, -W * .42, -H * 1.04, W * .84, H * 1.08, 12); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.5;
    c.beginPath(); c.moveTo(-W * .15, -H * .85); c.lineTo(-W * .02, -H * .6); c.lineTo(-W * .18, -H * .35); c.stroke();
    c.restore();
  }

  // shield bubble
  if (f.shield) {
    const bx = sx, by = f.y - H * .52;
    const grd = c.createRadialGradient(bx, by, 20, bx, by, H * .62);
    grd.addColorStop(0, 'rgba(129,212,250,.05)');
    grd.addColorStop(.8, 'rgba(129,212,250,.20)');
    grd.addColorStop(1, 'rgba(179,229,252,.6)');
    c.fillStyle = grd; circ(c, bx, by, H * .62); c.fill();
    c.strokeStyle = 'rgba(225,245,254,.85)'; c.lineWidth = 2.5;
    circ(c, bx, by, H * .62); c.stroke();
  }
  c.globalAlpha = 1;
}
