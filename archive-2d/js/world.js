'use strict';
// ---- backgrounds: desert / jungle / sky / skyhigh / galaxy ----
window.World = {
  type: 'desert', decor: [], stars: [], gal: [],
  setArena(t) {
    const cfg = {
      desert: { w: 1700, g: 470 },
      jungle: { w: 1700, g: 470 },
      sky: { w: 1600, g: 440 },
      skyhigh: { w: 1500, g: 440 },
      galaxy: { w: 960, g: 560 },
    }[t];
    G.arena = { type: t, w: cfg.w, groundY: cfg.g };
    this.type = t; this.decor = []; this.stars = []; this.gal = [];
    let seed = 42 + t.length * 17;
    const R = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    if (t === 'desert') {
      for (let i = 0; i < 13; i++) this.decor.push({ k: R() < .55 ? 'cactus' : 'rock', x: 60 + R() * (cfg.w - 120), s: .6 + R() * .9 });
    }
    if (t === 'jungle') {
      for (let i = 0; i < 10; i++) this.decor.push({ k: 'tree', x: i * (cfg.w / 9) + R() * 70, s: .85 + R() * .7 });
      for (let i = 0; i < 12; i++) this.decor.push({ k: 'bush', x: R() * cfg.w, s: .5 + R() * .8 });
    }
    if (t === 'sky' || t === 'skyhigh') {
      for (let i = 0; i < 9; i++) this.decor.push({ k: 'cloud', x: R() * cfg.w, y: 50 + R() * 230, s: .5 + R() * 1.1, v: 6 + R() * 14 });
    }
    if (t === 'skyhigh' || t === 'galaxy') {
      for (let i = 0; i < 130; i++) this.stars.push({ x: R() * 960, y: R() * 540, r: .5 + R() * 1.6, tw: R() * TAU });
    }
    if (t === 'galaxy') {
      for (let i = 0; i < 280; i++) this.gal.push({ t: R(), arm: i % 3, off: (R() - .5) * .55, r: .6 + R() * 1.7 });
    }
  },

  draw(c) {
    const t = this.type, W = G.W, H = G.H, gy = G.arena.groundY, cam = G.camX;
    let g;
    if (t === 'desert') {
      g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#35205e'); g.addColorStop(.42, '#d95575'); g.addColorStop(.72, '#ffb457');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      // sun
      const sunX = W * .68 - cam * .05;
      let sg = c.createRadialGradient(sunX, 150, 10, sunX, 150, 190);
      sg.addColorStop(0, 'rgba(255,244,200,.95)');
      sg.addColorStop(.25, 'rgba(255,220,150,.55)');
      sg.addColorStop(1, 'rgba(255,180,100,0)');
      c.fillStyle = sg; circ(c, sunX, 150, 190); c.fill();
      c.fillStyle = 'rgba(255,246,210,.98)'; circ(c, sunX, 150, 52); c.fill();
      this._flare(c, sunX, 150);
      // distant mesas (flat-top silhouettes on the horizon haze)
      c.fillStyle = 'rgba(130,64,98,.35)';
      for (const m of [[300, 170, 60], [900, 230, 78], [1420, 150, 52]]) {
        const mx = m[0] - cam * .12, mw = m[1], mh = m[2], base = gy - 78;
        c.beginPath();
        c.moveTo(mx, base);
        c.lineTo(mx + mw * .18, base - mh);
        c.lineTo(mx + mw * .82, base - mh);
        c.lineTo(mx + mw, base);
        c.closePath(); c.fill();
      }
      // far dunes
      this._dunes(c, gy - 90, '#c98548', .18, 90);
      this._dunes(c, gy - 40, '#b06a35', .38, 70);
      // blowing sand
      if (Math.random() < .3) addPx({ x: cam + G.W + 20, y: rand(gy - 170, gy + 8), vx: -rand(230, 330), vy: rand(-12, 12), col: 'rgba(242,214,150,.45)', size: rand(2, 3.5), life: 1.1 });
      // ground
      g = c.createLinearGradient(0, gy - 8, 0, H);
      g.addColorStop(0, '#eec269'); g.addColorStop(1, '#c99045');
      c.fillStyle = g; c.fillRect(0, gy - 8, W, H - gy + 8);
      c.fillStyle = 'rgba(255,255,255,.12)';
      for (let i = 0; i < 9; i++) { const x = ((i * 260 - cam) % (W + 300) + W + 300) % (W + 300) - 150; c.beginPath(); c.ellipse(x, gy + 24 + (i % 3) * 14, 40, 5, 0, 0, TAU); c.fill(); }
      for (const d of this.decor) {
        const x = d.x - cam; if (x < -80 || x > W + 80) continue;
        if (d.k === 'cactus') this._cactus(c, x, gy, d.s); else this._rock(c, x, gy, d.s);
      }
    }
    else if (t === 'jungle') {
      g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#9bdc6a'); g.addColorStop(.55, '#d9f2b0'); g.addColorStop(1, '#b6e29a');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      // light rays
      c.save(); c.globalAlpha = .16; c.fillStyle = '#ffffff';
      for (let i = 0; i < 4; i++) {
        c.save(); c.translate(180 + i * 240 - cam * .1, -30); c.rotate(.28 + Math.sin(G.time * .3 + i) * .03);
        c.fillRect(-28, 0, 56, H + 80); c.restore();
      }
      c.restore();
      // far hills
      this._dunes(c, gy - 110, '#4d8f45', .15, 110);
      this._dunes(c, gy - 55, '#3c7a38', .32, 80);
      // drifting mist bands
      for (let i = 0; i < 3; i++) {
        const mx = ((G.time * (9 + i * 4) + i * 340 - cam * .25) % (G.W + 560)) - 280;
        c.fillStyle = 'rgba(235,255,235,.09)';
        c.beginPath(); c.ellipse(mx, gy - 130 + i * 42, 280, 26, 0, 0, TAU); c.fill();
      }
      // trees behind
      for (const d of this.decor) {
        if (d.k !== 'tree') continue;
        const x = d.x - cam * .8; if (x < -160 || x > W + 160) continue;
        this._tree(c, x, gy, d.s);
      }
      // ground
      g = c.createLinearGradient(0, gy - 8, 0, H);
      g.addColorStop(0, '#59a94c'); g.addColorStop(.25, '#4c9440'); g.addColorStop(1, '#6b4a2a');
      c.fillStyle = g; c.fillRect(0, gy - 8, W, H - gy + 8);
      c.fillStyle = '#3f8536';
      for (let i = 0; i < 20; i++) { const x = ((i * 130 - cam) % (W + 200) + W + 200) % (W + 200) - 100; c.beginPath(); c.ellipse(x, gy - 4, 26, 8, 0, 0, TAU); c.fill(); }
      for (const d of this.decor) {
        if (d.k !== 'bush') continue;
        const x = d.x - cam; if (x < -80 || x > W + 80) continue;
        this._bush(c, x, gy, d.s);
      }
      if (Math.random() < .06) addPx({ x: rand(W) + cam, y: -10, vx: rand(-20, 20), vy: rand(30, 70), col: '#7cb342', size: 3, life: 3, shape: 'petal', grav: 0 });
      // light rain (dynamic weather)
      const drops = G.fxLow ? 1 : 3;
      for (let i = 0; i < drops; i++) if (Math.random() < .8) {
        const rx = cam + rand(-40, G.W + 60);
        addPx({ x: rx, y: rand(-20, 40), vx: -60, vy: 860, col: 'rgba(190,225,255,.32)', size: 2, life: (gy + 20) / 860, shape: 'rain' });
      }
    }
    else if (t === 'sky' || t === 'skyhigh') {
      g = c.createLinearGradient(0, 0, 0, H);
      if (t === 'sky') { g.addColorStop(0, '#3f96f5'); g.addColorStop(.7, '#a7d6ff'); g.addColorStop(1, '#e8f6ff'); }
      else { g.addColorStop(0, '#0a1238'); g.addColorStop(.55, '#23388f'); g.addColorStop(1, '#4a63c4'); }
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      if (t === 'skyhigh') {
        for (const s of this.stars) {
          c.globalAlpha = .4 + .6 * Math.abs(Math.sin(G.time * 1.5 + s.tw));
          c.fillStyle = '#fff'; circ(c, s.x, s.y * .8, s.r); c.fill();
        }
        c.globalAlpha = 1;
        // aurora ribbons
        for (let b = 0; b < 2; b++) {
          c.save(); c.globalAlpha = .13 + b * .04;
          const col = b ? '#b388ff' : '#64ffda';
          c.fillStyle = col;
          c.beginPath();
          const y0 = 74 + b * 52;
          c.moveTo(0, y0);
          for (let x = 0; x <= W; x += 40) c.lineTo(x, y0 + Math.sin(x * .011 + G.time * (.7 + b * .3)) * 22);
          for (let x = W; x >= 0; x -= 40) c.lineTo(x, y0 + 46 + Math.sin(x * .011 + G.time * (.7 + b * .3) + .6) * 22);
          c.closePath(); c.fill();
          c.restore();
        }
        const mg = c.createRadialGradient(W * .8, 100, 8, W * .8, 100, 120);
        mg.addColorStop(0, 'rgba(250,246,224,.9)');
        mg.addColorStop(.3, 'rgba(230,225,190,.35)');
        mg.addColorStop(1, 'rgba(220,215,180,0)');
        c.fillStyle = mg; circ(c, W * .8, 100, 120); c.fill();
        c.fillStyle = '#f4f1de'; circ(c, W * .8, 100, 44); c.fill();
        c.fillStyle = '#ddd8c0'; circ(c, W * .8 - 14, 90, 9); c.fill(); circ(c, W * .8 + 12, 112, 6); c.fill();
      }
      if (t === 'sky') {
        // sun glare top-left
        const gg = c.createRadialGradient(90, 60, 5, 90, 60, 260);
        gg.addColorStop(0, 'rgba(255,255,240,.55)');
        gg.addColorStop(.4, 'rgba(255,255,230,.15)');
        gg.addColorStop(1, 'rgba(255,255,220,0)');
        c.fillStyle = gg; circ(c, 90, 60, 260); c.fill();
        this._flare(c, 90, 60);
      }
      for (const d of this.decor) {
        const x = ((d.x + G.time * d.v - cam * .5) % (G.arena.w + 300)) - 150;
        this._cloud(c, x, d.y, d.s, t === 'skyhigh' ? 'rgba(160,180,255,.35)' : 'rgba(255,255,255,.85)');
      }
      // cloud platform floor
      const pcol = t === 'skyhigh' ? '#c7d2ff' : '#ffffff';
      c.fillStyle = pcol;
      c.beginPath(); c.ellipse(W / 2, gy + 55, W * .75, 70, 0, 0, TAU); c.fill();
      for (let i = 0; i < 8; i++) {
        const x = ((i * 170 - cam * .9) % (W + 260) + W + 260) % (W + 260) - 130;
        c.beginPath(); c.ellipse(x, gy + 12, 80, 26 + (i % 3) * 6, 0, 0, TAU); c.fill();
      }
      c.fillStyle = 'rgba(120,140,220,.25)';
      c.beginPath(); c.ellipse(W / 2, gy + 78, W * .7, 40, 0, 0, TAU); c.fill();
    }
    else if (t === 'galaxy') {
      c.fillStyle = '#050514'; c.fillRect(0, 0, W, H);
      for (const s of this.stars) {
        c.globalAlpha = .3 + .7 * Math.abs(Math.sin(G.time * 1.2 + s.tw));
        c.fillStyle = '#fff'; circ(c, s.x, s.y, s.r); c.fill();
      }
      c.globalAlpha = 1;
      this.drawGalaxy(c, W * .5, H * .38, 1);
    }
  },

  drawGalaxy(c, cx, cy, scale) {
    const rot = G.time * .12;
    c.save(); c.translate(cx, cy); c.scale(scale, scale);
    let g = c.createRadialGradient(0, 0, 2, 0, 0, 240);
    g.addColorStop(0, 'rgba(255,250,220,.9)');
    g.addColorStop(.25, 'rgba(186,144,255,.35)');
    g.addColorStop(1, 'rgba(80,40,160,0)');
    c.fillStyle = g; circ(c, 0, 0, 240); c.fill();
    for (const p of this.gal) {
      const a = p.t * 4.6 + p.arm * (TAU / 3) + rot;
      const r = 14 + p.t * 225;
      const x = Math.cos(a) * r * (1 + p.off * .4);
      const y = Math.sin(a) * r * .5 * (1 + p.off * .4);
      const tw = .5 + .5 * Math.sin(G.time * 2 + p.t * 40);
      c.globalAlpha = (1 - p.t * .6) * (.4 + .6 * tw);
      c.fillStyle = p.t < .25 ? '#fff6d8' : p.t < .6 ? '#d1b3ff' : '#8ea7ff';
      circ(c, x, y, p.r); c.fill();
    }
    c.globalAlpha = 1;
    c.fillStyle = '#fffbe8'; circ(c, 0, 0, 14); c.fill();
    c.restore();
  },

  _flare(c, sx, sy) {
    if (G.fxLow) return;
    // lens flare ghosts along sun→center axis
    const cx = G.W / 2, cy = G.H / 2;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const [t, r, col] of [[.35, 14, 'rgba(255,220,160,.16)'], [.6, 8, 'rgba(255,255,255,.13)'], [.85, 22, 'rgba(255,180,120,.10)'], [1.15, 11, 'rgba(200,230,255,.10)']]) {
      circ(c, sx + (cx - sx) * t, sy + (cy - sy) * t, r); c.fillStyle = col; c.fill();
    }
    c.restore();
  },

  postFX(c) {
    if (!this._vig) {
      const v = document.createElement('canvas');
      v.width = G.W; v.height = G.H;
      const vc = v.getContext('2d');
      const g = vc.createRadialGradient(G.W / 2, G.H / 2, G.H * .48, G.W / 2, G.H / 2, G.H * .98);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(8,4,26,.45)');
      vc.fillStyle = g; vc.fillRect(0, 0, G.W, G.H);
      this._vig = v;
    }
    const grade = {
      desert: 'rgba(255,120,40,.08)', jungle: 'rgba(70,170,70,.09)',
      sky: 'rgba(90,170,255,.07)', skyhigh: 'rgba(110,90,220,.11)', galaxy: 'rgba(120,80,255,.05)',
    }[this.type];
    if (grade) {
      c.save();
      c.globalCompositeOperation = 'overlay';
      c.fillStyle = grade; c.fillRect(0, 0, G.W, G.H);
      c.restore();
    }
    c.drawImage(this._vig, 0, 0);
  },

  _dunes(c, baseY, col, par, amp) {
    const cam = G.camX * par;
    c.fillStyle = col; c.beginPath(); c.moveTo(0, G.H);
    for (let x = 0; x <= G.W + 20; x += 20) {
      const wx = x + cam;
      c.lineTo(x, baseY + Math.sin(wx * .008) * amp * .35 + Math.sin(wx * .02) * amp * .15);
    }
    c.lineTo(G.W, G.H); c.closePath(); c.fill();
  },
  _cactus(c, x, gy, s) {
    c.save(); c.translate(x, gy); c.scale(s, s);
    c.fillStyle = '#2e7d32';
    rr(c, -8, -70, 16, 70, 8); c.fill();
    rr(c, -28, -52, 12, 26, 6); c.fill(); rr(c, -28, -38, 26, 11, 5); c.fill();
    rr(c, 16, -60, 12, 30, 6); c.fill(); rr(c, 4, -42, 24, 11, 5); c.fill();
    c.restore();
  },
  _rock(c, x, gy, s) {
    c.fillStyle = '#9c7b5a';
    c.beginPath(); c.ellipse(x, gy - 8 * s, 26 * s, 14 * s, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.15)';
    c.beginPath(); c.ellipse(x - 6 * s, gy - 12 * s, 10 * s, 5 * s, 0, 0, TAU); c.fill();
  },
  _tree(c, x, gy, s) {
    c.save(); c.translate(x, gy); c.scale(s, s);
    c.fillStyle = '#5d4030'; rr(c, -10, -150, 20, 150, 8); c.fill();
    c.fillStyle = '#2f6d2f';
    circ(c, 0, -170, 55); c.fill(); circ(c, -45, -145, 40); c.fill(); circ(c, 45, -145, 40); c.fill();
    c.fillStyle = '#3d8a3d'; circ(c, 0, -150, 45); c.fill();
    c.strokeStyle = '#2f6d2f'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(-30, -120); c.quadraticCurveTo(-34, -70, -26, -30); c.stroke();
    c.restore();
  },
  _bush(c, x, gy, s) {
    c.fillStyle = '#357a35';
    circ(c, x, gy - 10 * s, 16 * s); c.fill();
    circ(c, x - 14 * s, gy - 6 * s, 12 * s); c.fill();
    circ(c, x + 14 * s, gy - 6 * s, 12 * s); c.fill();
  },
  _cloud(c, x, y, s, col) {
    c.fillStyle = col;
    c.beginPath();
    c.ellipse(x, y, 55 * s, 20 * s, 0, 0, TAU);
    c.ellipse(x - 30 * s, y + 6 * s, 30 * s, 14 * s, 0, 0, TAU);
    c.ellipse(x + 32 * s, y + 5 * s, 34 * s, 15 * s, 0, 0, TAU);
    c.ellipse(x + 4 * s, y - 12 * s, 30 * s, 16 * s, 0, 0, TAU);
    c.fill();
  },
};
