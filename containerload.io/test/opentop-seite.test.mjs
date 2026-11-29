// Die Open-Top-Seiten (/en/guide/open-top-container-dimensions, /ratgeber/open-top-container-masse):
// "Was ist ein Open Top?" und -- englisch -- die Masse in Fuss und Zoll (29.11.26).
//
// Anlass: Search Console, 28 Tage bis 26.11.26 -- 268 Impressionen auf Open-Top-Anfragen, kein
// Klick ("open top container", "open top container dimensions" auf Position 36, "what is an open
// top container"). Die Seite nannte nur Zentimeter und erklaerte die Bauart nicht.
//
// Die Zentimeter haelt test/equipment-masse an PRESETS fest. Hier: was daraus GERECHNET ist
// (Fuss, Zoll, Pfund -- abgerundet, eine Grenze wird nie aufgerundet), und dass die Erklaerung
// der Bauart in beiden Sprachen und im FAQ-Schema steht. Die Erklaerung selbst ist nicht gerechnet.
//
// node --test test/opentop-seite.test.mjs
import fs from "node:fs";
import assert from "node:assert";
import test from "node:test";
import { fileURLToPath } from "node:url";
import path from "node:path";

const dir = path.dirname(fileURLToPath(import.meta.url));
const lies = (f) => fs.readFileSync(path.join(dir, "..", f), "utf8");
const L = lies("app.html").split("\n");
const a = L.findIndex((l) => l.includes("var PRESETS = {")), z = L.findIndex((l, i) => i > a && l.trim() === "};");
const { PRESETS } = new Function(L.slice(a, z + 1).join("\n") + "\nreturn { PRESETS };")();
const O20 = PRESETS["20' Open Top"], O40 = PRESETS["40' Open Top"];
const fuss = (cm) => { const i = Math.floor(cm / 2.54); return `${Math.floor(i / 12)}′ ${i % 12}″`; };
const lbAb = (kg) => (Math.floor(kg / 0.45359237 / 100) * 100).toLocaleString("en-US");
const EN = lies("en/guide/open-top-container-dimensions.html"), DE = lies("ratgeber/open-top-container-masse.html");

test("EN: Fuss, Zoll und Pfund sind aus den Massen des Rechners gerechnet und abgerundet", () => {
  const i = EN.indexOf('<p id="feet">');
  assert.ok(i > 0, "der Absatz vor der Fuss-Tabelle fehlt");
  const t = EN.indexOf('<div class="tabelle"><table>', i);
  const reihen = [...EN.slice(t, EN.indexOf("</table>", t)).matchAll(/<tr><td>([^<]+)<\/td><td class="num">([^<]+)<\/td><td class="num">([^<]+)<\/td><\/tr>/g)].map((m) => [m[1], m[2], m[3]]);
  const soll = (O) => [
    `${fuss(O.l)} × ${fuss(O.w)} × ${fuss(O.h)}`,
    `${fuss(O.roof.l)} × ${fuss(O.roof.w)}`,
    `${fuss(O.door.w)} × ${fuss(O.door.h)}`,
    `approx. ${lbAb(O.payload)} lb`,
  ];
  assert.deepStrictEqual(reihen.map((r) => r[0]), ["Inside L × W × H", "Roof opening L × W", "Door opening W × H", "Payload"]);
  assert.deepStrictEqual(reihen.map((r) => r[1]), soll(O20), "20' Open Top");
  assert.deepStrictEqual(reihen.map((r) => r[2]), soll(O40), "40' Open Top");
  // Abgerundet: kein Wert in Fuss/Zoll ist groesser als das Mass in cm, kein Pfund-Wert groesser als die Zuladung.
  for (const O of [O20, O40]) {
    for (const cm of [O.l, O.w, O.h, O.roof.l, O.roof.w, O.door.w, O.door.h]) assert.ok(Math.floor(cm / 2.54) * 2.54 <= cm);
    assert.ok(Math.floor(O.payload / 0.45359237 / 100) * 100 * 0.45359237 <= O.payload);
    // Die Dachoeffnung bleibt auch in Fuss kleiner als das Innenmass -- das ist die Aussage der Seite.
    assert.ok(O.roof.l < O.l && O.roof.w < O.w);
  }
  assert.ok(/rounded down — a limit is never rounded up/.test(EN));
  const desc = /<meta name="description" content="([^"]*)"/.exec(EN)[1];
  assert.ok(/in cm and feet/.test(desc) && desc.length >= 110 && desc.length <= 155, `Beschreibung (${desc.length})`);
  // Die deutsche Seite fuehrt keine Fuss-Tabelle.
  assert.ok(!DE.includes('id="feet"'));
});

test("beide Sprachen erklaeren die Bauart, und das FAQ-Schema beginnt mit dieser Frage", () => {
  for (const [k, s, h2, saetze, f] of [
    ["en", EN, '<h2 id="what">What is an open top container?</h2>', [/without a fixed roof/, /removable roof bows and a tarpaulin/, /header above the door swings out/, /loaded from above or stands taller than a door/], "What is an open top container?"],
    ["de", DE, '<h2 id="was">Was ist ein Open-Top-Container?</h2>', [/ohne festes Dach/, /herausnehmbare Dachspriegel und eine Plane/, /Querträger über der Tür ausschwenken/, /von oben geladen wird oder höher ist als eine Tür/], "Was ist ein Open-Top-Container?"],
  ]) {
    assert.ok(s.includes(h2), `${k}: der Abschnitt fehlt`);
    const abs = s.slice(s.indexOf(h2), s.indexOf("<h2", s.indexOf(h2) + 10)).replace(/<[^>]+>/g, "");
    for (const re of saetze) assert.ok(re.test(abs), `${k}: ${re} fehlt`);
    const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(s)[1]);
    assert.strictEqual(ld.mainEntity.length, 4, `${k}: vier Fragen`);
    assert.strictEqual(ld.mainEntity[0].name, f, `${k}: die erste Frage`);
    assert.ok(/roof bows|Dachspriegel/.test(ld.mainEntity[0].acceptedAnswer.text));
    // Die Masstabelle steht weiter VOR der Erklaerung: gesucht werden zuerst die Masse.
    assert.ok(s.indexOf('<div class="tabelle"><table>') < s.indexOf(h2), `${k}: die Masse stehen nicht mehr oben`);
    assert.strictEqual((s.match(/<h1>/g) || []).length, 1);
  }
});
