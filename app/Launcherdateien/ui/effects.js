/* Titan Launcher – Effekte: bewegter Hintergrund (FX), Konfetti (burst), Mausspur und Klick-Effekte.
   Alles laeuft nach echter Zeit (z = vergangene Zeit in 1/60 s), damit es auf jedem Bildschirm gleich schnell ist.
   Wird vor app.js geladen (nutzt dessen Funktionen erst beim Aufruf). */
'use strict';

/* ================= Hintergrund-Effekte ================= */
const FX_N = { snow: 140, 'snow-light': 60, stars: 180, particles: 70, rain: 150, embers: 70, bubbles: 34, petals: 44, flies: 40, warp: 150, code: 1, hearts: 34, leaves: 40, party: 80, waves: 4, storm: 170, emoji: 30, bokeh: 20 };
const FX_LEAF = ['#e07a2f', '#c8502a', '#e8b13a', '#9a5b24', '#d6892b'], FX_PARTY = ['#ff5f8f', '#ffd54a', '#5fe0a8', '#5f8fff', '#c084fc', '#ff9f43'];
const FX = {
  kind: 'none', sig: '', parts: [], raf: 0, w: 0, h: 0, c: null, x: null, q: 1, gap: 0, last: 0, frames: 0, n: 0, pause: false, col: null, glyphs: [],
  set(kind, st) {
    st = st || DEFAULT_SETTINGS;
    this.q = clamp(st.fxSpeed || 100, 10, 300) / 100; this.gap = st.fxFps ? 1000 / st.fxFps - 4 : 0; this.pause = !!st.fxPause; this.col = null;
    this.c = $('#fxc'); this.c.style.opacity = clamp(st.fxAlpha == null ? 100 : st.fxAlpha, 5, 100) / 100;
    const emo = kind === 'emoji' ? fxGlyphs(st.fxEmoji) : [], sig = kind + '|' + st.fxAmount + '|' + emo.join('');
    if (sig === this.sig) return;
    this.sig = sig; this.kind = kind;
    cancelAnimationFrame(this.raf);
    this.x = this.c.getContext('2d');
    this.resize();
    this.parts = []; this.shoot = null; this.flash = 0; this.nextFlash = 5;
    if (!FX_N[kind]) { this.x.clearRect(0, 0, this.w, this.h); return; }
    this.glyphs = emo.map(e => { const c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'); g.font = '72px "Segoe UI Emoji","Segoe UI",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(e, 48, 52); return c; });
    const a = clamp(st.fxAmount || 100, 10, 300) / 100, n = kind === 'code' ? Math.ceil(this.w / 22) : kind === 'waves' ? 4 : Math.max(3, Math.round(FX_N[kind] * a));
    for (let i = 0; i < n; i++) this.parts.push(this.make(true, i));
    if (kind === 'code' && a < 1) this.parts = this.parts.filter(() => Math.random() < a);
    const loop = now => {
      this.raf = requestAnimationFrame(loop);
      if (document.hidden || (this.pause && !document.hasFocus())) { this.last = now; return; }
      if (now - this.last < this.gap) return;
      const z = Math.min(4, (now - this.last) / 16.67); this.last = now; this.frames++;
      this.draw(z * this.q);
    };
    this.raf = requestAnimationFrame(loop);
  },
  resize() {
    const d = window.devicePixelRatio || 1;
    this.w = innerWidth; this.h = innerHeight;
    this.c.width = this.w * d; this.c.height = this.h * d;
    this.x.setTransform(d, 0, 0, d, 0, 0);
  },
  make(any, i) {
    const w = this.w, h = this.h, k = this.kind, R = Math.random, s = R() * 6.28;
    switch (k) {
      case 'rain': case 'storm': return { x: R() * (w + 160), y: any ? R() * h : -40, l: 12 + R() * 20, v: 9 + R() * 9, a: .12 + R() * .3 };
      case 'embers': return { x: R() * w, y: any ? R() * h : h + 10, r: .8 + R() * 2.2, v: .4 + R() * 1.3, s, a: .35 + R() * .6 };
      case 'bubbles': return { x: R() * w, y: any ? R() * h : h + 40, r: 4 + R() * 24, v: .3 + R() * .9, s, a: .12 + R() * .2 };
      case 'petals': return { x: R() * w, y: any ? R() * h : -20, r: 4 + R() * 6, v: .5 + R(), s, t: R() * 6.28, a: .4 + R() * .45 };
      case 'leaves': return { x: R() * w, y: any ? R() * h : -24, r: 7 + R() * 9, v: .5 + R() * 1.1, s, t: R() * 6.28, a: .45 + R() * .45, c: FX_LEAF[Math.floor(R() * FX_LEAF.length)] };
      case 'party': return { x: R() * w, y: any ? R() * h : -14, r: 3 + R() * 4, v: .7 + R() * 1.4, s, t: R() * 6.28, a: .45 + R() * .5, c: FX_PARTY[Math.floor(R() * FX_PARTY.length)] };
      case 'hearts': return { x: R() * w, y: any ? R() * h : h + 30, r: 6 + R() * 13, v: .35 + R() * .9, s, a: .18 + R() * .4, two: R() < .4 };
      case 'emoji': return { x: R() * w, y: any ? R() * h : -40, r: 16 + R() * 22, v: .5 + R() * 1.1, s, t: (R() - .5) * .8, a: .45 + R() * .5, g: Math.floor(R() * 8) };
      case 'bokeh': return { x: R() * w, y: R() * h, r: 40 + R() * 110, s, sp: .004 + R() * .01, vx: (R() - .5) * .3, vy: (R() - .5) * .22, two: R() < .5 };
      case 'waves': return { i, s, v: .006 + i * .003, l: 260 + i * 130, a: .1 + i * .035 };
      case 'flies': return { x: R() * w, y: R() * h, r: 1.4 + R() * 1.8, s, sp: .01 + R() * .03, d: R() * 6.28 };
      case 'warp': return { t: s, d: any ? R() : .02 + R() * .1, v: .003 + R() * .008 };
      case 'code': return { x: i * 22, y: R() * h * 1.4 - h * .4, v: 9 + R() * 12, c: Array.from({ length: 14 }, () => this.sign()) };
      case 'snow': case 'snow-light': return { x: R() * w, y: any ? R() * h : -10, r: .6 + R() * 2.4, v: .3 + R() * 1.1, s, a: .25 + R() * .55 };
      case 'stars': return { x: R() * w, y: R() * h, r: .3 + R() * 1.4, s, sp: .01 + R() * .03 };
      default: return { x: R() * w, y: R() * h, vx: (R() - .5) * .35, vy: (R() - .5) * .35, r: 1 + R() * 2 };
    }
  },
  sign() { return 'アイウエオカキクケコサシスセソ0123456789TITAN<>/+*'.charAt(Math.floor(Math.random() * 35)); },
  again(p) { Object.assign(p, this.make(false, p.i)); },
  draw(z) {
    const x = this.x, w = this.w, h = this.h, R = Math.random;
    if (this.kind === 'code') { this.n += z; if (this.n < 4) return; z = this.n / 4; this.n = 0; }   // Code-Regen braucht nur ein Viertel der Bilder
    if (!this.col || this.frames % 20 === 0) { const cs = getComputedStyle(document.documentElement), g = (n, d) => cs.getPropertyValue(n).trim() || d; this.col = { ink: g('--ink', '#fff'), acc: g('--acc', '#a5f3fc'), acc2: g('--acc2', '#5fb4d6') }; }
    const ink = this.col.ink, acc = this.col.acc, acc2 = this.col.acc2, dot = (a, b, r) => { x.beginPath(); x.arc(a, b, r, 0, 6.283); x.fill(); };
    x.clearRect(0, 0, w, h);
    switch (this.kind) {
      case 'snow': case 'snow-light':
        x.fillStyle = document.body.classList.contains('light') ? '#9fb7c9' : '#ffffff';
        for (const p of this.parts) { p.y += p.v * z; p.s += .012 * z; p.x += Math.sin(p.s) * .45 * z; if (p.y > h + 10) this.again(p); x.globalAlpha = p.a * .7; dot(p.x, p.y, p.r); }
        break;
      case 'stars':
        for (const p of this.parts) { p.s += p.sp * z; x.globalAlpha = .25 + (Math.sin(p.s) + 1) * .3; x.fillStyle = p.r > 1.3 ? acc : ink; dot(p.x, p.y, p.r); }
        if (!this.shoot && R() < .004 * z) this.shoot = { x: R() * w * .7, y: R() * h * .4, l: 0 };
        if (this.shoot) {
          const s = this.shoot; s.l += 14 * z;
          const g = x.createLinearGradient(s.x + s.l - 120, s.y + (s.l - 120) * .45, s.x + s.l, s.y + s.l * .45); g.addColorStop(0, 'transparent'); g.addColorStop(1, acc);
          x.globalAlpha = Math.max(0, 1 - s.l / 700); x.strokeStyle = g; x.lineWidth = 1.6; x.beginPath(); x.moveTo(s.x + s.l - 120, s.y + (s.l - 120) * .45); x.lineTo(s.x + s.l, s.y + s.l * .45); x.stroke();
          if (s.l > 700) this.shoot = null;
        }
        break;
      case 'rain': case 'storm':
        x.strokeStyle = acc; x.lineWidth = 1.2;
        for (const p of this.parts) { p.y += p.v * z; p.x -= p.v * .18 * z; if (p.y > h + 30) this.again(p); x.globalAlpha = p.a; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x + p.l * .18, p.y - p.l); x.stroke(); }
        if (this.kind === 'storm') {   // selten und sanft: ein einzelnes Aufleuchten, das langsam ausklingt
          this.nextFlash -= z / 60; if (this.nextFlash <= 0) { this.nextFlash = 7 + R() * 9; this.flash = 1; this.bolt = this.zack(); }
          if (this.flash > 0) {
            this.flash -= .02 * z; const f = Math.max(0, this.flash); x.globalAlpha = f * .13; x.fillStyle = ink; x.fillRect(0, 0, w, h);
            x.globalAlpha = f * .85; x.strokeStyle = ink; x.lineWidth = 2.2; x.beginPath(); this.bolt.forEach((q, i) => { if (i) x.lineTo(q[0], q[1]); else x.moveTo(q[0], q[1]); }); x.stroke();
          }
        }
        break;
      case 'embers':
        for (const p of this.parts) { p.y -= p.v * z; p.s += .03 * z; p.x += Math.sin(p.s) * .6 * z; if (p.y < -10) this.again(p); x.globalAlpha = p.a * clamp(p.y / h, 0, 1); x.fillStyle = p.r > 1.9 ? acc2 : acc; dot(p.x, p.y, p.r); x.globalAlpha *= .18; dot(p.x, p.y, p.r * 4); }
        break;
      case 'bubbles':
        x.strokeStyle = acc; x.lineWidth = 1.4; x.fillStyle = ink;
        for (const p of this.parts) {
          p.y -= p.v * z; p.s += .015 * z; p.x += Math.sin(p.s) * .4 * z; if (p.y < -40) this.again(p);
          x.globalAlpha = p.a; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.stroke(); x.globalAlpha = p.a * .3; x.fill(); x.globalAlpha = p.a * 1.6; dot(p.x - p.r * .35, p.y - p.r * .35, p.r * .18);
        }
        break;
      case 'petals': case 'leaves':
        for (const p of this.parts) {
          p.y += p.v * z; p.s += .02 * z; p.t += .015 * z; p.x += (Math.sin(p.s) * .9 + .25) * z; if (p.y > h + 24 || p.x > w + 24) this.again(p);
          x.save(); x.translate(p.x, p.y); x.rotate(p.t); x.scale(1, .45 + Math.abs(Math.sin(p.s)) * .5); x.globalAlpha = p.a; x.fillStyle = p.c || acc;
          const q = p.c ? .75 : 1.1; x.beginPath(); x.moveTo(0, -p.r); x.quadraticCurveTo(p.r * q, 0, 0, p.r); x.quadraticCurveTo(-p.r * q, 0, 0, -p.r); x.fill();
          if (p.c) { x.strokeStyle = 'rgba(0,0,0,.35)'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, -p.r * .8); x.lineTo(0, p.r * 1.35); x.stroke(); }
          x.restore();
        }
        break;
      case 'party':
        for (const p of this.parts) { p.y += p.v * z; p.s += .05 * z; p.t += .03 * z; p.x += Math.sin(p.s * .6) * .7 * z; if (p.y > h + 16) this.again(p); x.save(); x.translate(p.x, p.y); x.rotate(p.t); x.scale(1, Math.cos(p.s)); x.globalAlpha = p.a; x.fillStyle = p.c; x.fillRect(-p.r, -p.r * .6, p.r * 2, p.r * 1.2); x.restore(); }
        break;
      case 'hearts':
        for (const p of this.parts) { p.y -= p.v * z; p.s += .02 * z; p.x += Math.sin(p.s) * .5 * z; if (p.y < -30) this.again(p); x.globalAlpha = p.a * clamp(p.y / (h * .35), 0, 1); x.fillStyle = p.two ? acc2 : acc; fxHeart(x, p.x, p.y, p.r * (1 + Math.sin(p.s * 3) * .06)); }
        break;
      case 'emoji':
        if (this.glyphs.length) for (const p of this.parts) { p.y += p.v * z; p.s += .02 * z; p.x += Math.sin(p.s) * .6 * z; if (p.y > h + 40) this.again(p); x.save(); x.translate(p.x, p.y); x.rotate(p.t + Math.sin(p.s) * .3); x.globalAlpha = p.a; x.drawImage(this.glyphs[p.g % this.glyphs.length], -p.r, -p.r, p.r * 2, p.r * 2); x.restore(); }
        break;
      case 'bokeh':
        for (const p of this.parts) {
          p.s += p.sp * z; p.x += p.vx * z; p.y += p.vy * z; if (p.x < -p.r) p.x = w + p.r; if (p.x > w + p.r) p.x = -p.r; if (p.y < -p.r) p.y = h + p.r; if (p.y > h + p.r) p.y = -p.r;
          const g = x.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r); g.addColorStop(0, p.two ? acc2 : acc); g.addColorStop(.7, p.two ? acc2 : acc); g.addColorStop(1, 'transparent'); x.globalAlpha = .05 + (Math.sin(p.s) + 1) * .05; x.fillStyle = g; dot(p.x, p.y, p.r);
        }
        break;
      case 'waves':
        for (const p of this.parts) { p.s += p.v * z; x.globalAlpha = p.a; x.fillStyle = p.i % 2 ? acc : acc2; x.beginPath(); x.moveTo(0, h); for (let i = 0; i <= w + 24; i += 24) x.lineTo(i, h * (.68 + p.i * .07) + Math.sin(i / p.l * 6.283 + p.s) * (34 - p.i * 5) + Math.sin(i / (p.l * .43) + p.s * 1.7) * 9); x.lineTo(w, h); x.closePath(); x.fill(); }
        break;
      case 'flies':
        x.fillStyle = acc;
        for (const p of this.parts) { p.s += p.sp * z; p.d += (R() - .5) * .12 * z; p.x = (p.x + Math.cos(p.d) * .4 * z + w) % w; p.y = (p.y + Math.sin(p.d) * .3 * z + h) % h; const a = Math.max(0, Math.sin(p.s)); x.globalAlpha = a * .9; dot(p.x, p.y, p.r); x.globalAlpha = a * .14; dot(p.x, p.y, p.r * 6); }
        break;
      case 'warp': {
        const cx = w / 2, cy = h / 2, m = Math.hypot(cx, cy); x.lineCap = 'round';
        for (const p of this.parts) {
          const o = p.d; p.d += p.v * (.25 + p.d * 2.2) * z; if (p.d > 1.05) { this.again(p); continue; }
          const c = Math.cos(p.t), s = Math.sin(p.t), b = Math.max(0, o - p.d * .05);
          x.globalAlpha = Math.min(.75, p.d * 1.1); x.strokeStyle = p.v > .009 ? acc : ink; x.lineWidth = .5 + p.d * 1.8; x.beginPath(); x.moveTo(cx + c * b * m, cy + s * b * m); x.lineTo(cx + c * p.d * m, cy + s * p.d * m); x.stroke();
        }
        break;
      }
      case 'code':
        x.font = '15px Consolas, monospace'; x.fillStyle = acc;
        for (const p of this.parts) {
          p.y += p.v * z; if (p.y - 14 * 18 > h) p.y = -R() * h * .5;
          p.c.pop(); p.c.unshift(this.sign());
          for (let i = 0; i < p.c.length; i++) { const y = p.y - i * 18; if (y < -18 || y > h + 18) continue; x.globalAlpha = (i ? .34 : .75) * (1 - i / p.c.length); x.fillText(p.c[i], p.x, y); }
        }
        break;
      default:
        x.fillStyle = acc; x.strokeStyle = acc;
        for (const p of this.parts) { p.x += p.vx * z; p.y += p.vy * z; if (p.x < 0 || p.x > w) { p.vx *= -1; p.x = clamp(p.x, 0, w); } if (p.y < 0 || p.y > h) { p.vy *= -1; p.y = clamp(p.y, 0, h); } }
        for (let i = 0; i < this.parts.length; i++) {
          const p = this.parts[i]; x.globalAlpha = .55; dot(p.x, p.y, p.r);
          for (let j = i + 1; j < this.parts.length; j++) { const q = this.parts[j], d = Math.hypot(p.x - q.x, p.y - q.y); if (d < 140) { x.globalAlpha = (1 - d / 140) * .22; x.lineWidth = 1; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); x.stroke(); } }
        }
    }
    x.globalAlpha = 1;
  },
  zack() { const l = []; let a = this.w * (.15 + Math.random() * .7), y = 0; while (y < this.h * .62) { l.push([a, y]); a += (Math.random() - .5) * 90; y += 18 + Math.random() * 44; } return l; }
};
function fxHeart(x, a, b, r) { x.beginPath(); x.moveTo(a, b + r); x.bezierCurveTo(a - r * 1.7, b - r * .3, a - r * .8, b - r * 1.3, a, b - r * .45); x.bezierCurveTo(a + r * .8, b - r * 1.3, a + r * 1.7, b - r * .3, a, b + r); x.fill(); }
/* Eigene Emojis fuer den Regen: hoechstens 4 Zeichen (zusammengesetzte Emojis zaehlen als eins) */
function fxGlyphs(s) {
  s = String(s || '').replace(/\s+/g, ''); let l;
  try { l = Array.from(new Intl.Segmenter('de', { granularity: 'grapheme' }).segment(s), g => g.segment); } catch (e) { l = Array.from(s); }
  return l.length ? l.slice(0, 4) : ['🥀'];
}

/* ================= Konfetti, Funken, Ringe (eine Zeichenflaeche ueber allem) =================
   sh: 0 Streifen, 1/2 Punkt, 3 Stern, 4 Ring, 5 Herz · g Schwerkraft · f wie schnell es verblasst */
const CONF = { parts: [], raf: 0, last: 0 };
function confRun() {
  if (CONF.raf) return;
  const c = $('#confetti'), d = window.devicePixelRatio || 1, ctx = c.getContext('2d');
  const fit = () => { const w = Math.round(innerWidth * d), h = Math.round(innerHeight * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } };   // auch mittendrin: sonst schmiert es, wenn das Fenster seine Groesse aendert
  fit(); CONF.last = performance.now();
  const tick = now => {
    const z = Math.min(3, Math.max(.2, (now - CONF.last) / 16.67)), k = Math.pow(.985, z); CONF.last = now; fit();
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
    CONF.parts = CONF.parts.filter(p => p.life > 0);
    for (const p of CONF.parts) {
      p.vy += (p.g == null ? .32 : p.g) * z; p.vx *= k; p.vy *= k; p.x += p.vx * z; p.y += p.vy * z; p.rot += p.vr * z; p.life -= (p.f || .011) * z; if (p.life <= 0) continue;
      ctx.save(); ctx.globalAlpha = Math.min(1, p.life * 2); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = ctx.strokeStyle = p.c;
      if (p.sh === 0) ctx.fillRect(-p.r, -p.r * .45, p.r * 2, p.r * .9);
      else if (p.sh === 3) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, q = i % 2 ? p.r * .45 : p.r; ctx.lineTo(Math.sin(a) * q, -Math.cos(a) * q); } ctx.closePath(); ctx.fill(); }
      else if (p.sh === 4) { ctx.lineWidth = 3 * p.life; ctx.beginPath(); ctx.arc(0, 0, p.r * (1.15 - p.life), 0, 6.283); ctx.stroke(); }
      else if (p.sh === 5) fxHeart(ctx, 0, 0, p.r);
      else { ctx.beginPath(); ctx.arc(0, 0, p.r * .55, 0, 6.283); ctx.fill(); }
      ctx.restore();
    }
    if (CONF.parts.length) CONF.raf = requestAnimationFrame(tick); else { CONF.raf = 0; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  };
  CONF.raf = requestAnimationFrame(tick);
}
function accCols() { const cs = getComputedStyle(document.documentElement); return [cs.getPropertyValue('--acc').trim(), cs.getPropertyValue('--acc2').trim()]; }
function burst(x, y, n) {
  if (S && S.settings.sfxWin) SFX.play('win');
  const k = S ? [0, 1, 2.5][S.settings.confetti] : 1;
  if (!k || (S && S.settings.anim === 'off')) return;
  const cols = accCols().concat('#ffffff', '#ffd54a', document.body.classList.contains('xmas') ? '#ff4d5e' : '#f472b6');
  if (x == null) { x = innerWidth / 2; y = innerHeight / 2; }
  for (let i = 0; i < (n || 110) * k; i++) {
    const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 9 * (k > 1 ? 1.3 : 1);
    CONF.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, r: 3 + Math.random() * 5, rot: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[i % cols.length], life: 1, sh: i % 3 });
  }
  confRun();
}

/* ================= Mausspur + Klick-Effekt ================= */
const fxOn = () => S && S.settings.anim !== 'off' && !document.hidden;
let trailAt = 0, trailHue = 0;
document.addEventListener('pointermove', e => {
  if (!fxOn() || S.settings.trail === 'aus' || e.target.closest('.mg')) return;
  const now = performance.now(); if (now - trailAt < 16 || CONF.parts.length > 500) return; trailAt = now;
  const k = S.settings.trail, R = Math.random, c = accCols(), b = { x: e.clientX, y: e.clientY, vx: (R() - .5) * 1.2, vy: (R() - .5) * 1.2, rot: R() * 6, vr: .05, life: .7, g: .03, f: .022 };
  if (k === 'funken') Object.assign(b, { r: 3 + R() * 4, c: c[R() < .5 ? 0 : 1], sh: 1 });
  else if (k === 'sterne') Object.assign(b, { r: 4 + R() * 6, c: R() < .3 ? '#ffd54a' : c[0], sh: 3, vr: .12 });
  else if (k === 'schnee') Object.assign(b, { r: 3 + R() * 5, c: document.body.classList.contains('light') ? '#9fb7c9' : '#ffffff', sh: 1, vy: .6, g: .02 });
  else if (k === 'herzen') Object.assign(b, { r: 4 + R() * 5, c: R() < .5 ? '#ff5d8f' : c[0], sh: 5, vy: -.8, g: -.01, rot: (R() - .5) * .6, vr: 0 });
  else Object.assign(b, { r: 6, c: 'hsl(' + (trailHue = (trailHue + 7) % 360) + ',95%,64%)', sh: 1, vx: 0, vy: 0, g: 0 });
  CONF.parts.push(b); confRun();
}, { passive: true });
document.addEventListener('pointerdown', e => {
  if (!fxOn() || e.button || e.target.closest('.mg canvas')) return;
  const k = S.settings.clickFx, c = accCols(); if (k !== 'funken' && k !== 'ring' && k !== 'sterne') return;
  if (k === 'ring') CONF.parts.push({ x: e.clientX, y: e.clientY, vx: 0, vy: 0, g: 0, rot: 0, vr: 0, r: 46, c: c[0], life: 1, f: .03, sh: 4 });
  else for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283, v = 2 + Math.random() * 3.4; CONF.parts.push({ x: e.clientX, y: e.clientY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: k === 'sterne' ? 4 + Math.random() * 4 : 3 + Math.random() * 3, rot: a, vr: .1, c: c[i % 2] , life: .8, g: .1, f: .026, sh: k === 'sterne' ? 3 : 1 }); }
  confRun();
}, { passive: true });
