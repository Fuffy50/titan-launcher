/* Titan Launcher – Logik der Oberflaeche.
   Spricht mit dem Windows-Programm (TitanLauncher.cs) ueber chrome.webview-Nachrichten.
   Ohne Programm (z. B. im Browser geoeffnet) laeuft eine Vorschau mit localStorage.

   Aufbau der gespeicherten Daten (Daten\bibliothek.json):
     ROOT = { v: 2, accounts: [Konto, ...], last: Konto-Id, installDir: '' }
     Konto = { id, name, color, pw: null | { s, h }, remember, created, games: [...], settings: {...} }
   S zeigt immer auf das angemeldete Konto (S.games, S.settings). */
'use strict';

const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const uid = () => 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ================= Verbindung zum Programm ================= */
const host = {
  ok: !!(window.chrome && window.chrome.webview),
  n: 0, wait: {},
  send(o) { if (this.ok) window.chrome.webview.postMessage(o); },
  ask(o) {
    return new Promise(res => {
      const rid = 'r' + (++this.n);
      this.wait[rid] = res;
      if (this.ok) this.send(Object.assign({}, o, { rid })); else res({});
    });
  }
};

let ROOT = null;       // alle Konten
let S = null;          // angemeldetes Konto
let DOCS = 'C:\\Users\\Spieler\\Documents';
let VERSION = '2.0';
let TEST = false;
let GAMES_ROOT = '';
const RUN = {};        // id -> 'start' | 'run'
const EXIST = {};      // Pfad -> true/false (eigene Spiele)
const SCAN = {};       // id -> { inst, dir, srcSig, instSig, size, instSize, src }
let scanned = false;
const DL = { q: [], cur: null, done: [] };
let minimizedForGame = false;
let page = { name: 'home', id: null };
let Q = '';
let showFav = false;
let SHARE = null;      // { done, total } waehrend die Teilen-ZIP entsteht
let UPD_URL = '';      // Adresse der Update-Liste (data.js UPDATE_URL oder --update beim Testen)
let ONLINE = null;     // Update-Liste: { launcher: { version, base, files: [{p,s,h}], notes }, games: { id: { ver, url, size, sha256 } } }
let ONLINE_AT = 0;     // wann zuletzt nachgeschaut
let ONLINE_DONE = false; // erste Antwort da (oder Fehler) – erst dann starten die ersten Downloads
const LAUNCH_PATH = {};  // id -> Pfad der gestarteten Exe (fuer Absturzberichte)

/* Fehlerberichte: Discord-Einladung + Adresse fuer Berichte (kommt aus updates.json "support", sonst diese Werte) */
const SUPPORT_DEF = { discord: 'https://discord.gg/jTUvEry3NE', report: 'https://discord.com/api/webhooks/1584666144374128911/HZuHwRSrlTHRH-hd1gkbKdLphAhgJYwTToLoHjtv_oUp4Hy9ZJdszwcr-SVO1u06693_' };  // Ersatz, falls updates.json nicht ladbar ist (dort steht der aktuelle Stand)
/* Kurzes Protokoll der letzten Ereignisse (nur im Speicher) – kommt in den Fehlerbericht */
const TLOG = [];
function tlog(s) { TLOG.push(new Date().toTimeString().slice(0, 8) + ' ' + String(s).slice(0, 400)); if (TLOG.length > 120) TLOG.splice(0, TLOG.length - 120); }
window.addEventListener('error', e => tlog('JS-Fehler: ' + (e.message || '') + ' @' + String(e.filename || '').split('/').pop() + ':' + (e.lineno || '')));
window.addEventListener('unhandledrejection', e => tlog('JS-Promise-Fehler: ' + String((e.reason && (e.reason.message || e.reason)) || '')));
let SELF = null;       // Launcher-Update: { phase: 'down' | 'ready', done, total }
let selfToldFor = '';  // fuer welche Version schon Bescheid gegeben wurde

/* ================= Laden + Speichern ================= */
function freshRoot() { return { v: 2, accounts: [], last: null, installDir: '' }; }
function newSettings() { return Object.assign({}, DEFAULT_SETTINGS, { custom: Object.assign({}, DEFAULT_SETTINGS.custom) }); }
function newAccount(name, color) {
  return { id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: name, color: color || AVATAR_COLORS[0], pw: null, remember: true, created: Date.now(), games: [], settings: newSettings(), tok: tokNew() };
}
function normAccount(a) {
  a.settings = Object.assign({}, DEFAULT_SETTINGS, a.settings || {});
  a.settings.custom = Object.assign({}, DEFAULT_SETTINGS.custom, a.settings.custom || {});
  delete a.settings.profile;
  a.games = Array.isArray(a.games) ? a.games : [];
  a.games = a.games.filter(g => !(g && REMOVED_GAMES.indexOf(g.id) >= 0));  // alte, entfernte Spiele (data.js)
  a.games.forEach(g => { if (builtin(g)) { delete g.path; delete g.rel; delete g.autoPath; delete g.alt; } });
  if (!a.color) a.color = AVATAR_COLORS[0];
  if (a.remember == null) a.remember = true;
  if (!a.name) a.name = 'Spieler';
  tokOf(a); plusOf(a);
  return a;
}
function loadData(raw) {
  let d = null;
  try { d = raw ? JSON.parse(raw) : null; } catch (e) { d = null; }
  if (d && d.v === 2 && Array.isArray(d.accounts)) ROOT = d;
  else if (d && Array.isArray(d.games)) {
    // Daten aus Version 1 (noch ohne Konten): daraus wird das erste Konto
    const a = newAccount((d.settings && d.settings.profile) || 'Spieler');
    a.settings = d.settings || {}; a.games = d.games;
    ROOT = freshRoot(); ROOT.accounts.push(a); ROOT.last = a.id;
  } else ROOT = freshRoot();
  ROOT.accounts.forEach(normAccount);
  ROOT.installDir = ROOT.installDir || '';
}

let saveT = 0;
function save() {
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    const raw = JSON.stringify(ROOT);
    if (host.ok) host.send({ t: 'save', data: raw });
    else try { localStorage.setItem('titan_preview', raw); } catch (e) { }
  }, 250);
}

/* ================= Katalog ================= */
function catalog(id) { return BUILTIN_GAMES.find(b => b.id === id) || null; }
function builtin(g) { return g ? catalog(g.id) : null; }
/* Beta-Spiele (beta: true in data.js): Warnung vor dem Download + BETA-Abzeichen */
function isBeta(id) { const b = catalog(id); return !!(b && b.beta); }
/* Beta, deren Build-Ordner (und Paket) es noch nicht gibt: "Bald verfügbar" statt "Nicht verfügbar" */
function isSoon(id) { const s = SCAN[id]; return isBeta(id) && !!s && !s.inst && !s.srcSig; }
/* Kann man das Spiel gerade bekommen? (Paket, Entwickler-Ordner, online oder schon installiert) */
function canGet(id) { const s = SCAN[id]; return !!(s && (s.srcSig || s.inst)) || !!(ONLINE && ONLINE.games && ONLINE.games[id]); }
function gameById(id) { return S ? S.games.find(g => g.id === id) || null : null; }
function inLib(id) { return !!gameById(id); }
function fromBuiltin(b) {
  return {
    id: b.id, name: b.name, args: '', genre: b.genre, tags: b.tags.slice(), color: b.color, tagline: b.tagline, desc: b.desc,
    added: Date.now(), playSecs: 0, launches: 0, lastPlayed: 0, fav: false
  };
}
/* Spiel aus der Bibliothek – oder (noch nicht hinzugefuegt) ein Platzhalter aus dem Katalog */
function catGame(id) { const g = gameById(id); if (g) return g; const b = catalog(id); return b ? Object.assign(fromBuiltin(b), { transient: true }) : null; }
function addToLibrary(id) {
  let g = gameById(id); if (g) return g;
  const b = catalog(id); if (!b) return null;
  g = fromBuiltin(b); S.games.push(g); save(); renderSidebar();
  return g;
}
function installRoot() { return ROOT.installDir || GAMES_ROOT; }
function devDir(b) { return DOCS + '\\' + b.src; }
function exePath(g) {
  const b = builtin(g), s = g && SCAN[g.id];
  if (!b) return g ? g.path : '';
  return s && s.inst ? s.dir + '\\' + b.exe : '';
}
function altList(g) {
  const b = builtin(g);
  if (!b) return g.alt || [];
  const s = SCAN[g.id];
  return s && s.inst ? (b.alt || []).map(a => ({ label: a.label, path: s.dir + '\\' + a.exe })) : [];
}

/* Wird das Spiel im Entwickler-Ordner gerade gepackt? (PACKING.flag oder ganz frische Dateien) -> kein Update anbieten */
function devBusy(s) { return !!(s && s.src === 'dev' && s.busy); }
/* Zustand eines Spiels: ready, update, running, starting, get (nicht installiert), queued, down, paused, unavail, missing, checking */
function gstate(g) {
  if (!g) return 'none';
  if (RUN[g.id]) return RUN[g.id] === 'start' ? 'starting' : 'running';
  const b = builtin(g);
  if (!b) return EXIST[g.path] === false ? 'missing' : 'ready';
  if (DL.cur && DL.cur.id === g.id) return DL.cur.paused ? 'paused' : 'down';
  if (DL.q.indexOf(g.id) >= 0) return 'queued';
  const s = SCAN[g.id];
  if (!s) return 'checking';
  if (!s.inst) return s.srcSig ? 'get' : 'unavail';
  if (s.srcSig && s.instSig && s.srcSig !== s.instSig && !devBusy(s)) return 'update';
  return 'ready';
}

/* Bilder eines Spiels: eigene Bilder gehen vor, sonst die mitgelieferten */
function art(g) {
  const b = builtin(g);
  const base = b ? 'assets/games/' + b.folder + '/' : '';
  const shots = b ? (b.shots || b.scenes.map(s => s.img)).map(s => base + s + '.jpg') : [];
  const cover = g.cover || (b ? base + 'cover.jpg' : null);
  const hero = g.hero || (b ? base + (b.poster || b.scenes[0].img) + '.jpg' : null) || g.cover || null;
  let scenes;
  if (b) scenes = b.scenes.map(s => ({ src: base + s.img + '.jpg', video: s.video ? base + s.video : null, cap: s.cap, sub: s.sub, end: s.end, bright: s.bright }));
  else {
    const pics = [g.hero, g.cover].filter(Boolean);
    scenes = pics.length
      ? [{ src: pics[0], cap: g.name.toUpperCase(), sub: g.tagline || g.genre || '' }, { src: pics[pics.length - 1], cap: g.name.toUpperCase(), sub: 'Jetzt in deiner Bibliothek', end: true }]
      : [{ gen: true, cap: g.name.toUpperCase(), sub: g.tagline || g.genre || '' }, { gen: true, cap: g.name.toUpperCase(), sub: 'Jetzt in deiner Bibliothek', end: true }];
  }
  return {
    cover, hero, shots, scenes, coverStyle: b ? b.coverStyle : '',
    trailer: b && b.trailer ? base + b.trailer : null,
    loop: b && b.loop ? base + b.loop : null
  };
}

/* ================= Formatierung ================= */
function fmtPlay(s, short) {
  s = s || 0;
  if (s < 60) return s > 0 ? (short ? '< 1 Min.' : 'unter 1 Min.') : (short ? '0 Min.' : 'Noch nicht gespielt');
  const m = Math.round(s / 60);
  if (m < 60) return m + ' Min.';
  const h = Math.floor(m / 60), mm = m % 60;
  return h + ' Std.' + (mm && !short ? ' ' + mm + ' Min.' : '');
}
function fmtAgo(ts) {
  if (!ts) return 'Noch nie';
  const d = (Date.now() - ts) / 1000;
  if (d < 60) return 'Gerade eben';
  if (d < 3600) return 'vor ' + Math.floor(d / 60) + ' Min.';
  if (d < 86400) return 'vor ' + Math.floor(d / 3600) + ' Std.';
  const days = Math.floor(d / 86400);
  if (days === 1) return 'Gestern';
  if (days < 7) return 'vor ' + days + ' Tagen';
  return new Date(ts).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtDate(ts) { return ts ? new Date(ts).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' }) : '–'; }
function fmtSize(b) {
  if (!b) return '–';
  const mb = b / 1048576;
  if (mb >= 1024) return (mb / 1024).toFixed(1).replace('.', ',') + ' GB';
  return (mb >= 10 ? String(Math.round(mb)) : mb.toFixed(1).replace('.', ',')) + ' MB';
}
function fmtEta(s) { if (!isFinite(s) || s <= 0) return ''; return s < 60 ? 'noch ' + Math.max(1, Math.ceil(s)) + ' Sek.' : 'noch ' + Math.ceil(s / 60) + ' Min.'; }

/* ================= Farben ================= */
function hexRgb(h) { h = h.replace('#', ''); if (h.length === 3) h = h.split('').map(c => c + c).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function rgbHex(r) { return '#' + r.map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join(''); }
function mixHex(a, b, t) { const x = hexRgb(a), y = hexRgb(b); return rgbHex(x.map((v, i) => v + (y[i] - v) * t)); }
function lum(h) { const c = hexRgb(h).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }

function themeOf(st) {
  let th = THEMES.find(t => t.id === st.theme) || THEMES[0];
  if (th.custom) th = Object.assign({}, th, st.custom, { light: lum(st.custom.bg) > .4 });
  return th;
}
function currentTheme() { return themeOf(S ? S.settings : DEFAULT_SETTINGS); }

/* ================= Einstellungen anwenden ================= */
function applySettings(stIn) {
  const st = stIn || (S ? S.settings : DEFAULT_SETTINGS), b = document.body, r = document.documentElement.style;
  const th = themeOf(st);
  const ink = th.light ? '#0f1a24' : '#eef6fb';
  r.setProperty('--bg', th.bg);
  r.setProperty('--acc', th.acc);
  r.setProperty('--acc2', th.acc2);
  r.setProperty('--ink', ink);
  r.setProperty('--onacc', lum(th.acc) > .36 ? mixHex(th.acc, '#000000', .82) : '#ffffff');
  b.classList.toggle('light', !!th.light);
  const font = FONTS.find(f => f.id === st.font) || FONTS[0];
  r.setProperty('--font', font.css);
  const rad = [4, 8, 12, 18][clamp(st.radius, 0, 3)];
  r.setProperty('--r', rad + 'px');
  r.setProperty('--r2', (rad + 6) + 'px');
  r.setProperty('--tile-w', [168, 210, 250, 300][clamp(st.tileSize, 0, 3)] + 'px');
  r.setProperty('--glowa', clamp(st.glow, 0, 100) + '%');
  b.classList.remove(...TILE_STYLES.map(s => 'tile-' + s.id));
  b.classList.add('tile-' + (TILE_STYLES.some(s => s.id === st.tile) ? st.tile : 'clean'));
  b.classList.toggle('anim-low', st.anim === 'low');
  b.classList.toggle('anim-off', st.anim === 'off');
  b.classList.toggle('anim-full', st.anim === 'full');
  b.classList.toggle('sb-compact', st.sidebar === 'compact');
  b.classList.remove(...BG_EFFECTS.map(f => 'fx-' + f.id));
  b.classList.add('fx-' + st.bgfx);
  // eigenes Hintergrundbild (nur Bilder aus dem Daten-Ordner)
  const pic = typeof st.bgimg === 'string' && /^https:\/\/titan\.data\/[^"'()\\\s]+$/.test(st.bgimg) ? st.bgimg : '';
  $('#bgpic').style.backgroundImage = pic ? 'url("' + pic + '")' : '';
  b.classList.toggle('has-pic', !!pic);
  r.setProperty('--picdim', clamp(st.bgdim, 0, 95) + '%');
  const xm = applySeason(st);
  FX.set(st.anim === 'off' ? 'none' : (st.bgfx === 'none' && xm ? 'snow-light' : st.bgfx));
  host.send({ t: 'chrome', bg: th.bg, border: mixHex(th.bg, ink, .14) });
  moveNavInd();
}

/* ================= Weihnachts-Special (jedes Jahr vom 1. Dezember bis 6. Januar) ================= */
function isXmasTime() { const d = new Date(), m = d.getMonth(); return m === 11 || (m === 0 && d.getDate() <= 6); }
function applySeason(st) {
  const on = !!(S && st.season && isXmasTime());
  document.body.classList.toggle('xmas', on);
  if (on) {
    const x = $('#xmas');
    if (!x.dataset.built) { x.innerHTML = xmasHtml(); x.dataset.built = '1'; }
    const gl = $('.garland');
    if (!gl.dataset.built) { gl.innerHTML = Array.from({ length: 64 }, (_, i) => '<i style="--k:' + (i % 4) + ';--d:' + (-(i * 0.37) % 3).toFixed(2) + 's"></i>').join(''); gl.dataset.built = '1'; }
    const sh = $('.santa');
    if (sh && !sh.innerHTML) sh.innerHTML = '<svg viewBox="0 0 64 48"><path d="M8 40C12 18 26 4 44 8c8 2 12 9 13 16-6-5-12-6-16-2-6 6-8 13-9 18Z" fill="#d62839"/><path d="M41 22c5-4 11-3 16 2" stroke="#9b1d2b" stroke-width="2" fill="none" opacity=".5"/><rect x="3" y="36" width="34" height="10" rx="5" fill="#f4f7fb"/><circle cx="58" cy="26" r="6" fill="#f4f7fb"/></svg>';
  }
  return on;
}
function treeSvg(cls, lights) {
  const orn = [[50, 40, '#ff4d5e'], [38, 58, '#ffd54a'], [62, 62, '#4cc9f0'], [45, 78, '#ff8fab'], [58, 84, '#ffd54a'], [32, 90, '#4cc9f0'], [68, 96, '#ff4d5e'], [50, 100, '#b5e48c']];
  return '<svg class="tree ' + cls + '" viewBox="0 0 100 140"><defs><linearGradient id="tg' + cls + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2d8a5b"/><stop offset="1" stop-color="#14563a"/></linearGradient></defs>' +
    '<rect x="44" y="112" width="12" height="18" rx="2" fill="#6b4423"/>' +
    '<path d="M50 14 24 52h12L16 80h14L8 114h84L70 80h14L64 52h12Z" fill="url(#tg' + cls + ')"/>' +
    '<path d="M24 52h12l4-4 6 5 6-5 6 5 6-4 12 3M16 80h14l6-4 7 5 7-5 7 5 7-5 6 4M8 114h84" stroke="#f4f7fb" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none" opacity=".92"/>' +
    (lights ? orn.map((o, i) => '<circle class="orn" cx="' + o[0] + '" cy="' + o[1] + '" r="3.6" fill="' + o[2] + '" style="--d:' + (i * .41).toFixed(2) + 's"/>').join('') : '') +
    '<path class="star" d="M50 2l3.5 7.6 8.3.9-6.2 5.6 1.8 8.2L50 20l-7.4 4.3 1.8-8.2-6.2-5.6 8.3-.9Z" fill="#ffd54a"/></svg>';
}
function giftSvg(c1, c2) {
  return '<svg class="gift" viewBox="0 0 40 36"><rect x="3" y="12" width="34" height="22" rx="2" fill="' + c1 + '"/><rect x="1" y="8" width="38" height="7" rx="2" fill="' + mixHex(c1, '#ffffff', .15) + '"/><rect x="17" y="8" width="6" height="26" fill="' + c2 + '"/><path d="M20 8c-4-7-12-6-10-1 1 2 6 2 10 1Zm0 0c4-7 12-6 10-1-1 2-6 2-10 1Z" fill="' + c2 + '"/></svg>';
}
function xmasHtml() {
  const sparks = Array.from({ length: 18 }, (_, i) => '<i style="left:' + (4 + i * 5.3 + (i % 3) * 1.7).toFixed(1) + '%;bottom:' + (8 + (i * 13) % 22) + 'px;--d:' + (i * .53 % 3).toFixed(2) + 's"></i>').join('');
  return '<svg class="drift" viewBox="0 0 1600 90" preserveAspectRatio="none"><defs><linearGradient id="sg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d3e7f5"/></linearGradient></defs>' +
    '<path d="M0 52C80 34 160 44 240 38S400 24 480 40S640 52 720 34S880 20 960 36S1120 50 1200 32S1360 24 1440 38S1560 46 1600 34V90H0Z" fill="url(#sg)" opacity=".45"/>' +
    '<path d="M0 66C100 52 200 62 300 54S500 42 600 56S800 66 900 52S1100 42 1200 56S1400 64 1500 52S1580 56 1600 54V90H0Z" fill="url(#sg)"/></svg>' +
    '<div class="sparks">' + sparks + '</div>' +
    '<div class="trees r">' + treeSvg('t1', true) + treeSvg('t2', true) + giftSvg('#d62839', '#ffd54a') + giftSvg('#2b7de9', '#f4f7fb') + '</div>' +
    '<div class="trees l">' + treeSvg('t3', true) + giftSvg('#1f9d55', '#ff4d5e') + '</div>';
}

/* ================= Hintergrund-Effekte (Schnee, Sterne, Partikel) ================= */
const FX = {
  kind: 'none', parts: [], raf: 0, w: 0, h: 0, c: null, x: null,
  set(kind) {
    if (kind === this.kind) return;
    this.kind = kind;
    cancelAnimationFrame(this.raf);
    this.c = $('#fxc'); this.x = this.c.getContext('2d');
    this.resize();
    this.parts = [];
    const N = { snow: 140, 'snow-light': 60, stars: 180, particles: 70, rain: 150, embers: 70, bubbles: 34, petals: 44, flies: 40, warp: 150, code: Math.ceil(this.w / 22) };
    if (!N[kind]) { this.x.clearRect(0, 0, this.w, this.h); return; }
    for (let i = 0; i < N[kind]; i++) this.parts.push(this.make(true, i));
    const loop = () => { this.raf = requestAnimationFrame(loop); if (!document.hidden) this.draw(); };
    loop();
  },
  resize() {
    const d = window.devicePixelRatio || 1;
    this.w = innerWidth; this.h = innerHeight;
    this.c.width = this.w * d; this.c.height = this.h * d;
    this.x.setTransform(d, 0, 0, d, 0, 0);
  },
  make(any, i) {
    const w = this.w, h = this.h, k = this.kind, R = Math.random;
    if (k === 'rain') return { x: R() * (w + 160), y: any ? R() * h : -40, l: 12 + R() * 20, v: 9 + R() * 9, a: .12 + R() * .3 };
    if (k === 'embers') return { x: R() * w, y: any ? R() * h : h + 10, r: .8 + R() * 2.2, v: .4 + R() * 1.3, s: R() * 6.28, a: .35 + R() * .6 };
    if (k === 'bubbles') return { x: R() * w, y: any ? R() * h : h + 40, r: 4 + R() * 24, v: .3 + R() * .9, s: R() * 6.28, a: .12 + R() * .2 };
    if (k === 'petals') return { x: R() * w, y: any ? R() * h : -20, r: 4 + R() * 6, v: .5 + R(), s: R() * 6.28, t: R() * 6.28, a: .4 + R() * .45 };
    if (k === 'flies') return { x: R() * w, y: R() * h, r: 1.4 + R() * 1.8, s: R() * 6.28, sp: .01 + R() * .03, d: R() * 6.28 };
    if (k === 'warp') return { t: R() * 6.283, d: any ? R() : .02 + R() * .1, v: .003 + R() * .008 };
    if (k === 'code') return { x: i * 22, y: R() * h * 1.4 - h * .4, v: 9 + R() * 12, c: Array.from({ length: 14 }, () => this.sign()) };
    if (k === 'snow' || k === 'snow-light') return { x: Math.random() * w, y: any ? Math.random() * h : -10, r: .6 + Math.random() * 2.4, v: .3 + Math.random() * 1.1, s: Math.random() * 6.28, a: .25 + Math.random() * .55 };
    if (k === 'stars') return { x: Math.random() * w, y: Math.random() * h, r: .3 + Math.random() * 1.4, s: Math.random() * 6.28, sp: .01 + Math.random() * .03 };
    return { x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35, r: 1 + Math.random() * 2 };
  },
  sign() { return 'アイウエオカキクケコサシスセソ0123456789TITAN<>/+*'.charAt(Math.floor(Math.random() * 35)); },
  draw() {
    if (this.kind === 'code' && (this.n = (this.n || 0) + 1) % 4) return;   // Code-Regen braucht nur ein Viertel der Bilder
    const x = this.x, w = this.w, h = this.h, cs = getComputedStyle(document.documentElement);
    const ink = cs.getPropertyValue('--ink').trim() || '#fff', acc = cs.getPropertyValue('--acc').trim() || '#a5f3fc';
    x.clearRect(0, 0, w, h);
    if (this.kind === 'snow' || this.kind === 'snow-light') {
      x.fillStyle = document.body.classList.contains('light') ? '#9fb7c9' : '#ffffff';
      for (const p of this.parts) {
        p.y += p.v; p.s += .012; p.x += Math.sin(p.s) * .45;
        if (p.y > h + 10) Object.assign(p, this.make(false));
        x.globalAlpha = p.a * .7; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.fill();
      }
    } else if (this.kind === 'stars') {
      for (const p of this.parts) {
        p.s += p.sp;
        x.globalAlpha = .25 + (Math.sin(p.s) + 1) * .3; x.fillStyle = p.r > 1.3 ? acc : ink;
        x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.fill();
      }
      if (!this.shoot && Math.random() < .004) this.shoot = { x: Math.random() * w * .7, y: Math.random() * h * .4, l: 0 };
      if (this.shoot) {
        const s = this.shoot; s.l += 14;
        const g = x.createLinearGradient(s.x + s.l - 120, s.y + (s.l - 120) * .45, s.x + s.l, s.y + s.l * .45);
        g.addColorStop(0, 'transparent'); g.addColorStop(1, acc);
        x.globalAlpha = 1 - s.l / 700; x.strokeStyle = g; x.lineWidth = 1.6;
        x.beginPath(); x.moveTo(s.x + s.l - 120, s.y + (s.l - 120) * .45); x.lineTo(s.x + s.l, s.y + s.l * .45); x.stroke();
        if (s.l > 700) this.shoot = null;
      }
    } else if (this.kind === 'rain') {
      x.strokeStyle = acc; x.lineWidth = 1.2;
      for (const p of this.parts) {
        p.y += p.v; p.x -= p.v * .18; if (p.y > h + 30) Object.assign(p, this.make(false));
        x.globalAlpha = p.a; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(p.x + p.l * .18, p.y - p.l); x.stroke();
      }
    } else if (this.kind === 'embers') {
      const acc2 = cs.getPropertyValue('--acc2').trim() || acc;
      for (const p of this.parts) {
        p.y -= p.v; p.s += .03; p.x += Math.sin(p.s) * .6; if (p.y < -10) Object.assign(p, this.make(false));
        x.globalAlpha = p.a * clamp(p.y / h, 0, 1); x.fillStyle = p.r > 1.9 ? acc2 : acc; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.fill();
        x.globalAlpha *= .18; x.beginPath(); x.arc(p.x, p.y, p.r * 4, 0, 6.283); x.fill();
      }
    } else if (this.kind === 'bubbles') {
      x.strokeStyle = acc; x.lineWidth = 1.4; x.fillStyle = ink;
      for (const p of this.parts) {
        p.y -= p.v; p.s += .015; p.x += Math.sin(p.s) * .4; if (p.y < -40) Object.assign(p, this.make(false));
        x.globalAlpha = p.a; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.stroke();
        x.globalAlpha = p.a * .3; x.fill(); x.globalAlpha = p.a * 1.6; x.beginPath(); x.arc(p.x - p.r * .35, p.y - p.r * .35, p.r * .18, 0, 6.283); x.fill();
      }
    } else if (this.kind === 'petals') {
      for (const p of this.parts) {
        p.y += p.v; p.s += .02; p.t += .015; p.x += Math.sin(p.s) * .9 + .25; if (p.y > h + 20 || p.x > w + 20) Object.assign(p, this.make(false));
        x.save(); x.translate(p.x, p.y); x.rotate(p.t); x.scale(1, .45 + Math.abs(Math.sin(p.s)) * .5); x.globalAlpha = p.a; x.fillStyle = acc;
        x.beginPath(); x.moveTo(0, -p.r); x.quadraticCurveTo(p.r * 1.1, 0, 0, p.r); x.quadraticCurveTo(-p.r * 1.1, 0, 0, -p.r); x.fill(); x.restore();
      }
    } else if (this.kind === 'flies') {
      x.fillStyle = acc;
      for (const p of this.parts) {
        p.s += p.sp; p.d += (Math.random() - .5) * .12; p.x = (p.x + Math.cos(p.d) * .4 + w) % w; p.y = (p.y + Math.sin(p.d) * .3 + h) % h;
        const a = Math.max(0, Math.sin(p.s)); x.globalAlpha = a * .9; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.fill();
        x.globalAlpha = a * .14; x.beginPath(); x.arc(p.x, p.y, p.r * 6, 0, 6.283); x.fill();
      }
    } else if (this.kind === 'warp') {
      const cx = w / 2, cy = h / 2, m = Math.hypot(cx, cy); x.lineCap = 'round';
      for (const p of this.parts) {
        const o = p.d; p.d += p.v * (.25 + p.d * 2.2); if (p.d > 1.05) { Object.assign(p, this.make(false)); continue; }
        const c = Math.cos(p.t), s = Math.sin(p.t), b = Math.max(0, o - p.d * .05);
        x.globalAlpha = Math.min(.75, p.d * 1.1); x.strokeStyle = p.v > .009 ? acc : ink; x.lineWidth = .5 + p.d * 1.8;
        x.beginPath(); x.moveTo(cx + c * b * m, cy + s * b * m); x.lineTo(cx + c * p.d * m, cy + s * p.d * m); x.stroke();
      }
    } else if (this.kind === 'code') {
      x.font = '15px Consolas, monospace'; x.fillStyle = acc;
      for (const p of this.parts) {
        p.y += p.v; if (p.y - 14 * 18 > h) p.y = -Math.random() * h * .5;
        p.c.pop(); p.c.unshift(this.sign());
        for (let i = 0; i < p.c.length; i++) { const y = p.y - i * 18; if (y < -18 || y > h + 18) continue; x.globalAlpha = (i ? .34 : .75) * (1 - i / p.c.length); x.fillText(p.c[i], p.x, y); }
      }
    } else {
      x.fillStyle = acc; x.strokeStyle = acc;
      for (const p of this.parts) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < 0 || p.x > w) p.vx *= -1;
        if (p.y < 0 || p.y > h) p.vy *= -1;
      }
      for (let i = 0; i < this.parts.length; i++) {
        const p = this.parts[i];
        x.globalAlpha = .55; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 6.283); x.fill();
        for (let j = i + 1; j < this.parts.length; j++) {
          const q = this.parts[j], d = Math.hypot(p.x - q.x, p.y - q.y);
          if (d < 140) { x.globalAlpha = (1 - d / 140) * .22; x.lineWidth = 1; x.beginPath(); x.moveTo(p.x, p.y); x.lineTo(q.x, q.y); x.stroke(); }
        }
      }
    }
    x.globalAlpha = 1;
  }
};
addEventListener('resize', () => { if (FX.c) FX.resize(); moveNavInd(); });

/* ================= Konfetti (wenn ein Download fertig ist) ================= */
const CONF = { parts: [], raf: 0 };
function burst(x, y, n) {
  if (S && S.settings.anim === 'off') return;
  const c = $('#confetti'), d = window.devicePixelRatio || 1;
  if (c.width !== innerWidth * d) { c.width = innerWidth * d; c.height = innerHeight * d; }
  const cs = getComputedStyle(document.documentElement);
  const cols = [cs.getPropertyValue('--acc').trim(), cs.getPropertyValue('--acc2').trim(), '#ffffff', '#ffd54a', document.body.classList.contains('xmas') ? '#ff4d5e' : '#f472b6'];
  if (x == null) { x = innerWidth / 2; y = innerHeight / 2; }
  for (let i = 0; i < (n || 110); i++) {
    const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 9;
    CONF.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, r: 3 + Math.random() * 5, rot: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[i % cols.length], life: 1, sh: i % 3 });
  }
  if (CONF.raf) return;
  const ctx = c.getContext('2d');
  const tick = () => {
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.clearRect(0, 0, innerWidth, innerHeight);
    CONF.parts = CONF.parts.filter(p => p.life > 0);
    for (const p of CONF.parts) {
      p.vy += .32; p.vx *= .985; p.vy *= .985; p.x += p.vx; p.y += p.vy; p.rot += p.vr; p.life -= .011;
      ctx.save(); ctx.globalAlpha = Math.min(1, p.life * 2); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
      if (p.sh === 0) ctx.fillRect(-p.r, -p.r * .45, p.r * 2, p.r * .9);
      else { ctx.beginPath(); ctx.arc(0, 0, p.r * .55, 0, 6.283); ctx.fill(); }
      ctx.restore();
    }
    if (CONF.parts.length) CONF.raf = requestAnimationFrame(tick); else { CONF.raf = 0; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  };
  CONF.raf = requestAnimationFrame(tick);
}

/* ================= Trailer-Engine (Bilder + Clips, Ersatz wenn kein Trailer-Video da ist) ================= */
class Trailer {
  constructor(el, scenes, o) {
    this.el = el; this.scenes = scenes; this.o = Object.assign({ captions: true, controls: false, loop: true, bars: false, autoplay: true }, o || {});
    this.durs = scenes.map(s => s.end ? 6.5 : 5.4);
    this.total = this.durs.reduce((a, b) => a + b, 0);
    this.t = 0; this.i = -1; this.playing = false; this.last = 0; this.front = 0;
    el.classList.add('tl-host');
    el.innerHTML =
      '<div class="tl' + (this.o.bars ? ' tl-bars' : '') + '"><div class="tl-layer"></div><div class="tl-layer"></div><div class="tl-vign"></div>' +
      (this.o.captions ? '<div class="tl-cap"><div class="in"><b></b><span></span></div></div>' : '') + '</div>' +
      (this.o.controls
        ? '<button class="tl-big" aria-label="Abspielen">' + icon('play') + '</button>' +
          '<div class="tl-ui"><button class="tl-pp" aria-label="Abspielen/Pause"></button><button class="tl-rp" aria-label="Von vorn">' + icon('replay') + '</button>' +
          '<div class="tl-bar"><i></i></div><div class="tl-time"></div>' + (this.o.onExpand ? '<button class="tl-ex" aria-label="Groß ansehen">' + icon('expand') + '</button>' : '') + '</div>'
        : '');
    this.layers = $$('.tl-layer', el);
    if (this.o.controls) {
      $('.tl-big', el).onclick = e => { e.stopPropagation(); this.toggle(); };
      $('.tl-pp', el).onclick = e => { e.stopPropagation(); this.toggle(); };
      $('.tl-rp', el).onclick = e => { e.stopPropagation(); this.seek(0); this.play(); };
      const ex = $('.tl-ex', el); if (ex) ex.onclick = e => { e.stopPropagation(); this.o.onExpand(this.t); };
      const bar = $('.tl-bar', el);
      bar.onclick = e => { e.stopPropagation(); const r = bar.getBoundingClientRect(); this.seek(clamp((e.clientX - r.left) / r.width, 0, 1) * this.total); };
      $('.tl', el).onclick = () => this.toggle();
    }
    this.seek(this.o.start || 0);
    if (this.o.autoplay) this.play(); else this.pause();
  }
  sceneAt(t) { let a = 0; for (let i = 0; i < this.durs.length; i++) { if (t < a + this.durs[i]) return [i, t - a]; a += this.durs[i]; } return [this.durs.length - 1, this.durs[this.durs.length - 1]]; }
  show(i, off) {
    const s = this.scenes[i]; this.i = i;
    const L = this.layers[this.front = 1 - this.front], O = this.layers[1 - this.front];
    const rnd = (a, b) => (a + Math.random() * (b - a)).toFixed(3);
    L.className = 'tl-layer kb';
    L.style.cssText = '--dur:' + (this.durs[i] + 1.2) + 's;--s0:' + rnd(1.02, 1.07) + ';--s1:' + rnd(1.13, 1.2) + ';--x0:' + rnd(-1.5, 1.5) + '%;--x1:' + rnd(-2.5, 2.5) + '%;--y0:' + rnd(-1, 1) + '%;--y1:' + rnd(-2, 2) + '%;--ox:' + rnd(30, 70) + '%;--oy:' + rnd(30, 70) + '%';
    if (s.video) L.innerHTML = '<video muted playsinline preload="auto"' + (s.src ? ' poster="' + esc(s.src) + '"' : '') + ' src="' + esc(s.video) + '"></video>';
    else if (s.gen || !s.src) L.innerHTML = genHtml(this.o.game);
    else L.innerHTML = '<img alt="" src="' + esc(s.src) + '">';
    L.style.filter = s.bright ? 'brightness(1.45) contrast(1.05)' : '';
    const im = $('img', L); if (im) im.onerror = () => { L.innerHTML = genHtml(this.o.game); };
    const v = $('video', L);
    if (v) {
      v.muted = true;
      v.onerror = () => { L.innerHTML = s.src ? '<img alt="" src="' + esc(s.src) + '">' : genHtml(this.o.game); };
      if (off) v.currentTime = off;
      if (this.playing) v.play().catch(() => { });
    }
    const media = L.firstElementChild; if (media) media.style.animationDelay = (-(off || 0)) + 's';
    void L.offsetWidth; L.classList.add('on'); O.classList.remove('on');
    if (!this.playing) this.freeze(true);
    if (this.o.captions) {
      const c = $('.tl-cap', this.el);
      $('b', c).textContent = s.cap || ''; $('span', c).textContent = s.sub || '';
      c.className = 'tl-cap'; void c.offsetWidth;
      if ((off || 0) < 3.5 || s.end) { c.classList.add(s.end ? 'end' : 'show'); $('.in', c).style.animationDelay = (-(off || 0)) + 's'; }
      if (!this.playing) $('.in', c).style.animationPlayState = 'paused';
    }
  }
  freeze(on) {
    this.layers.forEach(l => { const m = l.firstElementChild; if (m) m.style.animationPlayState = on ? 'paused' : 'running'; const v = $('video', l); if (v) { if (on) v.pause(); else if (l.classList.contains('on')) v.play().catch(() => { }); } });
    const ci = $('.tl-cap .in', this.el); if (ci) ci.style.animationPlayState = on ? 'paused' : 'running';
  }
  seek(t) { this.t = clamp(t, 0, this.total - .01); const [i, off] = this.sceneAt(this.t); this.show(i, off); this.ui(); }
  play() {
    if (this.playing) return;
    if (this.t >= this.total - .05) this.seek(0);
    this.playing = true; this.freeze(false); this.el.classList.remove('paused'); this.last = performance.now();
    const tick = now => {
      if (!this.playing) return;
      this.raf = requestAnimationFrame(tick);
      this.t += Math.min(.1, (now - this.last) / 1000); this.last = now;
      if (this.t >= this.total) {
        if (this.o.loop) { this.t = 0; this.show(0, 0); if (this.o.onLoop) this.o.onLoop(); }
        else { this.t = this.total - .01; this.pause(); if (this.o.onEnd) this.o.onEnd(); return; }
      }
      const [i] = this.sceneAt(this.t);
      if (i !== this.i) this.show(i, 0);
      this.ui();
    };
    this.raf = requestAnimationFrame(tick);
    this.ui();
  }
  pause() { this.playing = false; cancelAnimationFrame(this.raf); this.freeze(true); this.el.classList.add('paused'); this.ui(); }
  toggle() { if (this.playing) this.pause(); else this.play(); }
  ui() {
    if (!this.o.controls) return;
    const pp = $('.tl-pp', this.el); if (pp) pp.innerHTML = icon(this.playing ? 'pause' : 'play');
    const bi = $('.tl-bar i', this.el); if (bi) bi.style.width = (this.t / this.total * 100) + '%';
    const tt = $('.tl-time', this.el); if (tt) tt.textContent = mmss(this.t) + ' / ' + mmss(this.total);
  }
  get cur() { return this.t; }
  destroy() { this.pause(); this.el.innerHTML = ''; }
}
function mmss(s) { s = Math.floor(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }

/* ================= Video-Player fuer echte Trailer (mit Ton, Lautstaerke, Vollbild) ================= */
class VPlayer {
  constructor(el, o) {
    this.el = el; this.o = Object.assign({ autoplay: false, muted: false, loop: false, start: 0 }, o || {});
    el.classList.add('tl-host', 'vp-host', 'paused');
    el.innerHTML = '<div class="tl"><video class="vp-v" playsinline preload="auto"' + (this.o.poster ? ' poster="' + esc(this.o.poster) + '"' : '') + ' src="' + esc(this.o.src) + '"></video></div>' +
      '<button class="tl-big" aria-label="Abspielen">' + icon('play') + '</button>' +
      '<button class="vp-unmute">' + icon('vol') + '<span>Ton an</span></button>' +
      '<div class="tl-ui"><button class="tl-pp" aria-label="Abspielen/Pause"></button>' +
      '<div class="tl-bar"><s></s><i></i><em></em><u></u></div><div class="tl-time"></div>' +
      '<div class="vp-vol"><button class="vp-vb" aria-label="Ton"></button><input type="range" min="0" max="100" class="vp-vr"></div>' +
      (this.o.onExpand ? '<button class="tl-ex" aria-label="Groß ansehen">' + icon('expand') + '</button>' : '') + '</div>';
    const v = this.v = $('video', el);
    v.muted = !!this.o.muted; v.volume = S ? clamp(S.settings.vol, 0, 1) : .8; v.loop = !!this.o.loop;
    if (this.o.start) v.addEventListener('loadedmetadata', () => { try { v.currentTime = this.o.start; } catch (e) { } }, { once: true });
    v.addEventListener('play', () => { el.classList.remove('paused'); this.ui(); this.loop(); });
    v.addEventListener('pause', () => { el.classList.add('paused'); this.ui(); });
    v.addEventListener('ended', () => { el.classList.add('paused'); this.ui(); if (this.o.onEnd) this.o.onEnd(); });
    v.addEventListener('volumechange', () => this.ui());
    v.addEventListener('loadedmetadata', () => this.ui());
    v.addEventListener('error', () => { if (this.o.onError) this.o.onError(); });
    const tog = e => { e.stopPropagation(); this.toggle(); };
    $('.tl-big', el).onclick = tog; $('.tl-pp', el).onclick = tog; $('.tl', el).onclick = tog;
    $('.vp-unmute', el).onclick = e => { e.stopPropagation(); v.muted = false; if (v.volume < .05) v.volume = .8; if (v.paused) v.play().catch(() => { }); };
    $('.vp-vb', el).onclick = e => { e.stopPropagation(); v.muted = !v.muted; };
    const vr = $('.vp-vr', el);
    vr.oninput = e => { e.stopPropagation(); v.volume = vr.value / 100; v.muted = v.volume < .01; if (S) { S.settings.vol = v.volume; save(); } };
    vr.onclick = e => e.stopPropagation();
    const ex = $('.tl-ex', el); if (ex) ex.onclick = e => { e.stopPropagation(); this.o.onExpand(v.currentTime); };
    const bar = $('.tl-bar', el), tip = $('u', bar);
    const at = e => { const r = bar.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); };
    let drag = false;
    bar.onpointerdown = e => { e.stopPropagation(); drag = true; bar.setPointerCapture(e.pointerId); this.seekP(at(e)); };
    bar.onpointermove = e => { const p = at(e); tip.style.left = (p * 100) + '%'; tip.textContent = mmss(p * (v.duration || 0)); if (drag) this.seekP(p); };
    bar.onpointerup = e => { drag = false; };
    bar.onclick = e => e.stopPropagation();
    this.ui();
    if (this.o.autoplay) this.play(true);
  }
  seekP(p) { const v = this.v; if (v.duration) { v.currentTime = p * v.duration; this.ui(); } }
  play(auto) {
    const v = this.v;
    const pr = v.play();
    if (pr && pr.catch) pr.catch(() => { if (!v.muted) { v.muted = true; v.play().catch(() => { }); } });
  }
  pause() { this.v.pause(); }
  toggle() { if (this.v.paused) { if (this.v.ended) this.v.currentTime = 0; this.play(); } else this.pause(); }
  loop() {
    cancelAnimationFrame(this.raf);
    const f = () => { if (this.v.paused) return; this.ui(); this.raf = requestAnimationFrame(f); };
    this.raf = requestAnimationFrame(f);
  }
  ui() {
    const v = this.v, el = this.el, d = v.duration || 0;
    const pp = $('.tl-pp', el); if (pp) pp.innerHTML = icon(v.paused ? 'play' : 'pause');
    const bi = $('.tl-bar i', el); if (bi) bi.style.width = (d ? v.currentTime / d * 100 : 0) + '%';
    const em = $('.tl-bar em', el); if (em) em.style.left = (d ? v.currentTime / d * 100 : 0) + '%';
    const bs = $('.tl-bar s', el); if (bs && d && v.buffered.length) bs.style.width = (v.buffered.end(v.buffered.length - 1) / d * 100) + '%';
    const tt = $('.tl-time', el); if (tt) tt.textContent = mmss(v.currentTime) + ' / ' + mmss(d);
    const vb = $('.vp-vb', el); if (vb) vb.innerHTML = icon(v.muted || v.volume < .01 ? 'mute' : 'vol');
    const vr = $('.vp-vr', el); if (vr && document.activeElement !== vr) { const val = v.muted ? 0 : Math.round(v.volume * 100); vr.value = val; vr.style.setProperty('--p', val + '%'); }
    el.classList.toggle('muted', v.muted);
  }
  get playing() { return !this.v.paused; }
  get t() { return this.v.currentTime; }
  destroy() { cancelAnimationFrame(this.raf); try { this.v.pause(); this.v.removeAttribute('src'); this.v.load(); } catch (e) { } this.el.innerHTML = ''; }
}

let TRAILERS = [];
function stopTrailers() { TRAILERS.forEach(t => t.destroy()); TRAILERS = []; }
/* Trailer in ein Element setzen: echtes Video, wenn vorhanden – sonst die Bilder-Engine */
function mountTrailer(el, g, o) {
  const a = art(g);
  if (a.trailer) {
    const p = new VPlayer(el, Object.assign({ src: a.trailer, poster: a.hero }, o, {
      onError: () => { const i = TRAILERS.indexOf(p); const t = new Trailer(el, a.scenes, Object.assign({ captions: true, controls: true, loop: false, bars: true, game: g }, o)); if (i >= 0) TRAILERS[i] = t; else TRAILERS.push(t); }
    }));
    TRAILERS.push(p); return p;
  }
  const t = new Trailer(el, a.scenes, Object.assign({ captions: true, controls: true, loop: false, bars: true, game: g }, o));
  TRAILERS.push(t); return t;
}

/* Platzhalter-Cover, wenn ein Spiel kein Bild hat */
function genHtml(g) {
  g = g || {};
  return '<div class="gen" style="--gc:' + esc(g.color || '#5fb4d6') + '">' + (g.icon ? '<img class="gi" alt="" src="' + esc(g.icon) + '">' : '') + '</div>';
}
function coverImg(g, which) {
  const a = art(g), src = which === 'hero' ? a.hero : a.cover;
  if (!src) return genHtml(g);
  return '<img alt="" loading="lazy" src="' + esc(src) + '" data-gid="' + esc(g.id) + '" onload="this.classList.add(\'ld\')" onerror="coverFail(this)">';
}
window.coverFail = function (img) {
  const g = catGame(img.dataset.gid);
  const b = g && builtin(g);
  if (b && !img.dataset.tried && !g.cover && art(g).shots[0]) { img.dataset.tried = '1'; img.src = art(g).shots[0]; return; }
  const d = document.createElement('div'); d.innerHTML = genHtml(g); img.replaceWith(d.firstChild);
};

/* ================= Spielen ================= */
function play(g, alt) {
  if (!g) return;
  if (RUN[g.id]) { host.send({ t: 'focusGame', id: g.id }); toast(g.name + ' läuft schon', 'Das Spielfenster wird nach vorne geholt.', 'bolt'); return; }
  if (tokLocked(g.id)) { tokNo(g.id); return; }   // hier muss jeder Start durch: gesperrt bleibt gesperrt
  const path = alt ? alt.path : exePath(g);
  if (!path) { startDownload(g.id); return; }
  if (!builtin(g) && EXIST[path] === false) { toast('Spieldatei nicht gefunden', 'Wähle die Exe neu aus.', 'warn', true); editGame(g); return; }
  RUN[g.id] = 'start';
  updateRunUI();
  tlog('Spiel starten: ' + g.id + (alt ? ' (alte Version)' : ''));
  LAUNCH_PATH[g.id] = path;
  toast(g.name + ' startet …', 'Viel Spaß beim Zocken!', 'play');
  if (host.ok) host.send({ t: 'launch', id: g.id, path, args: alt ? (alt.args || '') : (g.args || '') });
  else setTimeout(() => onHost({ t: 'launched', id: g.id, tracked: true }), 400);
}

/* Der grosse Knopf: je nach Zustand spielen, herunterladen, Downloads zeigen … */
function primary(id, el) {
  if (tokLocked(id) && !RUN[id]) { tokNo(id, el); return; }
  let g = gameById(id);
  const isCat = el && el.classList.contains('catbtn');
  const st = gstate(g || catGame(id));
  if (!g && isCat && (st === 'ready' || st === 'update')) {
    addToLibrary(id); updateRunUI(); toast(catalog(id).name + ' ist jetzt in deiner Bibliothek', 'Es ist schon auf diesem PC installiert.', 'check'); refreshSoft(); return;
  }
  switch (st) {
    case 'ready': if (!g) g = addToLibrary(id); play(g); break;
    case 'update': startDownload(id, el); break;   // ein Klick auf "Update" = neue Version laden
    case 'get': startDownload(id, el); break;
    case 'down': case 'paused': case 'queued': closeModals(); go('downloads'); break;
    case 'running': case 'starting': play(g); break;
    case 'missing': editGame(g); break;
    case 'unavail':
      if (isBeta(id)) toast('Bald verfügbar', catalog(id).name + ' ist noch in Arbeit. Die Beta kommt bald – schau später wieder vorbei!', 'clock');
      else toast('Nicht verfügbar', 'Das Spiel-Paket fehlt in diesem Launcher.', 'warn', true);
      break;
    case 'checking': toast('Einen Moment …', 'Der Launcher prüft gerade deine Spiele.', 'clock'); break;
  }
}

/* ================= Downloads ================= */
function startDownload(id, fromEl, quiet, betaOk) {
  const b = catalog(id); if (!b) return;
  if (tokLocked(id)) { if (!quiet) tokAsk(id); return; }   // kostet Tokens und ist noch nicht freigeschaltet
  tlog('Download/Update angefragt: ' + id + (SCAN[id] && SCAN[id].inst ? ' (installiert: ' + (SCAN[id].instSig || '?') + ')' : ' (neu)'));
  // Beta: erst fragen (nur bei einer neuen Installation, nicht bei Updates oder wenn es schon laedt)
  if (b.beta && !betaOk && !(DL.cur && DL.cur.id === id) && DL.q.indexOf(id) < 0 && !(SCAN[id] && SCAN[id].inst)) {
    if (isSoon(id)) { if (!quiet) toast('Bald verfügbar', b.name + ' ist noch in Arbeit. Die Beta kommt bald – schau später wieder vorbei!', 'clock'); return; }
    betaAsk(b, () => startDownload(id, fromEl, quiet, true));
    return;
  }
  const wasIn = inLib(id);
  addToLibrary(id);
  if ((DL.cur && DL.cur.id === id) || DL.q.indexOf(id) >= 0) { if (!quiet) { closeModals(); go('downloads'); } return; }
  const s = SCAN[id];
  if (devBusy(s)) {
    tlog('Entwickler-Ordner beschaeftigt, nicht installiert: ' + id + ' – ' + s.busy);
    if (TEST) host.send({ t: 'log', msg: 'devBusy ' + id });
    if (!quiet) toast(b.name + ' wird gerade neu gebaut', 'Das ' + (s.inst ? 'Update' : 'Spiel') + ' ist noch nicht fertig. Versuch es in ein paar Minuten nochmal.', 'clock');
    updateRunUI(); return;
  }
  if (s && s.inst && !(s.srcSig && s.instSig && s.srcSig !== s.instSig)) { updateRunUI(); return; }
  DL.q.push(id);
  const upd = s && s.inst;
  if (!quiet) toast(DL.cur ? b.name + ' ist in der Warteschlange' : (upd ? b.name + ' wird aktualisiert' : b.name + ' wird heruntergeladen'),
    DL.cur ? 'Startet direkt nach dem aktuellen Download.' : (upd ? (updSize(s) != null ? 'Nur ' + fmtSize(updSize(s)) + ' · ' : 'Es wird nur geladen, was sich geändert hat. ') : s && s.size ? fmtSize(s.size) + ' · ' : '') + (wasIn ? 'Fortschritt unter Downloads.' : 'Und es ist jetzt in deiner Bibliothek.'), 'download');
  if (fromEl && fromEl.getBoundingClientRect) flyToDownloads(fromEl, b);
  pump();
  updateRunUI();
  if (page.name === 'downloads' || page.name === 'library' || page.name === 'home') refreshSoft();
}
/* kleines Cover fliegt in die Downloads-Leiste */
function flyToDownloads(el, b) {
  if (!S || S.settings.anim !== 'full') return;
  const r = el.getBoundingClientRect(), nb = $('#nav button[data-go="downloads"]'); if (!nb) return;
  const t = nb.getBoundingClientRect();
  const f = document.createElement('img');
  f.className = 'fly'; f.src = 'assets/games/' + b.folder + '/cover.jpg';
  f.style.cssText = 'left:' + (r.left + r.width / 2 - 24) + 'px;top:' + (r.top + r.height / 2 - 32) + 'px';
  document.body.appendChild(f);
  requestAnimationFrame(() => requestAnimationFrame(() => { f.style.transform = 'translate(' + (t.left + 20 - r.left - r.width / 2) + 'px,' + (t.top + 4 - r.top - r.height / 2) + 'px) scale(.3) rotate(-12deg)'; f.style.opacity = '.2'; }));
  setTimeout(() => { f.remove(); nb.classList.remove('bump'); void nb.offsetWidth; nb.classList.add('bump'); }, 760);
}
function pump() {
  if (DL.cur || !DL.q.length) return;
  const id = DL.q.shift(), b = catalog(id);
  DL.cur = { id, phase: 'prep', done: 0, total: (SCAN[id] && SCAN[id].size) || 0, vdone: 0, vtotal: 0, speed: 0, paused: false, start: Date.now() };
  const on = SCAN[id] && SCAN[id].src === 'online' ? SCAN[id].online : null;
  if (host.ok) host.send(Object.assign({ t: 'install', id, dev: devDir(b), root: installRoot() }, on ? { url: on.url, sha: on.sha256 || '', size: on.size || 0, ver: on.ver, man: on.man || '', manSha: on.manSha || '' } : {}));
  else simulateDl(DL.cur);
  updateRunUI();
}
function dlPct() {
  const c = DL.cur; if (!c) return 0;
  if (c.phase === 'prep') return 0;
  const a = c.chk ? 12 : 0;   // Update: erst schauen, was sich geaendert hat, dann laden
  if (c.phase === 'check') return c.vtotal ? a * Math.min(1, c.vdone / c.vtotal) : 0;
  if (c.phase === 'down') return c.total ? a + (94 - a) * c.done / c.total : a;
  if (c.phase === 'verify') return 94 + 5 * (c.vtotal ? c.vdone / c.vtotal : 0);
  return 99.5;
}
const PHASES = { prep: 'Wird vorbereitet …', check: 'Änderungen werden gesucht', down: 'Wird heruntergeladen', verify: 'Wird überprüft', install: 'Wird installiert' };
const phaseText = c => c.phase === 'down' && c.delta ? 'Änderungen werden geladen' : PHASES[c.phase];
/* Groesse des Updates von der installierten Version aus (steht in der Update-Liste), sonst null */
function updSize(s) {
  const f = s && s.inst && s.src === 'online' && s.online && s.online.from, v = String((s && s.instSig) || '').replace(/^online:/, '');
  return f && typeof f[v] === 'number' ? f[v] : null;
}
function dlInfo() {
  const c = DL.cur; if (!c) return '';
  if (c.phase === 'check') return (c.paused ? 'Pausiert · ' : '') + 'Es wird nur geladen, was sich geändert hat';
  if (c.paused) return 'Pausiert · ' + fmtSize(c.done) + ' von ' + fmtSize(c.total);
  if (c.phase === 'down') return fmtSize(c.done) + ' von ' + fmtSize(c.total) + (c.speed ? ' · ' + fmtSize(c.speed) + '/s · ' + fmtEta((c.total - c.done) / c.speed) : '');
  if (c.phase === 'verify') return 'Datei ' + c.vdone + ' von ' + c.vtotal;
  return PHASES[c.phase] || '';
}
function dlPause() { const c = DL.cur; if (!c) return; c.paused = !c.paused; host.send({ t: c.paused ? 'dlPause' : 'dlResume', id: c.id }); updateRunUI(); if (page.name === 'downloads') render(true); }
function dlCancel(id) {
  if (DL.cur && DL.cur.id === id) { host.send({ t: 'dlCancel', id }); if (!host.ok) { DL.cur.cancel = true; } }
  else { DL.q = DL.q.filter(x => x !== id); updateRunUI(); refreshSoft(); }
}
function simulateDl(c) {
  const total = c.total || 15e6;
  const iv = setInterval(() => {
    if (DL.cur !== c) return clearInterval(iv);
    if (c.cancel) { clearInterval(iv); onHost({ t: 'dlCanceled', id: c.id }); return; }
    if (c.paused) return;
    if (c.phase === 'prep') return onHost({ t: 'dl', id: c.id, phase: 'down', done: 0, total, speed: 0 });
    if (c.phase === 'down') { const d = Math.min(total, c.done + 380000); onHost({ t: 'dl', id: c.id, phase: d >= total ? 'verify' : 'down', done: d >= total ? 0 : d, total: d >= total ? 30 : total, speed: 3.6e6 }); return; }
    if (c.phase === 'verify') { if (c.vdone >= 30) onHost({ t: 'dl', id: c.id, phase: 'install', done: 0, total: 1 }); else onHost({ t: 'dl', id: c.id, phase: 'verify', done: c.vdone + 3, total: 30 }); return; }
    clearInterval(iv); onHost({ t: 'dlDone', id: c.id, dir: 'C:\\Spiele\\' + c.id, sig: 'x', size: total });
  }, 100);
}
function uninstall(g) {
  const s = SCAN[g.id];
  confirmBox(g.name + ' deinstallieren?', 'Die Spieldateien (' + fmtSize(s && (s.instSize || s.size)) + ') werden von diesem PC gelöscht. Deine Spielzeit im Launcher bleibt erhalten, und du kannst das Spiel jederzeit wieder herunterladen.', 'Deinstallieren', () => {
    host.send({ t: 'uninstall', id: g.id, root: installRoot() });
    if (!host.ok) onHost({ t: 'uninstalled', id: g.id });
  });
}
function scan() {
  if (host.ok) host.send({ t: 'scan', items: BUILTIN_GAMES.map(b => ({ id: b.id, dev: devDir(b) })), root: installRoot() });
  else { BUILTIN_GAMES.forEach(b => { SCAN[b.id] = SCAN[b.id] || { srcSig: 'x', size: 15.2e6 }; }); scanned = true; updateRunUI(); }
}
let lastScan = 0;
addEventListener('focus', () => {
  if (S && !DL.cur && Date.now() - lastScan > 8000) { lastScan = Date.now(); scan(); }
  if (S && Date.now() - ONLINE_AT > 10 * 60e3) checkOnline(false);
});

/* ================= Online-Updates ================= */
/* Spiele: Wer den Entwickler-Ordner nicht hat (also Freunde), laedt online – und bekommt Updates,
   sobald die Update-Liste eine neue Version nennt (Vergleich ueber srcSig = "online:<ver>"). */
/* Halb geladene Downloads (Launcher war zu, Internet weg) beim Start einmal fortsetzen */
let PARTIAL_CHECKED = false;
function resumePartials() {
  if (PARTIAL_CHECKED || !S || !scanned || !ONLINE_DONE || !ONLINE) return;
  PARTIAL_CHECKED = true;
  for (const id in SCAN) {
    const s = SCAN[id], b = catalog(id);
    if (!b || !s || !s.partial || s.src !== 'online' || !s.online || s.partialVer !== s.online.ver) continue;
    if ((DL.cur && DL.cur.id === id) || DL.q.indexOf(id) >= 0) continue;
    tlog('Halber Download gefunden: ' + id + ' (' + s.partial + ' Bytes, Version ' + s.partialVer + ')');
    if (TEST) host.send({ t: 'log', msg: 'resumePartial ' + id + ' ' + s.partial });
    toast('Download geht weiter', b.name + ': ' + fmtSize(s.partial) + ' waren schon geladen.', 'download');
    startDownload(id, null, true, true);
  }
}
function mergeOnline() {
  if (!ONLINE || !ONLINE.games) return;
  for (const id in ONLINE.games) {
    const o = ONLINE.games[id], s = SCAN[id];
    // Entwickler-Ordner geht vor – ausser er wird gerade gepackt und das Spiel ist noch gar nicht installiert: dann die Online-Version
    if (!s || (s.src === 'dev' && !(s.busy && !s.inst)) || !o || !o.url || !o.ver) continue;
    let url = o.url; try { url = new URL(o.url, UPD_URL).href; } catch (e) { }
    s.src = 'online'; s.srcSig = 'online:' + o.ver; s.size = o.size || s.size;
    s.online = { url, ver: o.ver, size: o.size || 0, sha256: o.sha256 || '' };
    // Datei-Liste fuer Teil-Updates (nur geaenderte Stuecke laden)
    if (o.man && o.man.url && o.man.sha256) { try { s.online.man = new URL(o.man.url, UPD_URL).href; s.online.manSha = o.man.sha256; s.online.from = o.man.from || {}; } catch (e) { } }
  }
}
function verGt(a, b) {
  const x = String(a || '0').split('.').map(n => parseInt(n, 10) || 0), y = String(b || '0').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
  return false;
}
function selfAvail() { const l = ONLINE && ONLINE.launcher; return !!(l && Array.isArray(l.files) && l.files.length && l.base && verGt(l.version, VERSION)); }
function checkOnline(manual) {
  if (!host.ok || !UPD_URL) { if (manual) toast('Online-Updates sind aus', 'Für diesen Launcher ist keine Update-Adresse eingestellt.', 'warn', true); return; }
  ONLINE_AT = Date.now();
  host.ask({ t: 'online', url: UPD_URL }).then(r => {
    ONLINE_DONE = true;
    if (!r || !r.ok) { if (manual) toast('Keine Verbindung', 'Die Update-Seite war nicht erreichbar. Prüf dein Internet.', 'warn', true); return; }
    let d = null; try { d = JSON.parse(r.data); } catch (e) { }
    if (!d || typeof d !== 'object') { if (manual) toast('Update-Liste kaputt', 'Bitte später nochmal versuchen.', 'warn', true); return; }
    ONLINE = d; mergeOnline(); paintDc(); resumePartials();
    if (TEST) host.send({ t: 'log', msg: 'online ' + JSON.stringify({ launcher: d.launcher && d.launcher.version, games: Object.keys(d.games || {}) }) });
    const ups = BUILTIN_GAMES.filter(b => inLib(b.id) && SCAN[b.id] && SCAN[b.id].inst && !tokLocked(b.id) && gstate(gameById(b.id)) === 'update');
    // schon einmal gemeldetes Launcher-Update: beim Suchen von Hand nicht "Alles ist aktuell" sagen (Bug 19.12.2026)
    const told = tellSelf(), ready = !!(SELF && SELF.phase === 'ready');
    if (!told && manual && selfAvail()) toast(ready ? 'Update ist bereit' : 'Launcher-Update ' + ONLINE.launcher.version + ' ist da', ready ? 'Unten links auf „Jetzt neu starten“ klicken.' : 'Unten links auf „Jetzt updaten“ klicken.', 'refresh');
    else if (!told && manual) toast(ups.length ? ups.length + (ups.length === 1 ? ' Spiel hat' : ' Spiele haben') + ' ein Update' : 'Alles ist aktuell', ups.length ? ups.map(b => b.name).join(', ') + ' – einfach auf „Update“ klicken.' : 'Launcher ' + VERSION + ' und alle Spiele sind auf dem neuesten Stand.', ups.length ? 'refresh' : 'check');
    if (S) refreshSoft();
  });
}
setInterval(() => { if (S) checkOnline(false); }, 20 * 60e3);
/* Hinweis auf ein neues Launcher-Update (einmal pro Version, erst wenn jemand angemeldet ist) */
function tellSelf() {
  if (!S || !selfAvail() || SELF || selfToldFor === ONLINE.launcher.version) return false;
  selfToldFor = ONLINE.launcher.version;
  toast('Launcher-Update ' + ONLINE.launcher.version + ' ist da', 'Unten links auf „Jetzt updaten“ klicken.', 'refresh');
  return true;
}
function startSelfUpdate() {
  if (SELF && SELF.phase === 'down') { openSelfModal(); return; }   // laeuft schon: Fenster mit Fortschritt zeigen
  if (SELF && SELF.phase === 'ready') { restartLauncher(); return; }
  if (!selfAvail()) return;
  selfFailMsg = '';
  stopTrailers();
  const l = ONLINE.launcher;
  let base = l.base; try { base = new URL(l.base, UPD_URL).href; } catch (e) { }
  SELF = { phase: 'down', done: 0, total: l.files.reduce((a, f) => a + (f.s || 0), 0), to: l.version, notes: l.notes || '' };
  host.send({ t: 'selfUpdate', base, items: l.files });
  paintSbUpd();
  openSelfModal();
}
function restartLauncher() {
  if (Object.keys(RUN).length) { toast('Erst das Spiel beenden', 'Der Launcher startet neu, sobald kein Spiel mehr läuft – sonst geht die Spielzeit verloren.', 'warn', true); return; }
  if (SELF) SELF.restarting = true;
  paintSbUpd(); openSelfModal();
  // merken, damit der neue Launcher nach dem Start "Update fertig" sagen kann – sofort speichern, gleich ist das Fenster zu
  if (SELF && SELF.to) { ROOT.selfDone = { from: VERSION, to: SELF.to, notes: SELF.notes || '' }; clearTimeout(saveT); if (host.ok) host.send({ t: 'save', data: JSON.stringify(ROOT) }); }
  setTimeout(() => host.send({ t: 'restart' }), TEST ? 0 : 900);   // kurz "Startet neu …" zeigen
  setTimeout(() => { if (SELF && SELF.restarting) { SELF.restarting = false; paintSbUpd(); paintSelfModal(); } }, 12000);  // falls der Neustart nicht klappt
}

/* Grosses Fenster fuers Launcher-Update (Wunsch 21.12.2026: man soll sehen, dass was passiert, und "Fertig – jetzt neu starten").
   Zustaende: down (laedt, mit Balken) · ready (fertig, Knopf "Jetzt neu starten") · restarting · fail */
let selfModal = null;
let selfFailMsg = '';
function openSelfModal() {
  if (selfModal && selfModal.bg.isConnected && !selfModal.bg.classList.contains('out')) { paintSelfModal(); return; }
  modal('<div class="su"></div>', (bg, close) => { selfModal = { bg, close, st: '' }; }, 'small su-modal');
  paintSelfModal();
}
function paintSelfModal() {
  if (!selfModal || !selfModal.bg.isConnected) { selfModal = null; return; }
  const box = $('.su', selfModal.bg);
  const st = selfFailMsg ? 'fail' : !SELF ? 'none' : SELF.restarting ? 'restart' : SELF.phase;
  if (st === 'none') { selfModal.close(); selfModal = null; return; }
  const to = (SELF && SELF.to) || (ONLINE && ONLINE.launcher && ONLINE.launcher.version) || '';
  const pct = SELF && SELF.phase === 'down' && SELF.total ? Math.min(100, Math.floor(100 * SELF.done / SELF.total)) : 0;
  if (selfModal.st !== st) {
    selfModal.st = st;
    const notes = SELF && SELF.notes ? '<div class="su-notes"><b>Neu in ' + esc(to) + '</b>' + esc(SELF.notes) + '</div>' : '';
    const ver = '<div class="su-ver">Version ' + esc(VERSION) + ' ' + icon('chevR') + ' <b>' + esc(to) + '</b></div>';
    let h = '';
    if (st === 'down') h = '<div class="su-ic spin">' + icon('refresh') + '</div><h2>Launcher wird aktualisiert …</h2>' + ver +
      '<div class="su-bar"><i></i></div><div class="su-pct"><b class="n">0 %</b><span class="mb"></span></div>' +
      '<p>Du kannst den Launcher währenddessen ganz normal weiter benutzen.</p>' +
      '<div class="su-acts"><button class="btn btn-ghost" data-close>Im Hintergrund weiter</button></div>';
    else if (st === 'ready') h = '<div class="su-ic ok">' + icon('check') + '</div><h2>Fertig! Jetzt neu starten</h2>' + ver +
      '<p>Das Update ist geladen. Klick auf <b>„Jetzt neu starten“</b> – der Launcher geht kurz zu und gleich wieder auf. Deine Konten und Spiele bleiben.</p>' + notes +
      '<div class="su-acts"><button class="btn btn-ghost" data-close>Später</button><button class="btn btn-play" data-surestart>' + icon('replay') + 'Jetzt neu starten</button></div>';
    else if (st === 'restart') h = '<div class="su-ic spin">' + icon('replay') + '</div><h2>Startet neu …</h2>' + ver +
      '<p>Der Launcher geht gleich kurz zu und mit der neuen Version wieder auf.</p>';
    else h = '<div class="su-ic bad">' + icon('warn') + '</div><h2>Update hat nicht geklappt</h2>' +
      '<p>' + esc(selfFailMsg) + '</p><p>Prüf dein Internet und versuch es nochmal. Dein Launcher funktioniert ganz normal weiter.</p>' +
      '<div class="su-acts"><button class="btn btn-ghost" data-sureport>' + icon('upload') + 'Fehler melden</button><button class="btn btn-play" data-suretry>' + icon('refresh') + 'Nochmal versuchen</button></div>';
    box.innerHTML = h;
    selfModal.bg.classList.toggle('su-lock', st === 'restart');
    $$('[data-close]', box).forEach(b => b.onclick = () => { selfModal && selfModal.close(); selfModal = null; if (st === 'fail') selfFailMsg = ''; });
    const r = $('[data-surestart]', box); if (r) r.onclick = () => restartLauncher();
    const t = $('[data-suretry]', box); if (t) t.onclick = () => { selfFailMsg = ''; startSelfUpdate(); };
    const rp = $('[data-sureport]', box);
    if (rp) rp.onclick = () => {
      const msg = selfFailMsg, to2 = to;
      selfModal && selfModal.close(); selfModal = null; selfFailMsg = '';
      errorReport({ titel: 'Launcher-Update hat nicht geklappt', text: msg, aktion: 'Launcher-Update ' + VERSION + ' → ' + to2 });
    };
  }
  if (st === 'down') {
    $('.su-bar i', box).style.width = pct + '%';
    $('.su-pct .n', box).textContent = pct + ' %';
    $('.su-pct .mb', box).textContent = SELF.total ? (SELF.done ? fmtSize(SELF.done) : '0 MB') + ' von ' + fmtSize(SELF.total) : '';
  }
}
/* Nach dem Neustart: einmal deutlich sagen, dass das Update geklappt hat */
function tellUpdated() {
  const u = ROOT.selfDone; if (!u) return;
  delete ROOT.selfDone; save();
  if (u.to !== VERSION) { toast('Update noch nicht aktiv', 'Der Launcher läuft noch mit Version ' + VERSION + '. Klick unten links nochmal auf „Launcher-Update“.', 'warn', true); return; }
  modal('<div class="su"><div class="su-ic ok">' + icon('check') + '</div><h2>Update fertig!</h2>' +
    '<div class="su-ver">Du hast jetzt <b>Titan Launcher ' + esc(VERSION) + '</b></div>' +
    (u.notes ? '<div class="su-notes"><b>Neu</b>' + esc(u.notes) + '</div>' : '') +
    '<div class="su-acts"><button class="btn btn-play" data-close>Weiter</button></div></div>', null, 'small su-modal');
  burst();
  if (TEST) host.send({ t: 'log', msg: 'updated ' + u.from + ' -> ' + VERSION });
}
function paintSbUpd() {
  const el = $('#sbUpd'); if (!el) return;
  const on = !!S && (selfAvail() || !!SELF);
  el.classList.toggle('on', on);
  if (!on) return;
  const v = ONLINE && ONLINE.launcher ? ONLINE.launcher.version : '';
  const pct = SELF && SELF.phase === 'down' && SELF.total ? Math.floor(100 * SELF.done / SELF.total) : 0;
  const st = !SELF ? 'avail' : SELF.restarting ? 'restart' : SELF.phase;
  const t = st === 'avail' ? 'Version ' + v + ' · Jetzt updaten' : st === 'down' ? 'Wird geladen … ' + pct + ' %' : st === 'restart' ? 'Startet neu …' : 'Klick: Jetzt neu starten';
  if (el.dataset.st !== st) {
    el.dataset.st = st;
    el.innerHTML = '<button data-selfupd="1">' + icon(st === 'ready' || st === 'restart' ? 'replay' : 'refresh') + '<span class="t"><b>' + (st === 'ready' ? 'Fertig! Neu starten' : st === 'down' ? 'Update wird geladen' : 'Launcher-Update') + '</b><span class="p"></span></span></button><div class="bar"><i></i></div>';
  }
  $('.p', el).textContent = t;
  $('.bar i', el).style.width = (st === 'ready' || st === 'restart' ? 100 : pct) + '%';
  paintSelfModal();
}

/* ================= Nachrichten vom Programm ================= */
function onHost(m) {
  if (!m || !m.t) return;
  if (m.rid && host.wait[m.rid]) { const f = host.wait[m.rid]; delete host.wait[m.rid]; f(m); return; }
  if (m.t === 'dl') { if (DL.cur && DL.cur.id === m.id && DL.cur.phase !== m.phase) tlog('dl ' + m.id + ' Phase ' + m.phase); }
  else if (!/^(selfProg|shareProg|init|checked|win)$/.test(m.t)) tlog('host ' + m.t + (m.id ? ' ' + m.id : '') + (m.msg ? ': ' + m.msg : ''));
  const g = m.id ? gameById(m.id) : null;
  switch (m.t) {
    case 'init':
      DOCS = m.docs || DOCS; VERSION = m.version || VERSION; TEST = !!m.test; GAMES_ROOT = m.gamesRoot || GAMES_ROOT;
      UPD_URL = m.updateUrl || UPDATE_URL || '';
      setTimeout(() => { if (!ONLINE_AT) checkOnline(false); }, 400);  // Update-Liste schon waehrend Anmeldung holen
      document.body.classList.toggle('maxed', !!m.max); setMaxIcon(!!m.max);
      document.body.classList.toggle('test', TEST);
      start(m.data);
      break;
    case 'launched':
      if (!g) break;
      RUN[g.id] = 'run'; g.launches = (g.launches || 0) + 1; g.lastPlayed = Date.now(); save(); updateRunUI(); renderSidebar();
      plusStart(g.id); FR.soon();
      if (S.settings.minimize && host.ok && !TEST) setTimeout(() => { if (RUN[g.id]) { minimizedForGame = true; host.send({ t: 'min' }); } }, 1500);
      break;
    case 'exited': {
      if (!m.id) break;
      delete RUN[m.id]; FR.soon();
      if (m.code) {
        // Spiel hat sich mit Fehlercode beendet -> wahrscheinlich abgestuerzt: Fehlerfenster mit "Fehler hochladen"
        const cs = Math.max(0, Math.round(m.secs || 0)), hex = '0x' + (m.code >>> 0).toString(16).toUpperCase(), early = cs < 20;
        const nm = (gameById(m.id) || catalog(m.id) || { name: m.id }).name;
        tlog('Spiel beendet mit Code ' + m.code + ' (' + hex + ') nach ' + cs + ' s: ' + m.id);
        if (TEST) host.send({ t: 'log', msg: 'crash ' + m.id + ' code=' + m.code });
        setTimeout(() => errorReport({
          titel: early ? nm + ' startet nicht richtig' : nm + ' ist abgestürzt',
          text: (early ? 'Das Spiel hat sich direkt nach dem Start wieder beendet' : 'Das Spiel wurde unerwartet beendet') + ' (Fehlercode ' + m.code + ' / ' + hex + ').',
          aktion: early ? 'Spiel starten' : 'Spielen', spielId: m.id, spielExe: LAUNCH_PATH[m.id] || null, exitCode: m.code, secs: cs
        }), 700);
      }
      // Spielzeit gehoert dem Konto, das gerade angemeldet ist (ist es abgemeldet, bekommt sie das letzte Konto)
      const acc = S || ROOT.accounts.find(a => a.id === ROOT.last);
      const gg = acc && acc.games.find(x => x.id === m.id);
      if (!gg) break;
      const secs = Math.max(0, Math.round(m.secs || 0));
      gg.playSecs = (gg.playSecs || 0) + secs; gg.lastPlayed = Date.now(); save();
      const tk = plusPlayed(acc, gg.id, secs);
      if (minimizedForGame && S && S.settings.restore && !Object.keys(RUN).length) { minimizedForGame = false; host.send({ t: 'restore' }); }
      toast('Session beendet: ' + gg.name, '+' + fmtPlay(secs) + ' Spielzeit' + (tk ? ' · +' + tk + (tk === 1 ? ' Token' : ' Tokens') : ' · gesamt ' + fmtPlay(gg.playSecs)), 'clock');
      if (S) refresh();
      break;
    }
    case 'launchFail':
      if (m.id) delete RUN[m.id];
      updateRunUI();
      errorReport({ titel: 'Spiel startet nicht', text: m.msg, aktion: 'Spiel starten', spielId: m.id });
      break;
    case 'already': break;
    case 'checked':
      Object.assign(EXIST, m.res || {});
      updateRunUI();
      break;
    case 'scanned':
      for (const id in (m.res || {})) SCAN[id] = m.res[id];
      mergeOnline();
      if (!scanned) { scanned = true; if (S) refreshSoft(); } else updateRunUI();
      resumePartials();
      lastScan = Date.now();
      if (TEST) host.send({ t: 'log', msg: 'scanned ' + JSON.stringify(m.res) });
      break;
    case 'dl':
      if (DL.cur && DL.cur.id === m.id) {
        const c = DL.cur;
        if (m.phase === 'down' || m.phase === 'prep') { c.done = m.done; if (m.phase === 'down' && c.chk) { c.total = m.total; c.delta = !(SCAN[c.id] && SCAN[c.id].size) || m.total < SCAN[c.id].size; } else c.total = m.total || c.total; if (m.speed || m.phase === 'prep') c.speed = m.speed; }
        else if (m.phase === 'check') { c.chk = true; c.vdone = m.done; c.vtotal = m.total; }
        else if (m.phase === 'verify') { c.vdone = m.done; c.vtotal = m.total; c.done = c.total; }
        if (c.phase !== m.phase) { c.phase = m.phase; }
        updateRunUI();
      }
      break;
    case 'dlDone': {
      const b = catalog(m.id);
      SCAN[m.id] = Object.assign(SCAN[m.id] || {}, { inst: true, dir: m.dir, instSig: m.sig, srcSig: m.sig, instSize: m.size });
      DL.done.unshift({ id: m.id, at: Date.now(), size: m.size });
      DL.cur = null;
      if (b) toast(b.name + ' ist bereit!', (m.delta ? 'Aktualisiert · nur ' + (m.loaded < 1e5 ? '0,1 MB' : fmtSize(m.loaded)) + ' geladen' : 'Installiert · ' + fmtSize(m.size)) + '. Viel Spaß beim Zocken!', 'check');
      if (TEST) host.send({ t: 'log', msg: 'dlDone ' + m.id + ' ' + m.dir });
      const btn = $('[data-play="' + m.id + '"]');
      if (btn) { const r = btn.getBoundingClientRect(); if (r.width) burst(r.left + r.width / 2, r.top + r.height / 2); else burst(); } else burst(innerWidth - 120, innerHeight - 90, 70);
      pump(); refreshSoft();
      break;
    }
    case 'dlFail': {
      if (DL.cur && DL.cur.id === m.id) DL.cur = null;
      const upd = !!(SCAN[m.id] && SCAN[m.id].inst);
      if (m.busy) {
        // kein Fehler: Spiel wird gerade gepackt -> nur Hinweis, Update kommt spaeter
        tlog('Installieren verschoben (wird gerade gebaut): ' + m.id);
        if (SCAN[m.id]) SCAN[m.id].busy = m.msg;
        toast(((catalog(m.id) || {}).name || m.id) + ' wird gerade neu gebaut', m.msg, 'clock');
        if (TEST) host.send({ t: 'log', msg: 'dlBusy ' + m.id });
        pump(); refreshSoft();
        break;
      }
      errorReport({ titel: upd ? 'Update fehlgeschlagen' : 'Download fehlgeschlagen', text: m.msg, aktion: upd ? 'Update installieren' : 'Spiel herunterladen', spielId: m.id });
      if (TEST) host.send({ t: 'log', msg: 'dlFail ' + m.id + ' ' + m.msg });
      pump(); refreshSoft();
      break;
    }
    case 'dlCanceled':
      if (DL.cur && DL.cur.id === m.id) DL.cur = null;
      toast('Download abgebrochen', (catalog(m.id) || {}).name || '', 'x');
      pump(); refreshSoft();
      break;
    case 'uninstalled':
      if (SCAN[m.id]) { SCAN[m.id].inst = false; SCAN[m.id].dir = null; }
      toast((catalog(m.id) || {}).name + ' deinstalliert', 'Du kannst es jederzeit wieder herunterladen.', 'trash');
      refreshSoft();
      break;
    case 'uninstallFail':
      errorReport({ titel: 'Deinstallieren nicht möglich', text: m.msg, aktion: 'Spiel deinstallieren', spielId: m.id });
      break;
    case 'shareProg':
      SHARE = { done: m.done, total: m.total }; paintShare();
      break;
    case 'selfProg':
      if (SELF) { SELF.done = m.done; SELF.total = m.total || SELF.total; paintSbUpd(); }
      break;
    case 'selfDone':
      if (!m.count) { SELF = null; ONLINE.launcher.version = VERSION; toast('Launcher ist schon aktuell', 'Version ' + VERSION, 'check'); paintSbUpd(); break; }
      SELF = Object.assign({}, SELF, { phase: 'ready', done: 1, total: 1 });
      paintSbUpd();
      openSelfModal();   // auch wenn das Fenster zu war: deutlich zeigen "Fertig! Jetzt neu starten"
      if (TEST) host.send({ t: 'log', msg: 'selfDone ' + m.count + ' ' + m.bytes });
      burst();
      break;
    case 'selfFail':
      SELF = null; selfFailMsg = m.msg || 'Unbekannter Fehler.'; paintSbUpd();
      openSelfModal();
      if (TEST) host.send({ t: 'log', msg: 'selfFail ' + m.msg });
      break;
    case 'shared':
      SHARE = null; paintShare();
      toast('ZIP ist fertig!', 'Liegt auf deinem Desktop (' + fmtSize(m.size) + '). Die kannst du jetzt verschicken.', 'share');
      if (TEST) host.send({ t: 'log', msg: 'shared ' + m.path + ' ' + m.size });
      burst();
      break;
    case 'shareFail':
      SHARE = null; paintShare();
      errorReport({ titel: 'ZIP konnte nicht erstellt werden', text: m.msg, aktion: 'ZIP für Freunde erstellen' });
      break;
    case 'win':
      document.body.classList.toggle('maxed', !!m.max); setMaxIcon(!!m.max);
      break;
    case 'error':
      errorReport({ titel: 'Da ist was schiefgelaufen', text: m.msg, aktion: 'Launcher' });
      break;
  }
}
if (host.ok) window.chrome.webview.addEventListener('message', e => onHost(e.data));

function checkPaths() {
  if (!S) return;
  const ps = [];
  S.games.forEach(g => { if (!builtin(g) && g.path) { ps.push(g.path); (g.alt || []).forEach(a => ps.push(a.path)); } });
  if (host.ok && ps.length) host.send({ t: 'check', paths: ps });
}

/* Knoepfe, Badges, Fortschrittsbalken aktualisieren, ohne die Seite neu zu bauen */
function paintPlay(b) {
  const id = b.dataset.play, g = gameById(id) || catGame(id); if (!g) return;
  let st = gstate(g);
  const big = b.classList.contains('btn-play');
  if (b.classList.contains('catbtn') && !inLib(id)) st = 'add';
  if (isSoon(id) && !RUN[id] && !(DL.cur && DL.cur.id === id) && DL.q.indexOf(id) < 0) st = 'soon';
  if (tokLocked(id) && st !== 'soon' && !RUN[id]) st = tokOf().have >= tokCost(id) ? 'unlock' : 'lock';
  const pct = Math.floor(dlPct());
  if (b.dataset.st !== st) {
    b.dataset.st = st; b.setAttribute('aria-disabled', String(st === 'lock'));
    b.className = b.className.replace(/\s*st-\S+/g, '') + ' st-' + st;
    let h;
    switch (st) {
      case 'running': h = '<span class="dot-live"></span>Läuft'; break;
      case 'starting': h = '<span class="dot-live"></span>Startet …'; break;
      case 'missing': h = icon('warn') + 'Exe fehlt'; break;
      case 'add': h = icon('plus') + 'Hinzufügen'; break;
      case 'get': h = icon('download') + (big ? 'Herunterladen' : 'Download'); break;
      case 'queued': h = icon('clock') + (big ? 'In der Warteschlange' : 'Wartet'); break;
      case 'down': case 'paused': h = '<span class="pf"></span><span class="pl"></span>'; break;
      case 'unavail': h = icon('warn') + 'Nicht verfügbar'; break;
      case 'soon': h = icon('clock') + 'Bald verfügbar'; break;
      case 'lock': h = icon('lock') + 'Nee, geht nicht'; break;
      case 'unlock': h = icon('token') + (big ? 'Freischalten · ' + tokCost(id) : 'Freischalten'); break;
      case 'checking': h = '<span class="spin"></span>'; break;
      case 'update': h = icon('refresh') + 'Update'; break;
      default: h = icon('play') + (big ? 'Spielen' : 'Play');
    }
    b.innerHTML = h;
  }
  if (st === 'down' || st === 'paused') {
    $('.pf', b).style.width = pct + '%';
    const lbl = (st === 'paused' ? icon('pause') + 'Pausiert · ' : icon('download')) + pct + ' %';
    const pl = $('.pl', b); if (pl.dataset.v !== lbl) { pl.innerHTML = lbl; pl.dataset.v = lbl; }
  }
}
function badgesHtml(g) {
  const st = gstate(g);
  return (isBeta(g.id) ? '<span class="badge beta">Beta</span>' : '') +
    (st === 'running' || st === 'starting' ? '<span class="badge live"><span class="dot-live"></span>Läuft</span>' : '') +
    (st === 'missing' ? '<span class="badge warn">' + icon('warn') + 'Datei fehlt</span>' : '') +
    (st === 'update' && !tokLocked(g.id) ? '<span class="badge upd">' + icon('refresh') + 'Update</span>' : '') +
    (tokLocked(g.id) ? '<span class="badge lock">' + icon('lock') + tokCost(g.id) + ' Tokens</span>' : st === 'get' ? '<span class="badge dim">' + icon('download') + 'Nicht installiert</span>' : '') +
    (g.fav ? '<span class="badge fav">' + icon('heart') + '</span>' : '');
}
function updateRunUI() {
  if (!S) return;
  $$('[data-play]').forEach(paintPlay);
  $$('[data-quick]').forEach(q => { const l = String(tokLocked(q.dataset.quick)); if (q.dataset.l === l) return; q.dataset.l = l; q.innerHTML = icon(l === 'true' ? 'lock' : 'play'); const c = q.closest('.ccard'); if (c) c.classList.toggle('is-lock', l === 'true'); });
  $$('[data-badges]').forEach(el => { const g = gameById(el.dataset.badges) || catGame(el.dataset.badges); if (!g) return; const h = badgesHtml(g); if (el.dataset.v !== h) { el.innerHTML = h; el.dataset.v = h; } });
  $$('[data-tile]').forEach(el => {
    const g = gameById(el.dataset.tile) || catGame(el.dataset.tile); if (!g) return;
    const st = gstate(g);
    el.classList.toggle('is-get', st === 'get' || st === 'unavail'); el.classList.toggle('is-lock', tokLocked(g.id));
    el.classList.toggle('is-dl', st === 'down' || st === 'paused' || st === 'queued');
    const bar = $('.dlbar i', el); if (bar) bar.style.width = (st === 'down' || st === 'paused' ? dlPct() : 0) + '%';
  });
  paintDlNav(); paintSbDl(); paintDlPage(); paintSbUpd();
}
function paintDlNav() {
  const nb = $('#nav button[data-go="downloads"]'); if (!nb) return;
  const n = (DL.cur ? 1 : 0) + DL.q.length;
  let em = $('em', nb);
  if (!n) { if (em) em.remove(); return; }
  if (!em) { em = document.createElement('em'); nb.appendChild(em); }
  em.textContent = n;
  nb.classList.toggle('active-dl', !!DL.cur && !DL.cur.paused);
}
function paintSbDl() {
  const el = $('#sbDl'); if (!el) return;
  const c = DL.cur;
  if (!c) { if (el.dataset.id) { el.classList.remove('on'); el.dataset.id = ''; } return; }
  const b = catalog(c.id);
  if (el.dataset.id !== c.id) {
    el.dataset.id = c.id;
    el.innerHTML = '<button data-go="downloads"><img alt="" src="assets/games/' + esc(b.folder) + '/cover.jpg"><span class="t"><b>' + esc(b.name) + '</b><span class="p"></span></span></button><div class="bar"><i></i></div>';
  }
  el.classList.add('on');
  el.classList.toggle('paused', !!c.paused);
  $('.p', el).textContent = c.paused ? 'Pausiert · ' + Math.floor(dlPct()) + ' %' : (c.phase === 'down' ? Math.floor(dlPct()) + ' % · ' + (c.speed ? fmtSize(c.speed) + '/s' : '…') : phaseText(c));
  $('.bar i', el).style.width = dlPct() + '%';
}
function paintDlPage() {
  const box = $('#dlcur'); if (!box || !DL.cur) return;
  const c = DL.cur;
  $('.dph', box).textContent = c.paused ? 'Pausiert' : phaseText(c);
  $('.dpct', box).textContent = Math.floor(dlPct()) + ' %';
  $('.dbar i', box).style.width = dlPct() + '%';
  $('.dinfo', box).textContent = dlInfo();
  box.classList.toggle('paused', !!c.paused);
  box.dataset.phase = c.phase;
}

/* ================= Navigation (mit weichen Seitenuebergaengen) ================= */
const NAV = [['home', 'home', 'Startseite'], ['library', 'grid', 'Bibliothek'], ['friends', 'users', 'Freunde'], ['profile', 'trophy', 'Profil'], ['downloads', 'download', 'Downloads'], ['stats', 'stats', 'Statistik'], ['settings', 'gear', 'Einstellungen']];
let VT_COVER = null;
function canVT() { return !!(document.startViewTransition && S && S.settings.anim === 'full' && !TEST); }
function go(name, id, fromEl) {
  if (page.name === name && page.id === (id || null) && name !== 'game') return;
  const doIt = () => { page = { name, id: id || null }; render(false, true); $('#main').scrollTop = 0; };
  if (canVT()) {
    if (fromEl) { fromEl.style.viewTransitionName = 'gcover'; VT_COVER = id; }
    try {
      const vt = document.startViewTransition(doIt);
      vt.finished.finally(() => { VT_COVER = null; $$('[style*="view-transition-name"]').forEach(e => { if (e.style.viewTransitionName === 'gcover') e.style.viewTransitionName = ''; }); });
    } catch (e) { doIt(); }
  } else doIt();
}
function render(keepScroll, viaVT) {
  if (!S) return;
  const main = $('#main'), top = main.scrollTop;
  stopTrailers(); clearTimeout(HERO.timer);
  const p = $('#page');
  p.innerHTML = '';
  p.className = '';
  void p.offsetWidth;
  if (!keepScroll && !canVT()) p.className = 'page-in';
  ({ home: renderHome, library: renderLibrary, downloads: renderDownloads, stats: renderStats, settings: renderSettings, game: renderGame, profile: renderProfile, friends: renderFriends }[page.name] || renderHome)(p);
  updateNav(); renderSidebar(); updateRunUI(); bindTilt(p); bindReveal(p, keepScroll); countUp(p);
  if (keepScroll) main.scrollTop = top;
}
function refresh() { if (page.name !== 'settings') render(true); else renderSidebar(); }
/* Neu zeichnen, aber nicht, wenn gerade jemand in ein Feld tippt oder ein Trailer laeuft, den man schaut */
function refreshSoft() {
  if (!S) return;
  if (page.name === 'settings') { renderSidebar(); updateRunUI(); return; }
  if (page.name === 'game') { updateRunUI(); const side = $('#dside'); if (side) { side.innerHTML = gameSideHtml(gameById(page.id) || catGame(page.id)); updateRunUI(); } return; }
  const ae = document.activeElement;
  if (ae && ae.id === 'q') { updateRunUI(); return; }
  if (page.name === 'friends') { FR.paint(); return; }
  if (ae && ae.id === 'tokCode') { updateRunUI(); return; }
  if (page.name === 'home') { updateRunUI(); const lib = $('#homeLib'); if (lib) { lib.outerHTML = homeLibHtml(); updateRunUI(); bindTilt($('#page')); bindReveal($('#page'), true); } const ds = $('#homeDisc'); if (ds) { ds.outerHTML = discoverHtml(); updateRunUI(); } else if (discoverHtml()) render(true); return; }
  render(true);
}
function updateNav() {
  const cur = page.name === 'game' ? 'library' : page.name;
  $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.go === cur));
  moveNavInd();
}
function moveNavInd() {
  const on = $('#nav button.on'), ind = $('.nav-ind');
  if (!on || !ind) return;
  ind.style.transform = 'translateY(' + on.offsetTop + 'px)';
}

function sortedGames(by) {
  const gs = S.games.slice();
  by = by || S.settings.sort;
  if (by === 'name') gs.sort((a, b) => a.name.localeCompare(b.name, 'de'));
  else if (by === 'time') gs.sort((a, b) => (b.playSecs || 0) - (a.playSecs || 0));
  else if (by === 'added') gs.sort((a, b) => (b.added || 0) - (a.added || 0));
  else gs.sort((a, b) => (b.lastPlayed || 0) - (a.lastPlayed || 0) || (b.added || 0) - (a.added || 0));
  return gs;
}

/* ================= Erscheinen beim Scrollen, Zaehler ================= */
let RV = null;
function bindReveal(root, instant) {
  const els = $$('.rv:not(.rv-in)', root);
  if (instant || TEST || !('IntersectionObserver' in window) || (S && S.settings.anim === 'off')) { els.forEach(e => e.classList.add('rv-in', 'rv-now')); return; }
  if (!RV) RV = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { en.target.classList.add('rv-in'); RV.unobserve(en.target); } }), { root: $('#main'), rootMargin: '0px 0px -30px 0px' });
  els.forEach(e => RV.observe(e));
}
function countUp(root) {
  $$('[data-count]', root).forEach(el => {
    const to = +el.dataset.count, kind = el.dataset.kind || 'num';
    const fmt = v => kind === 'play' ? fmtPlay(Math.round(v), true) : String(Math.round(v));
    if (TEST || !S || S.settings.anim !== 'full' || !to) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 1100;
    const f = now => { const k = clamp((now - t0) / dur, 0, 1), e = 1 - Math.pow(1 - k, 3); el.textContent = fmt(to * e); if (k < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  });
}

/* ================= Seitenleiste ================= */
function avatarHtml(a, cls) {
  const c = a.color || AVATAR_COLORS[0], x = a.plus || {}, av = AVATARS.indexOf(x.av) >= 0 ? x.av : '', fr = FRAMES.some(f => f[0] && f[0] === x.frame) ? x.frame : '';
  return '<span class="avatar ' + (cls || '') + (av ? ' emo' : '') + (fr ? ' f-' + fr : '') + '" style="--ac:' + esc(c) + ';--ac2:' + esc(mixHex(c, '#000000', .35)) + ';color:' + (lum(c) > .38 ? mixHex(c, '#000000', .8) : '#fff') + '">' + (av || esc((a.name || 'S').trim().charAt(0).toUpperCase() || 'S')) + '</span>';
}
function renderSidebar() {
  if (!S) return;
  const rec = sortedGames('recent').filter(g => g.lastPlayed).slice(0, 4);
  $('#sbRecent').innerHTML = rec.length ? rec.map(g =>
    '<button data-open="' + esc(g.id) + '" title="' + esc(g.name) + '">' + (art(g).cover || g.icon ? '<img alt="" src="' + esc(g.icon && !builtin(g) && !g.cover ? g.icon : art(g).cover) + '" data-gid="' + esc(g.id) + '" onerror="coverFail(this)">' : '<span class="ph" style="background:linear-gradient(135deg,' + esc(g.color || '#5fb4d6') + ',' + esc(mixHex(g.color || '#5fb4d6', '#000000', .45)) + ')">' + esc(g.name.trim().charAt(0).toUpperCase()) + '</span>') +
    '<span class="t"><b>' + esc(g.name) + '</b><span>' + esc(fmtAgo(g.lastPlayed)) + '</span></span></button>').join('')
    : '<div style="padding:4px 10px;font-size:12px;color:var(--faint)" class="t">Noch nichts gespielt</div>';
  $('#profile').innerHTML = avatarHtml(S) + '<div><b>' + esc(S.name) + '</b><span class="pl">Level ' + levelOf(S).l + tokPill(tokOf().have) + '</span></div><span class="pm-dots">' + icon('chevR') + '</span>';
  paintSbDl(); paintDlNav();
}

/* Profil-Menue */
function profileMenu() {
  if ($('#pmenu')) { closePMenu(); return; }
  const m = document.createElement('div');
  m.id = 'pmenu';
  const others = ROOT.accounts.filter(a => a.id !== S.id);
  m.innerHTML = '<div class="pm-head">' + avatarHtml(S, 'lg') + '<div><b>' + esc(S.name) + '</b><span>' + (S.pw ? icon('lock') + 'Mit Passwort geschützt' : 'Lokales Konto') + '</span></div></div>' +
    '<button data-pm="profile">' + icon('trophy') + 'Profil, Tokens & Erfolge</button>' +
    '<button data-pm="settings">' + icon('user') + 'Konto & Einstellungen</button>' +
    '<button data-pm="switch">' + icon('users') + 'Konto wechseln' + (others.length ? '<em>' + others.length + '</em>' : '') + '</button>' +
    '<button data-pm="logout" class="danger">' + icon('logout') + 'Abmelden</button>';
  document.body.appendChild(m);
  const r = $('#profile').getBoundingClientRect();
  m.style.left = (r.left + 6) + 'px'; m.style.bottom = (innerHeight - r.top + 8) + 'px';
  setTimeout(() => document.addEventListener('mousedown', pmOutside), 0);
}
function pmOutside(e) { if (!e.target.closest('#pmenu') && !e.target.closest('#profile')) closePMenu(); }
function closePMenu() { const m = $('#pmenu'); if (m) { m.classList.add('out'); setTimeout(() => m.remove(), 200); } document.removeEventListener('mousedown', pmOutside); }

/* ================= Kacheln ================= */
function tileHtml(g, i) {
  const a = art(g);
  return '<div class="tile rv" style="--i:' + (i % 8) + ';--gc:' + esc(g.color || '#5fb4d6') + '" data-open="' + esc(g.id) + '" data-tile="' + esc(g.id) + '">' +
    '<div class="cov">' + coverImg(g, 'cover') + '<div class="shade"></div><div class="glare"></div>' +
    '<div class="badges" data-badges="' + esc(g.id) + '"></div>' +
    '<div class="ct ' + esc(a.coverStyle || '') + '"><b>' + esc(g.name) + '</b><span>' + esc(g.genre || 'Spiel') + '</span></div>' +
    '<div class="dlbar"><i></i></div></div>' +
    '<div class="info"><b>' + esc(g.name) + '</b><span>' + icon('clock') + esc(fmtPlay(g.playSecs, true)) + ' · ' + esc(fmtAgo(g.lastPlayed)) + '</span></div>' +
    '<button class="playbtn" data-play="' + esc(g.id) + '"></button></div>';
}
function addTileHtml(i) {
  return '<div class="tile add rv" style="--i:' + (i % 8) + '" data-add="1"><div class="cov"><div>' + icon('plus') + '<b>Spiel hinzufügen</b><br><span style="font-size:12px">Aus dem Katalog oder eigene Exe</span></div></div></div>';
}
function rowHtml(g, i) {
  return '<div class="row rv" style="--i:' + (i % 10) + '" data-open="' + esc(g.id) + '" data-tile="' + esc(g.id) + '">' + coverImg(g, 'hero') +
    '<div class="t"><b>' + esc(g.name) + '</b><span>' + esc(g.genre || 'Spiel') + '</span></div>' +
    '<div class="st"><b>' + esc(fmtPlay(g.playSecs, true)) + '</b>Spielzeit</div>' +
    '<div class="st"><b>' + esc(fmtAgo(g.lastPlayed)) + '</b>Zuletzt gespielt</div>' +
    '<button class="playbtn" data-play="' + esc(g.id) + '"></button></div>';
}
function emptyLibHtml() {
  return '<div class="empty-lib rv"><div class="el-art">' + icon('gift') + '</div><div><b>Deine Bibliothek ist noch leer</b><span>Such dir Spiele aus dem Katalog aus. Sie werden dann heruntergeladen und landen hier.</span></div>' +
    '<button class="btn btn-play" data-add="1">' + icon('plus') + 'Spiele hinzufügen</button></div>';
}

/* Hover: Kachel gleitet weich hoch und kippt sanft mit der Maus.
   Eine kleine Feder (pro Bild ein Stueck naeher ans Ziel) statt CSS-Uebergaengen: die wuerden bei
   jeder Mausbewegung neu starten und ruckeln. */
const LIFT = { clean: -8, glass: -6, neon: -5, cyber: -5, retro: -4 };
function bindTilt(root) {
  $$('.tile:not(.add)', root).forEach(t => {
    if (t.dataset.tb) return; t.dataset.tb = '1';
    const cov = $('.cov', t);
    const c = { rx: 0, ry: 0, y: 0, s: 1 }, g = { rx: 0, ry: 0, y: 0, s: 1 };
    let raf = 0, last = 0;
    const paint = () => {
      const idle = !c.rx && !c.ry && !c.y && c.s === 1;
      t.style.transform = idle ? '' : 'translateY(' + c.y.toFixed(2) + 'px) rotateX(' + c.rx.toFixed(2) + 'deg) rotateY(' + c.ry.toFixed(2) + 'deg) scale(' + c.s.toFixed(4) + ')';
    };
    const tick = now => {
      const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now;
      const k = 1 - Math.pow(.0009, dt);       // ca. 90 % des Weges in 1/3 Sekunde, egal wie schnell der PC ist
      let rest = 0;
      for (const p in c) { c[p] += (g[p] - c[p]) * k; rest += Math.abs(g[p] - c[p]) * (p === 's' ? 400 : 1); }
      if (rest < .01) { Object.assign(c, g); raf = 0; last = 0; paint(); return; }
      paint(); raf = requestAnimationFrame(tick);
    };
    const kick = () => {
      if (S.settings.anim === 'off') { Object.assign(c, g); paint(); return; }
      if (!raf) raf = requestAnimationFrame(tick);
    };
    t.addEventListener('mouseenter', () => { g.y = LIFT[S.settings.tile] || -6; kick(); });
    t.addEventListener('mousemove', e => {
      const r = t.getBoundingClientRect(), px = clamp((e.clientX - r.left) / r.width, 0, 1), py = clamp((e.clientY - r.top) / r.height, 0, 1);
      cov.style.setProperty('--mx', (px * 100) + '%'); cov.style.setProperty('--my', (py * 100) + '%');
      if (S.settings.tilt && S.settings.anim !== 'off') { g.rx = (.5 - py) * 7; g.ry = (px - .5) * 9; }
      g.y = LIFT[S.settings.tile] || -6;
      kick();
    });
    t.addEventListener('mousedown', e => { if (e.button === 0) { g.s = .975; kick(); } });
    t.addEventListener('mouseup', () => { g.s = 1; kick(); });
    t.addEventListener('mouseleave', () => { g.rx = 0; g.ry = 0; g.y = 0; g.s = 1; kick(); });
  });
}

/* ================= Startseite ================= */
const HERO = { i: 0, timer: 0, list: [] };
function topbarHtml(title) {
  return '<div class="topbar">' + (title ? '<div class="h1">' + title + '</div>' : '') +
    '<label class="search"><input id="q" placeholder="Spiele durchsuchen …" value="' + esc(Q) + '" spellcheck="false">' + icon('search') + '</label><div class="grow"></div></div>';
}
function splitTitle(s) {
  let k = 0;
  return s.split(' ').map(w => '<span class="w">' + Array.from(w).map(c => '<span style="--k:' + (k++) + '">' + esc(c) + '</span>').join('') + '</span>').join(' ');
}
function heroList() {
  const lib = sortedGames('recent');
  const extra = BUILTIN_GAMES.filter(b => !inLib(b.id)).map(b => catGame(b.id));
  return lib.concat(extra).slice(0, 3);  // Wunsch (19.12.): hoechstens 3, sonst liegt die Leiste ueber dem Text
}
function homeLibHtml() {
  const gs = sortedGames('recent');
  let h = '<div id="homeLib"><div class="sec-h rv"><h2>Deine Bibliothek</h2><span class="cnt">' + S.games.length + ' ' + (S.games.length === 1 ? 'Spiel' : 'Spiele') + '</span>' + (S.games.length ? '<button class="more" data-go="library">Alle ansehen' + icon('chevR') + '</button>' : '') + '</div>';
  h += gs.length ? '<div class="grid">' + gs.slice(0, 11).map(tileHtml).join('') + addTileHtml(Math.min(gs.length, 11)) + '</div>' : emptyLibHtml();
  return h + '</div>';
}
function discoverHtml() {
  const list = BUILTIN_GAMES.filter(b => !inLib(b.id));
  if (!list.length) return '';
  return '<div id="homeDisc"><div class="sec-h rv"><h2>Entdecken</h2><span class="cnt">Noch nicht in deiner Bibliothek</span></div><div class="disc">' +
    list.map((b, i) => { const g = catGame(b.id), a = art(g), s = SCAN[b.id]; return '<div class="dcard rv" style="--i:' + i + ';--gc:' + esc(b.color) + '" data-open="' + esc(b.id) + '">' + coverImg(g, 'hero') + '<div class="shade"></div>' +
      '<div class="dc">' + (b.beta ? '<span class="chip beta">Beta</span> ' : '') + '<span class="chip">' + esc(b.genre) + '</span><b>' + esc(b.name) + '</b><span>' + esc(b.tagline) + '</span><div class="dmeta">' + icon('hdd') + (s && s.size ? fmtSize(s.size) : '…') + '</div></div>' +
      '<button class="btn btn-play catbtn" data-play="' + esc(b.id) + '"></button></div>'; }).join('') + '</div></div>';
}
function renderHome(p) {
  HERO.list = heroList();
  if (HERO.i >= HERO.list.length) HERO.i = 0;
  let h = topbarHtml('');
  const hour = new Date().getHours();
  const hi = hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Hey' : 'Guten Abend';
  h = h.replace('<div class="grow"></div>', '<div class="grow"></div><div class="greet">' + esc(hi + ', ' + S.name) + (document.body.classList.contains('xmas') ? ' 🎄' : '') + '</div>');
  if (HERO.list.length) h += '<section class="hero" id="hero"><div class="stage"></div><div class="shade"></div><div class="hc"></div>' +
    '<div class="mute-note">' + icon('film') + 'Trailer</div><div class="picker">' +
    HERO.list.map((g, i) => '<button class="pick" data-pick="' + i + '"><img alt="" src="' + esc(art(g).hero || '') + '" data-gid="' + esc(g.id) + '" onerror="coverFail(this)"><span>' + esc(g.name) + '</span><i></i></button>').join('') + '</div></section>';
  const played = sortedGames('recent').filter(g => g.lastPlayed).slice(0, 4);
  if (played.length) {
    const max = Math.max(...played.map(g => g.playSecs || 0), 1);
    h += '<div class="sec-h rv"><h2>Weiterspielen</h2></div><div class="cont">' + played.map((g, i) =>
      '<div class="ccard rv" style="--i:' + i + '" data-open="' + esc(g.id) + '">' + coverImg(g, 'hero') + '<div class="shade"></div>' +
      '<div class="cc"><div><b>' + esc(g.name) + '</b><span>' + esc(fmtAgo(g.lastPlayed)) + ' · ' + esc(fmtPlay(g.playSecs, true)) + '</span></div>' +
      '<button class="qp" data-quick="' + esc(g.id) + '" aria-label="Spielen">' + icon('play') + '</button></div>' +
      '<div class="bar" style="width:' + Math.max(4, (g.playSecs || 0) / max * 100) + '%"></div></div>').join('') + '</div>';
  }
  h += homeLibHtml();
  h += discoverHtml();
  p.innerHTML = h;
  if (HERO.list.length) showHero(HERO.i, true);
}
function showHero(i, first) {
  const hero = $('#hero'); if (!hero) return;
  HERO.i = i;
  const g = HERO.list[i];
  stopTrailers();
  const a = art(g), stage = $('.stage', hero);
  const auto = S.settings.autoplay && S.settings.anim !== 'off';
  let rot = 14;
  if (a.loop) {
    // Startseite: stummer Gameplay-Loop ohne Text (Infos stehen links)
    stage.classList.remove('tl-host');
    stage.innerHTML = '<div class="hv-wrap"><video class="hv" muted loop playsinline preload="auto" poster="' + esc(a.hero) + '" src="' + esc(a.loop) + '"></video></div>';
    const v = $('video', stage); v.muted = true;
    if (auto) v.play().catch(() => { });
    v.onerror = () => { const tr = new Trailer(stage, a.scenes.filter(s => !s.end), { captions: false, controls: false, loop: true, autoplay: auto, game: g }); TRAILERS.push(tr); };
    rot = 16;
  } else {
    const tr = new Trailer(stage, a.scenes.filter(s => !s.end), { captions: false, controls: false, loop: true, autoplay: auto, game: g });
    TRAILERS.push(tr); rot = Math.min(18, tr.total);
  }
  const chip = RUN[g.id] ? 'Läuft gerade' : g.transient ? 'Neu für dich' : g.lastPlayed ? 'Zuletzt gespielt' : 'In deiner Bibliothek';
  $('.hc', hero).innerHTML =
    '<div class="chips"><span class="chip acc">' + chip + '</span>' + (isBeta(g.id) ? '<span class="chip beta">Beta</span>' : '') + (g.genre ? '<span class="chip">' + esc(g.genre) + '</span>' : '') + '</div>' +
    '<h1 class="split">' + splitTitle(g.name) + '</h1>' + (g.tagline ? '<div class="tagl">' + esc(g.tagline) + '</div>' : '') +
    '<div class="desc">' + esc(g.desc || '') + '</div>' +
    '<div class="acts"><button class="btn btn-play' + (g.transient ? ' catbtn' : '') + '" data-play="' + esc(g.id) + '"></button>' +
    '<button class="btn btn-ghost" data-trailer="' + esc(g.id) + '">' + icon('film') + 'Trailer ansehen</button>' +
    (g.transient ? '' : '<button class="btn btn-ghost btn-icon' + (g.fav ? ' on' : '') + '" data-fav="' + esc(g.id) + '" title="Favorit">' + icon('heart') + '</button>') + '</div>';
  hero.classList.remove('swap'); void hero.offsetWidth; if (!first) hero.classList.add('swap');
  $$('.pick', hero).forEach((b, k) => { b.classList.toggle('on', k === i); b.style.setProperty('--rot', rot + 's'); const bar = $('i', b); bar.style.animation = 'none'; void bar.offsetWidth; bar.style.animation = ''; });
  updateRunUI();
  scheduleHero(rot * 1000);
}
function scheduleHero(ms) {
  clearTimeout(HERO.timer);
  if (HERO.list.length < 2 || !S.settings.autoplay || S.settings.anim === 'off') return;
  HERO.left = ms; HERO.started = performance.now();
  HERO.timer = setTimeout(() => showHero((HERO.i + 1) % HERO.list.length), ms);
}

/* ================= Bibliothek ================= */
function renderLibrary(p) {
  let gs = sortedGames();
  const q = Q.trim().toLowerCase();
  if (q) gs = gs.filter(g => (g.name + ' ' + (g.genre || '') + ' ' + (g.tags || []).join(' ')).toLowerCase().indexOf(q) >= 0);
  if (showFav) gs = gs.filter(g => g.fav);
  let h = topbarHtml('Bibliothek');
  h = h.replace('<div class="grow"></div>', '<div class="grow"></div>' +
    '<div class="seg" id="favSeg"><button data-fv="0" class="' + (showFav ? '' : 'on') + '">Alle</button><button data-fv="1" class="' + (showFav ? 'on' : '') + '">Favoriten</button></div>' +
    '<select class="inp" id="sortSel" style="width:190px;height:38px">' + [['recent', 'Zuletzt gespielt'], ['name', 'Name A–Z'], ['time', 'Meiste Spielzeit'], ['added', 'Neu hinzugefügt']].map(o => '<option value="' + o[0] + '"' + (S.settings.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select>' +
    '<div class="seg" id="viewSeg"><button data-vw="grid" class="' + (S.settings.view !== 'list' ? 'on' : '') + '" title="Kacheln">' + icon('grid') + '</button><button data-vw="list" class="' + (S.settings.view === 'list' ? 'on' : '') + '" title="Liste">' + icon('stats') + '</button></div>');
  if (!S.games.length) { p.innerHTML = h + '<div style="height:10px"></div>' + emptyLibHtml(); return; }
  h += '<div class="sec-h" style="padding-top:8px"><span class="cnt">' + gs.length + ' von ' + S.games.length + ' ' + (S.games.length === 1 ? 'Spiel' : 'Spielen') + (q ? ' · Suche: „' + esc(Q.trim()) + '“' : '') + '</span></div>';
  if (!gs.length && (q || showFav)) h += '<div class="empty"><b>Nichts gefunden</b>Probier einen anderen Suchbegriff.</div>';
  else if (S.settings.view === 'list') h += '<div class="list">' + gs.map(rowHtml).join('') + '</div><div style="padding:16px 32px"><button class="btn btn-ghost" data-add="1">' + icon('plus') + 'Spiel hinzufügen</button></div>';
  else h += '<div class="grid">' + gs.map(tileHtml).join('') + (q || showFav ? '' : addTileHtml(gs.length)) + '</div>';
  p.innerHTML = h;
  $$('#viewSeg .ic').forEach(i => { i.style.width = '16px'; i.style.height = '16px'; });
}

/* ================= Downloads ================= */
function renderDownloads(p) {
  let h = '<div class="topbar"><div class="h1">Downloads</div><div class="grow"></div><button class="btn btn-ghost btn-sm" data-add="1">' + icon('plus') + 'Spiele hinzufügen</button></div><div class="dls">';
  const c = DL.cur;
  if (c) {
    const b = catalog(c.id);
    h += '<div class="dcur rv" id="dlcur" data-phase="' + c.phase + '"><div class="dimg"><img alt="" src="assets/games/' + esc(b.folder) + '/' + esc(b.poster || b.scenes[0].img) + '.jpg" onerror="this.remove()"></div>' +
      '<div class="dbody"><div class="dtop"><div><span class="dph"></span><b>' + esc(b.name) + '</b></div><span class="dpct"></span></div>' +
      '<div class="dbar"><i></i></div><div class="dbot"><span class="dinfo"></span><div class="dbtns">' +
      '<button class="btn btn-ghost btn-sm" data-dlpause="1">' + icon(c.paused ? 'play' : 'pause') + (c.paused ? 'Fortsetzen' : 'Pausieren') + '</button>' +
      '<button class="btn btn-ghost btn-sm btn-danger" data-dlcancel="' + esc(c.id) + '">' + icon('x') + 'Abbrechen</button></div></div></div></div>';
  } else {
    h += '<div class="dnone rv"><span class="dn-ic">' + icon('download') + '</span><div><b>Gerade wird nichts heruntergeladen</b><span>Neue Spiele holst du dir über „Spiele hinzufügen“.</span></div></div>';
  }
  if (DL.q.length) h += '<div class="sec-h rv"><h2>Warteschlange</h2><span class="cnt">' + DL.q.length + '</span></div><div class="list">' + DL.q.map((id, i) => {
    const b = catalog(id), g = catGame(id), s = SCAN[id];
    return '<div class="row rv" style="--i:' + i + '">' + coverImg(g, 'hero') + '<div class="t"><b>' + esc(b.name) + '</b><span>' + (s && s.size ? fmtSize(s.size) : '') + ' · wartet</span></div><button class="btn btn-ghost btn-sm" data-dlcancel="' + esc(id) + '">' + icon('x') + 'Entfernen</button></div>';
  }).join('') + '</div>';
  const inst = BUILTIN_GAMES.filter(b => SCAN[b.id] && SCAN[b.id].inst);
  h += '<div class="sec-h rv"><h2>Installiert</h2><span class="cnt">' + inst.length + ' ' + (inst.length === 1 ? 'Spiel' : 'Spiele') + ' auf diesem PC</span></div>';
  if (inst.length) h += '<div class="list">' + inst.map((b, i) => {
    const g = catGame(b.id), s = SCAN[b.id], st = gstate(g), fresh = DL.done.find(d => d.id === b.id);
    return '<div class="row rv" style="--i:' + i + '" data-tile="' + esc(b.id) + '">' + coverImg(g, 'hero') + '<div class="t"><b>' + esc(b.name) + (st === 'update' ? ' <span class="badge upd">' + icon('refresh') + 'Update</span>' : '') + (fresh ? ' <span class="badge new">Neu</span>' : '') + '</b><span>' + fmtSize(s.instSize || s.size) + (fresh ? ' · installiert ' + esc(fmtAgo(fresh.at).toLowerCase()) : s.date ? ' · installiert am ' + esc(fmtDate(Date.parse(s.date))) : '') + '</span></div>' +
      (st === 'update' ? '<button class="btn btn-ghost btn-sm" data-update="' + esc(b.id) + '">' + icon('refresh') + 'Aktualisieren</button>' : '') +
      '<button class="btn btn-ghost btn-sm btn-icon" data-folder="' + esc(b.id) + '" title="Ordner öffnen">' + icon('folder') + '</button>' +
      '<button class="btn btn-ghost btn-sm btn-icon btn-danger" data-uninst="' + esc(b.id) + '" title="Deinstallieren">' + icon('trash') + '</button>' +
      '<button class="playbtn" data-play="' + esc(b.id) + '"></button></div>';
  }).join('') + '</div>';
  else h += '<div class="empty rv"><b>Noch nichts installiert</b>Wenn ein Download fertig ist, taucht das Spiel hier auf.</div>';
  h += '<div class="sec-h rv"><h2>Speicherort</h2></div><div class="dloc rv">' + icon('hdd') + '<div><b>' + esc(installRoot()) + '</b><span>Hier landen heruntergeladene Spiele.</span></div>' +
    '<button class="btn btn-ghost btn-sm" data-opendir="1">' + icon('folder') + 'Öffnen</button><button class="btn btn-ghost btn-sm" data-pickdir="1">' + icon('edit') + 'Ändern</button></div>';
  h += '</div>';
  p.innerHTML = h;
}

/* ================= Spiel-Seite ================= */
function gameSideHtml(g) {
  const b = builtin(g), s = SCAN[g.id], st = gstate(g);
  let h = '<div class="d-card"><button class="btn btn-play' + (g.transient ? ' catbtn' : '') + '" data-play="' + esc(g.id) + '"></button>';
  if (st === 'update' && !g.transient && !tokLocked(g.id)) h += '<button class="btn btn-ghost upd-btn" data-playold="' + esc(g.id) + '">' + icon('play') + 'Ohne Update spielen</button>';
  if (!g.transient) h += '<div class="d-acts"><button class="btn btn-icon' + (g.fav ? ' on' : '') + '" data-fav="' + esc(g.id) + '" title="Favorit">' + icon('heart') + '</button>' +
    (b ? (s && s.inst ? '<button class="btn btn-icon" data-folder="' + esc(g.id) + '" title="Ordner öffnen">' + icon('folder') + '</button>' : '') : '<button class="btn btn-icon" data-folder="' + esc(g.id) + '" title="Ordner öffnen">' + icon('folder') + '</button>') +
    '<button class="btn btn-icon" data-edit="' + esc(g.id) + '" title="Bearbeiten">' + icon('edit') + '</button>' +
    (b && s && s.inst ? '<button class="btn btn-icon btn-danger" data-uninst="' + esc(g.id) + '" title="Deinstallieren">' + icon('trash') + '</button>' : '') +
    '<button class="btn btn-icon btn-danger" data-remove="' + esc(g.id) + '" title="Aus Bibliothek entfernen">' + icon('x') + '</button></div>';
  h += '</div>';
  if (tokLocked(g.id)) h += tokSideHtml(g.id);
  if (!g.transient) h += '<div class="d-card stats">' +
    '<div class="stat"><span>' + icon('clock') + 'Spielzeit</span><b>' + esc(fmtPlay(g.playSecs, true)) + '</b></div>' +
    '<div class="stat"><span>' + icon('bolt') + 'Starts</span><b>' + (g.launches || 0) + '</b></div>' +
    '<div class="stat"><span>' + icon('play') + 'Zuletzt</span><b style="font-size:14px">' + esc(fmtAgo(g.lastPlayed)) + '</b></div>' +
    '<div class="stat"><span>' + icon('plus') + 'Seit</span><b style="font-size:14px">' + esc(fmtDate(g.added)) + '</b></div></div>';
  if (b && isSoon(g.id)) h += '<div class="d-card inst"><div class="irow">' + icon('clock') + '<div><b>Bald verfügbar</b><span>Die Beta ist noch in Arbeit.</span></div></div></div>';
  else if (b) h += '<div class="d-card inst"><div class="irow">' + icon('hdd') + '<div><b>' + (s && s.inst ? 'Installiert' : 'Nicht installiert') + '</b><span>' + (s && s.inst ? fmtSize(s.instSize || s.size) + ' auf diesem PC' + (st === 'update' && updSize(s) != null ? ' · Update: ' + fmtSize(updSize(s)) : '') : 'Download: ' + fmtSize(s && s.size)) + '</span></div></div></div>';
  const alts = altList(g);
  if (alts.length) h += '<div class="d-card"><h3 style="font-size:14px;font-weight:800">Weitere Startoptionen</h3>' + alts.map((x, i) => '<button class="alt" data-alt="' + i + '">' + icon('play') + '<b>' + esc(x.label) + '</b></button>').join('') + '</div>';
  const path = exePath(g);
  if (path) h += '<div class="path">' + esc(path) + '</div>';
  return h;
}
function renderGame(p) {
  const g = gameById(page.id) || catGame(page.id);
  if (!g) { page = { name: 'library' }; return renderLibrary(p); }
  const a = art(g);
  let h = '<div class="detail"><button class="back" data-back="1">' + icon('chevL') + 'Zurück</button>' +
    '<div class="d-grid"><div><div class="player" id="player"></div>' +
    '<div class="d-head"><div class="d-title">' + esc(g.name) + (isBeta(g.id) ? '<span class="badge beta">Beta</span>' : '') + '</div>' + (g.tagline ? '<div class="d-tag">' + esc(g.tagline) + '</div>' : '') +
    '<div class="tags">' + [g.genre].concat(g.tags || []).filter(Boolean).map(t => '<span class="tag">' + esc(t) + '</span>').join('') + '</div></div>';
  if (g.desc) h += '<div class="d-sec rv"><h3>Über das Spiel</h3><p>' + esc(g.desc) + '</p></div>';
  if (a.shots.length) h += '<div class="d-sec rv"><h3>Bilder</h3><div class="shots">' + a.shots.map(s => '<button data-shot="' + esc(s) + '"><img alt="" loading="lazy" src="' + esc(s) + '" onerror="this.parentNode.remove()"></button>').join('') + '</div></div>';
  h += '</div><div class="d-side" id="dside">' + gameSideHtml(g) + '</div></div></div>';
  p.innerHTML = h;
  const pl = $('#player');
  if (VT_COVER === g.id) pl.style.viewTransitionName = 'gcover';
  mountTrailer(pl, g, { autoplay: S.settings.autoplay && S.settings.anim !== 'off', muted: true, onExpand: t => theater(g, t) });
}

/* Trailer gross ansehen (mit Ton) */
function theater(g, t) {
  TRAILERS.forEach(x => x.pause());
  const th = $('#theater');
  th.classList.remove('hidden');
  th.innerHTML = '<div class="tl-wrap"></div><button class="x" aria-label="Schließen">' + icon('x') + '</button>';
  const wrap = $('.tl-wrap', th);
  if (S) { plusOf().day.trailer++; save(); checkQuests(); }
  const a = art(g);
  let tr;
  if (a.trailer) {
    tr = new VPlayer(wrap, { src: a.trailer, poster: a.hero, autoplay: true, muted: false, start: t || 0, onError: () => { tr = new Trailer(wrap, a.scenes, { captions: true, controls: true, loop: false, bars: true, autoplay: true, start: 0, game: g }); th._tr = tr; } });
  } else tr = new Trailer(wrap, a.scenes, { captions: true, controls: true, loop: false, bars: true, autoplay: true, start: t || 0, game: g });
  th._tr = tr;
  $('.x', th).onclick = closeTheater;
}
function shotView(src) {
  const th = $('#theater');
  th.classList.remove('hidden');
  th.innerHTML = '<img alt="" src="' + esc(src) + '"><button class="x" aria-label="Schließen">' + icon('x') + '</button>';
  $('.x', th).onclick = closeTheater;
  th.onclick = e => { if (e.target === th) closeTheater(); };
}
function closeTheater() {
  const th = $('#theater');
  if (th._tr) { th._tr.destroy(); th._tr = null; }
  th.classList.add('hidden'); th.innerHTML = ''; th.onclick = null;
}

/* ================= Statistik ================= */
function renderStats(p) {
  const gs = sortedGames('time');
  const total = gs.reduce((a, g) => a + (g.playSecs || 0), 0), launches = gs.reduce((a, g) => a + (g.launches || 0), 0);
  const top = gs[0] && gs[0].playSecs ? gs[0] : null;
  let h = '<div class="topbar"><div class="h1">Statistik</div></div><div class="kpis">' +
    [['clock', 'Gesamte Spielzeit', total, 'play'], ['bolt', 'Spiele gestartet', launches, 'num'], ['grid', 'Spiele', S.games.length, 'num'], ['trophy', 'Meistgespielt', top ? top.name : '–', 'text']]
      .map((k, i) => '<div class="kpi rv" style="--i:' + i + '"><span>' + icon(k[0]) + esc(k[1]) + '</span><b' + (i === 3 ? ' style="font-size:22px"' : '') + (k[3] !== 'text' ? ' data-count="' + k[2] + '" data-kind="' + k[3] + '"' : '') + '>' + esc(k[3] === 'text' ? k[2] : '0') + '</b></div>').join('') + '</div>';
  const max = Math.max(1, ...gs.map(g => g.playSecs || 0));
  h += '<div class="sec-h rv"><h2>Spielzeit pro Spiel</h2></div><div class="bars rv">' + (gs.length ? gs.map(g =>
    '<div class="bar-row"><b>' + esc(g.name) + '</b><div class="track"><i data-w="' + ((g.playSecs || 0) / max * 100).toFixed(1) + '"></i></div><span>' + esc(fmtPlay(g.playSecs, true)) + '</span></div>').join('') : '<span style="color:var(--muted)">Noch keine Spiele</span>') + '</div>';
  const rec = sortedGames('recent').filter(g => g.lastPlayed);
  h += '<div class="sec-h rv"><h2>Verlauf</h2></div>' + (rec.length ? '<div class="list">' + rec.map(rowHtml).join('') + '</div>' : '<div class="empty rv"><b>Noch kein Verlauf</b>Starte ein Spiel über den Launcher, dann wird hier die Spielzeit gemessen.</div>');
  p.innerHTML = h;
  requestAnimationFrame(() => requestAnimationFrame(() => $$('.track i', p).forEach(i => { i.style.width = Math.max(1.5, +i.dataset.w) + '%'; })));
}

/* ================= Einstellungen ================= */
function miniHtml(t) {
  const light = !!t.light, ink = light ? '#0f1a24' : '#eef6fb';
  const s1 = mixHex(t.bg, ink, .05), s2 = mixHex(t.bg, ink, .12), s3 = mixHex(t.bg, ink, .2);
  return '<div class="mini" style="background:' + t.bg + '"><div class="ms" style="background:' + s1 + '"><i style="background:' + t.acc + '"></i><i style="background:' + s3 + '"></i><i style="background:' + s3 + '"></i></div>' +
    '<div class="mm"><div class="mh" style="background:' + mixHex(t.acc2, t.bg, .35) + '"><i style="background:' + t.acc + '"></i></div><div class="mt"><i style="background:' + s2 + '"></i><i style="background:' + s2 + '"></i><i style="background:' + s2 + '"></i></div></div></div>';
}
function seg(key, opts) {
  return '<div class="seg" data-seg="' + key + '">' + opts.map(o => '<button data-v="' + esc(o[0]) + '" class="' + (String(S.settings[key]) === String(o[0]) ? 'on' : '') + '">' + esc(o[1]) + '</button>').join('') + '</div>';
}
function tog(key) { return '<button class="tog' + (S.settings[key] ? ' on' : '') + '" data-tog="' + key + '" aria-label="An/Aus"></button>'; }
function opt(title, sub, ctrl) { return '<div class="opt"><div><b>' + title + '</b><span>' + sub + '</span></div>' + ctrl + '</div>'; }

function renderSettings(p) {
  const st = S.settings;
  let h = '<div class="topbar"><div class="h1">Einstellungen</div><div class="grow"></div><span style="color:var(--muted);font-size:13px">Alles wird sofort übernommen und gespeichert.</span></div><div class="set">';
  // Konto
  h += '<div class="set-card rv" style="--i:0" id="accCard"><h3>' + icon('user') + 'Dein Konto</h3><p class="sub">Jeder, der den Launcher benutzt, hat sein eigenes Konto mit eigener Bibliothek.</p>' +
    '<div class="acc-row">' + avatarHtml(S, 'xl') + '<div class="acc-f"><label class="field"><span>Name</span><input class="inp" data-acc="name" maxlength="24" value="' + esc(S.name) + '" spellcheck="false"></label>' +
    '<div class="field"><span>Farbe</span><div class="colors">' + AVATAR_COLORS.map(c => '<button style="background:' + c + '" data-acolor="' + c + '" class="' + (S.color === c ? 'on' : '') + '"></button>').join('') + '</div></div></div></div>' +
    '<div class="opts" style="margin-top:12px">' +
    opt('Passwort', S.pw ? 'Dein Konto ist mit einem Passwort geschützt.' : 'Ohne Passwort kann jeder an diesem PC dein Konto öffnen.', '<button class="btn btn-ghost btn-sm" data-setpw="1">' + icon('lock') + (S.pw ? 'Ändern' : 'Festlegen') + '</button>') +
    opt('Angemeldet bleiben', 'Beim nächsten Start direkt in dein Konto', '<button class="tog' + (S.remember ? ' on' : '') + '" data-accrem="1" aria-label="An/Aus"></button>') +
    '</div><div class="acc-btns"><button class="btn btn-ghost btn-sm" data-pm="switch">' + icon('users') + 'Konto wechseln</button><button class="btn btn-ghost btn-sm" data-pm="logout">' + icon('logout') + 'Abmelden</button><div class="grow"></div><button class="btn btn-ghost btn-sm btn-danger" data-delacc="1">' + icon('trash') + 'Konto löschen</button></div></div>';
  h += '<div class="set-card rv" style="--i:1"><h3>' + icon('dice') + 'Fertige Looks</h3><p class="sub">Ein Klick ändert Farben, Kacheln, Schrift und Hintergrund zusammen.</p><div class="themes looks">' +
    LOOKS.map(l => '<button class="th' + (lookOn(l) ? ' on' : '') + '" data-look="' + l.id + '">' + miniHtml(THEMES.find(t => t.id === l.set.theme)) + '<b>' + esc(l.name) + icon('check') + '</b><span>' + esc(l.sub) + '</span></button>').join('') +
    '<button class="th rnd-look" data-look="zufall"><div class="mini">' + icon('dice') + '</div><b>Überrasch mich</b><span>Jedes Mal was Neues</span></button></div></div>';
  h += '<div class="set-card rv" style="--i:1"><h3>' + icon('sparkle') + 'Farbthema</h3><p class="sub">' + THEMES.length + ' Designs – oder misch dir deine eigenen Farben.</p><div class="themes">' +
    THEMES.map(t => { const tt = t.custom ? Object.assign({}, t, st.custom, { light: lum(st.custom.bg) > .4 }) : t; return '<button class="th' + (st.theme === t.id ? ' on' : '') + '" data-theme="' + t.id + '">' + miniHtml(tt) + '<b>' + esc(t.name) + icon('check') + '</b></button>'; }).join('') + '</div>';
  if (st.theme === 'eigen') h += '<div class="custom-cols">' + [['bg', 'Hintergrund'], ['acc', 'Hauptfarbe'], ['acc2', 'Zweite Farbe']].map(c => '<label><input type="color" data-col="' + c[0] + '" value="' + esc(st.custom[c[0]]) + '">' + c[1] + '</label>').join('') + '</div>';
  h += '</div>';
  h += '<div class="set-card rv" style="--i:2"><h3>' + icon('grid') + 'Kachel-Stil</h3><p class="sub">So sehen die Spiele in der Bibliothek aus.</p><div class="styles">' +
    TILE_STYLES.map(s => '<button class="sty' + (st.tile === s.id ? ' on' : '') + '" data-tile-style="' + s.id + '"><div class="pv pv-' + s.id + '"><i></i><i></i></div><b>' + esc(s.name) + '</b><span>' + esc(s.sub) + '</span></button>').join('') + '</div></div>';
  h += '<div class="set-card rv" style="--i:3"><h3>' + icon('edit') + 'Aussehen</h3><p class="sub">Größen, Ecken, Schrift und Effekte.</p><div class="opts">' +
    opt('Kachelgröße', 'Wie groß die Cover sind', seg('tileSize', [[0, 'S'], [1, 'M'], [2, 'L'], [3, 'XL']])) +
    opt('Ecken', 'Von kantig bis ganz rund', seg('radius', [[0, 'Kantig'], [1, 'Leicht'], [2, 'Rund'], [3, 'Extra']])) +
    opt('Schriftart', 'Für den ganzen Launcher', '<select class="inp" data-sel="font" style="width:170px;height:38px">' + FONTS.map(f => '<option value="' + f.id + '"' + (st.font === f.id ? ' selected' : '') + '>' + f.name + '</option>').join('') + '</select>') +
    opt('Leuchten', 'Glow um Buttons und Rahmen', '<input type="range" min="0" max="100" step="1" data-range="glow" value="' + st.glow + '" style="--p:' + st.glow + '%">') +
    opt('Hintergrund-Effekt', 'Bewegter Hintergrund', '<select class="inp" data-sel="bgfx" style="width:170px;height:38px">' + BG_EFFECTS.map(f => '<option value="' + f.id + '"' + (st.bgfx === f.id ? ' selected' : '') + '>' + f.name + '</option>').join('') + '</select>') +
    opt('Eigenes Hintergrundbild', st.bgimg ? 'Dein Bild ist hinter dem ganzen Launcher' : 'Such dir ein Bild von deinem PC aus', '<div class="bgbtns">' + (st.bgimg ? '<button class="btn btn-ghost btn-sm btn-icon btn-danger" data-bgdel="1" title="Bild entfernen">' + icon('trash') + '</button>' : '') + '<button class="btn btn-ghost btn-sm" data-bgpick="1">' + icon('image') + (st.bgimg ? 'Ändern' : 'Auswählen') + '</button></div>') +
    (st.bgimg ? opt('Bild abdunkeln', 'Damit man alles gut lesen kann', '<input type="range" min="0" max="95" step="1" data-range="bgdim" value="' + st.bgdim + '" style="--p:' + st.bgdim + '%">') : '') +
    opt('Seitenleiste', 'Breit mit Text oder nur Icons', seg('sidebar', [['wide', 'Breit'], ['compact', 'Kompakt']])) +
    opt('Saison-Events 🎄', 'Jedes Jahr im Dezember: Schnee, Lichterkette und Weihnachtsbäume', tog('season')) +
    '</div></div>';
  h += '<div class="set-card rv" style="--i:4"><h3>' + icon('film') + 'Animationen und Trailer</h3><p class="sub">Für schwächere PCs kannst du hier runterschalten.</p><div class="opts">' +
    opt('Animationen', 'Übergänge, Hover und Effekte', seg('anim', [['full', 'Voll'], ['low', 'Reduziert'], ['off', 'Aus']])) +
    opt('3D-Kippen', 'Kacheln kippen mit der Maus', tog('tilt')) +
    opt('Trailer automatisch abspielen', 'Auf der Startseite und der Spiel-Seite (stumm)', tog('autoplay')) +
    '</div></div>';
  h += '<div class="set-card rv" style="--i:5"><h3>' + icon('play') + 'Beim Spielstart</h3><p class="sub">Was der Launcher macht, während du spielst.</p><div class="opts">' +
    opt('Launcher minimieren', 'Fenster geht in die Taskleiste', tog('minimize')) +
    opt('Danach wieder öffnen', 'Wenn du das Spiel beendest', tog('restore')) +
    '</div></div>';
  h += '<div class="set-card rv" style="--i:6"><h3>' + icon('download') + 'Downloads</h3><p class="sub">Wo heruntergeladene Spiele gespeichert werden.</p><div class="dloc">' + icon('hdd') + '<div><b>' + esc(installRoot()) + '</b><span>' + (ROOT.installDir ? 'Eigener Ordner. Schon installierte Spiele bleiben im alten Ordner.' : 'Standard: neben dem Launcher') + '</span></div>' +
    '<button class="btn btn-ghost btn-sm" data-opendir="1">' + icon('folder') + 'Öffnen</button><button class="btn btn-ghost btn-sm" data-pickdir="1">' + icon('edit') + 'Ändern</button>' + (ROOT.installDir ? '<button class="btn btn-ghost btn-sm" data-resetdir="1">' + icon('replay') + 'Standard</button>' : '') + '</div></div>';
  h += '<div class="set-card share-card rv" style="--i:7"><h3>' + icon('share') + 'Launcher teilen</h3><p class="sub">Erstellt eine ZIP-Datei auf deinem Desktop: Launcher + alle Spiele zum Herunterladen – aber ohne deine Konten, Spielzeiten und installierten Spiele. Wer sie bekommt, muss sich beim ersten Start ein Konto erstellen.</p>' +
    '<div class="share-row"><button class="btn btn-play" data-share="1" style="text-transform:none;letter-spacing:.02em">' + icon('share') + 'ZIP für Freunde erstellen</button><div class="share-prog" id="shareProg"><div class="dbar"><i></i></div><span></span></div></div></div>';
  h += '<div class="set-card rv" style="--i:8"><div class="about"><span class="logo-mark" data-logo></span><div style="flex:1"><b>' + esc(APP_NAME.toUpperCase()) + '</b><span>Version ' + esc(VERSION) + ' · Dein eigener Spiele-Launcher</span></div>' +
    (UPD_URL ? '<button class="btn btn-ghost btn-sm" data-chkupd="1">' + icon('refresh') + 'Nach Updates suchen</button>' : '') +
    '<button class="btn btn-ghost btn-sm" data-report="1">' + icon('upload') + 'Problem melden</button>' +
    '<button class="btn btn-ghost btn-sm" data-opendata="1">' + icon('folder') + 'Daten-Ordner</button><button class="btn btn-ghost btn-sm btn-danger" data-reset="1">' + icon('replay') + 'Design zurücksetzen</button></div></div>';
  h += '</div>';
  p.innerHTML = h;
  fillLogos(p);
  paintShare();
}
function paintShare() {
  const el = $('#shareProg'); if (!el) return;
  el.classList.toggle('on', !!SHARE);
  const btn = $('[data-share]'); if (btn) btn.disabled = !!SHARE;
  if (SHARE) { const pc = SHARE.total ? SHARE.done / SHARE.total * 100 : 0; $('i', el).style.width = pc + '%'; $('span', el).textContent = 'ZIP wird erstellt … ' + Math.floor(pc) + ' %'; }
}
function setSetting(k, v) {
  S.settings[k] = v;
  applySettings(); save(); checkAch();
  if (page.name === 'settings') render(true); else renderSidebar();
}

/* ================= Dialoge ================= */
function modal(html, mount, cls) {
  const root = $('#modal-root');
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = '<div class="modal ' + (cls || '') + '">' + html + '</div>';
  root.appendChild(bg);
  const close = () => { if (bg.classList.contains('out')) return; bg.classList.add('out'); setTimeout(() => bg.remove(), 260); };
  bg._close = close;
  bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
  $$('[data-close]', bg).forEach(b => b.onclick = close);
  if (mount) mount(bg, close);
  updateRunUI();
  return close;
}
function closeModals() { $$('.modal-bg').forEach(m => m._close ? m._close() : m.remove()); }
function confirmBox(title, text, okText, onOk) {
  modal('<div class="m-head"><h2>' + esc(title) + '</h2><button data-close>' + icon('x') + '</button></div>' +
    '<div style="padding:8px 24px 18px;color:var(--muted)">' + esc(text) + '</div>' +
    '<div class="m-foot"><button class="btn btn-ghost" data-close>Abbrechen</button><button class="btn btn-play" data-ok style="text-transform:none;letter-spacing:.02em">' + esc(okText) + '</button></div>',
  (bg, close) => { $('[data-ok]', bg).onclick = () => { close(); onOk(); }; }, 'small');
}
/* Grosse Beta-Warnung vor dem Download. Nur "Ja, herunterladen" startet die Installation. */
function betaAsk(b, onYes) {
  modal('<div class="bw">' +
    '<button class="bw-x" data-close aria-label="Schließen">' + icon('x') + '</button>' +
    '<div class="bw-sign">' + icon('warn') + '</div>' +
    '<div class="bw-game"><span class="badge beta">Beta</span><b>' + esc(b.name) + '</b></div>' +
    '<h2 class="bw-h">Das ist erst die Beta.</h2>' +
    '<p class="bw-t">Möchtest du sie wirklich herunterladen? Es könnten Fehler auftreten.</p>' +
    '<div class="bw-acts"><button class="btn btn-ghost" data-close data-betano>Abbrechen</button>' +
    '<button class="btn btn-play" data-betayes>' + icon('download') + 'Ja, herunterladen</button></div></div>',
  (bg, close) => { $('[data-betayes]', bg).onclick = () => { close(); onYes(); }; }, 'beta-modal');
  if (TEST) host.send({ t: 'log', msg: 'betaAsk ' + b.id });
}

/* Katalog: alle Spiele, die es gerade gibt */
function openCatalog() {
  const html = '<div class="m-head"><div style="flex:1"><h2>Spiele hinzufügen</h2><div class="m-sub">Alle Spiele, die es gerade gibt. Hinzufügen = in deine Bibliothek + herunterladen.</div></div>' + tokPill('<span data-tokhave>' + tokOf().have + '</span>') + '<button data-close>' + icon('x') + '</button></div>' +
    '<div class="cat">' + BUILTIN_GAMES.map((b, i) => {
      const g = catGame(b.id), a = art(g), s = SCAN[b.id];
      return '<div class="ccat" style="--i:' + i + ';--gc:' + esc(b.color) + '"><div class="cov cc-cov">' + coverImg(g, 'cover') + '<div class="shade"></div><div class="ct ' + esc(a.coverStyle || '') + '"><b>' + esc(b.name) + '</b></div><div class="badges" data-badges="' + esc(b.id) + '"></div></div>' +
        '<div class="cc-b"><div class="cc-t"><b>' + esc(b.name) + '</b><span>' + esc(b.genre) + ' · ' + (s && s.size ? fmtSize(s.size) : '…') + '</span></div><p>' + esc(b.tagline) + '</p>' +
        '<div class="cc-tags">' + b.tags.slice(0, 3).map(t => '<span class="tag">' + esc(t) + '</span>').join('') + '</div>' +
        '<div class="cc-acts"><button class="btn btn-play catbtn" data-play="' + esc(b.id) + '"></button><button class="btn btn-ghost btn-icon" data-catinfo="' + esc(b.id) + '" title="Mehr ansehen">' + icon('chevR') + '</button></div></div></div>';
    }).join('') + '</div>' +
    '<div class="m-foot cat-foot"><button class="own" data-own="1">' + icon('folder') + '<div><b>Eigenes Spiel hinzufügen</b><span>Ein anderes Spiel auf deinem PC – einfach die Exe auswählen.</span></div>' + icon('chevR') + '</button></div>';
  modal(html, null, 'wide');
}

const GAME_COLORS = ['#e23b3b', '#f97316', '#f5c542', '#84cc16', '#22c55e', '#14b8a6', '#22d3ee', '#3b82f6', '#6366f1', '#a855f7', '#ec4899', '#94a3b8'];
function editGame(g) {
  const isNew = !g;
  const isCat = !!(g && builtin(g));
  const d = g ? JSON.parse(JSON.stringify(g)) : { id: uid(), name: '', path: '', args: '', genre: '', tagline: '', desc: '', tags: [], color: GAME_COLORS[Math.floor(Math.random() * GAME_COLORS.length)], icon: null, cover: null, hero: null };
  const html = '<div class="m-head"><h2>' + (isNew ? 'Eigenes Spiel hinzufügen' : 'Spiel bearbeiten') + '</h2><button data-close>' + icon('x') + '</button></div>' +
    '<div class="m-body"><div class="cov-edit"><div class="cov" id="ecov"></div>' +
    '<button class="btn btn-ghost btn-sm" id="ecovBtn">' + icon('edit') + 'Cover wählen</button>' +
    '<button class="btn btn-ghost btn-sm" id="eheroBtn">' + icon('film') + 'Banner wählen</button>' +
    '<button class="btn btn-ghost btn-sm" id="ecovDel" style="font-weight:600;color:var(--muted)">Eigene Bilder entfernen</button>' +
    '<div class="field" style="margin-top:6px"><span>Farbe</span><div class="colors" id="ecols"></div></div></div>' +
    '<div class="col">' + (isCat ? '' : '<button class="pickexe" id="epick"></button>') +
    '<label class="field"><span>Name</span><input class="inp" id="ename" maxlength="60" placeholder="Mein neues Spiel" spellcheck="false"></label>' +
    '<label class="field"><span>Kurzer Slogan</span><input class="inp" id="etag" maxlength="90" placeholder="Eine Stadt. Eine Nacht. Kein Limit."></label>' +
    '<label class="field"><span>Genre</span><input class="inp" id="egenre" maxlength="40" placeholder="Action, Horror, Rennen …"></label>' +
    '<label class="field"><span>Beschreibung</span><textarea class="inp" id="edesc" maxlength="900" placeholder="Worum geht es in deinem Spiel?"></textarea></label>' +
    '<label class="field"><span>Start-Argumente (optional)</span><input class="inp" id="eargs" maxlength="200" placeholder="z. B. --window" spellcheck="false"></label>' +
    '<div id="eerr" style="color:#f87171;font-size:13px;min-height:18px"></div></div></div>' +
    '<div class="m-foot"><button class="btn btn-ghost" data-close>Abbrechen</button><button class="btn btn-play" id="esave" style="text-transform:none;letter-spacing:.02em">' + icon('check') + (isNew ? 'Hinzufügen' : 'Speichern') + '</button></div>';
  modal(html, (bg, close) => {
    const F = id => $('#' + id, bg);
    F('ename').value = d.name; F('etag').value = d.tagline || ''; F('egenre').value = d.genre || ''; F('edesc').value = d.desc || ''; F('eargs').value = d.args || '';
    const drawCov = () => {
      const a = art(Object.assign({}, d, { name: F('ename').value || 'Neues Spiel' }));
      F('ecov').innerHTML = (d.cover ? '<img alt="" src="' + esc(d.cover) + '">' : (isCat ? '<img alt="" src="' + esc(a.cover) + '" onerror="this.src=\'' + esc(a.shots[0] || '') + '\'">' : genHtml(d))) +
        '<div class="shade"></div><div class="ct ' + esc(a.coverStyle || '') + '"><b>' + esc(F('ename').value || 'Neues Spiel') + '</b><span>' + esc(F('egenre').value || 'Spiel') + '</span></div><div class="hov">Cover ändern</div>';
      if (F('epick')) F('epick').innerHTML = '<span class="ico">' + (d.icon ? '<img alt="" src="' + esc(d.icon) + '">' : icon('folder')) + '</span><div><b>' + (d.path ? 'Exe ändern' : 'Exe auswählen') + '</b><span>' + esc(d.path || 'Klick hier und wähle die Start-Datei deines Spiels') + '</span></div>';
      F('ecols').innerHTML = GAME_COLORS.map(c => '<button style="background:' + c + '" data-c="' + c + '" class="' + (d.color === c ? 'on' : '') + '"></button>').join('');
    };
    drawCov();
    F('ename').addEventListener('input', drawCov); F('egenre').addEventListener('input', drawCov);
    F('ecols').addEventListener('click', e => { const c = e.target.dataset.c; if (c) { d.color = c; drawCov(); } });
    const pickImg = async which => {
      const r = await host.ask({ t: 'pickImage', id: d.id });
      if (r && r.url) { d[which] = r.url; drawCov(); }
    };
    F('ecov').onclick = () => pickImg('cover');
    F('ecovBtn').onclick = () => pickImg('cover');
    F('eheroBtn').onclick = () => pickImg('hero');
    F('ecovDel').onclick = () => { d.cover = null; d.hero = null; drawCov(); };
    if (F('epick')) F('epick').onclick = async () => {
      const r = await host.ask({ t: 'pickExe' });
      if (r && r.path) {
        d.path = r.path;
        if (r.icon) d.icon = r.icon;
        if (!F('ename').value.trim() && r.name) F('ename').value = r.name;
        EXIST[r.path] = true; F('eerr').textContent = ''; drawCov();
      }
    };
    F('esave').onclick = () => {
      const name = F('ename').value.trim();
      if (!isCat && !d.path) { F('eerr').textContent = 'Wähle zuerst die Exe von deinem Spiel aus.'; return; }
      if (!name) { F('eerr').textContent = 'Gib deinem Spiel einen Namen.'; F('ename').focus(); return; }
      Object.assign(d, { name, tagline: F('etag').value.trim(), genre: F('egenre').value.trim(), desc: F('edesc').value.trim(), args: F('eargs').value.trim() });
      if (isNew) { d.added = Date.now(); d.playSecs = 0; d.launches = 0; d.lastPlayed = 0; d.fav = false; S.games.push(d); }
      else Object.assign(g, d);
      save(); close(); checkPaths();
      toast(isNew ? name + ' hinzugefügt' : 'Gespeichert', isNew ? 'Dein Spiel ist jetzt in der Bibliothek.' : '', 'check');
      if (isNew) go('game', d.id); else render(true);
    };
    setTimeout(() => (isNew ? F('epick') : F('ename')).focus(), 80);
  });
}

/* Passwort festlegen / aendern */
function pwDialog() {
  const has = !!S.pw;
  modal('<div class="m-head"><h2>' + (has ? 'Passwort ändern' : 'Passwort festlegen') + '</h2><button data-close>' + icon('x') + '</button></div>' +
    '<div class="pw-body">' + (has ? '<label class="field"><span>Aktuelles Passwort</span><input class="inp" type="password" id="pw0" autocomplete="off"></label>' : '') +
    '<label class="field"><span>Neues Passwort</span><input class="inp" type="password" id="pw1" autocomplete="off" placeholder="' + (has ? 'Leer lassen = Passwort entfernen' : 'Mindestens 4 Zeichen') + '"></label>' +
    '<label class="field"><span>Nochmal eingeben</span><input class="inp" type="password" id="pw2" autocomplete="off"></label>' +
    '<div class="m-note">' + icon('lock') + 'Das Passwort wird nur verschlüsselt auf diesem PC gespeichert. Es ist ein lokales Konto, kein Online-Konto.</div>' +
    '<div id="pwerr" class="err"></div></div>' +
    '<div class="m-foot"><button class="btn btn-ghost" data-close>Abbrechen</button><button class="btn btn-play" id="pwok" style="text-transform:none;letter-spacing:.02em">' + icon('check') + 'Speichern</button></div>',
  (bg, close) => {
    const F = id => $('#' + id, bg);
    F('pwok').onclick = async () => {
      if (has && !(await checkPw(S, F('pw0').value))) { F('pwerr').textContent = 'Das aktuelle Passwort stimmt nicht.'; shake(F('pw0')); return; }
      const a = F('pw1').value, b2 = F('pw2').value;
      if (a !== b2) { F('pwerr').textContent = 'Die beiden Passwörter sind nicht gleich.'; shake(F('pw2')); return; }
      if (!a && has) { S.pw = null; save(); close(); toast('Passwort entfernt', '', 'lock'); render(true); return; }
      if (a.length < 4) { F('pwerr').textContent = 'Mindestens 4 Zeichen.'; shake(F('pw1')); return; }
      S.pw = await makePw(a); save(); close(); toast('Passwort gespeichert', 'Beim Anmelden wird jetzt danach gefragt.', 'lock'); render(true);
    };
    setTimeout(() => (F('pw0') || F('pw1')).focus(), 80);
  }, 'small');
}
function shake(el) { if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

/* ================= Konten: Passwort-Pruefung (nur lokal, gesalzener SHA-256) ================= */
async function sha(s) {
  try {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
  } catch (e) { let h = 5381; for (const c of s) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return 'x' + h.toString(16); }
}
async function makePw(pw) { const s = Math.random().toString(36).slice(2) + Date.now().toString(36); return { s, h: await sha(s + ':' + pw) }; }
async function checkPw(acc, pw) { return !acc.pw || (await sha(acc.pw.s + ':' + pw)) === acc.pw.h; }

/* ================= Anmelden / Konto erstellen ================= */
let AUTH = { mode: 'login', acc: null, color: AVATAR_COLORS[0], picks: {} };
function showAuth(mode, accId) {
  closeModals(); closeTheater(); closePMenu(); stopTrailers();
  FR.stop(); S = null;
  document.body.classList.add('authing');
  const last = ROOT.accounts.find(a => a.id === ROOT.last);
  applySettings(last ? last.settings : DEFAULT_SETTINGS);
  document.body.classList.remove('xmas');
  AUTH.mode = mode; AUTH.acc = accId || null;
  const el = $('#auth');
  el.classList.remove('hidden', 'out');
  renderAuth();
}
function authShell(inner, wide) {
  return '<div class="au-bg"><i></i><i></i><i></i></div><div class="au-grid"></div>' +
    '<div class="au-wrap' + (wide ? ' wide' : '') + '"><div class="au-logo"><span class="logo-mark" data-logo></span><div class="au-wm"><b>' + esc(APP_NAME.split(' ')[0].toUpperCase()) + '</b><span>' + esc(APP_NAME.split(' ').slice(1).join(' ') || 'Launcher') + '</span></div></div>' + inner + '</div>';
}
function renderAuth() {
  const el = $('#auth'), m = AUTH.mode;
  let h = '';
  if (m === 'welcome') {
    h = authShell('<div class="au-card au-welcome"><h1>Willkommen!</h1><p>Hier sind deine Spiele zu Hause. Erstell dir ein Konto, such dir Spiele aus und lad sie herunter.</p>' +
      '<div class="au-steps"><div><span>1</span>Konto erstellen</div><div><span>2</span>Spiele aussuchen</div><div><span>3</span>Herunterladen &amp; zocken</div></div>' +
      '<button class="btn btn-play au-go" data-au="create">Los geht’s' + icon('chevR') + '</button></div>');
  } else if (m === 'create') {
    const c = AUTH.color;
    h = authShell('<div class="au-card"><h2>Konto erstellen</h2><p class="au-sub">Dein Konto bleibt auf diesem PC. Jeder hier kann sein eigenes haben.</p>' +
      '<div class="au-av">' + avatarHtml({ name: AUTH.name || '?', color: c }, 'xl') + '</div>' +
      '<label class="field"><span>Name</span><input class="inp" id="auName" maxlength="24" placeholder="Wie heißt du?" spellcheck="false" value="' + esc(AUTH.name || '') + '"></label>' +
      '<div class="field"><span>Farbe</span><div class="colors au-cols">' + AVATAR_COLORS.map(x => '<button style="background:' + x + '" data-auc="' + x + '" class="' + (x === c ? 'on' : '') + '"></button>').join('') + '</div></div>' +
      '<label class="field"><span>Passwort <em>(freiwillig)</em></span><input class="inp" type="password" id="auPw" autocomplete="off" placeholder="Leer lassen = ohne Passwort"></label>' +
      '<label class="field au-pw2"><span>Passwort nochmal</span><input class="inp" type="password" id="auPw2" autocomplete="off"></label>' +
      '<div class="au-rem"><button class="tog on" id="auRem" aria-label="Angemeldet bleiben"></button><span>Angemeldet bleiben</span></div>' +
      '<div class="err" id="auErr"></div>' +
      '<button class="btn btn-play au-go" data-au="docreate">Konto erstellen' + icon('chevR') + '</button>' +
      (ROOT.accounts.length ? '<button class="au-link" data-au="login">' + icon('chevL') + 'Ich habe schon ein Konto</button>' : '') + '</div>');
  } else if (m === 'login') {
    h = authShell('<div class="au-card au-who"><h2>Wer spielt?</h2><p class="au-sub">Wähle dein Konto.</p><div class="au-accs">' +
      ROOT.accounts.map((a, i) => '<button class="acard" style="--i:' + i + '" data-aulogin="' + esc(a.id) + '">' + avatarHtml(a, 'xl') + '<b>' + esc(a.name) + '</b><span>' + (a.pw ? icon('lock') + 'Passwort' : (a.games.length + ' ' + (a.games.length === 1 ? 'Spiel' : 'Spiele'))) + '</span></button>').join('') +
      '<button class="acard add" style="--i:' + ROOT.accounts.length + '" data-au="create"><span class="avatar xl plus">' + icon('plus') + '</span><b>Neues Konto</b><span>Für dich oder Freunde</span></button></div></div>', true);
  } else if (m === 'pw') {
    const a = ROOT.accounts.find(x => x.id === AUTH.acc);
    h = authShell('<div class="au-card au-pwc"><div class="au-av">' + avatarHtml(a, 'xl') + '</div><h2>Hallo ' + esc(a.name) + '!</h2><p class="au-sub">Gib dein Passwort ein.</p>' +
      '<label class="field"><input class="inp" type="password" id="auPwIn" autocomplete="off" placeholder="Passwort"></label>' +
      '<div class="au-rem"><button class="tog' + (a.remember ? ' on' : '') + '" id="auRem" aria-label="Angemeldet bleiben"></button><span>Angemeldet bleiben</span></div>' +
      '<div class="err" id="auErr"></div>' +
      '<button class="btn btn-play au-go" data-au="dopw">Anmelden' + icon('chevR') + '</button>' +
      '<button class="au-link" data-au="login">' + icon('chevL') + 'Anderes Konto</button></div>');
  } else if (m === 'first') {
    h = authShell('<div class="au-card au-first"><h2>Hol dir deine ersten Spiele</h2><p class="au-sub">Wähle aus, was du haben willst. Die Spiele werden dann heruntergeladen.</p><div class="au-pick">' +
      BUILTIN_GAMES.filter(b => !scanned || canGet(b.id)).map((b, i) => '<button class="fpick' + (AUTH.picks[b.id] ? ' on' : '') + (b.cost ? ' lock' : '') + '" style="--i:' + i + ';--gc:' + esc(b.color) + '" data-aupick="' + esc(b.id) + '"><img alt="" src="assets/games/' + esc(b.folder) + '/cover.jpg"><div class="shade"></div><span class="chk">' + icon('check') + '</span><div class="ct ' + esc(b.coverStyle || '') + '"><b>' + esc(b.name) + '</b><span>' + esc(b.genre) + (b.cost ? ' · ' + b.cost + ' Tokens' : b.beta ? ' · Beta' : '') + '</span></div></button>').join('') +
      '</div><button class="btn btn-play au-go" data-au="dofirst"></button><button class="au-link" data-au="skipfirst">Überspringen – mach ich später</button></div>', true);
  }
  el.innerHTML = h;
  fillLogos(el);
  if (m === 'first') paintFirst();
  const f = $('#auName') || $('#auPwIn');
  if (f) setTimeout(() => f.focus(), 120);
}
function paintFirst() {
  const n = Object.keys(AUTH.picks).filter(k => AUTH.picks[k]).length, b = $('[data-au="dofirst"]');
  if (b) b.innerHTML = n ? icon('download') + (n === 1 ? '1 Spiel herunterladen' : n + ' Spiele herunterladen') : 'Weiter' + icon('chevR');
}
async function authAction(a, el) {
  if (a === 'create') { AUTH.mode = 'create'; AUTH.name = ''; renderAuth(); return; }
  if (a === 'login') { AUTH.mode = ROOT.accounts.length ? 'login' : 'welcome'; renderAuth(); return; }
  if (a === 'docreate') {
    const name = $('#auName').value.trim(), pw = $('#auPw').value, pw2 = $('#auPw2').value;
    const err = t => { $('#auErr').textContent = t; };
    if (!name) { err('Gib deinen Namen ein.'); shake($('#auName')); return; }
    if (ROOT.accounts.some(x => x.name.toLowerCase() === name.toLowerCase())) { err('Diesen Namen gibt es schon.'); shake($('#auName')); return; }
    if (pw && pw.length < 4) { err('Das Passwort braucht mindestens 4 Zeichen.'); shake($('#auPw')); return; }
    if (pw !== pw2) { err('Die beiden Passwörter sind nicht gleich.'); shake($('#auPw2')); return; }
    const acc = newAccount(name, AUTH.color);
    // neues Konto startet im aktuellen Look des Launchers, aber mit leerer Bibliothek
    acc.remember = $('#auRem').classList.contains('on');
    if (pw) acc.pw = await makePw(pw);
    ROOT.accounts.push(acc); ROOT.last = acc.id; save();
    AUTH.acc = acc.id; AUTH.picks = {}; BUILTIN_GAMES.forEach(b => { AUTH.picks[b.id] = !b.beta && !b.cost && (!scanned || canGet(b.id)); });  // Betas muss man selbst auswaehlen; was es noch nicht gibt, wird gar nicht angeboten
    AUTH.mode = 'first'; renderAuth();
    if (TEST) host.send({ t: 'log', msg: 'account created ' + name });
    return;
  }
  if (a === 'dopw') {
    const acc = ROOT.accounts.find(x => x.id === AUTH.acc), pw = $('#auPwIn').value;
    if (!(await checkPw(acc, pw))) { $('#auErr').textContent = 'Falsches Passwort. Versuch es nochmal.'; shake($('.au-card')); $('#auPwIn').select(); return; }
    acc.remember = $('#auRem').classList.contains('on');
    enterApp(acc);
    return;
  }
  if (a === 'dofirst' || a === 'skipfirst') {
    const acc = ROOT.accounts.find(x => x.id === AUTH.acc);
    const picks = a === 'dofirst' ? BUILTIN_GAMES.filter(b => AUTH.picks[b.id]).map(b => b.id) : [];
    enterApp(acc, picks);
    return;
  }
}
function enterApp(acc, picks) {
  S = acc; ROOT.last = acc.id; save();
  document.body.classList.remove('authing');
  applySettings();
  buildChrome();
  page = { name: 'home', id: null };
  const el = $('#auth');
  el.classList.add('out');
  setTimeout(() => { el.classList.add('hidden'); el.innerHTML = ''; }, TEST ? 0 : 650);
  render();
  if (!scanned) scan(); else updateRunUI();
  if (!ONLINE_AT) checkOnline(false); else setTimeout(tellSelf, 1800);
  if (ROOT.selfDone) setTimeout(tellUpdated, TEST ? 300 : 900);
  if (picks && picks.length) {
    const go2 = () => {
      picks = picks.filter(canGet);
      picks.forEach(id => startDownload(id, null, true));
      const n = picks.filter(id => !(SCAN[id] && SCAN[id].inst)).length;
      toast('Willkommen, ' + acc.name + '!', n ? (n === 1 ? '1 Spiel wird' : n + ' Spiele werden') + ' heruntergeladen. Den Fortschritt siehst du unter Downloads.' : 'Deine Spiele sind schon installiert. Viel Spaß!', n ? 'download' : 'user');
    };
    // erst wenn die Spiele gescannt sind und die Update-Liste da ist (dann kommt gleich die neueste Version)
    const ready = () => scanned && (ONLINE_DONE || !UPD_URL || !host.ok);
    if (ready()) go2(); else { const t0 = Date.now(); const iv = setInterval(() => { if (ready() || (scanned && Date.now() - t0 > 9000)) { clearInterval(iv); go2(); } }, 120); setTimeout(() => clearInterval(iv), 20000); }
  } else toast('Willkommen' + (acc.games.length ? ' zurück' : '') + ', ' + acc.name + '!', document.body.classList.contains('xmas') ? 'Frohe Weihnachten 🎄' : 'Viel Spaß beim Zocken.', 'user');
  if (TEST) host.send({ t: 'log', msg: 'entered ' + acc.name });
  setTimeout(resumePartials, 1500);
  FR.start().catch(e => tlog('Freunde: ' + (e && e.message || e)));
  setTimeout(() => { if (S === acc) checkAch(); }, TEST ? 60 : 4200);
  setTimeout(() => { if (S === acc) tokNews(); }, TEST ? 90 : 2600);
}
function logout(switchOnly) {
  if (!S) return;
  if (!switchOnly) S.remember = false;
  save();
  showAuth(ROOT.accounts.length > 1 || switchOnly ? 'login' : (S.pw ? 'pw' : 'login'), S.id);
}
function deleteAccount() {
  confirmBox('Konto „' + S.name + '“ löschen?', 'Deine Bibliothek, Spielzeiten und Einstellungen in diesem Konto gehen verloren. Installierte Spiele bleiben auf dem PC und können von anderen Konten genutzt werden.', 'Konto löschen', async () => {
    const id = S.id;
    if (FR.acc) await Promise.race([FR.leave(true), sleep(1500)]);   // Freunde sollen es noch erfahren
    if (!S || S.id !== id) return;
    ROOT.accounts = ROOT.accounts.filter(a => a.id !== id);
    if (ROOT.last === id) ROOT.last = null;
    save();
    showAuth(ROOT.accounts.length ? 'login' : 'welcome');
    toast('Konto gelöscht', '', 'trash');
  });
}

/* ================= Discord ================= */
function paintDc() {
  const b = $('#sbDc'); if (!b) return;
  const url = supportInfo().discord;
  b.hidden = !url;
  b.title = 'Unser Discord: Hilfe, Updates und Leute zum Zocken';
  b.innerHTML = icon('chat') + '<span>Discord</span>';
}
function openDiscord() {
  const url = supportInfo().discord; if (!url) return;
  tlog('Discord geoeffnet');
  if (host.ok) host.send({ t: 'openUrl', url }); else open(url, '_blank');
}

/* ================= Fehlerberichte ================= */
/* Fehler-Fenster mit "Fehler hochladen". Danach: kurzer Code + Discord-Link. Mit dem Code findet der Support den Bericht. */
function supportInfo() {
  const s = (ONLINE && ONLINE.support) || {};
  return { discord: s.discord || SUPPORT_DEF.discord, report: s.report || SUPPORT_DEF.report };
}
function newErrCode() {
  const A = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ', r = new Uint32Array(5);
  crypto.getRandomValues(r);
  let s = '';
  for (const x of r) s += A[x % A.length];
  return 'TL-' + s;
}
function copyText(s) {
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = s; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); } catch (e) { /* egal */ }
    ta.remove();
  };
  try { return navigator.clipboard.writeText(s).catch(fallback); } catch (e) { fallback(); return Promise.resolve(); }
}
function errorReport(o) {
  o = Object.assign({ titel: 'Fehler', text: '', aktion: '', spielId: null }, o);
  tlog('Fehlerfenster: ' + o.titel + ' – ' + (o.text || ''));
  if (TEST) host.send({ t: 'log', msg: 'errorReport ' + o.titel + ' | ' + o.aktion });
  const b = o.spielId ? catalog(o.spielId) : null;
  modal('<div class="su er">' +
    '<div class="su-ic bad">' + icon('warn') + '</div><h2>' + esc(o.titel) + '</h2>' +
    (b ? '<div class="su-ver">' + esc(b.name) + '</div>' : '') +
    '<p class="er-msg">' + esc(o.text || 'Unbekannter Fehler.') + '</p>' +
    '<textarea class="er-note" maxlength="600" placeholder="Was hast du gemacht, als es passiert ist? (optional)"></textarea>' +
    '<p class="er-hint">Lad den Fehler hoch – du bekommst einen Code, mit dem wir genau sehen, was passiert ist. ' +
    'Gesendet werden nur technische Infos (Version, Fehlermeldung, Protokoll), keine Passwörter und keine Namen.</p>' +
    '<div class="su-acts"><button class="btn btn-ghost" data-close>Schließen</button>' +
    '<button class="btn btn-play" data-erup>' + icon('upload') + 'Fehler hochladen</button></div></div>',
  (bg) => { $('[data-erup]', bg).onclick = () => uploadErr(bg, o); }, 'small su-modal');
}
async function uploadErr(bg, o) {
  const btn = $('[data-erup]', bg);
  if (!btn || btn.disabled) return;
  const sup = supportInfo();
  btn.disabled = true;
  btn.innerHTML = '<span class="spin"></span>Wird hochgeladen …';
  const code = newErrCode();
  const b = o.spielId ? catalog(o.spielId) : null;
  const sc = o.spielId ? SCAN[o.spielId] : null;
  const og = o.spielId && ONLINE && ONLINE.games ? ONLINE.games[o.spielId] : null;
  const data = {
    code, zeit: new Date().toISOString(), launcher: VERSION, aktion: o.aktion, titel: o.titel, fehler: o.text || '',
    notiz: (($('.er-note', bg) || {}).value || '').trim().slice(0, 600),
    spielId: o.spielId || null, spielName: b ? b.name : null,
    spielExe: o.spielExe || (o.spielId && gameById(o.spielId) ? exePath(gameById(o.spielId)) || null : null),
    exitCode: o.exitCode != null ? o.exitCode : undefined, spielSekunden: o.secs != null ? o.secs : undefined,
    spielInstalliert: sc ? { installiert: !!sc.inst, version: sc.instSig || null, groesse: sc.instSize || null } : null,
    spielOnline: og ? { version: og.ver || null, groesse: og.size || og.bytes || null } : null,
    installOrdner: installRoot(),
    updateListe: ONLINE ? { launcher: ONLINE.launcher && ONLINE.launcher.version, geholt: ONLINE_AT ? new Date(ONLINE_AT).toISOString() : null } : 'nicht geladen',
    download: DL.cur ? { id: DL.cur.id, phase: DL.cur.phase, done: DL.cur.done, total: DL.cur.total } : null,
    fenster: innerWidth + 'x' + innerHeight,
    ereignisse: TLOG.slice(-80)
  };
  let r = null;
  if (!sup.report) r = { ok: false, msg: 'Fehlerberichte sind gerade nicht erreichbar. Prüf dein Internet und versuch es gleich nochmal.' };
  else if (!host.ok) r = { ok: false, msg: 'Geht nur im Launcher.' };
  else { try { r = await host.ask({ t: 'report', url: sup.report, code, data: JSON.stringify(data) }); } catch (e) { r = { ok: false, msg: String(e) }; } }
  if (!bg.isConnected) return;
  if (!r || !r.ok) {
    btn.disabled = false;
    btn.innerHTML = icon('refresh') + 'Nochmal versuchen';
    toast('Hochladen hat nicht geklappt', (r && r.msg) || '', 'warn', true);
    return;
  }
  tlog('Fehlerbericht hochgeladen: ' + code);
  if (TEST) host.send({ t: 'log', msg: 'reportCode ' + code });
  const box = $('.er', bg);
  box.innerHTML = '<div class="su-ic ok">' + icon('check') + '</div><h2>Fehler hochgeladen!</h2>' +
    '<p>Dein Fehler-Code:</p>' +
    '<div class="er-code"><b>' + code + '</b><button class="btn btn-ghost btn-sm" data-ercopy>' + icon('copy') + 'Kopieren</button></div>' +
    '<div class="su-notes er-dc"><b>Bitte melde dich in unserem Discord</b>' +
    (sup.discord ? '<a href="#" data-erdc>' + esc(sup.discord.replace(/^https:\/\//, '')) + '</a>' : '') +
    '<ol><li>Discord beitreten</li><li>In <b>#ticket-erstellen</b> auf <b>„Ticket erstellen“</b> klicken</li><li>Den Code <b>' + code + '</b> ins Ticket schreiben</li></ol></div>' +
    '<div class="su-acts"><button class="btn btn-ghost" data-close>Schließen</button>' +
    (sup.discord ? '<button class="btn btn-play" data-erdc>' + icon('chat') + 'Discord öffnen</button>' : '') + '</div>';
  $$('[data-close]', box).forEach(x => x.onclick = bg._close);
  $$('[data-erdc]', box).forEach(x => x.onclick = e => { e.preventDefault(); openDiscord(); });
  $('[data-ercopy]', box).onclick = () => copyText(code).then(() => toast('Code kopiert', code, 'copy'));
  copyText(code);
}

/* ================= Toasts ================= */
function toast(title, sub, ic, err) {
  const t = document.createElement('div');
  const ms = err ? 6000 : 3800;
  t.className = 'toast' + (err ? ' err' : '');
  t.style.setProperty('--life', ms + 'ms');
  t.innerHTML = '<span class="ti">' + icon(ic || 'check') + '</span><div><b>' + esc(title) + '</b>' + (sub ? '<span>' + esc(sub) + '</span>' : '') + '</div><i class="tl-life"></i>';
  $('#toasts').appendChild(t);
  const all = $$('.toast:not(.out)', $('#toasts')); if (all.length > 4) { all[0].classList.add('out'); setTimeout(() => all[0].remove(), 360); }
  setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 360); }, ms);
}

/* ================= Klicks (eine zentrale Stelle) ================= */
document.addEventListener('click', e => {
  const el = e.target.closest('#sbDc,[data-au],[data-aulogin],[data-auc],[data-aupick],#auRem,[data-play],[data-quick],[data-open],[data-go],[data-add],[data-own],[data-catinfo],[data-fav],[data-edit],[data-remove],[data-uninst],[data-update],[data-playold],[data-folder],[data-trailer],[data-pick],[data-back],[data-shot],[data-alt],[data-theme],[data-tile-style],[data-seg] button,[data-tog],[data-reset],[data-opendata],[data-fv],[data-vw],[data-win],[data-dlpause],[data-dlcancel],[data-pickdir],[data-opendir],[data-resetdir],[data-share],[data-selfupd],[data-chkupd],[data-report],[data-pm],[data-acolor],[data-accrem],[data-setpw],[data-delacc],#sbAdd,#profile');
  if (!el) return;
  const d = el.dataset;
  if (d.win) { host.send({ t: d.win }); return; }
  // Anmelde-Bildschirm
  if (d.au) { authAction(d.au, el); return; }
  if (d.aulogin) { const a = ROOT.accounts.find(x => x.id === d.aulogin); if (a.pw) { AUTH.mode = 'pw'; AUTH.acc = a.id; renderAuth(); } else { el.classList.add('chosen'); setTimeout(() => enterApp(a), TEST ? 0 : 260); } return; }
  if (d.auc) { AUTH.color = d.auc; $$('[data-auc]').forEach(b => b.classList.toggle('on', b === el)); const av = $('.au-av'); if (av) av.innerHTML = avatarHtml({ name: (($('#auName') || {}).value || '').trim() || '?', color: d.auc }, 'xl'); return; }
  if (d.aupick && tokCost(d.aupick)) { shake(el); toast(catalog(d.aupick).name + ' kostet ' + tokCost(d.aupick) + ' Tokens', 'Die verdienst du beim Zocken. ' + TOK_START + ' bekommst du zum Start geschenkt.', 'token'); return; }
  if (d.aupick) { AUTH.picks[d.aupick] = !AUTH.picks[d.aupick]; el.classList.toggle('on', AUTH.picks[d.aupick]); paintFirst(); return; }
  if (el.id === 'auRem') { el.classList.toggle('on'); return; }
  if (!S) return;
  if (d.play || d.quick) { e.stopPropagation(); primary(d.play || d.quick, el); return; }
  if (el.id === 'sbDc') { openDiscord(); return; }
  if (el.id === 'sbAdd' || d.add) { openCatalog(); return; }
  if (d.own) { closeModals(); setTimeout(() => editGame(null), 120); return; }
  if (d.catinfo) { closeModals(); go('game', d.catinfo); return; }
  if (el.id === 'profile') { profileMenu(); return; }
  if (d.pm) { closePMenu(); if (d.pm === 'settings' || d.pm === 'profile') { go(d.pm); } else if (d.pm === 'switch') logout(true); else logout(false); return; }
  if (d.fav) { const g = gameById(d.fav); if (!g) return; g.fav = !g.fav; save(); el.classList.toggle('on', g.fav); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); updateRunUI(); toast(g.fav ? 'Zu Favoriten hinzugefügt' : 'Aus Favoriten entfernt', g.name, 'heart'); return; }
  if (d.edit) { editGame(gameById(d.edit)); return; }
  if (d.folder) { const g = gameById(d.folder) || catGame(d.folder); const s = SCAN[g.id]; host.send({ t: 'openFolder', path: builtin(g) ? (s && s.dir) : g.path }); return; }
  if (d.uninst) { uninstall(gameById(d.uninst) || catGame(d.uninst)); return; }
  if (d.update) { startDownload(d.update, el); return; }
  if (d.playold) { play(gameById(d.playold)); return; }
  if (d.selfupd) { startSelfUpdate(); return; }
  if (d.chkupd) { checkOnline(true); return; }
  if (d.report) { errorReport({ titel: 'Problem melden', text: 'Du hast selbst ein Problem gemeldet. Schreib unten kurz, was passiert ist.', aktion: 'Problem melden (Einstellungen)' }); return; }
  if (d.remove) {
    const g = gameById(d.remove);
    const inst = builtin(g) && SCAN[g.id] && SCAN[g.id].inst;
    confirmBox(g.name + ' aus der Bibliothek entfernen?', inst ? 'Das Spiel verschwindet aus deiner Bibliothek, bleibt aber installiert. Zum Löschen der Dateien „Deinstallieren“ benutzen.' : 'Das Spiel verschwindet nur aus dem Launcher. Die Dateien auf deinem PC werden nicht gelöscht.', 'Entfernen', () => {
      S.games = S.games.filter(x => x.id !== g.id); DL.q = DL.q.filter(x => x !== g.id); save(); toast(g.name + ' entfernt', 'Über „Spiel hinzufügen“ kannst du es wieder reinholen.', 'trash'); go('library');
    });
    return;
  }
  if (d.trailer) { theater(gameById(d.trailer) || catGame(d.trailer), 0); return; }
  if (d.pick != null && el.classList.contains('pick')) { showHero(+d.pick); return; }
  if (d.back) { go(gameById(page.id) ? 'library' : 'home'); return; }
  if (d.shot) { shotView(d.shot); return; }
  if (d.alt != null && el.classList.contains('alt')) { const g = gameById(page.id); play(g, altList(g)[+d.alt]); return; }
  if (d.theme) { setSetting('theme', d.theme); return; }
  if (d.tileStyle) { setSetting('tile', d.tileStyle); return; }
  if (el.parentNode && el.parentNode.dataset && el.parentNode.dataset.seg) { const k = el.parentNode.dataset.seg, raw = el.dataset.v; setSetting(k, /^\d+$/.test(raw) ? +raw : raw); return; }
  if (d.tog) { setSetting(d.tog, !S.settings[d.tog]); return; }
  if (d.reset) {
    confirmBox('Design zurücksetzen?', 'Farben, Kachel-Stil und alle Aussehen-Einstellungen gehen zurück auf Eisblau Frost + Clean. Deine Spiele und Spielzeiten bleiben.', 'Zurücksetzen', () => {
      const keep = { sort: S.settings.sort, view: S.settings.view, vol: S.settings.vol };
      S.settings = Object.assign(newSettings(), keep);
      applySettings(); save(); render(true); toast('Design zurückgesetzt', 'Eisblau Frost + Clean', 'replay');
    });
    return;
  }
  if (d.opendata) { host.send({ t: 'openData' }); return; }
  if (d.fv) { showFav = d.fv === '1'; render(true); return; }
  if (d.vw) { S.settings.view = d.vw; save(); render(true); return; }
  if (d.dlpause) { dlPause(); return; }
  if (d.dlcancel) { dlCancel(d.dlcancel); return; }
  if (d.opendir) { host.send({ t: 'openFolder', path: installRoot() }); return; }
  if (d.pickdir) { host.ask({ t: 'pickDir' }).then(r => { if (r && r.path) { ROOT.installDir = r.path; save(); scan(); render(true); toast('Speicherort geändert', r.path, 'hdd'); } }); return; }
  if (d.resetdir) { ROOT.installDir = ''; save(); scan(); render(true); return; }
  if (d.share) { if (SHARE) return; SHARE = { done: 0, total: 1 }; paintShare(); host.send({ t: 'share', items: BUILTIN_GAMES.map(b => ({ id: b.id, dev: devDir(b) })) }); if (!host.ok) setTimeout(() => onHost({ t: 'shared', path: 'Desktop', size: 4e7 }), 900); return; }
  if (d.acolor) { S.color = d.acolor; save(); render(true); return; }
  if (d.accrem) { S.remember = !S.remember; save(); el.classList.toggle('on', S.remember); return; }
  if (d.setpw) { pwDialog(); return; }
  if (d.delacc) { deleteAccount(); return; }
  if (d.go) { closeModals(); go(d.go); return; }
  if (d.open) { const cov = el.classList.contains('tile') ? $('.cov', el) : null; closeModals(); go('game', d.open, cov); return; }
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'auName') { const av = $('.au-av .avatar'); if (av) av.textContent = (t.value.trim().charAt(0) || '?').toUpperCase(); return; }
  if (!S) return;
  if (t.id === 'q') {
    Q = t.value;
    if (page.name !== 'library') { go('library'); const n = $('#q'); n.focus(); n.setSelectionRange(Q.length, Q.length); }
    else { render(true); const n = $('#q'); n.focus(); n.setSelectionRange(Q.length, Q.length); }
    return;
  }
  if (t.dataset.range) { t.style.setProperty('--p', t.value + '%'); S.settings[t.dataset.range] = +t.value; applySettings(); save(); return; }
  if (t.dataset.col) { S.settings.custom[t.dataset.col] = t.value; applySettings(); save(); const m = t.closest('.set-card') && $('.th.on .mini', t.closest('.set-card')); if (m) m.outerHTML = miniHtml(Object.assign({}, THEMES.find(x => x.custom), S.settings.custom, { light: lum(S.settings.custom.bg) > .4 })); return; }
  if (t.dataset.acc === 'name') { const v = t.value.trim(); if (v) { S.name = v; save(); renderSidebar(); const av = $('#accCard .avatar'); if (av && !plusOf().av) av.textContent = v.charAt(0).toUpperCase(); } return; }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (!S) return;
  if (t.id === 'sortSel') { S.settings.sort = t.value; save(); render(true); return; }
  if (t.dataset.sel) { setSetting(t.dataset.sel, t.value); return; }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && $('#auth:not(.hidden)')) {
    const go2 = $('#auth .au-go'); if (go2 && /INPUT/.test(document.activeElement.tagName)) { e.preventDefault(); go2.click(); }
    return;
  }
  if (e.key === 'Escape') {
    if ($('#pmenu')) { closePMenu(); return; }
    const ms = $$('.modal-bg:not(.out)'), m = ms[ms.length - 1];  // oberster Dialog zuerst (z. B. Beta-Warnung über dem Katalog)
    if (m) { m._close ? m._close() : m.remove(); return; }
    if (!$('#theater').classList.contains('hidden')) { closeTheater(); return; }
    if (page.name === 'game' && S) go('library');
  }
  if (!S) return;
  if ((e.ctrlKey && e.key.toLowerCase() === 'f')) { e.preventDefault(); if (page.name !== 'library') go('library'); const q = $('#q'); if (q) q.focus(); }
  if (e.key === ' ' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
    const th = $('#theater'); if (th._tr) { e.preventDefault(); th._tr.toggle(); }
  }
});

/* Wellen-Effekt beim Klicken */
document.addEventListener('pointerdown', e => {
  if (S && S.settings.anim === 'off') return;
  const b = e.target.closest('.btn,.playbtn,.nav button,.sb-add,.acard,.fpick,.own,#profile'); if (!b) return;
  const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2.2;
  const sp = document.createElement('span'); sp.className = 'rip';
  sp.style.cssText = 'width:' + s + 'px;height:' + s + 'px;left:' + (e.clientX - r.left - s / 2) + 'px;top:' + (e.clientY - r.top - s / 2) + 'px';
  b.appendChild(sp); setTimeout(() => sp.remove(), 700);
});

/* Hero: anhalten, solange die Maus drauf ist + leichte Tiefe (Parallax) */
document.addEventListener('mouseover', e => {
  const hero = e.target.closest && e.target.closest('#hero');
  if (hero && !document.body.classList.contains('paused-rot')) {
    document.body.classList.add('paused-rot'); clearTimeout(HERO.timer);
    HERO.left = Math.max(1500, (HERO.left || 0) - (performance.now() - (HERO.started || 0)));
  } else if (!hero && document.body.classList.contains('paused-rot')) {
    document.body.classList.remove('paused-rot'); if ($('#hero')) scheduleHero(HERO.left || 8000);
  }
});
document.addEventListener('mousemove', e => {
  const hero = e.target.closest && e.target.closest('#hero');
  if (!hero || !S || S.settings.anim !== 'full') return;
  const r = hero.getBoundingClientRect();
  hero.style.setProperty('--px', ((e.clientX - r.left) / r.width - .5).toFixed(3));
  hero.style.setProperty('--py', ((e.clientY - r.top) / r.height - .5).toFixed(3));
});

/* Eigene Titelleiste: ziehen, Doppelklick = maximieren, Rand = Groesse aendern */
$('.tb-drag').addEventListener('mousedown', e => { if (e.button === 0 && e.detail === 1) host.send({ t: 'drag' }); });
$('.tb-drag').addEventListener('dblclick', () => host.send({ t: 'max' }));
$$('.rz').forEach(z => z.addEventListener('mousedown', e => { if (e.button === 0) host.send({ t: 'resize', ht: +z.dataset.ht }); }));
function setMaxIcon(max) { const b = $('[data-win="max"]'); if (b) { b.innerHTML = icon(max ? 'restore' : 'max'); b.title = max ? 'Verkleinern' : 'Maximieren'; } }

document.addEventListener('contextmenu', e => { if (!/INPUT|TEXTAREA/.test(e.target.tagName)) e.preventDefault(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden) TRAILERS.forEach(t => { t._was = t.playing; t.pause(); });
  else TRAILERS.forEach(t => { if (t._was) t.play(); });
  const hv = $('#hero video.hv'); if (hv) { if (document.hidden) hv.pause(); else if (S && S.settings.autoplay) hv.play().catch(() => { }); }
});

/* ================= Start ================= */
function fillLogos(root) { $$('[data-logo]', root).forEach(e => { e.innerHTML = LOGO_SVG; }); }
function buildChrome() {
  fillLogos();
  const parts = APP_NAME.split(' ');
  $('[data-wm1]').textContent = (parts[0] || APP_NAME).toUpperCase();
  $('[data-wm2]').textContent = parts.slice(1).join(' ') || 'Launcher';
  $$('#nav button').forEach(b => { const n = NAV.find(x => x[0] === b.dataset.go); const em = $('em', b); b.innerHTML = icon(n[1]) + '<span>' + n[2] + '</span>'; if (em) b.appendChild(em); b.title = n[2]; });
  paintDc();
$('#sbAdd').innerHTML = icon('plus') + '<span>Spiel hinzufügen</span>';
  $('[data-win="min"]').innerHTML = icon('min');
  $('[data-win="close"]').innerHTML = icon('x');
  setMaxIcon(document.body.classList.contains('maxed'));
}
let started = false;
function start(raw) {
  if (started) return; started = true;
  loadData(raw);
  buildChrome();
  const last = ROOT.accounts.find(a => a.id === ROOT.last);
  if (!ROOT.accounts.length) showAuth('welcome');
  else if (last && last.remember) enterApp(last);
  else showAuth('login');
  save();
  if (!S) scan();
  const sp = $('#splash');
  setTimeout(() => sp.classList.add('gone'), TEST || (S && S.settings.anim === 'off') ? 0 : 1250);
}
buildChrome();
if (host.ok) host.send({ t: 'ready' });
else setTimeout(() => { let raw = null; try { raw = localStorage.getItem('titan_preview'); } catch (e) { } start(raw); }, 200);
