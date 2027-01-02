// Neujahrsedition (neujahr.js): laeuft nur in der Saison, auf allen Startseiten, und haelt
// die Schrift auf dem neuen Himmel lesbar.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const js = fs.readFileSync(new URL('../neujahr.js', import.meta.url), 'utf8');

function starte(datum, search = '') {
  const wurzel = { dataset: { theme: 'hell' } };
  const el = () => ({ setAttribute() {}, getContext: () => ({}) });
  const D = class extends Date { constructor(...a) { a.length ? super(...a) : super(datum.getTime()); } };
  const stil = [];
  const document = { documentElement: wurzel, createElement: el, head: { appendChild: (e) => stil.push(e.textContent) }, addEventListener() {}, body: null };
  new Function('document', 'location', 'matchMedia', 'Date', js)(document, { search }, () => ({ matches: false }), D);
  return { an: 'neujahr' in wurzel.dataset, css: stil.join('') };
}

test('Saison: 29.12.2026 bis einschliesslich 06.01.2027, sonst tut die Datei nichts', () => {
  assert.equal(starte(new Date(2026, 11, 28, 23, 59)).an, false);
  assert.equal(starte(new Date(2026, 11, 29, 0, 0)).an, true);
  assert.equal(starte(new Date(2027, 0, 6, 23, 59)).an, true);
  assert.equal(starte(new Date(2027, 0, 7, 0, 0)).an, false);
  assert.equal(starte(new Date(2027, 11, 31)).css, '');
  assert.equal(starte(new Date(2027, 5, 1), '?neujahr=1').an, true);
});

test('jede Startseite bindet sie im Kopf ein, ohne defer', () => {
  for (const k of ['', 'en/', 'es/', 'fr/', 'zh/', 'nl/', 'pt/']) {
    const kopf = fs.readFileSync(new URL('../' + k + 'index.html', import.meta.url), 'utf8').split('</head>')[0];
    assert.ok(kopf.includes('<script src="/neujahr.js"></script>'), k || 'de');
  }
});

test('Schrift auf dem Himmel haelt 4,5:1', () => {
  const L = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  const k = (a, b) => { const [x, y] = [L(a), L(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
  const { css } = starte(new Date(2027, 0, 1));
  for (const [thema, start] of [['dunkel', js.indexOf('    dunkel: {')], ['hell', js.indexOf('    hell: {')]]) {
    const satz = js.slice(start, start + 200);
    const grund = [...satz.match(/himmel: \[(.*?)\]/)[1].matchAll(/#\w{6}/g)].map((m) => m[0]).concat(satz.match(/fern: '(#\w{6})'/)[1]);
    const block = css.match(new RegExp('\\[data-theme="' + thema + '"\\]\\{(--bg.*?)\\}'))[1];
    for (const name of ['dim', 'faint']) {
      const farbe = block.match(new RegExp('--' + name + ':(#\\w{6})'))[1];
      for (const g of grund) assert.ok(k(farbe, g) >= 4.5, `${thema} --${name} ${farbe} auf ${g}: ${k(farbe, g).toFixed(2)}`);
    }
  }
});
