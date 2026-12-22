/* Titan Launcher – Freunde: per Code hinzufuegen, Online-Status, "spielt gerade", Einladungen, Reaktionen, Rangliste.
   Aus, bis man es auf der Freunde-Seite einschaltet (pro Konto). Es gibt kein eigenes Konto im Internet und keinen eigenen Server:
   Die Nachrichten laufen ueber oeffentliche Vermittler (MQTT ueber WebSocket) und sind Ende-zu-Ende verschluesselt (WebCrypto).
     Schluessel  ECDH P-256 pro Konto, liegt in S.fr.key (nur auf diesem PC). Freundes-Code = Pruefsumme des oeffentlichen Schluessels.
     titan/f1/c/<h>        Karte: oeffentlicher Schluessel, lesbar nur mit dem Code
     titan/f1/i/<h>/<n>    Anfrage, lesbar nur fuer den Empfaenger
     titan/f1/p/<h>/<a|b>  Status unter zwei Freunden (bleibt liegen, damit man "zuletzt online" sieht)
     titan/f1/e/<h>/<a|b>  Einladung / Reaktion unter zwei Freunden (bleibt nicht liegen)
   Kein freier Chat, nur fertige Reaktionen. Andere Vermittler: updates.json "friends": { "servers": ["wss://…"] } (alle muessen dieselben nutzen).
   S.fr = { on, hide, noGame, key, pub, code, q, list: [Freund], out: [Anfrage von mir], inq: [Anfrage an mich], block: [Code], done: [n] } */
'use strict';

const FR_SERVERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
const FR_ALPH = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', FR_MAX = 50, FR_ALIVE = 210000;
const FR_REACT = ['👋 Hey!', '🎮 Bock zu zocken?', '🔥 Stark!', '🏆 GG!', '⏳ Komme gleich', '👍 Bin dabei', '👎 Gerade nicht', '😂', '😴 Muss off', '🎄 Frohe Weihnachten!'];

/* ---------- Bytes und Verschluesselung ---------- */
const FC = {
  enc: new TextEncoder(), dec: new TextDecoder(), pairs: {}, codes: {},
  rand(n) { return crypto.getRandomValues(new Uint8Array(n)); },
  hex(u) { return Array.from(u, b => b.toString(16).padStart(2, '0')).join(''); },
  b64(u) { return btoa(String.fromCharCode.apply(null, u)); },
  un64(s) { return Uint8Array.from(atob(s), c => c.charCodeAt(0)); },
  cat(...a) { const r = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; a.forEach(x => { r.set(x, i); i += x.length; }); return r; },
  aes(raw) { return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']); },
  pub(u) { return crypto.subtle.importKey('raw', u, { name: 'ECDH', namedCurve: 'P-256' }, false, []); },
  async seal(key, obj, aad) {
    const iv = this.rand(12);
    return this.cat(iv, new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: this.enc.encode(aad) }, key, this.enc.encode(JSON.stringify(obj)))));
  },
  async open(key, u, aad) {
    try { return JSON.parse(this.dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12), additionalData: this.enc.encode(aad) }, key, u.slice(12)))); } catch (e) { return null; }
  },
  async derive(priv, pubKey, info, bytes) {
    const z = await crypto.subtle.deriveBits({ name: 'ECDH', public: pubKey }, priv, 256);
    const h = await crypto.subtle.importKey('raw', z, 'HKDF', false, ['deriveBits']);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: this.enc.encode(info) }, h, bytes * 8));
  },
  /* 12 Zeichen = 60 Bit aus der Pruefsumme des oeffentlichen Schluessels: der Code gehoert fest zu genau einem Schluessel */
  async codeOf(pub) {
    const h = new Uint8Array(await crypto.subtle.digest('SHA-256', pub)); let s = '';
    for (let i = 0; i < 12; i++) s += FR_ALPH[h[i] & 31];
    return s;
  },
  async codeKeys(code) {
    if (this.codes[code]) return this.codes[code];
    const k = await crypto.subtle.importKey('raw', this.enc.encode(code), 'PBKDF2', false, ['deriveBits']);
    const b = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: this.enc.encode('titan-freunde-1'), iterations: 150000 }, k, 384));
    return this.codes[code] = { h: this.hex(b.slice(0, 16)), key: await this.aes(b.slice(16)) };
  },
  async newIdent() {
    const k = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    const pub = new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey));
    return { key: await crypto.subtle.exportKey('jwk', k.privateKey), pub: this.b64(pub), code: await this.codeOf(pub) };
  }
};

/* ---------- Kleiner MQTT-3.1.1-Client (nur, was hier gebraucht wird) ---------- */
function mqStr(s) { const b = FC.enc.encode(s); return FC.cat(new Uint8Array([b.length >> 8, b.length & 255]), b); }
function mqPkt(head, parts) {
  const body = FC.cat(...parts), len = []; let n = body.length;
  do { let b = n % 128; n = Math.floor(n / 128); if (n) b |= 128; len.push(b); } while (n);
  return FC.cat(new Uint8Array([head].concat(len)), body);
}
class Mq {
  constructor(url, cb) { this.url = url; this.cb = cb; this.subs = new Set(); this.ok = false; this.dead = false; this.tries = 0; this.pid = 0; this.open(); }
  open() {
    if (this.dead) return;
    let ws; try { ws = new WebSocket(this.url, 'mqtt'); } catch (e) { this.later(); return; }
    this.ws = ws; ws.binaryType = 'arraybuffer'; this.buf = new Uint8Array(0);
    const guard = setTimeout(() => { if (!this.ok) ws.close(); }, 12000);
    ws.onopen = () => ws.send(mqPkt(0x10, [mqStr('MQTT'), new Uint8Array([4, 2, 0, 240]), mqStr('tl' + FC.hex(FC.rand(9)))]));
    ws.onmessage = e => { if (ws === this.ws && e.data instanceof ArrayBuffer) this.feed(new Uint8Array(e.data)); };
    ws.onclose = () => { clearTimeout(guard); if (ws !== this.ws) return; this.ok = false; clearInterval(this.ping); this.cb.state(); this.later(); };
  }
  later() { if (this.dead) return; clearTimeout(this.re); this.re = setTimeout(() => this.open(), Math.min(120000, 3000 * Math.pow(2, this.tries++)) * (.7 + Math.random() * .6)); }
  feed(u) {
    this.buf = this.buf.length ? FC.cat(this.buf, u) : u;
    for (;;) {
      const b = this.buf; let i = 1, n = 0, m = 1;
      for (;;) { if (i >= b.length) return; n += (b[i] & 127) * m; m *= 128; if (!(b[i++] & 128)) break; if (i > 4) { this.ws.close(); return; } }
      if (n > 65536) { this.ws.close(); return; }
      if (b.length < i + n) return;
      this.buf = b.slice(i + n); this.packet(b[0], b.slice(i, i + n));
    }
  }
  packet(h, p) {
    if (h >> 4 === 2) {
      if (p[1] !== 0) { this.ws.close(); return; }
      this.ok = true; this.tries = 0; clearInterval(this.ping); this.ping = setInterval(() => this.raw(new Uint8Array([0xC0, 0])), 60000);
      const all = Array.from(this.subs); if (all.length) this.sendSub(all);
      this.cb.up(this);
    } else if (h >> 4 === 3) {
      const n = p[0] << 8 | p[1], q = h >> 1 & 3;
      this.cb.msg(FC.dec.decode(p.slice(2, 2 + n)), p.slice(2 + n + (q ? 2 : 0)), !!(h & 1));
    }
  }
  raw(u) { if (this.ws && this.ws.readyState === 1) this.ws.send(u); }
  sendSub(ts) { this.pid = this.pid % 65000 + 1; this.raw(mqPkt(0x82, [new Uint8Array([this.pid >> 8, this.pid & 255])].concat(ts.map(t => FC.cat(mqStr(t), new Uint8Array([0])))))); }
  sub(ts) { ts = ts.filter(t => !this.subs.has(t)); ts.forEach(t => this.subs.add(t)); if (this.ok && ts.length) this.sendSub(ts); }
  unsub(t) { if (!this.subs.delete(t) || !this.ok) return; this.pid = this.pid % 65000 + 1; this.raw(mqPkt(0xA2, [new Uint8Array([this.pid >> 8, this.pid & 255]), mqStr(t)])); }
  pub(t, u, keep) { if (this.ok) this.raw(mqPkt(0x30 | (keep ? 1 : 0), [mqStr(t), u || new Uint8Array(0)])); }
  end() { this.dead = true; clearTimeout(this.re); clearInterval(this.ping); if (this.ok) this.raw(new Uint8Array([0xE0, 0])); this.ok = false; try { this.ws.close(); } catch (e) { /* war schon zu */ } }
}

/* ---------- Logik ---------- */
const frCode = s => { s = String(s || '').toUpperCase().replace(/^\s*TITAN/, '').replace(/[^A-Z0-9]/g, ''); return s.length === 12 && Array.from(s).every(c => FR_ALPH.indexOf(c) >= 0) ? s : ''; };
const frShow = c => 'TITAN-' + c.slice(0, 4) + '-' + c.slice(4, 8) + '-' + c.slice(8);
/* Alles, was von anderen kommt, wird hier begrenzt und geprueft */
const frName = s => String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f]/g, '').trim().slice(0, 24) || 'Spieler';
const frNum = (v, max) => clamp(Math.floor(+v) || 0, 0, max);
function frFace(f, m) {
  f.n = frName(m.nm); f.av = AVATARS.indexOf(m.av) >= 0 ? m.av : ''; f.c = /^#[0-9a-f]{6}$/i.test(m.c) ? m.c : AVATAR_COLORS[0];
  f.fr = FRAMES.some(x => x[0] === m.fr) ? m.fr : ''; f.lv = Math.max(1, frNum(m.lv, 99));
  return f;
}
const frAvatar = (f, cls) => avatarHtml({ name: f.n, color: f.c, plus: { av: f.av, frame: f.fr } }, cls);

const FR = {
  run: 0, acc: null, cons: [], map: {}, st: {}, inv: [], job: Promise.resolve(), busy: false, off: [], upAt: 0, lastP: 0,
  dataOf(a) {
    const d = { on: false, hide: false, noGame: false, q: 0, list: [], out: [], inq: [], block: [], done: [] };
    a.fr = a.fr && typeof a.fr === 'object' ? a.fr : {};
    for (const k in d) if (a.fr[k] == null) a.fr[k] = d[k];
    return a.fr;
  },
  get d() { return this.acc && this.acc.fr; },
  servers() {
    if (TEST) return window.__frServers || [];
    const o = ONLINE && ONLINE.friends && ONLINE.friends.servers;
    const l = Array.isArray(o) ? o.filter(u => typeof u === 'string' && /^wss:\/\/[^\s]+$/.test(u)).slice(0, 3) : [];
    return l.length ? l : FR_SERVERS;
  },
  up() { return this.cons.some(c => c.ok); },
  seq() { return this.d.q = Math.max(Date.now(), (this.d.q || 0) + 1); },
  pub(t, u, keep) { this.cons.forEach(c => c.pub(t, u, keep)); },
  listen(t, what) { this.map[t] = what; this.cons.forEach(c => c.sub([t])); },
  forget(t) { delete this.map[t]; this.cons.forEach(c => c.unsub(t)); },
  /* Nachrichten und eigene Aktionen laufen streng nacheinander */
  todo(fn) { const run = this.run; return this.job = this.job.then(() => run === this.run ? fn() : null).catch(e => tlog('Freunde: ' + (e && e.message || e))); },

  async start() {
    this.stop();
    if (!S) return;
    const a = S, d = this.dataOf(a); if (!d.on) return;
    const run = this.run; this.acc = a;
    if (!d.key || !d.code) { Object.assign(d, await FC.newIdent()); save(); }
    if (run !== this.run) return;
    this.priv = await crypto.subtle.importKey('jwk', d.key, { name: 'ECDH', namedCurve: 'P-256' }, false, ['deriveBits']);
    const me = this.me = await FC.codeKeys(d.code);
    if (run !== this.run) return;
    this.upAt = Date.now();
    this.cons = this.servers().map(u => new Mq(u, {
      up: c => this.todo(() => this.hello(c)), state: () => this.paint(),
      msg: (t, p, r) => this.todo(() => this.onMsg(t, p, r))
    }));
    this.listen('titan/f1/i/' + me.h + '/+', { k: 'inbox' });
    this.todo(async () => { for (const f of d.list) await this.watch(f); for (const o of d.out) await this.seek(o); });
    this.beat = setInterval(() => this.tick(), 30000);
    this.paint();
  },
  stop() {
    this.run++; clearInterval(this.beat); clearTimeout(this.soonT);
    this.bye(); this.cons.forEach(c => c.end());
    this.cons = []; this.map = {}; this.st = {}; this.inv = []; this.off = []; this.acc = null; this.me = null; this.priv = null; FC.pairs = {}; this.job = Promise.resolve();
  },
  /* "Bin weg" liegt fertig verschluesselt bereit, damit es beim Schliessen sofort rausgeht */
  bye() { this.off.forEach(o => this.pub(o[0], o[1], true)); },
  async hello(c) {
    c.pub('titan/f1/c/' + this.me.h, await FC.seal(this.me.key, { p: this.d.pub }, 'c'), true);
    for (const o of this.d.out) if (o.p) await this.sendReq(o);
    await this.presence(); this.paint();
  },
  async pair(p) {
    if (FC.pairs[p]) return FC.pairs[p];
    const b = await FC.derive(this.priv, await FC.pub(FC.un64(p)), 'titan-pair-1', 48), low = this.d.pub < p;
    return FC.pairs[p] = { h: FC.hex(b.slice(0, 16)), key: await FC.aes(b.slice(16)), me: low ? 'a' : 'b', you: low ? 'b' : 'a' };
  },
  async watch(f) {
    const k = await this.pair(f.p);
    this.listen('titan/f1/p/' + k.h + '/' + k.you, { k: 'pair', code: f.code });
    this.listen('titan/f1/e/' + k.h + '/' + k.you, { k: 'ev', code: f.code });
  },
  async seek(o) {
    if (o.p) { await this.watch(o); return; }
    this.listen('titan/f1/c/' + (await FC.codeKeys(o.code)).h, { k: 'card', code: o.code });
  },

  face() { const a = this.acc, p = plusOf(a), l = levelOf(a); return { nm: a.name, av: p.av, c: a.color, fr: p.frame, lv: l.l }; },
  game() { const id = Object.keys(RUN).find(x => RUN[x] === 'run'); return !id ? '' : catalog(id) ? id : 'x'; },
  async presence() {
    const a = this.acc, d = this.d; if (!a) return;
    this.lastP = Date.now();
    const p = plusOf(a), on = !d.hide, g = on && !d.noGame ? this.game() : '';
    let wk = 0; for (let i = 0; i < 7; i++) wk += p.days[dayKey(dayBack(i))] || 0;
    const base = Object.assign(this.face(), { ach: Object.keys(p.ach).length, best: p.best, wk: d.noGame ? 0 : wk }), off = [];
    for (const f of d.list.slice()) {
      const k = await this.pair(f.p), t = 'titan/f1/p/' + k.h + '/' + k.me, acc = f.acc ? { acc: f.acc } : {};
      this.pub(t, await FC.seal(k.key, Object.assign({ q: this.seq(), t: Date.now(), on: on ? 1 : 0, g }, base, acc), 'p' + k.me), true);
      off.push([t, await FC.seal(k.key, Object.assign({ q: this.seq(), t: Date.now(), on: 0, g: '' }, base, acc), 'p' + k.me)]);
    }
    this.off = off; save();
  },
  soon() { if (!this.acc) return; clearTimeout(this.soonT); this.soonT = setTimeout(() => this.todo(() => this.presence()), 500); },
  tick() { if (Date.now() - this.lastP > 55000 && this.up()) this.soon(); this.inv = this.inv.filter(i => Date.now() - i.at < 12e5); this.paint(); },
  isOn(f) { const s = this.st[f.code]; return !!(s && s.on && Date.now() - s.at < FR_ALIVE); },

  async onMsg(t, u, kept) {
    const w = this.map[t];
    if (!w) { if (u.length && t.indexOf('titan/f1/i/' + this.me.h + '/') === 0) await this.onReq(t, u); return; }
    if (!u.length) return;
    if (w.k === 'card') await this.onCard(t, w.code, u);
    else if (w.k === 'pair') await this.onPair(w.code, u, kept);
    else if (w.k === 'ev' && !kept) await this.onEvent(w.code, u);
  },
  async onCard(t, code, u) {
    const o = this.d.out.find(x => x.code === code); if (!o || o.p) return;
    const m = await FC.open((await FC.codeKeys(code)).key, u, 'c'); if (!m || typeof m.p !== 'string') return;
    const raw = FC.un64(m.p); if (await FC.codeOf(raw) !== code) return;   // falscher Schluessel zu diesem Code
    o.p = m.p; save(); this.forget(t);
    await this.watch(o); await this.sendReq(o); this.paint();
  },
  async sendReq(o) {
    const k = await this.pair(o.p), eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
    const box = await FC.seal(k.key, Object.assign({ n: o.n, q: this.seq() }, this.face()), 'r' + k.me);
    const key = await FC.aes(await FC.derive(eph.privateKey, await FC.pub(FC.un64(o.p)), 'titan-req-1', 32));
    const raw = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey));
    this.pub('titan/f1/i/' + (await FC.codeKeys(o.code)).h + '/' + o.n, FC.cat(raw, await FC.seal(key, { p: this.d.pub, b: FC.b64(box) }, 'q')), true);
  },
  async onReq(t, u) {
    const d = this.d, n = t.split('/').pop();
    this.pub(t, null, true);   // angekommen: vom Vermittler loeschen
    if (d.done.indexOf(n) >= 0 || u.length < 80) return;
    d.done.push(n); if (d.done.length > 80) d.done.shift(); save();
    const key = await FC.aes(await FC.derive(this.priv, await FC.pub(u.slice(0, 65)), 'titan-req-1', 32));
    const o = await FC.open(key, u.slice(65), 'q'); if (!o || typeof o.p !== 'string' || typeof o.b !== 'string') return;
    const k = await this.pair(o.p), m = await FC.open(k.key, FC.un64(o.b), 'r' + k.you); if (!m || m.n !== n) return;   // Absender besitzt den Schluessel wirklich
    const code = await FC.codeOf(FC.un64(o.p));
    if (code === d.code || d.block.indexOf(code) >= 0) return;
    const f = d.list.find(x => x.code === code);
    if (f) { f.acc = n; f.q = Math.max(f.q || 0, frNum(m.q, 9e15)); save(); await this.presence(); return; }
    const r = frFace({ code, p: o.p, acc: n, q: frNum(m.q, 9e15), at: Date.now() }, m);
    d.inq = d.inq.filter(x => x.code !== code);
    if (d.out.some(x => x.code === code)) { await this.befriend(r); return; }   // wir wollten beide
    if (d.inq.length >= 20) return;
    d.inq.push(r); save(); this.paint();
    toast('Neue Freundschaftsanfrage', r.n + ' möchte mit dir befreundet sein.', 'users', false, 'fr');
  },
  async befriend(r) {
    const d = this.d, o = d.out.find(x => x.code === r.code);
    d.inq = d.inq.filter(x => x.code !== r.code); d.out = d.out.filter(x => x.code !== r.code);
    if (o) this.pub('titan/f1/i/' + (await FC.codeKeys(o.code)).h + '/' + o.n, null, true);
    if (!d.list.some(x => x.code === r.code)) d.list.push({ code: r.code, p: r.p, acc: r.acc, q: r.q || 0, n: r.n, av: r.av, c: r.c, fr: r.fr, lv: r.lv, ach: 0, best: 0, wk: 0, seen: 0, since: Date.now() });
    save(); await this.watch(r); await this.presence();
    toast('Neuer Freund: ' + r.n, 'Ihr seht jetzt, wann der andere online ist.', 'users', false, 'fr'); burst(); checkAch(); this.paint();
  },
  async onPair(code, u, kept) {
    const d = this.d, f = d.list.find(x => x.code === code), o = f ? null : d.out.find(x => x.code === code);
    if (!f && !(o && o.p)) return;
    const k = await this.pair((f || o).p), m = await FC.open(k.key, u, 'p' + k.you); if (!m) return;
    const q = frNum(m.q, 9e15);
    if (o) { if (!m.bye && m.acc === o.n) { await this.befriend(frFace({ code, p: o.p, q }, m)); await this.onPair(code, u, kept); } return; }
    if (q < (f.q || 0)) return;
    f.q = q;
    if (m.bye) { this.drop(f); toast(f.n + ' ist nicht mehr in deiner Liste', 'Die Freundschaft wurde beendet.', 'users', false, 'fr'); return; }
    const was = this.isOn(f), known = !!this.st[code], now = Date.now(), at = kept ? Math.min(now, frNum(m.t, 9e15)) : now;
    frFace(f, m); f.ach = frNum(m.ach, 999); f.best = frNum(m.best, 999999); f.wk = frNum(m.wk, 604800);
    this.st[code] = { on: !!m.on, at, g: m.g === 'x' ? 'x' : catalog(m.g) ? m.g : '' };
    if (m.on || !f.seen) f.seen = Math.max(f.seen || 0, at);
    save(); this.paint();
    if (!was && this.isOn(f) && (known || now - this.upAt > 15000) && !Object.keys(RUN).length && !f.mute) toast(f.n + ' ist online', this.st[code].g ? this.doing(f) : 'Lust, was zusammen zu zocken?', 'users', false, 'fr');
  },
  async onEvent(code, u) {
    const f = this.d.list.find(x => x.code === code); if (!f) return;
    const k = await this.pair(f.p), m = await FC.open(k.key, u, 'e' + k.you); if (!m) return;
    const q = frNum(m.q, 9e15), now = Date.now(), s = this.st[code] || (this.st[code] = { on: true, at: now, g: '' });
    if (q <= (f.qe || 0)) return;   // kam schon ueber den anderen Vermittler
    f.qe = q; save();
    if (f.mute || now - (s.ev || 0) < 2000) return;
    s.ev = now;
    if (m.k === 're' && FR_REACT[m.r]) toast(f.n + ': ' + FR_REACT[m.r], '', 'chat', false, 'fr');
    if (m.k === 'inv') {
      const b = catalog(m.g); if (!b || !b.mp) return;
      const i = { id: 'i' + q, code, g: b.id, room: String(m.room || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8), at: now };
      this.inv = this.inv.filter(x => x.code !== code).concat(i); this.paint(); this.invToast(f, b, i);
    }
  },
  doing(f) { const g = (this.st[f.code] || {}).g, b = g && catalog(g); return b ? 'spielt ' + b.name : g ? 'spielt ein eigenes Spiel' : 'Online'; },

  /* ---------- Aktionen ---------- */
  async add(text) {
    const d = this.d, code = frCode(text);
    if (!code) return 'Der Code stimmt nicht. Er sieht so aus: TITAN-ABCD-EFGH-JKLM';
    if (code === d.code) return 'Das ist dein eigener Code.';
    if (d.list.some(x => x.code === code)) return 'Ihr seid schon Freunde.';
    if (d.out.some(x => x.code === code)) return 'Die Anfrage ist schon unterwegs.';
    if (d.list.length + d.out.length >= FR_MAX) return 'Mehr als ' + FR_MAX + ' Freunde gehen nicht.';
    d.block = d.block.filter(x => x !== code);
    const r = d.inq.find(x => x.code === code);
    if (r) { this.todo(() => this.befriend(r)); return ''; }
    const o = { code, n: FC.hex(FC.rand(8)), t: Date.now() };
    d.out.push(o); save(); this.todo(() => this.seek(o)); this.paint();
    toast('Anfrage unterwegs', 'Sobald dein Freund annimmt, taucht er in deiner Liste auf.', 'users');
    return '';
  },
  cancel(code) {
    const o = this.d.out.find(x => x.code === code); if (!o) return;
    this.d.out = this.d.out.filter(x => x !== o); save(); this.paint();
    this.todo(async () => {
      const h = (await FC.codeKeys(code)).h; this.pub('titan/f1/i/' + h + '/' + o.n, null, true); this.forget('titan/f1/c/' + h);
      if (o.p) { const k = await this.pair(o.p); this.forget('titan/f1/p/' + k.h + '/' + k.you); this.forget('titan/f1/e/' + k.h + '/' + k.you); }
    });
  },
  drop(f) {
    this.d.list = this.d.list.filter(x => x !== f); delete this.st[f.code]; this.inv = this.inv.filter(i => i.code !== f.code); save(); this.paint();
    this.todo(async () => { const k = await this.pair(f.p); this.forget('titan/f1/p/' + k.h + '/' + k.you); this.forget('titan/f1/e/' + k.h + '/' + k.you); this.off = this.off.filter(o => o[0] !== 'titan/f1/p/' + k.h + '/' + k.me); });
  },
  remove(f) {
    this.todo(async () => { const k = await this.pair(f.p); this.pub('titan/f1/p/' + k.h + '/' + k.me, await FC.seal(k.key, { bye: 1, q: this.seq() }, 'p' + k.me), true); });
    this.drop(f);
  },
  event(f, m) { return this.todo(async () => { const k = await this.pair(f.p); this.pub('titan/f1/e/' + k.h + '/' + k.me, await FC.seal(k.key, Object.assign({ q: this.seq() }, m), 'e' + k.me), false); save(); }); },
  /* Ausschalten / Konto loeschen: Code gilt nicht mehr, beim Loeschen erfahren es auch die Freunde */
  async leave(all) {
    if (!this.acc) return;
    if (all) this.d.list.slice().forEach(f => this.remove(f));
    await this.todo(() => { this.pub('titan/f1/c/' + this.me.h, null, true); });
    if (all) this.off = [];
    this.stop();
  },

  /* ---------- Anzeige ---------- */
  paint() { if (this.pt) return; this.pt = setTimeout(() => { this.pt = 0; this.paintNow(); }, 120); },
  paintNow() {
    const nb = $('#nav button[data-go="friends"]'), n = this.d ? this.d.inq.length + this.inv.length : 0;
    if (nb) { let em = $('em', nb); if (!n) { if (em) em.remove(); } else { if (!em) { em = document.createElement('em'); nb.appendChild(em); } em.textContent = n; } }
    if (page.name !== 'friends' || !S || $('#auth:not(.hidden)')) return;
    const i = $('#frCode'), v = i && i.value, foc = i && document.activeElement === i;
    render(true);
    const j = $('#frCode'); if (j && v) j.value = v; if (j && foc) j.focus();
  },
  invToast(f, b, i) {
    if (toastOff('inv')) return; if (S.settings.sfxToast) SFX.play('toast');   // die Einladung steht trotzdem auf der Freunde-Seite
    const t = document.createElement('div'); t.className = 'toast fr-inv'; t.style.setProperty('--life', '25000ms');
    t.innerHTML = '<span class="ti">' + icon('users') + '</span><div><b>' + esc(f.n) + ' lädt dich ein</b><span>' + esc(b.name) + (i.room ? ' · Raum-Code ' + i.room : '') + '</span><p><button class="btn btn-play btn-sm" data-frx="join" data-c="' + i.id + '">Mitspielen</button><button class="btn btn-ghost btn-sm" data-frx="nope" data-c="' + i.id + '">Nein</button></p></div><i class="tl-life"></i>';
    $('#toasts').appendChild(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 360); }, 25000);
  }
};
addEventListener('pagehide', () => FR.bye());

/* ---------- Seite ---------- */
let FR_TAB = 'lv';
function renderFriends(p) {
  const d = FR.dataOf(S);
  let h = '<div class="topbar"><div class="h1">Freunde</div><div class="grow"></div>' + (d.on ? '<span class="fr-net' + (FR.up() ? ' ok' : '') + '">' + (FR.up() ? 'Verbunden' : 'Verbindet …') + '</span>' : '') + '</div><div class="set pf">';
  if (!d.on) {
    p.innerHTML = h + '<div class="set-card fr-intro rv"><div class="fr-big">' + icon('users') + '</div><h2>Zock mit deinen Freunden</h2><p>Füg Freunde mit einem Code hinzu. Ihr seht, wer online ist und was er spielt, und könnt euch in Spiele einladen.</p>' +
      '<ul><li>' + icon('user') + '<span><b>Das sehen deine Freunde</b>Name, Profilbild, Level, Rekorde, ob du online bist und was du spielst. Das Spiel und den Online-Status kannst du verstecken.</span></li>' +
      '<li>' + icon('lock') + '<span><b>Nur mit deinem Code</b>Anfragen kann dir nur schicken, wer deinen Code kennt. Gib ihn nur Leuten, die du wirklich kennst. Schreiben kann man nicht, es gibt nur fertige Reaktionen.</span></li>' +
      '<li>' + icon('share') + '<span><b>Verschlüsselt übers Internet</b>Die Nachrichten laufen über kostenlose, öffentliche Server. Die sehen, dass dein PC verbunden ist, aber nicht, was drinsteht.</span></li></ul>' +
      '<button class="btn btn-play" data-frx="on">' + icon('users') + 'Freunde einschalten</button></div></div>';
    return;
  }
  const on = d.list.filter(f => FR.isOn(f)).sort((a, b) => a.n.localeCompare(b.n, 'de')), away = d.list.filter(f => !FR.isOn(f)).sort((a, b) => (b.seen || 0) - (a.seen || 0));
  h += '<div class="pf-two"><div class="set-card rv"><h3>' + icon('user') + 'Dein Code</h3><p class="sub">Gib ihn nur Leuten, die du kennst.</p><div class="fr-code"><b>' + (d.code ? frShow(d.code) : '…') + '</b><button class="btn btn-ghost btn-sm" data-frx="copy">' + icon('copy') + 'Kopieren</button></div></div>' +
    '<div class="set-card rv"><h3>' + icon('plus') + 'Freund hinzufügen</h3><p class="sub">Tipp hier den Code von deinem Freund ein.</p><div class="fr-code"><input class="inp" id="frCode" placeholder="TITAN-…" maxlength="24" spellcheck="false" autocomplete="off"><button class="btn btn-play btn-sm" data-frx="add">Hinzufügen</button></div><p class="fr-err" id="frErr"></p></div></div>';
  FR.inv.forEach(i => { const f = d.list.find(x => x.code === i.code), b = catalog(i.g); if (f && b) h += '<div class="fr-row hot rv">' + frAvatar(f, 'lg') + '<div class="t"><b>' + esc(f.n) + ' lädt dich ein</b><span>' + esc(b.name) + (i.room ? ' · Raum-Code ' + i.room : '') + '</span></div><button class="btn btn-play btn-sm" data-frx="join" data-c="' + i.id + '">Mitspielen</button><button class="btn btn-ghost btn-sm" data-frx="nope" data-c="' + i.id + '">Nein</button></div>'; });
  d.inq.forEach(r => { h += '<div class="fr-row hot rv">' + frAvatar(r, 'lg') + '<div class="t"><b>' + esc(r.n) + '</b><span>Möchte mit dir befreundet sein · Level ' + r.lv + '</span></div><button class="btn btn-play btn-sm" data-frx="yes" data-c="' + r.code + '">Annehmen</button><button class="btn btn-ghost btn-sm" data-frx="no" data-c="' + r.code + '">Ablehnen</button><button class="btn btn-ghost btn-sm" data-frx="block" data-c="' + r.code + '">Blockieren</button></div>'; });
  const row = f => {
    const o = FR.isOn(f), g = (FR.st[f.code] || {}).g;
    return '<div class="fr-row rv' + (o ? ' on' : '') + '">' + frAvatar(f, 'lg') + '<i class="fr-dot' + (o ? g ? ' play' : ' on' : '') + '"></i><div class="t"><b>' + esc(f.n) + '</b><span>' + esc(o ? FR.doing(f) : f.seen ? 'Zuletzt online ' + fmtAgo(f.seen).replace('Gerade eben', 'gerade eben').replace('Gestern', 'gestern') : 'Noch nicht gesehen') + ' · Level ' + f.lv + '</span></div>' +
      (o ? '<button class="btn btn-ghost btn-sm" data-frx="invite" data-c="' + f.code + '">' + icon('play') + 'Einladen</button><button class="btn btn-ghost btn-sm btn-icon" title="Reaktion schicken" data-frx="react" data-c="' + f.code + '">' + icon('chat') + '</button>' : '') +
      '<button class="btn btn-ghost btn-sm btn-icon' + (f.mute ? ' on' : '') + '" title="' + (f.mute ? 'Stumm. Klicken zum Aufheben' : 'Stummschalten') + '" data-frx="mute" data-c="' + f.code + '">' + icon(f.mute ? 'mute' : 'vol') + '</button><button class="btn btn-ghost btn-sm btn-icon" title="Entfernen" data-frx="del" data-c="' + f.code + '">' + icon('trash') + '</button></div>';
  };
  h += '<div class="set-card rv"><h3>' + icon('users') + 'Deine Freunde</h3><p class="sub">' + (d.list.length ? on.length + ' von ' + d.list.length + ' online' : 'Noch keiner da. Schick deinen Code an einen Freund.') + '</p><div class="fr-list">' + on.map(row).join('') + away.map(row).join('') +
    d.out.map(o => '<div class="fr-row wait rv"><span class="avatar lg">?</span><div class="t"><b>' + frShow(o.code) + '</b><span>' + (o.p ? 'Anfrage geschickt. Wartet auf Antwort.' : 'Code noch nicht gefunden. Dein Freund muss „Freunde“ im Launcher einschalten.') + '</span></div><button class="btn btn-ghost btn-sm" data-frx="cancel" data-c="' + o.code + '">Zurückziehen</button></div>').join('') + '</div></div>';
  if (d.list.length) {
    const x = plusOf(), me = { me: true, n: S.name, c: S.color, av: x.av, fr: x.frame, lv: levelOf(S).l, best: x.best, wk: Array.from({ length: 7 }, (_, i) => x.days[dayKey(dayBack(i))] || 0).reduce((a, b) => a + b, 0) };
    const all = d.list.concat(me).sort((a, b) => (b[FR_TAB] || 0) - (a[FR_TAB] || 0)), fmt = { lv: v => 'Level ' + v, best: v => v + ' Punkte', wk: v => fmtPlay(v, true) }[FR_TAB];
    h += '<div class="set-card rv"><h3>' + icon('trophy') + 'Rangliste</h3><div class="fr-tabs"><div class="seg">' + [['lv', 'Level'], ['best', 'Sternenjagd'], ['wk', 'Diese Woche']].map(t => '<button data-frx="tab" data-c="' + t[0] + '" class="' + (FR_TAB === t[0] ? 'on' : '') + '">' + t[1] + '</button>').join('') + '</div></div><div class="fr-rank">' +
      all.map((f, i) => '<div class="' + (f.me ? 'me' : '') + '"><em>' + (['🥇', '🥈', '🥉'][i] || i + 1) + '</em>' + frAvatar(f) + '<b>' + esc(f.n) + (f.me ? ' (du)' : '') + '</b><span>' + esc(fmt(f[FR_TAB] || 0)) + '</span></div>').join('') + '</div></div>';
  }
  const tg = (k, on2) => '<button class="tog' + (on2 ? ' on' : '') + '" data-frx="' + k + '" aria-label="An/Aus"></button>';
  h += '<div class="set-card rv"><h3>' + icon('lock') + 'Privatsphäre</h3><div class="opts" style="margin-top:12px">' + opt('Unsichtbar', 'Freunde sehen dich als offline', tg('hide', d.hide)) + opt('Zeigen, was ich spiele', 'Spiel und Spielzeit der Woche', tg('game', !d.noGame)) +
    opt('Freunde eingeschaltet', 'Ausschalten trennt die Verbindung. Deine Liste bleibt gespeichert.', tg('off', true)) + (d.block.length ? opt('Blockiert', d.block.length + (d.block.length === 1 ? ' Person' : ' Personen'), '<button class="btn btn-ghost btn-sm" data-frx="unblock">Alle freigeben</button>') : '') + '</div></div>';
  p.innerHTML = h + '</div>';
}
document.addEventListener('click', async e => {
  const el = e.target.closest && e.target.closest('[data-frx]'); if (!el || !S) return;
  const k = el.dataset.frx, c = el.dataset.c, d = FR.dataOf(S), f = c && d.list.find(x => x.code === c);
  if (k === 'on') { d.on = true; save(); render(true); await FR.start(); render(true); return; }
  if (k === 'tab') { FR_TAB = c; render(true); return; }
  if (!FR.acc) return;
  if (k === 'off') { confirmBox('Freunde ausschalten?', 'Du bist dann nicht mehr verbunden und dein Code funktioniert nicht, bis du es wieder einschaltest. Deine Liste bleibt.', 'Ausschalten', () => { d.on = false; save(); FR.leave().then(() => { render(true); FR.paint(); }); }); return; }
  if (k === 'copy') { copyText(frShow(d.code)).then(() => toast('Code kopiert', 'Schick ihn deinem Freund.', 'copy')); return; }
  if (k === 'add') { const err = await FR.add($('#frCode').value); if (!err) $('#frCode').value = ''; const er = $('#frErr'); if (er) er.textContent = err; return; }
  if (k === 'yes') { const r = d.inq.find(x => x.code === c); if (r) FR.todo(() => FR.befriend(r)); return; }
  if (k === 'no' || k === 'block') { d.inq = d.inq.filter(x => x.code !== c); if (k === 'block') d.block.push(c); save(); FR.paint(); return; }
  if (k === 'unblock') { d.block = []; save(); FR.paint(); return; }
  if (k === 'cancel') { FR.cancel(c); return; }
  if (k === 'hide') { d.hide = !d.hide; save(); FR.soon(); FR.paint(); return; }
  if (k === 'game') { d.noGame = !d.noGame; save(); FR.soon(); FR.paint(); return; }
  if (k === 'join' || k === 'nope') {
    const i = FR.inv.find(x => x.id === c); FR.inv = FR.inv.filter(x => x.id !== c); FR.paint();
    const t = el.closest('.toast'); if (t) t.remove();
    if (!i || k === 'nope') return;
    if (tokLocked(i.g)) { tokAsk(i.g); return; }
    const g = addToLibrary(i.g), st = gstate(g);
    if (i.room) copyText(i.room);
    if (st === 'ready' || st === 'update' || st === 'running') play(g); else go('game', g.id);
    if (i.room) toast('Raum-Code ' + i.room + ' kopiert', 'Gib ihn im Spiel unter Mehrspieler ein.', 'copy');
    return;
  }
  if (!f) return;
  if (k === 'mute') { f.mute = !f.mute; save(); FR.paint(); return; }
  if (k === 'del') { confirmBox(f.n + ' entfernen?', 'Ihr seht euch dann beide nicht mehr in der Liste.', 'Entfernen', () => FR.remove(f)); return; }
  if (k === 'react') {
    modal('<div class="m-head"><h2>Reaktion an ' + esc(f.n) + '</h2><button data-close>' + icon('x') + '</button></div><div class="fr-re">' + FR_REACT.map((r, i) => '<button data-re="' + i + '">' + r + '</button>').join('') + '</div>', (bg, close) => {
      $$('[data-re]', bg).forEach(b => b.onclick = () => { FR.event(f, { k: 're', r: +b.dataset.re }); close(); toast('Geschickt', FR_REACT[+b.dataset.re], 'check'); });
    }, 'small');
    return;
  }
  if (k === 'invite') {
    const gs = BUILTIN_GAMES.filter(b => b.mp), cur = FR.game();
    modal('<div class="m-head"><h2>' + esc(f.n) + ' einladen</h2><button data-close>' + icon('x') + '</button></div><div class="pw-body"><label class="field"><span>Spiel</span><select class="inp" data-ig>' + gs.map(b => '<option value="' + b.id + '"' + (b.id === cur ? ' selected' : '') + '>' + esc(b.name) + '</option>').join('') + '</select></label>' +
      '<label class="field"><span>Raum-Code <em>aus dem Spiel, wenn du schon einen hast</em></span><input class="inp" data-ir maxlength="8" spellcheck="false" autocomplete="off"></label></div><div class="m-foot"><button class="btn btn-ghost" data-close>Abbrechen</button><button class="btn btn-play" data-is style="text-transform:none;letter-spacing:.02em">Einladen</button></div>', (bg, close) => {
      $('[data-is]', bg).onclick = () => { FR.event(f, { k: 'inv', g: $('[data-ig]', bg).value, room: $('[data-ir]', bg).value }); plusOf().invites++; save(); checkAch(); close(); toast('Einladung geschickt', 'An ' + f.n, 'check'); };
    }, 'small');
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'frCode') { const b = $('[data-frx="add"]'); if (b) b.click(); } });
