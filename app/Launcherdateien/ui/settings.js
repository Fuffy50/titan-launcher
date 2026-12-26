/* Titan Launcher – Einstellungen: Liste aller Schalter (SET), die Seite dazu, eigene Looks, Look-Codes, Rueckgaengig,
   Uhr, Tastenkuerzel und die Schnellsuche (Strg + K). Wird vor app.js geladen.

   Neue Einstellung einbauen: 1. Standardwert in data.js (DEFAULT_SETTINGS), 2. eine Zeile hier in SET,
   3. Wirkung in applyMore() (Klasse/Attribut am body) oder dort, wo sie gebraucht wird (S.settings.<name>).
   WICHTIG: Beim Aendern wird die Seite nicht neu gebaut, sondern nur syncSet() aufgerufen. So bleibt sie stehen, wo man gerade ist. */
'use strict';

const SITE_URL = 'https://fuffy50.github.io/titan-launcher/';   // Download-Seite

/* ---------- Bausteine ---------- */
const sTog = (k, n, s, x) => Object.assign({ t: 'tog', k, n, s }, x);
const sSeg = (k, n, s, o, x) => Object.assign({ t: 'seg', k, n, s, o }, x);
const sSel = (k, n, s, o, x) => Object.assign({ t: 'sel', k, n, s, o }, x);
const sRng = (k, n, s, min, max, step, u, x) => Object.assign({ t: 'rng', k, n, s, min, max, step, u }, x);
const sTxt = (k, n, s, ph, max, x) => Object.assign({ t: 'txt', k, n, s, ph, max }, x);
const sRow = (id, n, s, html, x) => Object.assign({ t: 'row', id, n, s, html }, x);
const an = k => st => !!st[k];
const nicht = (k, v) => st => st[k] !== v;
const LICHT = { da: false, an: false };   // Licht-Programm PC-Farben: auf diesem PC gefunden? laeuft gerade?
const lichtDa = () => LICHT.da;
const tabDa = t => !t.if || t.if();        // Reiter mit if gibt es nur manchmal

const SET = [
  { id: 'looks', n: 'Looks', i: 'dice', c: [
    { h: 'Fertige Looks', i: 'dice', p: 'Ein Klick ändert Farben, Kacheln, Schrift und Hintergrund zusammen.', html: () => setLooksHtml(), w: 'design stil fertig zufall' },
    { h: 'Deine eigenen Looks', i: 'heart', p: 'Speicher, wie dein Launcher gerade aussieht. Mit dem Look-Code können Freunde deinen Look übernehmen.', html: () => setOwnHtml(), w: 'speichern code teilen freunde look importieren' }
  ] },
  { id: 'farben', n: 'Farben', i: 'palette', c: [
    { h: 'Farbthema', i: 'palette', p: () => THEMES.length + ' Designs, oder misch dir deine eigenen Farben.', html: () => setThemesHtml(), w: 'theme eigene farben hell dunkel' },
    { h: 'Feintuning', i: 'sliders', o: [
      sRng('satur', 'Farbstärke', 'Von fast grau bis richtig knallig', 0, 180, 5, ' %'),
      sSeg('depth', 'Hintergrund', 'Ganz schwarz spart Strom auf OLED-Bildschirmen', [['schwarz', 'Schwarz'], ['normal', 'Normal'], ['hell', 'Heller']]),
      sSeg('contrast', 'Schrift-Kontrast', 'Wie gut man graue Texte lesen kann', [['weich', 'Weich'], ['normal', 'Normal'], ['hoch', 'Hoch']]),
      sTog('swap', 'Farben tauschen', 'Hauptfarbe und zweite Farbe wechseln die Plätze'),
      sTog('grad', 'Farbverlauf auf Knöpfen', 'Die Knöpfe gehen von Farbe 1 zu Farbe 2'),
      sRng('glow', 'Leuchten', 'Glow um Knöpfe und Rahmen', 0, 100, 1, ' %'),
      sTog('rainbow', 'Regenbogen-Modus', 'Die Farbe wandert langsam durch den ganzen Regenbogen'),
      sTog('daily', 'Jeden Tag ein anderes Thema', 'Der Launcher sucht sich jeden Tag selbst Farben aus'),
      sSel('dayTheme', 'Anderes Thema am Tag', 'Gilt von 8 bis 18 Uhr, danach kommt dein normales', () => [['', 'Aus']].concat(THEMES.filter(t => !t.custom).map(t => [t.id, t.name])), { if: st => !st.daily })
    ] }
  ] },
  { id: 'kacheln', n: 'Kacheln', i: 'grid', c: [
    { h: 'Vorschau', i: 'image', p: 'So sehen deine Spiele gerade aus. Fahr mit der Maus drüber.', html: () => '<div id="setPrev"></div>', w: 'vorschau' },
    { h: 'Kachel-Stil', i: 'grid', p: 'So sehen die Spiele in der Bibliothek aus.', html: () => '<div class="styles">' + TILE_STYLES.map(s => '<button class="sty" data-tile-style="' + s.id + '"><div class="pv pv-' + s.id + '"><i></i><i></i></div><b>' + esc(s.name) + '</b><span>' + esc(s.sub) + '</span></button>').join('') + '</div>', w: 'clean glas neon cyber retro holo comic kino weich' },
    { h: 'Form und Größe', i: 'sliders', o: [
      sSeg('tileSize', 'Kachelgröße', 'Wie groß die Cover sind', [[0, 'S'], [1, 'M'], [2, 'L'], [3, 'XL'], [4, 'XXL']]),
      sSeg('coverShape', 'Cover-Form', 'Hochkant, quadratisch oder breit wie im Kino', [['hoch', 'Hoch'], ['quadrat', 'Quadrat'], ['breit', 'Breit']]),
      sSeg('gap', 'Abstand', 'Platz zwischen den Kacheln', [[0, 'Eng'], [1, 'Normal'], [2, 'Weit']]),
      sSeg('radius', 'Ecken', 'Von kantig bis ganz rund', [[0, 'Kantig'], [1, 'Leicht'], [2, 'Rund'], [3, 'Extra']])
    ] },
    { h: 'Was auf der Kachel steht', i: 'edit', o: [
      sSeg('covName', 'Name auf dem Cover', 'Der große Titel im Bild', [['immer', 'Immer'], ['hover', 'Bei Maus'], ['nie', 'Nie']]),
      sSeg('tileBtn', 'Play-Knopf', 'Der Knopf unter dem Cover', [['immer', 'Immer'], ['hover', 'Bei Maus'], ['nie', 'Nie']]),
      sTog('tileInfo', 'Name und Spielzeit darunter', 'Die zwei Zeilen unter dem Cover'),
      sTog('badges', 'Abzeichen', 'Beta, Update und Herz auf dem Cover'),
      sTog('grayGet', 'Nicht installierte Spiele blasser', 'So siehst du sofort, was noch fehlt'),
      sTog('addTile', 'Kachel „Spiel hinzufügen“', 'Die gestrichelte Kachel am Ende')
    ] },
    { h: 'Bewegung', i: 'bolt', o: [
      sTog('tilt', '3D-Kippen', 'Kacheln kippen mit der Maus'),
      sSeg('tiltStr', 'Wie stark sie kippen', 'Krass ist wirklich krass', [[0, 'Leicht'], [1, 'Normal'], [2, 'Krass']], { if: an('tilt') }),
      sTog('lift', 'Hochspringen', 'Die Kachel hebt sich, wenn du drüberfährst'),
      sTog('hoverZoom', 'Bild zoomt rein', 'Das Cover wird beim Drüberfahren größer'),
      sTog('glare', 'Lichtreflex', 'Ein Glanz folgt der Maus')
    ] }
  ] },
  { id: 'fenster', n: 'Oberfläche', i: 'monitor', c: [
    { h: 'Größe und Schrift', i: 'monitor', o: [
      sRng('uiScale', 'Größe von allem', 'Macht Schrift und Knöpfe größer oder kleiner', 80, 130, 5, ' %'),
      sSel('font', 'Schriftart', 'Für den ganzen Launcher', () => FONTS.map(f => [f.id, f.name])),
      sSeg('btnShape', 'Knopf-Form', 'Alle Knöpfe im Launcher', [['auto', 'Wie Ecken'], ['pille', 'Pille'], ['eckig', 'Eckig']]),
      sTog('btnCase', 'GROSSBUCHSTABEN auf Knöpfen', 'Aus = normale Schrift')
    ] },
    { h: 'Seitenleiste', i: 'stats', o: [
      sSeg('sidebar', 'Breite', 'Breit mit Text oder nur Icons', [['wide', 'Breit'], ['compact', 'Kompakt']]),
      sSeg('side', 'Seite', 'Wo die Leiste ist', [['links', 'Links'], ['rechts', 'Rechts']]),
      sTog('sbRecent', 'Zuletzt gespielt', 'Die letzten 4 Spiele in der Leiste'),
      sTog('sbTok', 'Tokens anzeigen', 'Unten neben deinem Level'),
      sTog('sbDc', 'Discord-Knopf', 'Unten in der Leiste'),
      sTog('sbAdd', 'Knopf „Spiel hinzufügen“', 'Unten in der Leiste'),
      sRow('nav', 'Menüpunkte', 'Klick an, was du sehen willst', () => '<div class="chips2">' + NAV_HIDE.map(k => '<button data-navoff="' + k + '">' + esc(NAV.find(n => n[0] === k)[2]) + '</button>').join('') + '</div>', { w: 'menü freunde profil statistik downloads arcade ausblenden', wide: true })
    ] },
    { h: 'Uhr', i: 'clock', o: [
      sSeg('clock', 'Uhr oben in der Leiste', 'Damit du die Zeit im Blick hast', [['aus', 'Aus'], ['24', '24 Stunden'], ['12', '12 Stunden']]),
      sTog('clockSec', 'Mit Sekunden', 'Tick, tack', { if: nicht('clock', 'aus') }),
      sTog('clockDate', 'Mit Datum', 'Wochentag und Tag', { if: nicht('clock', 'aus') })
    ] },
    { h: 'Maus', i: 'compass', o: [
      sSeg('cursor', 'Mauszeiger', 'In deiner Farbe', [['normal', 'Normal'], ['pfeil', 'Pfeil'], ['punkt', 'Punkt'], ['kreuz', 'Fadenkreuz']]),
      sSel('trail', 'Mausspur', 'Was deine Maus hinter sich herzieht', [['aus', 'Aus'], ['funken', 'Funken'], ['sterne', 'Sterne'], ['schnee', 'Schnee'], ['herzen', 'Herzen'], ['regenbogen', 'Regenbogen']]),
      sSel('clickFx', 'Klick-Effekt', 'Was beim Klicken passiert', [['aus', 'Nichts'], ['welle', 'Welle im Knopf'], ['ring', 'Ring'], ['funken', 'Funken'], ['sterne', 'Sterne']]),
      sTog('smooth', 'Weiches Scrollen', 'Aus = springt direkt')
    ] },
    { h: 'Fenster', i: 'max', o: [
      sTog('startMax', 'Groß starten', 'Der Launcher startet als Vollbild-Fenster'),
      sTog('onTop', 'Immer im Vordergrund', 'Bleibt über allen anderen Fenstern'),
      sTog('askClose', 'Vor dem Schließen fragen', 'Falls du dich mal verklickst')
    ] },
    { h: 'Tastenkürzel', i: 'keyboard', o: [sTog('keys', 'Tastenkürzel benutzen', 'Schneller durch den Launcher')], html: () => '<div class="keys">' + KEYLIST.map(k => '<div><span>' + k[0].map(x => '<kbd>' + x + '</kbd>').join('') + '</span>' + esc(k[1]) + '</div>').join('') + '</div>', w: 'tastatur shortcuts strg' }
  ] },
  { id: 'start', n: 'Startseite', i: 'home', c: [
    { h: 'Was auf der Startseite ist', i: 'home', o: [
      sSel('startPage', 'Beim Öffnen zeigen', 'Diese Seite siehst du zuerst', [['home', 'Startseite'], ['library', 'Bibliothek'], ['arcade', 'Arcade'], ['friends', 'Freunde'], ['profile', 'Profil'], ['last', 'Zuletzt gespieltes Spiel']]),
      sSel('homeFirst', 'Kommt als Erstes', 'Direkt unter der großen Bühne', [['today', 'Heute für dich'], ['cont', 'Weiterspielen'], ['lib', 'Bibliothek'], ['disc', 'Entdecken'], ['arc', 'Arcade']]),
      sTog('homeHero', 'Große Bühne', 'Das große Bild mit Trailer ganz oben'),
      sTog('homeToday', 'Heute für dich', 'Geschenk, Aufgaben und Spielzeit von heute'),
      sTog('homeCont', 'Weiterspielen', 'Deine letzten Spiele'),
      sTog('homeLib', 'Deine Bibliothek', 'Alle deine Spiele'),
      sTog('homeDisc', 'Entdecken', 'Spiele, die du noch nicht hast'),
      sTog('homeArc', 'Arcade', 'Die Mini-Spiele')
    ] },
    { h: 'Die Bühne', i: 'film', o: [
      sSeg('heroSize', 'Größe', 'Wie hoch das große Bild ist', [[0, 'Klein'], [1, 'Normal'], [2, 'Groß'], [3, 'Kino']]),
      sSeg('heroCount', 'Wie viele Spiele', 'So viele wechseln sich ab', [[1, '1'], [2, '2'], [3, '3']]),
      sSel('heroTime', 'Wechselt nach', 'Dann kommt das nächste Spiel', [[8, '8 Sekunden'], [15, '15 Sekunden'], [30, '30 Sekunden'], [0, 'Nie']]),
      sTog('heroDesc', 'Beschreibung zeigen', 'Der Text unter dem Namen')
    ], if: an('homeHero') },
    { h: 'Begrüßung', i: 'chat', o: [
      sTog('greet', 'Begrüßung zeigen', 'Oben rechts auf der Startseite'),
      sTxt('greetText', 'Dein eigener Spruch', 'Leer = Guten Morgen, Hey oder Guten Abend', 'z. B. Was geht', 24, { if: an('greet') })
    ] }
  ] },
  { id: 'biblio', n: 'Bibliothek', i: 'folder', c: [
    { h: 'Sortieren und Filtern', i: 'grid', o: [
      sSel('sort', 'Sortieren nach', 'Reihenfolge in der Bibliothek', [['recent', 'Zuletzt gespielt'], ['name', 'Name A–Z'], ['time', 'Meiste Spielzeit'], ['added', 'Neu hinzugefügt']]),
      sSeg('view', 'Ansicht', 'Kacheln oder Liste', [['grid', 'Kacheln'], ['list', 'Liste']]),
      sSeg('group', 'Gruppieren', 'Spiele in Abschnitte teilen', [['aus', 'Aus'], ['genre', 'Genre'], ['stand', 'Installiert']]),
      sTog('favFirst', 'Favoriten zuerst', 'Spiele mit Herz stehen immer oben'),
      sTog('onlyInst', 'Nur installierte zeigen', 'Der Rest wird versteckt')
    ] },
    { h: 'Klicken und Anzeigen', i: 'sliders', o: [
      sSeg('tileClick', 'Klick auf eine Kachel', 'Was dann passiert', [['seite', 'Seite öffnen'], ['play', 'Direkt spielen']]),
      sSeg('playFmt', 'Spielzeit anzeigen als', 'Überall im Launcher', [['normal', '2 Std. 15'], ['dez', '2,3 Std.'], ['min', '135 Min.']]),
      sSeg('dateFmt', 'Zuletzt gespielt als', 'Überall im Launcher', [['rel', 'vor 3 Std.'], ['datum', 'Datum']])
    ] }
  ] },
  { id: 'effekte', n: 'Effekte', i: 'sparkle', c: [
    { h: 'Bewegter Hintergrund', i: 'sparkle', o: [
      sSel('bgfx', 'Effekt', () => BG_EFFECTS.length - 1 + ' Stück zur Auswahl', () => BG_EFFECTS.map(f => [f.id, f.name])),
      sTxt('fxEmoji', 'Deine Emojis', 'Bis zu 4, die fallen dann runter', '🥀', 24, { if: st => st.bgfx === 'emoji', quick: ['🥀', '😭', '🔥', '💀', '👑', '🎮'] }),
      sRng('fxAmount', 'Menge', 'Wie viel davon', 20, 250, 10, ' %', { if: fxCanvas }),
      sRng('fxSpeed', 'Tempo', 'Wie schnell es sich bewegt', 20, 250, 10, ' %', { if: fxCanvas }),
      sRng('fxAlpha', 'Deckkraft', 'Wie stark man es sieht', 10, 100, 5, ' %', { if: fxCanvas }),
      sSeg('fxFps', 'Bilder pro Sekunde', 'Weniger = schont den PC', [[30, '30'], [60, '60'], [0, 'Alle']], { if: fxCanvas }),
      sTog('fxPause', 'Pause im Hintergrund', 'Effekte stehen still, wenn du woanders bist', { if: fxCanvas }),
      sSel('overlay', 'Filter über allem', 'Wie ein alter Film oder ein alter Fernseher', [['aus', 'Keiner'], ['korn', 'Filmkorn'], ['vig', 'Dunkler Rand'], ['tv', 'Röhren-Fernseher']])
    ] },
    { h: 'Eigenes Bild', i: 'image', o: [
      sRow('bgimg', 'Hintergrundbild', st => st.bgimg ? 'Dein Bild ist hinter dem ganzen Launcher' : 'Such dir ein Bild von deinem PC aus', () => '<div class="bgbtns">' + (S.settings.bgimg ? '<button class="btn btn-ghost btn-sm btn-icon btn-danger" data-bgdel="1" title="Bild entfernen">' + icon('trash') + '</button>' : '') + '<button class="btn btn-ghost btn-sm" data-bgpick="1">' + icon('image') + (S.settings.bgimg ? 'Ändern' : 'Auswählen') + '</button></div>', { w: 'bild foto wallpaper hintergrund' }),
      sRng('bgdim', 'Abdunkeln', 'Damit man alles gut lesen kann', 0, 95, 1, ' %', { if: an('bgimg') }),
      sRng('bgblur', 'Verschwimmen', 'Macht das Bild unscharf', 0, 30, 1, ' px', { if: an('bgimg') }),
      sSeg('bgfit', 'Einpassen', 'Wie das Bild den Platz füllt', [['fuell', 'Füllen'], ['ganz', 'Ganz'], ['kachel', 'Muster']], { if: an('bgimg') }),
      sTog('bgmove', 'Bild bewegt sich', 'Zoomt ganz langsam hin und her', { if: an('bgimg') }),
      sTog('glass', 'Durchsichtige Leisten', 'Man sieht den Hintergrund durch die Leisten')
    ] },
    { h: 'Animationen', i: 'bolt', p: 'Für schwächere PCs kannst du hier runterschalten.', o: [
      sSeg('anim', 'Animationen', 'Übergänge, Hover und Effekte', [['full', 'Voll'], ['low', 'Reduziert'], ['off', 'Aus']]),
      sSel('pageFx', 'Seitenwechsel', 'Wenn du auf eine andere Seite gehst', [['schieben', 'Schieben'], ['blende', 'Überblenden'], ['zoom', 'Zoom'], ['dreh', 'Kippen'], ['aus', 'Keiner']], { if: st => st.anim === 'full' }),
      sSeg('confetti', 'Konfetti', 'Bei Erfolgen und fertigen Downloads', [[0, 'Aus'], [1, 'Normal'], [2, 'Viel']])
    ] },
    { h: 'Saison', i: 'gift', o: [
      sTog('season', 'Saison-Events 🎄', 'Im Dezember: Schnee, Lichterkette und Weihnachtsbäume'),
      sTog('seasonAll', 'Weihnachten das ganze Jahr', 'Für alle, die nie genug davon haben', { if: an('season') })
    ] }
  ] },
  { id: 'toene', n: 'Töne', i: 'music', c: [
    { h: 'Deine Spiele', i: 'vol', p: 'So laut ist jedes Spiel. Links wird es ganz fein: Die erste Hälfte vom Regler geht nur bis 20 %. Discord, Musik und der Rest vom PC bleiben, wie sie sind.', html: () => tonSetHtml(), w: 'spiele spiel lautstärke leiser lauter leise laut stumm ton mixer regler game volume' },
    { h: 'Klick-Töne', i: 'vol', o: [
      sSel('sfx', 'Töne', 'Beim Klicken und bei Hinweisen', [['aus', 'Aus'], ['sanft', 'Sanft'], ['arcade', 'Arcade'], ['blubb', 'Blubb'], ['holz', 'Holz'], ['scifi', 'Sci-Fi']]),
      sRng('sfxVol', 'Lautstärke', 'Nur für die Klick-Töne', 0, 100, 5, ' %', { if: nicht('sfx', 'aus') }),
      sTog('sfxHover', 'Auch beim Drüberfahren', 'Leiser Ton, wenn die Maus auf einem Knopf ist', { if: nicht('sfx', 'aus') }),
      sTog('sfxToast', 'Bei Hinweisen', 'Wenn unten eine Nachricht kommt', { if: nicht('sfx', 'aus') }),
      sTog('sfxWin', 'Bei Erfolgen', 'Fanfare zum Konfetti', { if: nicht('sfx', 'aus') })
    ] },
    { h: 'Musik', i: 'music', p: 'Läuft im Launcher. Sobald du ein Spiel startest, ist sie aus.', o: [
      sSel('music', 'Hintergrundmusik', 'Wird live gemacht und klingt nie ganz gleich', [['aus', 'Aus'], ['ruhig', 'Ruhig'], ['lofi', 'Lo-Fi'], ['synth', 'Synthwave'], ['retro', 'Retro-Spiel'], ['welt', 'Weltraum']]),
      sRng('musicVol', 'Lautstärke', 'Nur für die Musik', 0, 100, 5, ' %', { if: nicht('music', 'aus') }),
      sTog('musicBg', 'Weiterspielen beim Minimieren', 'Musik bleibt an, wenn der Launcher unten ist', { if: nicht('music', 'aus') })
    ] },
    { h: 'Trailer', i: 'film', o: [
      sRng('vol', 'Trailer-Lautstärke', 'Gilt für alle Trailer mit Ton', 0, 100, 5, ' %', { get: v => Math.round(v * 100), set: v => v / 100 }),
      sTog('autoplay', 'Automatisch abspielen', 'Auf der Startseite und der Spiel-Seite'),
      sTog('trailerSound', 'Auf der Spiel-Seite mit Ton', 'Aus = Trailer starten stumm', { if: an('autoplay') })
    ] }
  ] },
  { id: 'hinweise', n: 'Hinweise', i: 'bell', c: [
    { h: 'So sehen sie aus', i: 'bell', o: [
      sSel('toastPos', 'Wo sie auftauchen', 'Die kleinen Nachrichten', [['ur', 'Unten rechts'], ['ul', 'Unten links'], ['or', 'Oben rechts'], ['ol', 'Oben links'], ['om', 'Oben in der Mitte']]),
      sSeg('toastTime', 'Wie lange', 'Danach gehen sie von selbst weg', [[0, 'Kurz'], [1, 'Normal'], [2, 'Lang']]),
      sSeg('toastMax', 'Höchstens gleichzeitig', 'Mehr werden nicht gestapelt', [[1, '1'], [2, '2'], [4, '4'], [6, '6']]),
      sRow('test', 'Ausprobieren', 'Schickt dir einen Test-Hinweis', () => '<button class="btn btn-ghost btn-sm" data-settest="1">' + icon('bell') + 'Testen</button>', { w: 'test probieren' })
    ] },
    { h: 'Welche du bekommst', i: 'check', o: [
      sTog('dnd', 'Nicht stören', 'Nur noch Fehler und Antworten auf deine Klicks'),
      sTog('nHello', 'Willkommen', 'Beim Anmelden', { if: st => !st.dnd }),
      sTog('nPlay', 'Spiele', 'Wenn ein Spiel startet oder endet', { if: st => !st.dnd }),
      sTog('nAch', 'Erfolge und Level', 'Wenn du was geschafft hast', { if: st => !st.dnd }),
      sTog('nQuest', 'Tagesaufgaben', 'Wenn eine Aufgabe fertig ist', { if: st => !st.dnd }),
      sTog('nUpd', 'Updates', 'Wenn es eine neue Version gibt', { if: st => !st.dnd }),
      sTog('nFriends', 'Freunde', 'Wenn jemand online kommt oder reagiert', { if: st => !st.dnd }),
      sTog('nInv', 'Einladungen', 'Wenn dich ein Freund ins Spiel holt', { if: st => !st.dnd })
    ] }
  ] },
  { id: 'zocken', n: 'Zocken', i: 'play', c: [
    { h: 'Beim Spielstart', i: 'play', p: 'Was der Launcher macht, während du spielst.', o: [
      sTog('minimize', 'Launcher minimieren', 'Fenster geht in die Taskleiste'),
      sSeg('minDelay', 'Wann minimieren', 'Nachdem das Spiel gestartet ist', [[0, 'Sofort'], [1, 'Kurz danach'], [2, 'Nach 5 Sek.']], { if: an('minimize') }),
      sTog('restore', 'Danach wieder öffnen', 'Wenn du das Spiel beendest', { if: an('minimize') }),
      sTog('askPlay', 'Vor dem Start fragen', 'Falls du dich gern verklickst'),
      sTog('pauseDl', 'Downloads anhalten', 'Solange du zockst, danach geht es weiter'),
      sTog('summary', 'Zusammenfassung danach', 'Zeigt dir Spielzeit, Tokens und deinen Tag')
    ] },
    { h: 'Updates', i: 'refresh', o: [
      sTog('autoUpd', 'Spiele automatisch updaten', 'Neue Versionen werden gleich geladen'),
      sTog('autoSelf', 'Launcher automatisch laden', 'Du musst dann nur noch neu starten')
    ] },
    { h: 'Spielzeit-Wecker', i: 'clock', o: [
      sSel('dayGoal', 'Sag Bescheid nach', 'Wenn du heute so lange gezockt hast', [[0, 'Aus'], [30, '30 Minuten'], [60, '1 Stunde'], [90, '1,5 Stunden'], [120, '2 Stunden'], [180, '3 Stunden'], [240, '4 Stunden']])
    ] }
  ] },
  { id: 'licht', n: 'Zimmerlicht', i: 'bulb', if: lichtDa, c: [
    { h: 'PC-Farben', i: 'bulb', if: lichtDa, p: 'Dein Licht-Programm ist auf diesem PC. Verknüpf es mit dem Launcher, dann machen deine Lampen beim Zocken mit.', o: [
      sRow('licht', 'Status', () => LICHT.an ? 'Arbeitet im Hintergrund' : 'Ist gerade aus', () => '<span class="li-st' + (LICHT.an ? ' on' : '') + '"><i></i>' + (LICHT.an ? 'Läuft' : 'Läuft nicht') + '</span><button class="btn btn-ghost btn-sm" data-licht="1">' + icon('expand') + 'Öffnen</button>', { w: 'licht lampe led rgb starten' }),
      sTog('licht', 'Verknüpft', 'Startest du ein Spiel, geht PC-Farben leise mit an', { w: 'licht lampe led rgb verbinden' })
    ] }
  ] },
  { id: 'freunde', n: 'Freunde', i: 'users', c: [{ h: 'Freunde und Privatsphäre', i: 'lock', p: 'Was deine Freunde von dir sehen.', html: () => setFriendsHtml(), w: 'unsichtbar offline online privat verstecken' }] },
  { id: 'konto', n: 'Konto', i: 'user', c: [{ h: 'Dein Konto', i: 'user', p: 'Jeder, der den Launcher benutzt, hat sein eigenes Konto mit eigener Bibliothek.', html: () => setAccHtml(), w: 'name farbe passwort abmelden löschen wechseln anmelden', id: 'accCard' }] },
  { id: 'system', n: 'System', i: 'gear', c: [
    { h: 'Downloads', i: 'download', p: 'Wo heruntergeladene Spiele gespeichert werden.', html: () => setDirHtml(), w: 'speicherort ordner festplatte' },
    { h: 'Launcher teilen', i: 'share', cls: 'share-card', p: 'Am einfachsten schickst du den Link: Dort gibt es den Launcher mit einem Klick. Oder du machst eine ZIP-Datei auf deinem Desktop: Launcher und alle Spiele zum Herunterladen, aber ohne deine Konten, Spielzeiten und installierten Spiele. Wer sie bekommt, muss sich beim ersten Start ein Konto erstellen.', html: () => '<div class="share-row"><button class="btn btn-play" data-sitelink="1" style="text-transform:none;letter-spacing:.02em">' + icon('copy') + 'Link kopieren</button><button class="btn btn-ghost" data-share="1">' + icon('share') + 'ZIP für Freunde erstellen</button><div class="share-prog" id="shareProg"><div class="dbar"><i></i></div><span></span></div></div>', w: 'zip freunde verschicken' },
    { html: () => setAboutHtml(), w: 'version updates problem melden daten ordner zurücksetzen über' }
  ] }
];
/* Welche Effekte auf der Zeichenflaeche laufen (Aurora und Gitter macht das CSS) */
function fxCanvas(st) { return st.bgfx !== 'none' && st.bgfx !== 'aurora' && st.bgfx !== 'grid'; }
const NAV_HIDE = ['arcade', 'friends', 'profile', 'downloads', 'stats'];
const KEYLIST = [[['Strg', 'K'], 'Schnellsuche: Spiele, Seiten, Einstellungen'], [['Strg', 'F'], 'Bibliothek durchsuchen'], [['Strg', '1–8'], 'Seiten im Menü öffnen'], [['Strg', ','], 'Einstellungen'], [['Strg', 'Z'], 'Letzte Einstellung rückgängig'], [['F11'], 'Fenster groß oder klein'], [['Esc'], 'Fenster schließen oder zurück']];
const SETK = {};
SET.forEach(t => t.c.forEach(c => (c.o || []).forEach(o => { o.tab = t.id; if (c.if && !o.if) o.if = c.if; if (o.k) SETK[o.k] = o; else SETK['row:' + o.id] = o; })));
const suchTxt = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');   // "ton" findet auch "Töne"
const val = v => typeof v === 'function' ? v(S.settings) : v;
const setOpts = o => typeof o.o === 'function' ? o.o() : o.o;

/* Ist der Wert erlaubt? (gespeicherte Daten und Look-Codes) */
function setOk(k, v) {
  const o = SETK[k];
  if (k === 'theme') return THEMES.some(t => t.id === v);
  if (k === 'tile') return TILE_STYLES.some(t => t.id === v);
  if (k === 'custom') return !!v && ['bg', 'acc', 'acc2'].every(x => /^#[0-9a-f]{6}$/i.test(v[x]));
  if (k === 'navOff') return Array.isArray(v) && v.every(x => NAV_HIDE.indexOf(x) >= 0);
  if (!o) return typeof v === typeof DEFAULT_SETTINGS[k];
  if (o.t === 'tog') return typeof v === 'boolean';
  if (o.t === 'txt') return typeof v === 'string' && v.length <= o.max;
  if (o.t === 'rng') { const n = o.get ? o.get(v) : v; return typeof n === 'number' && isFinite(n) && n >= o.min && n <= o.max; }
  return setOpts(o).some(x => x[0] === v);
}
function setFix(st) { for (const k in DEFAULT_SETTINGS) if (!setOk(k, st[k])) st[k] = k === 'custom' ? Object.assign({}, DEFAULT_SETTINGS.custom) : Array.isArray(DEFAULT_SETTINGS[k]) ? [] : DEFAULT_SETTINGS[k]; return st; }

/* ---------- Anwenden: alles, was ueber Klassen und Attribute am body laeuft (Farben und Schrift: applySettings in app.js) ---------- */
const SET_DATA = ['coverShape', 'gap', 'covName', 'tileBtn', 'btnShape', 'heroSize', 'overlay', 'bgfit', 'toastPos', 'side'];
const SET_CLS = ['tileInfo', 'badges', 'grayGet', 'hoverZoom', 'glare', 'btnCase', 'sbRecent', 'sbAdd', 'sbDc', 'sbTok', 'heroDesc', 'grad', 'bgmove', 'glass', 'smooth'];
const CURS = {
  pfeil: ['<path d="M4 3l7.5 20 3-8.2 8.5-2.6Z" fill="C" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/>', 4, 3],
  punkt: ['<circle cx="14" cy="14" r="6" fill="C" stroke="#fff" stroke-width="2"/>', 14, 14],
  kreuz: ['<g stroke="#000" stroke-width="4" opacity=".55"><path d="M14 2v8M14 18v8M2 14h8M18 14h8"/></g><g stroke="C" stroke-width="2"><path d="M14 2v8M14 18v8M2 14h8M18 14h8"/></g><circle cx="14" cy="14" r="1.6" fill="C"/>', 14, 14]
};
let HOST_ZOOM = 1, HOST_TOP = false, CLOCK = { clock: 'aus' };
function applyMore(st, th) {
  const b = document.body, el = document.documentElement, r = el.style;
  const flip = b.dataset.side && b.dataset.side !== st.side; if (flip) b.style.transition = 'none';   // Leiste wechselt die Seite: ohne Uebergang, sonst ist die Seite kurz ganz schmal
  SET_DATA.forEach(k => { b.dataset[k] = st[k]; });
  if (flip) { void b.offsetWidth; b.style.transition = ''; }
  SET_CLS.forEach(k => b.classList.toggle('s-' + k, !!st[k]));
  el.dataset.pageFx = st.pageFx;
  const mix = { hoch: [82, 62], weich: [46, 27] }[st.contrast];
  if (mix) { r.setProperty('--muted', 'color-mix(in srgb, var(--ink) ' + mix[0] + '%, var(--bg))'); r.setProperty('--faint', 'color-mix(in srgb, var(--ink) ' + mix[1] + '%, var(--bg))'); }
  else { r.removeProperty('--muted'); r.removeProperty('--faint'); }
  r.setProperty('--picblur', clamp(st.bgblur, 0, 30) + 'px'); b.classList.toggle('pic-blur', st.bgblur > 0);
  const cu = CURS[st.cursor]; b.classList.toggle('cur', !!cu);
  if (cu) r.setProperty('--cur', 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" fill="none">' + cu[0].replace(/"C"/g, '"' + th.acc + '"') + '</svg>') + '") ' + cu[1] + ' ' + cu[2] + ', auto');
  $$('#nav button').forEach(x => { x.hidden = st.navOff.indexOf(x.dataset.go) >= 0; });
  const z = clamp(st.uiScale, 80, 130) / 100;
  if (z !== HOST_ZOOM) { HOST_ZOOM = z; if (host.ok) host.send({ t: 'zoom', f: Math.round(z * 100) }); else el.style.zoom = z; }
  if (!!st.onTop !== HOST_TOP) { HOST_TOP = !!st.onTop; host.send({ t: 'top', on: HOST_TOP ? 1 : 0 }); }
  CLOCK = st; paintClock();
  MUSIC.sync();
}
/* Regenbogen-Modus: die zwei Farben wandern langsam weiter */
let RB_HUE = 190;
function hslHex(h, s, l) { const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); }; return rgbHex([f(0) * 255, f(8) * 255, f(4) * 255]); }
function rainbowStep() {
  if (!S || !S.settings.rainbow || S.settings.anim === 'off' || document.hidden) return;
  RB_HUE = (RB_HUE + 2.2) % 360; const l = document.body.classList.contains('light'), r = document.documentElement.style, a = hslHex(RB_HUE, .85, l ? .4 : .66);
  r.setProperty('--acc', a); r.setProperty('--acc2', hslHex((RB_HUE + 60) % 360, .8, l ? .46 : .58)); r.setProperty('--onacc', lum(a) > .36 ? mixHex(a, '#000000', .82) : '#ffffff'); FX.col = null;
}
setInterval(rainbowStep, 200);

/* ---------- Uhr in der Titelleiste ---------- */
function paintClock() {
  const e = $('#tbClock'), st = CLOCK; if (!e) return; const on = st.clock !== 'aus'; e.hidden = !on; if (!on) return;
  const d = new Date(), o = { hour: st.clock === '12' ? 'numeric' : '2-digit', minute: '2-digit', hour12: st.clock === '12' }; if (st.clockSec) o.second = '2-digit';
  const t = (st.clockDate ? d.toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' }) + '  ' : '') + d.toLocaleTimeString(st.clock === '12' ? 'en-US' : 'de-DE', o);
  if (e.textContent !== t) e.textContent = t;
}
let THEME_NOW = '';
setInterval(() => {
  paintClock();
  if (S && (S.settings.daily || S.settings.dayTheme)) { const id = themePick(S.settings); if (THEME_NOW && THEME_NOW !== id) applySettings(); THEME_NOW = id; }   // Tag/Nacht oder neuer Tag
}, 1000);
/* Welches Farbthema gerade gilt (Tages-Thema und "am Tag anders" eingerechnet) */
function themePick(st) {
  if (st.daily) { const l = THEMES.filter(t => !t.custom && !t.light); let h = 5; for (const c of dayKey()) h = (h * 33 + c.charCodeAt(0)) >>> 0; return l[h % l.length].id; }
  const hr = new Date().getHours(); return st.dayTheme && hr >= 8 && hr < 18 ? st.dayTheme : st.theme;
}

/* ================= Die Seite ================= */
let SET_TAB = 'looks', SET_Q = '';
function setRowHtml(o) {
  const st = S.settings, v = o.k ? (o.get ? o.get(st[o.k]) : st[o.k]) : null; let c = '';
  if (o.t === 'tog') c = '<button class="tog" data-tog="' + o.k + '" aria-label="' + esc(o.n) + '"></button>';
  else if (o.t === 'seg') c = '<div class="seg" data-seg="' + o.k + '">' + setOpts(o).map(x => '<button data-v="' + esc(x[0]) + '">' + esc(x[1]) + '</button>').join('') + '</div>';
  else if (o.t === 'sel') c = '<select class="inp" data-sel="' + o.k + '" aria-label="' + esc(o.n) + '">' + setOpts(o).map(x => '<option value="' + esc(x[0]) + '">' + esc(x[1]) + '</option>').join('') + '</select>';
  else if (o.t === 'rng') c = '<div class="rng"><em></em><input type="range" min="' + o.min + '" max="' + o.max + '" step="' + o.step + '" value="' + v + '" data-range="' + o.k + '" aria-label="' + esc(o.n) + '"></div>';
  else if (o.t === 'txt') c = '<div class="stx"><input class="inp" data-stext="' + o.k + '" maxlength="' + o.max + '" placeholder="' + esc(o.ph) + '" value="' + esc(v) + '" spellcheck="false">' + (o.quick ? '<div>' + o.quick.map(q => '<button data-squick="' + o.k + '" data-v="' + esc(q) + '">' + q + '</button>').join('') + '</div>' : '') + '</div>';
  else c = val(o.html);
  const id = o.k || 'row:' + o.id;
  return '<div class="opt' + (o.wide || o.quick ? ' wide' : '') + '" data-opt="' + id + '"><div><b>' + esc(o.n) + '</b><span>' + esc(val(o.s)) + '</span></div>' + c + '</div>';
}
function setCardHtml(c, i, only) {
  const rows = (c.o || []).filter(o => !only || only(o)), html = c.html && (!only || only(c)) ? val(c.html) : '';
  if (!rows.length && !html) return '';
  return '<div class="set-card rv ' + (c.cls || '') + '" style="--i:' + i + '"' + (c.id ? ' id="' + c.id + '"' : '') + (html ? '' : ' data-rows="1"') + '>' + (c.h ? '<h3>' + icon(c.i) + esc(c.h) + '</h3>' : '') + (c.p ? '<p class="sub">' + esc(val(c.p)) + '</p>' : c.h ? '<div class="sub0"></div>' : '') +
    (rows.length ? '<div class="opts">' + rows.map(setRowHtml).join('') + '</div>' : '') + html + '</div>';
}
function renderSettings(p) {
  p.innerHTML = '<div class="topbar"><div class="h1">Einstellungen</div><label class="search"><input id="setQ" placeholder="Einstellung suchen …" value="' + esc(SET_Q) + '" spellcheck="false">' + icon('search') + '</label><div class="grow"></div>' +
    '<button class="btn btn-ghost btn-sm" id="setUndo" data-setundo="1" title="Strg + Z">' + icon('replay') + 'Rückgängig</button></div>' +
    '<div class="set-wrap"><nav class="set-nav" id="setNav">' + SET.map(t => '<button data-settab="' + t.id + '"' + (tabDa(t) ? '' : ' hidden') + '>' + icon(t.i) + '<span>' + esc(t.n) + '</span></button>').join('') + '</nav><div class="set" id="setBody"></div></div>';
  paintSet(true); lichtAsk();
}
/* Inhalt rechts neu zeichnen (nur bei Reiter-Wechsel und Suche) */
function paintSet(still) {
  const b = $('#setBody'); if (!b) return; b.style.minHeight = $('#page').style.minHeight = ''; const q = suchTxt(SET_Q).trim(); let h = '';
  $$('#setNav button').forEach(x => x.classList.toggle('on', !q && x.dataset.settab === SET_TAB));
  if (q) {
    const ws = q.split(/\s+/), hit = s => ws.every(w => suchTxt(s).indexOf(w) >= 0);
    let n = 0;
    SET.forEach(t => {
      const part = t.c.map((c, i) => setCardHtml(c, i, o => { const txt = o === c ? [t.n, c.h, val(c.p), c.w] : [t.n, c.h, o.n, val(o.s), o.w].concat(o.o ? setOpts(o).map(x => x[1]) : []); const y = hit(txt.filter(Boolean).join(' ')); if (y && !(o.if && !o.if(S.settings))) n++; return y; })).join('');
      if (part) h += '<div class="set-grp">' + icon(t.i) + esc(t.n) + '</div>' + part;
    });
    if (!n) h = '<div class="empty" style="margin:0"><b>Nichts gefunden</b>Probier ein anderes Wort, zum Beispiel „Farbe“ oder „Ton“.</div>';
  } else {
    const t = SET.find(x => x.id === SET_TAB && tabDa(x)) || SET[0]; h = t.c.map((c, i) => setCardHtml(c, i)).join('');
    if (t.c.some(c => (c.o || []).some(o => o.k))) h += '<div class="set-end"><button class="btn btn-ghost btn-sm" data-setreset="' + t.id + '">' + icon('replay') + '„' + esc(t.n) + '“ zurücksetzen</button></div>';
  }
  b.innerHTML = h; fillLogos(b); paintShare(); paintPrev(); syncSet(); bindReveal(b, still || !!q);
  MUSIC.sync();
}
/* Alle Schalter auf den aktuellen Stand bringen, OHNE die Seite neu zu bauen. So springt beim Umstellen nichts. */
function syncSet() {
  const b = $('#setBody'); if (!b || !S) return; const st = S.settings, on = (e, y) => e.classList.toggle('on', !!y);
  $$('[data-seg]', b).forEach(s => { const v = String(st[s.dataset.seg]); $$('button', s).forEach(x => on(x, x.dataset.v === v)); });
  $$('[data-tog]', b).forEach(t => { on(t, st[t.dataset.tog]); t.setAttribute('aria-pressed', String(!!st[t.dataset.tog])); });
  $$('[data-sel]', b).forEach(t => { const v = String(st[t.dataset.sel]); if (t.value !== v) t.value = v; });
  $$('[data-range]', b).forEach(t => { const o = SETK[t.dataset.range], v = o.get ? o.get(st[o.k]) : st[o.k]; if (+t.value !== v) t.value = v; t.style.setProperty('--p', (v - o.min) / (o.max - o.min) * 100 + '%'); t.previousElementSibling.textContent = v + o.u; });
  $$('[data-stext]', b).forEach(t => { if (document.activeElement !== t && t.value !== st[t.dataset.stext]) t.value = st[t.dataset.stext]; });
  $$('[data-theme]', b).forEach(t => on(t, st.theme === t.dataset.theme));
  $$('[data-tile-style]', b).forEach(t => on(t, st.tile === t.dataset.tileStyle));
  $$('[data-look]', b).forEach(t => { const l = LOOKS.find(x => x.id === t.dataset.look); on(t, l && lookOn(l)); });
  $$('[data-ownlook]', b).forEach(t => { const l = (S.looks || [])[+t.dataset.ownlook]; on(t.parentNode, l && lookCode(l.set) === lookCode(lookGet())); });
  $$('[data-navoff]', b).forEach(t => on(t, st.navOff.indexOf(t.dataset.navoff) < 0));
  $$('[data-opt]', b).forEach(r => { const o = SETK[r.dataset.opt]; if (o && o.if) r.hidden = !o.if(st); });
  $$('.set-card[data-rows]', b).forEach(c => { c.hidden = $$('.opt', c).every(r => r.hidden); });   // Karte ohne sichtbare Zeile
  $$('.set-grp', b).forEach(g => { let e = g.nextElementSibling, y = false; while (e && e.classList.contains('set-card')) { if (!e.hidden) y = true; e = e.nextElementSibling; } g.hidden = !y; });
  const cc = $('#setCols', b); if (cc) { cc.hidden = st.theme !== 'eigen'; $$('[data-col]', cc).forEach(i => { if (i.value !== st.custom[i.dataset.col]) i.value = st.custom[i.dataset.col]; }); }
  const em = $('[data-theme="eigen"] .mini', b); if (em) { const m = miniHtml(Object.assign({}, st.custom, { light: lum(st.custom.bg) > .4 })); if (em.outerHTML !== m) em.outerHTML = m; }
  const u = $('#setUndo'); if (u) u.disabled = !SET_UNDO.length;
  tonSync();
  holdEnd();
}
/* Vorschau mit echten Kacheln (Reiter "Kacheln") */
function paintPrev() {
  const e = $('#setPrev'); if (!e) return; const l = sortedGames('recent').concat(BUILTIN_GAMES.filter(b => !inLib(b.id)).map(b => catGame(b.id))).slice(0, 3);
  e.innerHTML = '<div class="grid">' + l.map(tileHtml).join('') + '</div>'; $$('.rv', e).forEach(x => x.classList.add('rv-in', 'rv-now')); updateRunUI(); bindTilt(e);
}

/* Damit beim Umstellen nichts springt: Die Zeile, die man gerade anfasst, bleibt genau an ihrem Platz (auch wenn darueber etwas hoeher wird),
   und der Reiter wird nie kuerzer, solange man drauf ist (sonst rutscht man am unteren Ende hoch). */
let HOLD = null, HOLD_LAST = null, HOLD_RUN = null;
function holdAt(r) {
  const b = $('#setBody'), p = $('#page'); if (!b) return; b.style.minHeight = b.offsetHeight + 'px'; p.style.minHeight = p.offsetHeight + 'px'; HOLD_LAST = r || null; HOLD = r ? { r, y: r.getBoundingClientRect().top } : null; setTimeout(() => { HOLD = null; }, 0);
}
const HOLD_SEL = '#setBody .opt,#setBody .styles,#setBody .themes,#setBody .custom-cols';
['click', 'input', 'change'].forEach(n => document.addEventListener(n, e => { if (S && page.name === 'settings' && e.target.closest) { const r = e.target.closest(HOLD_SEL); if (r) holdAt(r); } }, true));
['wheel', 'touchmove', 'keydown', 'pointerdown'].forEach(n => document.addEventListener(n, () => { HOLD_RUN = null; }, { capture: true, passive: true }));   // wer selbst scrollt, hat Vorrang
function holdEnd() {
  const h = HOLD; HOLD = null; if (!h || !h.r.isConnected) return; HOLD_RUN = h; let n = 20;   // noch ein paar Bilder lang nachziehen: manche Schriften sind erst spaeter da
  const fix = () => { if (HOLD_RUN !== h || !h.r.isConnected || n-- < 0) return; const d = h.r.getBoundingClientRect().top - h.y; if (Math.abs(d) >= 1) $('#main').scrollBy({ top: d, behavior: 'instant' }); requestAnimationFrame(fix); };
  fix();
}

/* ---------- Aendern und Rueckgaengig ---------- */
let SET_UNDO = [], undoAt = 0, undoKey = '';
function undoPush(k) {
  const now = Date.now(); if (k === undoKey && now - undoAt < 1500) { undoAt = now; return; }   // ein Schieber = ein Schritt
  undoKey = k; undoAt = now; SET_UNDO.push(JSON.stringify(S.settings)); if (SET_UNDO.length > 40) SET_UNDO.shift();
}
function setUndo() {
  const j = SET_UNDO.pop(); if (!j) return; undoKey = '';
  const m = $('#main').getBoundingClientRect(), l = HOLD_LAST && HOLD_LAST.isConnected && HOLD_LAST.getBoundingClientRect(), e = l && l.top > m.top && l.top < m.bottom ? HOLD_LAST : document.elementFromPoint(m.left + m.width * .6, m.top + m.height / 2); holdAt(e && e.closest(HOLD_SEL));
  const keep = S.settings.bgimg; S.settings = setFix(Object.assign(newSettings(), JSON.parse(j))); const row = keep !== S.settings.bgimg;
  applySettings(); save(); if (page.name === 'settings') { if (row) setRowPaint('row:bgimg'); syncSet(); } else render(true);
}
function setRowPaint(id) { const r = $('[data-opt="' + id + '"]'); if (r) r.outerHTML = setRowHtml(SETK[id]); }
function setSetting(k, v) {
  if (S.settings[k] === v) return;
  undoPush(k); S.settings[k] = v; if (k === 'navOff') undoKey = '';
  applySettings(); save(); checkAch(); setAfter(k);
}
function setAfter(k) {
  if (k === 'sfx' || k === 'sfxVol') SFX.play('toast');
  if (k === 'confetti' && S.settings.confetti) burst(null, null, 60);
  if (k === 'bgimg') setRowPaint('row:bgimg');
  if (k === 'coverShape') paintPrev();
  if (/^sb|^side|^playFmt|^dateFmt/.test(k) || page.name !== 'settings') renderSidebar();
  if (page.name === 'settings') syncSet();
}
function setReset(id) {
  const t = SET.find(x => x.id === id); undoPush('reset'); undoKey = '';
  const ks = []; t.c.forEach(c => (c.o || []).forEach(o => { if (o.k) ks.push(o.k); })); if (id === 'farben') ks.push('theme', 'custom'); if (id === 'kacheln') ks.push('tile'); if (id === 'fenster') ks.push('navOff');
  const d = newSettings(); ks.forEach(k => { S.settings[k] = d[k]; });
  applySettings(); save(); paintPrev(); syncSet(); toast('„' + t.n + '“ zurückgesetzt', 'Mit „Rückgängig“ holst du alles wieder.', 'replay');
}
function setTab(id, key) {
  SET_TAB = id; SET_Q = ''; const q = $('#setQ'); if (q) q.value = '';
  if (page.name !== 'settings') go('settings'); else { paintSet(); $('#main').scrollTo({ top: 0, behavior: 'instant' }); }
  if (key) setTimeout(() => { const r = $('[data-opt="' + key + '"]'); if (!r) return; r.scrollIntoView({ block: 'center', behavior: 'instant' }); r.classList.add('hit'); setTimeout(() => r.classList.remove('hit'), 1800); }, 120);
}

/* ---------- Zimmerlicht ----------
   Das Programm (Licht() in TitanLauncher.cs) sucht PC-Farben und antwortet mit { t: 'licht', da, an }. Ist es nicht da, bleibt der Reiter weg. */
const lichtAsk = was => host.send({ t: 'licht', was: was || '' });
function lichtGot(m) {
  if (m.was === 'auf' && m.err) toast('PC-Farben geht nicht auf', m.err, 'warn', true);
  const da = !!m.da, an = !!m.an; if (da === LICHT.da && an === LICHT.an) return;
  const neu = da !== LICHT.da; LICHT.da = da; LICHT.an = an; if (!S || page.name !== 'settings') return;
  if (neu) { const b = $('#setNav [data-settab="licht"]'); if (b) b.hidden = !da; if (SET_Q || SET_TAB === 'licht') { if (!da && !SET_Q) SET_TAB = 'zocken'; paintSet(true); return; } }
  setRowPaint('row:licht'); syncSet();
}
setInterval(() => { if (S && !document.hidden && $('[data-licht]')) lichtAsk(); }, 3000);   // Anzeige stimmt auch, wenn man PC-Farben von Hand beendet
document.addEventListener('click', e => { if (S && e.target.closest && e.target.closest('[data-licht]')) lichtAsk('auf'); });

/* ---------- Bausteine der Seite ---------- */
const lookSet = l => THEMES.find(t => t.id === l.theme) || THEMES[0];
function setLooksHtml() {
  return '<div class="themes looks">' + LOOKS.map(l => '<button class="th" data-look="' + l.id + '">' + miniHtml(lookSet(l.set)) + '<b>' + esc(l.name) + icon('check') + '</b><span>' + esc(l.sub) + '</span></button>').join('') +
    '<button class="th rnd-look" data-look="zufall"><div class="mini">' + icon('dice') + '</div><b>Überrasch mich</b><span>Jedes Mal was Neues</span></button></div>';
}
function setThemesHtml() {
  const st = S.settings;
  return '<div class="themes">' + THEMES.map(t => '<button class="th" data-theme="' + t.id + '">' + miniHtml(t.custom ? Object.assign({}, st.custom, { light: lum(st.custom.bg) > .4 }) : t) + '<b>' + esc(t.name) + icon('check') + '</b></button>').join('') + '</div>' +
    '<div class="custom-cols" id="setCols">' + [['bg', 'Hintergrund'], ['acc', 'Hauptfarbe'], ['acc2', 'Zweite Farbe']].map(c => '<label><input type="color" data-col="' + c[0] + '" value="' + esc(st.custom[c[0]]) + '">' + c[1] + '</label>').join('') + '<button class="btn btn-ghost btn-sm" data-colrnd="1">' + icon('dice') + 'Mischen</button></div>';
}
function setOwnHtml() {
  const l = S.looks || [];
  return (l.length ? '<div class="themes looks ownl">' + l.map((x, i) => { const th = x.set.theme === 'eigen' ? Object.assign({}, x.set.custom, { light: lum(x.set.custom.bg) > .4 }) : lookSet(x.set); return '<div class="th"><button data-ownlook="' + i + '">' + miniHtml(th) + '<b>' + esc(x.n) + icon('check') + '</b></button><div class="own-b"><button data-owncopy="' + i + '" title="Look-Code kopieren">' + icon('copy') + '</button><button data-owndel="' + i + '" title="Löschen">' + icon('trash') + '</button></div></div>'; }).join('') + '</div>' : '') +
    '<div class="own-f"><div class="fr-code"><input class="inp" id="ownName" maxlength="20" placeholder="Name für deinen Look" spellcheck="false" style="text-transform:none"><button class="btn btn-play btn-sm" data-ownsave="1">' + icon('heart') + 'Speichern</button></div>' +
    '<div class="fr-code"><input class="inp" id="ownCode" placeholder="LOOK-… einfügen" spellcheck="false" autocomplete="off" style="text-transform:none"><button class="btn btn-ghost btn-sm" data-ownload="1">' + icon('download') + 'Code laden</button></div></div><p class="fr-err" id="ownErr"></p>';
}
function setFriendsHtml() {
  const d = FR.dataOf(S);
  if (!d.on) return '<div class="opts"><div class="opt"><div><b>Freunde sind aus</b><span>Schalt sie ein, dann seht ihr, wer online ist und was er spielt.</span></div><button class="btn btn-ghost btn-sm" data-go="friends">' + icon('users') + 'Anschauen</button></div></div>';
  const tg = (k, on) => '<button class="tog' + (on ? ' on' : '') + '" data-setfr="' + k + '" aria-label="An/Aus"></button>';
  return '<div class="opts">' + opt('Unsichtbar', 'Freunde sehen dich als offline', tg('hide', d.hide)) + opt('Zeigen, was ich spiele', 'Spiel und Spielzeit der Woche', tg('noGame', !d.noGame)) + opt('Freunde verwalten', 'Code, Liste und Blockieren', '<button class="btn btn-ghost btn-sm" data-go="friends">' + icon('users') + 'Öffnen</button>') + '</div>';
}
function setAccHtml() {
  return '<div class="acc-row">' + avatarHtml(S, 'xl') + '<div class="acc-f"><label class="field"><span>Name</span><input class="inp" data-acc="name" maxlength="24" value="' + esc(S.name) + '" spellcheck="false"></label>' +
    '<div class="field"><span>Farbe</span><div class="colors">' + AVATAR_COLORS.map(c => '<button style="background:' + c + '" data-acolor="' + c + '" class="' + (S.color === c ? 'on' : '') + '"></button>').join('') + '</div></div></div></div><div class="opts" style="margin-top:12px">' +
    opt('Passwort', S.pw ? 'Dein Konto ist mit einem Passwort geschützt.' : 'Ohne Passwort kann jeder an diesem PC dein Konto öffnen.', '<button class="btn btn-ghost btn-sm" data-setpw="1">' + icon('lock') + (S.pw ? 'Ändern' : 'Festlegen') + '</button>') +
    opt('Angemeldet bleiben', 'Beim nächsten Start direkt in dein Konto', '<button class="tog' + (S.remember ? ' on' : '') + '" data-accrem="1" aria-label="An/Aus"></button>') +
    opt('Profilbild und Rahmen', 'Such dir auf deinem Profil eins aus', '<button class="btn btn-ghost btn-sm" data-go="profile">' + icon('user') + 'Zum Profil</button>') +
    '</div><div class="acc-btns"><button class="btn btn-ghost btn-sm" data-pm="switch">' + icon('users') + 'Konto wechseln</button><button class="btn btn-ghost btn-sm" data-pm="logout">' + icon('logout') + 'Abmelden</button><div class="grow"></div><button class="btn btn-ghost btn-sm btn-danger" data-delacc="1">' + icon('trash') + 'Konto löschen</button></div>';
}
function setDirHtml() {
  return '<div class="dloc">' + icon('hdd') + '<div><b>' + esc(installRoot()) + '</b><span>' + (ROOT.installDir ? 'Eigener Ordner. Schon installierte Spiele bleiben im alten Ordner.' : 'Standard: neben dem Launcher') + '</span></div>' +
    '<button class="btn btn-ghost btn-sm" data-opendir="1">' + icon('folder') + 'Öffnen</button><button class="btn btn-ghost btn-sm" data-pickdir="1">' + icon('edit') + 'Ändern</button>' + (ROOT.installDir ? '<button class="btn btn-ghost btn-sm" data-resetdir="1">' + icon('replay') + 'Standard</button>' : '') + '</div>';
}
function setAboutHtml() {
  return '<div class="about"><span class="logo-mark" data-logo></span><div style="flex:1"><b>' + esc(APP_NAME.toUpperCase()) + '</b><span>Version ' + esc(VERSION) + ' · ' + Object.keys(SETK).length + ' Einstellungen</span></div>' +
    (UPD_URL ? '<button class="btn btn-ghost btn-sm" data-chkupd="1">' + icon('refresh') + 'Nach Updates suchen</button>' : '') + '<button class="btn btn-ghost btn-sm" data-report="1">' + icon('upload') + 'Problem melden</button>' +
    '<button class="btn btn-ghost btn-sm" data-opendata="1">' + icon('folder') + 'Daten-Ordner</button><button class="btn btn-ghost btn-sm btn-danger" data-reset="1">' + icon('replay') + 'Alles zurücksetzen</button></div>';
}

/* ---------- Eigene Looks und Look-Codes ----------
   Ein Look-Code enthaelt nur, was vom Standard abweicht. Beim Laden wird jeder Wert geprueft (setOk), Unbekanntes faellt weg. */
const LOOK_KEYS = ['theme', 'custom', 'tile', 'tileSize', 'radius', 'font', 'glow', 'bgfx', 'depth', 'satur', 'swap', 'contrast', 'grad', 'rainbow', 'coverShape', 'gap', 'covName', 'tileInfo', 'tileBtn', 'badges', 'hoverZoom', 'glare', 'btnShape', 'btnCase', 'cursor', 'trail', 'clickFx', 'overlay', 'fxAmount', 'fxSpeed', 'fxAlpha', 'fxEmoji', 'heroSize', 'glass'];
function lookGet() { const o = {}; LOOK_KEYS.forEach(k => { o[k] = k === 'custom' ? Object.assign({}, S.settings.custom) : S.settings[k]; }); return o; }
function lookCode(set) {
  const o = {}; LOOK_KEYS.forEach(k => { if (set[k] === undefined || (k === 'custom' && set.theme !== 'eigen') || (k === 'fxEmoji' && set.bgfx !== 'emoji')) return; if (JSON.stringify(set[k]) !== JSON.stringify(DEFAULT_SETTINGS[k])) o[k] = set[k]; });
  return 'LOOK-' + btoa(String.fromCharCode.apply(null, new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function lookFix(d) { const o = {}; LOOK_KEYS.forEach(k => { if (Object.prototype.hasOwnProperty.call(d, k) && setOk(k, d[k])) o[k] = k === 'custom' ? { bg: d.custom.bg, acc: d.custom.acc, acc2: d.custom.acc2 } : d[k]; }); return o; }
function lookRead(code) {
  const m = /^\s*LOOK-([A-Za-z0-9_-]{2,3000})\s*$/.exec(String(code || '')); if (!m) return null;
  try {
    const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
    return lookFix(d);
  } catch (e) { return null; }
}
function lookUse(set, name) {
  undoPush('look'); undoKey = ''; const d = newSettings(); LOOK_KEYS.forEach(k => { const v = set[k] === undefined ? d[k] : set[k]; S.settings[k] = k === 'custom' ? Object.assign({}, v) : v; });
  applySettings(); save(); checkAch(); paintPrev(); syncSet(); toast('Look: ' + name, 'Mit „Rückgängig“ kommst du zurück.', 'sparkle');
}
function ownPaint() { const c = $('#ownName'); if (!c) return; const card = c.closest('.set-card'), i = $('.ownl', card), h = setOwnHtml(); if (i) i.remove(); $('.own-f', card).nextElementSibling.remove(); $('.own-f', card).remove(); card.insertAdjacentHTML('beforeend', h); syncSet(); }
/* Zufaellige, aber passende eigene Farben */
function colorMix() { const h = Math.random() * 360, l = Math.random() < .15; return { bg: hslHex((h + 200) % 360, .35, l ? .95 : .045 + Math.random() * .03), acc: hslHex(h, .8, l ? .36 : .64), acc2: hslHex((h + 40 + Math.random() * 120) % 360, .65, l ? .55 : .5) }; }

document.addEventListener('click', e => {
  const el = e.target.closest && e.target.closest('[data-settab],[data-setundo],[data-setreset],[data-settest],[data-setfr],[data-navoff],[data-squick],[data-colrnd],[data-ownlook],[data-owncopy],[data-owndel],[data-ownsave],[data-ownload],[data-sitelink]'); if (!el || !S) return;
  const d = el.dataset;
  if (d.settab) setTab(d.settab);
  else if (d.setundo) setUndo();
  else if (d.sitelink) copyText(SITE_URL).then(() => toast('Link kopiert', SITE_URL.replace('https://', ''), 'copy'));
  else if (d.setreset) confirmBox('„' + SET.find(t => t.id === d.setreset).n + '“ zurücksetzen?', 'Alles auf dieser Seite geht zurück auf den Standard. Du kannst es danach noch rückgängig machen.', 'Zurücksetzen', () => setReset(d.setreset));
  else if (d.settest) toast('So sieht ein Hinweis aus', 'Hier stehen dann die Details.', 'bell');
  else if (d.setfr) { const f = FR.dataOf(S); f[d.setfr] = !f[d.setfr]; save(); FR.soon(); el.classList.toggle('on', d.setfr === 'noGame' ? !f.noGame : f.hide); }
  else if (d.navoff) { const l = S.settings.navOff.slice(), i = l.indexOf(d.navoff); if (i >= 0) l.splice(i, 1); else l.push(d.navoff); setSetting('navOff', l); }
  else if (d.squick) setSetting(d.squick, d.v);
  else if (d.colrnd) { undoPush('custom'); undoKey = ''; S.settings.custom = colorMix(); applySettings(); save(); syncSet(); }
  else if (d.ownlook) { const l = S.looks[+d.ownlook]; if (l) lookUse(l.set, l.n); }
  else if (d.owncopy) { const l = S.looks[+d.owncopy]; copyText(lookCode(l.set)).then(() => toast('Look-Code kopiert', 'Schick ihn einem Freund. Er fügt ihn bei „Code laden“ ein.', 'copy')); }
  else if (d.owndel) { const l = S.looks[+d.owndel]; confirmBox('„' + l.n + '“ löschen?', 'Der Look ist dann weg.', 'Löschen', () => { S.looks.splice(+d.owndel, 1); save(); ownPaint(); }); }
  else if (d.ownsave) {
    const n = $('#ownName').value.trim(), er = $('#ownErr'); S.looks = S.looks || [];
    if (!n) { er.textContent = 'Gib deinem Look erst einen Namen.'; shake($('#ownName')); return; } if (S.looks.length >= 24 && !S.looks.some(l => l.n === n)) { er.textContent = 'Mehr als 24 gehen nicht. Lösch erst einen.'; return; }
    const o = { n, set: lookGet() }, i = S.looks.findIndex(l => l.n === n); if (i >= 0) S.looks[i] = o; else S.looks.push(o); save(); ownPaint(); toast('Look gespeichert', n, 'heart');
  } else if (d.ownload) { const o = lookRead($('#ownCode').value); if (!o) { $('#ownErr').textContent = 'Das ist kein Look-Code. Er fängt mit LOOK- an.'; shake($('#ownCode')); return; } $('#ownErr').textContent = ''; $('#ownCode').value = ''; lookUse(o, 'von einem Freund'); }
});
document.addEventListener('input', e => {
  const t = e.target; if (!S || !t.dataset) return;
  if (t.id === 'setQ') { SET_Q = t.value; paintSet(true); $('#main').scrollTo({ top: 0, behavior: 'instant' }); return; }
  if (t.dataset.range) { const o = SETK[t.dataset.range]; undoPush(o.k); S.settings[o.k] = o.set ? o.set(+t.value) : +t.value; applySettings(); save(); syncSet(); return; }
  if (t.dataset.stext) { undoPush(t.dataset.stext); S.settings[t.dataset.stext] = t.value.slice(0, SETK[t.dataset.stext].max); applySettings(); save(); syncSet(); return; }
  if (t.dataset.col) { undoPush('custom'); S.settings.custom = Object.assign({}, S.settings.custom, { [t.dataset.col]: t.value }); applySettings(); save(); syncSet(); }
});
document.addEventListener('change', e => {
  const t = e.target; if (!S || !t.dataset) return;
  if (t.dataset.sel) { const o = setOpts(SETK[t.dataset.sel]).find(x => String(x[0]) === t.value); if (o) setSetting(t.dataset.sel, o[0]); }
  else if (t.dataset.range === 'sfxVol') SFX.play('toast', true);
});

/* ================= Schnellsuche (Strg + K) ================= */
let PAL = null;
function palItems() {
  const l = [];
  libNow().forEach(g => l.push({ i: 'play', n: g.name, s: 'Spiel', w: (g.genre || '') + ' ' + (g.tags || []).join(' '), f: () => go('game', g.id) }));
  BUILTIN_GAMES.filter(b => !inLib(b.id)).forEach(b => l.push({ i: 'download', n: b.name, s: 'Im Katalog', w: b.genre, f: () => go('game', b.id) }));
  NAV.forEach(n => l.push({ i: n[1], n: n[2], s: 'Seite', w: '', f: () => go(n[0]) }));
  ARC.forEach(a => l.push({ i: 'joystick', n: a.n, s: 'Mini-Spiel', w: 'arcade ' + a.s, f: () => arcPlay(a.id) }));
  l.push({ i: 'dice', n: 'Was soll ich zocken?', s: 'Zufalls-Spiel', w: 'zufall random', f: randomGame }, { i: 'refresh', n: 'Nach Updates suchen', s: 'Aktion', w: 'update version', f: () => checkOnline(true) }, { i: 'plus', n: 'Spiel hinzufügen', s: 'Aktion', w: 'katalog exe', f: openCatalog }, { i: 'users', n: 'Konto wechseln', s: 'Aktion', w: 'abmelden', f: () => logout(true) });
  SET.filter(tabDa).forEach(t => l.push({ i: t.i, n: t.n, s: 'Einstellungen', w: 'einstellung', f: () => setTab(t.id) }));
  for (const k in SETK) { const o = SETK[k], t = SET.find(x => x.id === o.tab); if (o.if && !o.if(S.settings)) continue; l.push({ i: 'gear', n: o.n, s: 'Einstellung · ' + t.n, w: val(o.s) + ' ' + (o.w || ''), f: () => setTab(o.tab, k) }); }
  LOOKS.forEach(x => l.push({ i: 'sparkle', n: 'Look: ' + x.name, s: x.sub, w: 'design', f: () => applyLook(x.id) }));
  return l;
}
function openPal() {
  if (!S || $('#auth:not(.hidden)')) return; if (PAL) { PAL(); return; }
  const all = palItems(); let hits = [], at = 0;
  const close = modal('<div class="pal"><label>' + icon('search') + '<input id="palQ" placeholder="Such nach Spielen, Seiten oder Einstellungen …" spellcheck="false" autocomplete="off"></label><div class="pal-l"></div><div class="pal-f"><span><kbd>↑</kbd><kbd>↓</kbd> auswählen</span><span><kbd>Enter</kbd> öffnen</span><span><kbd>Esc</kbd> zu</span></div></div>', bg => {
    const inp = $('#palQ', bg), box = $('.pal-l', bg);
    const mark = () => { $$('button', box).forEach((b, i) => b.classList.toggle('on', i === at)); const b = box.children[at]; if (b) b.scrollIntoView({ block: 'nearest', behavior: 'instant' }); };
    const run = i => { const h = hits[i]; if (!h) return; PAL(); setTimeout(h.f, 60); };
    const paint = () => {
      const ws = suchTxt(inp.value).trim().split(/\s+/).filter(Boolean);
      const score = x => { const n = suchTxt(x.n), a = n + ' ' + suchTxt(x.s + ' ' + x.w); if (!ws.every(w => a.indexOf(w) >= 0)) return -1; return ws.reduce((s, w) => s + (n.indexOf(w) === 0 ? 5 : n.indexOf(' ' + w) >= 0 ? 3 : n.indexOf(w) >= 0 ? 2 : 0), 1); };
      hits = ws.length ? all.map((x, i) => ({ x, i, p: score(x) })).filter(h => h.p > 0).sort((a, b) => b.p - a.p || a.i - b.i).slice(0, 40).map(h => h.x) : all.slice(0, S.games.length + 8);
      at = 0; box.innerHTML = hits.length ? hits.map((h, i) => '<button data-pi="' + i + '">' + icon(h.i) + '<b>' + esc(h.n) + '</b><span>' + esc(h.s) + '</span></button>').join('') : '<p>Nichts gefunden 🥀</p>'; mark();
    };
    inp.oninput = paint; box.onclick = e => { const b = e.target.closest('[data-pi]'); if (b) run(+b.dataset.pi); };
    box.onpointermove = e => { const b = e.target.closest('[data-pi]'); if (b && +b.dataset.pi !== at) { at = +b.dataset.pi; $$('button', box).forEach((x, i) => x.classList.toggle('on', i === at)); } };
    inp.onkeydown = e => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (hits.length) at = (at + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % hits.length; mark(); } else if (e.key === 'Enter') { e.preventDefault(); run(at); } };
    paint(); setTimeout(() => inp.focus(), 40);
    const old = bg._close; bg._close = () => { PAL = null; old(); };
  }, 'pal-modal');
  PAL = () => { PAL = null; close(); };
}
document.addEventListener('keydown', e => {
  if (!S || !S.settings.keys || e.defaultPrevented) return; const k = e.key.toLowerCase(), typ = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !/^(range|color)$/.test(document.activeElement.type);
  if (e.key === 'F11') { e.preventDefault(); host.send({ t: 'max' }); return; }
  if (!e.ctrlKey || e.altKey || $('#auth:not(.hidden)')) return;
  if (k === 'k') { e.preventDefault(); openPal(); return; }
  if ($$('.modal-bg:not(.out)').length) return;
  if (k === ',') { e.preventDefault(); go('settings'); }
  else if (k === 'z' && !typ && page.name === 'settings') { e.preventDefault(); setUndo(); }
  else if (/^[1-8]$/.test(k)) { const b = $$('#nav button').filter(x => !x.hidden)[+k - 1]; if (b) { e.preventDefault(); go(b.dataset.go); } }
});
