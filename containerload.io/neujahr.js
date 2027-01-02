/* ContainerLoad — Neujahrsedition der Startseiten (alle Sprachen).
   Seit 31.12.2026 im Look „Schwarz" des Rechners: schwarzer (hell: weisser) Grund mit dem
   Bodenraster der 3D-Ansicht, Geist als Schrift, weisse Aktionsfarbe. Bunt sind nur Ladung und
   Feuerwerk, beide in den Kennfarben der Packstuecke. Unter dem Seitenkopf wird die Jahreszahl
   aus Kisten gestapelt: erst 2026, dann geht die 6 raus und die 7 kommt rein.
   Raketen steigen von selbst auf und suchen sich freie Stellen; hinter Text werden die Funken
   blass. Kein Ton, nichts zum Anklicken, nichts wird gespeichert.

   SAISON: 29.12.2026 bis einschliesslich 06.01.2027 nach der Uhr des Besuchers. Davor und danach
   tut diese Datei nichts, die Seite sieht aus wie immer. Zum Ansehen ausserhalb: ?neujahr=1

   Laeuft im <head> ohne defer: das Attribut data-neujahr und die Farben muessen stehen, bevor
   die Seite das erste Mal gezeichnet wird, sonst blitzen die Markenfarben auf. Die 3D-Animation liest
   dasselbe Attribut (HERO_T.schwarz/weiss in index.html). */
(function () {
  'use strict';
  var jetzt = new Date();
  var saison = jetzt >= new Date(2026, 11, 29) && jetzt < new Date(2027, 0, 7);
  if (!saison && !/[?&]neujahr=1(&|$)/.test(location.search)) return;

  var wurzel = document.documentElement, RUHIG = matchMedia('(prefers-reduced-motion: reduce)');
  wurzel.dataset.neujahr = '';
  var N = ':root[data-neujahr][data-theme="dunkel"]', M = ':root[data-neujahr][data-theme="hell"]';
  var A = ':root[data-neujahr]';
  var css = document.createElement('style');
  css.textContent =
    '#nj-bg{position:fixed;inset:0;width:100%;height:100vh;height:100lvh;z-index:0;pointer-events:none}' +
    '#nj-jahr{position:absolute;bottom:0;pointer-events:none}' +
    // Der Platz fuer die Jahreszahl steht von Anfang an, damit beim Laden nichts springt
    A + ' #top .hero-trust{margin-bottom:138px}@media(min-width:1024px){' + A + ' #top{padding-top:7.5rem}' + A + ' #top .hero-trust{margin-bottom:158px}}' +
    A + '{--mono:"Geist Mono","JetBrains Mono",ui-monospace,monospace;--r-l:10px}' + A + ' body{font-family:"Geist","Archivo",ui-sans-serif,system-ui,sans-serif}' +
    N + '{--bg:#000000;--card:#0C0C0C;--card2:#161616;--line:#1F1F1F;--line2:#363636;--text:#F5F5F5;--dim:#A6A6A6;--faint:#8A8A8A;' +
      '--accent:#FFFFFF;--accent-hov:#DADADA;--onacc:#000000;--accent-soft:rgba(255,255,255,.10);--accent-line:rgba(255,255,255,.34);--teal:#FFFFFF;--grad:#FFFFFF;--good:#3DDC97;--nav:rgba(0,0,0,.9)}' +
    M + '{--bg:#FFFFFF;--card:#FFFFFF;--card2:#F5F5F5;--line:#E6E6E6;--line2:#CFCFCF;--text:#0A0A0A;--dim:#4D4D4D;--faint:#616161;' +
      '--accent:#0A0A0A;--accent-hov:#333333;--onacc:#FFFFFF;--accent-soft:rgba(0,0,0,.06);--accent-line:rgba(0,0,0,.34);--teal:#0A0A0A;--grad:#0A0A0A;--nav:rgba(255,255,255,.92)}' +
    A + ' .hero-kicker{color:var(--dim)}' + A + ' .sv-q{background:#0A0A0A}' +
    // Geist laeuft breiter als Archivo; sonst bricht die Ueberschrift auf dem Telefon dreizeilig
    '@media(max-width:639px){' + A + ' #top h1{font-size:35px}}' +
    A + ' .clh-poster .pp-c{stroke:var(--faint)}' + A + ' .clh-poster .pp-b rect{fill:#3D8BFF;stroke:#000}';
  document.head.appendChild(css);
  var schrift = document.createElement('link'); schrift.rel = 'stylesheet';
  schrift.href = 'https://fonts.googleapis.com/css2?family=Geist:wght@400..700&family=Geist+Mono:wght@400..600&display=swap';
  document.head.appendChild(schrift);

  // Kennfarben der Packstuecke im Rechner
  var BUNT = ['#3D8BFF', '#14D3C2', '#FF7A1A', '#A855F7', '#FF3B6B', '#2BE070'];
  var SATZ = {
    dunkel: { himmel: ['#000000', '#000000', '#000000'], fern: '#202020', kern: '#FFFFFF', rand: '#000000', schein: .2, misch: 'lighter', kraft: .95 },
    hell: { himmel: ['#FFFFFF', '#FFFFFF', '#FFFFFF'], fern: '#E2E2E2', kern: '#0A0A0A', rand: '#0A0A0A', schein: 0, misch: 'source-over', kraft: .85 }
  };
  var cv = document.createElement('canvas'), c = cv.getContext('2d'), boden = document.createElement('canvas'), jahr = document.createElement('canvas'), jc = jahr.getContext('2d');
  cv.id = 'nj-bg'; jahr.id = 'nj-jahr'; [cv, jahr].forEach(function (e) { e.setAttribute('aria-hidden', 'true'); });
  var W, H, G, F, Z = 22, teile = [], raketen = [], glanz = [], text = [], t = 0, naechste = .3, nr = 0, zuletzt = 0, raf = 0;
  function zuf(a, b) { return a + Math.random() * (b - a); }
  function leinwand(cvs, d) { cvs.width = W * d; cvs.height = H * d; var g = cvs.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); return g; }

  function mass() {
    F = SATZ[wurzel.dataset.theme === 'hell' ? 'hell' : 'dunkel']; var d = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight; G = H - 6;
    leinwand(cv, d); var g = leinwand(boden, d), oben = H * .7, i;
    // Bodenraster der 3D-Ansicht, laeuft nach hinten in den Grund aus
    g.strokeStyle = F.fern; g.lineWidth = 1; g.beginPath();
    for (i = -40; i <= 40; i++) { g.moveTo(W / 2 + i * W * .022, oben); g.lineTo(W / 2 + i * W * .16, H); }
    for (i = 0; i < 12; i++) { var y = oben + (H - oben) * Math.pow(i / 12, 1.9); g.moveTo(0, y); g.lineTo(W, y); }
    g.stroke();
    var v = g.createLinearGradient(0, oben, 0, H); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, '#000');
    g.globalCompositeOperation = 'destination-in'; g.fillStyle = v; g.fillRect(0, 0, W, H);
    // Jahreszahl: 4 Ziffern zu 3 x 5 Kisten; darueber Luft zum Herunterfallen
    Z = W >= 1024 ? 21 : 18; jahr.width = Z * 15.6 * d; jahr.height = Z * 11 * d; jc.setTransform(d, 0, 0, d, 0, 0);
    jahr.style.width = Z * 15.6 + 'px'; jahr.style.height = Z * 11 + 'px'; jahr.style.left = W >= 1024 ? 0 : 'calc(50% - ' + Z * 7.6 + 'px)';
    malJahr(); lies();
  }

  /* 2026 -> 2027 aus Kisten. Zeiten in Sekunden seit dem Aufruf. */
  var ZIFFER = { 2: '111001111100111', 0: '111101101101111', 6: '111100111101111', 7: '111001001001001' }, RAUS = 3, REIN = 3.9, FERTIG = 5.2;
  var kisten = [];
  function ziffer(z, platz, farbe, ab, weg) {
    for (var r = 4; r >= 0; r--) for (var q = 0; q < 3; q++) if (ZIFFER[z][r * 3 + q] === '1')
      kisten.push({ x: platz * 3.8 + q, y: r, f: BUNT[farbe], ab: ab + (4 - r) * .16 + q * .05, weg: weg ? weg + r * .07 + q * .03 : 1e9 });
  }
  ziffer(2, 0, 0, .2); ziffer(0, 1, 3, .4); ziffer(2, 2, 2, .6); ziffer(6, 3, 4, .8, RAUS); ziffer(7, 3, 5, REIN);
  // unten vor oben, links vor rechts: so verdeckt jede Kiste die richtige Nachbarin
  kisten.sort(function (a, b) { return b.y - a.y || a.x - b.x; });
  function flaeche(p, f, licht) {
    jc.beginPath(); p.forEach(function (q, i) { jc[i ? 'lineTo' : 'moveTo'](q[0], q[1]); }); jc.closePath();
    jc.fillStyle = f; jc.fill(); if (licht) { jc.fillStyle = licht; jc.fill(); } jc.stroke();
  }
  function malJahr() {
    var s = Z, e = s * .42, u = Z * 5.8;
    jc.clearRect(0, 0, Z * 16, Z * 11); jc.strokeStyle = F.rand; jc.lineWidth = 1.2; jc.lineJoin = 'round';
    kisten.forEach(function (k) {
      var p = RUHIG.matches ? (k.weg < 1e9 ? 0 : 1) : Math.max(0, Math.min(1, (t - k.ab) / .5)), w = Math.max(0, Math.min(1, (t - k.weg) / .45));
      if (!p || w === 1) return;
      var x = k.x * s + 1, y = u + k.y * s - (Math.pow(1 - p, 3) + w * w) * s * 5;
      jc.globalAlpha = Math.min(1, p * 2) * (1 - w);
      flaeche([[x, y], [x + e, y - e], [x + s + e, y - e], [x + s, y]], k.f, 'rgba(255,255,255,.38)');
      flaeche([[x + s, y], [x + s + e, y - e], [x + s + e, y + s - e], [x + s, y + s]], k.f, 'rgba(0,0,0,.42)');
      flaeche([[x, y], [x + s, y], [x + s, y + s], [x, y + s]], k.f, 'rgba(0,0,0,.08)');
    });
  }
  /* Wo steht gerade Text? */
  function lies() {
    text = []; document.querySelectorAll('h1,h2,h3,p,.kpi,summary,.hero-trust,.eyebrow,.btn-primary,#top .navlink,#nj-jahr').forEach(function (e) {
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
    var h = nr % 6, f = [F.kern, BUNT[h]], f2 = [BUNT[(h + 2) % 6], BUNT[h]], art = ['kugel', 'weide', 'ring', 'kugel', 'kiste'][nr++ % 5], n = W < 640 ? 70 : 120, k = Math.min(W * 1.25, H, 900) * .5, i, a, v;
    if (F.schein) glanz.push({ x: x, f: BUNT[h], l: 0 });
    if (art === 'kiste') { // das Logo als Feuerwerk
      [[7.28, 1.55, 23.2, 10.74, 0], [23.2, 10.74, 16.72, 14.48, 0], [16.72, 14.48, .8, 5.29, 0], [.8, 5.29, 7.28, 1.55, 0], [.8, 5.29, .8, 13.26, 1], [.8, 13.26, 16.72, 22.45, 1], [16.72, 22.45, 16.72, 14.48, 1], [16.72, 22.45, 23.2, 18.71, 1], [23.2, 18.71, 23.2, 10.74, 1]].forEach(function (e) {
        var m = Math.round(Math.hypot(e[2] - e[0], e[3] - e[1]) * 1.3);
        for (var j = 0; j < m; j++) teil(x, y, (e[0] + (e[2] - e[0]) * j / m - 12) * k * .085, (e[1] + (e[3] - e[1]) * j / m - 12) * k * .085, 2.8, [F.kern, '#3D8BFF'][e[4]], 2.4, 10, 2.4, .03);
      }); return;
    }
    for (i = 0; i < n; i++) {
      a = i / n * 6.2832 + zuf(-.04, .04);
      if (art === 'ring') { v = k * zuf(.92, 1); teil(x, y, Math.cos(a) * v, Math.sin(a) * v * .42 + Math.cos(a) * v * .25, zuf(1.5, 2), f[1], 2.2, 35, 2.3, .13); }
      else if (art === 'weide') { v = k * Math.sqrt(Math.random()) * .85; teil(x, y, Math.cos(a) * v, Math.sin(a) * v - k * .1, zuf(2.4, 3.4), f2[i % 4 ? 1 : 0], 1.6, 80, 1.7, .3); }
      else { v = k * Math.sqrt(zuf(.12, 1)); teil(x, y, Math.cos(a) * v, Math.sin(a) * v, zuf(1.4, 2.3), i % 5 ? f[1] : f2[0], 2, 48, 2.1, .17); }
    }
  }
  function schritt(dt) {
    var vorher = t; t += dt;
    if (vorher < FERTIG + .1) malJahr();
    if (vorher < FERTIG && t >= FERTIG) { lies(); for (var i = 0; i < 3; i++) { var o = platz(); knall(o[0], o[1]); } } // die 7 steht
    glanz = glanz.filter(function (g) { return (g.l += dt) < 1.4; });
    if (t > naechste) { // erst lebhaft, nach 25 Sekunden nur noch ab und zu
      lies(); var p = platz(); raketen.push({ sx: Math.max(10, Math.min(W - 10, p[0] + zuf(-60, 60))), sy: G - 10, x: 0, y: 0, zx: p[0], zy: p[1], l: 0, m: zuf(1.1, 1.5) });
      naechste = t + (t < 25 ? zuf(.9, 1.9) : zuf(4, 7));
    }
    raketen = raketen.filter(function (r) {
      r.l += dt; var p = Math.min(1, r.l / r.m), e = 1 - (1 - p) * (1 - p); r.x = r.sx + (r.zx - r.sx) * e; r.y = r.sy + (r.zy - r.sy) * e;
      teil(r.x, r.y, zuf(-14, 14), zuf(20, 80), zuf(.3, .65), F.kern, 1.6, 30, 1, .07); if (p < 1) return true; knall(r.zx, r.zy); return false;
    });
    teile = teile.filter(function (p) { p.l += dt; var d = Math.exp(-p.z * dt); p.vx *= d; p.vy = p.vy * d + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.l < p.m && p.y < G; });
  }
  function mal() {
    c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = F.himmel[0]; c.fillRect(0, 0, W, H);
    // Das Raster gehoert zum Seitenkopf; weiter unten steht Text auf ruhigem Grund
    var da = 1 - Math.min(1, scrollY / (H * .5));
    if (da > 0) {
      c.globalAlpha = da; c.drawImage(boden, 0, 0, W, H);
      glanz.forEach(function (g) { // Widerschein der Raketen auf dem Boden
        c.save(); c.translate(g.x, H); c.scale(1, .3); var r = Math.min(W * .5, 420), v = c.createRadialGradient(0, 0, 0, 0, 0, r);
        v.addColorStop(0, g.f); v.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = v; c.globalAlpha = da * F.schein * (1 - g.l / 1.4); c.fillRect(-r, -r, 2 * r, r); c.restore();
      });
    }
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
    document.body.prepend(cv);
    var z = document.querySelector('#top .hero-trust'); if (z) { z.parentNode.style.position = 'relative'; z.parentNode.appendChild(jahr); }
    los(); farbleiste();
    addEventListener('resize', los); RUHIG.addEventListener('change', los);
    addEventListener('scroll', function () { lies(); if (RUHIG.matches) mal(); }, { passive: true });
    new MutationObserver(function () { teile = []; raketen = []; los(); farbleiste(); }).observe(wurzel, { attributes: true, attributeFilter: ['data-theme'] });
  }
  if (document.body) an(); else document.addEventListener('DOMContentLoaded', an);
})();
