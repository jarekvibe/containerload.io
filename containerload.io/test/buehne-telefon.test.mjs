// Die 3D-Buehne auf dem Telefon (gemessen 10.12.26, 360 und 390 px, Buehne 460 px hoch):
// beim Flat Rack lag der Uebermass-Kasten ueber dem Teilen-Hinweis, dem Banner und der Kette,
// der Schalter "mittig stauen erzwingen" stiess oben an "01", die Kamera und die Ketten-Pillen,
// und bei JEDEM Plan lag der Stevie-Knopf auf dem Teilen-Hinweis (seine festen 72 px reichten
// nur fuer ein einzeiliges Banner).
//
// node --test test/buehne-telefon.test.mjs
import fs from "node:fs";
import assert from "node:assert";
import test from "node:test";
import { fileURLToPath } from "node:url";
import path from "node:path";

const dir = path.dirname(fileURLToPath(import.meta.url));
const app = fs.readFileSync(path.join(dir, "..", "app.html"), "utf8");

test("es gibt einen Schalter fuer das Telefon, gebaut wie wide", () => {
  assert.ok(app.includes('const [handy, setHandy] = useState(() => { try { return window.matchMedia("(max-width: 767px)").matches; } catch (e) { return false; } });'),
    "handy fehlt oder fragt eine andere Breite");
  const m = app.match(/try \{ mq = window\.matchMedia\("\(max-width: 767px\)"\); \} catch \(e\) \{ return; \}\n\s*const on = \(e\) => setHandy\(e\.matches\);/);
  assert.ok(m, "handy folgt dem Fenster nicht (kein change-Listener)");
});

test("der Uebermass-Kasten: im Bild ab dem Tablett, unter dem Bild auf dem Telefon", () => {
  assert.ok(app.includes("!handy && result.oog && oogEl(true)"), "im Bild steht der Kasten auch auf dem Telefon");
  assert.ok(app.includes("handy && result.oog && oogEl(false), /* @__PURE__ */ railEl)"), "auf dem Telefon steht der Kasten nicht unter dem Bild");
  assert.strictEqual((app.match(/oogEl\((true|false)\)/g) || []).length, 2, "der Kasten wird an mehr als zwei Stellen gebaut");
  // Es gibt ihn genau einmal als Bauplan -- nicht zwei Kopien, die auseinanderlaufen.
  assert.strictEqual((app.match(/T\.oogKran\)/g) || []).length, 1, "der Kasten steht doppelt im Quelltext");
  const el = app.slice(app.indexOf("const oogEl = (imBild) =>"), app.indexOf("T.oogKran)", app.indexOf("const oogEl = (imBild) =>")));
  assert.ok(el.includes('className: imBild ? "absolute clrise" : "clrise"'), "unter dem Bild schwebt der Kasten weiter (absolute)");
  // Im Bild steht er ueber dem Banner unten -- um dessen gemessene Hoehe gerueckt, wie der
  // Stevie-Knopf. Mittig in der Hoehe lag er ab 768 px auf dem Teilen-Hinweis.
  assert.ok(el.includes("{ left: 16, bottom: buehneUnten + (untenMass > 0 ? untenMass + SP.s : SP.xl), zIndex: 5,"),
    "der Kasten im Bild weicht dem Banner unten nicht aus");
  assert.ok(!el.includes('top: "50%"'), "der Kasten steht wieder mittig in der Hoehe");
  assert.ok(el.includes("pointerEvents: \"auto\", marginTop: 8, background: C.warn"), "der Knopf \"Beladung ansehen\" ist nicht klickbar");
});

test("\"mittig stauen erzwingen\" steht im Kasten und nur bei Ueberbreite", () => {
  // Nicht mehr oben in der Buehne ...
  assert.ok(!/className: "absolute top-4 left-1\/2 clrise flex items-center gap-2 rounded-lg px-3 py-2"/.test(app),
    "der Schalter schwebt noch oben in der Buehne");
  assert.strictEqual((app.match(/setForceCentered\(\(v\) => !v\)/g) || []).length, 1, "den Schalter gibt es nicht genau einmal");
  // ... sondern im Kasten, und nur wenn es Ueberbreite gibt: nur dort wirkt er.
  const el = app.slice(app.indexOf("const oogEl = (imBild) =>"), app.indexOf("T.oogKran)", app.indexOf("const oogEl = (imBild) =>")));
  assert.ok(el.includes('oogBreite && /* @__PURE__ */ React.createElement("button", { onClick: () => setForceCentered((v) => !v), "aria-pressed": forceCentered,'),
    "der Schalter steht nicht im Kasten oder nicht nur bei Ueberbreite");
  assert.ok(app.includes("const oogBreite = !!result.oog && (result.oog.overWidthL || 0) + (result.oog.overWidthR || 0) > 0;"),
    "oogBreite fragt nicht die Ueberbreite");
  // Wirkt er wirklich nur bei Ueberbreite? placeOversize setzt ihn nur fuer dz > CW ein.
  assert.ok(app.includes("const zEdge = !panels.sides && dz > CW && !forceCentered ? CW - dz : zCentered;"),
    "forceCentered wirkt inzwischen auch ohne Ueberbreite -- dann gehoert der Schalter wieder sichtbar");
});

test("der Stevie-Knopf rueckt um die gemessene Hoehe des Banners hoch", () => {
  assert.ok(app.includes("bottom: buehneUnten + (stevieHoch ? untenHoch : 0)"), "der Knopf rueckt nicht um untenHoch");
  assert.ok(app.includes("const untenHoch = untenMass + SP.s > 72 ? untenMass + SP.s : 72;"), "mindestens 72 px wie bisher");
  assert.ok(/const untenRef = React\.useCallback\(\(el\) => \{[\s\S]{0,400}new ResizeObserver\(miss\)/.test(app), "das Banner wird nicht laufend gemessen");
  assert.ok(/if \(!el\) \{ setUntenMass\(0\); return; \}/.test(app), "ein verschwundenes Banner laesst den Knopf oben stehen");
  // Gemessen wird jedes der vier Banner unten -- und keine Stelle unten ohne Messung.
  const unten = app.match(/className: "absolute left-4 right-4 flex justify-center clrise", style: \{ pointerEvents: "none", bottom: buehneUnten \} \}/g) || [];
  const gemessen = app.match(/\{ ref: untenRef, className: "absolute left-4 right-4 flex justify-center clrise", style: \{ pointerEvents: "none", bottom: buehneUnten \} \}/g) || [];
  assert.strictEqual(unten.length, 4, "es stehen nicht mehr vier Banner unten in der Buehne -- Test und Messung nachziehen");
  assert.strictEqual(gemessen.length, unten.length, "nicht jedes Banner unten in der Buehne wird gemessen");
});
