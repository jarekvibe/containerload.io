// Manueller Modus: gesetzte Kisten verschieben, und eine Auswahl, die man sieht (29.11.26).
// Jarek: "im manuellen Modus bereits geplacete Dinge wieder durch einen Klick zu verschieben,
// vielleicht geht das ja mit gedrueckt halten" -- und "eine cleanere Anzeige der Auswahl, mit
// einer leichten Umrandung ... Maybe sogar eine leichte Animation, die so grau verlaeuft".
//
// Was hier festgehalten wird (die CI hat keinen Browser -- im Browser durchgespielt: greifen,
// ziehen, loslassen, 4 von 4 bleiben, die alte Stelle ist leer, Ziehen auf leerer Flaeche dreht
// weiter die Kamera):
//   1. GREIFEN: Gedrueckthalten (HALTEN_MS) auf einer gesetzten Kiste hebt sie an; die schon
//      ausgewaehlte haengt sofort am Zeiger. Nur ohne bewaffnete Position (sonst setzt der Klick).
//   2. DIE VORSCHAU prueft gegen die Nachbarn OHNE die bewegte Kiste -- sonst stuende sie sich
//      selbst im Weg und liesse sich nie um wenige Zentimeter schieben.
//   3. ABSETZEN: Loslassen setzt sie ab, settleSlots laesst darauf Stehendes nachrutschen;
//      geht es dort nicht, bleibt sie stehen und ein Hinweis kommt. Ein Abbruch durch das System
//      (pointercancel) oder ein zweiter Finger setzt NICHTS ab.
//   4. DIE AUSWAHL behaelt ihre Farbe und bekommt einen Rahmen aus zwoelf Leisten, der sanft
//      atmet -- nicht bei reduzierter Bewegung. Die alte Tuerkis-Faerbung ist weg.
//
// node --test test/manuell-verschieben.test.mjs
import fs from "node:fs";
import assert from "node:assert";
import test from "node:test";
import { fileURLToPath } from "node:url";
import path from "node:path";

const dir = path.dirname(fileURLToPath(import.meta.url));
const roh = fs.readFileSync(path.join(dir, "..", "app.html"), "utf8");
const schnitt = (von, bis) => {
  const a = roh.indexOf(von);
  assert.ok(a >= 0, `nicht gefunden: ${von}`);
  const b = roh.indexOf(bis, a + von.length);
  assert.ok(b > a, `Ende nicht gefunden: ${bis}`);
  return roh.slice(a, b);
};

test("greifen: Haltezeit auf einer gesetzten Kiste, die ausgewaehlte sofort, nie mit bewaffneter Position", () => {
  const m = /const HALTEN_MS = (\d+);/.exec(roh);
  assert.ok(m && +m[1] >= 250 && +m[1] <= 600, "die Haltezeit fehlt oder ist unbrauchbar (250-600 ms)");
  const down = schnitt("const down = (e) => {", "const move = (e) => {");
  assert.ok(/if \(pm\.manualMode && pm\.manualArmedTi == null && !schiebt\) \{/.test(down), "die Haltezeit beginnt auch mit bewaffneter Position oder beim Schieben");
  assert.ok(down.includes("const idx = raycastManualBoxes(e);"), "gegriffen wird nicht die Kiste unter dem Zeiger");
  assert.ok(down.includes("sofort: idx === pm.manualSel"), "die ausgewaehlte Kiste haengt nicht sofort am Zeiger");
  assert.ok(/setTimeout\(\(\) => \{ if \(halten === h && dragging\) verschiebenStart\(idx, h\.ev\); \}, HALTEN_MS\)/.test(down), "die Haltezeit startet das Verschieben nicht (oder auch nach dem Loslassen)");
  // Ein zweiter Finger (Zoom) bricht ab, ohne abzusetzen.
  assert.ok(/pinchR0 = sph\.r;\s*\n\s*haltenAbbrechen\(\);\s*\n\s*if \(verschiebt\) verschiebenEnde\(true\);\s*\n\s*pinchte = true;/.test(down), "ein Zoom mit zwei Fingern bricht das Verschieben nicht ab");
  const move = schnitt("const move = (e) => {", "const up = (e) => {");
  assert.ok(/if \(verschiebt\) \{\s*\n\s*verschiebenZeigen\(e\);\s*\n\s*return;/.test(move), "waehrend des Verschiebens dreht die Kamera mit");
  assert.ok(/if \(halten\.sofort\) \{\s*\n\s*verschiebenStart\(halten\.idx, e\);/.test(move), "die ausgewaehlte Kiste startet beim Ziehen nicht");
  assert.ok(move.includes("haltenAbbrechen();"), "wer vor der Haltezeit zieht, dreht nicht die Kamera");
});

test("die Vorschau prueft gegen die Nachbarn OHNE die bewegte Kiste, im Container unter dem Zeiger", () => {
  const f = schnitt("const verschiebenZeigen = (e) => {", "const verschiebenEnde = ");
  assert.ok(f.includes("const nachbarn = p.manualPlaced.filter((o, i) => i !== verschiebt.idx && (+o.slot || 0) === sl);"), "die bewegte Kiste steht sich selbst im Weg -- oder Nachbarn aus anderen Containern zaehlen mit");
  assert.ok(f.includes("const res = manualCandidate(cont, item, rot, originX, originZ, nachbarn, weightUsed, p.cargo);"), "die Vorschau rechnet nicht mit manualCandidate");
  assert.ok(f.includes("const cont = (ketteAnz[sl] && ketteAnz[sl].preset) || p.container;"), "der Container kommt nicht aus dem Slot unter dem Zeiger");
  assert.ok(/if \(!hit\) \{\s*\n\s*g\.visible = false;\s*\n\s*t\.moveCandidate = null;/.test(f), "zeigt der Zeiger ins Leere, bleibt ein alter Kandidat stehen");
  assert.ok(/if \(res\.ok\) \{\s*\n\s*t\.moveCandidate = \{/.test(f) && /\} else \{\s*\n\s*t\.moveCandidate = null;/.test(f), "ein ungueltiger Platz bleibt als Ziel stehen");
  // Wo man gegriffen hat, bleibt unter dem Zeiger.
  assert.ok(f.includes("hit.x + verschiebt.griff.x - dx / 2") && f.includes("hit.z + verschiebt.griff.z - dz / 2"), "die Kiste springt mit ihrer Mitte zum Zeiger");
});

test("absetzen: Loslassen setzt ab, ein Abbruch nicht; die App setzt ein und laesst nachrutschen", () => {
  const up = schnitt("const up = (e) => {", "const wheel = (e) => {");
  assert.ok(/zeiger\.delete\(e\.pointerId\);\s*\n\s*if \(verschiebt\) \{[\s\S]{0,260}?verschiebenEnde\(e\.type === "pointercancel"\);\s*\n\s*return;/.test(up), "Loslassen setzt nicht ab -- oder ein Abbruch durch das System setzt ab");
  const ende = schnitt("const verschiebenEnde = (abbrechen) => {", "const handleManualClick = (e) => {");
  assert.ok(ende.includes("if (!abbrechen && p.onManualMove) p.onManualMove(v.idx, ziel);"), "das Ende reicht das Ziel nicht an die App");
  assert.ok(ende.includes("m.mesh.visible = true;"), "die Kiste bleibt nach dem Verschieben unsichtbar");
  const app = schnitt("const manualMove = (idx, box) => {", "const manualClear = () => {");
  assert.ok(/if \(!box\) \{\s*\n\s*setToast\(T\.manualInvalid\);\s*\n\s*return;/.test(app), "geht es am Ziel nicht, fehlt der Hinweis -- oder es wird trotzdem gesetzt");
  assert.ok(app.includes("manualPush(settleSlots(next));"), "darauf Stehendes rutscht nicht nach (es schwebte)");
  assert.ok(app.includes("next[idx] = { ...box, ti: manualPlaced[idx].ti, cid: manualPlaced[idx].cid };"), "die Kiste verliert beim Verschieben ihre Position in der Ladung");
  assert.ok(roh.includes("onManualSelect: manualSelect, onManualMove: manualMove"), "die App reicht manualMove nicht an die 3D-Ansicht");
  assert.ok(/function Viewport\(\{[^}]*onManualMove[^}]*\}\)/.test(roh), "die 3D-Ansicht kennt onManualMove nicht");
});

test("die Auswahl: eigene Farbe, Rahmen aus zwoelf Leisten, atmet -- nicht bei reduzierter Bewegung", () => {
  assert.ok(!roh.includes("0x38e0c8"), "die alte Tuerkis-Faerbung der Auswahl ist zurueck");
  const bau = schnitt("const manualMeshList = [];", "t.manualMeshes = manualMeshList;");
  assert.ok(/for \(const a of \[-1, 1\]\) for \(const c of \[-1, 1\]\) \{\s*\n(\s*leiste\([^\n]+\n){3}/.test(bau), "der Rahmen hat nicht vier mal drei Leisten");
  assert.ok(bau.includes("color: 0xffffff"), "der Rahmen ist nicht weiss (auf einer blauen Kiste waere ein blauer unsichtbar)");
  assert.ok(bau.includes("mesh.visible = t.verschiebtIdx !== idx;"), "die gegriffene Kiste steht doppelt im Bild (Kiste und Vorschau)");
  assert.ok(!/side: THREE\.BackSide/.test(bau), "die durchscheinende Huelle (zeigte sich nur als Streifen) ist zurueck");
  const tick = schnitt("const tick = () => {", "renderer.render(scene, camera);");
  assert.ok(/const k = AUSWAHL_RUHIG \? 0\.5 : 0\.5 \+ 0\.5 \* Math\.sin\(now \/ \d+\);/.test(tick), "die Auswahl atmet nicht -- oder auch bei reduzierter Bewegung");
  assert.ok(/const AUSWAHL_RUHIG = !!\(window\.matchMedia && window\.matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches\);/.test(roh));
});

test("der Hinweis steht in jeder Sprache", () => {
  const sprachen = fs.readdirSync(path.join(dir, "..", "sprache")).filter((f) => f.endsWith(".js"));
  assert.ok(sprachen.length >= 5);
  assert.ok(/manualSelMove: "Kiste ziehen, um sie zu verschieben\."/.test(roh) && /manualSelMove: "Drag the box to move it\."/.test(roh));
  for (const f of sprachen) assert.ok(/manualSelMove: "[^"]{8,}"/.test(fs.readFileSync(path.join(dir, "..", "sprache", f), "utf8")), `${f}: manualSelMove fehlt`);
  assert.ok(roh.includes("}, T.manualSelMove),"), "der Hinweis steht nicht im Auswahl-Kasten");
  // Der Leerlauf-Hinweis nennt das Verschieben (deutsch und englisch).
  assert.ok(/gedr\\xFCckt halten und ziehen, um sie zu verschieben/.test(roh) && /press, hold and drag to move it/.test(roh));
});
