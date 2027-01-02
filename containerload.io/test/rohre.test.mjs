// Rohre buendeln (02.01.27). Anlass: eine echte Anfrage ueber das Feedback-Formular -- jemand
// mit verzinkten Rohren wusste nicht, was er in einen Rechner fuer Kisten eintragen soll.
// Hier: die Rechnung (rohrBuendel), dass unterwegs kein Rohr verloren geht, die Geometrie der
// Buendel, die Stahl-Formel, die Fehlerfaelle, der Weg in die Ladung und die Texte.
//
// node --test test/rohre.test.mjs
import fs from "node:fs";
import assert from "node:assert";
import test from "node:test";
import { fileURLToPath } from "node:url";
import path from "node:path";

const dir = path.dirname(fileURLToPath(import.meta.url));
const app = fs.readFileSync(path.join(dir, "..", "app.html"), "utf8");
const L = app.split("\n");
const von = L.findIndex((l) => l.startsWith("  var STAHL_KGM"));
const bis = L.findIndex((l, i) => i > von && l.startsWith("  var CARTON_DEFAULT"));
assert.ok(von > 0 && bis > von, "Rechnung nicht gefunden");
const { rohrBuendel, STAHL_KGM, ROHR_DEFAULT, ROHR_WAND_M, rohrWandUeblich } = new Function(
  `var num=(v,d=0)=>Number.isFinite(+v)&&v!==""?+v:d;\n${L.slice(von, bis).join("\n")}\nreturn { rohrBuendel, STAHL_KGM, ROHR_DEFAULT, ROHR_WAND_M, rohrWandUeblich };`
)();
const { packCargo, PRESETS } = await import("../../netlify/functions/lib/rechenkern.mjs");

const E = (x) => ({ ...ROHR_DEFAULT, ...x });
const summe = (r) => r.buendel.reduce((s, b) => s + b.n * b.qty, 0);

test("die Stahl-Formel: kg/m = (D - s) * s * pi * 7,85 / 1000", () => {
  assert.ok(Math.abs(STAHL_KGM - Math.PI * 7.85 / 1000) < 1e-6, "die Konstante ist nicht pi * Dichte von Stahl");
  const r = rohrBuendel(E({ od: "60.3", wt: "3.6", kgm: "" }));
  assert.ok(Math.abs(r.kgm - (60.3 - 3.6) * 3.6 * STAHL_KGM) < 1e-9);
  assert.strictEqual(r.kgmGerechnet, true);
  // Ein eingetragenes Gewicht schlaegt die Rechnung.
  const r2 = rohrBuendel(E({ kgm: "5.1" }));
  assert.strictEqual(r2.kgm, 5.1);
  assert.strictEqual(r2.kgmGerechnet, false);
  assert.ok(Math.abs(r2.kgRohr - 5.1 * 6) < 1e-9, "Gewicht je Rohr = kg/m * Laenge");
});

test("Komma und Punkt zaehlen gleich -- \"60,3\" ist kein Null-Rohr", () => {
  const a = rohrBuendel(E({ od: "60,3", wt: "2,9", len: "5,8", kgGes: "1.5" }));
  const b = rohrBuendel(E({ od: "60.3", wt: "2.9", len: "5.8", kgGes: "1,5" }));
  assert.ok(a.ok, a.fehler);
  assert.deepStrictEqual(a.buendel, b.buendel);
  assert.strictEqual(a.L, 580);
  assert.ok(app.includes("for (const [k, v] of Object.entries(ROHR_DEFAULT)) vor[k] = typeof v === \"number\" ? dimDE(v) : v;"),
    "die Voreinstellung steht nicht im Zahlenformat der Oberflaeche");
  assert.ok(app.includes("const od = dimDE(rohrZahl(e.od)), len = dimDE(rohrZahl(e.len));"), "der Name liest das Komma nicht");
});

test("ohne Gewicht schaetzt der Dialog -- uebliche Wandstaerke nach EN 10255, mittlere Reihe", () => {
  // Nachgeschlagen (siehe Kommentar in app.html), hier Zahl fuer Zahl festgehalten.
  assert.deepStrictEqual(ROHR_WAND_M, [[21.3, 2.6], [26.9, 2.6], [33.7, 3.2], [42.4, 3.2], [48.3, 3.2], [60.3, 3.6], [76.1, 3.6], [88.9, 4.0], [114.3, 4.5], [139.7, 5.0], [165.1, 5.0]]);
  for (const [od, wand] of ROHR_WAND_M) assert.ok(Math.abs(rohrWandUeblich(od) - wand) < 1e-9, `${od} mm: ${rohrWandUeblich(od)} statt ${wand}`);
  // Dazwischen linear, ausserhalb kein Richtwert.
  assert.ok(Math.abs(rohrWandUeblich(54.3) - 3.4) < 1e-9, "zwischen 48,3 (3,2) und 60,3 (3,6)");
  assert.strictEqual(rohrWandUeblich(12), 0);
  assert.strictEqual(rohrWandUeblich(219.1), 0, "die Norm endet bei DN150");
  // 60,3 mm ohne Angabe: 3,6 mm Wand, rund 5,03 kg/m -- so steht es im Datenblatt (TPMC).
  const r = rohrBuendel(E({}));
  assert.strictEqual(r.gewichtQuelle, "schaetzung");
  assert.ok(Math.abs(r.wandUeblich - 3.6) < 1e-9);
  assert.ok(Math.abs(r.kgm - 5.03) < 0.01, `${r.kgm} kg/m`);
  assert.ok(r.ok, "ohne Gewichtsangabe wird trotzdem gerechnet");
});

test("Rangfolge des Gewichts: alle Rohre > kg/m > Wandstaerke > Schaetzung", () => {
  const ges = rohrBuendel(E({ kgGes: "12000", kgm: "9", wt: "5", qty: "500" }));
  assert.strictEqual(ges.gewichtQuelle, "gesamt");
  assert.ok(Math.abs(ges.kgRohr - 24) < 1e-9, "12.000 kg auf 500 Rohre = 24 kg je Rohr");
  assert.ok(Math.abs(ges.kg - 12000) < 1e-6);
  // Tausenderzeichen im Gesamtgewicht: "12.000" ist zwoelftausend, nicht zwoelf.
  for (const v of ["12000", "12.000", "12,000", "12 000"]) assert.ok(Math.abs(rohrBuendel(E({ kgGes: v, qty: "500" })).kg - 12000) < 1e-6, v);
  assert.ok(Math.abs(rohrBuendel(E({ kgGes: "12,5", qty: "1" })).kg - 12.5) < 1e-9, "12,5 bleibt zwoelfeinhalb");
  assert.strictEqual(rohrBuendel(E({ kgm: "9", wt: "5" })).gewichtQuelle, "kgm");
  assert.strictEqual(rohrBuendel(E({ wt: "5" })).gewichtQuelle, "wand");
  assert.strictEqual(rohrBuendel(E({})).gewichtQuelle, "schaetzung");
  assert.ok(app.includes('erg.gewichtQuelle === "schaetzung" ? " \\xB7 " + T.rohrGeschaetzt : ""'), "die Summe sagt nicht, dass das Gewicht geschaetzt ist");
});

test("die Voreinstellung: 500 Rohre, 7 x 7 versetzt -- 46 je Buendel, 10 volle und ein Restbuendel", () => {
  const r = rohrBuendel(E({}));
  assert.ok(r.ok);
  assert.strictEqual(r.proBuendel, 4 * 7 + 3 * 6, "versetzt: abwechselnd 7 und 6 Rohre je Lage");
  assert.strictEqual(r.volle, 10);
  assert.strictEqual(r.rest, 40);
  assert.strictEqual(r.buendel.length, 2);
  assert.deepStrictEqual(r.buendel.map((b) => [b.n, b.qty]), [[46, 10], [40, 1]]);
  assert.strictEqual(summe(r), 500);
});

test("Geometrie: Breite n * D, Hoehe gerade m * D, versetzt D + (m - 1) * D * sqrt(3) / 2 -- nie kleiner als echt", () => {
  for (const [od, reihe, lagen, versetzt] of [[60.3, 7, 7, true], [60.3, 7, 7, false], [33.7, 10, 9, true], [114.3, 4, 3, true], [48.3, 1, 5, true], [21.3, 19, 12, false]]) {
    const r = rohrBuendel(E({ od: String(od), reihe: String(reihe), lagen: String(lagen), versetzt, qty: "5000" }));
    const b = r.buendel[0], D = od / 10;
    const v = versetzt && reihe > 1;
    const hoehe = v ? D + (lagen - 1) * D * Math.sqrt(3) / 2 : lagen * D;
    assert.ok(b.w >= reihe * D - 1e-9 && b.w - reihe * D < 0.1 + 1e-9, `Breite ${b.w} fuer ${reihe} x ${D}`);
    assert.ok(b.h >= hoehe - 1e-9 && b.h - hoehe < 0.1 + 1e-9, `Hoehe ${b.h} statt ${hoehe}`);
    assert.strictEqual(b.l, 600, "die Laenge ist das Rohr");
    const pro = v ? Math.ceil(lagen / 2) * reihe + Math.floor(lagen / 2) * (reihe - 1) : reihe * lagen;
    assert.strictEqual(r.proBuendel, pro);
    if (v) assert.ok(b.h < lagen * D, "versetzt ist das Buendel niedriger als gerade");
  }
});

test("kein Rohr geht verloren -- ueber 300 Zufallsfaelle", () => {
  let seed = 11;
  const zz = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const ganz = (a, b) => a + Math.floor(zz() * (b - a + 1));
  for (let k = 0; k < 300; k++) {
    const od = ganz(100, 2200) / 10;
    // Die Wand bleibt unter dem halben Durchmesser -- sonst ist es kein Rohr (eigener Test unten).
    const e = E({ od: String(od), wt: String(Math.min(ganz(15, 80) / 10, Math.floor(od * 4) / 10)), len: String(ganz(10, 120) / 10), qty: String(ganz(1, 3000)), reihe: String(ganz(1, 15)), lagen: String(ganz(1, 15)), versetzt: zz() < 0.6, mode: zz() < 0.15 ? "lose" : "buendel" });
    const r = rohrBuendel(e);
    assert.ok(r.ok, `Fall ${k}: ${r.fehler}`);
    assert.strictEqual(summe(r), Number(e.qty), `Fall ${k}: ${summe(r)} statt ${e.qty} Rohre`);
    const kg = r.buendel.reduce((s, b) => s + b.weight * b.qty, 0);
    assert.ok(Math.abs(kg - r.kg) <= r.buendel.length * 0.06 * Math.max(1, ...r.buendel.map((b) => b.qty)), `Fall ${k}: Gewicht ${kg} statt ${r.kg}`);
    for (const b of r.buendel) assert.ok(b.l > 0 && b.w > 0 && b.h > 0 && b.qty >= 1 && b.n >= 1, `Fall ${k}: leeres Buendel`);
    // Das Restbuendel ist nie groesser als ein volles.
    if (r.buendel.length === 2) assert.ok(r.buendel[1].n < r.buendel[0].n && r.buendel[1].h <= r.buendel[0].h + 1e-9 && r.buendel[1].w <= r.buendel[0].w + 1e-9, `Fall ${k}: Restbuendel zu gross`);
  }
});

test("das Restbuendel wird von unten gefuellt", () => {
  // 7 x 7 versetzt, 3 Rohre uebrig: eine halbe Lage, 3 Rohre breit, eine Rohrhoehe.
  const r = rohrBuendel(E({ qty: String(46 + 3) }));
  const rest = r.buendel[1];
  assert.deepStrictEqual([rest.n, rest.lagen], [3, 1]);
  assert.ok(Math.abs(rest.w - Math.ceil(3 * 6.03 * 10 - 1e-9) / 10) < 1e-9);
  // 10 uebrig: erste Lage voll (7), zweite Lage 3 -- zwei Lagen, volle Breite.
  const r2 = rohrBuendel(E({ qty: String(46 + 10) }));
  assert.deepStrictEqual([r2.buendel[1].n, r2.buendel[1].lagen], [10, 2]);
  assert.strictEqual(r2.buendel[1].w, r2.buendel[0].w);
  // Weniger Rohre als ein Buendel: nur ein Restbuendel.
  const r3 = rohrBuendel(E({ qty: "20" }));
  assert.deepStrictEqual(r3.buendel.map((b) => [b.n, b.qty]), [[20, 1]]);
});

test("lose Rohre: je Rohr ein Packstueck Laenge x D x D", () => {
  const r = rohrBuendel(E({ mode: "lose", qty: "120" }));
  assert.ok(r.ok);
  assert.deepStrictEqual(r.buendel.map((b) => [b.n, b.qty, b.l, b.w, b.h]), [[1, 120, 600, 6.1, 6.1]]);
  assert.ok(Math.abs(r.buendel[0].weight - Math.round(r.kgRohr * 100) / 100) < 1e-9);
});

test("fehlende Angaben werden genannt, nicht stillschweigend geraten", () => {
  assert.strictEqual(rohrBuendel(E({ od: "" })).fehler, "od");
  assert.strictEqual(rohrBuendel(E({ len: "0" })).fehler, "len");
  assert.strictEqual(rohrBuendel(E({ qty: "" })).fehler, "qty");
  assert.strictEqual(rohrBuendel(E({ reihe: "" })).fehler, "buendel");
  assert.strictEqual(rohrBuendel(E({ od: "250", wt: "", kgm: "" })).fehler, "gewicht", "ohne Gewicht und ohne Richtwert wird kein Buendel gebaut");
  assert.ok(rohrBuendel(E({ od: "250", kgGes: "30000" })).ok, "mit dem Gewicht aller Rohre geht auch ein grosses Rohr");
  assert.strictEqual(rohrBuendel(E({ wt: "40", kgm: "" })).fehler, "wand", "eine Wand dicker als der halbe Durchmesser ist kein Rohr");
  assert.strictEqual(rohrBuendel(E({ mode: "lose", reihe: "" })).ok, true, "lose braucht keine Buendelform");
  // Jeder Fehler hat einen Text -- im Deutschen und im Englischen.
  for (const code of ["od", "len", "qty", "buendel", "gewicht", "wand"]) {
    assert.strictEqual((app.match(new RegExp(`rohrFehler: \\{[^}]*\\b${code}: "`, "g")) || []).length, 2, `Text fuer ${code} fehlt`);
  }
});

test("im Rechner: 6-m-Buendel passen nicht in den 20-Fuss, aber in den 40-Fuss", () => {
  const r = rohrBuendel(E({}));
  const cargo = r.buendel.map((b) => ({ name: "R", l: b.l, w: b.w, h: b.h, weight: b.weight, qty: b.qty, stackable: true, rotatable: true }));
  const c20 = packCargo(PRESETS["20' GP"], cargo, { noHint: true });
  assert.strictEqual(c20.boxes, 0, "600 cm lange Buendel im 20' GP (590 cm innen)");
  const c40 = packCargo(PRESETS["40' GP"], cargo, { noHint: true });
  assert.strictEqual(c40.boxes, 11, "alle 11 Buendel im 40' GP");
  assert.ok(Math.abs(c40.weight - cargo.reduce((s, b) => s + b.weight * b.qty, 0)) < 1e-6);
  // Auf 5,8 m gekuerzt passen sie in den 20-Fuss.
  const k = rohrBuendel(E({ len: "5.8" }));
  const c20k = packCargo(PRESETS["20' GP"], k.buendel.map((b) => ({ name: "R", l: b.l, w: b.w, h: b.h, weight: b.weight, qty: b.qty, stackable: true, rotatable: true })), { noHint: true });
  assert.strictEqual(c20k.boxes, 11);
});

test("der Weg in die Ladung: Knopf, Uebernahme, Nachbessern, Zaehler", () => {
  assert.ok(app.includes('React.createElement("div", { className: "grid grid-cols-2 gap-2 mb-3" }'), "die vier Knoepfe stehen nicht im Raster zu zwei");
  assert.ok(app.includes("onClick: () => { setRohrEdit(null); setRohrOpen(true); }, title: T.rohrBtn }, T.rohrAddBtn)"), "der Knopf \"+ Rohre\" fehlt");
  assert.ok(app.includes("const withId = items.map((it) => ({ ...it, id: uid(), grp, rohrSrc: quelle }));"), "der Eingabestand faehrt nicht mit");
  assert.ok(app.includes('zaehl("rohre");'), "die Uebernahme zaehlt nicht");
  assert.ok(/open && c\.rohrSrc && [\s\S]{0,300}?T\.rohrEditBtn/.test(app), "\"Rohre bearbeiten\" haengt nicht an rohrSrc");
  assert.ok(app.includes("init: rohrEdit ? (cargo.find((c) => c.grp === rohrEdit) || {}).rohrSrc : null"), "der Dialog oeffnet beim Nachbessern nicht mit dem alten Stand");
  assert.ok(app.includes("else if (rohrOpen) { setRohrOpen(false); setRohrEdit(null); }"), "Esc schliesst den Dialog nicht");
  assert.ok(app.includes("const ohne = cs.filter((c) => c.grp !== rohrEdit);"), "nachgebesserte Buendel werden nicht an Ort und Stelle ersetzt");
  // Der Dialog gibt seinen ganzen Eingabestand zurueck -- ein neues Feld faehrt so von selbst mit.
  assert.ok(app.includes("if (items.length) onApply(items, { ...e });"), "der Dialog gibt nicht seinen ganzen Eingabestand zurueck");
  assert.ok(app.includes("return { ...vor, ...(init || {}) };"), "der Dialog liest den alten Stand nicht");
});
