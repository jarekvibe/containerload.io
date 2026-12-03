// Die Chemiepaletten CP1 bis CP9 im Container (/ratgeber/cp-paletten-container,
// /en/guide/cp-pallets-container), 03.12.26.
//
// Anlass: Google schlug unter "wie viele paletten passen in einen 20 fuss container" die Frage
// "wie viele cp3 Paletten passen in einen 20 Fuss Container" vor -- die Zahl stand nur in der
// Stellplaetze-Tabelle, eine eigene Seite gab es nicht.
//
// ZWEI ARTEN VON ZAHLEN:
//   NACHGESCHLAGEN: die Masse der neun CP-Paletten (Websuche 03.12.26: EPAL-Datenblaetter CP2, CP3,
//     CP4, CP5, CP7, CP8, CP9; Pallit-Wiki fuer die ganze Reihe; gelesen wurden die Auszuege der
//     Suche). Wer ein Mass aendert, braucht eine Quelle -- sie stehen hier fest.
//     NICHT uebernommen: Leergewichte und Tragfaehigkeiten (die Quellen widersprachen sich) und
//     Hoehen (fuer CP8/CP9 nicht eindeutig) -- die Seite nennt keine.
//   GERECHNET: jede Stellzahl (makeFloorPacker, Containermasse aus PRESETS) und jede Rechnung im
//     Text (Reihen, Restlaengen, kg je Palette).
// Was test/wissen-zahlen fuer jede Passt-rein-Seite prueft (CP3-Zahlen, Knopf-Menge, Draufsicht,
// Netz), steht dort; hier die ganze Tabelle, die Saetze darunter, das FAQ und der Knopf.
//
// node --test test/cp-paletten.test.mjs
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
const stell = (cont, [a, b], drehen = true) => makeFloorPacker(a, b, drehen)(PRESETS[cont].l, PRESETS[cont].w).count;

// Nachgeschlagen -- siehe Kopf. Mass in mm so, wie EPAL es schreibt.
const EPAL = { CP1: [1200, 1000], CP2: [800, 1200], CP3: [1140, 1140], CP4: [1100, 1300], CP5: [760, 1140],
  CP6: [1200, 1000], CP7: [1300, 1100], CP8: [1140, 1140], CP9: [1140, 1140] };
const SEITEN = { de: "ratgeber/cp-paletten-container.html", en: "en/guide/cp-pallets-container.html" };
const html = { de: lies(SEITEN.de), en: lies(SEITEN.en) };
const artikel = (k) => html[k].slice(html[k].indexOf('<article class="wrap">'), html[k].indexOf("</article>"));
const text = (s) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const fmt = (n, k) => n.toLocaleString(k === "de" ? "de-DE" : "en-US");
const ld = (k) => JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html[k])[1]);
const cm = (mm) => mm.map((v) => v / 10);

test("die Tabelle: neun CP-Paletten, Mass nach EPAL, jede Stellzahl aus dem Packer", () => {
  // Die gemeinsame Spalte "40' / 40' HC" gilt nur, solange beide denselben Boden haben.
  assert.deepStrictEqual([PRESETS["40' GP"].l, PRESETS["40' GP"].w], [PRESETS["40' HC"].l, PRESETS["40' HC"].w]);
  for (const k of ["de", "en"]) {
    const s = artikel(k), anker = k === "de" ? '<h2 id="tabelle">' : '<h2 id="table">';
    const i = s.indexOf(anker);
    assert.ok(i > 0, `${k}: der Anker der Tabelle fehlt`);
    const t = s.indexOf('<div class="tabelle"><table>', i);
    assert.ok(t > i && !s.slice(i + 10, t).includes("<h2"), `${k}: nach dem Anker folgt keine Tabelle`);
    const reihen = [...s.slice(t, s.indexOf("</table>", t)).matchAll(/<tr><td>(CP\d)<\/td><td class="num">(\d+) × (\d+)<\/td><td class="num">(\d+)<\/td><td class="num">(\d+)<\/td><td class="num">(\d+)<\/td><\/tr>/g)];
    assert.deepStrictEqual(reihen.map((r) => r[1]), Object.keys(EPAL), `${k}: CP1 bis CP9 in dieser Reihenfolge`);
    for (const r of reihen) {
      const mm = [+r[2], +r[3]];
      assert.deepStrictEqual(mm, EPAL[r[1]], `${k} ${r[1]}: Mass`);
      const f = cm(mm);
      assert.strictEqual(+r[4], stell("20' GP", f), `${k} ${r[1]}: 20'`);
      assert.strictEqual(+r[5], stell("40' GP", f), `${k} ${r[1]}: 40'`);
      assert.strictEqual(+r[5], stell("40' HC", f), `${k} ${r[1]}: 40' HC`);
      assert.strictEqual(+r[6], stell("45' HC", f), `${k} ${r[1]}: 45' HC`);
    }
  }
});

test("die Saetze unter der Tabelle sind gerechnet", () => {
  const C20 = PRESETS["20' GP"], C40 = PRESETS["40' GP"], C45 = PRESETS["45' HC"];
  const cp3 = [114, 114], cp5 = [114, 76], cp4 = [130, 110];
  // CP3: zwei nebeneinander, fuenf Reihen, die elfte fehlt im 40', elf Reihen im 45'
  assert.ok(2 * 114 <= C20.w && 3 * 114 > C20.w && 5 * 114 <= C20.l && 6 * 114 > C20.l);
  assert.strictEqual(stell("20' GP", cp3), 10); assert.strictEqual(stell("20' GP", cp3, false), 10);
  assert.strictEqual(11 * 114 - C40.l, 51); assert.ok(11 * 114 <= C45.l && 12 * 114 > C45.l);
  // gegen die 1100er-Palette: im 20' und 40' gleich, im 45' zwei weniger
  assert.strictEqual(stell("20' GP", [110, 110]), stell("20' GP", cp3));
  assert.strictEqual(stell("40' GP", [110, 110]), stell("40' GP", cp3));
  assert.strictEqual(stell("45' HC", [110, 110]) - stell("45' HC", cp3), 2);
  // CP5: drei nebeneinander, 15 / 31 (30) / 35 (33)
  assert.ok(3 * 76 <= C20.w && 4 * 76 > C20.w);
  assert.deepStrictEqual([stell("20' GP", cp5), stell("40' GP", cp5), stell("40' GP", cp5, false), stell("45' HC", cp5), stell("45' HC", cp5, false)], [15, 31, 30, 35, 33]);
  // CP4/CP7: zwei nebeneinander mit der kurzen Seite quer, gedreht nur eine -- Drehen hilft nicht
  assert.ok(2 * 110 <= C20.w && 2 * 130 > C20.w);
  for (const c of ["20' GP", "40' GP", "45' HC"]) assert.strictEqual(stell(c, cp4), stell(c, cp4, false), `CP4 ${c}: Drehen hilft doch`);
  assert.deepStrictEqual([4 * 130, 9 * 130], [520, 1170]);
  // Gewicht: aus der Zuladung des 40' GP
  assert.deepStrictEqual([C40.payload / 20, C40.payload / 40], [1330, 665]);
  for (const k of ["de", "en"]) {
    const t = text(artikel(k)), n = (v) => fmt(v, k);
    for (const muss of [`228 von 235 cm`, `570 cm`, `${n(1254)} cm`, `51 cm`, `(22 statt 24)`, `15`, `31`, `30`, `35 (ohne Drehen 33)`, `520 cm`, `(${n(1170)} cm)`, `${n(26600)} kg`, `${n(1330)} kg`, `665 kg`]
      .map((x) => k === "en" ? x.replace("von", "of").replace("statt", "instead of").replace("(ohne Drehen 33)", "(33 without turning)") : x)) {
      assert.ok(t.includes(muss), `${k}: "${muss}" fehlt`);
    }
  }
});

test("FAQ und Antwort nennen dieselben Zahlen; die Masse im FAQ sind die der Tabelle", () => {
  for (const k of ["de", "en"]) {
    const q = ld(k).mainEntity;
    assert.strictEqual(q.length, 4, `${k}: vier Fragen`);
    assert.ok(/CP3/.test(q[0].name) && /20/.test(q[0].name) && q[0].acceptedAnswer.text.startsWith("10 "), `${k}: erste Frage CP3 im 20'`);
    assert.ok(/CP3/.test(q[1].name) && /40/.test(q[1].name) && q[1].acceptedAnswer.text.startsWith("20 "), `${k}: zweite Frage CP3 im 40'`);
    assert.ok(q[1].acceptedAnswer.text.includes(`${fmt(1254, k)} `) && q[1].acceptedAnswer.text.includes("22"), `${k}: 40'-Antwort`);
    for (const [cp, [a, b]] of Object.entries(EPAL)) {
      if (cp === "CP8" || cp === "CP9") continue;   // im FAQ zusammengefasst: "CP8 und CP9 1140 × 1140"
      assert.ok(q[2].acceptedAnswer.text.includes(`${cp} ${a} × ${b}`), `${k}: Mass von ${cp} im FAQ`);
    }
    assert.ok(/CP8 (und|and) CP9 1140 × 1140/.test(q[2].acceptedAnswer.text));
    const a3 = q[3].acceptedAnswer.text;
    for (const z of [stell("20' GP", [120, 100]), stell("40' GP", [120, 100]), stell("20' GP", [120, 80]), stell("40' GP", [120, 80])])
      assert.ok(new RegExp(`\\b${z}\\b`).test(a3), `${k}: ${z} fehlt in der CP1/CP2-Antwort`);
    const lead = text(artikel(k).slice(artikel(k).indexOf('<div class="answer">'), artikel(k).indexOf("</div>", artikel(k).indexOf('<div class="answer">'))));
    for (const z of [10, 20, 22]) assert.ok(new RegExp(`\\b${z}\\b`).test(lead), `${k}: ${z} fehlt in der Antwort oben`);
    // Die Beschreibung nennt die Antwort, der Titel ist die Frage (siehe snippet-schnitt)
    const d = /<meta name="description" content="([^"]*)"/.exec(html[k])[1];
    assert.ok(d.startsWith("CP3: 10 ") && /\b20\b/.test(d), `${k}: Beschreibung ${d}`);
  }
});

test("der Knopf laedt durch den echten Parser genau die Ladung, die er verspricht", () => {
  const von = L.findIndex((l) => l.includes("var PALLET_PRESETS = ["));
  const bis = L.findIndex((l, i) => i > von && l.includes("var hexA"));
  const { parseCargoText } = new Function(L.slice(von, bis).join("\n") + "\nreturn { parseCargoText };")();
  for (const k of ["de", "en"]) {
    const links = [...html[k].matchAll(/href="(\/app\?[^"]*q=[^"]*)"/g)].map((m) => m[1]);
    assert.ok(links.length >= 2, `${k}: Knopf oben und unten`);
    for (const l of links) {
      const q = new URLSearchParams(l.split("?")[1]);
      if (k === "en") assert.strictEqual(q.get("lang"), "en");
      assert.ok(!q.get("cont"), `${k}: der Knopf zeigt den 20' -- ohne Vorwahl`);
      const rows = parseCargoText(q.get("q"));
      assert.strictEqual(rows.length, 1, `${k}: genau eine Position`);
      const r = rows[0];
      assert.deepStrictEqual([r.qty, r.l, r.w, r.h, r.weight], [10, 114, 114, 120, 800], `${k}: ${q.get("q")}`);
      // 120 cm hoch: zwei Lagen gehen im 20' GP nicht (239 cm) -- die 10 stehen auf dem Boden
      assert.ok(2 * r.h > PRESETS["20' GP"].h);
    }
    // ... und der Satz darunter sagt genau das
    assert.ok(/10 CP3[- ](Paletten|pallets) \(1140 × 1140, 120 cm (hoch|high), 800 kg\)/.test(text(artikel(k))), `${k}: der Satz unter dem Knopf`);
  }
});

test("Ehrlichkeit: keine Gewichte oder Tragfaehigkeiten der Paletten, Gefahrgut-Hinweis, Netz", () => {
  for (const k of ["de", "en"]) {
    const t = text(artikel(k));
    assert.ok(!/Leergewicht|Tragfähigkeit|tare weight|load capacity/i.test(t), `${k}: nennt nicht bestaetigte Palettendaten`);
    assert.ok(/EPAL/.test(t) && /Gefahrgut|dangerous goods/.test(t), `${k}: Quelle oder Gefahrgut-Hinweis fehlt`);
    assert.ok(!html[k].includes("#0A2B46"), `${k}: alte Marke`);
  }
  assert.ok(html.en.includes('content="https://containerload.io/og-en.png"') && html.de.includes('content="https://containerload.io/og.png"'));
  // verlinkt von den Seiten, die dasselbe Thema anreissen
  assert.ok(lies("ratgeber/stellplaetze-container.html").includes('href="/ratgeber/cp-paletten-container"'));
  assert.ok(lies("ratgeber/industriepaletten-container.html").includes('href="/ratgeber/cp-paletten-container"'));
  assert.ok(lies("en/guide/container-floor-positions.html").includes('href="/en/guide/cp-pallets-container"'));
  assert.ok(lies("en/guide/industrial-pallets-container.html").includes('href="/en/guide/cp-pallets-container"'));
});
