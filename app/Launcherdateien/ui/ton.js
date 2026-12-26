/* Titan Launcher – Lautstaerke je Spiel (ab 3.3.48). Der Regler ist genau die Lautstaerke, die Windows sich je Programm merkt (Lautstaerke-Mixer).
   Alles Wichtige macht das Programm (Ton.cs): Spiele erkennen, setzen, merken (Daten\lautstaerke.json), Aenderungen aus dem Windows-Mixer uebernehmen.
   Hier: Regler auf der Spiel-Seite und unter Einstellungen > Töne. Nachrichten: volOrte, vol, volAlle, volStand hin, vol zurueck. */
const TON = { w: {}, an: [], hand: {}, orte: '' };   // w: id -> { v: 0..1, m: stumm }, an: Spiele, die gerade Ton haben, hand: wann hier zuletzt gedreht wurde

/* Der Regler hat 200 Schritte: links von 0 bis 20 % ganz fein (0,2er-Schritte), rechts von 20 bis 100 % */
const tonPos = v => v <= .2 ? Math.round(v * 500) : 100 + Math.round((v - .2) * 125);
const tonVol = p => Math.round((p <= 100 ? p / 500 : .2 + (p - 100) / 125) * 1e4) / 1e4;
const tonZahl = v => { const p = v * 100; return (p > 0 && p < 9.95 ? (Math.round(p * 10) / 10).toFixed(1).replace('.0', '').replace('.', ',') : Math.round(p)) + ' %'; };
const tonOf = id => TON.w[id] || { v: 1, m: false };
/* Fuer welche Spiele es einen Regler gibt: alles aus der Bibliothek, was noch dabei ist */
const tonSpiele = () => libNow().filter(g => !isOld(g.id));

/* Welche Spiele liegen wo? Das Programm erkennt daran, welcher Ton zu welchem Spiel gehoert */
function tonOrte() {
  if (!host.ok || !scanned) return;
  const l = BUILTIN_GAMES.filter(b => SCAN[b.id] && SCAN[b.id].inst).map(b => ({ id: b.id, dir: SCAN[b.id].dir }))
    .concat(S ? S.games.filter(g => !builtin(g) && g.path).map(g => ({ id: g.id, exe: g.path })) : []), j = JSON.stringify(l);
  if (j === TON.orte) return;
  TON.orte = j; host.send({ t: 'volOrte', spiele: l });
}

/* Ein Regler. id = Spiel oder "*" fuer alle */
function tonHtml(id, name) {
  return '<div class="ton" data-ton="' + esc(id) + '"><button class="btn btn-icon ton-m" data-tonm="' + esc(id) + '"></button><input type="range" min="0" max="200" step="1" data-tonr="' + esc(id) + '" aria-label="Lautstärke ' + esc(name) + '"><em></em></div>';
}
function tonCard(g) {
  return '<div class="d-card ton-card"><h3>' + icon('vol') + 'Lautstärke</h3>' + tonHtml(g.id, g.name) + '<div class="ton-sk"><span>0</span><span>20 %</span><span>100 %</span></div><p data-tonst="' + esc(g.id) + '"></p></div>';
}
function tonSetHtml() {
  const l = tonSpiele();
  return '<div class="opts ton-set"><div class="opt wide"><div><b>Alle Spiele</b><span>Stellt alle auf einmal, auch neue Spiele</span></div>' + tonHtml('*', 'Alle Spiele') + '</div>' +
    l.map(g => '<div class="opt"><div><b>' + esc(g.name) + '</b><span data-tonst="' + esc(g.id) + '" data-kurz="1"></span></div>' + tonHtml(g.id, g.name) + '</div>').join('') + '</div>';
}
/* Was der Regler "Alle Spiele" zeigt: den gemeinsamen Wert, sonst die Mitte und "gemischt" */
function tonAlle() {
  const l = tonSpiele().map(g => tonOf(g.id)); if (!l.length) return { v: 1, m: false };
  const m = l.every(x => x.m), v = l[0].v;
  return l.every(x => x.v === v && x.m === l[0].m) ? { v, m } : { v: tonVol(Math.round(l.reduce((a, x) => a + tonPos(x.v), 0) / l.length)), m, mix: !m };
}
/* Alle Regler, die gerade zu sehen sind, auf den Stand bringen */
function tonSync() {
  $$('[data-ton]').forEach(e => {
    const id = e.dataset.ton, w = id === '*' ? tonAlle() : tonOf(id), r = $('input', e), b = $('button', e), p = tonPos(w.v), t = w.m ? 'Stumm' : w.mix ? 'gemischt' : tonZahl(w.v), st = w.m || !w.v;
    if (+r.value !== p) r.value = p;
    r.style.setProperty('--p', p / 2 + '%'); r.setAttribute('aria-valuetext', t); e.classList.toggle('aus', w.m); $('em', e).textContent = t;
    if (b.dataset.st !== String(+st)) { b.dataset.st = +st; b.innerHTML = icon(st ? 'mute' : 'vol'); }
    b.title = st ? 'Ton wieder an' : 'Stumm'; b.setAttribute('aria-label', 'Stumm'); b.setAttribute('aria-pressed', String(st));
  });
  $$('[data-tonst]').forEach(e => { const y = TON.an.indexOf(e.dataset.tonst) >= 0, k = e.dataset.kurz; e.textContent = y ? (k ? 'Läuft gerade' : 'Läuft gerade, du hörst den Unterschied sofort.') : k ? '' : 'Nur für dieses Spiel. Bleibt gemerkt.'; e.classList.toggle('on', y); });
}
/* v und m: neuer Wert. Der Regler schickt beim Ziehen oft, das Programm nimmt immer den letzten */
function tonSetz(id, v, m) {
  if (id === '*') {
    const ids = [...new Set(BUILTIN_GAMES.map(b => b.id).concat(tonSpiele().map(g => g.id)))];
    ids.forEach(i => { TON.w[i] = { v, m }; TON.hand[i] = Date.now(); }); host.send({ t: 'volAlle', v, m, ids });
  } else { TON.w[id] = { v, m }; TON.hand[id] = Date.now(); host.send({ t: 'vol', id, v, m }); }
  tonSync();
}
/* Nachricht vom Programm: Stand nach dem Start, oder jemand hat im Windows-Mixer gedreht. Was man hier gerade anfasst, geht vor */
function tonGot(m) {
  let spaeter = false;
  for (const id in (m.spiele || {})) if (Date.now() - (TON.hand[id] || 0) > 800) TON.w[id] = { v: +m.spiele[id].v, m: !!m.spiele[id].m }; else spaeter = true;
  if (spaeter) { clearTimeout(TON.t); TON.t = setTimeout(() => host.send({ t: 'volStand' }), 900); }   // gleich nochmal fragen, sonst fehlt eine Aenderung aus dem Windows-Mixer
  TON.an = m.an || []; tonSync();
}
document.addEventListener('input', e => { const r = e.target.closest && e.target.closest('[data-tonr]'); if (r) tonSetz(r.dataset.tonr, tonVol(+r.value), false); });   // drehen macht den Ton wieder an
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-tonm]'); if (!b) return;
  const id = b.dataset.tonm, w = id === '*' ? tonAlle() : tonOf(id);
  if (id === '*' && w.mix) { const ids = tonSpiele().map(g => g.id); ids.forEach(i => tonSetz(i, tonOf(i).v, true)); return; }   // verschieden laut: nur stumm schalten, die Werte bleiben
  if (id === '*') { const ids = tonSpiele(); if (!ids.every(g => tonOf(g.id).v === w.v)) { ids.forEach(g => tonSetz(g.id, tonOf(g.id).v, !w.m)); return; } }
  if (!w.v) tonSetz(id, .1, false);   // stand auf 0 %: wieder leise an
  else tonSetz(id, w.v, !w.m);
});
