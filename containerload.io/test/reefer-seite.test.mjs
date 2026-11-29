// Die Reefer-Seiten (/ratgeber/reefer-container-masse, /en/guide/reefer-container-dimensions):
// was ein Reefer ist, sein Gewicht, Paletten nach Mass -- englisch dazu Fuss, Zoll und Pfund (29.11.26).
//
// Anlass: Search Console, 28 Tage bis 26.11.26 -- 186 Impressionen auf Reefer-Anfragen, 1 Klick
// ("reefer container maße" Position 8, "was ist ein reefer-container" Position 20, englisch
// "reefer container", "reefer container sizes", "20 ft reefer container pallet capacity",
// "reefer container weight" auf Position 57-90). Die Seiten erklaerten die Bauart nicht, nannten
// kein Gewicht und nur Europaletten.
//
// DREI ARTEN VON ZAHLEN, und der Test haelt sie auseinander:
//   AUS DEM RECHNER: Innenmass, Tuer, Zuladung (PRESETS) und was daraus gerechnet wird (Fuss,
//     Zoll, Pfund -- abgerundet). Die Zentimeter haelt test/equipment-masse fest.
//   AUS DEM PACKER: die Palettenzahlen je Mass (makeFloorPacker), Reefer gegen Trockencontainer.
//   NACHGESCHLAGEN (Websuche 29.11.26; gelesen wurden die Auszuege der Suche, nicht die Seiten):
//     Leer- und Gesamtgewicht, die veroeffentlichte Zuladung. Wer eine dieser Zahlen aendert,
//     braucht eine Quelle -- sie stehen hier fest.
//       CMA CGM: 20' Reefer 30.480 kg brutto / Tara im Schnitt 3.010 / Zuladung 27.470 kg;
//                40' HC Reefer 34.000 / 4.740 / 29.260 kg
//       DHL: 20' Reefer 30.480 / 2.840 / 27.640 kg; 40' HC Reefer 34.000 / 4.330 / 29.670 kg
//       DSV: 20' Reefer Tara 3.080 / Zuladung 27.400 kg
//       BWS: 20' Reefer Tara rund 2.900 / Zuladung 27,49 t; 40' HC Reefer Tara 3.900 / 28,35 t
//            (ein zweiter Eintrag: 29,58 t)
//       ZIM: massgeblich ist die CSC-Plakette
//     Temperaturbereich (-30 bis +30 °C, manche bis -35 °C) und Genset aus Herstellerunterlagen;
//     die rote Lastlinie aus ONE, MSC und UK P&I. NICHT uebernommen: die Hoehe bis zur Lastlinie
//     (Hamburg Sued) -- sie passt nicht zur Innenhoehe des 40' Reefers im Rechner, und der Rechner
//     kennt die Lastlinie nicht.
//
// node --test test/reefer-seite.test.mjs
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
const R20 = PRESETS["20' Reefer"], R40 = PRESETS["40' Reefer"];
const stell = (cont, [l, w], drehen = true) => makeFloorPacker(l, w, drehen)(PRESETS[cont].l, PRESETS[cont].w).count;

// Nachgeschlagen -- siehe Kopf. Tara als Spanne ueber die gefundenen Baureihen, auf 50 kg.
const N = {
  20: { brutto: 30480, taraVon: 2800, taraBis: 3100, zulVon: 27400, zulBis: 27640 },
  40: { brutto: 34000, taraVon: 3900, taraBis: 4750, zulVon: 28350, zulBis: 29670 },
};
const SEITEN = { de: "ratgeber/reefer-container-masse.html", en: "en/guide/reefer-container-dimensions.html" };
const html = { de: lies(SEITEN.de), en: lies(SEITEN.en) };
const artikel = (k) => html[k].slice(html[k].indexOf('<article class="wrap">'), html[k].indexOf("</article>"));
const text = (s) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const fmt = (n, k) => n.toLocaleString(k === "de" ? "de-DE" : "en-US");
const LB = 0.45359237;
const lbAb = (kg) => Math.floor(kg / LB / 100) * 100, lbRund = (kg) => Math.round(kg / LB / 100) * 100;
const fuss = (cm) => { const i = Math.floor(cm / 2.54); return `${Math.floor(i / 12)}′ ${i % 12}″`; };
// Die Tabellen haengen an Ankern davor (h2 bzw. Absatz) -- der Kasten selbst bleibt woertlich
// <div class="tabelle"><table>, so zaehlt ihn test/mobil.
const ANKER = { gewicht: { de: '<h2 id="gewicht">', en: '<h2 id="weight">' }, masse: { de: '<p id="masse">', en: '<h2 id="sizes">' }, fuss: { en: '<p id="feet">' } };
const zeilen = (k, marke) => {
  const s = artikel(k), i = s.indexOf(ANKER[marke][k]);
  assert.ok(i > 0, `${k}: der Anker der Tabelle ${marke} fehlt`);
  const t = s.indexOf('<div class="tabelle"><table>', i);
  assert.ok(t > i && !s.slice(i + 10, t).replace(ANKER[marke][k], "").includes("<h2"), `${k}: nach dem Anker ${marke} folgt keine Tabelle`);
  const tab = s.slice(t, s.indexOf("</table>", t));
  return [...tab.matchAll(/<tr><td>(.*?)<\/td>((?:<td class="num">.*?<\/td>)+)<\/tr>/g)].map((m) => [text(m[1]), ...[...m[2].matchAll(/<td class="num">(.*?)<\/td>/g)].map((z) => z[1])]);
};

test("Gewicht: nachgeschlagene Werte wie im Kopf, die Zuladung des Rechners aus PRESETS", () => {
  for (const k of ["de", "en"]) {
    const z = zeilen(k, "gewicht");
    const kg = (n) => `${fmt(n, k)} kg`, spanne = (a, b) => `${fmt(a, k)}–${fmt(b, k)} kg`;
    const lb = (n) => `${fmt(n, "en")} lb`, lbSpanne = (a, b) => `${fmt(lbRund(a), "en")}–${fmt(lbRund(b), "en")} lb`;
    // Englisch steht das Pfund unter dem Kilo (td.num bricht nicht um); Grenzen abgerundet, Spannen gerundet.
    const mit = (a, b) => (k === "en" ? `${a}<br>${b}` : a);
    const soll = [20, 40].map((f) => {
      const n = N[f], P = f === 20 ? R20 : R40;
      return [mit(kg(n.brutto), lb(lbAb(n.brutto))), mit(spanne(n.taraVon, n.taraBis), lbSpanne(n.taraVon, n.taraBis)), spanne(n.zulVon, n.zulBis), mit(kg(P.payload), lb(lbAb(P.payload)))];
    });
    assert.strictEqual(z.length, 4, `${k}: vier Zeilen`);
    assert.deepStrictEqual(z.map((r) => r[1]), soll[0], `${k}: 20' Reefer`);
    assert.deepStrictEqual(z.map((r) => r[2]), soll[1], `${k}: 40' Reefer`);
    assert.ok(/im Rechner|calculator plans/.test(z[3][0]), `${k}: die letzte Zeile ist die Zuladung des Rechners`);
  }
  // Was die Seiten daraus sagen, muss stimmen: der Rechner plant mit der niedrigsten veroeffentlichten
  // Zuladung oder darunter, und Gesamtgewicht minus leichteste Tara traegt sie.
  for (const [f, P] of [[20, R20], [40, R40]]) {
    assert.ok(P.payload <= N[f].zulVon, `${f}': der Rechner plant mit mehr als der niedrigsten veroeffentlichten Zuladung`);
    assert.ok(N[f].brutto - N[f].taraVon >= P.payload, `${f}': Gesamtgewicht minus Tara traegt die Zuladung des Rechners nicht`);
    assert.ok(N[f].taraVon < N[f].taraBis && N[f].zulVon < N[f].zulBis);
  }
  assert.ok(/niedrigsten veröffentlichten Zuladung oder darunter/.test(text(artikel("de"))));
  assert.ok(/lowest published payload or less/.test(text(artikel("en"))));
  for (const k of ["de", "en"]) {
    assert.ok(/nachgeschlagen, nicht gerechnet|looked up, not calculated/.test(text(artikel(k))), `${k}: die Herkunft der Gewichte fehlt`);
    assert.ok(/CSC/.test(text(artikel(k))), `${k}: der Verweis auf die CSC-Plakette fehlt`);
  }
});

test("Palettenmasse: jede Zahl aus dem Packer, Reefer gegen Trockencontainer", () => {
  const MASS = { "48 × 40": [121.92, 101.6], "1200 × 800": [120, 80], "120 × 80": [120, 80], "1200 × 1000": [120, 100], "120 × 100": [120, 100], "1100 × 1100": [110, 110], "110 × 110": [110, 110] };
  for (const k of ["de", "en"]) {
    const z = zeilen(k, "masse");
    assert.strictEqual(z.length, 4, `${k}: vier Palettenmasse`);
    for (const [name, r20, r40, trocken] of z) {
      const m = Object.entries(MASS).find(([n]) => name.includes(n));
      assert.ok(m, `${k}: unbekanntes Mass ${name}`);
      assert.strictEqual(+r20, stell("20' Reefer", m[1]), `${k} ${name}: 20' Reefer`);
      assert.strictEqual(+r40, stell("40' Reefer", m[1]), `${k} ${name}: 40' Reefer`);
      assert.strictEqual(trocken, `${stell("20' GP", m[1])} / ${stell("40' HC", m[1])}`, `${k} ${name}: Trockencontainer`);
    }
  }
  // Die Saetze unter der Tabelle: die 110er-Palette verliert im 20-Fuss am meisten (fuenf Reihen
  // braeuchten 550 cm), die US-Palette verliert nichts.
  const T = [[121.92, 101.6], [120, 80], [120, 100], [110, 110]];
  const verlust = T.map((m) => stell("20' GP", m) - stell("20' Reefer", m));
  assert.strictEqual(Math.max(...verlust), verlust[3], "die 110er-Palette verliert nicht am meisten");
  assert.ok(5 * 110 > R20.l && 2 * 110 <= R20.w, "fuenf Reihen / zwei nebeneinander stimmen nicht mehr");
  assert.strictEqual(stell("20' GP", T[0]) - stell("20' Reefer", T[0]) + stell("40' HC", T[0]) - stell("40' Reefer", T[0]), 0, "die US-Palette verliert doch");
  for (const k of ["de", "en"]) {
    const t = text(artikel(k));
    assert.ok(t.includes(`fünf Reihen bräuchten ${5 * 110} cm, und der Reefer hat ${R20.l}`) || t.includes(`five rows would need ${5 * 110} cm and the reefer has ${R20.l}`), `${k}: der Satz zur 110er-Palette`);
    assert.ok(/Die US-Palette verliert nichts|The 48 × 40 in pallet loses nothing/.test(t), `${k}: der Satz zur US-Palette`);
  }
  // "7 cm schmaler, bis zu 46 cm kuerzer" (EN) -- aus PRESETS
  assert.strictEqual(PRESETS["20' GP"].w - R20.w, 7);
  assert.strictEqual(Math.max(PRESETS["20' GP"].l - R20.l, PRESETS["40' HC"].l - R40.l), 46);
  assert.ok(text(artikel("en")).includes("7 cm narrower inside than a dry box and up to 46 cm shorter"));
  // Die Antwort oben nennt die US-Zahlen und springt zur Tabelle.
  assert.ok(artikel("en").includes(`<a href="#sizes">${stell("20' Reefer", T[0])} and ${stell("40' Reefer", T[0])}</a>`));
});

test("EN: Fuss, Zoll und Pfund sind aus den Massen des Rechners gerechnet und abgerundet", () => {
  const z = zeilen("en", "fuss");
  const soll = (P) => [`${fuss(P.l)} × ${fuss(P.w)} × ${fuss(P.h)}`, `${fuss(P.door.w)} × ${fuss(P.door.h)}`, `approx. ${fmt(lbAb(P.payload), "en")} lb`];
  assert.deepStrictEqual(z.map((r) => r[0]), ["Inside L × W × H", "Door opening W × H", "Payload"]);
  assert.deepStrictEqual(z.map((r) => r[1]), soll(R20), "20' Reefer");
  assert.deepStrictEqual(z.map((r) => r[2]), soll(R40), "40' Reefer");
  for (const P of [R20, R40]) for (const cm of [P.l, P.w, P.h, P.door.w, P.door.h]) assert.ok(Math.floor(cm / 2.54) * 2.54 <= cm);
  assert.ok(/rounded down — a limit is never rounded up/.test(html.en));
  assert.ok(!html.de.includes('id="feet"'), "die deutsche Seite fuehrt keine Fuss-Tabelle");
});

test("beide Sprachen erklaeren die Bauart, das FAQ-Schema beginnt damit und nennt die Zahlen der Seite", () => {
  for (const [k, h2, saetze, f] of [
    ["en", '<h2 id="what">What is a reefer container?</h2>', [/own refrigeration unit/, /−30 °C to \+30 °C/, /clip-on generator set \(genset\)/, /T-shaped floor/, /red load line/], "What is a reefer container?"],
    ["de", '<h2 id="was">Was ist ein Reefer-Container?</h2>', [/eigenem Kühlaggregat/, /−30 °C bis \+30 °C/, /angehängten Generator \(Genset\)/, /T-Profil-Boden/, /roten Lastlinie/], "Was ist ein Reefer-Container?"],
  ]) {
    const s = html[k];
    assert.ok(s.includes(h2), `${k}: der Abschnitt fehlt`);
    const abs = text(s.slice(s.indexOf(h2), s.indexOf("<h2", s.indexOf(h2) + 10)));
    for (const re of saetze) assert.ok(re.test(abs), `${k}: ${re} fehlt`);
    // Die Masstabelle steht weiter VOR der Erklaerung: gesucht werden zuerst die Masse.
    assert.ok(s.indexOf('<div class="tabelle"><table>') < s.indexOf(h2), `${k}: die Masse stehen nicht mehr oben`);
    const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(s)[1]);
    assert.strictEqual(ld.mainEntity.length, 5, `${k}: fuenf Fragen`);
    assert.strictEqual(ld.mainEntity[0].name, f, `${k}: die erste Frage`);
    const gewicht = ld.mainEntity.find((q) => /weigh|wiegt/.test(q.name));
    assert.ok(gewicht, `${k}: die Gewichtsfrage fehlt`);
    for (const n of [N[20].brutto, N[20].taraVon, N[20].taraBis, N[40].brutto, N[40].taraVon, N[40].taraBis])
      assert.ok(gewicht.acceptedAnswer.text.includes(fmt(n, k)), `${k}: ${n} fehlt in der Gewichtsantwort`);
    assert.strictEqual((s.match(/<h1>/g) || []).length, 1);
    // Die Ehrlichkeitslinie: der Rechner kennt die Lastlinie nicht -- keine Seite behauptet, er pruefe sie.
    assert.ok(!/prüft die (rote )?Lastlinie|checks the (red )?load line/.test(text(s)), `${k}: behauptet eine Lastlinien-Pruefung`);
  }
  const ldEn = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html.en)[1]);
  const pal = ldEn.mainEntity.find((q) => q.name === "How many pallets fit in a reefer?");
  assert.ok(pal && pal.acceptedAnswer.text.includes(`48 × 40 in pallets: ${stell("20' Reefer", [121.92, 101.6])} and ${stell("40' Reefer", [121.92, 101.6])}`));
});

test("Titel und Beschreibung nennen Gewicht und Paletten", () => {
  for (const [k, titel, desc] of [["de", /Gewicht/, /Leer- und Gesamtgewicht/], ["en", /weight/, /tare and gross weight/]]) {
    const t = /<title>([^<]*)<\/title>/.exec(html[k])[1], d = /<meta name="description" content="([^"]*)"/.exec(html[k])[1];
    assert.ok(titel.test(t) && /Palett|pallet/.test(t), `${k}: Titel ${t}`);
    assert.ok(desc.test(d), `${k}: Beschreibung ${d}`);
  }
  assert.ok(/Kühlcontainer/.test(/<h1>([^<]*)<\/h1>/.exec(html.de)[1]), "die deutsche Ueberschrift nennt das Wort, nach dem gesucht wird");
});
