// Unter 1440 px teilen sich Container, Ladung und Werkzeuge die linke Spalte. Die Ladung steht
// dort vor den Werkzeugen, sonst liegt die Eingabe bei 1280 x 800 unter dem Bildrand.
import test from "node:test";
import assert from "node:assert";
import { readFileSync } from "node:fs";

const s = readFileSync(new URL("../app.html", import.meta.url), "utf8");

test("die Ladung steht vor den Werkzeugen, im manuellen Modus dahinter", () => {
  const vorn = s.indexOf("!wide && !manualMode && cargoEl");
  const hinten = s.indexOf("!wide && manualMode && cargoEl");
  const container = s.indexOf("React.createElement(ContainerPicker, { preset");
  const werkzeuge = ["T.recBtn))", "T.sichBtn))", "T.chatBtn))", "React.createElement(ManualPanel"].map((w) => s.indexOf(w, container));
  assert.ok(container > 0 && vorn > container, "erst der Container, dann die Ladung");
  for (const w of werkzeuge) assert.ok(w > vorn && w < hinten, "Werkzeug steht vor der Ladung");
  assert.strictEqual(s.split("cargoEl").length - 1, 4, "genau einmal gebaut, an drei Stellen gesetzt");
});
