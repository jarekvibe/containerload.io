// Gemeldet (10.12.26, mit Bild, 40' Flat Rack): vier Fehler an einer Ladung mit ueberbreiten
// Stuecken neben gewoehnlicher Ware. Nachgestellt mit eigenen Massen, nicht mit denen des Plans.
//
// 1) Der Flat Rack war gewaehlt, die ueberbreiten Stuecke blieben trotzdem unverladen. packKind
//    legte erst die gewoehnliche Ladung und dann das Uebermass dazwischen -- und die gewoehnliche
//    Ladung hatte das Deck der Laenge nach belegt. Seitdem rechnet packKind auch den umgekehrten
//    Weg (erst das Uebermass, dann der Rest auf der Vorbelegung) und nimmt ihn, wenn er MEHR
//    verlaedt. Wer schon alles verlud, behaelt sein Ergebnis Kiste fuer Kiste.
// 2) Das Banner empfahl "40' Flat Rack" ueber einem 40' Flat Rack.
// 3) "Beladung ansehen" hob das hoechste Stueck statt des ueberstehenden (erklaer-animationen).
// 4) Im manuellen Modus liess sich kein ueberbreites Stueck setzen, und "Aus dem Automaten"
//    warf die ueberbreiten wieder weg (remapPlaced).
//
// node --test test/flatrack-ueberbreite.test.mjs
import fs from "node:fs";
import assert from "node:assert";
import test from "node:test";
import { fileURLToPath } from "node:url";
import path from "node:path";

const dir = path.dirname(fileURLToPath(import.meta.url));
const roh = fs.readFileSync(path.join(dir, "..", "app.html"), "utf8");
const L = roh.split("\n");

const ps = L.findIndex((l) => l.includes("function makeFloorPacker"));
const pe = L.findIndex((l, i) => i > ps && l.trim() === "}" && L[i - 1].includes("single: false"));
const presets = L.findIndex((l) => l.includes("var PRESETS = {"));
const equipEnd = L.findIndex((l, i) => i > presets && l.includes("var panelsFor"));
assert.ok(ps > 0 && pe > ps && presets > 0 && equipEnd > presets, "Code-Ausschnitte nicht gefunden");
const kern = L.slice(ps, pe + 1).join("\n");

// Weg B abgeschaltet = der Packer, wie er vor der Meldung rechnete.
const WEG_B = "    if (overUnits.length) {\n      const vor = [], perB = leer();";
assert.ok(kern.includes(WEG_B), "Weg B in packKind nicht gefunden");

const bauen = (k) => new Function(
  `var num=(v,d=0)=>Number.isFinite(+v)&&v!==""?+v:d;
   ${L.slice(presets, equipEnd + 1).join("\n")}
   ${k}
   return { packKind, PRESETS, manualCandidate, remapPlaced, imRahmen, aufsDeck };`
)();
const NEU = bauen(kern);
const ALT = bauen(kern.replace(WEG_B, "    if (false) {\n      const vor = [], perB = leer();"));

const FR40 = NEU.PRESETS["40' Flat Rack"];   // Deck 1198 x 240, Stirnwaende 205
const T = (l, w, h, qty, weight = 500) => ({ name: "P", l, w, h, weight, qty, rotatable: true, stackable: true });
// Zwei lange Stuecke, die weder nebeneinander (2 x 125 > 240) noch aufeinander (2 x 110 > 205)
// gehen -- hintereinander belegen sie 840 cm Deck. Dazu zwei ueberbreite Stuecke (260/265 cm).
const FALL = [T(420, 125, 110, 2), T(280, 260, 80, 1), T(285, 265, 80, 1)];

const ueberlappen = (ps) => {
  let n = 0;
  for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
    const a = ps[i], b = ps[j], E = 1e-6;
    if (a.x < b.x + b.dx - E && b.x < a.x + a.dx - E && a.y < b.y + b.dy - E && b.y < a.y + a.dy - E && a.z < b.z + b.dz - E && b.z < a.z + a.dz - E) n++;
  }
  return n;
};

test("1) die ueberbreiten Stuecke werden verladen, auch wenn die uebrige Ladung das Deck sonst belegt", () => {
  const alt = ALT.packKind(FR40, FALL, {}, false);
  assert.strictEqual(alt.boxes, 3, "Gegenprobe: ohne Weg B bleibt ein ueberbreites Stueck liegen (sonst prueft dieser Fall nichts)");
  const r = NEU.packKind(FR40, FALL, {}, false);
  assert.strictEqual(r.boxes, 4, "nicht alles verladen");
  assert.deepStrictEqual(r.perType.map((p) => [p.loaded, p.total]), [[2, 2], [1, 1], [1, 1]]);
  assert.strictEqual(ueberlappen(r.placed), 0, "Stuecke stecken ineinander");
  assert.strictEqual(r.weight, 2000, "Gewicht passt nicht zur Ladung");
  for (const p of r.placed) {
    assert.ok(NEU.imRahmen(FR40, p), `Stueck ${JSON.stringify(p)} liegt nicht so, wie es auf dem Flat Rack liegen darf`);
    // Die Stirnwaende sind zu: der Laenge nach bleibt alles auf dem Deck.
    assert.ok(p.x >= -1e-6 && p.x + p.dx <= FR40.l + 1e-6, "Stueck ragt ueber die Stirnwand");
    // Ueber die Seite ragt nur, was breiter ist als das Deck.
    if (p.ti === 0) assert.ok(p.z >= -1e-6 && p.z + p.dz <= FR40.w + 1e-6, "gewoehnliche Ware haengt ueber die Seite");
    else assert.ok(p.z < 0 && p.z + p.dz >= FR40.w - 1e-6, "das ueberbreite Stueck ueberdeckt das Deck nicht");
  }
  // Das zweite lange Stueck steht AUF dem Uebermass -- dafuer muss der Packer dessen Oberseite kennen.
  assert.ok(r.placed.some((p) => p.ti === 0 && p.y > 0), "nichts steht auf dem Uebermass");
});

test("1) wer schon alles verlud, behaelt sein Ergebnis -- und Weg B verlaedt nie weniger", () => {
  // Deterministische Zufallsladungen auf allen offenen Bauarten.
  let seed = 7;
  const zz = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const ganz = (a, b) => a + Math.floor(zz() * (b - a + 1));
  const typen = ["20' Flat Rack", "40' Flat Rack", "20' Open Top", "40' Open Top", "20' Platform", "40' Platform"].filter((n) => NEU.PRESETS[n]);
  assert.ok(typen.length >= 4, "Special-Equipment-Presets nicht gefunden");
  let mitUebermass = 0, gleich = 0, besser = 0;
  for (let k = 0; k < 40; k++) {
    const Ct = NEU.PRESETS[typen[k % typen.length]];
    const cargo = [];
    const n = ganz(2, 4);
    for (let i = 0; i < n; i++) {
      const gross = zz() < 0.35;
      cargo.push({ name: "P" + i, l: gross ? ganz(250, 620) : ganz(60, 420), w: gross ? ganz(230, 300) : ganz(50, 140),
        h: gross ? ganz(60, 280) : ganz(40, 120), weight: ganz(100, 3000), qty: ganz(1, gross ? 3 : 8),
        rotatable: zz() < 0.8, stackable: zz() < 0.7 });
    }
    const a = ALT.packKind(Ct, cargo, {}, false), b = NEU.packKind(Ct, cargo, {}, false);
    assert.ok(b.boxes >= a.boxes, `Fall ${k}: weniger verladen als vorher (${b.boxes} < ${a.boxes})`);
    assert.strictEqual(ueberlappen(b.placed), 0, `Fall ${k}: Stuecke stecken ineinander`);
    assert.strictEqual(b.boxes, b.placed.length, `Fall ${k}: boxes und placed zaehlen verschieden`);
    assert.strictEqual(b.perType.reduce((s, p) => s + p.loaded, 0), b.placed.length, `Fall ${k}: perType passt nicht zu placed`);
    for (const p of b.placed) assert.ok(NEU.imRahmen(Ct, p), `Fall ${k}: ${JSON.stringify(p)} liegt ausserhalb dessen, was die Bauart erlaubt`);
    const kg = b.placed.reduce((s, p) => s + (+cargo[p.ti].weight || 0), 0);
    assert.ok(Math.abs(kg - b.weight) < 1e-6, `Fall ${k}: Gewicht ${b.weight} statt ${kg}`);
    if (a.boxes === a.totalBoxes) {
      assert.deepStrictEqual(b.placed, a.placed, `Fall ${k}: ein Ergebnis, das schon alles verlud, hat sich veraendert`);
      gleich++;
    }
    if (b.boxes > a.boxes) besser++;
    if (b.placed.some((p) => !(p.z >= 0 && p.z + p.dz <= Ct.w && p.x >= 0 && p.x + p.dx <= Ct.l))) mitUebermass++;
  }
  assert.ok(gleich >= 10 && mitUebermass >= 5, `zu wenige aussagekraeftige Faelle (gleich ${gleich}, mit Uebermass ${mitUebermass})`);
});

test("1) aufsDeck schneidet den Ueberstand ab und laesst Stuecke im Container unveraendert", () => {
  const b = { ti: 1, x: 100, y: 0, z: -20, dx: 280, dy: 300, dz: 260 };
  assert.deepStrictEqual(NEU.aufsDeck(b, 1198, 240, 205), { ti: 1, x: 100, y: 0, z: 0, dx: 280, dy: 205, dz: 240 });
  const innen = { ti: 0, x: 0, y: 0, z: 10, dx: 100, dy: 50, dz: 80 };
  assert.deepStrictEqual(NEU.aufsDeck(innen, 1198, 240, 205), innen);
  assert.strictEqual(NEU.aufsDeck({ x: 0, y: 0, z: -90, dx: 50, dy: 50, dz: 80 }, 1198, 240, 205), null, "ein Stueck ganz neben dem Deck ist kein Hindernis");
  // Eine Absicherung, keine Reparatur: der Packer kommt mit Hindernissen ausserhalb seines
  // Containers heute zurecht (Gegenprobe: ohne den Schnitt bleibt dieser Test sonst gruen).
  // Sein Vertrag sind aber Kisten IM Container -- deshalb steht der Schnitt fest.
  assert.ok(kern.includes("vorbelegt: vor.map((b) => aufsDeck(b, CL, CW, CH)).filter(Boolean)"),
    "Weg B gibt dem Packer das Uebermass ungeschnitten");
});

test("2) das Banner empfiehlt nicht den Container, der schon gewaehlt ist", () => {
  assert.ok(roh.includes('if (r.suggestion && r.suggestion.type === "equip" && r.suggestion.name === preset) r.suggestion = null;'),
    "die Empfehlung des schon gewaehlten Equipments wird nicht verworfen");
  // ... und zwar NACH der Rechnung und VOR dem Strassen-Zweig, also nur fuer die Seefracht.
  const i = roh.indexOf("r.suggestion = suggestContainer(cargo, carrier);");
  const j = roh.indexOf('r.suggestion.name === preset) r.suggestion = null;');
  const k = roh.indexOf("r.suggestion = suggestVehicles(container, cargo, preset);");
  assert.ok(i > 0 && j > i && k > j, "die Pruefung steht an der falschen Stelle");
});

test("4) manueller Modus: ueberbreit auf dem Flat Rack ja, im geschlossenen Container nein", () => {
  const stueck = { name: "U", l: 280, w: 260, h: 80, weight: 900, qty: 1, rotatable: true, stackable: true };
  // Der Griff steht mitten auf dem Deck; das Stueck wird quer so geklemmt, dass es das Deck ueberdeckt.
  for (const pz of [-200, -20, -7, 0, 50, 400]) {
    const r = NEU.manualCandidate(FR40, stueck, false, 300, pz, [], 0, [stueck]);
    assert.ok(r.ok, `pz ${pz}: abgelehnt (${r.reason})`);
    assert.ok(r.box.z <= 0 && r.box.z + r.box.dz >= FR40.w, `pz ${pz}: ueberdeckt das Deck nicht (${r.box.z})`);
    assert.ok(r.box.z >= FR40.w - 260 - 1e-6, `pz ${pz}: steht weiter ueber als noetig`);
  }
  assert.strictEqual(NEU.manualCandidate(FR40, stueck, false, 300, -7, [], 0, [stueck]).box.z, -7, "die Wahl des Nutzers innerhalb der Spanne bleibt stehen");
  // Die Stirnwaende sind zu: der Laenge nach wird geklemmt wie bisher.
  const hinten = NEU.manualCandidate(FR40, stueck, false, 5000, 0, [], 0, [stueck]);
  assert.ok(hinten.ok && hinten.box.x + hinten.box.dx <= FR40.l + 1e-6, "ragt ueber die Stirnwand");
  // Gedreht (260 laengs, 280 quer) geht es ebenso.
  assert.ok(NEU.manualCandidate(FR40, stueck, true, 300, 0, [], 0, [stueck]).ok, "gedreht abgelehnt");
  // Geschlossene Seiten: weiter zu gross.
  for (const name of ["40' GP", "40' Open Top"]) {
    const Ct = NEU.PRESETS[name];
    assert.strictEqual(NEU.manualCandidate(Ct, stueck, false, 300, 0, [], 0, [stueck]).reason, "toobig", `${name}: ueberbreit angenommen`);
  }
  // Gewoehnliche Ware bleibt auch auf dem Flat Rack auf dem Deck.
  const kiste = { name: "K", l: 120, w: 80, h: 100, weight: 300, qty: 1, rotatable: true, stackable: true };
  const k = NEU.manualCandidate(FR40, kiste, false, 300, -60, [], 0, [kiste]);
  assert.ok(k.ok && k.box.z >= 0 && k.box.z + k.box.dz <= FR40.w, "gewoehnliche Ware haengt ueber die Seite");
  // Auf das ueberbreite Stueck kann man stellen.
  const unten = NEU.manualCandidate(FR40, stueck, false, 0, 0, [], 0, [stueck]).box;
  const oben = NEU.manualCandidate(FR40, kiste, false, 50, 50, [{ ...unten, ti: 0 }], 900, [stueck, kiste]);
  assert.ok(oben.ok && oben.box.y === 80, "auf dem Uebermass laesst sich nichts abstellen");
});

test("4) manueller Modus: Platform laesst Ueberlaenge zu, offenes Dach Ueberhoehe nur auf dem Deck", () => {
  const PF = NEU.PRESETS["40' Platform"] || NEU.PRESETS["20' Platform"];
  assert.ok(PF, "Platform-Preset fehlt");
  const lang = { name: "L", l: PF.l + 200, w: 200, h: 100, weight: 900, qty: 1, rotatable: false, stackable: true };
  const r = NEU.manualCandidate(PF, lang, false, 300, 0, [], 0, [lang]);
  assert.ok(r.ok && r.box.x <= 0 && r.box.x + r.box.dx >= PF.l, "Ueberlaenge auf der Platform abgelehnt");
  assert.strictEqual(NEU.manualCandidate(FR40, lang.l > FR40.l ? lang : { ...lang, l: FR40.l + 100 }, false, 300, 0, [], 0, [lang]).reason, "toobig",
    "der Flat Rack hat Stirnwaende -- Ueberlaenge darf dort nicht durch");
  // Ueberhoehe: auf dem Deck ja, gestapelt hoechstens bis zum Huellmass.
  const hoch = { name: "H", l: 200, w: 200, h: FR40.h + 40, weight: 900, qty: 2, rotatable: true, stackable: true };
  const h1 = NEU.manualCandidate(FR40, hoch, false, 0, 0, [], 0, [hoch]);
  assert.ok(h1.ok && h1.box.y === 0, "Ueberhoehe auf dem offenen Deck abgelehnt");
  const h2 = NEU.manualCandidate(FR40, hoch, false, 0, 0, [{ ...h1.box, ti: 0 }], 900, [hoch]);
  assert.ok(!h2.ok, "ueber das Huellmass gestapelt");
  const GP = NEU.PRESETS["40' GP"];
  assert.ok(!NEU.manualCandidate(GP, { ...hoch, h: GP.h + 10 }, false, 0, 0, [], 0, [hoch]).ok, "Ueberhoehe im geschlossenen Container angenommen");
});

test("4) \"Aus dem Automaten\" behaelt die ueberbreiten Stuecke (remapPlaced)", () => {
  const cargo = FALL.map((t, i) => ({ ...t, id: "c" + i }));
  const r = NEU.packKind(FR40, cargo, {}, false);
  const boxen = r.placed.map((p) => ({ ...p, cid: cargo[p.ti].id }));
  const nach = NEU.remapPlaced(FR40, boxen, cargo);
  assert.strictEqual(nach, boxen, "remapPlaced hat am Plan des Automaten etwas geaendert");
  // Im geschlossenen Container (gleiche Masse, ohne kind) faellt das Uebermass weiterhin heraus.
  const zu = { l: FR40.l, w: FR40.w, h: FR40.h, payload: FR40.payload };
  assert.strictEqual(NEU.remapPlaced(zu, boxen, cargo).length, boxen.length - 2, "im geschlossenen Container blieb Uebermass stehen");
  // Ein Stueck ganz neben dem Deck faellt auch auf dem Flat Rack heraus.
  const daneben = [{ ...boxen.find((b) => b.ti === 1), z: -250 }];
  assert.strictEqual(NEU.remapPlaced(FR40, daneben, cargo).length, 0, "ein Stueck neben dem Deck blieb stehen");
});

test("Folgecontainer: ein von Hand gewaehlter zweiter Flat Rack nimmt das Uebermass auch", () => {
  const cut = (von, bis) => {
    const s = L.findIndex((l) => l.includes(von));
    const e = L.findIndex((l, i) => i > s && bis(l, i));
    assert.ok(s >= 0 && e > s, `Ausschnitt nicht gefunden: ${von}`);
    return L.slice(s, e + 1).join("\n");
  };
  const K = new Function(
    `var num=(v,d=0)=>Number.isFinite(+v)&&v!==""?+v:d;
     var applyCarrier=(p)=>p;
     ${cut("var PRESETS = {", (l) => l.includes("var panelsFor"))}
     ${kern}
     ${cut("var MAXCHAIN", (l, i) => l.trim() === "}" && L[i - 1].includes("return { chain, remainingBoxes"))}
     return { chainContainers, packKind, MAXCHAIN };`
  )();
  // Mehr Uebermass, als auf einen 40' Flat Rack passt (5 x 280 cm > 1198 cm Deck).
  const cargo = [T(420, 125, 110, 2), { ...T(280, 260, 80, 3), stackable: false }, { ...T(285, 265, 150, 2), stackable: false }];
  const slot0 = K.packKind(FR40, cargo, {}, false);
  assert.ok(slot0.boxes < slot0.totalBoxes, "der Fall passt schon auf einen Flat Rack -- er prueft so nichts");
  // Ohne Wahl: Folgecontainer sind Standard-Container (Special Equipment nur von Hand) -- das
  // Uebermass bleibt offen, und das ist ehrlich.
  const auto = K.chainContainers(FR40, "40' Flat Rack", cargo, slot0, {}, K.MAXCHAIN);
  assert.ok(auto.remainingBoxes > 0, "die Auto-Kette hat ein Uebermass-Stueck in einen Standard-Container gestellt");
  assert.ok(auto.chain.slice(1).every((c) => !c.preset.kind || c.preset.kind === "dry"), "Auto hat Special Equipment gewaehlt");
  // C2 von Hand auf 40' Flat Rack: dann geht alles mit.
  const hand = K.chainContainers(FR40, "40' Flat Rack", cargo, slot0, { 1: "40' Flat Rack" }, K.MAXCHAIN);
  assert.strictEqual(hand.remainingBoxes, 0, "auf dem zweiten Flat Rack blieb das Uebermass liegen");
  assert.strictEqual(hand.chain[1].name, "40' Flat Rack");
  const c2 = hand.chain[1];
  assert.ok(c2.placed.some((p) => p.z < 0), "auf C2 steht kein Stueck ueber");
  assert.strictEqual(ueberlappen(c2.placed), 0, "auf C2 stecken Stuecke ineinander");
  for (const p of c2.placed) assert.ok(NEU.imRahmen(FR40, p), `C2: ${JSON.stringify(p)} liegt nicht auf dem Deck`);
  const zusammen = hand.chain.reduce((s, c) => s + c.placed.length, 0);
  assert.strictEqual(zusammen, 7, "nicht jedes Stueck genau einmal verladen");
});
