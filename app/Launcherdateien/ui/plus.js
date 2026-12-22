/* Titan Launcher – Profil: Level, Erfolge, Tagesaufgaben, Zufalls-Spiel und das Mini-Spiel "Sternenjagd".
   Alles liegt im Konto unter S.plus und bleibt auf diesem PC. Wird vor app.js geladen (nutzt dessen Funktionen erst beim Aufruf).
   S.plus = { xp, ach: { id: zeit }, days: { 'JJJJ-MM-TT': sekunden }, day: { d, secs, games, starts, long, mini, runs, rand, trailer, xpMini, done }, quests, best, runs, looks, av, frame } */
'use strict';

const AVATARS = ['🎮', '👾', '🤖', '👽', '👻', '💀', '🐺', '🦊', '🐉', '🦈', '🐸', '🐼', '🦁', '🦅', '🐙', '🥷', '🧙', '🧛', '🚀', '⚡', '🔥', '❄️', '🌙', '👑'];
/* Rahmen ums Profilbild: ab welchem Level */
const FRAMES = [['', 'Ohne', 1], ['ring', 'Ring', 2], ['gold', 'Gold', 4], ['neon', 'Neon', 6], ['feuer', 'Feuer', 9], ['eis', 'Eis', 12], ['regenbogen', 'Regenbogen', 16], ['legende', 'Legende', 25]];
const RANKS = [[1, 'Neuling'], [3, 'Zocker'], [6, 'Profi'], [10, 'Veteran'], [15, 'Meister'], [20, 'Champion'], [30, 'Legende']];

function plusOf(a) {
  a = a || S; if (!a) return null;
  const p = a.plus = a.plus && typeof a.plus === 'object' ? a.plus : {};
  const d = { xp: 0, ach: {}, days: {}, quests: 0, best: 0, runs: 0, looks: {}, av: '', frame: '', invites: 0, arc: {}, gift: null };
  for (const k in d) if (p[k] == null) p[k] = d[k];
  const t = dayKey();
  if (!p.day || p.day.d !== t) p.day = { d: t, secs: 0, games: {}, starts: 0, long: 0, mini: 0, runs: 0, rand: 0, trailer: 0, xpMini: 0, done: [] };
  if (!p.day.arc) p.day.arc = {};
  if (!p.gift || typeof p.gift !== 'object') p.gift = { d: '', n: 0 };
  return p;
}
function dayKey(ts) { const d = ts ? new Date(ts) : new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function dayBack(n) { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d; }

/* ---------- Level ---------- */
const totalSecs = a => (a.games || []).reduce((n, g) => n + (g.playSecs || 0), 0);
function xpOf(a) { const p = plusOf(a); return Math.floor(totalSecs(a) / 60) * 2 + p.xp + ACHS.reduce((n, x) => n + (p.ach[x.id] ? x.xp : 0), 0); }
const lvNeed = l => 100 + (l - 1) * 50;   // XP von Level l bis l+1
function levelOf(a) {
  let xp = xpOf(a), l = 1; const all = xp;
  while (l < 99 && xp >= lvNeed(l)) { xp -= lvNeed(l); l++; }
  return { l, xp, need: lvNeed(l), all, rank: RANKS.filter(r => l >= r[0]).pop()[1] };
}
/* p.lvl = hoechstes Level, fuer das es schon Tokens gab. Beim allerersten Mal wird es nur gemerkt (bisherige Spielzeit zaehlt schon als Level). */
function checkLevel() {
  const v = levelOf(S), p = plusOf();
  if (p.lvl && v.l > p.lvl) {
    const fr = FRAMES.filter(f => f[2] > p.lvl && f[2] <= v.l).pop(), n = (v.l - p.lvl) * TOK_LEVEL;
    p.lvl = v.l; tokAdd(S, n);
    toast('Level ' + v.l + ' erreicht!', '+' + n + ' Tokens · ' + (fr ? 'Neuer Rahmen im Profil: ' + fr[1] : 'Rang: ' + v.rank), 'sparkle', false, 'ach'); burst();
  } else if (!p.lvl) { p.lvl = v.l; save(); }
}
function addXp(n) { plusOf().xp += Math.round(n); save(); }

/* ---------- Erfolge ---------- */
function streakOf(p) {
  let n = 0, i = (p.days[dayKey()] || 0) >= 60 ? 0 : 1;   // heute noch nicht gespielt? Dann zaehlt die Serie bis gestern
  while ((p.days[dayKey(dayBack(i))] || 0) >= 60) { n++; i++; }
  return n;
}
function achCtx() {
  const p = plusOf(), secs = totalSecs(S), gs = S.games;
  return {
    p, secs, starts: gs.reduce((n, g) => n + (g.launches || 0), 0), top: gs.reduce((m, g) => Math.max(m, g.playSecs || 0), 0), lib: gs.length,
    streak: streakOf(p), days: Object.keys(p.days).filter(k => p.days[k] >= 60).length, looks: Object.keys(p.looks).length,
    fr: S.fr && S.fr.list ? S.fr.list.length : 0, fav: gs.some(g => g.fav) ? 1 : 0
  };
}
const ACHS = [
  { id: 'start1', e: '🚀', n: 'Los geht’s', s: 'Starte dein erstes Spiel', xp: 20, g: c => [c.starts, 1] },
  { id: 'start25', e: '🎯', n: 'Stammgast', s: 'Starte 25 Mal ein Spiel', xp: 40, g: c => [c.starts, 25] },
  { id: 'start100', e: '💯', n: 'Hundert!', s: 'Starte 100 Mal ein Spiel', xp: 100, g: c => [c.starts, 100] },
  { id: 'time1', e: '⏱️', n: 'Warmgespielt', s: '1 Stunde Spielzeit', xp: 30, g: c => [c.secs / 3600, 1] },
  { id: 'time10', e: '🔥', n: 'Eingezockt', s: '10 Stunden Spielzeit', xp: 80, g: c => [c.secs / 3600, 10] },
  { id: 'time50', e: '🏆', n: 'Durchgespielt', s: '50 Stunden Spielzeit', xp: 200, g: c => [c.secs / 3600, 50] },
  { id: 'fan', e: '❤️', n: 'Superfan', s: '5 Stunden in einem Spiel', xp: 60, g: c => [c.top / 3600, 5] },
  { id: 'fav', e: '⭐', n: 'Lieblingsspiel', s: 'Markiere einen Favoriten', xp: 10, g: c => [c.fav, 1] },
  { id: 'lib3', e: '📚', n: 'Sammler', s: '3 Spiele in deiner Bibliothek', xp: 20, g: c => [c.lib, 3] },
  { id: 'libAll', e: '💎', n: 'Alles meins', s: 'Alle Spiele aus dem Katalog geholt', xp: 60, g: () => [BUILTIN_GAMES.filter(b => inLib(b.id)).length, BUILTIN_GAMES.length] },
  { id: 'streak3', e: '📅', n: 'Dreierserie', s: 'An 3 Tagen hintereinander gespielt', xp: 40, g: c => [c.streak, 3] },
  { id: 'streak7', e: '🗓️', n: 'Ganze Woche', s: 'An 7 Tagen hintereinander gespielt', xp: 100, g: c => [c.streak, 7] },
  { id: 'days30', e: '🏅', n: 'Dauergast', s: 'An 30 verschiedenen Tagen gespielt', xp: 150, g: c => [c.days, 30] },
  { id: 'quest1', e: '✅', n: 'Erledigt', s: 'Schaffe eine Tagesaufgabe', xp: 20, g: c => [c.p.quests, 1] },
  { id: 'quest25', e: '📜', n: 'Aufgaben-Profi', s: 'Schaffe 25 Tagesaufgaben', xp: 150, g: c => [c.p.quests, 25] },
  { id: 'look5', e: '🎨', n: 'Designer', s: 'Probier 5 fertige Looks aus', xp: 30, g: c => [c.looks, 5] },
  { id: 'own', e: '🖌️', n: 'Eigener Stil', s: 'Misch dir eigene Farben', xp: 20, g: () => [S.settings.theme === 'eigen' ? 1 : 0, 1] },
  { id: 'pic', e: '🖼️', n: 'Tapezierer', s: 'Nimm ein eigenes Hintergrundbild', xp: 20, g: () => [S.settings.bgimg ? 1 : 0, 1] },
  { id: 'mini500', e: '🌟', n: 'Sternenfänger', s: '500 Punkte in Sternenjagd', xp: 30, g: c => [c.p.best, 500] },
  { id: 'mini1500', e: '☄️', n: 'Kometenjäger', s: '1500 Punkte in Sternenjagd', xp: 80, g: c => [c.p.best, 1500] },
  { id: 'mini3000', e: '🌌', n: 'Herr der Galaxie', s: '3000 Punkte in Sternenjagd', xp: 150, g: c => [c.p.best, 3000] },
  { id: 'friend1', e: '🤝', n: 'Nicht allein', s: 'Füge einen Freund hinzu', xp: 40, g: c => [c.fr, 1] },
  { id: 'friend5', e: '🎉', n: 'Squad', s: 'Hab 5 Freunde', xp: 100, g: c => [c.fr, 5] },
  { id: 'invite', e: '📨', n: 'Komm rein!', s: 'Lade einen Freund in ein Spiel ein', xp: 20, g: c => [c.p.invites, 1] },
  { id: 'arcAll', e: '🕹️', n: 'Arcade-König', s: 'Spiel jedes Mini-Spiel einmal', xp: 60, g: c => [ARC.filter(a => a.id === 'stern' ? c.p.runs : (c.p.arc[a.id] || {}).n).length, ARC.length] },
  { id: 'snake300', e: '🐍', n: 'Riesenschlange', s: '300 Punkte in Snake', xp: 60, g: () => [arcRec('snake'), 300] },
  { id: 'turm25', e: '🏗️', n: 'Wolkenkratzer', s: '25 Etagen im Turmbau', xp: 60, g: () => [arcRec('turm'), 25] },
  { id: 'zahl', e: '🔢', n: 'Zahlenmeister', s: 'Schaff die 2048er-Kachel', xp: 120, g: c => [(c.p.arc.zahl || {}).m || 0, 2048] },
  { id: 'vier3', e: '🧠', n: 'Schlauer als der PC', s: 'Gewinn 3 Mal hintereinander Vier gewinnt', xp: 60, g: () => [arcRec('vier'), 3] },
  { id: 'gift7', e: '🎁', n: 'Geschenke-Fan', s: 'Hol 7 Tagesgeschenke ab', xp: 50, g: c => [c.p.gift.n, 7] },
  { id: 'tuner', e: '🔧', n: 'Bastler', s: 'Stell 12 Einstellungen anders ein', xp: 40, g: () => [Object.keys(DEFAULT_SETTINGS).filter(k => k !== 'vol' && JSON.stringify(S.settings[k]) !== JSON.stringify(DEFAULT_SETTINGS[k])).length, 12] },
  { id: 'myLook', e: '💾', n: 'Eigene Kollektion', s: 'Speicher einen eigenen Look', xp: 20, g: () => [(S.looks || []).length, 1] }
];
function checkAch() {
  if (!S) return;
  const c = achCtx(), neu = ACHS.filter(a => { if (c.p.ach[a.id]) return false; const v = a.g(c); return v[0] >= v[1]; });
  if (neu.length) {
    neu.forEach(a => { c.p.ach[a.id] = Date.now(); });
    save();
    if (neu.length > 2) toast(neu.length + ' Erfolge freigeschaltet!', neu.map(a => a.n).slice(0, 4).join(', ') + (neu.length > 4 ? ' …' : ''), 'trophy', false, 'ach');
    else neu.forEach(a => toast(a.e + ' ' + a.n, a.s + ' · +' + a.xp + ' XP', 'trophy', false, 'ach'));
    if (page.name === 'profile') refreshSoft();
  }
  checkLevel();
}

/* ---------- Tagesaufgaben: jeden Tag 3 neue, fuer alle gleich ---------- */
const QUESTS = [
  [{ id: 'p15', n: 'Spiele 15 Minuten', xp: 40, g: d => [d.secs / 60, 15] }, { id: 'p30', n: 'Spiele 30 Minuten', xp: 60, g: d => [d.secs / 60, 30] }, { id: 's3', n: 'Starte 3 Mal ein Spiel', xp: 40, g: d => [d.starts, 3] }],
  [{ id: 'm300', n: 'Hol 300 Punkte in Sternenjagd', xp: 40, g: d => [d.mini, 300] }, { id: 'm3', n: 'Spiel 3 Runden Sternenjagd', xp: 30, g: d => [d.runs, 3] }, { id: 'm700', n: 'Hol 700 Punkte in Sternenjagd', xp: 60, g: d => [d.mini, 700] },
    { id: 'a2', n: 'Spiel 2 verschiedene Mini-Spiele', xp: 40, g: d => [Object.keys(d.arc || {}).length, 2] }, { id: 'sn', n: 'Hol 120 Punkte in Snake', xp: 40, g: d => [(d.arc || {}).snake || 0, 120] }, { id: 'tu', n: 'Bau 12 Etagen im Turmbau', xp: 40, g: d => [(d.arc || {}).turm || 0, 12] }, { id: 'bl', n: 'Hol 400 Punkte im Blockbrecher', xp: 40, g: d => [(d.arc || {}).block || 0, 400] }],
  [{ id: 'g2', n: 'Spiele 2 verschiedene Spiele', xp: 50, g: d => [Object.keys(d.games).length, 2] }, { id: 'rnd', n: 'Lass den Launcher ein Spiel aussuchen', xp: 20, g: d => [d.rand, 1] }, { id: 'tr', n: 'Schau dir einen Trailer an', xp: 20, g: d => [d.trailer, 1] }]
];
function questsToday() {
  let h = 7; for (const ch of dayKey()) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return QUESTS.map((grp, i) => grp[(h >>> (i * 5)) % grp.length]);
}
function checkQuests() {
  if (!S) return;
  const p = plusOf(), d = p.day;
  questsToday().forEach(q => {
    const v = q.g(d);
    if (v[0] < v[1] || d.done.indexOf(q.id) >= 0) return;
    d.done.push(q.id); p.quests++; p.xp += q.xp; tokAdd(S, TOK_QUEST);
    toast('Aufgabe geschafft!', q.n + ' · +' + q.xp + ' XP, +' + TOK_QUEST + ' Tokens', 'check', false, 'quest');
  });
  checkAch();
}
/* Ein Spiel wurde gestartet / beendet (aus app.js) */
function plusStart(id) { const p = plusOf(); p.day.starts++; p.day.games[id] = p.day.games[id] || 0; save(); checkQuests(); }
function plusPlayed(acc, id, secs) {
  const p = plusOf(acc); if (!p) return 0;
  p.day.secs += secs; p.day.games[id] = (p.day.games[id] || 0) + secs; p.day.long = Math.max(p.day.long, secs);
  const k = dayKey(); p.days[k] = (p.days[k] || 0) + secs;
  const ks = Object.keys(p.days).sort(); if (ks.length > 420) ks.slice(0, ks.length - 420).forEach(x => delete p.days[x]);
  const tk = tokPlayed(acc, id, secs);
  save(); if (acc === S) checkQuests();
  return tk;
}

/* ---------- Profil-Seite ---------- */
function bar(v, max) { return '<div class="pbar"><i style="width:' + clamp(v / max * 100, 0, 100).toFixed(1) + '%"></i></div>'; }
function renderProfile(p) {
  const x = plusOf(), v = levelOf(S), c = achCtx(), have = ACHS.filter(a => x.ach[a.id]).length;
  let h = '<div class="topbar"><div class="h1">Profil</div></div><div class="set pf">';
  h += '<div class="pf-head rv"><div class="pf-av">' + avatarHtml(S, 'xxl') + '<em>' + v.l + '</em></div><div class="pf-t"><h2>' + esc(S.name) + '</h2><span class="pf-rank">' + esc(v.rank) + ' · Level ' + v.l + '</span>' +
    bar(v.xp, v.need) + '<div class="pf-xp"><span>' + v.xp + ' von ' + v.need + ' XP</span><span>Noch ' + (v.need - v.xp) + ' XP bis Level ' + (v.l + 1) + '</span></div></div>' +
    '<div class="pf-st"><div><b>' + esc(fmtPlay(c.secs, true)) + '</b><span>Spielzeit</span></div><div><b>' + c.streak + (c.streak === 1 ? ' Tag' : ' Tage') + '</b><span>Serie</span></div><div><b>' + have + '/' + ACHS.length + '</b><span>Erfolge</span></div></div></div>';
  h += tokCardHtml();
  h += '<div class="pf-two"><div class="set-card rv"><h3>' + icon('check') + 'Aufgaben für heute</h3><p class="sub">Jeden Tag um Mitternacht kommen 3 neue.</p><div class="quests">' + questsToday().map(q => {
    const g = q.g(x.day), ok = x.day.done.indexOf(q.id) >= 0;
    return '<div class="quest' + (ok ? ' ok' : '') + '"><span class="qi">' + icon(ok ? 'check' : 'bolt') + '</span><div><b>' + esc(q.n) + '</b>' + bar(ok ? 1 : g[0], ok ? 1 : g[1]) + '</div><em>' + (ok ? 'Geschafft' : '+' + q.xp + ' XP' + tokPill('+' + TOK_QUEST)) + '</em></div>';
  }).join('') + '</div></div>';
  const days = Array.from({ length: 7 }, (_, i) => { const d = dayBack(6 - i); return { s: x.days[dayKey(d)] || 0, n: d.toLocaleDateString('de-DE', { weekday: 'short' }), today: i === 6 }; });
  const mx = Math.max(600, ...days.map(d => d.s));
  h += '<div class="set-card rv"><h3>' + icon('stats') + 'Deine Woche</h3><p class="sub">Spielzeit der letzten 7 Tage: ' + esc(fmtPlay(days.reduce((n, d) => n + d.s, 0), true)) + '</p><div class="week">' +
    days.map(d => '<div class="' + (d.today ? 'today' : '') + '" title="' + esc(fmtPlay(d.s, true)) + '"><span>' + (d.s >= 60 ? esc(fmtPlay(d.s, true).replace(' Min.', ' m').replace(' Std.', ' h')) : '') + '</span><i style="height:' + Math.max(3, d.s / mx * 100).toFixed(0) + '%"></i><b>' + esc(d.n) + '</b></div>').join('') + '</div></div></div>';
  h += '<div class="pf-two"><button class="pf-act rv" data-px="random"><span>🎲</span><div><b>Was soll ich zocken?</b><i>Der Launcher sucht dir ein Spiel aus</i></div>' + icon('chevR') + '</button>' +
    '<button class="pf-act rv" data-go="arcade"><span>🕹️</span><div><b>Arcade</b><i>' + ARC.length + ' Mini-Spiele für zwischendurch</i></div>' + icon('chevR') + '</button></div>';
  h += '<div class="set-card rv"><h3>' + icon('trophy') + 'Erfolge</h3><p class="sub">' + have + ' von ' + ACHS.length + ' geschafft</p><div class="achs">' + ACHS.slice().sort((a, b) => (x.ach[b.id] ? 1 : 0) - (x.ach[a.id] ? 1 : 0)).map(a => {
    const ok = x.ach[a.id], g = a.g(c);
    return '<div class="ach' + (ok ? ' ok' : '') + '"><span>' + a.e + '</span><div><b>' + esc(a.n) + '</b><i>' + esc(a.s) + '</i>' + (ok ? '<em>' + esc(fmtDate(ok)) + ' · +' + a.xp + ' XP</em>' : bar(g[0], g[1])) + '</div></div>';
  }).join('') + '</div></div>';
  h += '<div class="set-card rv"><h3>' + icon('user') + 'Profilbild</h3><p class="sub">Such dir ein Bild aus. Rahmen gibt es fürs Leveln.</p><div class="avs"><button data-pav="" class="' + (x.av ? '' : 'on') + '">' + esc((S.name || 'S').trim().charAt(0).toUpperCase()) + '</button>' +
    AVATARS.map(a => '<button data-pav="' + a + '" class="' + (x.av === a ? 'on' : '') + '">' + a + '</button>').join('') + '</div><div class="frs">' +
    FRAMES.map(f => { const ok = v.l >= f[2]; return '<button data-pfr="' + f[0] + '"' + (ok ? '' : ' disabled') + ' class="' + ((x.frame || '') === f[0] ? 'on' : '') + '">' + avatarHtml({ name: S.name, color: S.color, plus: { av: x.av, frame: f[0] } }, 'lg') + '<b>' + f[1] + '</b><i>' + (ok ? 'Freigeschaltet' : 'Ab Level ' + f[2]) + '</i></button>'; }).join('') + '</div></div>';
  p.innerHTML = h + '</div>';
}
document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('[data-px],[data-pav],[data-pfr],[data-look],[data-bgpick],[data-bgdel]'); if (!el || !S) return;
  const d = el.dataset, p = plusOf();
  if (d.px === 'random') randomGame();
  else if (d.px === 'mini') miniGame();
  else if (d.pav != null) { p.av = d.pav; save(); render(true); }
  else if (d.pfr != null) { p.frame = d.pfr; save(); render(true); }
  else if (d.look) applyLook(d.look);
  else if (d.bgpick) host.ask({ t: 'pickImage', id: 'hintergrund-' + S.id }).then(r => { if (r && r.url && S) setSetting('bgimg', r.url); });
  else if (d.bgdel) setSetting('bgimg', '');
});
/* Zufalls-Look: irgendein Thema, Stil, Schrift und Effekt zusammengewuerfelt */
function randomLook() {
  const pick = a => a[Math.floor(Math.random() * a.length)], th = pick(THEMES.filter(t => !t.custom && t.id !== S.settings.theme));
  return { id: 'zufall', name: 'Überraschung', sub: th.name, set: { theme: th.id, tile: pick(TILE_STYLES).id, font: pick(FONTS).id, bgfx: pick(BG_EFFECTS).id, radius: Math.floor(Math.random() * 4), glow: Math.floor(Math.random() * 10) * 10 } };
}
function applyLook(id) {
  const l = id === 'zufall' ? randomLook() : LOOKS.find(x => x.id === id); if (!l) return;
  undoPush('look'); undoKey = ''; Object.assign(S.settings, l.set); if (id !== 'zufall') plusOf().looks[id] = 1;
  applySettings(); save(); checkAch(); if (page.name === 'settings') { paintPrev(); syncSet(); } else render(true);
  toast('Look: ' + l.name, l.sub, 'sparkle');
}
const lookOn = l => Object.keys(l.set).every(k => S.settings[k] === l.set[k]);

/* ---------- Was soll ich zocken? ---------- */
function randomGame() {
  const free = libNow().filter(g => !tokLocked(g.id)), ready = free.filter(g => { const st = gstate(g); return st === 'ready' || st === 'update'; }), pool = ready.length ? ready : free;
  if (!pool.length) { toast('Noch keine Spiele', 'Hol dir erst eins aus dem Katalog.', 'grid'); openCatalog(); return; }
  const N = 26, win = N - 4, list = Array.from({ length: N }, () => pool[Math.floor(Math.random() * pool.length)]), g = list[win];
  for (let i = 1; i < N; i++) if (pool.length > 1 && i !== win && list[i] === list[i - 1]) list[i] = pool[(pool.indexOf(list[i]) + 1) % pool.length];
  const fast = TEST || S.settings.anim === 'off' || pool.length < 2;
  modal('<div class="rnd"><h2>Was soll ich zocken?</h2><div class="rnd-w"><div class="rnd-s">' + list.map(x => '<div>' + coverImg(x, 'cover') + '</div>').join('') + '</div><u></u></div>' +
    '<div class="rnd-r"><b>' + (fast ? esc(g.name) : '…') + '</b><span></span></div><div class="su-acts"><button class="btn btn-ghost" data-again>' + icon('dice') + 'Nochmal</button><button class="btn btn-play" data-gogo disabled>' + icon('play') + 'Los</button></div></div>', (bg, close) => {
    const strip = $('.rnd-s', bg), W = 132, end = $('.rnd-w', bg).clientWidth / 2 - win * W - 60;
    const done = () => { if (!bg.isConnected) return; $('.rnd-r b', bg).textContent = g.name; $('.rnd-r span', bg).textContent = g.tagline || g.genre || ''; strip.children[win].classList.add('hit'); $('[data-gogo]', bg).disabled = false; if (!fast) burst(); const p = plusOf(); p.day.rand++; save(); checkQuests(); };
    if (fast) { strip.style.transform = 'translateX(' + end + 'px)'; done(); }
    else requestAnimationFrame(() => requestAnimationFrame(() => { strip.style.transition = 'transform 3.4s cubic-bezier(.12,.75,.12,1)'; strip.style.transform = 'translateX(' + end + 'px)'; setTimeout(done, 3450); }));
    $('[data-again]', bg).onclick = () => { close(); setTimeout(randomGame, 200); };
    $('[data-gogo]', bg).onclick = () => { close(); const st = gstate(g); if (st === 'ready' || st === 'update') play(g); else go('game', g.id); };
  }, 'small');
}

/* ---------- Mini-Spiel: Sterne fangen, Kometen ausweichen (Maus oder Pfeiltasten) ---------- */
function miniGame() {
  const p0 = plusOf();
  modal('<div class="mg"><div class="mg-top"><b>Sternenjagd</b><span data-ms>0</span><i data-ml>❤️❤️❤️</i><em>Rekord ' + p0.best + '</em><button data-close class="mg-x">' + icon('x') + '</button></div><canvas width="960" height="540"></canvas>' +
    '<div class="mg-o"><h2>Sternenjagd</h2><p>Fang die Sterne, weich den Kometen aus. Steuern mit der Maus oder den Pfeiltasten.</p><button class="btn btn-play" data-mgo>' + icon('play') + 'Start</button></div></div>', (bg) => {
    const cv = $('canvas', bg), x = cv.getContext('2d'), W = 960, H = 540, over = $('.mg-o', bg), keys = {};
    const cs = getComputedStyle(document.documentElement), acc = cs.getPropertyValue('--acc').trim() || '#a5f3fc', acc2 = cs.getPropertyValue('--acc2').trim() || '#5fb4d6';
    let st = null, raf = 0, last = 0; const back = Array.from({ length: 90 }, () => [Math.random() * W, Math.random() * H, .4 + Math.random() * 1.6]);
    const reset = () => { st = { x: W / 2, tx: W / 2, score: 0, lives: 3, t: 0, next: .4, combo: 0, safe: 0, things: [], bits: [], on: true }; };
    const star = (cx, cy, r, rot) => { x.beginPath(); for (let i = 0; i < 10; i++) { const a = rot + i * Math.PI / 5, q = i % 2 ? r * .45 : r; x.lineTo(cx + Math.sin(a) * q, cy - Math.cos(a) * q); } x.closePath(); x.fill(); };
    const boom = (cx, cy, col, n) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, v = 60 + Math.random() * 220; st.bits.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: .5, c: col }); } };
    const paintTop = () => { $('[data-ms]', bg).textContent = Math.floor(st.score); $('[data-ml]', bg).textContent = '❤️'.repeat(Math.max(0, st.lives)) + '🖤'.repeat(3 - Math.max(0, st.lives)); };
    const end = () => {
      st.on = false; const sc = Math.floor(st.score), p = plusOf(), rec = sc > p.best, xp = Math.min(Math.floor(sc / 25) * (arcToday() === 'stern' ? 2 : 1), Math.max(0, ARC_XP - p.day.xpMini));
      p.best = Math.max(p.best, sc); p.runs++; p.day.runs++; p.day.mini = Math.max(p.day.mini, sc); p.day.arc.stern = Math.max(p.day.arc.stern || 0, sc); p.day.xpMini += xp; p.xp += xp; save();
      over.innerHTML = '<h2>' + (rec ? 'Neuer Rekord!' : 'Vorbei') + '</h2><p><b class="mg-sc">' + sc + '</b> Punkte' + (xp ? ' · +' + xp + ' XP' : '') + '</p><button class="btn btn-play" data-mgo>' + icon('refresh') + 'Nochmal</button>';
      over.hidden = false; $('.mg-top em', bg).textContent = 'Rekord ' + p.best; if (rec && sc > 100) burst(); bind(); checkQuests();
    };
    const step = dt => {
      const s = st, sp = 1 + Math.min(1.9, s.t / 55); s.t += dt; s.safe = Math.max(0, s.safe - dt);
      if (keys.ArrowLeft || keys.a) s.tx -= 760 * dt; if (keys.ArrowRight || keys.d) s.tx += 760 * dt;
      s.tx = clamp(s.tx, 26, W - 26); s.x += (s.tx - s.x) * (1 - Math.pow(.00002, dt));
      s.next -= dt; if (s.next <= 0) {
        s.next = (.62 - Math.min(.36, s.t / 170)) * (.7 + Math.random() * .6);
        const bad = Math.random() < .36 + Math.min(.2, s.t / 300), gold = !bad && Math.random() < .1;
        s.things.push({ x: 30 + Math.random() * (W - 60), y: -30, r: bad ? 15 + Math.random() * 15 : gold ? 17 : 13, v: (150 + Math.random() * 110) * sp, dx: bad ? (Math.random() - .5) * 90 : 0, bad, gold, a: Math.random() * 6 });
      }
      for (const o of s.things) {
        o.y += o.v * dt; o.x += o.dx * dt; o.a += dt * 2;
        if (!o.gone && Math.abs(o.x - s.x) < o.r + 20 && Math.abs(o.y - (H - 46)) < o.r + 18) {
          if (o.bad) { if (s.safe) continue; o.gone = true; s.lives--; s.combo = 0; s.safe = 1.3; boom(s.x, H - 46, '#ff5c5c', 26); if (s.lives <= 0) { paintTop(); end(); return; } }
          else { o.gone = true; s.combo++; s.score += (o.gold ? 60 : 10) + Math.min(30, Math.floor(s.combo / 5) * 5); boom(o.x, o.y, o.gold ? '#ffd54a' : acc, 10); }
        } else if (!o.bad && !o.gone && o.y > H + 20) { s.combo = 0; o.gone = true; }
      }
      s.things = s.things.filter(o => !o.gone && o.y < H + 40);
      s.bits = s.bits.filter(b => (b.l -= dt) > 0); s.bits.forEach(b => { b.x += b.vx * dt; b.y += b.vy * dt; });
      paintTop();
    };
    const draw = () => {
      x.globalAlpha = 1; x.fillStyle = '#060913'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#fff'; for (const b of back) { b[1] += b[2] * (st.on ? 1.6 : .3); if (b[1] > H) { b[1] = 0; b[0] = Math.random() * W; } x.globalAlpha = .15 + b[2] * .25; x.fillRect(b[0], b[1], b[2], b[2]); }
      x.globalAlpha = 1;
      for (const o of st.things) {
        if (o.bad) { const g = x.createLinearGradient(o.x, o.y - o.r * 4, o.x, o.y); g.addColorStop(0, 'transparent'); g.addColorStop(1, 'rgba(255,120,60,.75)'); x.fillStyle = g; x.beginPath(); x.moveTo(o.x - o.r * .8, o.y); x.lineTo(o.x, o.y - o.r * 4); x.lineTo(o.x + o.r * .8, o.y); x.fill(); x.fillStyle = '#8a5a48'; x.beginPath(); x.arc(o.x, o.y, o.r, 0, 6.283); x.fill(); x.fillStyle = 'rgba(0,0,0,.25)'; x.beginPath(); x.arc(o.x - o.r * .3, o.y + o.r * .2, o.r * .3, 0, 6.283); x.fill(); }
        else { x.fillStyle = o.gold ? '#ffd54a' : acc; star(o.x, o.y, o.r, o.a); }
      }
      for (const b of st.bits) { x.globalAlpha = Math.max(0, b.l * 2); x.fillStyle = b.c; x.fillRect(b.x - 2, b.y - 2, 4, 4); }
      x.globalAlpha = st.safe && Math.floor(st.safe * 12) % 2 ? .35 : 1;
      x.save(); x.translate(st.x, H - 46); x.rotate(clamp((st.tx - st.x) / 260, -.5, .5));
      x.fillStyle = '#ffb347'; x.beginPath(); x.moveTo(-7, 14); x.lineTo(0, 24 + Math.random() * 12); x.lineTo(7, 14); x.fill();
      x.fillStyle = acc2; x.beginPath(); x.moveTo(-22, 16); x.lineTo(0, -4); x.lineTo(22, 16); x.closePath(); x.fill();
      x.fillStyle = acc; x.beginPath(); x.moveTo(0, -26); x.lineTo(11, 14); x.lineTo(-11, 14); x.closePath(); x.fill(); x.restore();
      if (st.combo >= 5 && st.on) { x.globalAlpha = .9; x.fillStyle = '#fff'; x.font = '700 20px "Segoe UI"'; x.textAlign = 'center'; x.fillText('Serie x' + st.combo, st.x, H - 88); }
      x.globalAlpha = 1;
    };
    const loop = now => {
      if (!bg.isConnected || bg.classList.contains('out')) { stop(); return; }
      raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
      if (document.hidden) return; if (st.on) step(dt); draw();
    };
    const kd = e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (/^(ArrowLeft|ArrowRight|a|d)$/.test(k)) { keys[k] = e.type === 'keydown'; e.preventDefault(); } };
    const stop = () => { cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', kd); };
    const bind = () => { const b = $('[data-mgo]', over); if (b) b.onclick = () => { reset(); over.hidden = true; paintTop(); }; };
    addEventListener('keydown', kd); addEventListener('keyup', kd); bg._gone = arcBack;
    cv.addEventListener('mousemove', e => { const r = cv.getBoundingClientRect(); st.tx = (e.clientX - r.left) / r.width * W; });
    reset(); st.on = false; bind(); raf = requestAnimationFrame(loop);
    if (TEST) window.__mini = { end: n => { reset(); st.score = n; end(); }, start: () => { reset(); over.hidden = true; }, st: () => st };
  }, 'mg-modal');
}
