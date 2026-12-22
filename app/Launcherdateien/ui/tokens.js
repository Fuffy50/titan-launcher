/* Titan Launcher – Tokens: sammelt man furs Zocken, fuer Tagesaufgaben, Level und ueber Codes. Seit 3.3 (Wunsch 22.12.2026) kostet kein Spiel
   mehr Tokens. Die Sperre gibt es im Code noch: Sie greift nur, wenn ein Spiel in data.js wieder ein cost bekommt. Alles liegt im Konto unter S.tok und bleibt auf diesem PC. Wird vor app.js geladen.
   S.tok = { have, got, spent, open: { spielId: zeit }, codes: [Pruefsumme], free: 1 (ab 3.3: ausgegebene Tokens sind zurueck) }
   Codes: updates.json "codes": [{ h: Pruefsumme, n: Tokens }]. Dort stehen nur langsame Pruefsummen (PBKDF2), nie die Codes selbst.
   Neue Codes: tools\codes.mjs. Ohne eigenen Server kann ein Code nur "einmal pro Konto" gelten, nicht "einmal auf der ganzen Welt". */
'use strict';

const TOK_START = 50, TOK_DAY = 150, TOK_QUEST = 15, TOK_LEVEL = 25;   // Startgeschenk, Hoechstzahl pro Tag furs Spielen, Aufgabe, Level

function tokCost(id) { const b = catalog(id); return (b && b.cost) || 0; }
function tokNew() { return { have: TOK_START, got: TOK_START, spent: 0, open: {}, codes: [], free: 1 }; }
/* Konten von vor 3.0: bisherige Spielzeit zaehlt mit (hoechstens 300) */
function tokOf(a) {
  a = a || S; if (!a) return null;
  if (!a.tok || typeof a.tok !== 'object') {
    a.tok = tokNew();
    const n = Math.min(300, Math.floor((a.games || []).reduce((s, g) => s + (g.playSecs || 0), 0) / 60));
    a.tok.have += n; a.tok.got += n;
  }
  const t = a.tok, d = tokNew();
  if (!t.free) { t.free = 1; t.back = t.spent > 0 ? Math.round(t.spent) : 0; t.have = (t.have || 0) + t.back; t.spent = 0; t.news = 1; delete t.paid; }   // alle Spiele frei: Ausgegebenes kommt einmal zurueck
  for (const k in d) if (t[k] == null) t[k] = k === 'have' || k === 'got' ? 0 : d[k];
  return t;
}
/* Einmal Bescheid sagen: Spiele kosten nichts mehr */
function tokNews() {
  const t = tokOf(); if (!t.news) return; const n = t.back || 0; delete t.news; delete t.back; save();
  toast('Alle Spiele sind wieder frei', 'Zum Zocken brauchst du keine Tokens mehr.' + (n ? ' Deine ' + n + ' Tokens fürs Freischalten hast du zurück.' : ''), 'token');
}
/* Gesperrt: Knopf wackelt, dann kommt das Fenster mit "Nee, geht nicht" */
function tokNo(id, el) { if (el && el.isConnected) { shake(el); setTimeout(() => tokAsk(id), 260); } else tokAsk(id); }
function tokLocked(id) { return !!(S && tokCost(id) && !tokOf().open[id]); }
function tokAdd(a, n) { const t = tokOf(a); n = Math.max(0, Math.round(n)); t.have += n; t.got += n; save(); if (a === S) tokPaint(); return n; }
/* Nach jeder Runde: 1 Token pro gespielter Minute (nur Spiele aus dem Katalog), zurueck kommt, wie viele es waren */
function tokPlayed(a, id, secs) {
  if (!catalog(id)) return 0;
  const d = plusOf(a).day; d.tsecs = (d.tsecs || 0) + secs;
  const due = Math.min(TOK_DAY, Math.floor(d.tsecs / 60)) - (d.tok || 0);
  if (due <= 0) return 0;
  d.tok = (d.tok || 0) + due;
  return tokAdd(a, due);
}
function tokPaint() { if (!S) return; $$('[data-tokhave]').forEach(e => { e.textContent = tokOf().have; }); renderSidebar(); updateRunUI(); }
const tokPill = n => '<span class="tok">' + icon('token') + n + '</span>';

/* ---------- Freischalten ---------- */
function tokAsk(id) {
  const b = catalog(id), t = tokOf(), cost = tokCost(id), ok = t.have >= cost, miss = cost - t.have;
  modal('<div class="tk"><button class="bw-x" data-close aria-label="Schließen">' + icon('x') + '</button><div class="tk-pic">' + coverImg(catGame(id), 'hero') + '<div class="shade"></div><b>' + esc(b.name) + '</b></div>' +
    '<h2>' + (ok ? 'Freischalten?' : icon('lock') + 'Nee, geht nicht') + '</h2><p>' + (ok ? 'Danach gehört das Spiel für immer zu deinem Konto.' : 'Dir fehlen noch <b>' + miss + (miss === 1 ? ' Token' : ' Tokens') + '</b>. Zock eine Runde, mach die Tagesaufgaben oder lös einen Code ein.') + '</p>' +
    '<div class="tk-bar">' + bar(Math.min(t.have, cost), cost) + '<div><span>Du hast ' + tokPill(t.have) + '</span><span>Kostet ' + tokPill(cost) + '</span></div></div>' +
    '<div class="su-acts">' + (ok ? '<button class="btn btn-ghost" data-close>Später</button><button class="btn btn-play" data-tokbuy>' + icon('lock') + 'Freischalten</button>'
      : '<button class="btn btn-ghost" data-tokcode>' + icon('gift') + 'Code einlösen</button><button class="btn btn-play" data-tokearn>' + icon('bolt') + 'Tokens verdienen</button>') + '</div></div>', (bg, close) => {
    const on = (s, f) => { const e = $(s, bg); if (e) e.onclick = f; };
    on('[data-tokbuy]', () => { close(); tokBuy(id); });
    on('[data-tokearn]', () => { closeModals(); go('profile'); });
    on('[data-tokcode]', () => { closeModals(); go('profile'); setTimeout(() => { const i = $('#tokCode'); if (i) { i.scrollIntoView({ block: 'center' }); i.focus(); } }, 350); });
  }, 'small tk-modal');
  if (TEST) host.send({ t: 'log', msg: 'tokAsk ' + id + ' ' + t.have + '/' + cost });
}
function tokBuy(id) {
  const t = tokOf(), cost = tokCost(id); if (!tokLocked(id) || t.have < cost) return false;
  t.have -= cost; t.spent += cost; t.open[id] = Date.now(); save(); tlog('Freigeschaltet: ' + id);
  toast(catalog(id).name + ' freigeschaltet!', 'Viel Spaß damit. Du hast noch ' + t.have + ' Tokens.', 'token'); burst();
  tokPaint(); refreshSoft(); updateRunUI();
  if (SCAN[id] && SCAN[id].inst) { addToLibrary(id); refreshSoft(); updateRunUI(); } else startDownload(id);
  return true;
}

/* ---------- Codes ---------- */
const tokNorm = s => { const c = String(s || '').toUpperCase().replace(/^\s*TOKEN/, '').replace(/[^A-Z0-9]/g, ''); return c.length === 8 ? c : ''; };
async function tokHash(code) {
  const e = new TextEncoder(), k = await crypto.subtle.importKey('raw', e.encode(code), 'PBKDF2', false, ['deriveBits']);
  const b = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: e.encode('titan-token-1'), iterations: 200000 }, k, 128);
  return Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
}
/* Antwort: '' = hat geklappt, sonst der Grund */
async function tokRedeem(text) {
  const a = S, code = tokNorm(text); if (!code) return 'So sieht ein Code aus: TOKEN-ABCD-EFGH';
  if (!ONLINE) return 'Dafür brauchst du Internet. Versuch es gleich nochmal.';
  const h = await tokHash(code), c = (Array.isArray(ONLINE.codes) ? ONLINE.codes : []).find(x => x && x.h === h), n = c ? clamp(Math.floor(+c.n) || 0, 0, 1000) : 0;
  if (!n) return 'Den Code gibt es nicht. Schau nochmal genau hin.';
  if (a !== S) return '';
  const t = tokOf(); if (t.codes.indexOf(h) >= 0) return 'Den Code hast du schon eingelöst.';
  t.codes.push(h); tokAdd(S, n); tlog('Token-Code eingeloest: +' + n);
  toast('+' + n + ' Tokens!', 'Code eingelöst. Du hast jetzt ' + t.have + ' Tokens.', 'token'); burst();
  return '';
}

/* ---------- Karte auf der Profil-Seite ---------- */
function tokCardHtml() {
  const t = tokOf(), d = plusOf().day, lock = BUILTIN_GAMES.filter(b => tokLocked(b.id));
  return '<div class="set-card tok-card rv"><h3>' + icon('token') + 'Tokens</h3><p class="sub">Die sammelst du beim Zocken. Spiele kosten keine Tokens.</p><div class="tok-two"><div class="tok-l"><div class="tok-big">' + icon('token') + '<b data-tokhave>' + t.have + '</b></div>' +
    '<ul><li><b>+1</b>pro Minute zocken<em>heute ' + (d.tok || 0) + ' von ' + TOK_DAY + '</em></li><li><b>+' + TOK_QUEST + '</b>pro Tagesaufgabe</li><li><b>+' + TOK_LEVEL + '</b>pro Level</li></ul></div>' +
    '<div class="tok-r"><b>Code einlösen</b><div class="fr-code"><input class="inp" id="tokCode" placeholder="TOKEN-…" maxlength="24" spellcheck="false" autocomplete="off"><button class="btn btn-play btn-sm" data-tokx="code">Einlösen</button></div><p class="fr-err" id="tokErr"></p>' +
    (lock.length ? '<b>Noch gesperrt</b><div class="tok-games">' + lock.map(b => '<button data-tokx="ask" data-id="' + b.id + '">' + coverImg(catGame(b.id), 'cover') + '<div><b>' + esc(b.name) + '</b>' + bar(Math.min(t.have, b.cost), b.cost) + '</div>' + tokPill(b.cost) + '</button>').join('') + '</div>' : '<p class="tok-all">' + icon('check') + 'Alle Spiele sind frei.</p>') + '</div></div></div>';
}
/* Karte auf der Seite eines gesperrten Spiels */
function tokSideHtml(id) {
  const t = tokOf(), cost = tokCost(id);
  return '<div class="d-card tok-side"><div class="irow">' + icon('lock') + '<div><b>Mit Tokens freischalten</b><span>' + (t.have >= cost ? 'Du hast genug Tokens.' : 'Dir fehlen noch ' + (cost - t.have) + ' Tokens.') + '</span></div></div>' + bar(Math.min(t.have, cost), cost) + '<p>' + tokPill(t.have) + '<span>von</span>' + tokPill(cost) + '</p></div>';
}
document.addEventListener('click', async e => {
  const el = e.target.closest && e.target.closest('[data-tokx]'); if (!el || !S) return;
  if (el.dataset.tokx === 'ask') { tokAsk(el.dataset.id); return; }
  const i = $('#tokCode'), er = $('#tokErr'); if (!i || el.disabled) return;
  el.disabled = true; er.textContent = '';
  let msg; try { msg = await tokRedeem(i.value); } catch (x) { msg = 'Das hat nicht geklappt. Versuch es nochmal.'; tlog('Token-Code: ' + (x && x.message || x)); }
  el.disabled = false; er.textContent = msg;
  if (TEST) host.send({ t: 'log', msg: 'tokRedeem ' + (msg || 'ok') });
  if (msg) shake(i); else { i.value = ''; i.blur(); if (page.name === 'profile') render(true); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'tokCode') { const b = $('[data-tokx="code"]'); if (b) b.click(); } });
