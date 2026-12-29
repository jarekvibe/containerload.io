/* ContainerLoad — Neujahrsedition der Startseiten (alle Sprachen).
   Statt der einfarbigen Flaeche liegt hinter der Seite ein Hafen zum Jahreswechsel:
   dunkel = Silvesternacht, hell = Sonnenaufgang am Neujahrsmorgen (Jareks Wahl, 29.12.26).
   Raketen steigen von selbst auf und suchen sich freie Stellen; hinter Text werden die Funken
   blass. Kein Ton, nichts zum Anklicken, nichts wird gespeichert.

   SAISON: 29.12.2026 bis einschliesslich 06.01.2027 nach der Uhr des Besuchers. Davor und danach
   tut diese Datei nichts, die Seite sieht aus wie immer. Zum Ansehen ausserhalb: ?neujahr=1

   Laeuft im <head> ohne defer: das Attribut data-neujahr und die Farben muessen stehen, bevor
   die Seite das erste Mal gezeichnet wird, sonst blitzt das Blau auf. Die 3D-Animation liest
   dasselbe Attribut (HERO_T.morgen in index.html). */
(function () {
  'use strict';
  var jetzt = new Date();
  var saison = jetzt >= new Date(2026, 11, 29) && jetzt < new Date(2027, 0, 7);
  if (!saison && !/[?&]neujahr=1(&|$)/.test(location.search)) return;

  var wurzel = document.documentElement, RUHIG = matchMedia('(prefers-reduced-motion: reduce)');
  wurzel.dataset.neujahr = '';
  var N = ':root[data-neujahr][data-theme="dunkel"]', M = ':root[data-neujahr][data-theme="hell"]';
  // Blau -> Farben des Morgens, fuer Zeichnungen mit festen Farben im Markup
  function tausch(wo, liste) { return liste.map(function (x) { return M + ' ' + wo + ' [' + x[0] + '="' + x[1] + '"]{' + x[0] + ':' + x[2] + '}'; }).join(''); }
  var css = document.createElement('style');
  css.textContent =
    '#nj-bg{position:fixed;inset:0;width:100%;height:100vh;height:100lvh;z-index:0;pointer-events:none}' +
    // Schrift eine Stufe kraeftiger: der Himmel ist nicht mehr einfarbig
    N + '{--bg:#081022;--card:#121B2C;--card2:#19253A;--line:#2C4263;--line2:#3B5478;--dim:#B9C7DA;--faint:#A3B3C9;--nav:rgba(18,27,44,.94)}' +
    N + ' .hero-kicker{color:#7DBBFF}' +
    M + '{--bg:#FFC552;--card:#FFFFFF;--card2:#FFF6EA;--line:#EFD6C2;--line2:#DDB79C;--text:#321A17;--dim:#43311F;--faint:#4A3626;' +
      '--accent:#8E2F3A;--accent-hov:#742530;--onacc:#FFFFFF;--accent-soft:rgba(142,47,58,.10);--accent-line:rgba(142,47,58,.34);--teal:#8E2F3A;--grad:#8E2F3A;--nav:rgba(255,255,255,.94)}' +
    M + ' .hero-kicker{color:#7A2430}' + M + ' .sv-q{background:#8E2F3A}' + M + ' .sc-ic[style*="#2E8FFF"]{background:#D9483B!important}' +
    // Auf dem Himmel ist der Hauptknopf weiss, in der weissen Kopfleiste weinrot
    M + ' #top .btn-primary,' + M + ' body>section>.reveal>.btn-primary{background:#fff;border-color:#fff;color:#7A2430;box-shadow:0 6px 18px rgba(122,36,48,.22)}' +
    M + ' #top .btn-primary:hover,' + M + ' body>section>.reveal>.btn-primary:hover{background:#FFF1E2}' +
    M + ' .kpis{background:var(--card);border:1px solid var(--line);border-radius:14px}@media(max-width:820px){' + M + ' .kpi{padding:16px}}' +
    M + ' .glass-nav.scrolled{background:#fff}' + M + ' .sc-visual{background:#FFF6EA}' + M + ' body>footer{background:var(--card)}' +
    M + ' .clh-poster .pp-c{stroke:#7A2430}' + M + ' .clh-poster .pp-b rect{fill:#D9483B;stroke:#FFF1BE}' +
    tausch('.brandlogo', [['fill', '#9CCBFF', '#FFC04D'], ['fill', '#2E8FFF', '#E9573F'], ['fill', '#1A5FBF', '#8E2F3A'], ['stroke', '#2375DC', '#C23F33'], ['stroke', '#7CB0EF', '#D98A7E']]) +
    tausch('#sc-iso', [['fill', '#2C6296', '#B93E38'], ['fill', '#24507B', '#96313A'], ['fill', '#1C3F62', '#742530'], ['fill', '#4E9BE8', '#FFB84A'], ['fill', '#3C7EC0', '#F07F45'], ['fill', '#2F6499', '#D9583B'],
      ['fill', 'rgba(46,143,255,.05)', 'rgba(240,127,69,.08)'], ['stroke', 'rgba(120,170,230,.55)', 'rgba(142,47,58,.55)'], ['stroke', 'rgba(120,170,230,.20)', 'rgba(142,47,58,.2)']]);
  document.head.appendChild(css);

  var SATZ = {
    dunkel: { himmel: ['#060B1A', '#0D2145', '#1D4270'], fern: '#173862', nah: '#0B1D38', kiste: ['#15396B', '#10305C'], ziffer: '#4F84BF', licht: '#FFD98A', sterne: 1, misch: 'lighter', kraft: .9,
      farben: [['#CFE6FF', '#2E8FFF'], ['#FFF0C9', '#FFB733'], ['#FFD0C8', '#FF6470'], ['#C9FFE6', '#3AD598']] },
    hell: { himmel: ['#FFD766', '#FFB84A', '#FF8656'], fern: '#F78E5E', nah: '#8E2F3A', rippe: '#C24A45', kiste: ['#A83A40', '#9A343D'], ziffer: '#FFE08A', licht: '#FFE9A8', sterne: 0, sonne: '#FFF1BE', misch: 'source-over', kraft: 1,
      farben: [['#FFFFFF', '#FFFFFF'], ['#FFFFFF', '#FFF6D6'], ['#E8413C', '#C92A3A'], ['#FFFFFF', '#8E2F3A']] }
  };
  var cv = document.createElement('canvas'), c = cv.getContext('2d'), himmel = document.createElement('canvas'), hafen = document.createElement('canvas');
  cv.id = 'nj-bg'; cv.setAttribute('aria-hidden', 'true');
  var W, H, G, F, kante = 0, zeile = 0, teile = [], raketen = [], sterne = [], text = [], t = 0, naechste = .3, nr = 0, zuletzt = 0, raf = 0;
  for (var i = 0; i < 150; i++) sterne.push([Math.random(), Math.random() * .7, .6 + Math.random() * 1.1, Math.random() * 6.3]);
  function zuf(a, b) { return a + Math.random() * (b - a); }
  function leinwand(cvs, d) { cvs.width = W * d; cvs.height = H * d; var g = cvs.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return g; }

  function mass() {
    F = SATZ[wurzel.dataset.theme === 'hell' ? 'hell' : 'dunkel']; var d = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight; G = H - Math.max(16, H * .03);
    leinwand(cv, d); var g = leinwand(himmel, d);
    var v = g.createLinearGradient(0, 0, 0, H); F.himmel.forEach(function (f, i) { v.addColorStop(i / 2, f); }); g.fillStyle = v; g.fillRect(0, 0, W, H);
    var s = 11, e = Math.min(H * .2, 60 + W * .09); function r() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    if (F.sonne) { // die Sonne geht hinter den Kraenen auf
      var sx = W * (W < 700 ? .5 : .72), sr = Math.min(W * .34, H * .3); g.fillStyle = F.sonne;
      [1.7, 1.32, 1].forEach(function (p, i) { g.globalAlpha = [.16, .26, 1][i]; g.beginPath(); g.arc(sx, G - e * .35, sr * p, 0, 7); g.fill(); }); g.globalAlpha = 1;
    }
    g = leinwand(hafen, d);
    // ferne Hallen und Containerbruecken
    g.fillStyle = g.strokeStyle = F.fern; g.lineCap = 'round';
    for (var x = -20; x < W; x += 40 + r() * 70) g.fillRect(x, G - e * (.18 + r() * .34), 40 + r() * 90, e);
    var n = Math.max(2, Math.round(W / 330)); for (var k = 0; k < n; k++) kran(g, W * (k + .35) / n, e * (1.05 + (k % 2) * .35), k % 2 ? -1 : 1);
    // vorn: Containerstapel, darauf 2 0 2 7
    kante = G - 3 * (e * .24 + 1.5); var h = e * .24, b = h * 2.3; g.fillStyle = F.nah;
    for (x = -b * .4; x < W; x += b + 3) for (k = 0; k < 1 + Math.floor(r() * 2.4); k++) {
      g.fillStyle = F.nah; g.fillRect(x, G - (k + 1) * (h + 1.5), b, h);
      g.fillStyle = F.rippe || F.fern; g.globalAlpha = .35; for (var q = 1; q < 9; q++) g.fillRect(x + q * b / 9, G - (k + 1) * (h + 1.5) + 3, 1.2, h - 6); g.globalAlpha = 1;
    }
    var z = Math.min(e * .5, W / 7), breit = W >= 1024, x0 = breit ? W * .27 - z * 2.1 : W / 2 - z * 2.1, auf = breit ? 2 * (h + 1.5) : 0;
    // Auf breiten Schirmen steht die 2027 auf dem Stapel, sonst verdecken sie die Kennzahlen
    if (breit) { kante = Math.min(kante, G - auf - z); for (k = 0; k < 2; k++) for (q = 0; q < 2; q++) { g.fillStyle = F.nah; g.fillRect(x0 + q * z * 2.1, G - (k + 1) * (h + 1.5), z * 2.05, h); } }
    '2027'.split('').forEach(function (y, i) {
      var px = x0 + i * z * 1.05, py = G - auf - z; g.fillStyle = F.kiste[i % 2]; g.fillRect(px, py, z, z);
      g.fillStyle = F.ziffer; g.globalAlpha = .3; [.1, .88].forEach(function (p) { g.fillRect(px + z * p, py + z * .08, 1.3, z * .84); }); g.globalAlpha = 1;
      g.font = '700 ' + z * .74 + 'px Archivo,system-ui,sans-serif'; g.textAlign = 'center'; g.fillText(y, px + z / 2, py + z * .77);
    });
    g.fillStyle = F.nah; g.fillRect(0, G, W, H - G);
    g.fillStyle = F.licht; for (k = 0; k < W / 22; k++) { g.globalAlpha = .4 + r() * .5; g.fillRect(r() * W, G - r() * e * .45, 2, 2); } g.globalAlpha = 1;
    lies();
  }
  function kran(g, x, h, z) {
    g.lineWidth = Math.max(2, h * .028); g.beginPath();
    g.moveTo(x, G); g.lineTo(x, G - h); g.moveTo(x + h * .28, G); g.lineTo(x + h * .28, G - h * .7);
    g.moveTo(x - h * .45 * z, G - h * .7); g.lineTo(x + h * .8 * z, G - h * .7); g.moveTo(x + h * .75 * z, G - h * .7); g.lineTo(x, G - h); g.lineTo(x - h * .4 * z, G - h * .7); g.stroke();
  }
  /* Wo steht gerade Text? */
  function lies() {
    var z = document.querySelector('.hero-trust'); zeile = z ? z.getBoundingClientRect().bottom : 0;
    text = []; document.querySelectorAll('h1,h2,h3,p,.kpi,summary,.hero-trust,.eyebrow').forEach(function (e) {
      var b = e.getBoundingClientRect(); if (b.width && b.bottom > 0 && b.top < H) text.push([b.left - 8, b.top - 6, b.right + 8, b.bottom + 6]);
    });
  }
  function platz() {
    var gut = null, best = 1e9;
    for (var i = 0; i < 18; i++) {
      var x = W * zuf(.05, .95), y = H * zuf(.1, .62), u = Math.min(W, H) * .15, m = zuf(0, u * u * .6);
      text.forEach(function (b) { m += Math.max(0, Math.min(x + u, b[2]) - Math.max(x - u, b[0])) * Math.max(0, Math.min(y + u, b[3]) - Math.max(y - u, b[1])); });
      if (m < best) { best = m; gut = [x, y]; }
    }
    return gut;
  }
  function teil(x, y, vx, vy, m, f, w, g, z, s) { if (teile.length < 900) teile.push({ x: x, y: y, vx: vx, vy: vy, l: 0, m: m, f: f, w: w, g: g, z: z, s: s }); }
  function knall(x, y) {
    var f = F.farben[nr % 4], art = ['kugel', 'weide', 'ring', 'kugel', 'kiste'][nr++ % 5], n = W < 640 ? 70 : 120, k = Math.min(W * 1.25, H, 900) * .5, i, a, v;
    if (art === 'kiste') { // das Logo als Feuerwerk
      [[7.28, 1.55, 23.2, 10.74, 0], [23.2, 10.74, 16.72, 14.48, 0], [16.72, 14.48, .8, 5.29, 0], [.8, 5.29, 7.28, 1.55, 0], [.8, 5.29, .8, 13.26, 1], [.8, 13.26, 16.72, 22.45, 1], [16.72, 22.45, 16.72, 14.48, 1], [16.72, 22.45, 23.2, 18.71, 1], [23.2, 18.71, 23.2, 10.74, 1]].forEach(function (e) {
        var m = Math.round(Math.hypot(e[2] - e[0], e[3] - e[1]) * 1.3);
        for (var j = 0; j < m; j++) teil(x, y, (e[0] + (e[2] - e[0]) * j / m - 12) * k * .085, (e[1] + (e[3] - e[1]) * j / m - 12) * k * .085, 2.8, F.farben[0][e[4]], 2.4, 10, 2.4, .03);
      }); return;
    }
    for (i = 0; i < n; i++) {
      a = i / n * 6.2832 + zuf(-.04, .04);
      if (art === 'ring') { v = k * zuf(.92, 1); teil(x, y, Math.cos(a) * v, Math.sin(a) * v * .42 + Math.cos(a) * v * .25, zuf(1.5, 2), f[1], 2.2, 35, 2.3, .13); }
      else if (art === 'weide') { v = k * Math.sqrt(Math.random()) * .85; teil(x, y, Math.cos(a) * v, Math.sin(a) * v - k * .1, zuf(2.4, 3.4), F.farben[1][i % 4 ? 1 : 0], 1.6, 80, 1.7, .3); }
      else { v = k * Math.sqrt(zuf(.12, 1)); teil(x, y, Math.cos(a) * v, Math.sin(a) * v, zuf(1.4, 2.3), f[v > k * .6 ? 1 : 0], 2, 48, 2.1, .17); }
    }
  }
  function schritt(dt) {
    t += dt;
    if (t > naechste) { // erst lebhaft, nach 25 Sekunden nur noch ab und zu
      lies(); var p = platz(); raketen.push({ sx: Math.max(10, Math.min(W - 10, p[0] + zuf(-60, 60))), sy: G - 10, x: 0, y: 0, zx: p[0], zy: p[1], l: 0, m: zuf(1.1, 1.5) });
      naechste = t + (t < 25 ? zuf(.9, 1.9) : zuf(4, 7));
    }
    raketen = raketen.filter(function (r) {
      r.l += dt; var p = Math.min(1, r.l / r.m), e = 1 - (1 - p) * (1 - p); r.x = r.sx + (r.zx - r.sx) * e; r.y = r.sy + (r.zy - r.sy) * e;
      teil(r.x, r.y, zuf(-14, 14), zuf(20, 80), zuf(.3, .65), F.farben[1][1], 1.8, 30, 1, .07); if (p < 1) return true; knall(r.zx, r.zy); return false;
    });
    teile = teile.filter(function (p) { p.l += dt; var d = Math.exp(-p.z * dt); p.vx *= d; p.vy = p.vy * d + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.l < p.m && p.y < G; });
  }
  function mal() {
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.drawImage(himmel, 0, 0, W, H);
    if (F.sterne) { c.fillStyle = '#fff'; sterne.forEach(function (s) { c.globalAlpha = .4 + .3 * Math.sin(t * 1.2 + s[3]); c.fillRect(s[0] * W, s[1] * H, s[2], s[2]); }); }
    // Hell ist der Hafen dunkler als der Himmel, dunkle Schrift waere davor nicht lesbar:
    // beim Wegscrollen taucht er ab, und auf niedrigen Bildschirmen bleibt er unter der
    // letzten Textzeile des Seitenkopfs.
    var tief = F.sonne ? Math.max(0, Math.min(1, (scrollY / H - .15) / .4) * H * .4, zeile + 10 - kante) : 0;
    c.globalAlpha = 1; // die Sterne haben sie verstellt
    if (tief < H * .4) c.drawImage(hafen, 0, tief, W, H);
    c.globalCompositeOperation = F.misch; c.lineCap = 'round';
    teile.forEach(function (p) {
      var a = F.kraft * (1 - Math.pow(p.l / p.m, 2.2)), q = p.s * Math.min(1, p.l / p.s), hx = p.x - p.vx * q * .5, hy = p.y - p.vy * q * .5;
      for (var i = 0; i < text.length; i++) { var b = text[i]; if (p.x > b[0] && p.x < b[2] && p.y > b[1] && p.y < b[3]) { a *= .22; break; } }
      c.strokeStyle = p.f; c.globalAlpha = a; c.lineWidth = p.w; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(hx, hy); c.stroke();
      if (p.s > .1) { c.globalAlpha = a * .4; c.lineWidth = p.w * .6; c.beginPath(); c.moveTo(hx, hy); c.lineTo(p.x - p.vx * q * 1.5, p.y - p.vy * q * 1.5 + p.g * q * q); c.stroke(); }
    });
  }
  function bild(j) { var dt = Math.min(.05, (j - (zuletzt || j)) / 1000); zuletzt = j; schritt(dt); mal(); raf = requestAnimationFrame(bild); }
  function los() { // neu aufsetzen: Start, Groesse, Farbwechsel
    cancelAnimationFrame(raf); zuletzt = 0; mass();
    if (!RUHIG.matches) { raf = requestAnimationFrame(bild); return; }
    teile = []; nr = 0; for (var i = 0; i < 3; i++) { var p = platz(); knall(p[0], p[1]); }
    for (i = 0; i < 16; i++) teile.forEach(function (p) { p.l += .04; var d = Math.exp(-p.z * .04); p.vx *= d; p.vy = p.vy * d + p.g * .04; p.x += p.vx * .04; p.y += p.vy * .04; });
    mal();
  }
  function farbleiste() { var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute('content', F.himmel[0]); }
  function an() {
    document.body.prepend(cv); los(); farbleiste();
    addEventListener('resize', los); RUHIG.addEventListener('change', los);
    addEventListener('scroll', function () { lies(); if (RUHIG.matches) mal(); }, { passive: true });
    new MutationObserver(function () { teile = []; raketen = []; los(); farbleiste(); }).observe(wurzel, { attributes: true, attributeFilter: ['data-theme'] });
    if (document.fonts) document.fonts.ready.then(los); // die 2027 steht erst dann in Archivo
  }
  if (document.body) an(); else document.addEventListener('DOMContentLoaded', an);
})();
