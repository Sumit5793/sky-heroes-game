'use strict';
// ---- fighters: heroes, enemies, boss, guru + projectiles + rendering ----

const KINDCFG = {
  boy:    { hp: 100, en: 100, spd: 300, fly: 350, melee: 9,  scale: 1.0 },
  girl:   { hp: 110, en: 110, spd: 310, fly: 370, melee: 10, scale: .97 },
  raider: { hp: 150, en: 99,  spd: 230, fly: 250, melee: 7,  scale: 1.18 },
  jungle: { hp: 80,  en: 99,  spd: 255, fly: 270, melee: 6,  scale: 1.05 },
  sky:    { hp: 62,  en: 99,  spd: 275, fly: 300, melee: 5,  scale: 1.0 },
  boss:   { hp: 950, en: 99,  spd: 245, fly: 280, melee: 12, scale: 1.75 },
  guru:   { hp: 999, en: 0,   spd: 0,   fly: 0,   melee: 0,  scale: 1.12 },
};

const SUIT = {
  boy:    { suit: '#ff5722', suit2: '#ffc107', cape: '#ffca28', hair: '#33221b', skin: '#ffcc99' },
  girl:   { suit: '#00bcd4', suit2: '#ff80ab', cape: '#ff80ab', hair: '#4e342e', skin: '#ffd9b3' },
  raider: { suit: '#8d6e63', suit2: '#5d4037', cape: '#4e342e', hair: '#222',    skin: '#c8a288' },
  jungle: { suit: '#33691e', suit2: '#827717', cape: '#1b5e20', hair: '#222',    skin: '#b09a7c' },
  sky:    { suit: '#37474f', suit2: '#546e7a', cape: '#263238', hair: '#222',    skin: '#a8b0b8' },
  boss:   { suit: '#4a148c', suit2: '#d500f9', cape: '#880e4f', hair: '#111',    skin: '#9575cd' },
  guru:   { suit: '#fff3e0', suit2: '#ffe0b2', cape: '#ffecb3', hair: '#eee',    skin: '#e6b98f' },
};

function nearestHero(f) {
  let best = null, bd = 1e9;
  for (const h of G.fighters) {
    if (h.team !== 'hero' || h.dead || h.scripted) continue;
    const d = Math.abs(h.x - f.x);
    if (d < bd) { bd = d; best = h; }
  }
  return best;
}

class Fighter {
  constructor(kind, team, x, opts = {}) {
    const c = KINDCFG[kind];
    Object.assign(this, {
      kind, team, x, y: G.arena.groundY, vx: 0, vy: 0, face: team === 'enemy' ? -1 : 1,
      animT: rand(10), t: 0, hp: c.hp, maxHp: c.hp, en: c.en, maxEn: c.en,
      spd: c.spd, flySpd: c.fly, meleeDmg: c.melee, scale: c.scale,
      frozenT: 0, iT: 0, stunT: 0, atkT: 0, atkDur: 0, atkType: '', combo: 0, comboT: 0,
      cdP1: 0, cdP2: 0, cdSP: 0, shield: false, flying: false,
      sinkT: 0, sinkOff: 0, sinkDmg: 0, dead: false, deadT: 0,
      scripted: false, pose: '', dmgMul: 1, hitDone: false, dropIn: 0,
      ai: { t: rand(.3, .8), mode: 'chase' }, patT: rand(2, 4), target: null,
    });
    Object.assign(this, opts);
    this.hp = this.maxHp;
  }

  get grounded() { return !this.flying && this.y >= G.arena.groundY - .5; }
  get busy() { return this.dead || this.frozenT > 0 || this.stunT > 0 || this.sinkT > 0; }
  rect() {
    const s = this.scale;
    return { x: this.x - 17 * s, y: this.y - 90 * s, w: 34 * s, h: 90 * s };
  }
  headPos() { return { x: this.x + this.face * 4 * this.scale, y: this.y - 76 * this.scale }; }
  handPos() { return { x: this.x + this.face * 24 * this.scale, y: this.y - 52 * this.scale }; }

  // ================= PLAYER CONTROL =================
  control(inp, dt) {
    if (this.busy || this.scripted) { this.vx = 0; return; }
    const mv = inp.mx;
    if (mv && (this.atkT <= 0 || this.flying)) this.face = mv > 0 ? 1 : -1;
    const sp = this.shield ? this.spd * .4 : (this.flying ? this.flySpd : this.spd);
    this.vx = mv * sp;

    if (this.flying) {
      this.vy = inp.my * this.flySpd;
      if (inp.my > .3 && this.y >= G.arena.groundY - 10) this.flying = false;
    } else {
      if (inp.just('up') && this.grounded) { this.vy = -590; SFX.whoosh(this.x); }
      else if (inp.jump && !this.grounded && this.vy > -180) {
        this.flying = true; this.vy = -170;
        burst(this.x, this.y, 7, '#ffffff', 130, 3, .4);
      }
    }

    if (inp.just('dash_left')) this.dash(-1);
    else if (inp.just('dash_right')) this.dash(1);

    if (this.atkT <= 0 && !this.shield) {
      if (inp.just('atk')) this.melee();
      else if (inp.just('p1')) this.useP1();
      else if (inp.just('p2')) this.useP2();
      else if (this.kind === 'girl' && inp.just('sp')) this.girlSink();
    }
    if (this.kind === 'boy') {
      const want = inp.sp && this.en > 4 && this.atkT <= 0;
      if (want && !this.shield) { this.shield = true; SFX.shieldUp(); }
      if (!want) this.shield = false;
    }
  }

  dash(dir) {
    if ((this.dashCd || 0) > 0 || this.busy) return;
    this.dashCd = 1.1; this.dashT = .17;
    this.face = dir;
    this.iT = Math.max(this.iT, .32); // dodge i-frames
    SFX.whoosh(this.x);
    burst(this.x - dir * 16, this.y - 45 * this.scale, 8, 'rgba(255,255,255,.8)', 160, 3, .3);
  }

  // ================= ATTACKS =================
  melee() {
    if (this.comboT <= 0) this.combo = 0;
    this.atkType = 'melee' + (this.combo % 3);
    this.combo++; this.comboT = .8;
    this.atkDur = this.atkType === 'melee2' ? .4 : .3;
    this.atkT = this.atkDur; this.hitDone = false;
    SFX.whoosh(this.x);
  }
  meleeHit() {
    const kick = this.atkType === 'melee2';
    const reach = (kick ? 62 : 50) * this.scale + (this.kind === 'boss' ? 20 : 0);
    let connected = false;
    for (const e of G.fighters) {
      if (e.team === this.team || e.dead || e.scripted || e.sinkT > 0) continue;
      const dx = e.x - this.x;
      if (dx * this.face < -14) continue;
      if (Math.abs(dx) > reach + 16 * e.scale) continue;
      if (Math.abs(e.y - this.y) > 78) continue;
      e.takeHit(this.meleeDmg * this.dmgMul * (kick ? 1.35 : 1), this.face * (kick ? 300 : 190), 'melee');
      connected = true;
    }
    if (connected) {
      SFX.punch(this.x); shakeCam(kick ? 5 : 3);
      if (window.Game) Game.hitStop = Math.max(Game.hitStop || 0, kick ? .055 : .04);
      if (navigator.vibrate) navigator.vibrate(15);
    }
  }
  cast(type, dur) { this.atkType = type; this.atkDur = dur; this.atkT = dur; this.hitDone = false; }

  useP1() {
    if (this.kind === 'boy') { // eye fire
      if (this.cdP1 > 0 || this.en < 12) return;
      this.cdP1 = .5; this.en -= 12; this.cast('eyefire', .32);
      const h = this.headPos();
      for (const oy of [-4, 3]) spawnProj({ type: 'fire', team: this.team, x: h.x + this.face * 10, y: h.y + oy, vx: this.face * 730, vy: 0, r: 8, dmg: 10 * this.dmgMul, life: 1.1 });
      SFX.fire(this.x); burst(h.x + this.face * 12, h.y, 5, ['#ffab40', '#ff7043'], 90, 3, .3);
    } else { // girl water
      if (this.cdP1 > 0 || this.en < 11) return;
      this.cdP1 = .45; this.en -= 11; this.cast('hands', .3);
      const h = this.handPos();
      for (const a of [-.09, 0, .09]) spawnProj({ type: 'water', team: this.team, x: h.x, y: h.y, vx: this.face * 640 * Math.cos(a), vy: 640 * Math.sin(a) - 30, r: 7, dmg: 6.5 * this.dmgMul, life: 1, grav: 220 });
      SFX.water(this.x);
    }
  }
  useP2() {
    if (this.kind === 'boy') { // air blast ring
      if (this.cdP2 > 0 || this.en < 22) return;
      this.cdP2 = 1.5; this.en -= 22; this.cast('hands', .42);
      spawnProj({ type: 'ring', team: this.team, x: this.x, y: this.y - 48 * this.scale, vx: 0, vy: 0, r: 30, dmg: 9 * this.dmgMul, life: .42, hitSet: new Set() });
      SFX.blast(); shakeCam(7);
    } else { // girl freeze bolt
      if (this.cdP2 > 0 || this.en < 24) return;
      this.cdP2 = 3.2; this.en -= 24; this.cast('hands', .38);
      const h = this.handPos();
      spawnProj({ type: 'ice', team: this.team, x: h.x, y: h.y, vx: this.face * 480, vy: 0, r: 9, dmg: 6, life: 1.4 });
      SFX.ice();
    }
  }
  girlSink() { // earth/cloud sink
    if (this.cdSP > 0 || this.en < 30) return;
    let best = null, bd = 1e9;
    for (const e of G.fighters) {
      if (e.team === this.team || e.dead || e.scripted || e.sinkT > 0 || e.frozenT > 0 && false) continue;
      if (!e.grounded && e.kind !== 'boss') continue;
      const d = Math.abs(e.x - this.x);
      if (d < bd && d < 430) { bd = d; best = e; }
    }
    if (!best) { this.cdSP = .4; return; }
    this.cdSP = 8; this.en -= 30; this.cast('hands', .5);
    best.startSink(best.kind === 'boss' ? 55 : 75);
    SFX.sink(); shakeCam(9);
  }
  startSink(dmg) {
    if (this.kind === 'boss' && !this.grounded) { // flying boss: rock spikes hit instead
      this.takeHit(dmg, 0, 'sink');
      burst(this.x, this.y - 40, 20, ['#8d6e63', '#6d4c41'], 260, 6, .6, 500);
      return;
    }
    this.sinkT = 1.8; this.sinkOff = 0; this.sinkDmg = dmg;
    this.flying = false; this.vx = 0; this.atkT = 0; this.shield = false;
  }

  // enemy ranged
  enemyArrow(spread = 0, n = 1) {
    this.cast('bow', .4);
    const h = this.handPos();
    const p = this.target;
    for (let i = 0; i < n; i++) {
      let ang = 0;
      if (p) ang = Math.atan2((p.y - 46) - h.y, p.x - h.x);
      else ang = this.face > 0 ? 0 : Math.PI;
      ang += (n > 1 ? (i - (n - 1) / 2) * spread : rand(-.03, .03));
      spawnProj({ type: 'arrow', team: this.team, x: h.x, y: h.y, vx: Math.cos(ang) * 620, vy: Math.sin(ang) * 620, r: 6, dmg: 6, life: 1.6 });
    }
    SFX.arrow(this.x);
  }
  enemyMouthFire(n = 3) {
    this.cast('breath', .5);
    const m = this.headPos();
    for (let i = 0; i < n; i++) {
      const a = (i - (n - 1) / 2) * .12;
      spawnProj({ type: 'flame', team: this.team, x: m.x + this.face * 12, y: m.y + 4, vx: this.face * 430 * Math.cos(a), vy: 430 * Math.sin(a), r: 10, dmg: 7, life: .75 });
    }
    SFX.fire(this.x);
  }

  // ================= DAMAGE =================
  takeHit(dmg, kx, type) {
    if (this.dead || this.scripted || this.sinkT > 0) return;
    if (this.iT > 0) return;
    if (this.shield && this.en > 4) {
      this.en = Math.max(0, this.en - dmg * 1.3);
      burst(this.x + this.face * 30, this.y - 50, 8, ['#4fc3f7', '#b3e5fc'], 160, 4, .35);
      SFX.shieldUp();
      return;
    }
    if (this.frozenT > 0) { dmg *= 1.3; this.frozenT = Math.min(this.frozenT, .3); }
    this.hp -= dmg;
    this.iT = this.team === 'hero' ? .55 : .22;
    this.stunT = Math.max(this.stunT, .24);
    this.vx = kx; this.x += kx * .03;
    burst(this.x, this.y - 55 * this.scale, 7, type === 'melee' ? ['#fff59d', '#ffcc80'] : ['#ff8a65', '#fff'], 190, 4, .35, 0, 'star');
    if (this.team === 'hero') { SFX.hurt(this.x); if (navigator.vibrate) navigator.vibrate(30); }
    if (this.hp <= 0) this.die();
  }
  die() {
    this.hp = 0; this.dead = true; this.deadT = 0;
    this.shield = false; this.flying = false; this.atkT = 0;
    if (this.team === 'enemy') {
      burst(this.x, this.y - 50 * this.scale, this.kind === 'boss' ? 60 : 22,
        ['#78909c', '#455a64', '#b39ddb'], this.kind === 'boss' ? 420 : 240, 6, .8, 300);
      if (this.kind !== 'boss') SFX.punch(this.x);
      // cinematic kill: brief slow-motion
      if (window.Game) Game.slowT = Math.max(Game.slowT || 0, this.kind === 'boss' ? 1.0 : .22);
      if (navigator.vibrate) navigator.vibrate(this.kind === 'boss' ? [60, 40, 120] : 40);
    }
  }

  // ================= AI =================
  aiUpdate(dt) {
    if (this.busy || this.scripted || this.dropIn > 0) return;
    let p = this.target;
    if (!p || p.dead || p.scripted) { p = nearestHero(this); this.target = p; }
    if (!p) { this.vx = 0; return; }
    const dx = p.x - this.x, adx = Math.abs(dx), dy = p.y - this.y;
    if (this.atkT <= 0) this.face = dx > 0 ? 1 : -1;

    this.ai.t -= dt;
    if (this.ai.t <= 0) {
      this.ai.t = rand(.35, .8);
      if (adx > 460 || Math.abs(dy) > 150) this.ai.mode = 'chase';
      else if (adx < 80) this.ai.mode = Math.random() < .7 ? 'melee' : 'back';
      else this.ai.mode = Math.random() < .45 ? 'chase' : (Math.random() < .6 ? 'ranged' : 'strafe');
    }

    // vertical: fly to match player height
    if (Math.abs(dy) > 90 && !this.flying && !p.grounded) { this.flying = true; this.vy = 0; }
    if (this.flying) {
      this.vy = clamp(dy * 2.2, -this.flySpd, this.flySpd);
      if (p.grounded && this.y >= G.arena.groundY - 14) this.flying = false;
    }

    const m = this.ai.mode;
    if (m === 'chase') this.vx = Math.sign(dx) * (this.flying ? this.flySpd : this.spd);
    else if (m === 'back') this.vx = -Math.sign(dx) * this.spd * .6;
    else if (m === 'strafe') this.vx = Math.sin(this.t * 2.3) * this.spd * .5;
    else this.vx = 0;

    if (this.atkT <= 0) {
      if (m === 'melee' && adx < 86 && Math.abs(dy) < 80) this.melee();
      else if (m === 'ranged') {
        if (this.cdP1 <= 0 && adx > 240) { this.cdP1 = rand(1.6, 2.6); this.enemyArrow(); }
        else if (this.cdP2 <= 0 && adx <= 300) { this.cdP2 = rand(2.2, 3.4); this.enemyMouthFire(); }
      }
    }

    // boss patterns
    if (this.kind === 'boss') {
      this.patT -= dt;
      if (this.patT <= 0 && this.atkT <= 0) {
        this.patT = rand(4.5, 6.5);
        if (Math.random() < .5) { this.enemyArrow(.16, 6); SFX.roar(); }
        else { this.enemyMouthFire(5); shakeCam(5); }
      }
    }
  }

  // ================= UPDATE =================
  update(dt) {
    this.t += dt; this.animT += dt;
    if (this.scripted) return;
    this.cdP1 -= dt; this.cdP2 -= dt; this.cdSP -= dt;
    this.comboT -= dt; this.iT -= dt;
    if (this.dashCd > 0) this.dashCd -= dt;
    if (this.dashT > 0) {
      this.dashT -= dt;
      this.vx = this.face * 940;
      if (!this.flying) this.vy = Math.min(this.vy, 0);
      if (Math.random() < .5) addPx({ x: this.x - this.face * 20, y: this.y - rand(20, 70) * this.scale, vx: -this.face * 120, vy: 0, col: 'rgba(255,255,255,.5)', size: 3, life: .25 });
    }

    if (this.dead) {
      this.deadT += dt;
      if (!this.flying) { this.vy += 1500 * dt; this.y = Math.min(G.arena.groundY, this.y + this.vy * dt); }
      return;
    }

    if (this.dropIn > 0) { // spawn drop from sky
      this.dropIn -= dt;
      this.y = Math.min(G.arena.groundY, this.y + 640 * dt);
      if (this.y >= G.arena.groundY) { this.dropIn = 0; burst(this.x, this.y, 10, '#cfd8dc', 180, 4, .4); }
      return;
    }

    if (this.frozenT > 0) {
      this.frozenT -= dt; this.vx = 0;
      if (this.flying) this.vy = 40; // frozen mid-air slowly falls
      if (this.frozenT <= 0) burst(this.x, this.y - 50, 14, ['#b3e5fc', '#e1f5fe'], 220, 5, .45);
    }
    if (this.stunT > 0) this.stunT -= dt;

    // sink sequence
    if (this.sinkT > 0) {
      this.sinkT -= dt;
      const e = 1.8 - this.sinkT;
      if (e < .5) { this.sinkOff = Math.sin(e * 40) * 2; if (Math.random() < .4) burst(this.x + rand(-24, 24), G.arena.groundY, 2, ['#8d6e63', '#a1887f'], 120, 4, .4, 300); }
      else if (e < 1.1) this.sinkOff = easeOut((e - .5) / .6) * 78 * this.scale;
      if (!this.hitDone && e >= 1.1) {
        this.hitDone = true;
        this.hp -= this.sinkDmg;
        SFX.punch();
        if (this.hp <= 0) { this.dead = true; this.deadT = 0; burst(this.x, G.arena.groundY, 18, ['#8d6e63', '#78909c'], 240, 5, .6, 200); }
      }
      if (this.sinkT <= 0 && !this.dead) {
        this.sinkOff = 0; this.stunT = .8; this.vy = -320; this.y -= 10;
        burst(this.x, G.arena.groundY, 12, ['#8d6e63', '#a1887f'], 220, 5, .5, 400);
      }
      return;
    }

    // AI
    if (this.team === 'enemy' && this !== G.player) this.aiUpdate(dt);

    // attack timer
    if (this.atkT > 0) {
      this.atkT -= dt;
      const el = this.atkDur - this.atkT;
      if (this.atkType.startsWith('melee') && !this.hitDone && el > this.atkDur * .4) {
        this.hitDone = true; this.meleeHit();
      }
      if (this.grounded) this.vx *= .5;
    }

    // energy
    const regen = this.kind === 'girl' ? 15 : 13;
    if (this.shield) { this.en -= 26 * dt; if (this.en <= 0) { this.en = 0; this.shield = false; } }
    else this.en = Math.min(this.maxEn, this.en + regen * dt);

    // physics
    if (this.frozenT <= 0 || !this.flying) this.x += this.vx * dt;
    this.x = clamp(this.x, 30, G.arena.w - 30);
    if (this.flying) {
      this.y += this.vy * dt;
      this.y = clamp(this.y, 130, G.arena.groundY);
      if (this.y >= G.arena.groundY) this.flying = false;
      if (Math.random() < .12) addPx({ x: this.x - this.face * 20, y: this.y - 40 * this.scale, vx: -this.face * 60, vy: rand(-20, 20), col: 'rgba(255,255,255,.7)', size: 3, life: .3 });
    } else {
      this.vy += 1500 * dt;
      this.y += this.vy * dt;
      if (this.y >= G.arena.groundY) { this.y = G.arena.groundY; this.vy = 0; }
    }
  }
}

// ================= PROJECTILES =================
function spawnProj(o) {
  G.projs.push(Object.assign({ t: 0, life: 1.2, r: 7, dmg: 8, grav: 0, type: 'fire', team: 'hero', vx: 0, vy: 0, hitSet: null }, o));
}
window.Chars = {
  updateProjs(dt) {
    for (let i = G.projs.length - 1; i >= 0; i--) {
      const p = G.projs[i];
      p.t += dt;
      if (p.t >= p.life) { G.projs.splice(i, 1); continue; }
      if (p.type === 'ring') { p.r += 430 * dt; }
      else { p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
      if (p.x < -60 || p.x > G.arena.w + 60 || p.y > G.H + 80 || p.y < -80) { G.projs.splice(i, 1); continue; }
      // trails
      if (p.type === 'fire' && Math.random() < .5) addPx({ x: p.x, y: p.y, vx: rand(-30, 30), vy: rand(-30, 30), col: ['#ffab40', '#ff7043', '#ffe082'][G.projs.length % 3], size: 3.5, life: .3 });
      if (p.type === 'flame' && Math.random() < .6) addPx({ x: p.x, y: p.y, vx: rand(-20, 20), vy: rand(-40, 10), col: ['#ff9800', '#ff5722'][i % 2], size: 4, life: .3 });
      if (p.type === 'water' && Math.random() < .4) addPx({ x: p.x, y: p.y, vx: rand(-20, 20), vy: rand(0, 40), col: '#81d4fa', size: 3, life: .3 });
      if (p.type === 'ice' && Math.random() < .5) addPx({ x: p.x, y: p.y, vx: rand(-20, 20), vy: rand(-20, 20), col: '#e1f5fe', size: 3, life: .35, shape: 'star' });

      let consumed = false;
      for (const f of G.fighters) {
        if (f.team === p.team || f.dead || f.scripted || f.sinkT > 0 || f.dropIn > 0) continue;
        const r = f.rect();
        const cx = clamp(p.x, r.x, r.x + r.w), cy = clamp(p.y, r.y, r.y + r.h);
        const hit = (p.x - cx) ** 2 + (p.y - cy) ** 2 < p.r * p.r * (p.type === 'ring' ? 1 : 2.2);
        if (!hit) continue;
        if (p.type === 'ring') {
          if (p.hitSet.has(f)) continue;
          p.hitSet.add(f);
          f.takeHit(p.dmg, Math.sign(f.x - p.x) * 420, 'blast');
          if (!f.grounded || true) { f.vy = -260; f.y -= 6; }
          continue;
        }
        if (p.type === 'ice') {
          f.takeHit(p.dmg, Math.sign(p.vx) * 60, 'ice');
          if (!f.dead) { f.frozenT = 2.6; f.atkT = 0; }
          burst(p.x, p.y, 14, ['#b3e5fc', '#e1f5fe', '#4fc3f7'], 240, 5, .5);
          SFX.ice();
        } else {
          f.takeHit(p.dmg, Math.sign(p.vx || (f.x - p.x)) * 150, p.type);
          burst(p.x, p.y, 8, p.type === 'water' ? ['#4fc3f7', '#b3e5fc'] : ['#ffab40', '#ff7043'], 200, 4, .35);
        }
        consumed = true; break;
      }
      if (consumed) G.projs.splice(i, 1);
    }
  },

  drawProjs(c) {
    for (const p of G.projs) {
      const x = p.x - G.camX, y = p.y;
      if (p.type === 'ring') {
        c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 7;
        circ(c, x, y, p.r); c.stroke();
        c.strokeStyle = 'rgba(129,212,250,.5)'; c.lineWidth = 14;
        circ(c, x, y, p.r * .92); c.stroke();
      } else if (p.type === 'fire' || p.type === 'flame') {
        c.fillStyle = '#ffe082'; circ(c, x, y, p.r * .55); c.fill();
        c.fillStyle = 'rgba(255,112,67,.8)'; circ(c, x, y, p.r); c.fill();
      } else if (p.type === 'water') {
        c.fillStyle = '#29b6f6'; circ(c, x, y, p.r); c.fill();
        c.fillStyle = '#e1f5fe'; circ(c, x - 2, y - 2, p.r * .4); c.fill();
      } else if (p.type === 'ice') {
        c.save(); c.translate(x, y); c.rotate(p.t * 6);
        c.fillStyle = '#81d4fa';
        c.beginPath(); c.moveTo(0, -p.r * 1.4); c.lineTo(p.r, 0); c.lineTo(0, p.r * 1.4); c.lineTo(-p.r, 0); c.closePath(); c.fill();
        c.fillStyle = '#e1f5fe';
        c.beginPath(); c.moveTo(0, -p.r * .7); c.lineTo(p.r * .5, 0); c.lineTo(0, p.r * .7); c.lineTo(-p.r * .5, 0); c.closePath(); c.fill();
        c.restore();
      } else if (p.type === 'arrow') {
        const a = Math.atan2(p.vy, p.vx);
        c.save(); c.translate(x, y); c.rotate(a);
        limb(c, -14, 0, 8, 0, 3, '#6d4c41');
        c.fillStyle = '#eceff1';
        c.beginPath(); c.moveTo(14, 0); c.lineTo(5, -5); c.lineTo(5, 5); c.closePath(); c.fill();
        c.fillStyle = '#ef5350'; c.fillRect(-16, -3, 5, 6);
        c.restore();
      }
    }
  },
};

// ================= FIGHTER RENDERING =================
function drawFighter(c, f) {
  const sprName = Sprites.map(f.kind);
  if (Sprites.img[sprName]) return drawFighterSprite(c, f, sprName);
  const s = f.scale, gy = G.arena.groundY;
  const sx = f.x - G.camX;
  if (sx < -120 || sx > G.W + 120) return;

  // shadow
  const hgt = clamp((gy - f.y) / 200, 0, 1);
  c.fillStyle = `rgba(0,0,0,${.22 * (1 - hgt * .6)})`;
  c.beginPath(); c.ellipse(sx, gy + 6, 26 * s * (1 - hgt * .4), 7 * s, 0, 0, TAU); c.fill();

  c.save();
  c.translate(sx, f.y - f.sinkOff * 0 + 0);

  // sink clip: hide anything below ground line
  if (f.sinkOff > 0) {
    c.restore(); c.save();
    c.beginPath(); c.rect(sx - 90, -10, 180, gy + 8 + 10);
    c.clip();
    c.translate(sx, f.y + f.sinkOff);
  }

  const flick = f.iT > 0 && (f.t * 20 | 0) % 2 === 0;
  if (flick) c.globalAlpha = .45;
  if (f.dead && f.team === 'enemy') c.globalAlpha = Math.max(0, 1 - f.deadT * 1.4);

  c.scale(s * f.face, s);

  const P = SUIT[f.kind];
  const st = f.dead ? 'dead'
    : f.pose ? f.pose
    : f.frozenT > 0 ? 'frozen'
    : f.sinkT > 0 ? 'hit'
    : f.stunT > 0 ? 'hit'
    : f.atkT > 0 ? f.atkType
    : f.shield ? 'shield'
    : f.flying ? 'fly'
    : !f.grounded ? 'jump'
    : Math.abs(f.vx) > 20 ? 'run' : 'idle';

  const T = f.animT;
  // pose angles (0 = hanging down, + = forward)
  let aF = .15 + Math.sin(T * 2) * .06, aB = -.15, lF = .1, lB = -.1, lean = 0, bob = Math.sin(T * 2.4) * 1.5, kneel = 0;
  const prog = f.atkT > 0 ? 1 - f.atkT / f.atkDur : 0;
  if (st === 'run') { const t2 = T * 11; lF = Math.sin(t2) * .85; lB = -Math.sin(t2) * .85; aF = -Math.sin(t2) * .6; aB = Math.sin(t2) * .6; lean = .09; }
  else if (st === 'jump') { lF = .55; lB = -.35; aF = 2.6; aB = -.4; }
  else if (st === 'fly') { lean = .95; lF = -.28; lB = -.42; aF = 1.65; aB = -.5; bob = Math.sin(T * 6) * 2; }
  else if (st === 'melee0') { aF = .3 + Math.sin(prog * Math.PI) * 1.35; aB = -.3; lean = .12; }
  else if (st === 'melee1') { aB = .3 + Math.sin(prog * Math.PI) * 1.35; aF = -.2; lean = .12; }
  else if (st === 'melee2') { lF = Math.sin(prog * Math.PI) * 1.5; lean = -.18; aF = .7; aB = -.6; }
  else if (st === 'eyefire') { lean = .1; aF = .35; aB = .35; }
  else if (st === 'hands' || st === 'cast') { aF = 1.5; aB = 1.35; lean = .08; }
  else if (st === 'bow') { aF = 1.55; aB = .9 - prog * .5; lean = .06; }
  else if (st === 'breath') { lean = .22; aF = -.4; aB = -.4; }
  else if (st === 'shield') { aF = 1.1; aB = 1.0; lean = -.04; }
  else if (st === 'hit') { lean = -.3; aF = -.5; aB = .6; lF = .3; lB = -.4; }
  else if (st === 'frozen') { aF = .3; aB = -.2; }
  else if (st === 'dead') { lean = -1.45; bob = 0; }
  else if (st === 'kneel') { kneel = 16; lF = 1.25; lB = -.15; aF = .45; aB = -.2; lean = .16; bob = 0; }
  else if (st === 'handsHips') { aF = .62; aB = .62; lean = -.06; lF = .14; lB = -.14; }
  else if (st === 'point') { aF = 2.1; aB = -.2; lean = .08; }
  else if (st === 'win') { aF = 2.9; aB = -.3; bob = Math.sin(T * 8) * 2; }
  else if (st === 'meditate') { aF = .8; aB = .8; bob = Math.sin(T * 1.5) * 2; }

  c.rotate(lean * (st === 'dead' ? 1 : 1) * (st === 'fly' ? .35 : 1) * (st === 'dead' ? 1 : 1) * (st === 'fly' ? 1 : 1) * (st === 'fly' ? 1 : 1) * (f.face ? 1 : 1) * 0 + lean * 0);
  // (lean applied via skew of body parts below instead of whole-canvas rotate, except dead/fly)
  if (st === 'dead') c.rotate(-1.45);
  else if (st === 'fly') c.rotate(.32);
  else c.rotate(lean * .35);

  c.translate(0, bob + kneel);

  const hipY = -26, shY = -56, armLen = 27, legLen = 26;
  const armX = 8, hipX = 6;
  const arm = (ax, dir, front) => {
    const hx = armX * dir + Math.sin(ax) * armLen;
    const hy = shY + Math.cos(ax) * armLen;
    limb(c, armX * dir, shY, hx, hy, 9, front ? P.suit : shadeCol(P.suit));
    c.fillStyle = P.skin; circ(c, hx, hy, 5.5); c.fill();
    return { x: hx, y: hy };
  };
  const leg = (lx, dir, front) => {
    const fx = hipX * dir + Math.sin(lx) * legLen;
    const fy = hipY + Math.cos(lx) * legLen;
    limb(c, hipX * dir, hipY, fx, fy, 10, front ? P.suit2 : shadeCol(P.suit2));
    c.fillStyle = f.kind === 'guru' ? P.skin : '#37474f';
    c.beginPath(); c.ellipse(fx + 3, fy, 7, 4.5, 0, 0, TAU); c.fill();
  };

  // cape (behind)
  if (P.cape && f.kind !== 'guru') {
    const fl = Math.sin(T * 6) * 6 + (st === 'fly' ? 16 : Math.abs(f.vx) > 20 ? 10 : 4);
    c.fillStyle = P.cape;
    c.beginPath();
    c.moveTo(-6, shY - 2);
    c.quadraticCurveTo(-26 - fl, shY + 18, -20 - fl * 1.4, hipY + 14);
    c.quadraticCurveTo(-12, hipY + 6, -4, hipY);
    c.closePath(); c.fill();
  }

  // back limbs
  leg(lB, -1, false);
  const backHand = arm(aB, -1, false);

  // body
  c.fillStyle = P.suit;
  rr(c, -13, -64, 26, 42, 11); c.fill();
  // chest emblem
  if (f.team === 'hero') {
    c.fillStyle = P.suit2;
    circ(c, 0, -50, 6.5); c.fill();
    c.fillStyle = '#fff';
    c.font = 'bold 9px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.save(); c.scale(f.face, 1); c.fillText(f.kind === 'boy' ? '🔥' : '💧', 0, -50); c.restore();
  }
  if (f.kind === 'girl') { // skirt
    c.fillStyle = P.suit2;
    c.beginPath(); c.moveTo(-13, -30); c.lineTo(13, -30); c.lineTo(18, -18); c.lineTo(-18, -18); c.closePath(); c.fill();
  }
  if (f.kind === 'guru') { // robe
    c.fillStyle = P.suit;
    c.beginPath(); c.moveTo(-13, -60); c.lineTo(13, -60); c.lineTo(20, 0); c.lineTo(-20, 0); c.closePath(); c.fill();
    c.strokeStyle = P.suit2; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-9, -58); c.lineTo(6, -6); c.stroke();
  }
  // belt
  if (f.team === 'hero') { c.fillStyle = '#fdd835'; c.fillRect(-13, -32, 26, 5); }
  if (f.kind === 'boss') { // spikes on shoulders
    c.fillStyle = P.suit2;
    for (const d of [-1, 1]) { c.beginPath(); c.moveTo(11 * d, shY - 2); c.lineTo(19 * d, shY - 16); c.lineTo(15 * d, shY + 2); c.closePath(); c.fill(); }
  }

  // front leg
  leg(lF, 1, true);

  // ---- HEAD ----
  const headY = -78, headR = 15;
  const hx = st === 'breath' ? 5 : 0;
  c.save();
  c.translate(hx, 0);
  c.fillStyle = P.skin; circ(c, 0, headY, headR); c.fill();
  const photo = (f.kind === 'boy' || f.kind === 'girl') && Faces.img[f.kind];
  if (photo) {
    c.save(); circ(c, 0, headY, headR - .5); c.clip();
    c.save(); c.scale(f.face, 1); // un-mirror the photo
    c.drawImage(photo, -headR, headY - headR, headR * 2, headR * 2);
    c.restore(); c.restore();
  } else if (f.team === 'hero' || f.kind === 'guru') {
    // cute default face
    c.fillStyle = '#333';
    circ(c, 5, headY - 3, 1.8); c.fill(); circ(c, 11, headY - 3, 1.8); c.fill();
    c.strokeStyle = '#7a4a32'; c.lineWidth = 1.6;
    c.beginPath(); c.arc(8, headY + 4, 4, .15, Math.PI - .15); c.stroke();
    c.fillStyle = 'rgba(255,120,120,.35)';
    circ(c, 2, headY + 3, 2.5); c.fill(); circ(c, 13, headY + 3, 2.5); c.fill();
  } else {
    // enemy mask face
    c.fillStyle = P.suit2;
    rr(c, -headR + 1, headY - 7, headR * 2 - 2, 9, 4); c.fill();
    c.fillStyle = '#fff';
    c.beginPath(); c.moveTo(2, headY - 4.5); c.lineTo(8, headY - 6); c.lineTo(8, headY - 2); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(14, headY - 6); c.lineTo(9.5, headY - 5); c.lineTo(9.5, headY - 2); c.closePath(); c.fill();
    if (st === 'breath') { c.fillStyle = '#3a2020'; c.beginPath(); c.ellipse(10, headY + 6, 5, 4, 0, 0, TAU); c.fill(); }
    else { c.strokeStyle = '#5d4037'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(3, headY + 6); c.lineTo(12, headY + 5); c.stroke(); }
  }
  // hair / headgear (drawn over photo edges)
  if (f.kind === 'boy') {
    c.fillStyle = P.hair;
    c.beginPath(); c.arc(0, headY, headR, Math.PI * .95, Math.PI * 2.05);
    c.lineTo(headR * .7, headY - headR * .55);
    for (let i = 3; i >= 0; i--) {
      const a = Math.PI * 1.15 + i * .28;
      c.lineTo(Math.cos(a) * headR * 1.25, headY + Math.sin(a) * headR * 1.25);
      c.lineTo(Math.cos(a + .14) * headR * .8, headY + Math.sin(a + .14) * headR * .8);
    }
    c.closePath(); c.fill();
  } else if (f.kind === 'girl') {
    c.fillStyle = P.hair;
    c.beginPath(); c.arc(0, headY, headR + 1.5, Math.PI * .9, Math.PI * 2.1); c.lineTo(headR, headY - 4); c.lineTo(-headR, headY - 4); c.closePath(); c.fill();
    // ponytail
    const sw = Math.sin(T * 5) * 4;
    c.beginPath(); c.moveTo(-headR + 2, headY - 6);
    c.quadraticCurveTo(-headR - 14, headY + 4 + sw, -headR - 8, headY + 22 + sw);
    c.quadraticCurveTo(-headR - 2, headY + 12, -headR + 3, headY + 2);
    c.closePath(); c.fill();
    // bow
    c.fillStyle = '#ff4081';
    c.beginPath(); c.moveTo(4, headY - headR + 1); c.lineTo(11, headY - headR - 5); c.lineTo(11, headY - headR + 4); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(4, headY - headR + 1); c.lineTo(-3, headY - headR - 5); c.lineTo(-3, headY - headR + 4); c.closePath(); c.fill();
    circ(c, 4, headY - headR + 1, 2.2); c.fill();
  } else if (f.kind === 'guru') {
    c.fillStyle = '#f5f5f5';
    c.beginPath(); c.moveTo(-headR + 3, headY + 4);
    c.quadraticCurveTo(0, headY + headR + 16, headR - 3, headY + 4);
    c.closePath(); c.fill();
    c.fillStyle = P.hair;
    c.beginPath(); c.arc(0, headY - 2, headR, Math.PI, Math.PI * 2); c.closePath(); c.fill();
    c.fillStyle = '#ffca28'; // tilak
    c.fillRect(6, headY - 8, 2.4, 7);
    // halo
    c.strokeStyle = 'rgba(255,213,79,.7)'; c.lineWidth = 3;
    circ(c, 0, headY, headR + 8); c.stroke();
  } else if (f.kind === 'boss') {
    c.fillStyle = '#212121';
    c.beginPath(); c.arc(0, headY, headR + 1, Math.PI, Math.PI * 2); c.closePath(); c.fill();
    c.fillStyle = '#d500f9';
    for (const d of [-1, 1]) {
      c.beginPath(); c.moveTo(8 * d, headY - headR + 2);
      c.quadraticCurveTo(14 * d, headY - headR - 14, 6 * d, headY - headR - 18);
      c.quadraticCurveTo(12 * d, headY - headR - 8, 4 * d, headY - headR + 2);
      c.closePath(); c.fill();
    }
    // glow eyes
    c.fillStyle = '#ff1744';
    circ(c, 5, headY - 4, 2.4); c.fill(); circ(c, 11, headY - 4, 2.4); c.fill();
  } else {
    // minion headband
    c.fillStyle = P.cape;
    c.beginPath(); c.arc(0, headY, headR + 1, Math.PI * 1.05, Math.PI * 1.95); c.closePath(); c.fill();
  }
  c.restore();

  // eye fire glow
  if (st === 'eyefire') {
    c.fillStyle = 'rgba(255,171,64,.9)';
    circ(c, 8, headY - 3, 4); c.fill(); circ(c, 13, headY - 3, 3.4); c.fill();
    c.fillStyle = 'rgba(255,224,130,.5)';
    circ(c, 11, headY - 3, 9); c.fill();
  }

  // front arm + held items
  const frontHand = arm(aF, 1, true);
  if (st === 'bow') { // simple bow
    c.strokeStyle = '#4e342e'; c.lineWidth = 3;
    c.beginPath(); c.arc(frontHand.x, frontHand.y, 14, -1.2, 1.2); c.stroke();
    limb(c, frontHand.x + Math.cos(-1.2) * 14, frontHand.y + Math.sin(-1.2) * 14, frontHand.x + Math.cos(1.2) * 14, frontHand.y + Math.sin(1.2) * 14, 1.5, '#efebe9');
  }
  if (f.kind === 'guru') {
    limb(c, frontHand.x, frontHand.y + 2, frontHand.x + 2, frontHand.y - 60, 4, '#795548');
    c.fillStyle = '#ffe082'; circ(c, frontHand.x + 2, frontHand.y - 62, 6); c.fill();
    c.fillStyle = 'rgba(255,224,130,.35)'; circ(c, frontHand.x + 2, frontHand.y - 62, 11); c.fill();
  }
  if (st === 'hands' && (f.kind === 'girl')) {
    c.fillStyle = 'rgba(77,208,225,.5)'; circ(c, frontHand.x + 4, frontHand.y, 8); c.fill();
  }
  if (st === 'hands' && f.kind === 'boy') {
    c.fillStyle = 'rgba(255,255,255,.55)'; circ(c, frontHand.x + 4, frontHand.y, 8); c.fill();
  }

  // frozen ice block
  if (f.frozenT > 0) {
    c.fillStyle = 'rgba(129,212,250,.45)';
    rr(c, -22, -96, 44, 100, 10); c.fill();
    c.strokeStyle = 'rgba(225,245,254,.9)'; c.lineWidth = 2;
    rr(c, -22, -96, 44, 100, 10); c.stroke();
    c.beginPath(); c.moveTo(-10, -80); c.lineTo(-2, -60); c.lineTo(-12, -40); c.stroke();
  }

  c.restore();

  // shield bubble (world space, unflipped)
  if (f.shield) {
    c.save();
    const bx = sx, by = f.y - 46 * s;
    const grd = c.createRadialGradient(bx, by, 20, bx, by, 60 * s);
    grd.addColorStop(0, 'rgba(129,212,250,.05)');
    grd.addColorStop(.8, 'rgba(129,212,250,.22)');
    grd.addColorStop(1, 'rgba(179,229,252,.65)');
    c.fillStyle = grd; circ(c, bx, by, 60 * s); c.fill();
    c.strokeStyle = 'rgba(225,245,254,.9)'; c.lineWidth = 2.5;
    circ(c, bx, by, 60 * s); c.stroke();
    c.restore();
  }
  c.globalAlpha = 1;
}
function shadeCol(hex) {
  // darker variant for back limbs
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, (n >> 16) - 40), g = Math.max(0, ((n >> 8) & 255) - 40), b = Math.max(0, (n & 255) - 40);
  return `rgb(${r},${g},${b})`;
}
