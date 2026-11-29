// Der Vergleich nach Palettenmass auf den englischen Paletten-Seiten
// (/en/guide/pallets-20ft-container, /en/guide/pallets-40ft-container), 29.11.26.
//
// Anlass: Search Console, 28 Tage bis 26.11.26 -- die beiden Seiten haben zusammen 1.282
// Impressionen und 1 Klick (Position 28,5 und 58). Die Anfragen sind allgemein ("how many pallets
// fit in a 40ft container"), und mehr als die Haelfte der englischen Impressionen kommt aus
// Laendern, in denen "pallet" nicht 48 x 40 Zoll heisst. Die Seiten beantworteten nur die US-Palette.
//
// Was hier festgehalten wird:
//   1. JEDE ZAHL DER TABELLE KOMMT AUS DEM PACKER (makeFloorPacker, Containermasse aus PRESETS).
//   2. Die Spalte "40ft / 40ft HC" ist nur ehrlich, solange beide denselben Boden haben.
//   3. Antwort, Titel, Beschreibung und FAQ-Schema nennen dieselben Zahlen wie die Tabelle.
//   4. Jede verlinkte Zeile fuehrt auf die Seite DIESES Palettenmasses.
// Nicht gerechnet ist allein, wo welches Mass ueblich ist (Nordamerika, Europa, Grossbritannien ...).
//
// node --test test/paletten-vergleich-en.test.mjs
import fs from "node:fs";
import assert from "node:assert";
import test from "node:test";
import { fileURLToPath } from "node:url";
import path from "node:path";

const dir = path.dirname(fileURLToPath(import.meta.url));
const lies = (f) => fs.readFileSync(path.join(dir, "..", f), "utf8");
const L = lies("app.html").split("\n");
const pa = L.findIndex((l) => l.includes("var PRESETS = {")), pz = L.findIndex((l, i) => i > pa && l.trim() === "};");
const ps = L.findIndex((l) => l.includes("function makeFloorPacker"));
const pe = L.findIndex((l, i) => i > ps && l.trim() === "}" && L[i - 1].includes("return { placed, perType"));
const { makeFloorPacker, PRESETS } = new Function('var num=(v,d=0)=>Number.isFinite(+v)&&v!==""?+v:d;\n' + L.slice(pa, pz + 1).join("\n") + "\n" + L.slice(ps, pe + 1).join("\n") + "\nreturn { makeFloorPacker, PRESETS };")();
const stell = (cont, [l, w]) => makeFloorPacker(l, w, true)(PRESETS[cont].l, PRESETS[cont].w).count;

// Zeile der Tabelle -> Mass in cm (48 x 40 Zoll genau, wie der Rechner Zoll liest) und Zielseite.
const ZEILEN = [
  { re: /^48 × 40 in/, mass: [121.92, 101.6], ziel: null },
  { re: /^Euro pallet 1200 × 800 mm/, mass: [120, 80], ziel: (fuss) => `/en/guide/euro-pallets-${fuss}ft-container` },
  { re: /^1200 × 1000 mm/, mass: [120, 100], ziel: () => "/en/guide/industrial-pallets-container" },
  { re: /^1100 × 1100 mm/, mass: [110, 110], ziel: () => "/en/guide/pallets-1100x1100-container" },
];
const SEITEN = [[20, "en/guide/pallets-20ft-container.html", "20' GP"], [40, "en/guide/pallets-40ft-container.html", "40' GP"]];
const text = (s) => s.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
const tabelle = (s) => {
  const i = s.indexOf('<h2 id="sizes">');
  assert.ok(i > 0, "der Abschnitt #sizes fehlt");
  const t = s.indexOf('<div class="tabelle"><table>', i);
  assert.ok(t > i && !s.slice(i + 10, t).includes("<h2"), "nach #sizes folgt keine Tabelle");
  const kopf = [...s.slice(t, s.indexOf("</thead>", t)).matchAll(/<th>([^<]+)<\/th>/g)].map((m) => m[1]);
  const reihen = [...s.slice(t, s.indexOf("</table>", t)).matchAll(/<tr><td>(.*?)<\/td><td class="num">(\d+)<\/td><td class="num">(\d+)<\/td><td class="num">(\d+)<\/td><\/tr>/g)]
    .map((m) => ({ roh: m[1], name: text(m[1]), href: (/href="([^"]+)"/.exec(m[1]) || [])[1] || null, zahlen: [+m[2], +m[3], +m[4]] }));
  return { kopf, reihen };
};

test("jede Zahl der Vergleichstabelle kommt aus dem Packer, auf beiden Seiten dieselbe Tabelle", () => {
  let erste = null;
  for (const [fuss, f] of SEITEN) {
    const { kopf, reihen } = tabelle(lies(f));
    assert.deepStrictEqual(kopf, ["Pallet", "20ft", "40ft / 40ft HC", "45ft HC"], `${f}: Kopf der Tabelle`);
    assert.strictEqual(reihen.length, ZEILEN.length, `${f}: ${reihen.length} Zeilen`);
    reihen.forEach((r, i) => {
      const z = ZEILEN[i];
      assert.ok(z.re.test(r.name), `${f}: Zeile ${i + 1} heisst "${r.name}"`);
      assert.deepStrictEqual(r.zahlen, [stell("20' GP", z.mass), stell("40' GP", z.mass), stell("45' HC", z.mass)], `${f}: ${r.name} -- der Packer rechnet anders`);
      // Die gemeinsame Spalte gilt nur, solange Standard und High Cube denselben Boden haben.
      assert.strictEqual(stell("40' HC", z.mass), stell("40' GP", z.mass), `${r.name}: 40' GP und 40' HC haben nicht mehr dieselbe Stellzahl -- die Spalte "40ft / 40ft HC" stimmt nicht`);
      assert.strictEqual(r.href, z.ziel ? z.ziel(fuss) : null, `${f}: ${r.name} verlinkt ${r.href}`);
      if (r.href) assert.ok(fs.existsSync(path.join(dir, "..", r.href + ".html")), `${f}: ${r.href} gibt es nicht`);
    });
    const zahlen = JSON.stringify(reihen.map((r) => r.zahlen));
    if (erste === null) erste = zahlen; else assert.strictEqual(zahlen, erste, "die beiden Seiten zeigen verschiedene Tabellen");
    assert.strictEqual(PRESETS["40' GP"].l, PRESETS["40' HC"].l); assert.strictEqual(PRESETS["40' GP"].w, PRESETS["40' HC"].w);
    assert.ok(/A 40ft high cube has the same floor as a 40ft standard/.test(lies(f)), `${f}: der Satz zum gleichen Boden fehlt`);
  }
});

test("die verlinkten Seiten nennen fuer ihr Mass dieselbe Zahl wie die Tabelle", () => {
  // Sonst widerspraeche die Tabelle der Seite, auf die sie fuehrt.
  const { reihen } = tabelle(lies(SEITEN[1][1]));
  const spalte = { 20: 0, 40: 1 };
  for (const [fuss] of SEITEN) {
    for (const [i, z] of ZEILEN.entries()) {
      if (!z.ziel) continue;
      const ziel = text(lies(z.ziel(fuss).slice(1) + ".html"));
      const n = reihen[i].zahlen[spalte[fuss]];
      assert.ok(new RegExp(`\\b${n}\\b`).test(ziel), `${z.ziel(fuss)}: nennt die ${n} der Tabelle (${fuss}ft) nicht`);
    }
  }
});

test("Antwort, Titel, Beschreibung und FAQ nennen die Zahlen der Tabelle", () => {
  for (const [fuss, f, cont] of SEITEN) {
    const s = lies(f);
    const us = stell(cont, ZEILEN[0].mass), euro = stell(cont, ZEILEN[1].mass), ind = stell(cont, ZEILEN[2].mass), t11 = stell(cont, ZEILEN[3].mass);
    const antwort = text(/<div class="answer">([\s\S]*?)<\/div>/.exec(s)[1]);
    assert.ok(new RegExp(`\\b${us} standard US pallets`).test(antwort), `${f}: die Antwort nennt ${us} US-Paletten nicht`);
    assert.ok(new RegExp(fuss === 40 ? `takes ${euro}; pallets of 1200 × 1000 mm: ${ind}\\b` : `Euro pallets: ${euro}; pallets of 1200 × 1000 mm: ${ind}\\b`).test(antwort), `${f}: Euro ${euro} / 1200 × 1000 ${ind} in der Antwort (${antwort})`);
    assert.ok(/href="#sizes"/.test(/<div class="answer">([\s\S]*?)<\/div>/.exec(s)[1]), `${f}: die Antwort fuehrt nicht zum Vergleich`);
    const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(s)[1]);
    const e = ld.mainEntity.find((q) => q.name === `How many euro pallets fit in a ${fuss}ft container?`);
    assert.ok(e, `${f}: die FAQ-Frage zu Europaletten fehlt`);
    const a = e.acceptedAnswer.text;
    assert.ok(a.startsWith(`${euro} euro pallets (1200 × 800 mm) per tier`) && a.includes(`Pallets of 1200 × 1000 mm: ${ind}.`) && a.includes(`Pallets of 1100 × 1100 mm: ${t11}.`), `${f}: FAQ (${a})`);
    const titel = /<title>(.*?)<\/title>/.exec(s)[1], desc = /<meta name="description" content="([^"]*)"/.exec(s)[1];
    if (fuss === 40) {
      assert.strictEqual(titel, `How many pallets fit in a 40ft container? ${us}, ${ind} or ${euro}`);
      assert.ok(desc.includes(`${us} standard 48×40 in pallets per tier, ${ind} at 1200×1000 mm or ${euro} euro pallets`), `40ft: Beschreibung (${desc})`);
    } else assert.ok(new RegExp(`\\b${us}\\b`).test(titel), `20ft: der Titel nennt ${us} nicht`);
    assert.ok(titel.length <= 60 && desc.length >= 110 && desc.length <= 155, `${f}: Titel ${titel.length} / Beschreibung ${desc.length}`);
    // Der Hinweis unten gilt jetzt fuer alle genannten Masse.
    assert.ok(/reference values for the pallet sizes named, without overhang/.test(s), `${f}: der Hinweis nennt noch nur die US-Palette`);
  }
});
