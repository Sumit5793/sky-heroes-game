'use strict';
// ---- game orchestration: menu, 3 parts, waves, boss, girl entry, finisher, ending ----

const $ = id => document.getElementById(id);
const show = id => $(id).classList.add('vis');
const hide = id => $(id).classList.remove('vis');

window.Game = {
  state: 'menu', part: 1, phase: '',
  queue: [], activeMax: 1, totalWave: 0, spawnCd: 0,
  story: null, storyLine: 0, storyChars: 0, storyDone: null, storyCast: [], storyFx: '', storyFxT: 0,
  announceTxt: '', announceSub: '', announceT: 0, announceMax: 1,
  fightT: 0, winT: -1, deathShown: false,
  boss: null, boyAside: null, asideT: 0,
  finT: -1, spWait: false, hitStop: 0, slowT: 0,
  guruDone: false, paused: false,
  retryFn: null, menuCast: [],
  prog: parseInt(localStorage.getItem('sh_prog') || '1'),

  init() {
    const cv = $('cv');
    G.canvas = cv; G.ctx = cv.getContext('2d');
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      G.dpr = dpr;
      cv.width = G.W * dpr; cv.height = G.H * dpr;
      const k = Math.min(innerWidth / G.W, innerHeight / G.H);
      cv.style.width = (G.W * k) + 'px'; cv.style.height = (G.H * k) + 'px';
    };
    fit(); addEventListener('resize', fit);

    Faces.load(() => this.refreshFaceUI());
    Sprites.load();
    Input.bindTouch();
    this.bindUI();
    this.setupMenuScene();

    cv.addEventListener('pointerdown', () => {
      SFX.init();
      if (this.state === 'story') this.storyTap();
      else Input.press('ok');
    });

    G.fxLow = localStorage.getItem('sh_fx') === 'low';
    let last = performance.now();
    const tick = raw => {
      let dt = raw;
      if (this.hitStop > 0) { this.hitStop -= raw; dt = 0; }        // impact freeze
      else if (this.slowT > 0) { this.slowT -= raw; dt *= .35; }    // cinematic slow-mo
      G.time += dt; G.dt = dt;
      try {
        if (!this.paused) this.update(dt);
        this.draw();
      } catch (err) {
        if ((this._ec = (this._ec || 0) + 1) <= 3) console.error('frame error:', err);
      }
      Input.endFrame();
    };
    const frame = ts => {
      requestAnimationFrame(frame);
      const dt = clamp((ts - last) / 1000, 0, .04);
      last = ts; this._lastTs = performance.now();
      tick(dt);
    };
    requestAnimationFrame(frame);
    this._lastTs = performance.now();
    // fallback: rAF ruk jaye (hidden tab) to bhi game chalta rahe
    setInterval(() => {
      if (performance.now() - this._lastTs > 300) { last = performance.now(); tick(.033); }
    }, 33);
    this._tick = tick;
    this.step = (n = 1, dt = .033) => { for (let i = 0; i < n; i++) tick(dt); };

    // dev jump: ?jump=f1|f2|f3|guru|boss|girl|fin|gal
    const j = new URLSearchParams(location.search).get('jump');
    if (j) setTimeout(() => this.devJump(j), 60);
  },

  devJump(j) {
    hide('menuScr'); SFX.on = false;
    if (j === 'f1') this.beginFight(1);
    else if (j === 'f2') { this.guruDone = true; this.beginFight(2); }
    else if (j === 'f3') { this.guruDone = true; this.beginFight(3); }
    else if (j === 'guru') this.playStory(Story.guru, () => { this.guruDone = true; this.beginFight(2); });
    else if (j === 'boss') { this.guruDone = true; this.beginBossFight(); }
    else if (j === 'girl') { this.guruDone = true; this.girlCutscene(); }
    else if (j === 'fin') { this.guruDone = true; this.beginGirlPhase(); if (this.boss) this.boss.hp = this.boss.maxHp * .26; }
    else if (j === 'gal') this.playStory(Story.ending, () => this.showEnd());
  },

  // ================= UI =================
  bindUI() {
    $('startBtn').onclick = () => { SFX.init(); SFX.click(); hide('menuScr'); this.startPart(Math.min(this.prog, 3)); };
    document.querySelectorAll('.chip').forEach(ch => {
      ch.onclick = () => {
        const p = parseInt(ch.dataset.p);
        if (p > this.prog) return;
        SFX.init(); SFX.click(); hide('menuScr'); this.startPart(p);
      };
    });
    $('facesBtn').onclick = () => { SFX.click(); hide('menuScr'); show('facesScr'); this.refreshFaceUI(); };
    $('ctrlBtn').onclick = () => { SFX.click(); hide('menuScr'); show('ctrlScr'); };
    $('facesBack').onclick = () => { SFX.click(); hide('facesScr'); show('menuScr'); };
    $('ctrlBack').onclick = () => { SFX.click(); hide('ctrlScr'); show('menuScr'); };
    $('upBoy').onclick = () => Faces.pick('boy', () => this.refreshFaceUI());
    $('upGirl').onclick = () => Faces.pick('girl', () => this.refreshFaceUI());
    $('clrBoy').onclick = () => Faces.clear('boy', () => this.refreshFaceUI());
    $('clrGirl').onclick = () => Faces.clear('girl', () => this.refreshFaceUI());
    $('nameBoy').onchange = e => { Faces.setName('boy', e.target.value); this.refreshFaceUI(); };
    $('nameGirl').onchange = e => { Faces.setName('girl', e.target.value); this.refreshFaceUI(); };
    const mt = $('muteBtn');
    const syncMute = () => { mt.textContent = SFX.on ? '🔊' : '🔇'; };
    mt.onclick = () => { SFX.init(); SFX.setOn(!SFX.on); syncMute(); }; syncMute();
    const fx = $('fxBtn');
    const syncFx = () => { fx.textContent = G.fxLow ? '💤 FX Low' : '✨ FX High'; };
    fx.onclick = () => { G.fxLow = !G.fxLow; localStorage.setItem('sh_fx', G.fxLow ? 'low' : 'high'); SFX.click(); syncFx(); };
    setTimeout(syncFx, 0);
    $('resumeBtn').onclick = () => { this.paused = false; hide('pauseScr'); };
    $('pmuteBtn').onclick = () => { SFX.setOn(!SFX.on); $('pmuteBtn').textContent = SFX.on ? '🔊 Sound ON' : '🔇 Sound OFF'; };
    $('quitBtn').onclick = () => { this.paused = false; hide('pauseScr'); this.toMenu(); };
    $('retryBtn').onclick = () => { SFX.click(); hide('deathScr'); this.deathShown = false; this.retryFn && this.retryFn(); };
    $('deathQuit').onclick = () => { hide('deathScr'); this.deathShown = false; this.toMenu(); };
    $('endReplay').onclick = () => { SFX.click(); hide('endScr'); this.startPart(1); };
    $('endMenu').onclick = () => { hide('endScr'); this.toMenu(); };
    $('dlgSkip').onclick = e => { e.stopPropagation(); this.endStory(); };
    $('dlg').onclick = () => this.storyTap();
  },

  refreshFaceUI() {
    $('nameBoy').value = Faces.names.boy;
    $('nameGirl').value = Faces.names.girl;
    [['fb', 'boy'], ['fg', 'girl']].forEach(([id, s]) => {
      const cv = $(id), c = cv.getContext('2d');
      c.clearRect(0, 0, 96, 96);
      c.save(); circ(c, 48, 48, 46); c.clip();
      if (Faces.img[s]) c.drawImage(Faces.img[s], 0, 0, 96, 96);
      else {
        c.fillStyle = s === 'boy' ? '#ff5722' : '#00bcd4'; c.fillRect(0, 0, 96, 96);
        c.fillStyle = '#fff'; c.font = '40px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(s === 'boy' ? '👦' : '👧', 48, 52);
      }
      c.restore();
    });
  },

  setButtons(kind) {
    $('btnP1').textContent = kind === 'girl' ? '💧' : '🔥';
    $('btnP2').textContent = kind === 'girl' ? '❄️' : '🌪️';
    $('btnSp').textContent = kind === 'girl' ? '🌍' : '🛡️';
  },

  setupMenuScene() {
    World.setArena('desert');
    const b = new Fighter('boy', 'none', G.W * .60); b.scripted = true; b.pose = 'idle'; b.face = -1;
    const g = new Fighter('girl', 'none', G.W * .74); g.scripted = true; g.pose = 'idle'; g.face = 1;
    this.menuCast = [b, g];
  },

  toMenu() {
    this.state = 'menu'; G.fighters = []; G.projs = []; G.px = [];
    hide('dlg'); this.setupMenuScene(); show('menuScr');
    this.refreshChips();
  },
  refreshChips() {
    document.querySelectorAll('.chip').forEach(ch => {
      const p = parseInt(ch.dataset.p);
      ch.classList.toggle('lock', p > this.prog);
    });
  },
  saveProg(p) {
    if (p > this.prog) { this.prog = p; localStorage.setItem('sh_prog', '' + p); }
    this.refreshChips();
  },

  announce(txt, dur = 2.4, sub = '') {
    this.announceTxt = txt; this.announceSub = sub;
    this.announceT = dur; this.announceMax = dur;
  },

  // ================= FLOW =================
  startPart(n) {
    this.part = n;
    if (n === 1) this.playStory(Story.intro, () => this.beginFight(1));
    else if (n === 2) this.playStory(Story.guru, () => { this.guruDone = true; this.beginFight(2); });
    else { this.guruDone = true; this.beginFight(3); }
  },

  mkPlayer(kind, x = 180) {
    const f = new Fighter(kind, 'hero', x);
    if (kind === 'boy' && this.guruDone) { f.dmgMul = 1.45; f.maxHp = 130; f.hp = 130; f.maxEn = 120; f.en = 120; f.aura = '#ffd54f'; }
    if (kind === 'girl') { f.dmgMul = 1.35; f.aura = '#4dd0e1'; }
    G.player = f; G.fighters.push(f);
    this.setButtons(kind);
    return f;
  },

  beginFight(n) {
    this.state = 'fight'; this.phase = n === 3 ? 'waves' : '';
    this.fightT = 0; this.winT = -1; this.spawnCd = .8; this.deathShown = false;
    G.fighters = []; G.projs = []; G.px = []; G.camX = 0;
    this.boss = null; this.boyAside = null;
    if (n === 1) {
      World.setArena('desert'); this.mkPlayer('boy');
      this.queue = ['raider']; this.activeMax = 1;
      this.announce('PART 1 — REGISTAN 🏜️', 2.6, 'Enemy: BHUJANG');
    } else if (n === 2) {
      World.setArena('jungle'); this.mkPlayer('boy');
      this.queue = ['jungle', 'jungle', 'jungle', 'jungle', 'jungle']; this.activeMax = 2;
      this.announce('PART 2 — JUNGLE 🌴', 2.6, '5 Saaya Yoddha!');
    } else {
      World.setArena('sky'); this.mkPlayer('boy');
      this.queue = Array(15).fill('sky'); this.activeMax = 3; this.totalWave = 15;
      this.announce('PART 3 — AASMAN ☁️', 2.6, '15 Saaya Soldiers aa rahe hai!');
    }
    this.retryFn = () => this.beginFight(n);
  },

  beginBossFight() {
    this.state = 'fight'; this.phase = 'bossBoy';
    this.fightT = 0; this.winT = -1; this.deathShown = false;
    G.fighters = []; G.projs = []; G.px = []; G.camX = 0;
    World.setArena('skyhigh');
    this.mkPlayer('boy', 220);
    const boss = new Fighter('boss', 'enemy', 1050);
    G.fighters.push(boss); this.boss = boss; this.boyAside = null;
    this.announce('MAHA-YUDH 👹', 2.6, 'KAAL — Saaya Sena ka Sardar');
    SFX.roar();
    this.retryFn = () => this.beginBossFight();
  },

  girlCutscene() {
    this.phase = 'girlCut';
    this.playStory(Story.girlEntry, () => this.beginGirlPhase());
  },

  beginGirlPhase() {
    this.state = 'fight'; this.phase = 'bossGirl';
    this.fightT = 0; this.winT = -1; this.deathShown = false;
    G.fighters = []; G.projs = []; G.px = []; G.camX = 0;
    World.setArena('skyhigh');
    const boyA = new Fighter('boy', 'hero', 150);
    boyA.scripted = true; boyA.pose = 'kneel'; boyA.face = 1;
    this.boyAside = boyA; this.asideT = 0;
    G.fighters.push(boyA);
    this.mkPlayer('girl', 400);
    const boss = new Fighter('boss', 'enemy', 1000);
    boss.hp = boss.maxHp * .7;
    G.fighters.push(boss); this.boss = boss;
    this.announce(Faces.names.girl.toUpperCase() + ' ENTRY! 💥', 2.4, 'Full power! Kaal ko maja chakhao!');
    SFX.girlIn();
    this.retryFn = () => this.beginGirlPhase();
  },

  startFinisher() {
    this.state = 'finisher'; this.phase = 'finisher';
    this.finT = 0; this.spWait = true;
    const boss = this.boss, girl = G.player, boy = this.boyAside;
    boss.scripted = true; boss.pose = 'hit'; boss.frozenT = 0;
    girl.scripted = true; girl.pose = 'idle'; girl.face = boss.x > girl.x ? 1 : -1;
    if (boy) { boy.scripted = true; boy.pose = 'idle'; boy.face = boss.x > boy.x ? 1 : -1; }
    G.projs = [];
    this.announce('⚡ SPECIAL DABAO!', 3.5, 'BHAI-BEHEN COMBO ATTACK!');
  },

  showEnd() {
    this.state = 'end';
    this.saveProg(4);
    $('endNames').textContent = `${Faces.names.boy} & ${Faces.names.girl} ki kahani jaari rahegi…`;
    show('endScr');
    SFX.win();
  },

  // ================= STORY PLAYER =================
  playStory(scene, done) {
    this.state = 'story'; this.story = scene; this.storyDone = done;
    this.storyLine = -1; this.storyFx = ''; this.storyFxT = 0;
    G.fighters = []; G.projs = []; G.px = []; G.camX = 0;
    World.setArena(scene.bg);
    this.storyCast = scene.cast.map(a => {
      const f = new Fighter(a.kind, 'none', a.x * G.W);
      f.scripted = true; f.pose = a.pose; f.face = a.flip; f.meta = a;
      if (a.air !== undefined) f.y = G.H * a.air;
      f.hidden = a.showAt !== undefined;
      f.dropT = -1;
      return f;
    });
    show('dlg');
    this.nextLine();
  },
  curLine() { return this.story.lines[this.storyLine]; },
  subst(t) { return t.replace(/\{B\}/g, Faces.names.boy).replace(/\{G\}/g, Faces.names.girl); },
  nextLine() {
    this.storyLine++;
    if (this.storyLine >= this.story.lines.length) { this.endStory(); return; }
    this.storyChars = 0;
    const ln = this.curLine();
    const w = Story.who[ln.who];
    const nm = typeof w.name === 'function' ? w.name() : w.name;
    $('dlgName').textContent = nm;
    $('dlgName').style.background = w.col;
    // reveal actors
    this.storyCast.forEach(f => {
      if (f.meta.showAt !== undefined && this.storyLine >= f.meta.showAt && f.hidden) {
        f.hidden = false;
        if (f.meta.drop) f.dropT = 0;
      }
    });
    if (ln.fx) this.doFx(ln.fx);
  },
  doFx(fx) {
    if (fx === 'powerup') {
      G.flash = .8; SFX.powerup();
      const boy = this.storyCast.find(f => f.kind === 'boy');
      if (boy) burst(boy.x, boy.y - 50, 30, ['#ffe082', '#ffca28', '#fff'], 300, 5, .9, -60, 'star');
    } else if (fx === 'roar') { shakeCam(10); SFX.roar(); }
    else if (fx === 'girlIn') {
      G.flash = .9; SFX.girlIn();
      this.storyFx = 'petals'; this.storyFxT = 1.6;
    } else if (fx === 'flyup') {
      this.storyCast.forEach(f => { if (f.kind === 'boss' || f.kind === 'boy') f.rise = true; });
      SFX.whoosh();
    }
  },
  storyTap() {
    SFX.init();
    if (!this.story) return;
    const ln = this.curLine(); if (!ln) return;
    const full = this.subst(ln.text);
    if (this.storyChars < full.length) this.storyChars = full.length;
    else { SFX.click(); this.nextLine(); }
  },
  endStory() {
    hide('dlg');
    const done = this.storyDone; this.storyDone = null; this.story = null;
    done && done();
  },

  // ================= UPDATE =================
  update(dt) {
    if (this.announceT > 0) this.announceT -= dt;
    updatePx(dt);

    if (this.state === 'menu') {
      this.menuCast.forEach(f => f.update(dt));
      return;
    }

    if (this.state === 'story') {
      const ln = this.curLine();
      if (ln) this.storyChars += 30 * dt;
      this.storyCast.forEach(f => {
        f.update(dt);
        if (f.dropT >= 0 && f.dropT < 1) {
          f.dropT = Math.min(1, f.dropT + dt / .9);
          f.y = lerp(-60, G.arena.groundY, easeOut(f.dropT));
          if (f.dropT >= 1) { burst(f.x, f.y, 16, ['#ff80ab', '#f8bbd0', '#fff'], 240, 5, .6); shakeCam(6); }
        }
        if (f.rise) { f.y -= 200 * dt; }
      });
      if (this.storyFxT > 0) {
        this.storyFxT -= dt;
        for (let i = 0; i < 2; i++) addPx({ x: rand(G.W), y: -10, vx: rand(-30, 30), vy: rand(80, 160), col: ['#ff80ab', '#f8bbd0', '#ffd1e0'][i % 3], size: rand(4, 7), life: 2.2, shape: 'petal' });
      }
      if (Input.just('ok')) this.storyTap();
      G.shake = Math.max(0, G.shake - dt * 30);
      G.flash = Math.max(0, G.flash - dt * 1.6);
      return;
    }

    if (this.state === 'fight') this.updateFight(dt);
    else if (this.state === 'finisher') this.updateFinisher(dt);

    G.shake = Math.max(0, G.shake - dt * 30);
    G.flash = Math.max(0, G.flash - dt * 1.6);
  },

  updateFight(dt) {
    this.fightT += dt;
    Input.poll();
    if (Input.just('pause')) { this.paused = true; show('pauseScr'); return; }

    const p = G.player;
    if (p && !p.dead) p.control(Input, dt);
    for (const f of G.fighters) f.update(dt);
    // enemies ko ek-dusre par chadhne se roko
    const foes = G.fighters.filter(f => f.team === 'enemy' && !f.dead && !f.scripted && f.sinkT <= 0);
    for (let i = 0; i < foes.length; i++) for (let j = i + 1; j < foes.length; j++) {
      const a = foes[i], b = foes[j], dx = b.x - a.x;
      if (Math.abs(dx) < 52 && Math.abs(b.y - a.y) < 60) {
        const push = (52 - Math.abs(dx)) * .5 * (dx >= 0 ? 1 : -1);
        a.x = clamp(a.x - push, 30, G.arena.w - 30);
        b.x = clamp(b.x + push, 30, G.arena.w - 30);
      }
    }
    // remove faded dead enemies
    for (let i = G.fighters.length - 1; i >= 0; i--) {
      const f = G.fighters[i];
      if (f.dead && f.team === 'enemy' && f.deadT > 1.1) G.fighters.splice(i, 1);
    }
    Chars.updateProjs(dt);

    // boy aside stands up after a moment
    if (this.boyAside && this.phase === 'bossGirl') {
      this.asideT += dt;
      if (this.asideT > 4 && this.boyAside.pose === 'kneel') this.boyAside.pose = 'idle';
    }

    // spawning
    this.spawnCd -= dt;
    const active = G.fighters.filter(f => f.team === 'enemy' && !f.dead).length;
    if (this.queue.length && active < this.activeMax && this.spawnCd <= 0) {
      this.spawnCd = .7;
      const kind = this.queue.shift();
      const side = Math.random() < .5 ? -1 : 1;
      const ex = clamp(p.x + side * rand(380, 560), 60, G.arena.w - 60);
      const e = new Fighter(kind, 'enemy', ex);
      e.y = 90; e.dropIn = 1.2;
      G.fighters.push(e);
    }

    // camera
    if (p) {
      const target = clamp(p.x - G.W * .45, 0, G.arena.w - G.W);
      G.camX += (target - G.camX) * Math.min(1, dt * 6);
    }

    // player death
    if (p && p.dead && !this.deathShown) {
      this.deathShown = true;
      setTimeout(() => {
        if (!p.dead) return;
        $('deathTxt').textContent = `Are! ${Faces.names[p.kind] || 'Hero'} gir gaya… Koi baat nahi — HERO phir uthta hai! 💪`;
        show('deathScr');
      }, 900);
      return;
    }

    // boss triggers
    if (this.phase === 'bossBoy' && this.boss && p && !p.dead) {
      if (p.hp < p.maxHp * .35 || this.boss.hp < this.boss.maxHp * .55 || this.fightT > 75) {
        this.girlCutscene();
        return;
      }
    }
    if (this.phase === 'bossGirl' && this.boss && !this.boss.dead && this.boss.hp <= this.boss.maxHp * .25) {
      this.startFinisher();
      return;
    }

    // win check
    const enemiesLeft = this.queue.length + G.fighters.filter(f => f.team === 'enemy' && !f.dead).length;
    if (enemiesLeft === 0 && p && !p.dead && this.phase !== 'bossBoy' && this.phase !== 'bossGirl') {
      if (this.winT < 0) { this.winT = 1.4; p.pose = 'win'; p.scripted = true; SFX.win(); }
      else {
        this.winT -= dt;
        if (this.winT <= 0) {
          if (this.part === 1) { this.saveProg(2); this.playStory(Story.p1win, () => this.startPart(2)); }
          else if (this.part === 2) { this.saveProg(3); this.playStory(Story.p2win, () => this.startPart(3)); }
          else if (this.phase === 'waves') this.playStory(Story.bossIntro, () => this.beginBossFight());
        }
      }
    }
  },

  updateFinisher(dt) {
    Input.poll();
    const boss = this.boss, girl = G.player, boy = this.boyAside;
    for (const f of G.fighters) f.update(dt);
    if (this.spWait) {
      if (Input.just('sp') || Input.just('p1') || Input.just('ok')) {
        this.spWait = false; this.finT = 0;
        this.slowT = .9; // cinematic ramp-in
        if (girl) girl.pose = 'hands';
        if (boy) boy.pose = 'eyefire';
        SFX.fire(); SFX.water();
        if (navigator.vibrate) navigator.vibrate([40, 30, 40, 30, 90]);
        this.announce('BHAI-BEHEN COMBO!! ⚡', 2, '');
      }
      return;
    }
    this.finT += dt;
    shakeCam(4);
    if (boss && !boss.dead) {
      boss.hp = Math.max(0, boss.maxHp * .25 * (1 - this.finT / 2.2));
      if (Math.random() < .5) burst(boss.x + rand(-30, 30), boss.y - rand(20, 90), 3, ['#fff', '#ffe082', '#81d4fa'], 200, 4, .3);
    }
    if (this.finT > 2.2 && boss && !boss.dead) {
      boss.die(); G.flash = 1; shakeCam(16);
      SFX.blast(); SFX.roar();
    }
    if (this.finT > 3.6) {
      this.finT = -1;
      this.playStory(Story.ending, () => this.showEnd());
    }
  },

  // ================= DRAW =================
  draw() {
    const c = G.ctx;
    c.setTransform(G.dpr, 0, 0, G.dpr, 0, 0);
    c.clearRect(0, 0, G.W, G.H);
    c.save();
    if (G.shake > 0) c.translate(rand(-G.shake, G.shake), rand(-G.shake, G.shake));

    World.draw(c);

    if (this.state === 'menu') {
      this.menuCast.forEach(f => drawFighter(c, f));
      drawPxCam(c);
    } else if (this.state === 'story') {
      this.storyCast.forEach(f => { if (!f.hidden && f.y > -80) drawFighter(c, f); });
      drawPxCam(c);
    } else if (this.state === 'fight' || this.state === 'finisher') {
      const others = G.fighters.filter(f => f !== G.player);
      others.forEach(f => drawFighter(c, f));
      if (G.player) drawFighter(c, G.player);
      Chars.drawProjs(c);
      drawPxCam(c);
      if (this.state === 'finisher' && !this.spWait && this.finT >= 0 && this.finT < 2.4) this.drawBeams(c);
      this.drawHUD(c);
    }

    c.restore();
    World.postFX(c);

    // announce
    if (this.announceT > 0) {
      const a = clamp(Math.min(this.announceT * 3, (this.announceMax - this.announceT) * 6 + .15), 0, 1);
      c.globalAlpha = a;
      c.font = "900 46px 'Comic Sans MS','Chalkboard SE',sans-serif";
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 8; c.strokeStyle = 'rgba(30,10,60,.85)';
      c.strokeText(this.announceTxt, G.W / 2, 140);
      c.fillStyle = '#ffe082';
      c.fillText(this.announceTxt, G.W / 2, 140);
      if (this.announceSub) {
        c.font = "700 22px 'Comic Sans MS','Chalkboard SE',sans-serif";
        c.lineWidth = 5; c.strokeText(this.announceSub, G.W / 2, 182);
        c.fillStyle = '#fff'; c.fillText(this.announceSub, G.W / 2, 182);
      }
      c.globalAlpha = 1;
    }

    // dialog typewriter text
    if (this.state === 'story' && this.story) {
      const ln = this.curLine();
      if (ln) {
        const full = this.subst(ln.text);
        $('dlgText').textContent = full.slice(0, Math.floor(this.storyChars));
        $('dlgNext').style.opacity = this.storyChars >= full.length ? 1 : 0;
      }
    }

    if (G.flash > 0) {
      c.fillStyle = `rgba(255,255,255,${Math.min(1, G.flash)})`;
      c.fillRect(0, 0, G.W, G.H);
    }
  },

  drawBeams(c) {
    const boss = this.boss, girl = G.player, boy = this.boyAside;
    if (!boss) return;
    const bx = boss.x - G.camX, by = boss.y - 60 * boss.scale;
    const pul = 1 + Math.sin(G.time * 30) * .3;
    const beam = (x, y, col1, col2) => {
      c.save();
      c.strokeStyle = col1; c.lineWidth = 16 * pul; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y); c.lineTo(bx, by); c.stroke();
      c.strokeStyle = col2; c.lineWidth = 7 * pul;
      c.beginPath(); c.moveTo(x, y); c.lineTo(bx, by); c.stroke();
      c.restore();
    };
    if (boy) beam(boy.x - G.camX + boy.face * 10, boy.y - 99, 'rgba(255,112,67,.75)', '#ffe082');
    if (girl) beam(girl.x - G.camX + girl.face * 22, girl.y - 52, 'rgba(41,182,246,.75)', '#e1f5fe');
    c.fillStyle = `rgba(255,255,255,${.5 + Math.sin(G.time * 20) * .3})`;
    circ(c, bx, by, 40 + Math.sin(G.time * 25) * 10); c.fill();
  },

  drawHUD(c) {
    const p = G.player; if (!p) return;
    // portrait
    c.save();
    c.fillStyle = 'rgba(20,10,40,.55)';
    rr(c, 12, 12, 250, 52, 14); c.fill();
    const img = Faces.img[p.kind];
    const spr = Sprites.img[Sprites.map(p.kind)];
    c.save(); circ(c, 38, 38, 20); c.clip();
    if (img) c.drawImage(img, 18, 18, 40, 40);
    else if (spr) {
      const hw = spr.width * .56;
      c.drawImage(spr, (spr.width - hw) / 2, spr.height * .005, hw, hw, 18, 18, 40, 40);
    }
    else { c.fillStyle = p.kind === 'girl' ? '#00bcd4' : '#ff5722'; c.fillRect(18, 18, 40, 40); c.fillStyle = '#fff'; c.font = '20px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(p.kind === 'girl' ? '👧' : '👦', 38, 40); }
    c.restore();
    c.strokeStyle = p.kind === 'girl' ? '#4dd0e1' : '#ffab40'; c.lineWidth = 3;
    circ(c, 38, 38, 20); c.stroke();
    // hp
    const hpw = 180;
    c.fillStyle = 'rgba(255,255,255,.25)'; rr(c, 66, 22, hpw, 14, 7); c.fill();
    const hk = clamp(p.hp / p.maxHp, 0, 1);
    c.fillStyle = hk > .4 ? '#66bb6a' : hk > .2 ? '#ffa726' : '#ef5350';
    if (hk > 0) { rr(c, 66, 22, hpw * hk, 14, 7); c.fill(); }
    // energy
    c.fillStyle = 'rgba(255,255,255,.25)'; rr(c, 66, 40, hpw, 9, 5); c.fill();
    c.fillStyle = '#4fc3f7';
    const ek = clamp(p.en / p.maxEn, 0, 1);
    if (ek > 0) { rr(c, 66, 40, hpw * ek, 9, 5); c.fill(); }
    // cd pips
    const pips = [p.cdP1 <= 0, p.cdP2 <= 0, p.kind === 'girl' ? p.cdSP <= 0 : true];
    pips.forEach((ok, i) => {
      c.fillStyle = ok ? '#aeea00' : 'rgba(255,255,255,.3)';
      circ(c, 74 + i * 16, 57, 4); c.fill();
    });
    c.restore();

    // right side: boss bar or enemy count
    if (this.boss && !this.boss.dead && (this.phase.startsWith('boss') || this.phase === 'finisher')) {
      const w = 300, x = G.W - w - 20;
      c.fillStyle = 'rgba(20,10,40,.55)'; rr(c, x - 10, 14, w + 20, 40, 12); c.fill();
      c.font = "800 15px 'Comic Sans MS',sans-serif"; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillStyle = '#ce93d8'; c.fillText('👹 KAAL', x, 28);
      c.fillStyle = 'rgba(255,255,255,.25)'; rr(c, x, 38, w, 10, 5); c.fill();
      c.fillStyle = '#ab47bc';
      const bk = clamp(this.boss.hp / this.boss.maxHp, 0, 1);
      if (bk > 0) { rr(c, x, 38, w * bk, 10, 5); c.fill(); }
    } else if (this.state === 'fight') {
      const left = this.queue.length + G.fighters.filter(f => f.team === 'enemy' && !f.dead).length;
      if (left > 0) {
        c.fillStyle = 'rgba(20,10,40,.55)'; rr(c, G.W - 150, 14, 130, 34, 12); c.fill();
        c.font = "800 17px 'Comic Sans MS',sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillStyle = '#fff';
        c.fillText(this.phase === 'waves' ? `👹 ${left} / ${this.totalWave}` : `👹 x ${left}`, G.W - 85, 32);
      }
    }

    // control hint at fight start
    if (this.fightT < 6 && this.part === 1 && this.phase === '' && this.state === 'fight') {
      c.globalAlpha = clamp(6 - this.fightT, 0, 1) * .9;
      c.font = "700 15px 'Comic Sans MS',sans-serif"; c.textAlign = 'center';
      c.fillStyle = '#fff';
      const touch = navigator.maxTouchPoints > 0 && innerWidth < 1100;
      c.fillText(touch ? 'Joystick: chalo/udo (jhatka = DASH 💨) • 👊 maro • 🔥 aankh-agni • 🌪️ hawa • 🛡️ shield'
        : '← → chalo (←← DASH 💨) • ↑ udo (pakde raho = FLY) • J 👊 • K 🔥 • L 🌪️ • I 🛡️', G.W / 2, G.H - 18);
      c.globalAlpha = 1;
    }
  },
};

function drawPxCam(c) {
  c.save(); c.translate(-G.camX, 0);
  drawPx(c);
  c.restore();
}

addEventListener('DOMContentLoaded', () => Game.init());
