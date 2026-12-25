/* Titan Launcher – feste Daten: Farbthemen, Stile, Schriften, Icons, eingebaute Spiele. */
'use strict';

/* Online-Updates: Adresse der Update-Liste auf der Website (GitHub Pages). Leer = keine Online-Updates.
   Die Liste nennt die neueste Launcher-Version (mit allen Dateien + SHA-256) und pro Spiel eine ZIP. */
const UPDATE_URL = 'https://fuffy50.github.io/titan-launcher/updates.json';

/* Logo (Desktop-Icon und Seitenleiste). Wird beim Bauen nicht veraendert – zum Tauschen hier die SVG ersetzen. */
const LOGO_SVG = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M22 26H78L72 38H57V78L50 84L43 78V38H28Z" fill="currentColor"/><path d="M50 38H57V78L50 84Z" fill="currentColor" opacity=".62"/></svg>';

/* Farbthemen: bg = Hintergrund, acc = Hauptfarbe, acc2 = zweite Farbe, light = helles Design.
   Alles andere (Leisten, Karten, Linien, Text) rechnet das CSS daraus aus. */
const THEMES = [
  { id: 'frost',     name: 'Eisblau Frost',        bg: '#0b131c', acc: '#a5f3fc', acc2: '#5fb4d6' },
  { id: 'neonpink',  name: 'Lila + Neon-Pink',     bg: '#100819', acc: '#ff3ea5', acc2: '#8b5cf6' },
  { id: 'blutrot',   name: 'Schwarz + Blutrot',    bg: '#0a0909', acc: '#e11d2e', acc2: '#7f1d1d' },
  { id: 'cyan',      name: 'Dunkelblau + Cyan',    bg: '#06101d', acc: '#22d3ee', acc2: '#3b82f6' },
  { id: 'toxic',     name: 'Schwarz + Giftgrün',   bg: '#080b08', acc: '#84ff3a', acc2: '#16a34a' },
  { id: 'sunset',    name: 'Sunset Orange + Pink', bg: '#150a09', acc: '#ff7a2f', acc2: '#ff3e7a' },
  { id: 'gold',      name: 'Schwarz + Gold',       bg: '#0b0a07', acc: '#f5c542', acc2: '#b08a2a' },
  { id: 'aurora',    name: 'Aurora Türkis + Lila', bg: '#091113', acc: '#2dd4bf', acc2: '#a78bfa' },
  { id: 'weihnacht', name: 'Weihnachten',          bg: '#0b120f', acc: '#ef4444', acc2: '#22c55e' },
  { id: 'sakura',    name: 'Kirschblüte',          bg: '#140d12', acc: '#ffb7d5', acc2: '#f472b6' },
  { id: 'lava',      name: 'Lava',                 bg: '#120807', acc: '#ff5722', acc2: '#ffb300' },
  { id: 'tiefsee',   name: 'Tiefsee',              bg: '#04141a', acc: '#38bdf8', acc2: '#14b8a6' },
  { id: 'nacht',     name: 'Mitternacht',          bg: '#0a0b1a', acc: '#818cf8', acc2: '#c084fc' },
  { id: 'matrix',    name: 'Matrix',               bg: '#020703', acc: '#00ff66', acc2: '#00a843' },
  { id: 'vapor',     name: 'Vaporwave',            bg: '#140a24', acc: '#ff71ce', acc2: '#01cdfe' },
  { id: 'candy',     name: 'Candy',                bg: '#160f1c', acc: '#ffd166', acc2: '#ef476f' },
  { id: 'graphit',   name: 'Graphit',              bg: '#0f0f10', acc: '#e7e7e7', acc2: '#8b9099' },
  { id: 'hell',      name: 'Hell',                 bg: '#eef2f6', acc: '#0e7490', acc2: '#38bdf8', light: true },
  { id: 'papier',    name: 'Hell Pfirsich',        bg: '#f6efe9', acc: '#e4572e', acc2: '#f3a712', light: true },
  { id: 'galaxie',   name: 'Galaxie',              bg: '#0b0714', acc: '#b388ff', acc2: '#ff6ec7' },
  { id: 'polar',     name: 'Nordlicht',            bg: '#06120f', acc: '#7cffcb', acc2: '#74a8ff' },
  { id: 'koenig',    name: 'Königsblau + Gold',    bg: '#080d20', acc: '#ffcf4a', acc2: '#3d5afe' },
  { id: 'smaragd',   name: 'Smaragd',              bg: '#05130e', acc: '#34d399', acc2: '#fbbf24' },
  { id: 'rubin',     name: 'Rubin',                bg: '#14060b', acc: '#ff4d6d', acc2: '#ffb3c1' },
  { id: 'cyber',     name: 'Cyber-Gelb',           bg: '#0c0a12', acc: '#fcee0a', acc2: '#ff2a6d' },
  { id: 'bubble',    name: 'Bubblegum',            bg: '#170d1a', acc: '#ff9de2', acc2: '#8fd3ff' },
  { id: 'gewitter',  name: 'Gewitter',             bg: '#0d1117', acc: '#ffe14d', acc2: '#6b7fa3' },
  { id: 'wueste',    name: 'Wüste',                bg: '#17110a', acc: '#f0b35a', acc2: '#d9603b' },
  { id: 'beere',     name: 'Waldbeere',            bg: '#120914', acc: '#e05ccf', acc2: '#6d5dfc' },
  { id: 'kupfer',    name: 'Kupfer',               bg: '#120c08', acc: '#e39a5b', acc2: '#9c5a2b' },
  { id: 'schoko',    name: 'Minze + Schoko',       bg: '#14100d', acc: '#98f5d0', acc2: '#a47551' },
  { id: 'schnee',    name: 'Hell Schnee',          bg: '#f3f8fc', acc: '#2563eb', acc2: '#7dd3fc', light: true },
  { id: 'minze',     name: 'Hell Minze',           bg: '#eef7f1', acc: '#0b7d54', acc2: '#7cc59a', light: true },
  { id: 'eigen',     name: 'Eigene Farben',        bg: '#0b131c', acc: '#a5f3fc', acc2: '#5fb4d6', custom: true }
];

const TILE_STYLES = [
  { id: 'clean', name: 'Clean',         sub: 'Schlicht, große Cover, 3D-Kippen' },
  { id: 'glass', name: 'Glas',          sub: 'Halb durchsichtig, verschwommen' },
  { id: 'neon',  name: 'Neon-Rahmen',   sub: 'Leuchtende Kante beim Hovern' },
  { id: 'cyber', name: 'Cyber-Ecken',   sub: 'Abgeschnittene Ecken, kantig' },
  { id: 'retro', name: 'Retro-Pixel',   sub: 'Pixel-Rahmen wie früher' },
  { id: 'holo',  name: 'Holo-Karte',    sub: 'Schimmert bunt wie eine seltene Karte' },
  { id: 'comic', name: 'Comic',         sub: 'Dicke Ränder, Punkte und Schatten' },
  { id: 'film',  name: 'Kino',          sub: 'Schwarze Balken und Filmlook' },
  { id: 'soft',  name: 'Weich',         sub: 'Runde Kissen mit sanftem Licht' }
];

const FONTS = [
  { id: 'modern', name: 'Modern',  css: '"Segoe UI Variable Display","Segoe UI Variable Text","Segoe UI",system-ui,sans-serif' },
  { id: 'gaming', name: 'Gaming',  css: 'Bahnschrift,"Segoe UI",system-ui,sans-serif' },
  { id: 'tech',   name: 'Technik', css: '"Cascadia Code","Cascadia Mono",Consolas,monospace' },
  { id: 'rund',   name: 'Rund',    css: '"Trebuchet MS","Segoe UI",system-ui,sans-serif' },
  { id: 'edel',   name: 'Edel',    css: 'Constantia,Georgia,"Times New Roman",serif' },
  { id: 'comic',  name: 'Comic',   css: '"Comic Sans MS","Segoe UI",sans-serif' },
  { id: 'hand',   name: 'Handschrift', css: '"Segoe Print","Segoe UI",sans-serif' }
];

const BG_EFFECTS = [
  { id: 'none',     name: 'Keiner' },
  { id: 'snow',     name: 'Schnee' },
  { id: 'stars',    name: 'Sterne' },
  { id: 'particles', name: 'Partikel' },
  { id: 'aurora',   name: 'Aurora' },
  { id: 'grid',     name: 'Retro-Gitter' },
  { id: 'rain',     name: 'Regen' },
  { id: 'embers',   name: 'Funken' },
  { id: 'bubbles',  name: 'Blasen' },
  { id: 'petals',   name: 'Blütenblätter' },
  { id: 'flies',    name: 'Glühwürmchen' },
  { id: 'code',     name: 'Code-Regen' },
  { id: 'warp',     name: 'Lichtgeschwindigkeit' },
  { id: 'hearts',   name: 'Herzen' },
  { id: 'leaves',   name: 'Herbstlaub' },
  { id: 'party',    name: 'Party-Konfetti' },
  { id: 'waves',    name: 'Wellen' },
  { id: 'storm',    name: 'Gewitter' },
  { id: 'emoji',    name: 'Emoji-Regen' },
  { id: 'bokeh',    name: 'Lichtpunkte' }
];

/* Fertige Looks: setzen mehrere Einstellungen auf einmal */
const LOOKS = [
  ['frostnacht', 'Frostnacht', 'Eisblau mit Schnee', 'frost', 'clean', 'modern', 'snow', 2, 40],
  ['neoncity', 'Neon-City', 'Pink, Regen und viel Leuchten', 'neonpink', 'neon', 'gaming', 'rain', 1, 90],
  ['hacker', 'Hacker', 'Grüner Code auf Schwarz', 'matrix', 'cyber', 'tech', 'code', 0, 70],
  ['arcade', 'Arcade', 'Pixel und Retro-Gitter', 'vapor', 'retro', 'tech', 'grid', 0, 60],
  ['weltraum', 'Weltraum', 'Mit Lichtgeschwindigkeit', 'galaxie', 'holo', 'gaming', 'warp', 2, 70],
  ['horror', 'Horrornacht', 'Blutrot und Funken', 'blutrot', 'film', 'edel', 'embers', 1, 30],
  ['comicheft', 'Comic-Heft', 'Knallgelb mit dicken Rändern', 'cyber', 'comic', 'comic', 'none', 2, 20],
  ['lagerfeuer', 'Lagerfeuer', 'Warm und gemütlich', 'lava', 'soft', 'rund', 'embers', 3, 60],
  ['unterwasser', 'Unterwasser', 'Glas und Blasen', 'tiefsee', 'glass', 'rund', 'bubbles', 3, 50],
  ['bluete', 'Kirschgarten', 'Rosa Blütenblätter', 'sakura', 'soft', 'rund', 'petals', 3, 40],
  ['zauberwald', 'Zauberwald', 'Glühwürmchen im Grünen', 'smaragd', 'glass', 'edel', 'flies', 2, 60],
  ['polarlicht', 'Polarlicht', 'Türkise Lichter am Himmel', 'polar', 'glass', 'modern', 'aurora', 3, 60],
  ['kino', 'Kinosaal', 'Schwarz, Gold und Balken', 'gold', 'film', 'edel', 'none', 1, 30],
  ['schatz', 'Schatzkammer', 'Königsblau mit Holo-Karten', 'koenig', 'holo', 'edel', 'stars', 2, 60],
  ['schlicht', 'Ganz schlicht', 'Grau, ruhig, ohne Effekte', 'graphit', 'clean', 'modern', 'none', 2, 0],
  ['hell', 'Heller Tag', 'Weiß und Blau', 'schnee', 'soft', 'modern', 'none', 3, 20]
].map(l => ({ id: l[0], name: l[1], sub: l[2], set: { theme: l[3], tile: l[4], font: l[5], bgfx: l[6], radius: l[7], glow: l[8] } }));

/* Standard fuer alle Einstellungen. Die Schalter dazu stehen in settings.js (SET). Auch zum Zuruecksetzen benutzt. */
const DEFAULT_SETTINGS = {
  theme: 'frost', custom: { bg: '#0b131c', acc: '#a5f3fc', acc2: '#5fb4d6' },
  tile: 'clean', tileSize: 2, radius: 2, font: 'modern', anim: 'full', tilt: true, glow: 40,
  bgfx: 'none', sidebar: 'wide', autoplay: true, minimize: true, restore: true,
  sort: 'recent', view: 'grid', season: true, vol: .8,
  bgimg: '', bgdim: 60,
  // Farben
  satur: 100, depth: 'normal', contrast: 'normal', swap: false, grad: false, rainbow: false, daily: false, dayTheme: '',
  // Kacheln
  coverShape: 'hoch', gap: 1, covName: 'immer', tileBtn: 'immer', tileInfo: true, badges: true, grayGet: true, addTile: true, tiltStr: 1, lift: true, hoverZoom: true, glare: true,
  // Oberflaeche
  uiScale: 100, btnShape: 'auto', btnCase: true, side: 'links', sbRecent: true, sbTok: true, sbDc: true, sbAdd: true, navOff: [], clock: 'aus', clockSec: false, clockDate: false,
  cursor: 'normal', trail: 'aus', clickFx: 'welle', smooth: true, startMax: false, onTop: false, askClose: false, keys: true,
  // Startseite
  startPage: 'home', homeFirst: 'today', homeHero: true, homeToday: true, homeCont: true, homeLib: true, homeDisc: true, homeArc: true,
  heroSize: 1, heroCount: 3, heroTime: 15, heroDesc: true, greet: true, greetText: '',
  // Bibliothek
  group: 'aus', favFirst: false, onlyInst: false, tileClick: 'seite', playFmt: 'normal', dateFmt: 'rel',
  // Effekte
  fxEmoji: '🥀', fxAmount: 100, fxSpeed: 100, fxAlpha: 100, fxFps: 60, fxPause: false, overlay: 'aus', bgblur: 0, bgfit: 'fuell', bgmove: false, glass: false, pageFx: 'schieben', confetti: 1, seasonAll: false,
  // Toene
  sfx: 'aus', sfxVol: 50, sfxHover: false, sfxToast: true, sfxWin: true, music: 'aus', musicVol: 40, musicBg: false, trailerSound: false,
  // Hinweise
  toastPos: 'ur', toastTime: 1, toastMax: 4, dnd: false, nHello: true, nPlay: true, nAch: true, nQuest: true, nUpd: true, nFriends: true, nInv: true,
  // Zocken
  minDelay: 1, askPlay: false, pauseDl: false, summary: true, autoUpd: false, autoSelf: false, dayGoal: 0,
  // Zimmerlicht (nur zu sehen, wenn PC-Farben auf diesem PC ist)
  licht: false
};

/* Farben fuer Konto-Bilder */
const AVATAR_COLORS = ['#a5f3fc', '#38bdf8', '#818cf8', '#c084fc', '#f472b6', '#fb7185', '#f97316', '#facc15', '#4ade80', '#2dd4bf'];

/* Eigene kleine Icons (Linien-Stil) */
const ICONS = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.8V20h13V9.8"/><path d="M10 20v-5.5h4V20"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
  stats: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M21 20H3"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  play: '<path d="M7 4.5v15l12.5-7.5Z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4.5" width="4" height="15" rx="1" fill="currentColor" stroke="none"/>',
  folder: '<path d="M3.5 6.5a2 2 0 0 1 2-2h4l2 2.5h7a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16Z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4.5 7h15"/><path d="M9.5 7V4.5h5V7"/><path d="M6.5 7l1 13h9l1-13"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10Z"/>',
  search: '<circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  min: '<path d="M5 12h14"/>',
  max: '<rect x="5.5" y="5.5" width="13" height="13" rx="1.5"/>',
  restore: '<rect x="5" y="8.5" width="10.5" height="10.5" rx="1.5"/><path d="M8.5 8.5V6.5a1.5 1.5 0 0 1 1.5-1.5h7.5A1.5 1.5 0 0 1 19 6.5V14a1.5 1.5 0 0 1-1.5 1.5h-2"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  warn: '<path d="M12 3.5 2.5 20h19Z"/><path d="M12 10v4.5M12 17.2v.3"/>',
  film: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M8 5v14M16 5v14"/>',
  bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.5h-6Z"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0Z"/><path d="M8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4"/><path d="M12 13v4M8.5 20h7M9.5 17h5"/>',
  chevL: '<path d="m15 5-7 7 7 7"/>',
  chevR: '<path d="m9 5 7 7-7 7"/>',
  replay: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/>',
  user: '<circle cx="12" cy="8.5" r="4"/><path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>',
  sparkle: '<path d="M12 3.5 13.8 10.2 20.5 12 13.8 13.8 12 20.5 10.2 13.8 3.5 12 10.2 10.2Z"/>',
  download: '<path d="M12 4v11"/><path d="m7 10.5 5 5 5-5"/><path d="M4.5 19.5h15"/>',
  logout: '<path d="M14 4.5h4a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-4"/><path d="M10 16.5 5.5 12 10 7.5"/><path d="M5.5 12H15"/>',
  users: '<circle cx="9" cy="9" r="3.5"/><path d="M2.5 19.5a6.5 6.5 0 0 1 13 0"/><path d="M15.5 5.6a3.5 3.5 0 0 1 0 6.8M18 14a6.5 6.5 0 0 1 3.5 5.5"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  share: '<circle cx="17.5" cy="5.5" r="2.5"/><circle cx="6.5" cy="12" r="2.5"/><circle cx="17.5" cy="18.5" r="2.5"/><path d="m8.7 10.8 6.6-4M8.7 13.2l6.6 4"/>',
  gift: '<rect x="4" y="9" width="16" height="11" rx="1.5"/><path d="M3 9h18v-1.5a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1Z"/><path d="M12 6.5V20"/><path d="M12 6.5C10.5 3 7 3.5 7.5 5.5c.3 1 2.5 1 4.5 1Zm0 0c1.5-3.5 5-3 4.5-1-.3 1-2.5 1-4.5 1Z"/>',
  refresh: '<path d="M19.5 12a7.5 7.5 0 0 1-13.3 4.7"/><path d="M4.5 12a7.5 7.5 0 0 1 13.3-4.7"/><path d="M18 3.5v4h-4M6 20.5v-4h4"/>',
  hdd: '<rect x="3.5" y="13" width="17" height="6.5" rx="1.5"/><path d="M5.5 13 8 5h8l2.5 8"/><path d="M16.5 16.3h.01"/>',
  vol: '<path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3Z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  mute: '<path d="M4.5 9.5h3l4.5-4v13l-4.5-4h-3Z"/><path d="m16 9.5 5 5M21 9.5l-5 5"/>',
  compass: '<circle cx="12" cy="12" r="8.5"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/>',
  upload: '<path d="M12 15.5V4.5"/><path d="m7 9 5-5 5 5"/><path d="M4.5 19.5h15"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
  token: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity=".2"/><path d="M8 8.5h8M12 8.5v7.5" stroke-width="2.4"/>',
  image: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.6"/><path d="m4 17 5-4 3.5 2.5L16 11l4.5 5"/>',
  dice: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" stroke-width="2.6"/>',
  chat: '<path d="M4.5 6.5a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H10l-4 3.5v-3.5h0.5a2 2 0 0 1-2-2Z"/><path d="M9 10.5h.01M12 10.5h.01M15 10.5h.01"/>',
  palette: '<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.6 0 2.2-1 1.8-2.2-.5-1.6.4-2.8 2-2.8h1.7a3 3 0 0 0 3-3c0-5-3.8-9-8.500-9Z"/><path d="M8 11.500h.01M10.500 7.800h.01M15 8.300h.01" stroke-width="2.6"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  monitor: '<rect x="3" y="4.500" width="18" height="12" rx="2"/><path d="M12 16.500V20M8 20h8"/>',
  keyboard: '<rect x="2.500" y="6" width="19" height="12" rx="2"/><path d="M6.500 10h.01M10 10h.01M13.500 10h.01M17 10h.01M8 14h8"/>',
  music: '<circle cx="7" cy="17.500" r="2.500"/><circle cx="17" cy="15.500" r="2.500"/><path d="M9.500 17.500V6.500l10-2v11"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.500 2h-15Z"/><path d="M10 20.500h4"/>',
  bulb: '<path d="M9.5 17.500h5M10.500 20.500h3"/><path d="M9.500 17.500v-1c0-1-.5-1.700-1.200-2.400a5.500 5.500 0 1 1 7.400 0c-.7.700-1.200 1.400-1.200 2.400v1"/>',
  joystick: '<circle cx="12" cy="6.500" r="3"/><path d="M12 9.500V15"/><path d="M5 20v-2a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v2Z"/>'
};
function icon(name, cls) {
  return '<svg class="ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}

/* Spiele-Katalog (alle Spiele, die es gerade gibt). Man muss sie erst herunterladen.
   src = Entwickler-Ordner relativ zu "Dokumente" (wenn vorhanden, kommt der Download von dort, sonst aus dem
   Paket Launcherdateien\Store\<id>). exe = Start-Datei im Spielordner.
   cost = so viele Tokens kostet das Freischalten (tokens.js), ohne cost ist es frei. Seit 3.3 hat kein Spiel mehr einen Preis (Wunsch 22.12.2026). mp = man kann Freunde einladen (friends.js).
   trailer/loop = fertige Videos in assets/games/<folder>/ (Trailer mit Musik, Loop stumm fuer die Startseite). */
const BUILTIN_GAMES = [
  /* Unreal-Engine-5-Versionen (Projekte in Dokumente\Unreal Projects, gepackt nach Build\Windows) */
  {
    id: 'the-collector-ue', name: 'The Collector (Unreal)', mp: true, src: 'Unreal Projects\\TheCollector\\Build\\Windows', exe: 'TheCollector.exe',
    genre: 'Horror-Comedy', tags: ['Horror', 'Comedy', 'Mehrspieler', 'Unreal Engine 5'], color: '#e23b3b', coverStyle: 'creepy',
    tagline: 'Neu gebaut in Unreal Engine 5. Jetzt mit Mehrspieler.',
    desc: 'The Collector, komplett neu gebaut in Unreal Engine 5 – mit echtem Licht und Schatten. Drei Häuser: das Miller-Haus, das alte Museum und das Spielzeug-Hotel. Sammle die Teile des Hearthlight, versteck dich vor dem blinden Lauscher und entkomme im Finale dem Sammler selbst. Mit Opa Tannenzapf, Story-Momenten und einem Ende, das du nicht erwartest. Neu: Mehrspieler für bis zu 4 Spieler mit 5-stelligem Raum-Code und Proximity-Voice – wer in deiner Nähe ist, hört dich. (Beta)',
    folder: 'collector-ue', poster: 'poster',
    scenes: [
      { img: 'ue-1', cap: 'THE COLLECTOR', sub: 'Neu gebaut in Unreal Engine 5. Jetzt mit Mehrspieler.' },
      { img: 'ue-2', cap: 'Das Miller-Haus.', sub: 'Pip ist weg.' },
      { img: 'ue-3', cap: 'Das alte Museum.', sub: 'Die Wächter sind nach Hause gegangen. Etwas anderes nicht.' },
      { img: 'ue-4', cap: 'Es fing so gemütlich an.', sub: 'Dann ging das Feuer aus.' },
      { img: 'ue-5', cap: 'Und ER wartet auch.', sub: '' },
      { img: 'ue-1', cap: 'THE COLLECTOR', sub: 'Jetzt in deiner Bibliothek', end: true }
    ]
  },
  {
    id: 'night-circuit-ue', name: 'Night Circuit (Unreal)', src: 'Unreal Projects\\NightCircuit\\Build\\Windows', exe: 'NightCircuit.exe',
    genre: 'Rennspiel', tags: ['Rennen', 'Neon', 'Nacht', 'Unreal Engine 5'], color: '#22d3ee', coverStyle: 'neon',
    tagline: 'Die Neon-Stadt. Jetzt in Unreal Engine 5.',
    desc: 'Die Neon-Stadt, neu gebaut in Unreal Engine 5: nasse Straßen, über 100 Hochhäuser, Laternen und Werbe-Bildschirme bei Nacht. Fahr Straßenrennen über 3 Runden durch leuchtende Tore – mit Nitro, Drift-Punkten und Bestzeiten – oder cruise im Free Ride durch die Stadt. Mit Motor-Sound und frei belegbaren Tasten. (Beta)',
    folder: 'nightcircuit-ue', poster: 'poster',
    scenes: [
      { img: 'ue-1', cap: 'NIGHT CIRCUIT', sub: 'Neu gebaut in Unreal Engine 5.' },
      { img: 'ue-2', cap: 'Neon. Asphalt. Vollgas.', sub: '' },
      { img: 'ue-3', cap: '3 Runden. Keine Gnade.', sub: 'Straßenrennen durch Neon-Tore' },
      { img: 'ue-4', cap: 'Die Stadt gehört dir.', sub: 'Free Ride' },
      { img: 'ue-1', cap: 'NIGHT CIRCUIT', sub: 'Jetzt in deiner Bibliothek', end: true }
    ]
  },
  {
    id: 'fraglings', name: 'FRAGLINGS', src: 'Unreal Projects\\Fraglings\\Build\\Windows', exe: 'Fraglings.exe',
    genre: 'Shooter', tags: ['Shooter', 'Action', 'Bots', 'Unreal Engine 5'], color: '#f59e0b', coverStyle: 'neon',
    tagline: 'Echt. Schnell. Gnadenlos.',
    desc: 'Realistischer Shooter in Unreal Engine 5. Kämpf allein oder im Team gegen bis zu 11 Bots auf 3 Maps (Dockside, Frostbite, Ashgrove) in 7 Modi: Team Deathmatch, Free-for-all, Gun Game, Detonate, Survival, Schießstand und 1 gegen 3. Dazu Messer- und Waffen-Skins, Shop, Truhen, Luftschlag und Aufklärungsdrohne. (Beta)',
    folder: 'fraglings',
    trailer: 'trailer.webm', loop: 'loop.webm', poster: 'poster',
    scenes: [
      { img: 'ue-1', cap: 'FRAGLINGS', sub: 'Echt. Schnell. Gnadenlos.' },
      { img: 'ue-2', cap: 'Willkommen in Dockside.', sub: 'Container, Kräne und Lagerhallen' },
      { img: 'ue-3', cap: 'Jeder Frag zählt.', sub: '7 Modi, bis zu 11 Bots' },
      { img: 'ue-4', cap: 'Frostbite.', sub: 'Schnee, Hütten und Tannen' },
      { img: 'ue-5', cap: 'Bleib bei deinem Team.', sub: '' },
      { img: 'ue-1', cap: 'FRAGLINGS', sub: 'Jetzt in deiner Bibliothek', end: true }
    ]
  },
  /* beta: true = vor dem Download kommt eine grosse Beta-Warnung, dazu ein BETA-Abzeichen.
     Fehlt der Build-Ordner noch, steht beim Spiel "Bald verfügbar" (nicht installierbar). */
  {
    /* Wunsch (22.12.2026): "das richtige Game" - LAST RIDE 1.0, keine Beta mehr. Drei Inseln, online mit Freunden per Raum-Code. */
    id: 'last-ride', name: 'LAST RIDE', beta: false, mp: true, src: 'Unreal Projects\\LastRide\\Build\\Windows', exe: 'LastRide.exe',
    genre: 'Battle Royale', tags: ['Shooter', 'Online', '3 Inseln', 'Bots', 'Skins', 'Unreal Engine 5'], color: '#f97316', coverStyle: 'dusk',
    tagline: 'Der Jahrmarkt hat geschlossen. Für immer.',
    desc: 'Battle Royale auf drei Inseln: dem verlassenen Jahrmarkt, dem verschneiten Snowdrift Harbor und dem Wüsten-Autokino Dustbowl Drive-In. Spring aus dem Ballon, öffne deinen Fallschirm, loote Truhen und sei der Letzte, der steht. Allein gegen Bots oder online mit Freunden per Raum-Code, in Solo, Duos, Squads oder Team Rumble 10 gegen 10. Bauen und Editieren, Schild-Fizz, Shotgun, SMG, Pistole und mehr, und ein Sturm, der immer näher kommt. Dazu 18 Skins, Waffen-Wraps, Spitzhacken, Emotes und ein Item Shop, der jeden Tag wechselt. Gebaut in Unreal Engine 5.',
    folder: 'lastride', poster: 'poster',
    scenes: [
      { img: 'ue-1', cap: 'LAST RIDE', sub: 'Der Jahrmarkt hat geschlossen. Für immer.' },
      { img: 'ue-2', cap: 'Spring aus dem Ballon.', sub: 'Und öffne den Fallschirm. Rechtzeitig.' },
      { img: 'ue-3', cap: 'Loote die Truhen.', sub: 'Shotgun, SMG, Pistole …' },
      { img: 'ue-4', cap: 'Der Sturm kommt.', sub: 'Bleib in der Zone.' },
      { img: 'ue-5', cap: 'Nur einer fährt die letzte Runde.', sub: '' },
      { img: 'ue-1', cap: 'LAST RIDE', sub: 'Jetzt in deiner Bibliothek', end: true }
    ]
  },
  /* Wunsch (22.12.2026): HIGHWIRE als richtiges Spiel in Unreal Engine 5 (vorher eine kleine Browser-Demo, gleiche id, damit Spielzeit und Update bleiben).
     Quelle: Documents\Unreal Projects\Highwire. */
  {
    id: 'highwire', name: 'HIGHWIRE', beta: true, src: 'Unreal Projects\\Highwire\\Build\\Windows', exe: 'Highwire.exe',
    genre: 'Action / Open World', tags: ['Superheld', 'Swingen', 'Open World', 'Multiplayer', 'Controller', 'Unreal Engine 5'], color: '#2ef2e0', coverStyle: 'dusk',
    tagline: 'Port Halden braucht einen Helden.',
    desc: 'Zwei Helden, eine offene Stadt, gebaut in Unreal Engine 5. Theo schwingt als HIGHWIRE an Seilen durch die Straßenschluchten von Port Halden, Adrian fliegt als VANGUARD in seiner Rüstung und schießt Energiestrahlen. Dich erwarten 29 Hauptmissionen, 14 Nebenmissionen, Rennen, Zufallsereignisse und Bosse. Neu: Du kannst jetzt mit Freunden zusammen spielen. Zu zweit, zu dritt oder zu viert durch dieselbe Stadt: Einer macht sein Spiel auf, die anderen tippen seinen Freundes-Code ein. Ihr seht dieselben Gegner, Leute und Autos und löst zusammen Verbrechen. Im neuen Modus Wellen verteidigt ihr eine Straße, und jede Welle wird schwerer. Bist du umgehauen, stellt sich ein Freund neben dich und hilft dir in 3 Sekunden wieder hoch. Die Story spielst du weiter allein. Im selben WLAN reicht der Code. Wohnt dein Freund woanders, muss euer Router ihn reinlassen: Dafür gibt es den Knopf ROUTER FRAGEN. Frag vorher den Erwachsenen, dem der Router gehört. Im Code fürs Internet steckt deine Internet-Adresse, also gib ihn nur echten Freunden. Alle brauchen dieselbe Version vom Spiel. Mit zwei echten PCs ist das Zusammenspielen noch nicht getestet. Auch neu: Zimmerlicht. Mit dem eigenen Programm PC-Farben leuchten deine Lampen kurz auf, wenn etwas Großes passiert. PC-Farben ist hier nicht dabei, ohne läuft das Spiel ganz normal. Das Spiel ist auf Deutsch, in den Einstellungen kannst du auf Englisch umstellen. Die Figuren in der Geschichte reden englisch. Du lernst beim Spielen: Große Karten zeigen dir eine Taste nach der anderen, und „Zeig mir den Weg“ führt dich mit einer Lichtspur hin. IRIS und ATLAS sind eine richtige KI. Drück F1 (Controller: View + B, auf PlayStation Create + Kreis) und red einfach mit ihnen, auch auf Deutsch. Dafür lädst du im Launcher das KI-Paket dazu. Du musst es nicht laden, aber es ist ein riesengroßer Vorteil im Spiel. Die KI läuft komplett auf deinem PC. Beim Plaudern erzählt sie manchmal Quatsch, aber Tasten, Orte und Missionen kommen aus dem echten Spiel. Im KI-Skin-Designer tippst oder sagst du, wie dein Held aussehen soll, und der Anzug wird daraus gebaut, auch ohne Internet. Spielbar mit Maus und Tastatur oder Controller. Beim ersten Start kann es kurz ruckeln. Das ist eine Beta, es wird noch weitergebaut.',
    was: ['Du bist Theo Marsh, 19, Student und Aushilfe in einer Fahrradwerkstatt – und heimlich HIGHWIRE. Schwing dich an Seilen durch Port Halden bei Sonnenuntergang, zieh dich mit Q blitzschnell an Kanten, lauf Wände hoch und stoppe drei Diebe am Hafen. Mit First- und Third-Person-Kamera (V). Spielbare Demo, das richtige Spiel kommt später.', 'Zwei Helden, eine offene Stadt, gebaut in Unreal Engine 5. Theo schwingt als HIGHWIRE an Seilen durch die Straßenschluchten von Port Halden, Adrian fliegt als VANGUARD in seiner Rüstung und schießt Energiestrahlen. Dich erwarten 16 Hauptmissionen, 14 Nebenmissionen, Rennen, Zufallsereignisse und 5 Bosse. Neu: der KI-Skin-Designer. Du tippst oder sagst auf Deutsch oder Englisch, wie dein Held aussehen soll, und der Anzug wird daraus gebaut, komplett ohne Internet. Dazu zwei neue Anzüge und neue Animationen beim Laufen, Ducken, Rutschen und Landen. Spielbar mit Maus und Tastatur oder Controller. Das ist eine Beta, es wird noch weitergebaut.', 'Zwei Helden, eine offene Stadt, gebaut in Unreal Engine 5. Theo schwingt als HIGHWIRE an Seilen durch die Straßenschluchten von Port Halden, Adrian fliegt als VANGUARD in seiner Rüstung und schießt Energiestrahlen. Dich erwarten 29 Hauptmissionen, 14 Nebenmissionen, Rennen, Zufallsereignisse und Bosse. Neu: Jeder Schwung trägt dich höher. Es gibt 12 neue Attacken, und ein großer Hinweis zeigt dir die Taste direkt neben deinem Helden. First Person klappt jetzt auch beim Schwingen (Taste V oder im Menü). Figuren verschwinden nicht mehr, wenn du sie triffst. Die Leute in der Stadt laufen normal, warten an Ampeln und weichen dir aus. Dazu bessere Grafik, größere Schrift und ein aufgeräumtes Bild. Im KI-Skin-Designer tippst oder sagst du auf Deutsch oder Englisch, wie dein Held aussehen soll, und der Anzug wird daraus gebaut, komplett ohne Internet. Spielbar mit Maus und Tastatur oder Controller. Beim ersten Start kann es kurz ruckeln. Das ist eine Beta, es wird noch weitergebaut.', 'Zwei Helden, eine offene Stadt, gebaut in Unreal Engine 5. Theo schwingt als HIGHWIRE an Seilen durch die Straßenschluchten von Port Halden, Adrian fliegt als VANGUARD in seiner Rüstung und schießt Energiestrahlen. Dich erwarten 29 Hauptmissionen, 14 Nebenmissionen, Rennen, Zufallsereignisse und Bosse. Neu: der KI-Helfer. Drück F1 (Controller: View + B, auf PlayStation Create + Kreis) und frag IRIS oder ATLAS, wie etwas im Spiel geht, auf Deutsch oder Englisch. Kleine Tippfehler sind okay. Klappt etwas nicht, zeigt dir der Helfer von selbst einen Tipp mit der richtigen Taste. Er läuft komplett auf deinem PC und kennt nur das Spiel. Versteht er einen Satz nicht, zeigt er dir Themen zum Anklicken. Außerdem neu: Das Seil geht genau dahin, wo du hinzielst, und ein Punkt zeigt dir das schon vorher. Schwingen und Ziehen brichst du jederzeit mit der Leertaste ab, und an Ampeln und Laternen bleibst du nicht mehr hängen. Im Kampf steht die Taste über dem Gegner, und du siehst und hörst jeden Treffer. First Person ist aufgeräumt, und die Leute laufen auf dem Boden statt in der Luft. Im KI-Skin-Designer tippst oder sagst du, wie dein Held aussehen soll, und der Anzug wird daraus gebaut, auch ohne Internet. Spielbar mit Maus und Tastatur oder Controller. Beim ersten Start kann es kurz ruckeln. Das ist eine Beta, es wird noch weitergebaut.', 'Zwei Helden, eine offene Stadt, gebaut in Unreal Engine 5. Theo schwingt als HIGHWIRE an Seilen durch die Straßenschluchten von Port Halden, Adrian fliegt als VANGUARD in seiner Rüstung und schießt Energiestrahlen. Dich erwarten 29 Hauptmissionen, 14 Nebenmissionen, Rennen, Zufallsereignisse und Bosse. Neu: IRIS und ATLAS sind jetzt eine richtige KI. Drück F1 (Controller: View + B, auf PlayStation Create + Kreis) und red einfach mit ihnen, sie antworten mit eigenen Worten. Dafür lädst du im Launcher das KI-Paket dazu. Du musst es nicht laden, aber es ist ein riesengroßer Vorteil im Spiel. Frag „Wo ist der nächste Kampf?“ oder „Was geht hier ab?“: Sie kennen deinen Spielstand und setzen dir den Marker, das geht auch ohne Paket. Außerdem neu: Du siehst immer, wohin du musst, mit einem kurzen Satz, Metern am Marker und einer Lichtspur auf der Straße. Bei Backflips in First Person dreht sich die Kamera mit. Solange sie sich dreht, passt das Fadenkreuz noch nicht genau, das wird im nächsten Update repariert. Du kannst die Drehung in den Einstellungen ausschalten. Hinter den Fenstern sind jetzt echte Zimmer mit Lampen, Möbeln und Leuten, und das Tageslicht ist wärmer. Die KI läuft komplett auf deinem PC. Beim Plaudern erzählt sie manchmal Quatsch, aber Tasten, Orte und Missionen kommen aus dem echten Spiel. Im KI-Skin-Designer tippst oder sagst du, wie dein Held aussehen soll, und der Anzug wird daraus gebaut, auch ohne Internet. Spielbar mit Maus und Tastatur oder Controller. Beim ersten Start kann es kurz ruckeln. Das ist eine Beta, es wird noch weitergebaut.', 'Zwei Helden, eine offene Stadt, gebaut in Unreal Engine 5. Theo schwingt als HIGHWIRE an Seilen durch die Straßenschluchten von Port Halden, Adrian fliegt als VANGUARD in seiner Rüstung und schießt Energiestrahlen. Dich erwarten 29 Hauptmissionen, 14 Nebenmissionen, Rennen, Zufallsereignisse und Bosse. Neu: Das Spiel ist jetzt auf Deutsch. Das gilt für Menüs, Ziele, Tipps und Untertitel. In den Einstellungen kannst du auf Englisch umstellen. Die Figuren in der Geschichte reden weiter englisch. Auch neu: Du lernst beim Spielen. Große Karten zeigen dir eine Taste nach der anderen, und weiter geht es erst, wenn es geklappt hat. Ist eine Übung zu schwer, halt E gedrückt und überspring sie. Jede Mission sagt dir vorher, worum es geht, und danach, was du geschafft hast. Du weißt nicht, wohin? Klick auf „Zeig mir den Weg“, und eine Lichtspur führt dich hin. Das Fadenkreuz ist repariert: In First Person fliegt das Seil auch nach einem Backflip genau dahin, wo du zielst. An den Straßen gibt es jetzt Läden mit Markisen und Schaufenstern, Obststände und Dampf aus den Gullys. IRIS und ATLAS sind eine richtige KI. Drück F1 (Controller: View + B, auf PlayStation Create + Kreis) und red einfach mit ihnen, auch auf Deutsch. Dafür lädst du im Launcher das KI-Paket dazu. Du musst es nicht laden, aber es ist ein riesengroßer Vorteil im Spiel. Die KI läuft komplett auf deinem PC. Beim Plaudern erzählt sie manchmal Quatsch, aber Tasten, Orte und Missionen kommen aus dem echten Spiel. Im KI-Skin-Designer tippst oder sagst du, wie dein Held aussehen soll, und der Anzug wird daraus gebaut, auch ohne Internet. Spielbar mit Maus und Tastatur oder Controller. Beim ersten Start kann es kurz ruckeln. Das ist eine Beta, es wird noch weitergebaut.'],   // frühere Original-Texte (Name, Kurztext oder Beschreibung): werden in den Bibliotheken durch die neuen ersetzt
    folder: 'highwire', poster: 'poster',
    scenes: [
      { img: 'ue-1', cap: 'HIGHWIRE', sub: 'Port Halden braucht einen Helden.' },
      { img: 'ue-19', cap: 'Spielt zusammen.', sub: 'Neu: Bis zu vier Freunde in derselben Stadt' },
      { img: 'ue-20', cap: 'Kämpft gemeinsam.', sub: 'Neu: Ihr seht alle dieselben Gegner' },
      { img: 'ue-22', cap: 'Haltet die Wellen auf.', sub: 'Neu: Jede Welle wird schwerer' },
      { img: 'ue-21', cap: 'Hilf deinem Freund hoch.', sub: 'Neu: 3 Sekunden, und es geht weiter' },
      { img: 'ue-16', cap: 'Lern es beim Spielen.', sub: 'Tipps auf Deutsch zeigen dir die Tasten' },
      { img: 'ue-17', cap: 'Lauf an den Läden vorbei.', sub: 'Markisen, Schaufenster und Obststände' },
      { img: 'ue-18', cap: 'Lass dir den Weg zeigen.', sub: 'Ein Klick, und die Lichtspur führt dich hin' },
      { img: 'ue-13', cap: 'Red mit einer echten KI.', sub: 'IRIS und ATLAS antworten mit eigenen Worten' },
      { img: 'ue-14', cap: 'Folg den Pfeilen.', sub: 'Eine Lichtspur zeigt dir den Weg' },
      { img: 'ue-15', cap: 'Schau in die Fenster.', sub: 'Echte Zimmer mit Lampen und Leuten' },
      { img: 'ue-11', cap: 'Ziel genau.', sub: 'Das Seil geht dahin, wo du hinzielst' },
      { img: 'ue-12', cap: 'Schlag zurück.', sub: 'Die Taste steht über dem Gegner' },
      { img: 'ue-6', cap: 'Schwing dich immer höher.', sub: 'Jeder Schwung trägt dich weiter hoch' },
      { img: 'ue-8', cap: 'Sieh mit eigenen Augen.', sub: 'First Person, auch beim Schwingen' },
      { img: 'ue-7', cap: 'Nutz alle Attacken.', sub: '12 Stück, vom Seil-Kick bis zur Schockwelle' },
      { img: 'ue-9', cap: 'Lauf durch eine lebendige Stadt.', sub: 'Leute warten an Ampeln und weichen dir aus' },
      { img: 'ue-3', cap: 'Sag, wie dein Anzug aussehen soll.', sub: 'Mit dem KI-Skin-Designer' },
      { img: 'ue-4', cap: 'Stell dich SOVEREIGN.', sub: '29 Hauptmissionen und viele Bosse' },
      { img: 'ue-5', cap: 'Zwei Helden. Eine Stadt.', sub: 'Tag und Nacht, von Sonne bis Gewitter' },
      { img: 'ue-1', cap: 'HIGHWIRE', sub: 'Jetzt in deiner Bibliothek', end: true }
    ]
  },
  /* Wunsch (22.12.2026): Mountainbike-Demo. "BikeGame Demo" ist nur der Arbeitstitel, der echte Name kommt spaeter. Dann nur name, Texte und Cover
     aendern, die id bleibt (sonst verlieren alle Spielzeit und Installation). Quelle: Documents\Unreal Projects\BikeGame. */
  {
    id: 'bike-game', name: 'BikeGame Demo', beta: true, src: 'Unreal Projects\\BikeGame\\Build\\Windows', exe: 'BikeGame.exe',
    genre: 'Sport', tags: ['Mountainbike', 'Tricks', 'Controller', 'Demo', 'Unreal Engine 5'], color: '#8bd450', coverStyle: 'dusk',
    tagline: 'Riesige Sprünge. Cleane Tricks.',
    desc: 'Mountainbike-Demo in Unreal Engine 5. Fahr dreizehn lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 11 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman, Can-Can, Bar Spin und Tailwhip. Neu in Version 0.7.1.1: Die alten Whips sind zurück. Das Bike dreht wieder ohne Stopp weiter, solange du den Stick hältst, und kommt zurück, wenn du loslässt. Hältst du zu lange, landest du schief und stürzt. Dazu ist alles viel übersichtlicher. Beim Fahren siehst du nur noch dein Tempo und deine Punkte, und Tricks stehen kurz oben in der Mitte. Das Hauptmenü hat nur noch sechs große Punkte, Seltenes steht unter Mehr. Deine Strecke suchst du dir jetzt mit Bildern aus. Auf der neuen Seite Rekorde stehen deine Punkte und deine beste Zeit für jede Strecke. Auf der Startseite siehst du, was im Update dazugekommen ist. Die ganze Tastenliste findest du im Pause-Menü, für Controller oder für Tastatur. Hinweise kommen nur noch, wenn du etwas zum ersten Mal brauchst, und du kannst sie in den Einstellungen unter Spiel ausmachen. Bar Spin und Tailwhip gehen direkt mit dem rechten Stick oder mit Pfeil rechts und links. Für Superman und No-Hander hältst du R1, RB oder E dazu. Alle Bikes haben Schweißnähte, Kabel und zweifarbigen Lack. Fahr zum Beispiel GAMS, leicht und flink, oder LAWINE, bei der der Dämpfer mitten durch den Rahmen geht. Beim Springen hältst du die Taste und lässt kurz vor der Kante los. Im Manual kannst du weiter lenken. In den Einstellungen unter Steuerung stellst du ein, wie stark die Nase in der Luft runtergeht. Ins Tal kommst du sofort: im Pause-Menü unter Mehr, beim Fahren mit dem Steuerkreuz nach unten (halten) oder mit T. Läuft auf deinem PC das Licht-Programm PC-Farben, macht dein Zimmerlicht mit: Beim Fahren, beim Boost und im Menü bleibt es dunkel, bei Tricks und beim Sturz geht das Licht an. Bei einem richtig guten Trick und im Ziel leuchtet es gold. Stell es im Spiel bei Einstellungen unter Zimmerlicht ein. Ohne PC-Farben ändert sich nichts. Die Line Legende ist 3,7 km lang, vom Gipfel bis ins Tal, mit den größten Sprüngen im Spiel. An drei Abzweigungen entscheidest du beim Fahren selbst, ob du links oder rechts fährst. Nur hier gibt es den Riesen-Wallride, den Sprung durchs Felstor, den Klippen-Drop, drei Gaps am Stück und eine hohe Quarterpipe. Die Line Gipfelkreuz springt viermal über die Gipfel-Line, und unten wartet der große Holz-Kicker. Fahr mit deinen Freunden, bis zu 4 Leute auf einem Berg! Geh im Menü auf Mit Freunden. Im gleichen WLAN geht es ohne Code. Übers Internet gibt einer seinen Freunde-Code weiter, die anderen tippen ihn ein und kommen mitten in der Fahrt dazu. Dafür öffnet das Spiel einen Port im Router, frag vorher deine Eltern. Gib den Code nur echten Freunden und poste ihn nirgends, da steckt deine Internet-Adresse drin. Das Fahren mit Freunden ist noch nicht mit zwei echten PCs getestet. Alle brauchen mindestens Version 0.6.5.1. Der Boost (L1, LB oder C) wirkt sofort und wird beim Halten immer stärker. Dirtbikes springen höher und drehen schneller, stürzen aber viel leichter. Im Bike Shop tauschst du Gabel, Dämpfer, Lenker, Bremsen, Pedale, Laufräder und Reifen. Hol dir jeden Tag 3 neue Aufgaben und sammel mit der Flow-Kette bis zu doppelte Punkte. Das Neon-Bike GLÜHWURM ist gratis und nur zum Spaß, also ohne Punkte, Taler und Rekorde. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.',
    was: ['Mountainbike-Demo in Unreal Engine 5. Fahr zwei lange Lines voller riesiger Sprünge runter, bis zu 24 Meter weit. In der Luft hast du 8 Tricks: Whip, Backflip, Frontflip, Tabletop, 360, No-Hander, Superman und Can-Can. Am besten mit Controller, Tastatur und Maus gehen auch. Das ist eine frühe Demo: Ton und Menü fehlen noch, mit Esc beendest du das Spiel.', 'Mountainbike-Demo in Unreal Engine 5. Fahr zwei lange Lines voller riesiger Sprünge runter, bis zu 24 Meter weit. In der Luft hast du 8 Tricks: Whip, Backflip, Frontflip, Tabletop, 360, No-Hander, Superman und Can-Can. Neu in Version 0.2: ein echtes Downhill-Bike, bei dem Gabel und Dämpfer sichtbar federn, ein Fullface-Helm mit Brille, Sounds für Nabe, Reifen, Wind und Landungen und ein Menü mit Line-Wahl, Einstellungen und deinem Bestwert. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr zwei lange Lines voller riesiger Sprünge runter, bis zu 24 Meter weit. In der Luft hast du 7 Tricks: Whip, Backflip, Tabletop, 360, No-Hander, Superman und Can-Can. Dein Downhill-Bike federt vorne und hinten sichtbar, und die Nabe surrt beim Rollen. Neu in Version 0.2.1: Der Controller ist jetzt die Hauptsteuerung, mit stufenlosem Stick, Vibration und den richtigen Tastennamen für Xbox, PlayStation und Switch. Das Lenken ist weicher, und im Menü kannst du die Steuerung einstellen. Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr zwei lange Lines voller riesiger Sprünge runter, bis zu 38 Meter weit. In der Luft hast du 7 Tricks: Whip, Backflip, Tabletop, 360, No-Hander, Superman und Can-Can. Neu in Version 0.2.2: Der Whip hat kein Ende mehr. Solange du hältst, dreht sich das Bike weiter raus, sogar ganz rum. Aber wer quer landet, stürzt. Außerdem fühlt sich alles viel schneller an, die Rampen bremsen dich nicht mehr aus, der Stick reagiert direkter und der Fahrer sitzt sauber auf dem Bike. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr zwei lange Lines voller riesiger Sprünge runter, bis zu 38 Meter weit. In der Luft hast du 7 Tricks: Whip, Backflip, Tabletop, 360, No-Hander, Superman und Can-Can. Neu in Version 0.2.3: Der Backflip hat jetzt echte Physik. Zieh am Absprung zurück und halte, dann lass kurz vor der vollen Drehung los. Bist du zu tief, stürzt du. Das Lenken ist viel ruhiger und hat mehr Gewicht. Die Nabe ist richtig laut, und beim Treten hörst du leise die Kette. Punkte gibt es jetzt dafür, wie lange und wie weit du einen Trick hältst, wildes Knöpfe-Drücken bringt nichts mehr. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr zwei lange Lines voller riesiger Sprünge runter, über 40 Meter weit. In der Luft hast du 7 Tricks: Whip, Backflip, Tabletop, 360, No-Hander, Superman und Can-Can. Neu in Version 0.3.0: Es gibt einen Gondel-Lift. Beide Lines enden unten an der Talstation, von da fährst du in rund 21 Sekunden wieder hoch. Keine Lust zu warten? Halte die Taste, dann geht es schneller, oder spring direkt nach oben. An der Bergstation suchst du dir deine nächste Line aus und fährst einfach durch ihr Tor. Beide Lines sind auch länger: 8 Sprünge auf der Pro Line, 9 auf der Flow Line. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr zwei lange Lines voller riesiger Sprünge runter, über 40 Meter weit. In der Luft hast du 7 Tricks: Whip, Backflip, Tabletop, 360, No-Hander, Superman und Can-Can. Mit dem Gondel-Lift kommst du wieder hoch. Neu in Version 0.4.0: Neben dem Lift steht jetzt ein Bike-Shop mit drei Downhill-Bikes. MURMEL gehört dir von Anfang an, GRANTLER verzeiht schiefe Landungen und FIRNBLITZ dreht schneller bei Whips und 360s. Bei jedem Bike färbst du 10 Teile in 18 Farben, glänzend, matt oder metallic. Gute Läufe bringen dir Ruf, und mit genug Ruf melden sich bis zu 5 Sponsoren. Erfüllst du ihre Wünsche, zahlen sie dir Taler für neue Bikes und besondere Farben. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr fünf lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 7 Tricks: Whip, Backflip, Tabletop, 360, No-Hander, Superman und Can-Can. Mit dem Gondel-Lift kommst du wieder hoch. Neu in Version 0.5.0: drei neue Lines. Wurzelwerk ist Downhill mit Wurzeln, Steinen und Drops. Im Zirkus warten Shark Fin, zwei Wallrides, Step-up, Step-down, Drop, Hip und Roadgap. Der Kurvenkönig hat große Anlieger und ist gut zum Üben. Die Anlieger drücken dich jetzt mit durch die Kurve, und dein Fahrer legt das Bike vor der Landung passend zum Boden. Im Bike-Shop neben dem Lift gibt es drei Downhill-Bikes, bei jedem färbst du 10 Teile in 18 Farben. Sponsoren zahlen dir Taler, wenn du ihre Wünsche erfüllst. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr fünf lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 7 Tricks: Whip, Backflip, Tabletop, 360, No-Hander, Superman und Can-Can. Mit dem Gondel-Lift kommst du wieder hoch. Neu in Version 0.6.0: Steig mit F vom Bike ab (Controller: Dreieck oder Y), dann kannst du laufen, rennen und springen. Unten im Tal liegt jetzt das Dorf Flowkirchen mit drei Shops zum Reingehen. Die Schraubenkiste hat Teile, Stoffwechsel hat Kleidung, und bei Schluckauf stellst du dein Fahrwerk ein. Häuser und Brunnen sind fest, du fährst also nicht mehr durch. Beim Whip schwingt das Bike träger und echter zurück. Im Bike-Shop neben dem Lift gibt es drei Downhill-Bikes, bei jedem färbst du 10 Teile in 18 Farben. Sponsoren zahlen dir Taler, wenn du ihre Wünsche erfüllst. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr fünf lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 8 Tricks: Whip, 360, Backflip, Tabletop, Turndown, No-Hander, Superman und Can-Can. Mit dem Gondel-Lift kommst du wieder hoch. Neu in Version 0.6.1: Die Kurven sind viel leichter, du fliegst seltener raus. Mit L1 oder LB (Tastatur: C) duckst du dich und nimmst Speed mit. Dann springst du weiter und hebst bei kleinen Wellen nicht mehr ab. Neuer Trick: der Turndown mit R1 oder RB (Tastatur: E). Einen 360 machst du jetzt mit dem Whip, einfach einmal ganz rum. Die Nabe klickt auch bei Dauergas, und Taler siehst du groß im Bild. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen, für Teile, Kleidung und Fahrwerk. Im Bike-Shop gibt es drei Downhill-Bikes, bei jedem färbst du 10 Teile in 18 Farben. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr fünf lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 9 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman und Can-Can. Mit dem Gondel-Lift kommst du wieder hoch. Neu in Version 0.6.2: Für den Seat Grab hältst du in der Luft Viereck (Xbox und Tastatur: X), das geht auch im Tabletop. Der Tuck No-Hander ersetzt den No-Hander, und der Tabletop liegt flacher. Am Anfang von Pro Line und Flow Line kommen jetzt vier kleine Sprünge hintereinander. Duck dich davor mit L1 oder LB (Tastatur: C), dann nimmst du Speed mit und überspringst eine Landung. Das Ducken und die Taler hörst du jetzt lauter. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen, für Teile, Kleidung und Fahrwerk. Im Bike-Shop gibt es drei Downhill-Bikes zum Umfärben. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr zehn lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 9 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman und Can-Can. Mit dem Gondel-Lift kommst du wieder hoch. Neu in Version 0.6.3: Fünf neue Lines. Im Haifischbecken fährst du über Shark Fins, die Achterbahn hat zwei Wallrides, im Überflieger springst du durch Ringe, im Känguru kommen ganze Sprung-Serien, und im Treppenhaus geht es über Stufen rauf und runter. Mit Transfers wechselst du mitten in der Fahrt die Line: Lenk beim Schild TRANSFER auf die Holzrampe. Das Spiel kennt jetzt auch mehr Controller. Nachgebaute Switch-Controller sollten gehen, das ist aber noch ganz frisch. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen, für Teile, Kleidung und Fahrwerk. Im Bike-Shop gibt es drei Downhill-Bikes zum Umfärben. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr zehn lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 9 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman und Can-Can. Mit Transfers wechselst du mitten in der Fahrt die Line, und mit dem Gondel-Lift kommst du wieder hoch. Neu in Version 0.6.3.1: das Neon-Bike GLÜHWURM. Es ist gratis und immer da, du schaltest es in der Garage, im Hauptmenü oder in der Pause ein. Halt Ducken für den Turbo, dann fliegst du auf der Pro Line von einem großen Sprung zum nächsten, bis über 200 Meter weit. Das ist nur zum Spaß, also ohne Punkte, Taler und Rekorde. Auch auf den normalen Bikes bringt Ducken jetzt mehr: Solange du es hältst (L1, LB oder C), wirst du immer schneller. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen, für Teile, Kleidung und Fahrwerk. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Nachgebaute Switch-Controller sollten gehen, das ist aber noch ganz frisch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr zehn lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 9 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman und Can-Can. Mit Transfers wechselst du mitten in der Fahrt die Line, und mit dem Gondel-Lift kommst du wieder hoch. Neu in Version 0.6.4: Mega-Sprünge für den Double Backflip. Sie stehen unten auf den Lines Achterbahn und Treppenhaus. An den Rampen verlierst du jetzt weniger Tempo, und das Fahren fühlt sich viel schneller an. Wege und Wiesen sehen sauberer aus, und die km/h stehen groß im Bild. Ein Stick nach vorne in der Luft bringt dich nicht mehr zum Stürzen. Das Neon-Bike GLÜHWURM ist gratis und immer da, du schaltest es in der Garage, im Hauptmenü oder in der Pause ein. Halt Ducken für den Turbo, dann fliegst du auf der Pro Line von einem großen Sprung zum nächsten. Das ist nur zum Spaß, also ohne Punkte, Taler und Rekorde. In engen Kurven fährt es jetzt sicherer. Auch auf den normalen Bikes macht dich Ducken schneller, solange du es hältst (L1, LB oder C). Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen, für Teile, Kleidung und Fahrwerk. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Nachgebaute Switch-Controller sollten gehen, das ist aber noch ganz frisch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr zehn lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 9 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman und Can-Can. Auf den Lines Achterbahn und Treppenhaus stehen Mega-Sprünge für den Double Backflip. Neu in Version 0.6.4.1: Fahr gegen deinen eigenen Geist. Deine beste Fahrt fährt violett und durchsichtig mit. Jeden Tag warten 3 neue Aufgaben und eine Line des Tages auf dich, dafür gibt es Taler. Lässt du einen Tag aus, verlierst du nichts. Und mit der Flow-Kette bekommst du bis zu doppelte Punkte, wenn du deine Tricks hintereinander sauber landest. Mit Transfers wechselst du mitten in der Fahrt die Line, und mit dem Gondel-Lift kommst du wieder hoch. Solange du Ducken hältst (L1, LB oder C), wirst du schneller. Das Neon-Bike GLÜHWURM ist gratis und immer da, du schaltest es in der Garage, im Hauptmenü oder in der Pause ein. Damit ist Ducken der Turbo, aber nur zum Spaß, also ohne Punkte, Taler und Rekorde. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen, für Teile, Kleidung und Fahrwerk. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Nachgebaute Switch-Controller sollten gehen, das ist aber noch ganz frisch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr zehn lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 9 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman und Can-Can. Auf den Lines Achterbahn und Treppenhaus stehen Mega-Sprünge für den Double Backflip. Neu in Version 0.6.4.2: Dein Fahrer hat ein neues Outfit mit engem Trikot, weiter Hose und Knieschonern. Brust- und Rückenpanzer gibt es im Klamottenladen für 200 Taler, sie sind nur für die Optik. In den Einstellungen wählst du deinen Fahrstil: Steezy fährt tief mit den Ellbogen unten, Auf sicher sitzt aufrecht und darf beim Landen 5 Grad schiefer aufkommen, gibt aber 10 Prozent weniger Punkte. Und die Tricks laufen jetzt sauber ab: tief gehen, strecken, Trick, weich landen. Fahr gegen deinen eigenen Geist, deine beste Fahrt fährt violett und durchsichtig mit. Jeden Tag warten 3 neue Aufgaben und eine Line des Tages auf dich, und mit der Flow-Kette bekommst du bis zu doppelte Punkte. Mit Transfers wechselst du mitten in der Fahrt die Line, und mit dem Gondel-Lift kommst du wieder hoch. Solange du Ducken hältst (L1, LB oder C), wirst du schneller. Das Neon-Bike GLÜHWURM ist gratis und immer da, du schaltest es in der Garage, im Hauptmenü oder in der Pause ein. Damit ist Ducken der Turbo, aber nur zum Spaß, also ohne Punkte, Taler und Rekorde. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen, für Teile, Kleidung und Fahrwerk. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Nachgebaute Switch-Controller sollten gehen, das ist aber noch ganz frisch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr elf lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 9 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman und Can-Can. Auf den Lines Achterbahn und Treppenhaus stehen Mega-Sprünge für den Double Backflip. Neu in Version 0.6.4.3: Es geht ganz nach oben. Die zweite Gondel heißt Wolkentaxi und bringt dich von der Bergstation hoch zum Gipfel. Dort startet die Gipfel-Line, 1,7 Kilometer lang und mit 7 großen Sprüngen. Am Ende fliegst du beim Road Gap über eine echte Straße und kommst an der Bergstation raus. Da suchst du dir die nächste Line aus und fährst weiter bis ins Tal. Dein Fahrer trägt ein enges Trikot, eine weite Hose und Knieschoner, Brust- und Rückenpanzer gibt es im Klamottenladen. In den Einstellungen wählst du den Fahrstil: Steezy fährt tief mit den Ellbogen unten, Auf sicher sitzt aufrecht und darf beim Landen 5 Grad schiefer aufkommen, gibt aber 10 Prozent weniger Punkte. Fahr gegen deinen eigenen Geist, hol dir jeden Tag 3 neue Aufgaben und sammel mit der Flow-Kette bis zu doppelte Punkte. Mit Transfers wechselst du mitten in der Fahrt die Line. Solange du Ducken hältst (L1, LB oder C), wirst du schneller. Das Neon-Bike GLÜHWURM ist gratis und immer da, du schaltest es in der Garage, im Hauptmenü oder in der Pause ein. Damit ist Ducken der Turbo, aber nur zum Spaß, also ohne Punkte, Taler und Rekorde. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen, für Teile, Kleidung und Fahrwerk. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Nachgebaute Switch-Controller sollten gehen, das ist aber noch ganz frisch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr elf lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 11 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman, Can-Can, Bar Spin und Tailwhip. Neu in Version 0.6.5: Fahr mit deinen Freunden, bis zu 4 Leute auf einem Berg! Geh im Menü auf Mit Freunden. Im gleichen WLAN geht es ohne Code. Übers Internet gibt einer seinen Freunde-Code weiter, die anderen tippen ihn ein und kommen mitten in der Fahrt dazu. Dafür öffnet das Spiel einen Port im Router, frag vorher deine Eltern. Gib den Code nur echten Freunden und poste ihn nirgends, da steckt deine Internet-Adresse drin. Das Fahren mit Freunden ist brandneu und noch nicht mit zwei echten PCs getestet. Alle brauchen die gleiche Version. Auch neu: Der Boost (L1, LB oder C) wirkt sofort und wird beim Halten immer stärker, mit jedem Bike. Bar Spin und Tailwhip machst du mit R1 und dem rechten Stick, auf der Tastatur mit E und den Pfeilen. Das Dirtbike HOPSER ist gratis, dazu gibt es das Dirtbike KNALLFROSCH und den Freerider LAUSBUB. Dirtbikes springen höher und drehen schneller, stürzen aber viel leichter. Im Bike Shop tauschst du Gabel, Dämpfer, Lenker, Bremsen, Pedale, Laufräder und Reifen, und vier Balken zeigen dir, was dein Bike kann. Den Geist kannst du jetzt ausschalten. Mit dem Wolkentaxi fährst du bis zum Gipfel und springst auf der Gipfel-Line über eine echte Straße. Hol dir jeden Tag 3 neue Aufgaben und sammel mit der Flow-Kette bis zu doppelte Punkte. Das Neon-Bike GLÜHWURM ist gratis und nur zum Spaß, also ohne Punkte, Taler und Rekorde. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr dreizehn lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 11 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman, Can-Can, Bar Spin und Tailwhip. Neu in Version 0.6.5.1: Die Line Legende! 3,7 km vom Gipfel bis ins Tal, mit den größten Sprüngen im Spiel. An drei Abzweigungen entscheidest du beim Fahren selbst, ob du links oder rechts fährst. Nur hier gibt es den Riesen-Wallride, den Sprung durchs Felstor, den Klippen-Drop, drei Gaps am Stück und eine hohe Quarterpipe. Auch neu ist die Line Gipfelkreuz: Sie springt viermal über die Gipfel-Line, und unten wartet der große Holz-Kicker. Am Ende der Lines kommen jetzt Sprünge statt einer langen Geraden. Auf umgebauten Lines fährt dein alter Geist nicht mehr mit, deine nächste Fahrt macht einen neuen. Fahr mit deinen Freunden, bis zu 4 Leute auf einem Berg! Geh im Menü auf Mit Freunden. Im gleichen WLAN geht es ohne Code. Übers Internet gibt einer seinen Freunde-Code weiter, die anderen tippen ihn ein und kommen mitten in der Fahrt dazu. Dafür öffnet das Spiel einen Port im Router, frag vorher deine Eltern. Gib den Code nur echten Freunden und poste ihn nirgends, da steckt deine Internet-Adresse drin. Das Fahren mit Freunden ist noch nicht mit zwei echten PCs getestet. Alle brauchen die gleiche Version. Der Boost (L1, LB oder C) wirkt sofort und wird beim Halten immer stärker. Bar Spin und Tailwhip machst du mit R1 und dem rechten Stick, auf der Tastatur mit E und den Pfeilen. Dirtbikes springen höher und drehen schneller, stürzen aber viel leichter. Im Bike Shop tauschst du Gabel, Dämpfer, Lenker, Bremsen, Pedale, Laufräder und Reifen. Hol dir jeden Tag 3 neue Aufgaben und sammel mit der Flow-Kette bis zu doppelte Punkte. Das Neon-Bike GLÜHWURM ist gratis und nur zum Spaß, also ohne Punkte, Taler und Rekorde. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr dreizehn lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 11 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman, Can-Can, Bar Spin und Tailwhip. Neu in Version 0.6.6: Dein Zimmerlicht fährt mit! Läuft auf deinem PC das Licht-Programm PC-Farben, bekommt dein Zimmer die Farbe von deinem Bike. Die Tastatur zeigt dein Tempo als Balken, jeder gelandete Trick schickt eine Welle durchs Zimmer, und im Ziel gibt es ein Sieg-Licht. Stell es im Spiel bei Einstellungen unter Zimmerlicht ein. Ohne PC-Farben ändert sich nichts. Die Line Legende ist 3,7 km lang, vom Gipfel bis ins Tal, mit den größten Sprüngen im Spiel. An drei Abzweigungen entscheidest du beim Fahren selbst, ob du links oder rechts fährst. Nur hier gibt es den Riesen-Wallride, den Sprung durchs Felstor, den Klippen-Drop, drei Gaps am Stück und eine hohe Quarterpipe. Die Line Gipfelkreuz springt viermal über die Gipfel-Line, und unten wartet der große Holz-Kicker. Fahr mit deinen Freunden, bis zu 4 Leute auf einem Berg! Geh im Menü auf Mit Freunden. Im gleichen WLAN geht es ohne Code. Übers Internet gibt einer seinen Freunde-Code weiter, die anderen tippen ihn ein und kommen mitten in der Fahrt dazu. Dafür öffnet das Spiel einen Port im Router, frag vorher deine Eltern. Gib den Code nur echten Freunden und poste ihn nirgends, da steckt deine Internet-Adresse drin. Das Fahren mit Freunden ist noch nicht mit zwei echten PCs getestet. Alle brauchen mindestens Version 0.6.5.1. Der Boost (L1, LB oder C) wirkt sofort und wird beim Halten immer stärker. Bar Spin und Tailwhip machst du mit R1 und dem rechten Stick, auf der Tastatur mit E und den Pfeilen. Dirtbikes springen höher und drehen schneller, stürzen aber viel leichter. Im Bike Shop tauschst du Gabel, Dämpfer, Lenker, Bremsen, Pedale, Laufräder und Reifen. Hol dir jeden Tag 3 neue Aufgaben und sammel mit der Flow-Kette bis zu doppelte Punkte. Das Neon-Bike GLÜHWURM ist gratis und nur zum Spaß, also ohne Punkte, Taler und Rekorde. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr dreizehn lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 11 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman, Can-Can, Bar Spin und Tailwhip. Neu in Version 0.6.7: Das Bike dreht sich in der Luft wieder ruhig. Whips und 360er sind auch mit Boost normal schnell, und das Neon-Bike dreht viel sanfter. Im Manual kannst du jetzt weiter lenken. Unter Steuerung stellst du ein, wie stark die Nase in der Luft runtergeht. Mit dem neuen Knopf Ins Tal bist du sofort unten im Dorf: im Pause-Menü, beim Fahren mit dem Steuerkreuz nach unten (halten) oder mit T. Auf Gipfel-Line und Gipfelkreuz fährt das Bike den Berg zum Ziel von selbst hoch. Läuft auf deinem PC das Licht-Programm PC-Farben, macht dein Zimmerlicht mit: Beim Fahren ist es dunkel, und bei Boost, Tricks, Sturz und im Ziel geht das Licht an. Bei einem richtig guten Trick leuchtet es gold. Stell es im Spiel bei Einstellungen unter Zimmerlicht ein. Ohne PC-Farben ändert sich nichts. Die Line Legende ist 3,7 km lang, vom Gipfel bis ins Tal, mit den größten Sprüngen im Spiel. An drei Abzweigungen entscheidest du beim Fahren selbst, ob du links oder rechts fährst. Nur hier gibt es den Riesen-Wallride, den Sprung durchs Felstor, den Klippen-Drop, drei Gaps am Stück und eine hohe Quarterpipe. Die Line Gipfelkreuz springt viermal über die Gipfel-Line, und unten wartet der große Holz-Kicker. Fahr mit deinen Freunden, bis zu 4 Leute auf einem Berg! Geh im Menü auf Mit Freunden. Im gleichen WLAN geht es ohne Code. Übers Internet gibt einer seinen Freunde-Code weiter, die anderen tippen ihn ein und kommen mitten in der Fahrt dazu. Dafür öffnet das Spiel einen Port im Router, frag vorher deine Eltern. Gib den Code nur echten Freunden und poste ihn nirgends, da steckt deine Internet-Adresse drin. Das Fahren mit Freunden ist noch nicht mit zwei echten PCs getestet. Alle brauchen mindestens Version 0.6.5.1. Der Boost (L1, LB oder C) wirkt sofort und wird beim Halten immer stärker. Bar Spin und Tailwhip machst du mit R1 und dem rechten Stick, auf der Tastatur mit E und den Pfeilen. Dirtbikes springen höher und drehen schneller, stürzen aber viel leichter. Im Bike Shop tauschst du Gabel, Dämpfer, Lenker, Bremsen, Pedale, Laufräder und Reifen. Hol dir jeden Tag 3 neue Aufgaben und sammel mit der Flow-Kette bis zu doppelte Punkte. Das Neon-Bike GLÜHWURM ist gratis und nur zum Spaß, also ohne Punkte, Taler und Rekorde. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr dreizehn lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 11 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman, Can-Can, Bar Spin und Tailwhip. Neu in Version 0.6.7.1: Das Springen an der Kante klappt jetzt richtig. Halt die Taste und lass kurz vor der Kante los: Du fliegst höher und landest auf der Landung, nicht mehr dahinter. Auch der Backflip mit Hüpfen landet viel öfter, und die beiden Dirtbikes schaffen jetzt den weiten Doppelsprung auf der Känguru-Line. In der Luft dreht sich das Bike ruhig, auch mit Boost. Im Manual kannst du weiter lenken. Unter Steuerung stellst du ein, wie stark die Nase in der Luft runtergeht. Mit dem Knopf Ins Tal bist du sofort unten im Dorf: im Pause-Menü, beim Fahren mit dem Steuerkreuz nach unten (halten) oder mit T. Läuft auf deinem PC das Licht-Programm PC-Farben, macht dein Zimmerlicht mit: Beim Fahren ist es dunkel, und bei Boost, Tricks, Sturz und im Ziel geht das Licht an. Bei einem richtig guten Trick leuchtet es gold. Stell es im Spiel bei Einstellungen unter Zimmerlicht ein. Ohne PC-Farben ändert sich nichts. Die Line Legende ist 3,7 km lang, vom Gipfel bis ins Tal, mit den größten Sprüngen im Spiel. An drei Abzweigungen entscheidest du beim Fahren selbst, ob du links oder rechts fährst. Nur hier gibt es den Riesen-Wallride, den Sprung durchs Felstor, den Klippen-Drop, drei Gaps am Stück und eine hohe Quarterpipe. Die Line Gipfelkreuz springt viermal über die Gipfel-Line, und unten wartet der große Holz-Kicker. Fahr mit deinen Freunden, bis zu 4 Leute auf einem Berg! Geh im Menü auf Mit Freunden. Im gleichen WLAN geht es ohne Code. Übers Internet gibt einer seinen Freunde-Code weiter, die anderen tippen ihn ein und kommen mitten in der Fahrt dazu. Dafür öffnet das Spiel einen Port im Router, frag vorher deine Eltern. Gib den Code nur echten Freunden und poste ihn nirgends, da steckt deine Internet-Adresse drin. Das Fahren mit Freunden ist noch nicht mit zwei echten PCs getestet. Alle brauchen mindestens Version 0.6.5.1. Der Boost (L1, LB oder C) wirkt sofort und wird beim Halten immer stärker. Bar Spin und Tailwhip machst du mit R1 und dem rechten Stick, auf der Tastatur mit E und den Pfeilen. Dirtbikes springen höher und drehen schneller, stürzen aber viel leichter. Im Bike Shop tauschst du Gabel, Dämpfer, Lenker, Bremsen, Pedale, Laufräder und Reifen. Hol dir jeden Tag 3 neue Aufgaben und sammel mit der Flow-Kette bis zu doppelte Punkte. Das Neon-Bike GLÜHWURM ist gratis und nur zum Spaß, also ohne Punkte, Taler und Rekorde. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr dreizehn lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 11 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman, Can-Can, Bar Spin und Tailwhip. Neu in Version 0.7.0: Whips fühlen sich jetzt schwer an. Das Bike schwingt raus, steht kurz quer in der Luft und kommt ruhig zurück. Bar Spin und Tailwhip sind ganz neu gemacht und gehen direkt mit dem rechten Stick oder mit Pfeil rechts und links: antippen, oder halten und weiter drehen. Can-Can liegt jetzt auf hoch, Tabletop bleibt auf runter. Für Superman und No-Hander hältst du R1, RB oder E dazu. Alle Bikes sehen viel besser aus, mit Schweißnähten, Kabeln, zweifarbigem Lack und dem Namen auf dem Rahmen. Dazu kommen drei neue Bikes: GAMS ist leicht und flink, bei KRAWALL steht der Dämpfer aufrecht im Rahmen, und bei LAWINE geht er mitten durch. Neu sind auch der Lack Flip-Flop, der von der Seite eine andere Farbe hat, und Reifenflanken in Schwarz, Natur oder Weiß. Beide Dirtbikes stürzen am letzten großen Sprung der Pro Line nicht mehr beim Hüpf-Backflip. Beim Springen hältst du die Taste und lässt kurz vor der Kante los. Im Manual kannst du weiter lenken. Unter Steuerung stellst du ein, wie stark die Nase in der Luft runtergeht. Mit dem Knopf Ins Tal bist du sofort unten im Dorf: im Pause-Menü, beim Fahren mit dem Steuerkreuz nach unten (halten) oder mit T. Läuft auf deinem PC das Licht-Programm PC-Farben, macht dein Zimmerlicht mit: Beim Fahren, beim Boost und im Menü bleibt es dunkel, bei Tricks und beim Sturz geht das Licht an. Bei einem richtig guten Trick und im Ziel leuchtet es gold. Stell es im Spiel bei Einstellungen unter Zimmerlicht ein. Ohne PC-Farben ändert sich nichts. Die Line Legende ist 3,7 km lang, vom Gipfel bis ins Tal, mit den größten Sprüngen im Spiel. An drei Abzweigungen entscheidest du beim Fahren selbst, ob du links oder rechts fährst. Nur hier gibt es den Riesen-Wallride, den Sprung durchs Felstor, den Klippen-Drop, drei Gaps am Stück und eine hohe Quarterpipe. Die Line Gipfelkreuz springt viermal über die Gipfel-Line, und unten wartet der große Holz-Kicker. Fahr mit deinen Freunden, bis zu 4 Leute auf einem Berg! Geh im Menü auf Mit Freunden. Im gleichen WLAN geht es ohne Code. Übers Internet gibt einer seinen Freunde-Code weiter, die anderen tippen ihn ein und kommen mitten in der Fahrt dazu. Dafür öffnet das Spiel einen Port im Router, frag vorher deine Eltern. Gib den Code nur echten Freunden und poste ihn nirgends, da steckt deine Internet-Adresse drin. Das Fahren mit Freunden ist noch nicht mit zwei echten PCs getestet. Alle brauchen mindestens Version 0.6.5.1. Der Boost (L1, LB oder C) wirkt sofort und wird beim Halten immer stärker. Dirtbikes springen höher und drehen schneller, stürzen aber viel leichter. Im Bike Shop tauschst du Gabel, Dämpfer, Lenker, Bremsen, Pedale, Laufräder und Reifen. Hol dir jeden Tag 3 neue Aufgaben und sammel mit der Flow-Kette bis zu doppelte Punkte. Das Neon-Bike GLÜHWURM ist gratis und nur zum Spaß, also ohne Punkte, Taler und Rekorde. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.', 'Mountainbike-Demo in Unreal Engine 5. Fahr dreizehn lange Lines runter, mit Sprüngen über 40 Meter weit. In der Luft hast du 11 Tricks: Whip, 360, Backflip, Tabletop, Turndown, Tuck No-Hander, Seat Grab, Superman, Can-Can, Bar Spin und Tailwhip. Neu in Version 0.7.1: Alles ist viel übersichtlicher. Beim Fahren siehst du nur noch dein Tempo und deine Punkte, und Tricks stehen kurz oben in der Mitte. Das Hauptmenü hat nur noch sechs große Punkte, Seltenes steht unter Mehr. Deine Strecke suchst du dir jetzt mit Bildern aus. Auf der neuen Seite Rekorde stehen deine Punkte und deine beste Zeit für jede Strecke. Auf der Startseite siehst du, was im Update dazugekommen ist. Die ganze Tastenliste findest du im Pause-Menü, für Controller oder für Tastatur. Hinweise kommen nur noch, wenn du etwas zum ersten Mal brauchst, und du kannst sie in den Einstellungen unter Spiel ausmachen. Whips fühlen sich schwer an: Das Bike schwingt raus, steht kurz quer in der Luft und kommt ruhig zurück. Bar Spin und Tailwhip gehen direkt mit dem rechten Stick oder mit Pfeil rechts und links. Für Superman und No-Hander hältst du R1, RB oder E dazu. Alle Bikes haben Schweißnähte, Kabel und zweifarbigen Lack. Fahr zum Beispiel GAMS, leicht und flink, oder LAWINE, bei der der Dämpfer mitten durch den Rahmen geht. Beim Springen hältst du die Taste und lässt kurz vor der Kante los. Im Manual kannst du weiter lenken. In den Einstellungen unter Steuerung stellst du ein, wie stark die Nase in der Luft runtergeht. Ins Tal kommst du sofort: im Pause-Menü unter Mehr, beim Fahren mit dem Steuerkreuz nach unten (halten) oder mit T. Läuft auf deinem PC das Licht-Programm PC-Farben, macht dein Zimmerlicht mit: Beim Fahren, beim Boost und im Menü bleibt es dunkel, bei Tricks und beim Sturz geht das Licht an. Bei einem richtig guten Trick und im Ziel leuchtet es gold. Stell es im Spiel bei Einstellungen unter Zimmerlicht ein. Ohne PC-Farben ändert sich nichts. Die Line Legende ist 3,7 km lang, vom Gipfel bis ins Tal, mit den größten Sprüngen im Spiel. An drei Abzweigungen entscheidest du beim Fahren selbst, ob du links oder rechts fährst. Nur hier gibt es den Riesen-Wallride, den Sprung durchs Felstor, den Klippen-Drop, drei Gaps am Stück und eine hohe Quarterpipe. Die Line Gipfelkreuz springt viermal über die Gipfel-Line, und unten wartet der große Holz-Kicker. Fahr mit deinen Freunden, bis zu 4 Leute auf einem Berg! Geh im Menü auf Mit Freunden. Im gleichen WLAN geht es ohne Code. Übers Internet gibt einer seinen Freunde-Code weiter, die anderen tippen ihn ein und kommen mitten in der Fahrt dazu. Dafür öffnet das Spiel einen Port im Router, frag vorher deine Eltern. Gib den Code nur echten Freunden und poste ihn nirgends, da steckt deine Internet-Adresse drin. Das Fahren mit Freunden ist noch nicht mit zwei echten PCs getestet. Alle brauchen mindestens Version 0.6.5.1. Der Boost (L1, LB oder C) wirkt sofort und wird beim Halten immer stärker. Dirtbikes springen höher und drehen schneller, stürzen aber viel leichter. Im Bike Shop tauschst du Gabel, Dämpfer, Lenker, Bremsen, Pedale, Laufräder und Reifen. Hol dir jeden Tag 3 neue Aufgaben und sammel mit der Flow-Kette bis zu doppelte Punkte. Das Neon-Bike GLÜHWURM ist gratis und nur zum Spaß, also ohne Punkte, Taler und Rekorde. Unten im Dorf Flowkirchen kannst du absteigen und in die Shops laufen. Taler sind nur Spielgeld, echtes Geld brauchst du nie. Am besten mit Controller (Xbox, PlayStation oder Switch Pro), Tastatur geht auch. Das ist eine frühe Demo.'],   // frühere Original-Texte (Name, Kurztext oder Beschreibung): werden in den Bibliotheken durch die neuen ersetzt
    folder: 'bikegame', poster: 'poster',
    scenes: [
      { img: 'ue-1', cap: 'BIKEGAME', sub: 'Riesige Sprünge. Cleane Tricks.' },
      { img: 'ue-2', cap: 'Spür das Tempo.', sub: 'Dreizehn Lines, über 40 Meter weite Sprünge' },
      { img: 'ue-62', cap: 'Hab freie Sicht.', sub: 'Neu: nur noch Tempo und Punkte im Bild' },
      { img: 'ue-63', cap: 'Such dir deine Strecke aus.', sub: 'Neu: 13 Lines mit Bildern' },
      { img: 'ue-64', cap: 'Schau dir die neuen Bikes an.', sub: 'Neu: gleich von der Startseite aus' },
      { img: 'ue-59', cap: 'Zieh den Whip quer.', sub: 'Halten dreht weiter, loslassen holt ihn zurück' },
      { img: 'ue-60', cap: 'Wirf den Lenker rum.', sub: 'Der Bar Spin mit einem Tipp' },
      { img: 'ue-61', cap: 'Lass den Rahmen fliegen.', sub: 'Der Tailwhip mit langen Beinen' },
      { img: 'ue-49', cap: 'Spring durchs Felstor.', sub: 'Die Line Legende, 3,7 km lang' },
      { img: 'ue-50', cap: 'Fahr den Riesen-Wallride.', sub: 'Gibt es nur auf der Legende' },
      { img: 'ue-51', cap: 'Zieh die Quarterpipe hoch.', sub: 'Die hohe Rampe auf der Legende' },
      { img: 'ue-52', cap: 'Lass dein Zimmer mitfahren.', sub: 'Zimmerlicht in den Einstellungen' },
      { img: 'ue-53', cap: 'Whip mit dem Neon-Bike.', sub: 'Dreht in der Luft viel ruhiger' },
      { img: 'ue-54', cap: 'Spring direkt ins Tal.', sub: 'Der Knopf Ins Tal' },
      { img: 'ue-55', cap: 'Fahr hoch ins Ziel.', sub: 'Das Bike schafft den Berg von selbst' },
      { img: 'ue-56', cap: 'Spring richtig hoch ab.', sub: 'Kurz vor der Kante loslassen reicht' },
      { img: 'ue-57', cap: 'Mach den Backflip.', sub: 'Landet mit Hüpfen viel öfter' },
      { img: 'ue-58', cap: 'Lande sauber.', sub: 'Genau auf der Landung' },
      { img: 'ue-46', cap: 'Mach den Tailwhip.', sub: 'Dazu gibt es den Bar Spin' },
      { img: 'ue-48', cap: 'Hol dir den KNALLFROSCH.', sub: 'Eins von zwei Dirtbikes' },
      { img: 'ue-47', cap: 'Bau dein Bike um.', sub: 'Teile tauschen und eintauschen' },
      { img: 'ue-43', cap: 'Spring über die Straße.', sub: 'Der Road Gap auf der Gipfel-Line' },
      { img: 'ue-44', cap: 'Fahr ganz nach oben.', sub: 'Das Wolkentaxi, die zweite Gondel' },
      { img: 'ue-45', cap: 'Starte am Gipfel.', sub: 'Die Gipfel-Line mit 7 großen Sprüngen' },
      { img: 'ue-40', cap: 'Bleib steezy.', sub: 'Fahr tief mit den Ellbogen unten' },
      { img: 'ue-41', cap: 'Hol dir den Panzer.', sub: 'Brust- und Rückenpanzer im Klamottenladen' },
      { img: 'ue-42', cap: 'Mach es clean.', sub: 'Tricks mit sauberem Ablauf' },
      { img: 'ue-37', cap: 'Jag deinen Geist.', sub: 'Deine beste Fahrt fährt mit' },
      { img: 'ue-38', cap: 'Schlag dich selbst.', sub: 'Der eigene Geist auf jeder Line' },
      { img: 'ue-39', cap: 'Hol dir die Aufgaben.', sub: 'Jeden Tag drei und eine Line des Tages' },
      { img: 'ue-32', cap: 'Dreh dich zweimal.', sub: 'Mega-Sprünge für den Double Backflip' },
      { img: 'ue-33', cap: 'Flieg über den Wald.', sub: 'Achterbahn und Treppenhaus haben Mega-Sprünge' },
      { img: 'ue-34', cap: 'Hol dir den GLÜHWURM.', sub: 'Das Neon-Bike, gratis für alle' },
      { img: 'ue-35', cap: 'Zünd den Turbo.', sub: 'Mit dem Neon-Bike Ducken halten' },
      { img: 'ue-36', cap: 'Gib richtig Gas.', sub: 'Mit viel Tempo-Gefühl' },
      { img: 'ue-26', cap: 'Wechsel die Line.', sub: 'Transfers über Holzrampen' },
      { img: 'ue-27', cap: 'Spring durch den Ring.', sub: 'Auf der Line Überflieger' },
      { img: 'ue-28', cap: 'Such dir deine Line aus.', sub: 'Zehn Stück warten oben am Berg' },
      { img: 'ue-23', cap: 'Greif an den Sattel.', sub: 'Seat Grab, auch im Tabletop' },
      { img: 'ue-24', cap: 'Überspring eine Landung.', sub: 'Vier kleine Sprünge hintereinander' },
      { img: 'ue-25', cap: 'Lass den Lenker los.', sub: 'Der Tuck No-Hander' },
      { img: 'ue-20', cap: 'Zieh durch die Kurve.', sub: 'Breit und mit hohem Rand' },
      { img: 'ue-21', cap: 'Mach den Turndown.', sub: 'Mit R1, RB oder E' },
      { img: 'ue-22', cap: 'Hol dir deine Taler.', sub: 'Für jeden geschafften Lauf' },
      { img: 'ue-17', cap: 'Lauf durchs Dorf.', sub: 'Absteigen, rennen und springen' },
      { img: 'ue-18', cap: 'Geh in die Shops.', sub: 'Teile, Kleidung und Fahrwerk' },
      { img: 'ue-14', cap: 'Fahr die Wand hoch.', sub: 'Die Line Zirkus hat zwei Wallrides' },
      { img: 'ue-15', cap: 'Rumpel durchs Wurzelwerk.', sub: 'Wurzeln, Steine und Drops' },
      { img: 'ue-12', cap: 'Bau dir dein Traum-Bike.', sub: '10 Teile, 18 Farben' },
      { img: 'ue-9', cap: 'Fahr mit dem Lift hoch.', sub: 'Gondeln, Talstation und Bergstation' },
      { img: 'ue-3', cap: 'Zieh den Whip immer weiter.', sub: 'Einmal ganz rum ist ein 360' },
      { img: 'ue-8', cap: 'Dreh den Backflip.', sub: 'Mit echter Physik' },
      { img: 'ue-1', cap: 'BIKEGAME DEMO', sub: 'Jetzt in deiner Bibliothek', end: true }
    ]
  },
  /* Wunsch (22.12.2026): Minigolf mit Freunden im Weltraum, man sieht nur Baelle. "SPACE GOLF" ist nur der Arbeitstitel. Kommt ein echter Name, dann nur name,
     Texte und Cover aendern, die id bleibt (sonst verlieren alle Spielzeit und Installation). Quelle: Documents\Unreal Projects\SpaceGolf.
     Das fertige Paket liegt in BuildNext. In Build\Windows legt Unreal beim Bauen nur zwei Logdateien ab, das ist kein Spiel. */
  {
    id: 'space-golf', name: 'SPACE GOLF', beta: true, mp: true, src: 'Unreal Projects\\SpaceGolf\\BuildNext\\Windows', exe: 'SpaceGolf.exe',
    genre: 'Minigolf', tags: ['Weltraum', 'Mehrspieler', 'Fallen', 'Bots', 'Unreal Engine 5'], color: '#c084fc', coverStyle: 'neon',
    tagline: 'Minigolf ohne Bodenhaftung.',
    desc: 'Minigolf im Weltraum, gebaut in Unreal Engine 5. Spiel mit Freunden, zu zweit bis zu viert, abwechselnd an einem PC oder online mit Einlade-Code. Freie Plätze übernehmen Bots. 14 Bahnen in vier Welten warten auf dich: Auf dem Mond fliegt dein Ball besonders weit, bei den Asteroiden gibt es fast keine Schwerkraft, auf dem Lava-Planeten Kronos wird alles schwer, und in der Raumstation rollst du sogar kopfüber. Vor jeder Bahn stellst du den anderen eine Falle, zum Beispiel ein Schwarzes Loch, einen Bumper, ein Klebefeld oder einen Schwerkraft-Umkehrer. Figuren gibt es keine, nur Bälle. Das ist eine frühe Beta: Online zwischen zwei PCs, Ton und Controller sind noch nicht getestet. Fragt Windows beim Eröffnen nach der Firewall, dann erlaube private Netzwerke. Im Einlade-Code steckt die Adresse deines Anschlusses, gib ihn also nur echten Freunden.',
    folder: 'spacegolf', poster: 'poster',
    scenes: [
      { img: 'ue-1', cap: 'SPACE GOLF', sub: 'Minigolf ohne Bodenhaftung.' },
      { img: 'ue-2', cap: 'Schlag ab auf dem Mond.', sub: 'Mit Looping und wenig Schwerkraft' },
      { img: 'ue-3', cap: 'Einmal um den Planeten.', sub: 'Bei den Asteroiden ist fast alles schwerelos' },
      { img: 'ue-4', cap: 'Pass auf die Lava auf.', sub: 'Auf Kronos wird dein Ball richtig schwer' },
      { img: 'ue-5', cap: 'Spiel kopfüber.', sub: 'In der Raumstation dreht sich alles' },
      { img: 'ue-6', cap: 'Stell deinen Freunden Fallen.', sub: 'Schwarzes Loch, Bumper, Klebefeld und mehr' },
      { img: 'ue-1', cap: 'SPACE GOLF', sub: 'Jetzt in deiner Bibliothek', end: true }
    ]
  }
];
/* Wunsch (19.12.2026): die alte HTML-Version "Night Circuit" ist raus (Eintraege werden beim Laden auch aus jeder Bibliothek
   entfernt, app.js normAccount; Trailer/Bilder: Titan Launcher\_archiv). */
const REMOVED_GAMES = ['night-circuit'];
/* Wunsch (22.12.2026): "The Collector (Classic)" ist auch raus. Anders als bei REMOVED_GAMES wird hier nichts geloescht: Wer es installiert hat,
   kann es weiter spielen oder deinstallieren (Schild "Nicht mehr verfügbar", keine Updates). Ohne Installation ist es ausgeblendet, die Spielzeit
   bleibt in der Statistik. Videos und Eintrag: Titan Launcher\_archiv\the-collector-classic. */
/* Freiwillige Zusätze zu Spielen (ab 3.3.20). Sie stehen nicht im Katalog und nicht in der Bibliothek, sondern als Karte auf der Seite ihres Spiels.
   Online stehen sie in updates.json unter "addons" (exe\publish-addon.ps1), nie unter "games": sonst meldet der Discord-Bot sie als neues Spiel.
   own: Datei im Benutzerordner, an der man sieht, dass es das hier schon gibt (eigenes Ollama mit dem Modell). Ordner: Spiele\<id>, HIGHWIRE sucht genau dort. */
const ADDONS = [
  {
    id: 'highwire-ki-paket', game: 'highwire', name: 'HIGHWIRE KI-Paket', title: 'KI-Paket', src: '', exe: '', genre: 'Zusatz', tags: [], color: '#2ef2e0',
    folder: 'highwire', poster: 'ue-13', scenes: [{ img: 'ue-13' }], own: '.ollama\\models\\manifests\\registry.ollama.ai\\library\\ministral-3\\3b',
    text: 'Du musst es nicht laden, das Spiel läuft auch ohne. Es ist aber ein riesengroßer Vorteil im Spiel: Du redest ganz frei mit IRIS und ATLAS, und sie antworten mit eigenen Worten.',
    hint: 'Alles läuft auf deinem PC, nichts geht ins Internet. Du brauchst Windows 10 (22H2) oder neuer, am besten eine Grafikkarte mit 8 GB. Getestet ist es bisher nur mit AMD.',
    ready: 'HIGHWIRE benutzt es von allein, du musst nichts einstellen.',
    ownText: 'Brauchst du nicht: Auf diesem PC ist schon Ollama mit dem passenden KI-Modell. HIGHWIRE nimmt das.',
    done: 'Starte HIGHWIRE neu, dann reden IRIS und ATLAS ganz frei mit dir.'
  }
];
const OLD_GAMES = [
  {
    id: 'the-collector', name: 'The Collector (Classic)', exe: 'TheCollector.exe',
    genre: 'Horror-Comedy', tags: ['Horror', 'Comedy'], color: '#e23b3b', coverStyle: 'creepy',
    tagline: 'Die alte Version. Neu gibt es The Collector (Unreal).',
    desc: 'Die klassische Originalversion von The Collector. Es gibt sie im Launcher nicht mehr. Die neue Version heißt The Collector (Unreal).',
    folder: 'collector', poster: 'poster',
    scenes: [{ img: 'title-1', cap: 'THE COLLECTOR', sub: 'Die alte Version' }, { img: 'house-1', cap: 'Das Miller-Haus.', sub: '' }, { img: 'title-1', cap: 'THE COLLECTOR', sub: 'Neu: The Collector (Unreal)', end: true }]
  }
];
