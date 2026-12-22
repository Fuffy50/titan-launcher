/* Titan Launcher – Arcade: 9 Mini-Spiele, Spiel des Tages, Tagesgeschenk, "Heute fuer dich", Zusammenfassung nach dem Zocken und Spielzeit-Wecker.
   Rekorde stehen im Konto unter S.plus.arc[id] = { r: Rekord, n: Runden, m: groesste Kachel (2048), s: Serie (Vier gewinnt) }.
   XP aus Mini-Spielen: zusammen hoechstens ARC_XP pro Tag, Tokens gibt es dafuer nicht. Wird vor app.js geladen.

   Neues Mini-Spiel: eine Zeile in ARC und eine Funktion in ARC_GO, die arcOpen(id, { help, start, step, draw, key, tap }) aufruft.
   dom: true = Spielfeld aus HTML (g.board) statt Zeichenflaeche (g.x, 960 x 540). Am Ende g.end(Ergebnis, { pts: XP }) rufen. */
'use strict';

const ARC_XP = 120;
const ARC = [
  { id: 'stern', e: '🌟', n: 'Sternenjagd', s: 'Fang Sterne, weich Kometen aus', u: 'Punkte', c: ['#3b2a8c', '#0f1a4a'] },
  { id: 'snake', e: '🐍', n: 'Snake', s: 'Friss Äpfel und werd immer länger', u: 'Punkte', c: ['#1d7a4a', '#0b2f2a'] },
  { id: 'block', e: '🧱', n: 'Blockbrecher', s: 'Schieß die ganze Mauer weg', u: 'Punkte', c: ['#a4452c', '#3a1524'] },
  { id: 'turm', e: '🏗️', n: 'Turmbau', s: 'Stapel so hoch du kannst', u: 'Etagen', c: ['#b07a1e', '#3a2410'] },
  { id: 'flug', e: '🚀', n: 'Düsenflug', s: 'Flieg durch die Lücken', u: 'Punkte', c: ['#1f6fb0', '#0c2140'] },
  { id: 'zahl', e: '🔢', n: '2048', s: 'Schieb gleiche Zahlen zusammen', u: 'Punkte', c: ['#b0762a', '#4a2a12'] },
  { id: 'memo', e: '🃏', n: 'Memory', s: 'Finde alle Paare mit wenig Zügen', u: 'Züge', low: true, c: ['#8a2f7a', '#2a1240'] },
  { id: 'blitz', e: '⚡', n: 'Reaktionstest', s: 'Wie schnell bist du wirklich?', u: 'ms', low: true, c: ['#b09a1e', '#3a3a10'] },
  { id: 'vier', e: '🔴', n: 'Vier gewinnt', s: 'Du gegen den Computer', u: 'in Folge', c: ['#b02a45', '#3a1030'] }
];
const arcOf = id => ARC.find(a => a.id === id);
function arcRec(id) { const p = plusOf(); return id === 'stern' ? p.best : (p.arc[id] || {}).r || 0; }
function arcRecTxt(id) { const r = arcRec(id); return r ? 'Rekord ' + r.toLocaleString('de-DE') + ' ' + arcOf(id).u : 'Noch kein Rekord'; }
/* Spiel des Tages: doppelte XP, fuer alle gleich */
function arcToday() { let h = 3; for (const c of dayKey()) h = (h * 37 + c.charCodeAt(0)) >>> 0; return ARC[h % ARC.length].id; }
/* Runde fertig: Rekord, XP und Tageswerte eintragen */
function arcDone(id, score, pts, ex) {
  const a = arcOf(id), p = plusOf(), d = p.day, r = p.arc[id] && typeof p.arc[id] === 'object' ? p.arc[id] : (p.arc[id] = { r: 0, n: 0 });
  const rec = score > 0 && (a.low ? !r.r || score < r.r : score > (r.r || 0)); if (rec) r.r = score;
  r.n = (r.n || 0) + 1; Object.assign(r, ex); d.arc[id] = a.low ? 1 : Math.max(d.arc[id] || 0, score);
  const want = Math.max(0, Math.round(pts || 0)) * (arcToday() === id ? 2 : 1), xp = Math.min(want, Math.max(0, ARC_XP - d.xpMini)); d.xpMini += xp; p.xp += xp; save();
  return { rec, xp, cap: xp < want };
}
/* Beim Zumachen: Seite dahinter auf den neuen Stand bringen */
function arcBack() { setTimeout(() => { if (!S) return; if (page.name === 'arcade' || page.name === 'profile') render(true); else if (page.name === 'home') refreshSoft(); }, 60); }
function arcPlay(id) { if (!S) return; if (id === 'stern') miniGame(); else if (ARC_GO[id]) ARC_GO[id](); }

/* ================= Gemeinsamer Rahmen: Fenster, Schleife, Tasten, Funken, Start- und Endbild ================= */
function arcOpen(id, o) {
  const a = arcOf(id);
  modal('<div class="mg mg-' + id + '"><div class="mg-top"><b>' + esc(a.n) + '</b><span data-ms>0</span><i data-ml></i><em></em><button data-close class="mg-x" aria-label="Schließen">' + icon('x') + '</button></div>' +
    (o.dom ? '<div class="mg-b"></div>' : '<canvas width="960" height="540"' + (o.cursor ? ' style="cursor:default"' : '') + '></canvas>') + '<div class="mg-o"></div></div>', bg => {
    const over = $('.mg-o', bg), cv = $('canvas', bg), c = accCols(), W = 960, H = 540; let raf = 0, last = 0;
    const g = {
      id, bg, W, H, x: cv && cv.getContext('2d'), board: $('.mg-b', bg), acc: c[0] || '#a5f3fc', acc2: c[1] || '#5fb4d6', keys: {}, bits: [], on: false, t: 0, score: 0, run: 0, mx: W / 2, my: H / 2, hold: false,
      set(s, info) { g.score = s; $('[data-ms]', bg).textContent = s.toLocaleString('de-DE'); if (info != null) $('[data-ml]', bg).textContent = info; },
      boom(x, y, col, n, v) { for (let i = 0; i < n; i++) { const w = Math.random() * 6.283, q = (v || 200) * (.25 + Math.random() * .75); g.bits.push({ x, y, vx: Math.cos(w) * q, vy: Math.sin(w) * q, l: .35 + Math.random() * .3, c: col }); } },
      box(x, y, w, h, r) { g.x.beginPath(); g.x.roundRect(x, y, w, h, r); g.x.fill(); },
      text(s, x, y, px, col, al) { g.x.fillStyle = col || '#fff'; g.x.font = '800 ' + px + 'px "Segoe UI",sans-serif'; g.x.textAlign = al || 'center'; g.x.fillText(s, x, y); },
      after(ms, f) { const r = g.run; setTimeout(() => { if (g.run === r && live()) f(); }, ms); },
      end(score, e) {
        if (!g.on) return; g.on = false; e = e || {}; const r = arcDone(id, score, e.pts, e.ex);
        SFX.play(e.bad ? 'err' : 'toast'); rec();
        show('<h2>' + esc(e.title || (r.rec ? 'Neuer Rekord!' : 'Vorbei')) + '</h2><p>' + (e.text || '<b class="mg-sc">' + score.toLocaleString('de-DE') + '</b> ' + esc(a.u)) + (r.xp ? ' · +' + r.xp + ' XP' : '') + (r.cap ? '<br><small>Mehr als ' + ARC_XP + ' XP am Tag gibt es hier nicht. Morgen geht es weiter.</small>' : '') + '</p>', true);
        if ((r.rec && (e.win || a.low || score > 20)) || (e.win && id === 'vier')) burst(); checkQuests();
      }
    };
    const live = () => bg.isConnected && !bg.classList.contains('out');
    const rec = () => { $('.mg-top em', bg).textContent = (arcToday() === id ? 'Heute doppelte XP · ' : '') + arcRecTxt(id); };
    const start = arg => { g.run++; g.on = true; g.t = 0; g.bits = []; g.keys = {}; g.hold = false; over.hidden = true; if (document.activeElement) document.activeElement.blur(); g.set(0, ''); o.start(g, arg); };
    const show = (html, again) => {
      over.innerHTML = html + '<div class="mg-bt">' + (o.btns || [[again ? 'Nochmal' : 'Start', null]]).map((b, i) => '<button class="btn btn-play" data-mgs="' + i + '">' + (o.btns ? '' : icon(again ? 'refresh' : 'play')) + esc(b[0]) + '</button>').join('') + '</div>'; over.hidden = false;
      const bs = $$('[data-mgs]', over); bs.forEach((b, i) => { b.onclick = () => start(o.btns ? o.btns[i][1] : null); });
      if (again && !TEST) { bs.forEach(b => { b.disabled = true; }); setTimeout(() => bs.forEach(b => { b.disabled = false; }), 450); }   // sonst startet der letzte Klick gleich die naechste Runde
    };
    const paint = dt => {
      const x = g.x; x.globalAlpha = 1; o.draw(g, dt);
      g.bits = g.bits.filter(b => (b.l -= dt) > 0); for (const b of g.bits) { b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 260 * dt; x.globalAlpha = Math.min(1, b.l * 3); x.fillStyle = b.c; x.fillRect(b.x - 2.5, b.y - 2.5, 5, 5); } x.globalAlpha = 1;
    };
    const loop = now => {
      if (!live()) return; raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (document.hidden) return;
      const stop = g.on && !TEST && !document.hasFocus();   // anderes Fenster vorne: Pause
      if (g.on && !stop && !g.man) { g.t += dt; o.step(g, dt); } paint(stop ? 0 : dt); if (stop) g.text('Pause', W / 2, H / 2, 54);
    };
    const kd = e => {
      if (e.ctrlKey || e.altKey || !live()) return; const k = e.key.length === 1 ? e.key.toLowerCase() : e.key, dn = e.type === 'keydown'; if (!/^(Arrow\w+|[wasd ]|[1-7]|Enter)$/.test(k)) return;
      if (!g.on) { if (dn && !e.repeat && (k === ' ' || k === 'Enter')) { const b = $('[data-mgs]:not(:disabled)', over); if (b && !o.btns) { e.preventDefault(); b.click(); } } return; }
      e.preventDefault(); g.keys[k] = dn; if (k === ' ' || k === 'ArrowUp' || k === 'w') g.hold = dn; if (dn && !e.repeat && o.key) o.key(g, k);
    };
    const pos = e => { const r = (cv || g.board).getBoundingClientRect(); g.mx = (e.clientX - r.left) / r.width * W; g.my = (e.clientY - r.top) / r.height * H; };
    const up = () => { g.hold = false; };
    addEventListener('keydown', kd, true); addEventListener('keyup', kd, true); addEventListener('pointerup', up);
    bg._gone = () => { cancelAnimationFrame(raf); removeEventListener('keydown', kd, true); removeEventListener('keyup', kd, true); removeEventListener('pointerup', up); if (g.on && o.quit) { g.on = false; o.quit(g); checkQuests(); } arcBack(); };
    if (cv) { cv.addEventListener('pointermove', e => { pos(e); g.mouse = true; }); cv.addEventListener('pointerdown', e => { if (e.button || !g.on) return; pos(e); g.hold = true; if (o.tap) o.tap(g); }); }
    rec(); if (o.idle) o.idle(g); show('<div class="mg-e">' + a.e + '</div><h2>' + esc(a.n) + '</h2><p>' + esc(o.help) + '</p>');
    if (cv) raf = requestAnimationFrame(loop);
    if (TEST) window.__arc = { g, o, start, step: (n, dt) => { g.man = true; for (let i = 0; i < n && g.on; i++) { g.t += dt || .016; o.step(g, dt || .016); } paint(.016); } };   // Test: Zeit von Hand weiterdrehen
  }, 'mg-modal');
}
const ARC_DIR = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1] };
function arcSky(g, a, b) { const x = g.x, l = x.createLinearGradient(0, 0, 0, g.H); l.addColorStop(0, a); l.addColorStop(1, b); x.fillStyle = l; x.fillRect(0, 0, g.W, g.H); }

const ARC_GO = {
  /* ---------- Snake ---------- */
  snake() {
    const C = 30, CW = 32, CH = 18, hit = (g, x, y) => g.s.some(p => p[0] === x && p[1] === y);
    const cell = g => { for (let i = 0; i < 4000; i++) { const x = Math.floor(Math.random() * CW), y = Math.floor(Math.random() * CH); if (!hit(g, x, y) && !(g.f && g.f[0] === x && g.f[1] === y)) return [x, y]; } return null; };
    const reset = g => { g.s = [[12, 9], [11, 9], [10, 9], [9, 9]]; g.d = [1, 0]; g.q = []; g.k = 0; g.n = 0; g.grow = 0; g.gold = null; g.f = null; g.f = cell(g); };
    arcOpen('snake', {
      help: 'Friss die Äpfel und werd immer länger. Durch die Wände kommst du durch, nur beißen darfst du dich nicht. Steuern mit den Pfeiltasten oder WASD.',
      idle: reset, start(g) { reset(g); g.set(0, '🍎 0'); },
      key(g, k) { const d = ARC_DIR[k], l = g.q.length ? g.q[g.q.length - 1] : g.d; if (!d || g.q.length > 2 || (d[0] && l[0]) || (d[1] && l[1])) return; g.q.push(d); },
      step(g, dt) {
        const iv = Math.max(.058, .135 - g.n * .0018); g.k += dt; if (g.gold && (g.gold[2] -= dt) <= 0) g.gold = null;
        while (g.k >= iv && g.on) {
          g.k -= iv; if (g.q.length) g.d = g.q.shift();
          const h = [(g.s[0][0] + g.d[0] + CW) % CW, (g.s[0][1] + g.d[1] + CH) % CH]; if (!g.grow) g.s.pop(); else g.grow--;
          if (hit(g, h[0], h[1])) { g.boom(h[0] * C + 15, h[1] * C + 15, '#ff5c5c', 40, 320); g.end(g.score, { pts: g.score / 12, bad: true }); return; }
          g.s.unshift(h);
          if (g.f && h[0] === g.f[0] && h[1] === g.f[1]) { g.n++; g.grow++; g.set(g.score + 10, '🍎 ' + g.n); g.boom(h[0] * C + 15, h[1] * C + 15, '#ff6b6b', 14); SFX.play('click'); g.f = cell(g); if (g.n % 5 === 0) { const q = cell(g); if (q) g.gold = [q[0], q[1], 6]; } if (!g.f) g.end(g.score, { pts: g.score / 12, win: true }); }
          else if (g.gold && h[0] === g.gold[0] && h[1] === g.gold[1]) { g.gold = null; g.grow++; g.set(g.score + 30); g.boom(h[0] * C + 15, h[1] * C + 15, '#ffd54a', 26); SFX.play('toast'); }
        }
      },
      draw(g) {
        const x = g.x; arcSky(g, '#0c1f1c', '#08130f'); x.fillStyle = 'rgba(255,255,255,.028)'; for (let i = 0; i < CW; i++) for (let j = i % 2; j < CH; j += 2) x.fillRect(i * C, j * C, C, C);
        const apple = (p, col, r) => { x.fillStyle = col; x.beginPath(); x.arc(p[0] * C + 15, p[1] * C + 16, r, 0, 6.283); x.fill(); x.fillStyle = '#6fd16f'; x.beginPath(); x.ellipse(p[0] * C + 19, p[1] * C + 4, 5, 2.6, -.5, 0, 6.283); x.fill(); };
        if (g.f) apple(g.f, '#ff5a5a', 11); if (g.gold && (g.gold[2] > 1.6 || Math.floor(g.gold[2] * 8) % 2)) apple(g.gold, '#ffd54a', 12);
        x.lineCap = x.lineJoin = 'round'; [[24, 'rgba(0,0,0,.35)'], [20, g.acc]].forEach(q => { x.strokeStyle = q[1]; x.lineWidth = q[0]; x.beginPath(); g.s.forEach((p, i) => { const l = g.s[i - 1], a = p[0] * C + 15, b = p[1] * C + 15; if (!l || Math.abs(l[0] - p[0]) + Math.abs(l[1] - p[1]) > 1) { x.moveTo(a, b); x.lineTo(a + .01, b); } else x.lineTo(a, b); }); x.stroke(); });
        const h = g.s[0], hx = h[0] * C + 15, hy = h[1] * C + 15, d = g.d; x.fillStyle = g.acc; x.beginPath(); x.arc(hx, hy, 13, 0, 6.283); x.fill();
        [-1, 1].forEach(s => { const ex = hx + d[0] * 5 - d[1] * 5 * s, ey = hy + d[1] * 5 + d[0] * 5 * s; x.fillStyle = '#fff'; x.beginPath(); x.arc(ex, ey, 4, 0, 6.283); x.fill(); x.fillStyle = '#000'; x.beginPath(); x.arc(ex + d[0] * 1.4, ey + d[1] * 1.4, 2, 0, 6.283); x.fill(); });
      }
    });
  },

  /* ---------- Blockbrecher ---------- */
  block() {
    const BW = 70, BH = 24, OX = 27, OY = 54, hearts = n => '❤️'.repeat(Math.max(0, n));
    const wall = g => { g.b = []; const rows = Math.min(7, 3 + g.lvl); for (let r = 0; r < rows; r++) for (let c = 0; c < 12; c++) g.b.push({ x: OX + c * 76, y: OY + r * 30, c: mixHex(g.acc, g.acc2, r / Math.max(1, rows - 1)), hp: g.lvl > 1 && r < Math.min(3, g.lvl - 1) ? 2 : 1, p: (rows - r) * 10 }); };
    const serve = g => { g.balls = [{ x: g.px, y: 480, vx: 0, vy: 0 }]; g.wait = 1.4; g.drops = []; }, speed = g => Math.min(780, 390 + g.lvl * 45 + g.t * 1.2);
    const go = g => { if (g.wait == null) return; g.wait = null; const w = -Math.PI / 2 + (Math.random() - .5) * .9; g.balls[0].vx = Math.cos(w); g.balls[0].vy = Math.sin(w); };
    const reset = g => { g.px = g.W / 2; g.pw = 140; g.wide = 0; g.lives = 3; g.lvl = 1; wall(g); serve(g); };
    arcOpen('block', {
      help: 'Lass den Ball nicht runterfallen und schieß alle Steine weg. Steuern mit der Maus oder den Pfeiltasten. Fang die Kapseln: Sie machen dich breiter oder geben dir mehr Bälle.',
      idle: reset, start(g) { reset(g); g.set(0, hearts(3)); }, tap: go, key(g, k) { if (k === ' ' || k === 'ArrowUp') go(g); },
      step(g, dt) {
        const l = g.keys.ArrowLeft || g.keys.a, r = g.keys.ArrowRight || g.keys.d; if (l || r) { g.px += (r ? 1 : -1) * 780 * dt; g.mouse = false; } else if (g.mouse) g.px = g.mx;
        g.wide = Math.max(0, g.wide - dt); g.pw += ((g.wide ? 220 : 140) - g.pw) * Math.min(1, dt * 8); g.px = clamp(g.px, g.pw / 2 + 4, g.W - g.pw / 2 - 4);
        if (g.wait != null) { g.balls[0].x = g.px; if ((g.wait -= dt) <= 0) go(g); return; }
        const v = speed(g), n = Math.ceil(v * dt / 6), q = v * dt / n; let lv = false;
        for (const b of g.balls) for (let i = 0; i < n && !b.out; i++) {
          for (const ax of ['x', 'y']) {
            b[ax] += b['v' + ax] * q; const s = g.b.find(s => s.hp > 0 && b.x > s.x - 7 && b.x < s.x + BW + 7 && b.y > s.y - 7 && b.y < s.y + BH + 7);
            if (s) { b['v' + ax] *= -1; b[ax] += b['v' + ax] * q; s.hp--; SFX.play('click'); if (s.hp <= 0) { g.set(g.score + s.p); g.boom(s.x + BW / 2, s.y + BH / 2, s.c, 9, 180); if (Math.random() < .13) g.drops.push({ x: s.x + BW / 2, y: s.y, k: Math.random() < .5 ? 'w' : 'm' }); } }
          }
          if (b.x < 8) { b.x = 8; b.vx = Math.abs(b.vx); } if (b.x > g.W - 8) { b.x = g.W - 8; b.vx = -Math.abs(b.vx); } if (b.y < 8) { b.y = 8; b.vy = Math.abs(b.vy); }
          if (b.vy > 0 && b.y > 492 && b.y < 512 && Math.abs(b.x - g.px) < g.pw / 2 + 8) { const w = -Math.PI / 2 + clamp((b.x - g.px) / (g.pw / 2), -1, 1) * 1.08; b.vx = Math.cos(w); b.vy = Math.sin(w); b.y = 491; SFX.play('hover'); }
          if (Math.abs(b.vy) < .12) { b.vy = b.vy < 0 ? -.12 : .12; }   // nie endlos waagerecht
          if (b.y > g.H + 20) b.out = true;
        }
        g.b = g.b.filter(s => s.hp > 0); g.balls = g.balls.filter(b => !b.out);
        for (const d of g.drops) { d.y += 170 * dt; if (d.y > 486 && d.y < 520 && Math.abs(d.x - g.px) < g.pw / 2 + 14) { d.y = 999; SFX.play('toast'); g.boom(d.x, 496, '#ffd54a', 14); if (d.k === 'w') g.wide = 12; else g.balls.slice(0, 3).forEach(b => [-.5, .5].forEach(t => { const w = Math.atan2(b.vy, b.vx) + t; g.balls.push({ x: b.x, y: b.y, vx: Math.cos(w), vy: Math.sin(w) }); })); } }
        g.drops = g.drops.filter(d => d.y < g.H + 20);
        if (!g.b.length) { g.lvl++; g.set(g.score + 100); wall(g); serve(g); lv = true; burst(null, null, 50); }
        if (!g.balls.length && !lv) { g.lives--; g.set(g.score, hearts(g.lives)); if (g.lives <= 0) g.end(g.score, { pts: g.score / 60 }); else serve(g); }
      },
      draw(g) {
        const x = g.x; arcSky(g, '#1a1020', '#0a0710');
        for (const s of g.b) { x.globalAlpha = s.hp > 1 ? 1 : .88; x.fillStyle = s.c; g.box(s.x, s.y, BW, BH, 6); x.fillStyle = 'rgba(255,255,255,.22)'; g.box(s.x + 3, s.y + 3, BW - 6, 5, 3); if (s.hp > 1) { x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.roundRect(s.x + 1, s.y + 1, BW - 2, BH - 2, 6); x.stroke(); } }
        x.globalAlpha = 1; for (const d of g.drops) { x.fillStyle = d.k === 'w' ? '#4ade80' : '#ffd54a'; g.box(d.x - 22, d.y - 9, 44, 18, 9); g.text(d.k === 'w' ? '↔' : '●●●', d.x, d.y + 5, 13, '#1a1020'); }
        x.fillStyle = g.wide ? '#4ade80' : g.acc; g.box(g.px - g.pw / 2, 500, g.pw, 14, 7); x.fillStyle = '#fff'; for (const b of g.balls) { x.beginPath(); x.arc(b.x, b.y, 8, 0, 6.283); x.fill(); }
        if (g.on && g.wait != null) g.text('Level ' + g.lvl, g.W / 2, 380, 34, 'rgba(255,255,255,.75)');
      }
    });
  },

  /* ---------- Turmbau ---------- */
  turm() {
    const BH = 34, col = n => 'hsl(' + (195 + n * 9) % 360 + ',68%,58%)';
    const next = g => { const t = g.st[g.st.length - 1], n = g.st.length; g.cur = { w: t.w, x: n % 2 ? -t.w : g.W, d: n % 2 ? 1 : -1, v: Math.min(760, 250 + n * 11) }; };
    const reset = g => { g.st = [{ x: 330, w: 300 }]; g.chips = []; g.cam = 0; g.combo = 0; next(g); };
    const drop = g => {
      if (!g.on) return; const c = g.cur, t = g.st[g.st.length - 1], dx = c.x - t.x, y = g.H - 60 - g.st.length * BH + g.cam;
      if (Math.abs(dx) >= t.w) { g.chips.push({ x: c.x, y, w: c.w, vy: 0, c: col(g.st.length) }); g.cur = null; g.end(g.st.length - 1, { pts: (g.st.length - 1) * 1.3, bad: true }); return; }
      if (Math.abs(dx) < 7) { g.combo++; const w = g.combo >= 3 ? Math.min(300, t.w + 16) : t.w; g.st.push({ x: t.x - (w - t.w) / 2, w }); g.boom(t.x + t.w / 2, y + BH, '#ffffff', 16, 260); SFX.play('toast'); }
      else { g.combo = 0; const w = t.w - Math.abs(dx), x = Math.max(c.x, t.x); g.st.push({ x, w }); g.chips.push({ x: dx > 0 ? x + w : c.x, y, w: Math.abs(dx), vy: 0, c: col(g.st.length - 1) }); SFX.play('click'); }
      g.set(g.st.length - 1, g.combo > 1 ? '✨ Perfekt x' + g.combo : ''); next(g);
    };
    arcOpen('turm', {
      cursor: true, help: 'Klick oder drück die Leertaste, wenn der Block genau über dem Turm ist. Was übersteht, fällt runter. Drei perfekte Treffer hintereinander machen den Block wieder breiter.',
      idle: reset, start: reset, tap: drop, key(g, k) { if (k === ' ' || k === 'ArrowDown' || k === 's') drop(g); },
      step(g, dt) { const c = g.cur; c.x += c.d * c.v * dt; if (c.x < -c.w * .6 - 40) c.d = 1; if (c.x > g.W - c.w * .4 + 40) c.d = -1; },
      draw(g, dt) {
        const x = g.x, n = g.st.length, h = clamp(n / 60, 0, 1); arcSky(g, mixHex('#274a7a', '#050816', h), mixHex('#c98a5a', '#1a1640', h));
        g.cam += (Math.max(0, n - 7) * BH - g.cam) * Math.min(1, dt * 6);
        const blk = (a, y, w, c) => { x.fillStyle = c; g.box(a, y, w, BH - 2, 4); x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(a + 3, y + 3, Math.max(0, w - 6), 4); x.fillStyle = 'rgba(255,240,180,.75)'; for (let i = a + 12; i < a + w - 14; i += 24) x.fillRect(i, y + 13, 9, 11); };
        g.st.forEach((b, i) => { const y = g.H - 60 - i * BH + g.cam; if (y < g.H + 10) blk(b.x, y, b.w, i ? col(i) : '#4a5568'); });
        if (g.cur && g.on) blk(g.cur.x, g.H - 60 - n * BH + g.cam, g.cur.w, col(n));
        g.chips = g.chips.filter(c => c.y < g.H + 60); for (const c of g.chips) { c.vy += 1100 * dt; c.y += c.vy * dt; blk(c.x, c.y, c.w, c.c); }
        g.text(String(n - 1), g.W / 2, 110, 84, 'rgba(255,255,255,.28)');
      }
    });
  },

  /* ---------- Duesenflug ---------- */
  flug() {
    const PW = 74, reset = g => { g.y = 250; g.vy = 0; g.ps = []; g.dist = 0; g.nx = 520; g.pass = 0; g.last = 270; g.sky = g.sky || Array.from({ length: 80 }, () => [Math.random() * 960, Math.random() * 540, .3 + Math.random()]); };
    arcOpen('flug', {
      cursor: true, help: 'Halt die Maus oder die Leertaste gedrückt, um hochzufliegen. Lass los, um zu sinken. Sterne geben extra Punkte.',
      idle: reset, start: reset,
      step(g, dt) {
        const v = Math.min(600, 270 + g.t * 5), gap = Math.max(150, 245 - g.t * 1.4); g.v = v; g.vy = clamp(g.vy + (g.hold ? -1150 : 900) * dt, -430, 470); g.y = clamp(g.y + g.vy * dt, 18, g.H - 18); if (g.y <= 18 || g.y >= g.H - 18) g.vy = 0;
        g.nx -= v * dt; if (g.nx <= 0) { g.nx += 350; const c = clamp(g.last + (Math.random() - .5) * 330, gap / 2 + 34, g.H - gap / 2 - 34); g.last = c; g.ps.push({ x: g.W + 20, c, gap, s: Math.random() < .55 }); }
        for (const p of g.ps) {
          p.x -= v * dt; const near = p.x < 200 + 24 && p.x + PW > 200 - 24;
          if (near && (g.y - 13 < p.c - p.gap / 2 || g.y + 13 > p.c + p.gap / 2)) { g.boom(200, g.y, '#ffb347', 50, 380); g.end(g.score, { pts: g.score / 12, bad: true }); return; }
          if (p.s && Math.abs(p.x + PW / 2 - 200) < 26 && Math.abs(p.c - g.y) < 40) { p.s = false; g.set(g.score + 15); g.boom(200, p.c, '#ffd54a', 14); SFX.play('toast'); }
          if (!p.ok && p.x + PW < 176) { p.ok = true; g.pass++; g.set(g.score + 10); SFX.play('click'); }
        }
        g.ps = g.ps.filter(p => p.x > -PW - 10);
      },
      draw(g, dt) {
        const x = g.x; arcSky(g, '#0c2140', '#060b18'); x.fillStyle = '#fff'; for (const s of g.sky) { s[0] -= s[2] * (g.on ? 90 : 14) * dt; if (s[0] < 0) s[0] = g.W; x.globalAlpha = s[2] * .5; x.fillRect(s[0], s[1], s[2] * 2.4, s[2] * 1.6); } x.globalAlpha = 1;
        for (const p of g.ps) { const t = p.c - p.gap / 2, b = p.c + p.gap / 2; x.fillStyle = g.acc2; g.box(p.x, -10, PW, t + 10, 10); g.box(p.x, b, PW, g.H - b + 10, 10); x.fillStyle = g.acc; g.box(p.x - 5, t - 18, PW + 10, 18, 6); g.box(p.x - 5, b, PW + 10, 18, 6); if (p.s) { x.fillStyle = '#ffd54a'; x.beginPath(); for (let i = 0; i < 10; i++) { const w = g.t * 2 + i * Math.PI / 5, q = i % 2 ? 6 : 14; x.lineTo(p.x + PW / 2 + Math.sin(w) * q, p.c - Math.cos(w) * q); } x.fill(); } }
        if (!g.on && g.t) return; x.save(); x.translate(200, g.y); x.rotate(clamp(g.vy / 900, -.5, .5));
        if (g.hold || !g.on) { x.fillStyle = '#ffb347'; x.beginPath(); x.moveTo(-20, -6); x.lineTo(-34 - Math.random() * 16, 0); x.lineTo(-20, 6); x.fill(); }
        x.fillStyle = g.acc2; x.beginPath(); x.moveTo(-18, -17); x.lineTo(6, 0); x.lineTo(-18, 17); x.fill(); x.fillStyle = g.acc; x.beginPath(); x.moveTo(28, 0); x.lineTo(-18, -9); x.lineTo(-18, 9); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(6, -1, 3.6, 0, 6.283); x.fill(); x.restore();
      }
    });
  },

  /* ---------- 2048 ---------- */
  zahl() {
    let ts = []; const at = (x, y) => ts.find(t => t.x === x && t.y === y);
    const add = () => { const f = []; for (let i = 0; i < 16; i++) if (!at(i % 4, i >> 2)) f.push(i); if (!f.length) return; const i = f[Math.floor(Math.random() * f.length)]; ts.push({ x: i % 4, y: i >> 2, v: Math.random() < .9 ? 2 : 4 }); };
    const best = () => ts.reduce((m, t) => Math.max(m, t.v), 0), pts = g => g.score / 90;
    const paint = g => {
      const th = currentTheme(), b = $('.z-b', g.board);
      ts.forEach(t => {
        if (!t.el) { t.el = document.createElement('div'); t.el.className = 'z-t new'; t.el.innerHTML = '<b></b>'; b.appendChild(t.el); }
        t.el.style.transform = 'translate(' + t.x * 100 + '%,' + t.y * 100 + '%)'; const q = t.el.firstChild, k = Math.log2(t.v), c = k < 11 ? mixHex(mixHex(th.bg, '#8899aa', .3), th.acc, clamp(k * .1, 0, 1)) : '#ffcf4a';
        if (q.textContent !== String(t.v)) { q.textContent = t.v; q.style.background = c; q.style.color = lum(c) > .36 ? '#0b131c' : '#fff'; q.style.fontSize = t.v > 999 ? '30px' : t.v > 99 ? '38px' : '46px'; if (t.m) { q.classList.remove('pop'); void q.offsetWidth; q.classList.add('pop'); t.m = false; } }
      });
    };
    const stuck = () => ts.length === 16 && !ts.some(t => [[1, 0], [0, 1]].some(d => { const n = at(t.x + d[0], t.y + d[1]); return n && n.v === t.v; }));
    const move = (g, dx, dy) => {
      const was = best(), l = ts.slice().sort((a, b) => dx ? (b.x - a.x) * dx : (b.y - a.y) * dy), used = new Set(); let ch = false, sum = 0;
      for (const t of l) {
        let x = t.x, y = t.y; for (;;) {
          const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 3 || ny > 3) break; const n = at(nx, ny); if (!n) { x = nx; y = ny; continue; }
          if (n.v === t.v && !used.has(n)) { used.add(n); n.v *= 2; n.m = true; sum += n.v; const e = t.el; if (e) { e.style.transform = 'translate(' + nx * 100 + '%,' + ny * 100 + '%)'; e.style.zIndex = 0; setTimeout(() => e.remove(), 120); } ts.splice(ts.indexOf(t), 1); x = null; ch = true; } break;
        }
        if (x != null && (x !== t.x || y !== t.y)) { t.x = x; t.y = y; ch = true; }
      }
      if (!ch) return false; add(); g.set(g.score + sum, 'Höchste ' + best()); paint(g); SFX.play(sum ? 'click' : 'hover');
      if (was < 2048 && best() >= 2048) { burst(); toast('2048 geschafft!', 'Digga, stark. Du kannst einfach weiterspielen.', 'trophy'); }
      if (stuck()) g.after(TEST ? 0 : 700, () => g.end(g.score, { pts: pts(g), ex: { m: Math.max((plusOf().arc.zahl || {}).m || 0, best()) } })); return true;
    };
    arcOpen('zahl', {
      dom: true, help: 'Schieb mit den Pfeiltasten oder WASD alle Kacheln in eine Richtung. Gleiche Zahlen werden zusammengezählt. Schaffst du die 2048?',
      idle(g) { g.board.innerHTML = '<div class="z-b">' + '<i></i>'.repeat(16) + '</div>'; let p = null; g.board.onpointerdown = e => { p = [e.clientX, e.clientY]; }; g.board.onpointerup = e => { if (!p || !g.on) return; const x = e.clientX - p[0], y = e.clientY - p[1]; p = null; if (Math.max(Math.abs(x), Math.abs(y)) < 28) return; if (Math.abs(x) > Math.abs(y)) move(g, Math.sign(x), 0); else move(g, 0, Math.sign(y)); }; },
      start(g) { $$('.z-t', g.board).forEach(e => e.remove()); ts = []; add(); add(); paint(g); g.move = (x, y) => move(g, x, y); g.tiles = l => { $$('.z-t', g.board).forEach(e => e.remove()); ts = l; paint(g); }; g.list = () => ts; },
      key(g, k) { const d = ARC_DIR[k]; if (d) move(g, d[0], d[1]); },
      quit(g) { if (g.score) arcDone('zahl', g.score, pts(g), { m: Math.max((plusOf().arc.zahl || {}).m || 0, best()) }); }   // mittendrin zugemacht: Punkte zaehlen trotzdem
    });
  },

  /* ---------- Memory ---------- */
  memo() {
    const mix = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
    arcOpen('memo', {
      dom: true, help: 'Dreh immer zwei Karten um und merk dir, wo was ist. Je weniger Züge du brauchst, desto besser.',
      idle(g) { g.board.innerHTML = '<div class="m-b"></div>'; },
      start(g) {
        const faces = mix(BUILTIN_GAMES.map(b => '<img alt="" src="assets/games/' + esc(b.folder) + '/cover.jpg">')).concat(mix(['🥀', '😭', '🔥', '💀', '👑', '🎮', '🦊', '🐸', '👾', '🚀', '🍕', '🎧'].map(e => '<b>' + e + '</b>'))).slice(0, 9), l = mix(faces.map((f, i) => i).concat(faces.map((f, i) => i)));
        const box = $('.m-b', g.board); box.innerHTML = l.map((f, i) => '<button class="mc" data-mi="' + i + '" aria-label="Karte ' + (i + 1) + '"><span><i>?</i><u>' + faces[f] + '</u></span></button>').join(''); let open = [], lock = false, left = 9, n = 0; g.cards = l; g.set(0, 'Noch 9 Paare');
        box.onclick = e => {
          const b = e.target.closest('.mc'); if (!b || !g.on || lock || b.classList.contains('up')) return; b.classList.add('up'); open.push(b); if (open.length < 2) return;
          n++; const [a, c] = open, ok = l[+a.dataset.mi] === l[+c.dataset.mi]; open = [];
          if (ok) { left--; g.set(n, left ? 'Noch ' + left + (left === 1 ? ' Paar' : ' Paare') : ''); a.classList.add('ok'); c.classList.add('ok'); SFX.play('toast'); if (!left) g.after(TEST ? 0 : 650, () => g.end(n, { pts: Math.max(6, 46 - n * 1.4), win: true, title: n <= 12 ? 'Gedächtnis-Aura!' : null })); }
          else { g.set(n); lock = true; g.after(TEST ? 30 : 850, () => { a.classList.remove('up'); c.classList.remove('up'); lock = false; }); }
        };
      }
    });
  },

  /* ---------- Reaktionstest ---------- */
  blitz() {
    const N = 5; let st = '', t0 = 0, res = [], tm = 0; const put = (g, k, big, small) => { st = k; const b = $('.b-b', g.board); b.dataset.k = k; b.innerHTML = '<b>' + big + '</b><span>' + small + '</span>'; };
    const wait = g => { put(g, 'wait', 'Warte …', 'Klick erst, wenn es grün wird. Runde ' + (res.length + 1) + ' von ' + N); clearTimeout(tm); const r = g.run; tm = setTimeout(() => { if (g.run !== r || !g.on || !g.bg.isConnected || st !== 'wait') return; put(g, 'go', 'KLICK!', ''); requestAnimationFrame(() => { t0 = performance.now(); }); t0 = performance.now(); }, TEST ? 60 : 1200 + Math.random() * 2600); };
    const tap = g => {
      if (!g.on) return; if (st === 'wait') { clearTimeout(tm); put(g, 'bad', 'Zu früh!', 'Klick für einen neuen Versuch'); SFX.play('err'); return; }
      if (st === 'go') {
        const ms = Math.max(1, Math.round(performance.now() - t0)); res.push(ms); const av = Math.round(res.reduce((a, b) => a + b, 0) / res.length); g.set(av, 'Runde ' + res.length + ' von ' + N); SFX.play('click');
        if (res.length >= N) { put(g, 'ok', ms + ' ms', ''); g.after(TEST ? 0 : 500, () => g.end(av, { pts: av < 220 ? 24 : av < 300 ? 16 : 9, win: true, title: av < 200 ? 'Bist du ein Roboter?' : av < 260 ? 'Richtig schnell!' : av < 350 ? 'Ganz okay!' : 'Bist du wach?' })); }
        else put(g, 'ok', ms + ' ms', 'Klick für die nächste Runde'); return;
      }
      wait(g);
    };
    arcOpen('blitz', { dom: true, help: 'Klick so schnell du kannst, sobald das Feld grün wird. Nach 5 Runden bekommst du deinen Durchschnitt.', idle(g) { g.board.innerHTML = '<div class="b-b"></div>'; g.board.onpointerdown = e => { if (!e.button) tap(g); }; }, start(g) { res = []; g.tap = () => tap(g); g.state = () => st; wait(g); }, key(g, k) { if (k === ' ' || k === 'Enter') tap(g); } });
  },

  /* ---------- Vier gewinnt ---------- */
  vier() {
    let b = null, turn = 1, lvl = 1, busy = false, first = 1; const top = c => { for (let r = 0; r < 6; r++) if (!b[r * 7 + c]) return r * 7 + c; return -1; };
    const put = (g, i, who) => { b[i] = who; const c = $('[data-vc="' + i % 7 + '"]', g.board).children[5 - Math.floor(i / 7)]; c.className = who > 0 ? 'me' : 'pc'; c.style.setProperty('--r', 6 - Math.floor(i / 7)); SFX.play('click'); };
    const over = (g, i, who) => {
      const w = vierWin(b, i, who), full = b.every(Boolean); if (!w && !full) return false; busy = true; if (w) w.forEach(k => $('[data-vc="' + k % 7 + '"]', g.board).children[5 - Math.floor(k / 7)].classList.add('win'));
      const s = !w ? (plusOf().arc.vier || {}).s || 0 : who > 0 ? ((plusOf().arc.vier || {}).s || 0) + 1 : 0;
      g.after(TEST ? 0 : 900, () => g.end(w && who > 0 ? s : 0, { ex: { s }, win: who > 0, bad: w && who < 0, pts: !w ? 6 : who > 0 ? [6, 14, 28][lvl] : 3, title: !w ? 'Unentschieden' : who > 0 ? 'Gewonnen!' : 'Der Computer gewinnt', text: w && who > 0 ? '<b class="mg-sc">' + s + '</b> ' + (s === 1 ? 'Sieg' : 'Siege') + ' in Folge' : w ? 'Deine Serie ist weg 🥀 Revanche?' : 'Deine Serie bleibt: ' + s })); return true;
    };
    const pc = g => { busy = true; g.after(TEST ? 0 : 420, () => { const i = top(vierAi(b, lvl)); put(g, i, -1); if (over(g, i, -1)) return; busy = false; g.set(g.score, 'Du bist dran'); }); };
    const me = (g, c) => { if (!g.on || busy) return; const i = top(c); if (i < 0) return; put(g, i, 1); if (over(g, i, 1)) return; g.set(g.score, 'Computer überlegt …'); pc(g); };
    arcOpen('vier', {
      dom: true, btns: [['Leicht', 0], ['Mittel', 1], ['Schwer', 2]], help: 'Wer zuerst vier in einer Reihe hat, gewinnt. Klick auf eine Spalte oder drück 1 bis 7. Es fängt immer abwechselnd jemand anderes an.',
      idle(g) { g.board.innerHTML = '<div class="v-b">' + Array.from({ length: 7 }, (_, c) => '<button data-vc="' + c + '" aria-label="Spalte ' + (c + 1) + '">' + '<i></i>'.repeat(6) + '</button>').join('') + '</div>'; g.board.onclick = e => { const x = e.target.closest('[data-vc]'); if (x) me(g, +x.dataset.vc); }; },
      start(g, l) { lvl = l == null ? 1 : l; b = Array(42).fill(0); busy = false; $$('.v-b i', g.board).forEach(i => { i.className = ''; }); g.set((plusOf().arc.vier || {}).s || 0, first > 0 ? 'Du bist dran' : 'Computer fängt an'); g.me = c => me(g, c); g.bd = () => b; g.busy = () => busy; if (first < 0) pc(g); first = -first; },
      key(g, k) { if (/^[1-7]$/.test(k)) me(g, +k - 1); }
    });
  }
};
/* Computer-Gegner: schaut je nach Stufe 1, 4 oder 6 Zuege voraus. Feld = 42 Zahlen, unten links ist 0, 1 = Spieler, -1 = Computer */
const VIER_LINES = (() => { const l = []; for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) [[1, 0], [0, 1], [1, 1], [-1, 1]].forEach(d => { const er = r + d[0] * 3, ec = c + d[1] * 3; if (er >= 0 && er < 6 && ec < 7) l.push([0, 1, 2, 3].map(k => (r + d[0] * k) * 7 + c + d[1] * k)); }); return l; })();
const VIER_AT = Array.from({ length: 42 }, (_, i) => VIER_LINES.filter(l => l.indexOf(i) >= 0));
function vierWin(b, i, who) { return VIER_AT[i].find(l => l.every(k => b[k] === who)) || null; }
function vierAi(b, lvl) {
  const f = b.slice(), top = c => { for (let i = c; i < 42; i += 7) if (!f[i]) return i; return -1; }, ord = [3, 2, 4, 1, 5, 0, 6];
  const rate = who => { let s = 0; for (const l of VIER_LINES) { let a = 0, z = 0; for (const k of l) { if (f[k] === who) a++; else if (f[k]) z++; } if (a && !z) s += [0, 1, 5, 24][a]; else if (z && !a) s -= [0, 1, 5, 24][z]; } return s; };
  const go = (who, d, al, be) => {
    let any = false; for (const c of ord) {
      const i = top(c); if (i < 0) continue; any = true; f[i] = who; const v = vierWin(f, i, who) ? 10000 + d : d <= 0 ? rate(who) : -go(-who, d - 1, -be, -al); f[i] = 0; if (v > al) al = v; if (al >= be) return al;
    } return any ? al : 0;
  };
  const l = ord.filter(c => top(c) >= 0); if (lvl === 0 && Math.random() < .3) return l[Math.floor(Math.random() * l.length)];
  let best = -1e9, pick = l[0]; for (const c of l) { const i = top(c); f[i] = -1; const v = (vierWin(f, i, -1) ? 1e6 : -go(1, [0, 3, 5][lvl], -1e9, 1e9)) + Math.random() * .9; f[i] = 0; if (v > best) { best = v; pick = c; } } return pick;
}

/* ================= Arcade-Seite ================= */
const arcCard = (a, i, big) => '<button class="arc-c rv' + (big ? ' big' : '') + '" style="--i:' + i + ';--a1:' + a.c[0] + ';--a2:' + a.c[1] + '" data-arc="' + a.id + '"><span>' + a.e + '</span><div>' + (big ? '<em>Spiel des Tages · doppelte XP</em>' : '') + '<b>' + esc(a.n) + '</b><i>' + esc(big ? a.s : arcRecTxt(a.id)) + '</i>' + (big ? '<i>' + esc(arcRecTxt(a.id)) + '</i>' : '') + '</div>' + icon('play') + '</button>';
function renderArcade(p) {
  const d = plusOf().day, t = arcToday(), n = ARC.reduce((s, a) => s + (a.id === 'stern' ? plusOf().runs : (plusOf().arc[a.id] || {}).n || 0), 0);
  p.innerHTML = '<div class="topbar"><div class="h1">Arcade</div><div class="grow"></div><div class="arc-xp"><span>Heute ' + d.xpMini + ' von ' + ARC_XP + ' XP</span>' + bar(d.xpMini, ARC_XP) + '</div></div><div class="arc-p">' + arcCard(arcOf(t), 0, true) + '<div class="arc-g">' + ARC.filter(a => a.id !== t).map((a, i) => arcCard(a, i + 1)).join('') + '</div>' +
    '<p class="arc-n">' + (n ? n.toLocaleString('de-DE') + (n === 1 ? ' Runde' : ' Runden') + ' gespielt. ' : '') + 'Mini-Spiele geben XP für dein Level. Tokens gibt es dabei nur für Tagesaufgaben und neue Level.</p></div>';
}
function arcHomeHtml() {
  const t = arcToday(); return '<div id="homeArc"><div class="sec-h rv"><h2>Arcade</h2><span class="cnt">' + ARC.length + ' Mini-Spiele</span><button class="more" data-go="arcade">Alle ansehen' + icon('chevR') + '</button></div><div class="arc-s">' + [arcOf(t)].concat(ARC.filter(a => a.id !== t)).map((a, i) => '<button class="arc-m rv" style="--i:' + i + ';--a1:' + a.c[0] + ';--a2:' + a.c[1] + '" data-arc="' + a.id + '">' + (a.id === t ? '<em>2x XP</em>' : '') + '<span>' + a.e + '</span><b>' + esc(a.n) + '</b></button>').join('') + '</div></div>';
}

/* ================= Tagesgeschenk und "Heute fuer dich" ================= */
const GIFTS = [5, 5, 10, 10, 15, 15, 30];   // Tokens, danach geht es wieder von vorne los. Ein verpasster Tag setzt nichts zurueck.
const giftCan = () => dayKey() > (plusOf().gift.d || '');   // Datum zurueckstellen bringt nichts
function giftTake(el) {
  const p = plusOf(); if (!giftCan()) return 0; const n = GIFTS[p.gift.n % GIFTS.length], r = el && el.getBoundingClientRect();
  p.gift.d = dayKey(); p.gift.n++; tokAdd(S, n); tlog('Tagesgeschenk: +' + n); if (r && r.width) burst(r.left + r.width / 2, r.top, 90); else burst();
  toast('+' + n + ' Tokens geschenkt!', 'Morgen gibt es ' + GIFTS[p.gift.n % GIFTS.length] + '.', 'gift'); checkAch(); refreshSoft(); return n;
}
function playedToday() { let s = plusOf().day.secs; for (const id in RUN_AT) s += (Date.now() - RUN_AT[id]) / 1000; return s; }
function todayHtml() {
  const p = plusOf(), can = giftCan(), k = p.gift.n % GIFTS.length, shown = !can && !k && p.gift.n ? 7 : k, goal = S.settings.dayGoal, sec = playedToday(), qs = questsToday(), ok = qs.filter(q => p.day.done.indexOf(q.id) >= 0).length;
  return '<div id="homeToday"><div class="sec-h rv"><h2>Heute für dich</h2></div><div class="today">' +
    '<div class="td rv' + (can ? ' hot' : '') + '" style="--i:0"><div class="td-h"><span>🎁</span><div><b>Tagesgeschenk</b><i>' + (can ? 'Heute ' + GIFTS[k] + ' Tokens für dich' : 'Morgen gibt es ' + GIFTS[k] + ' Tokens') + '</i></div></div><div class="gft">' + GIFTS.map((n, i) => '<i class="' + (i < shown ? 'ok' : i === shown && can ? 'now' : '') + '">' + (i < shown ? icon('check') : n) + '</i>').join('') + '</div><button class="btn ' + (can ? 'btn-play' : 'btn-ghost') + ' btn-sm" data-gift="1"' + (can ? '' : ' disabled') + '>' + (can ? icon('gift') + 'Abholen' : 'Abgeholt') + '</button></div>' +
    '<div class="td rv" style="--i:1"><div class="td-h"><span>✅</span><div><b>Aufgaben</b><i>' + ok + ' von 3 geschafft</i></div></div><div class="td-q">' + qs.map(q => { const v = q.g(p.day), y = p.day.done.indexOf(q.id) >= 0; return '<div class="' + (y ? 'ok' : '') + '"><b>' + (y ? icon('check') : '') + esc(q.n) + '</b>' + bar(y ? 1 : v[0], y ? 1 : v[1]) + '</div>'; }).join('') + '</div></div>' +
    '<div class="td rv" style="--i:2"><div class="td-h"><span>⏱️</span><div><b>' + esc(sec >= 60 ? fmtPlay(sec, true) : 'Noch nichts gezockt') + '</b><i>' + (goal ? 'Dein Wecker klingelt bei ' + esc(goalTxt(goal)) : 'Spielzeit heute') + '</i></div></div>' + (goal ? bar(sec / 60, goal) : '') + '<button class="btn btn-ghost btn-sm" data-px="random">' + icon('dice') + 'Was soll ich zocken?</button></div></div></div>';
}
document.addEventListener('click', e => { const el = e.target.closest && e.target.closest('[data-arc],[data-gift]'); if (!el || !S) return; if (el.dataset.arc) arcPlay(el.dataset.arc); else giftTake(el); });

/* ================= Nach dem Zocken und Spielzeit-Wecker ================= */
function summaryBox(g, secs, tk) {
  const v = levelOf(S), xp = Math.floor(secs / 60) * 2, row = (i, n, t) => '<div>' + icon(i) + '<b>' + n + '</b><span>' + t + '</span></div>';
  if (TEST) host.send({ t: 'log', msg: 'summary ' + g.id + ' ' + secs });
  modal('<div class="tk sm"><button class="bw-x" data-close aria-label="Schließen">' + icon('x') + '</button><div class="tk-pic">' + coverImg(g, 'hero') + '<div class="shade"></div><b>' + esc(g.name) + '</b></div><h2>' + esc(fmtPlay(secs)) + ' gezockt</h2>' +
    '<div class="sm-g">' + row('token', '+' + (tk || 0), tk === 1 ? 'Token' : 'Tokens') + row('bolt', '+' + xp, 'XP') + row('clock', esc(fmtPlay(playedToday(), true)), 'heute') + row('stats', esc(fmtPlay(g.playSecs, true)), 'in diesem Spiel') + '</div>' +
    '<div class="tk-bar">' + bar(v.xp, v.need) + '<div><span>Level ' + v.l + '</span><span>Noch ' + (v.need - v.xp) + ' XP bis Level ' + (v.l + 1) + '</span></div></div><div class="su-acts"><button class="btn btn-ghost" data-again>' + icon('play') + 'Nochmal spielen</button><button class="btn btn-play" data-close>Weiter</button></div></div>', (bg, close) => {
    $('[data-again]', bg).onclick = () => { close(); const x = gameById(g.id); if (x) primary(x.id); };
  }, 'small tk-modal');
}
const goalTxt = m => m < 60 ? m + ' Minuten' : m === 60 ? '1 Stunde' : (m / 60).toLocaleString('de-DE') + ' Stunden';
/* Einmal am Tag Bescheid sagen (bei einem hoeheren Ziel spaeter nochmal) */
function goalCheck() {
  if (!S || !S.settings.dayGoal) return; const g = S.settings.dayGoal, d = plusOf().day; if ((d.goal || 0) >= g || playedToday() < g * 60) return;
  d.goal = g; save(); SFX.ring(); host.send({ t: 'flash' }); if (TEST) host.send({ t: 'log', msg: 'goal ' + g });
  modal('<div class="bw"><button class="bw-x" data-close aria-label="Schließen">' + icon('x') + '</button><div class="mg-e">⏰</div><h2 class="bw-h">Zeit für eine Pause?</h2><p class="bw-t">Du hast heute schon ' + esc(fmtPlay(playedToday())) + ' gezockt. Den Wecker hast du dir selbst auf ' + esc(goalTxt(g)) + ' gestellt.</p><div class="bw-acts"><button class="btn btn-play" data-close>Alles klar</button></div></div>', null, 'small');
}
setInterval(goalCheck, 30e3);
