'use strict';
// ---- WebAudio synth sounds (no audio files needed) ----
window.SFX = {
  ac: null,
  on: localStorage.getItem('sh_mute') !== '1',
  init() {
    if (!this.ac) { try { this.ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } }
    if (this.ac && this.ac.state === 'suspended') this.ac.resume();
  },
  setOn(v) { this.on = v; localStorage.setItem('sh_mute', v ? '0' : '1'); },
  panOf(x) {
    if (x === undefined || !window.G) return 0;
    return clamp(((x - G.camX) - G.W / 2) / (G.W * .6), -1, 1) * .7;
  },
  _out(g, pan) {
    if (pan && this.ac.createStereoPanner) {
      const p = this.ac.createStereoPanner(); p.pan.value = pan;
      g.connect(p); p.connect(this.ac.destination);
    } else g.connect(this.ac.destination);
  },
  tone(f0, f1, dur, type = 'sine', vol = .2, delay = 0, pan = 0) {
    if (!this.on || !this.ac) return;
    const t = this.ac.currentTime + delay;
    const o = this.ac.createOscillator(), g = this.ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(Math.max(30, f0), t);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g); this._out(g, pan);
    o.start(t); o.stop(t + dur + .02);
  },
  noise(dur, vol = .2, fq = 800, delay = 0, pan = 0) {
    if (!this.on || !this.ac) return;
    const t = this.ac.currentTime + delay;
    const n = this.ac.sampleRate * dur | 0;
    const b = this.ac.createBuffer(1, Math.max(1, n), this.ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const s = this.ac.createBufferSource(); s.buffer = b;
    const f = this.ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = fq;
    const g = this.ac.createGain(); g.gain.value = vol;
    s.connect(f); f.connect(g); this._out(g, pan);
    s.start(t);
  },
  click() { this.tone(600, 900, .06, 'square', .07) },
  punch(x) { const p = this.panOf(x); this.noise(.07, .3, 500, 0, p); this.tone(120, 70, .08, 'square', .15, 0, p) },
  whoosh(x) { this.noise(.12, .1, 1800, 0, this.panOf(x)) },
  fire(x) { const p = this.panOf(x); this.noise(.18, .18, 1200, 0, p); this.tone(300, 90, .2, 'sawtooth', .09, 0, p) },
  water(x) { const p = this.panOf(x); this.tone(500, 260, .18, 'sine', .14, 0, p); this.noise(.15, .09, 2600, 0, p) },
  ice() { this.tone(1300, 1900, .09, 'square', .09); this.tone(900, 1500, .09, 'square', .07, .05) },
  arrow(x) { this.tone(900, 250, .1, 'sawtooth', .09, 0, this.panOf(x)) },
  blast() { this.noise(.35, .35, 500); this.tone(90, 45, .35, 'sawtooth', .18) },
  shieldUp() { this.tone(260, 430, .12, 'sine', .11) },
  sink() { this.tone(160, 55, .5, 'sawtooth', .18); this.noise(.4, .22, 220) },
  hurt(x) { this.tone(230, 120, .14, 'square', .13, 0, this.panOf(x)) },
  powerup() { [440, 560, 680, 880].forEach((f, i) => this.tone(f, f * 1.2, .12, 'triangle', .14, i * .09)) },
  roar() { this.noise(.5, .35, 260); this.tone(90, 38, .6, 'sawtooth', .22) },
  win() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, .16, 'triangle', .16, i * .13)) },
  girlIn() { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, f * 1.08, .14, 'sine', .13, i * .08)) },
};
