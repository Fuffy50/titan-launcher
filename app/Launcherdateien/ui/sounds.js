/* Titan Launcher – Toene: Klick-Toene (SFX) und Hintergrundmusik (MUSIC). Alles wird live mit WebAudio erzeugt, es gibt keine Sound-Dateien.
   Beides ist von Anfang an aus und wird in den Einstellungen unter "Toene" angemacht. Wird vor app.js geladen. */
'use strict';

/* Ein Ton: [Start-Frequenz, End-Frequenz, Beginn (s), Laenge (s), Wellenform, Lautstaerke] */
const SFX_SETS = {
  sanft: { click: [[520, 620, 0, .07, 'sine', .5]], hover: [[880, 900, 0, .035, 'sine', .14]], toast: [[660, 660, 0, .16, 'sine', .35], [880, 880, .09, .22, 'sine', .3]], win: [[523, 523, 0, .2, 'sine', .4], [659, 659, .1, .2, 'sine', .4], [784, 784, .2, .2, 'sine', .4], [1047, 1047, .3, .5, 'sine', .4]], err: [[330, 220, 0, .28, 'sine', .45]] },
  arcade: { click: [[300, 760, 0, .06, 'square', .2]], hover: [[1200, 1200, 0, .02, 'square', .06]], toast: [[988, 988, 0, .07, 'square', .18], [1319, 1319, .07, .26, 'square', .18]], win: [[523, 523, 0, .09, 'square', .2], [659, 659, .09, .09, 'square', .2], [784, 784, .18, .09, 'square', .2], [1047, 1047, .27, .16, 'square', .2], [784, 784, .43, .09, 'square', .2], [1047, 1047, .52, .36, 'square', .2]], err: [[220, 90, 0, .32, 'sawtooth', .22]] },
  blubb: { click: [[260, 720, 0, .09, 'sine', .6]], hover: [[480, 640, 0, .04, 'sine', .16]], toast: [[340, 900, 0, .12, 'sine', .45], [460, 1200, .11, .14, 'sine', .4]], win: [[300, 700, 0, .12, 'sine', .5], [400, 900, .11, .12, 'sine', .5], [520, 1150, .22, .12, 'sine', .5], [700, 1600, .33, .2, 'sine', .5]], err: [[600, 160, 0, .26, 'sine', .5]] },
  holz: { click: [[190, 120, 0, .05, 'triangle', .9]], hover: [[320, 260, 0, .02, 'triangle', .22]], toast: [[392, 392, 0, .1, 'triangle', .6], [523, 523, .1, .16, 'triangle', .55]], win: [[392, 392, 0, .1, 'triangle', .6], [494, 494, .1, .1, 'triangle', .6], [587, 587, .2, .1, 'triangle', .6], [784, 784, .3, .34, 'triangle', .6]], err: [[160, 80, 0, .2, 'triangle', .9]] },
  scifi: { click: [[1400, 380, 0, .08, 'sawtooth', .14]], hover: [[2000, 1700, 0, .025, 'sine', .08]], toast: [[440, 1760, 0, .2, 'sawtooth', .1], [1760, 1760, .18, .2, 'sine', .22]], win: [[220, 880, 0, .3, 'sawtooth', .12], [440, 1320, .15, .3, 'sawtooth', .1], [1760, 1760, .4, .5, 'sine', .26]], err: [[700, 90, 0, .4, 'sawtooth', .18]] }
};
const SFX = {
  ctx: null, out: null, n: 0, at: {},
  ac() {
    if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; this.ctx = new C(); this.out = this.ctx.createDynamicsCompressor(); this.out.connect(this.ctx.destination); }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => { });
    return this.ctx;
  },
  tone(c, out, t, n, vol) {
    const o = c.createOscillator(), g = c.createGain(), t0 = t + n[2];
    o.type = n[4]; o.frequency.setValueAtTime(n[0], t0); if (n[1] !== n[0]) o.frequency.exponentialRampToValueAtTime(Math.max(20, n[1]), t0 + n[3]);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(n[5] * vol, t0 + .006); g.gain.exponentialRampToValueAtTime(.0008, t0 + n[3] + .02);
    o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + n[3] + .05);
  },
  play(name, force) {
    const st = S && S.settings, set = st && SFX_SETS[st.sfx]; if (!set || !set[name]) return false;
    const now = performance.now(); if (!force && now - (this.at[name] || -999) < (name === 'hover' ? 70 : 40)) return false; this.at[name] = now;   // nicht doppelt aufeinander
    const c = this.ac(); if (!c) return false;
    const v = clamp(st.sfxVol, 0, 100) / 100; set[name].forEach(n => this.tone(c, this.out, c.currentTime + .004, n, v * v * .5)); this.n++;
    return true;
  },
  /* Spielzeit-Wecker: klingelt zweimal, auch wenn die Klick-Toene aus sind */
  ring() { const c = this.ac(); if (!c) return; [0, .9].forEach(d => SFX_SETS.sanft.win.forEach(n => this.tone(c, this.out, c.currentTime + .05 + d, n, .5))); this.n++; }
};
/* Ton darf erst nach dem ersten Klick laufen: dann gleich aufwecken */
document.addEventListener('pointerdown', () => { if (SFX.ctx && SFX.ctx.state === 'suspended') SFX.ctx.resume().catch(() => { }); }, { passive: true });
const SFX_BTN = 'button,select,.tile,.ccard,.row[data-open],.dcard,input[type=range]';
document.addEventListener('pointerdown', e => { if (S && !e.button && e.target.closest && e.target.closest(SFX_BTN)) SFX.play('click'); }, { passive: true });
document.addEventListener('pointerover', e => { if (!S || !S.settings.sfxHover || !e.target.closest) return; const b = e.target.closest(SFX_BTN); if (b && !(e.relatedTarget && b.contains(e.relatedTarget))) SFX.play('hover'); }, { passive: true });

/* ================= Hintergrundmusik =================
   Kleiner Step-Sequencer: 16 Schritte pro Takt, 4 Takte Akkordfolge. Noten als MIDI-Nummern. */
const MUSICS = {
  ruhig: { bpm: 56, chords: [[45, 57, 60, 64], [41, 53, 57, 60], [48, 55, 60, 64], [43, 55, 59, 62]], pad: .16, wave: 'sine', pluck: [0, 6, 10], pl: 'triangle', oct: 12, pg: .1 },
  lofi: { bpm: 74, chords: [[50, 57, 60, 65], [43, 53, 59, 62], [48, 55, 59, 64], [45, 55, 60, 64]], pad: .12, wave: 'triangle', pluck: [3, 6, 11, 14], pl: 'sine', oct: 12, pg: .12, bass: [0, 7, 10], beat: { k: [0, 7, 8], s: [4, 12], h: [0, 2, 4, 6, 8, 10, 12, 14] } },
  synth: { bpm: 104, chords: [[45, 57, 60, 64], [41, 53, 57, 60], [48, 55, 60, 67], [43, 55, 59, 62]], pad: .05, wave: 'sawtooth', pluck: [0, 2, 4, 6, 8, 10, 12, 14], pl: 'sawtooth', oct: 12, pg: .055, bass: [0, 2, 4, 6, 8, 10, 12, 14], beat: { k: [0, 4, 8, 12], s: [4, 12], h: [2, 6, 10, 14] } },
  retro: { bpm: 124, chords: [[48, 60, 64, 67], [45, 57, 60, 64], [53, 60, 65, 69], [55, 59, 62, 67]], pad: 0, wave: 'square', pluck: [0, 3, 6, 8, 11, 14], pl: 'square', oct: 12, pg: .05, bass: [0, 4, 8, 12], beat: { k: [0, 8], s: [4, 12], h: [2, 6, 10, 14] } },
  welt: { bpm: 44, chords: [[38, 50, 57, 62], [36, 48, 55, 64], [41, 53, 57, 60], [43, 50, 55, 59]], pad: .2, wave: 'sine', pluck: [4, 9, 13], pl: 'sine', oct: 24, pg: .07 }
};
const mHz = m => 440 * Math.pow(2, (m - 69) / 12);
const MUSIC = {
  id: 'aus', step: 0, next: 0, iv: 0, g: null, n: 0,
  want() {
    if (!S || document.querySelector('#auth:not(.hidden)')) return 'aus';
    const st = S.settings, id = MUSICS[st.music] ? st.music : 'aus';
    if (id === 'aus' || Object.keys(RUN).length || (document.hidden && !st.musicBg)) return 'aus';   // beim Zocken ist immer Ruhe
    if ($('#theater') && !$('#theater').classList.contains('hidden')) return 'aus';
    if ($$('video').some(v => !v.paused && !v.muted && v.volume > .01)) return 'aus';
    return id;
  },
  sync() {
    const id = this.want();
    if (this.g && S) this.g.gain.setTargetAtTime(this.vol(), SFX.ctx.currentTime, .15);
    if (id === this.id) return;
    this.stop(); this.id = id; if (id === 'aus') return;
    const c = SFX.ac(); if (!c) return;
    this.g = c.createGain(); this.g.gain.value = 0; this.g.gain.setTargetAtTime(this.vol(), c.currentTime, .8);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = id === 'synth' || id === 'retro' ? 2600 : 1500; this.g.connect(lp); lp.connect(SFX.out);
    this.step = 0; this.next = c.currentTime + .1; this.iv = setInterval(() => this.fill(), 90); this.fill();
  },
  vol() { const v = clamp(S.settings.musicVol, 0, 100) / 100; return v * v * 1.6; },
  stop() {
    clearInterval(this.iv); const g = this.g; this.g = null; this.id = 'aus';
    if (g && SFX.ctx) { g.gain.cancelScheduledValues(SFX.ctx.currentTime); g.gain.setTargetAtTime(0, SFX.ctx.currentTime, .12); setTimeout(() => g.disconnect(), 900); }
  },
  fill() {
    const c = SFX.ctx, m = MUSICS[this.id]; if (!m || !this.g) return; const d = 60 / m.bpm / 4;
    if (this.next < c.currentTime - 1) this.next = c.currentTime + .05;   // war im Hintergrund gebremst: nicht alles nachholen
    while (this.next < c.currentTime + .5) { this.at(c, this.g, m, this.step, this.next, d); this.step = (this.step + 1) % 256; this.next += d; }
  },
  note(c, out, t, midi, len, wave, vol, soft) {
    const o = c.createOscillator(), g = c.createGain(); o.type = wave; o.frequency.value = mHz(midi); o.detune.value = (Math.random() - .5) * 6;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (soft ? len * .35 : .008)); if (soft) g.gain.setValueAtTime(vol, t + len * .6); g.gain.exponentialRampToValueAtTime(.0006, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .03); this.n++;
  },
  hit(c, out, t, kind) {
    const g = c.createGain(); g.connect(out);
    if (kind === 'k') { const o = c.createOscillator(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + .14); g.gain.setValueAtTime(.34, t); g.gain.exponentialRampToValueAtTime(.001, t + .2); o.connect(g); o.start(t); o.stop(t + .22); return; }
    if (!this.noise || this.noise.sampleRate !== c.sampleRate) { this.noise = c.createBuffer(1, c.sampleRate * .2, c.sampleRate); const b = this.noise.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1; }
    const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = this.noise; f.type = 'highpass'; f.frequency.value = kind === 's' ? 1200 : 6500;
    const l = kind === 's' ? .13 : .035; g.gain.setValueAtTime(kind === 's' ? .13 : .05, t); g.gain.exponentialRampToValueAtTime(.001, t + l); s.connect(f); f.connect(g); s.start(t); s.stop(t + l + .02);
  },
  /* Ein Schritt (auch fuer den Test mit OfflineAudioContext benutzbar) */
  at(c, out, m, step, t, d) {
    const s = step % 16, ch = m.chords[Math.floor(step / 16) % 4], R = Math.random;
    if (!s && m.pad) ch.slice(1).forEach(n => this.note(c, out, t, n, d * 17, m.wave, m.pad * .5, true));
    if (!s && !m.bass) this.note(c, out, t, ch[0], d * 15, 'sine', .16, true);
    if (m.bass && m.bass.indexOf(s) >= 0) this.note(c, out, t, ch[0] - (ch[0] > 47 ? 12 : 0), d * 1.8, m.pl === 'square' ? 'triangle' : 'sine', .2);
    if (m.pluck.indexOf(s) >= 0 && R() < .86) this.note(c, out, t, ch[1 + Math.floor(R() * 3)] + m.oct * (R() < .3 ? 2 : 1), d * 3.4, m.pl, m.pg);
    if (m.beat) for (const k in m.beat) if (m.beat[k].indexOf(s) >= 0) this.hit(c, out, t, k);
  }
};
setInterval(() => { try { MUSIC.sync(); } catch (e) { } }, 700);
