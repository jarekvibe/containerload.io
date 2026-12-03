// Die Search Console zeigte sechs Ratgeber-Seiten mit brauchbarer Position und NULL
// Klicks -- ein Snippet-Problem, kein Ranking-Problem. Die ueberarbeiteten Snippets
// folgen zwei harten Regeln (Titel <= 60 Zeichen, Beschreibung <= 155, sonst schneidet
// Google ab) und muessen in allen drei Ausspielungen gleich lauten (title, og, twitter),
// sonst zeigt LinkedIn etwas anderes als die Suche.
import fs from "node:fs";
import assert from "node:assert";
import test from "node:test";
import { fileURLToPath } from "node:url";
import path from "node:path";

const dir = path.dirname(fileURLToPath(import.meta.url));
// zahl: true, wo die Antwort der Seite EINE Zahl ist (Palettenzahlen, Stellplaetze) --
// dort gehoert sie in den Titel, das ist das Klick-Argument. Formel- und Anleitungs-
// Seiten (CBM, Stauplan) verkaufen den Rechner bzw. die Schritte, nicht eine Zahl.
const SEITEN = [
  { f: "ratgeber/europaletten-20-fuss-container.html", zahl: true },
  { f: "ratgeber/europaletten-40-fuss-container.html", zahl: true },
  { f: "ratgeber/cbm-berechnen.html", zahl: false },
  { f: "ratgeber/stellplaetze-container.html", zahl: true },
  { f: "ratgeber/stauplan-container.html", zahl: false },
  { f: "ratgeber/industriepaletten-container.html", zahl: true },
  { f: "ratgeber/gitterboxen-container.html", zahl: true },
  { f: "ratgeber/ibc-container.html", zahl: true },
  { f: "ratgeber/faesser-container.html", zahl: true },
  { f: "ratgeber/big-bags-container.html", zahl: true },
  { f: "en/guide/wire-mesh-pallets-container.html", zahl: true },
  { f: "en/guide/ibc-totes-container.html", zahl: true },
  { f: "en/guide/drums-container.html", zahl: true },
  { f: "en/guide/big-bags-container.html", zahl: true },
  { f: "ratgeber/container-masse-innenmasse.html", zahl: true },
  { f: "en/guide/container-internal-dimensions.html", zahl: true },
  { f: "ratgeber/us-paletten-20-fuss-container.html", zahl: true },
  { f: "ratgeber/us-paletten-40-fuss-container.html", zahl: true },
  { f: "ratgeber/paletten-1100x1100-container.html", zahl: true },
  // Frage-Titel wie der Palettenrechner (Platz 1 bei Google, 03.12.26): die Antwort (CP3: 10 / 20)
  // steht in der Beschreibung -- die Lehre der Volumen-Seite, Titel mit der ganzen Antwort holen keine Klicks.
  { f: "ratgeber/cp-paletten-container.html", zahl: false },
  { f: "en/guide/pallets-20ft-container.html", zahl: true },
  { f: "en/guide/pallets-40ft-container.html", zahl: true },
  { f: "en/guide/pallets-1100x1100-container.html", zahl: true },
  { f: "en/guide/cp-pallets-container.html", zahl: false },
  { f: "ratgeber/open-top-container-masse.html", zahl: true },
  { f: "ratgeber/flat-rack-container-masse.html", zahl: true },
  { f: "ratgeber/reefer-container-masse.html", zahl: true },
  { f: "en/guide/open-top-container-dimensions.html", zahl: true },
  { f: "en/guide/flat-rack-container-dimensions.html", zahl: true },
  { f: "en/guide/reefer-container-dimensions.html", zahl: true },
  { f: "nl/gids/europallets-20ft-container.html", zahl: true },
  { f: "nl/gids/europallets-40ft-container.html", zahl: true },
  { f: "nl/gids/cbm-container.html", zahl: true },
  // Strassengewicht (29.11.26): Titel waren 84, Beschreibungen 221/233 Zeichen lang.
  { f: "ratgeber/container-gewicht-strasse.html", zahl: true },
  { f: "en/guide/container-road-weight-limits.html", zahl: true },
  { f: "nl/gids/container-afmetingen.html", zahl: true },
  // November 2026: die zwei meistgesehenen Seiten (Zuladung 2.187, Volumen 1.242 Impressionen
  // in 28 Tagen, Klickrate unter 1 %) -- gesucht wird "Container Gewicht" / "was wiegt ein 40 Fuss".
  { f: "ratgeber/container-zuladung-gewicht.html", zahl: true },
  { f: "en/guide/container-payload-weight.html", zahl: true },
  { f: "ratgeber/container-volumen-cbm.html", zahl: true },
  { f: "en/guide/container-volume-cbm.html", zahl: true }
];
const lese = (p) => fs.readFileSync(path.join(dir, "..", p), "utf8");
const greif = (s, re, was, f) => {
  const m = s.match(re);
  assert.ok(m, `${f}: ${was} nicht gefunden`);
  return m[1];
};

for (const { f, zahl } of SEITEN) {
  test(`Snippet-Schnitt: ${f}`, () => {
    const s = lese(f);
    const titel = greif(s, /<title>([^<]+)<\/title>/, "Titel", f);
    const desc = greif(s, /<meta name="description" content="([^"]+)"/, "Beschreibung", f);
    assert.ok(titel.length <= 60, `Titel ${titel.length} Zeichen: "${titel}"`);
    assert.ok(desc.length <= 155, `Beschreibung ${desc.length} Zeichen`);
    // Eine Zahl im Titel ist das Klick-Argument -- ein Titel ohne Zahl faellt zurueck
    // in die Frage-Form, die null Klicks geholt hat.
    if (zahl) assert.ok(/\d/.test(titel), `Titel ohne Zahl: "${titel}"`);
    // og/twitter muessen woertlich mitziehen, sonst erzaehlt Social etwas anderes.
    assert.strictEqual(greif(s, /property="og:title" content="([^"]+)"/, "og:title", f), titel, "og:title weicht ab");
    assert.strictEqual(greif(s, /name="twitter:title" content="([^"]+)"/, "twitter:title", f), titel, "twitter:title weicht ab");
    assert.strictEqual(greif(s, /property="og:description" content="([^"]+)"/, "og:description", f), desc, "og:description weicht ab");
    assert.strictEqual(greif(s, /name="twitter:description" content="([^"]+)"/, "twitter:description", f), desc, "twitter:description weicht ab");
    // Der Canonical bleibt, was er war: die Datei ohne .html im Domain-Root-Pfad.
    const can = greif(s, /<link rel="canonical" href="([^"]+)"/, "Canonical", f);
    assert.strictEqual(can, "https://containerload.io/" + f.replace(/\.html$/, ""), "Canonical veraendert");
  });
}
