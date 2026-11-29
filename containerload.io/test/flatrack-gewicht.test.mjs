// Das GEWICHT auf den Flat-Rack-Seiten (/ratgeber/flat-rack-container-masse,
// /en/guide/flat-rack-container-dimensions), 29.11.26.
//
// Anlass: Search Console, 28 Tage bis 26.11.26 -- 914 Impressionen auf Flat-Rack-Anfragen, kein
// Klick. Gesucht wird das Gewicht ("flat rack container weight", "flat rack weight"); die Seiten
// nannten nur die Zuladung und behaupteten, Flat Racks seien "fuer konzentrierte Lasten gebaut".
//
// ZWEI ARTEN VON ZAHLEN, und der Test haelt sie auseinander:
//   AUS DEM RECHNER: Deck, Stirnwand, Zuladung (PRESETS in app.html) -- und was daraus gerechnet
//     wird (Fuss und Zoll, Pfund). Der Test rechnet nach.
//   NACHGESCHLAGEN (Websuche 29.11.26; die Seiten der Quellen waren von hier nicht abrufbar, gelesen
//     wurden die Auszuege der Suche): Leergewicht und zulaessiges Gesamtgewicht. Der Rechner kennt
//     beides nicht. Wer eine dieser Zahlen aendert, braucht eine Quelle -- sie stehen hier fest.
//       Textainer: 20' 34 t brutto / Tara 2.740 kg; 40' 45 t, 50 t, 52,5 t / Tara 4.795, 5.000, 5.050 kg
//       DSV: 20' Tara 2.740 kg, Zuladung 31.260 kg; 40' Tara 5.700 kg, Zuladung 39.300 kg;
//            ein weiteres 20'-Beispiel: Tara 2.360 kg, Zuladung 30.140 kg
//       Hapag-Lloyd: 20' 45.000 / 2.900 / 42.100 kg; 40' High Cube 55.000 / 5.900 / 49.100 kg;
//            Weight Distribution Guideline: die Zuladung ist nur nutzbar, wenn die Last ueber die
//            ganze Laenge der Haupttraeger verteilt ist
//       Maersk: 40' High Collapsible 52.500 kg brutto, Tara 5.200 kg
//       ZIM: 20' 34.000 kg brutto; massgeblich ist die CSC-Plakette
//     NICHT uebernommen: Tabellenwerte "Zuladung je Auflagelaenge" (nur in EINEM Auszug gesehen).
//
// node --test test/flatrack-gewicht.test.mjs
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
const F20 = PRESETS["20' Flat Rack"], F40 = PRESETS["40' Flat Rack"];

// Nachgeschlagen -- siehe Kopf. Tara als Spanne ueber die gefundenen Baureihen, auf 100 kg.
const N = {
  20: { brutto: 34000, taraVon: 2400, taraBis: 2900, schwerBrutto: [45000], schwerZul: [42] },
  40: { brutto: 45000, taraVon: 4800, taraBis: 5900, schwerBrutto: [50000, 55000], schwerZul: [45, 49] },
};
const SEITEN = { de: "ratgeber/flat-rack-container-masse.html", en: "en/guide/flat-rack-container-dimensions.html" };
const html = { de: lies(SEITEN.de), en: lies(SEITEN.en) };
const artikel = (k) => html[k].slice(html[k].indexOf('<article class="wrap">'), html[k].indexOf("</article>"));
const text = (s) => s.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const fmt = (n, k) => n.toLocaleString(k === "de" ? "de-DE" : "en-US");
const LB = 0.45359237;
const lbAb = (kg) => Math.floor(kg / LB / 100) * 100, lbRund = (kg) => Math.round(kg / LB / 100) * 100;
const fuss = (cm) => { const i = Math.floor(cm / 2.54); return `${Math.floor(i / 12)}′ ${i % 12}″`; };
const zoll = (cm) => (Math.floor(cm / 2.54 * 10) / 10).toFixed(1);
// Die Tabellen haengen an Ankern davor (h2 bzw. Absatz) -- der Kasten selbst bleibt woertlich
// <div class="tabelle"><table>, so zaehlt ihn test/mobil.
const ANKER = { gewicht: { de: '<h2 id="gewicht">', en: '<h2 id="weight">' }, zoll: { en: '<p id="feet">' } };
const zeilen = (k, marke) => {
  const s = artikel(k), i = s.indexOf(ANKER[marke][k]);
  assert.ok(i > 0, `${k}: der Anker der Tabelle ${marke} fehlt`);
  const t = s.indexOf('<div class="tabelle"><table>', i);
  assert.ok(t > i && !s.slice(i + 10, t).includes("<h2"), `${k}: nach dem Anker ${marke} folgt keine Tabelle`);
  // Die Zahlenzellen brechen nicht um (td.num): kg und lb stehen deshalb untereinander (<br>),
  // hier als "kg · lb" gelesen. Lange Saetze gehoeren nicht in diese Zellen -- im Browser war die
  // Tabelle damit selbst bei 1280 px breiter als die Spalte.
  const zelle = '<td class="num">((?:[^<]|<br>)+)<\\/td>';
  const reihen = [...s.slice(t, s.indexOf("</table>", t)).matchAll(new RegExp(`<tr><td>([^<]+)<\\/td>${zelle}${zelle}<\\/tr>`, "g"))].map((m) => [m[1], m[2].replace(/<br>/g, " · "), m[3].replace(/<br>/g, " · ")]);
  for (const r of reihen) for (const c of [r[1], r[2]]) for (const teil of c.split(" · ")) assert.ok(teil.length <= 20, `${k}: Zelle "${teil}" ist zu lang fuer eine Zahlenzelle`);
  return reihen;
};

test("die Zuladung in der Gewichts-Tabelle ist die des Rechners -- und passt zur gaengigen Klasse", () => {
  assert.strictEqual(F20.payload, 31000); assert.strictEqual(F40.payload, 39000);
  for (const k of ["de", "en"]) {
    const z = zeilen(k, "gewicht");
    assert.strictEqual(z.length, 5, `${k}: fuenf Zeilen (Gesamtgewicht, Tara, Zuladung, schwere Baureihen: Gesamtgewicht und Zuladung)`);
    assert.ok(z[2][1].startsWith(`${fmt(F20.payload, k)} kg`) && z[2][2].startsWith(`${fmt(F40.payload, k)} kg`), `${k}: Zuladung des Rechners (${z[2]})`);
    assert.ok(/Rechner plant|calculator plans/.test(z[2][0]), `${k}: die Zeile sagt nicht, dass es die Zahl des Rechners ist`);
    // Die Tabelle oben nennt dieselbe Zuladung gerundet in Tonnen.
    assert.ok(text(artikel(k)).includes(k === "de" ? `Zuladung ca. ${F20.payload / 1000} t ca. ${F40.payload / 1000} t` : `Payload approx. ${F20.payload / 1000} t approx. ${F40.payload / 1000} t`), `${k}: Zuladung in der Masstabelle`);
  }
  // Brutto minus leichteste Tara traegt die Zuladung des Rechners; sie liegt nicht ueber dem, was die Klasse hergibt.
  for (const [n, F] of [[20, F20], [40, F40]]) {
    assert.ok(N[n].brutto - N[n].taraVon >= F.payload, `${n}': der Rechner plant mit mehr, als die gaengige Klasse traegt`);
    assert.ok(N[n].brutto - N[n].taraBis >= F.payload - 2000, `${n}': Zuladung und Klasse liegen zu weit auseinander`);
  }
});

test("Gesamtgewicht, Tara und schwere Baureihen: die nachgeschlagenen Werte, in beiden Sprachen dieselben", () => {
  for (const k of ["de", "en"]) {
    const z = zeilen(k, "gewicht");
    for (const [sp, n] of [[1, 20], [2, 40]]) {
      const q = N[n];
      assert.ok(z[0][sp].startsWith(`${fmt(q.brutto, k)} kg`), `${k}: Gesamtgewicht ${n}' (${z[0][sp]})`);
      assert.ok(z[1][sp].startsWith(`${fmt(q.taraVon, k)}–${fmt(q.taraBis, k)} kg`), `${k}: Tara ${n}' (${z[1][sp]})`);
      assert.ok(/ca\.|approx\./.test(z[1][0]), `${k}: die Tara-Zeile sagt nicht, dass es ungefaehre Werte sind`);
      const brutto = q.schwerBrutto.map((b) => fmt(b, k)).join("–") + " kg";
      assert.ok(z[3][sp].endsWith(brutto), `${k}: schwere Baureihe ${n}', Gesamtgewicht: "${z[3][sp]}" statt "… ${brutto}"`);
      assert.strictEqual(z[4][sp], q.schwerZul.join("–") + " t", `${k}: schwere Baureihe ${n}', Zuladung`);
      // Die Zuladung der schweren Baureihen ist gerechnet: brutto minus Tara, abgerundet.
      assert.strictEqual(Math.floor((q.schwerBrutto.at(-1) - q.taraBis) / 1000), q.schwerZul.at(-1), `${n}': Zuladung der schweren Baureihe`);
    }
    const t = text(artikel(k));
    // Der Satz in der Antwort passt zur Tara-Spanne.
    assert.ok(k === "de" ? /etwa 5 bis 6 t, ein 20-Fuß knapp 3 t/.test(t) : /roughly 5 to 6 t, a 20ft just under 3 t/.test(t), `${k}: Leergewicht in der Antwort`);
    assert.deepStrictEqual([Math.round(N[40].taraVon / 1000), Math.round(N[40].taraBis / 1000)], [5, 6]);
    assert.ok(N[20].taraBis < 3000 && N[20].taraBis >= 2500, "knapp 3 t");
    // "manche 20-Fuss nur rund 30 t": das DSV-Beispiel mit 30.140 kg.
    assert.ok(k === "de" ? /manche 20-Fuß nur rund 30 t/.test(t) : /some 20′ flat racks only about 30 t/.test(t), `${k}: der Hinweis auf niedriger eingestufte Flat Racks`);
  }
});

test("EN: Pfund und Fuss/Zoll sind aus kg und cm gerechnet -- Grenzen nie aufgerundet", () => {
  const z = zeilen("en", "gewicht");
  for (const [sp, n, F] of [[1, 20, F20], [2, 40, F40]]) {
    assert.ok(z[0][sp].endsWith(`· ${fmt(lbAb(N[n].brutto), "en")} lb`), `Gesamtgewicht ${n}' in lb (${z[0][sp]})`);
    assert.ok(lbAb(N[n].brutto) * LB <= N[n].brutto, "aufgerundet");
    assert.ok(z[2][sp].endsWith(`· ${fmt(lbAb(F.payload), "en")} lb`), `Zuladung ${n}' in lb (${z[2][sp]})`);
    assert.ok(z[1][sp].endsWith(`· ${fmt(lbRund(N[n].taraVon), "en")}–${fmt(lbRund(N[n].taraBis), "en")} lb`), `Tara ${n}' in lb (${z[1][sp]})`);
  }
  const m = zeilen("en", "zoll");
  assert.strictEqual(m.length, 3);
  for (const [i, feld] of [[0, "l"], [1, "w"], [2, "h"]]) {
    for (const [sp, F] of [[1, F20], [2, F40]]) {
      const soll = `${fuss(F[feld])} (${zoll(F[feld])} in)`;
      assert.ok(m[i][sp].endsWith(soll), `Zoll-Tabelle ${feld}: "${m[i][sp]}" statt "${soll}"`);
      assert.ok(+zoll(F[feld]) * 2.54 <= F[feld], "aufgerundet");
    }
  }
  assert.ok(/rounded down — a limit is never rounded up/.test(text(artikel("en"))));
  // Die deutsche Seite fuehrt keine Zoll-Tabelle (und braucht keine).
  assert.ok(!artikel("de").includes('id="feet"') && (artikel("de").match(/<table>/g) || []).length === 2);
});

test("ehrlich: nachgeschlagen statt gerechnet, die Plakette zaehlt, und das Deck prueft der Rechner nicht", () => {
  const S = {
    de: [/nachgeschlagen, nicht gerechnet/, /Stand November 2026/, /CSC-Plakette/, /über das ganze Deck verteilt/, /Auflagelänge/, /die Durchbiegung des Decks prüft er nicht/, /Je kürzer die Auflage der Ladung, desto weniger darf sie wiegen/],
    en: [/looked up, not calculated/, /as of November 2026/, /CSC plate/, /spread along the whole deck/, /bearing length/, /it does not check the bending of the deck/, /the shorter the footprint of the cargo, the lower the permitted weight/],
  };
  for (const k of ["de", "en"]) {
    const t = text(artikel(k));
    for (const re of S[k]) assert.ok(re.test(t), `${k}: der Satz ${re} fehlt`);
    // Die alte Behauptung darf nicht zurueckkommen: die Zuladung gilt gerade NICHT fuer eine konzentrierte Last.
    assert.ok(!/für konzentrierte (schwere )?Lasten gebaut|built for concentrated/i.test(html[k]), `${k}: "fuer konzentrierte Lasten gebaut" steht wieder da`);
    // Keine Tabellenwerte je Auflagelaenge (nicht belegt) und keine Quelle als Link nach aussen.
    assert.ok(!/\b(26[.,]8|29[.,]4|32[.,]7)\s*t\b/.test(t), `${k}: unbelegte Werte je Auflagelaenge`);
    assert.ok(!/href="https?:\/\//.test(artikel(k)), `${k}: Link nach aussen`);
  }
});

test("Kopf und FAQ-Schema sagen dasselbe wie die Seite", () => {
  for (const k of ["de", "en"]) {
    const s = html[k];
    const titel = /<title>(.*?)<\/title>/.exec(s)[1];
    assert.ok(/Gewicht|weight/.test(titel) && /Maße|dimensions/.test(titel), `${k}: der Titel nennt Masse und Gewicht nicht (${titel})`);
    const desc = /<meta name="description" content="([^"]*)"/.exec(s)[1];
    assert.ok(desc.length >= 110 && desc.length <= 155, `${k}: Beschreibung ${desc.length}`);
    const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(s)[1]);
    assert.strictEqual(ld.mainEntity.length, 4);
    const [masse, gewicht, traegt] = ld.mainEntity.map((f) => f.acceptedAnswer.text);
    for (const F of [F20, F40]) assert.ok(masse.includes(`${F.l} × ${F.w} cm`) && masse.includes(`${F.h} cm`), `${k}: FAQ Masse`);
    // Englisch nennt das Deck auch in Fuss und Zoll -- dieselben Werte wie die Tabelle, sonst keine.
    if (k === "en") {
      for (const F of [F20, F40]) assert.ok(masse.includes(`(${fuss(F.l)} × ${fuss(F.w)})`), `en: FAQ Masse in Fuss (${masse})`);
      assert.strictEqual((masse.match(/′/g) || []).length, 4, "en: FAQ Masse nennt weitere Fuss-Angaben");
    } else assert.ok(!/′/.test(masse));
    for (const n of [20, 40]) {
      assert.ok(gewicht.includes(k === "de" ? `${fmt(N[n].taraVon, k)} bis ${fmt(N[n].taraBis, k)} kg` : `${fmt(N[n].taraVon, k)} to ${fmt(N[n].taraBis, k)} kg`), `${k}: FAQ Gewicht, Tara ${n}'`);
      assert.ok(gewicht.includes(`${fmt(N[n].brutto, k)} kg`), `${k}: FAQ Gewicht, Gesamtgewicht ${n}'`);
    }
    assert.ok(/Plakette|plate/.test(gewicht), `${k}: FAQ Gewicht ohne Plakette`);
    assert.ok(/31 t/.test(traegt) && /39 t/.test(traegt) && /Auflagelänge|bearing length/.test(traegt), `${k}: FAQ Tragkraft`);
    assert.ok(artikel(k).includes(k === "de" ? '<h2 id="gewicht">' : '<h2 id="weight">'));
    assert.strictEqual((s.match(/<h1>/g) || []).length, 1);
  }
});
