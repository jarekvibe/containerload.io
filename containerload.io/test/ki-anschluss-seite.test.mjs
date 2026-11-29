// "ContainerLoad im KI-Assistenten" -- die Anleitung zum MCP-Anschluss fuer Menschen
// (/ratgeber/ki-assistent-anschluss, /en/guide/ai-assistant-connector), 29.11.26.
// Jareks Ja zu "den KI-Anschluss auffindbar machen".
//
// Was hier festgehalten wird:
//   1. DIE ADRESSE UND DAS WERKZEUG stimmen mit der Function ueberein (config.path, WERKZEUG.name).
//   2. DAS BEISPIEL IST GERECHNET: die Zahlen im Text kommen aus planen() -- derselben Rechnung,
//      die der Assistent ueber /mcp bekommt --, und der Knopf oeffnet genau diese Ladung.
//   3. DIE TABELLE "Was das Werkzeug annimmt" nennt genau die Angaben des Werkzeugs und genau
//      die Kuerzel des Rechners; die Grenzen sind die von /api/plan.
//   4. EHRLICH: mit Claude ausprobiert, mit ChatGPT nicht -- beide Saetze stehen da. Die Schritte
//      in den Apps sind nachgeschlagen (Websuche 29.11.26), nicht gerechnet; die Seite sagt das
//      ("So beschreibt es ..."). Und: hier rechnet der Server, der Text wird nicht gespeichert.
//   5. DAS NETZ: Paar de/en, Sitemap, beide Uebersichten, beide Link-Format-Seiten, llms.txt.
//
// node --test test/ki-anschluss-seite.test.mjs
import fs from "node:fs";
import assert from "node:assert";
import test from "node:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { config } from "../../netlify/functions/mcp.mjs";
import { WERKZEUG } from "../../netlify/functions/lib/mcp.mjs";
import { planen, GRENZEN } from "../../netlify/functions/lib/plan.mjs";
import { CONT_CODES, FZ_CODES, EINHEITEN, SPRACHEN } from "../../netlify/functions/lib/rechenkern.mjs";

const dir = path.dirname(fileURLToPath(import.meta.url));
const wurzel = path.join(dir, "..");
const lies = (f) => fs.readFileSync(path.join(wurzel, f), "utf8");
const B = "https://containerload.io";
const SEITEN = { de: "ratgeber/ki-assistent-anschluss", en: "en/guide/ai-assistant-connector" };
const html = { de: lies(SEITEN.de + ".html"), en: lies(SEITEN.en + ".html") };
const ADRESSE = B + "/mcp";
const artikel = (k) => html[k].slice(html[k].indexOf('<article class="wrap">'), html[k].indexOf("</article>"));
const text = (s) => s.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ");
const meta = (s, name) => (new RegExp(`<meta (?:name|property)="${name}" content="([^"]*)"`).exec(s) || [])[1];
const zahl = (n, k) => n.toLocaleString(k === "de" ? "de-DE" : "en-US");

test("die Adresse auf den Seiten ist die der Function, das Werkzeug heisst wie dort", () => {
  assert.strictEqual(config.path, "/mcp", "die Function haengt nicht mehr an /mcp -- die Seiten nennen diese Adresse");
  for (const k of ["de", "en"]) {
    const a = artikel(k);
    assert.ok(a.includes(`<div class="formula" data-mcp="adresse">${ADRESSE}</div>`), `${k}: die Adresse steht nicht im Kasten`);
    assert.ok(a.split(`<code>${ADRESSE}</code>`).length - 1 >= 2, `${k}: die Adresse fehlt in den Schritten (Claude, ChatGPT)`);
    assert.ok(a.includes(`<code>${WERKZEUG.name}</code>`), `${k}: das Werkzeug ${WERKZEUG.name} wird nicht genannt`);
    // Keine andere containerload-Adresse als Anschluss: /api/plan ist die Schnittstelle fuer Programme.
    for (const m of a.matchAll(/https:\/\/containerload\.io\/[a-z/.-]*/g)) assert.strictEqual(m[0], ADRESSE, `${k}: fremde Adresse ${m[0]}`);
  }
});

test("das Beispiel ist gerechnet: die Zahlen im Text sind die von planen(), der Knopf oeffnet diese Ladung", () => {
  for (const k of ["de", "en"]) {
    const a = artikel(k);
    const knopf = /<a class="btn btn-primary" href="([^"]+)"/.exec(a)[1];
    assert.ok(knopf.startsWith(k === "en" ? "/app?lang=en&q=" : "/app?q="), `${k}: der Knopf fuehrt nicht in den Rechner dieser Sprache (${knopf})`);
    const p = new URLSearchParams(knopf.slice(knopf.indexOf("?") + 1));
    const b = planen({ q: p.get("q"), cont: p.get("cont"), lang: k }).body;
    assert.strictEqual(b.ok, true);
    assert.strictEqual(b.plan_url, B + knopf, `${k}: plan_url der Rechnung ist nicht der Link des Knopfes`);
    // Zweimal derselbe Link: im Satz mit den Zahlen und am Knopf.
    assert.strictEqual(a.split(`href="${knopf}"`).length - 1, 2, `${k}: Satz und Knopf zeigen nicht auf denselben Plan`);

    // Die Frage im Kasten nennt genau die Ladung des Knopfes.
    const frage = text(/data-mcp="frage">([^<]+)</.exec(a)[1]);
    const c = b.cargo[0];
    assert.strictEqual(b.cargo.length, 1);
    for (const teil of [String(c.qty), `${c.length_cm}x${c.width_cm}x${c.height_cm} cm`, `${c.weight_kg} kg`]) assert.ok(frage.includes(teil), `${k}: die Frage nennt "${teil}" nicht (${frage})`);
    assert.strictEqual(c.stackable, false);
    assert.ok(/nicht stapelbar|not stackable/.test(frage), `${k}: "nicht stapelbar" fehlt in der Frage`);
    assert.ok(/40-Fu(ß|ss)-High-Cube|40-foot high cube/.test(frage) && p.get("cont") === "40hc", `${k}: Frage und Knopf meinen nicht denselben Container`);

    // Der Satz mit der Antwort: Zahl der Container, je Container Typ + Stueck + Gewicht, "allein" aus comparison.
    const satz = text(/<p>(?:Die Antwort des Rechners|The calculator's answer)[\s\S]*?<\/p>/.exec(a)[0]);
    const e = b.plan.units;
    assert.strictEqual(b.plan.units_needed, e.length);
    assert.ok(new RegExp(`\\b${c.qty} (Paletten brauchen|pallets need) ${e.length} (Container|containers)\\b`).test(satz), `${k}: Zahl der Container (${satz})`);
    const typ = (t) => t.replace("'", "′");
    const muster = k === "de"
      ? `einen ${typ(e[0].type)} mit ${e[0].pieces} und einen ${typ(e[1].type)} mit ${e[1].pieces}`
      : `a ${typ(e[0].type)} with ${e[0].pieces} and a ${typ(e[1].type)} with ${e[1].pieces}`;
    assert.strictEqual(e.length, 2);
    assert.ok(satz.includes(muster), `${k}: die Verteilung im Text ist nicht die der Rechnung -- erwartet "${muster}" (${satz})`);
    assert.strictEqual(e[0].pieces + e[1].pieces, c.qty, "die Kette laesst etwas liegen");
    assert.ok(satz.includes(`(${zahl(e[0].weight_kg, k)} kg ${k === "de" ? "und" : "and"} ${zahl(e[1].weight_kg, k)} kg)`), `${k}: die Gewichte je Container (${satz})`);
    const allein = b.comparison.find((x) => x.code === p.get("cont")).pieces_fit;
    assert.ok(allein > e[0].pieces && allein < c.qty, "das Beispiel zeigt den Unterschied zwischen Kette und einem Container allein nicht mehr");
    assert.ok(new RegExp(`(allein passen|holds) ${allein}\\b`).test(satz), `${k}: "allein ${allein}" (${satz})`);
    // Auf der ganzen Seite steht keine fett gesetzte Stueckzahl, die die Rechnung nicht kennt.
    const fett = [...a.matchAll(/<b>(\d+)<\/b>/g)].map((m) => +m[1]);
    assert.deepStrictEqual(fett, [e[0].pieces, e[1].pieces, allein], `${k}: die fett gesetzten Zahlen sind nicht die der Rechnung`);
  }
});

test("die Tabelle nennt genau die Angaben des Werkzeugs und genau die Kuerzel des Rechners", () => {
  const eig = WERKZEUG.inputSchema.properties;
  for (const k of ["de", "en"]) {
    const a = artikel(k);
    const tab = a.slice(a.indexOf('<div class="tabelle">'), a.indexOf("</table>"));
    const zeilen = [...tab.matchAll(/<tr><td><code>([a-z]+)<\/code><\/td><td>[\s\S]*?<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map((m) => [m[1], [...m[2].matchAll(/<code>([^<]+)<\/code>/g)].map((x) => x[1])]);
    assert.deepStrictEqual(zeilen.map((z) => z[0]), Object.keys(eig), `${k}: die Tabelle fuehrt nicht genau die Angaben von ${WERKZEUG.name}`);
    assert.deepStrictEqual(WERKZEUG.inputSchema.required, ["cargo"]);
    const werte = Object.fromEntries(zeilen);
    assert.deepStrictEqual(werte.container, Object.keys(CONT_CODES), `${k}: Container-Kuerzel`);
    assert.deepStrictEqual(werte.vehicle, Object.keys(FZ_CODES), `${k}: Fahrzeug-Kuerzel`);
    assert.deepStrictEqual(werte.unit, [...EINHEITEN], `${k}: Einheiten`);
    assert.deepStrictEqual(werte.language, [...SPRACHEN], `${k}: Sprachen`);
    assert.deepStrictEqual(werte.mode, eig.mode.enum, `${k}: mode`);
    for (const f of ["container", "vehicle", "unit", "language"]) assert.deepStrictEqual(werte[f], eig[f].enum, `${k}: ${f} gegen das Schema des Werkzeugs`);
    // Das Beispiel in der cargo-Zeile liest der Rechner vollstaendig (zwei Positionen, nichts uebersprungen).
    const bsp = planen({ q: werte.cargo[0], lang: k }).body;
    assert.strictEqual(bsp.ok, true);
    assert.deepStrictEqual(bsp.cargo.map((c) => [c.qty, c.stackable]), [[22, false], [6, true]], `${k}: das Beispiel der cargo-Zeile`);
    assert.ok(!bsp.cargo.some((c) => /\bnot\b|nicht/i.test(c.name)), `${k}: im Namen blieb ein Rest der Verneinung (${bsp.cargo.map((c) => c.name)})`);
    // Die Grenzen sind die von /api/plan.
    const t = text(a);
    assert.ok(t.includes(k === "de" ? `${GRENZEN.positionen} Positionen und ${zahl(GRENZEN.stueck, k)} Packstücke` : `${GRENZEN.positionen} positions and ${zahl(GRENZEN.stueck, k)} pieces`), `${k}: die Grenzen je Aufruf`);
  }
});

test("ehrlich: mit Claude ausprobiert, mit ChatGPT nicht; der Server rechnet und speichert den Text nicht", () => {
  const S = {
    de: [/Mit Claude haben wir den Anschluss ausprobiert\./, /Mit ChatGPT haben wir den Anschluss noch nicht selbst ausprobiert\./, /So beschreibt es die Anleitung von Anthropic \(Stand November 2026\)/, /So beschreibt es OpenAI \(Stand November 2026\)/,
      /rechnet hier unser Server/, /nicht gespeichert/, /ohne IP-Adresse und ohne Inhalt/, /regelt dessen Anbieter/, /Der Assistent formuliert, der Packer rechnet\./, /rein geometrische Schätzung/, /keine Prüfung von Ladungssicherung, Achslasten oder Standsicherheit/],
    en: [/We have tried the connector with Claude\./, /We have not yet tried the connector with ChatGPT ourselves\./, /how Anthropic's instructions describe it \(as of November 2026\)/, /how OpenAI describes it \(as of November 2026\)/,
      /our server does the calculation here/, /not stored/, /without IP address and without content/, /up to its provider/, /The assistant writes, the packing engine calculates\./, /purely geometric estimate/, /does not check load securing, axle loads or stability/],
  };
  for (const k of ["de", "en"]) {
    const t = text(artikel(k));
    for (const re of S[k]) assert.ok(re.test(t), `${k}: der Satz ${re} fehlt`);
    // Nichts versprechen, was nicht stimmt: kein "offiziell", kein Verzeichnis-Eintrag, kein Tarif-Versprechen.
    assert.ok(!/offiziell|official|verified|verifiziert|App Store|Verzeichnis|directory/i.test(t), `${k}: die Seite behauptet einen Eintrag oder eine Pruefung, die es nicht gibt`);
    assert.ok(/ohne Konto und ohne Schlüssel|no account, no key/.test(t), `${k}: "ohne Konto, ohne Schluessel"`);
  }
  // Die Datenschutzseiten sagen dasselbe -- sonst verspraeche die Anleitung mehr als die Rechtsseite.
  assert.ok(/\/mcp/.test(lies("datenschutz.html")) && /\/mcp/.test(lies("en/privacy.html")), "die Datenschutzseiten nennen /mcp nicht mehr");
  assert.ok(artikel("de").includes('href="/datenschutz"') && artikel("en").includes('href="/en/privacy"'));
});

test("Kopf: Titel und Beschreibung im Schnitt, Paar de/en, Bild der Sprache, FAQ steht auch im Text", () => {
  for (const k of ["de", "en"]) {
    const s = html[k], andere = k === "de" ? "en" : "de";
    const titel = /<title>(.*?)<\/title>/.exec(s)[1], desc = meta(s, "description");
    assert.ok(titel.length <= 60, `${k}: Titel ${titel.length} Zeichen`);
    assert.ok(desc.length >= 110 && desc.length <= 155, `${k}: Beschreibung ${desc.length} Zeichen`);
    assert.ok(/Claude/.test(titel) && /ChatGPT/.test(titel) && /ContainerLoad/.test(titel), `${k}: der Titel nennt nicht, worum es geht`);
    for (const n of ["og:title", "twitter:title"]) assert.strictEqual(meta(s, n), titel, `${k}: ${n}`);
    for (const n of ["og:description", "twitter:description"]) assert.strictEqual(meta(s, n), desc, `${k}: ${n}`);
    assert.ok(s.includes(`<html lang="${k}">`));
    assert.ok(s.includes(`<link rel="canonical" href="${B}/${SEITEN[k]}" />`), `${k}: canonical`);
    assert.strictEqual(meta(s, "og:url"), `${B}/${SEITEN[k]}`);
    for (const [h, ziel] of [["de", SEITEN.de], ["en", SEITEN.en], ["x-default", SEITEN.de]]) assert.ok(s.includes(`<link rel="alternate" hreflang="${h}" href="${B}/${ziel}" />`), `${k}: hreflang ${h}`);
    assert.strictEqual((s.match(/<link rel="alternate" hreflang=/g) || []).length, 3, `${k}: genau drei hreflang-Zeilen`);
    const bild = `${B}/${k === "de" ? "og.png" : "og-en.png"}`;
    assert.strictEqual(meta(s, "og:image"), bild); assert.strictEqual(meta(s, "twitter:image"), bild);
    // Zwei Sprachen: die kleine Reihe DE | EN, der eigene Eintrag ist markiert.
    assert.ok(s.includes(`<a class="on" href="/${SEITEN[k]}" hreflang="${k}"`) && s.includes(`<a href="/${SEITEN[andere]}" hreflang="${andere}"`), `${k}: Sprachreihe`);
    // Vom Geruest der Link-Format-Seite darf nichts stehengeblieben sein.
    assert.ok(!/ladeplan-per-link"|load-plan-by-link"/.test(s.slice(0, s.indexOf("<article"))), `${k}: der Kopf zeigt noch auf die Link-Format-Seite`);
    assert.strictEqual((s.match(/<h1>/g) || []).length, 1);
    // FAQ-Schema: gueltiges JSON, drei Fragen, und jede Antwort nennt nur, was auch auf der Seite steht.
    const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(s)[1]);
    assert.strictEqual(ld["@type"], "FAQPage"); assert.strictEqual(ld.mainEntity.length, 3);
    const alles = ld.mainEntity.map((f) => f.name + " " + f.acceptedAnswer.text).join(" ");
    assert.ok(alles.includes(ADRESSE), `${k}: das FAQ-Schema nennt die Adresse nicht`);
    assert.ok(alles.includes(String(GRENZEN.positionen)) && alles.includes(zahl(GRENZEN.stueck, k)), `${k}: die Grenzen im FAQ-Schema`);
    assert.ok(/nicht gespeichert|not stored/.test(alles) && /ohne IP-Adresse|without IP address/.test(alles), `${k}: das FAQ-Schema zur Uebertragung`);
    assert.ok(s.includes('<script src="/puls.js" defer></script>'), `${k}: puls.js`);
  }
});

test("jeder Link der Seiten fuehrt auf etwas, das es gibt; englische Seite bleibt im englischen Baum", () => {
  const gibt = (href) => {
    const p = href.split("?")[0].split("#")[0];
    if (p === "/" ) return true;
    if (p === "/app") return fs.existsSync(path.join(wurzel, "app.html"));
    const f = p.endsWith("/") ? p + "index.html" : p;
    return fs.existsSync(path.join(wurzel, f)) || fs.existsSync(path.join(wurzel, f + ".html"));
  };
  for (const k of ["de", "en"]) {
    const koerper = html[k].slice(html[k].indexOf("<body"));
    const links = [...koerper.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);
    assert.ok(links.length > 12);
    for (const h of links) {
      assert.ok(h.startsWith("/"), `${k}: Link nach aussen (${h}) -- die Seite verlinkt nur containerload.io`);
      assert.ok(gibt(h), `${k}: ${h} gibt es nicht`);
      if (h.startsWith("/app")) assert.ok(k === "de" ? !/lang=/.test(h) : /^\/app\?lang=en(&|$)/.test(h), `${k}: Rechner-Link ${h}`);
      else if (k === "en" && h !== `/${SEITEN.de}`) assert.ok(h.startsWith("/en/"), `en: ${h} fuehrt in den deutschen Baum`);
    }
    assert.ok(!/&(?!amp;|[a-z]+;|#)/.test(koerper.replace(/href="[^"]*"/g, "")), `${k}: ein blankes & im Text`);
  }
});

test("das Netz: Sitemap, beide Uebersichten, beide Link-Format-Seiten, llms.txt", () => {
  const sm = lies("sitemap.xml");
  for (const k of ["de", "en"]) {
    const i = sm.indexOf(`<loc>${B}/${SEITEN[k]}</loc>`);
    assert.ok(i > 0, `sitemap.xml: ${SEITEN[k]} fehlt`);
    const block = sm.slice(i, sm.indexOf("</url>", i));
    for (const [h, ziel] of [["de", SEITEN.de], ["en", SEITEN.en], ["x-default", SEITEN.de]]) assert.ok(block.includes(`hreflang="${h}" href="${B}/${ziel}"`), `sitemap.xml (${SEITEN[k]}): ${h}`);
    assert.strictEqual(sm.split(`<loc>${B}/${SEITEN[k]}</loc>`).length - 1, 1);
  }
  assert.ok(lies("ratgeber/index.html").includes(`<a href="/${SEITEN.de}" style="display:block;padding:16px 18px">`), "die deutsche Uebersicht verlinkt die Seite nicht");
  assert.ok(lies("en/guide/index.html").includes(`<a href="/${SEITEN.en}" style="display:block;padding:16px 18px">`), "die englische Uebersicht verlinkt die Seite nicht");
  assert.ok(lies("ratgeber/ladeplan-per-link.html").includes(`<a href="/${SEITEN.de}">`), "die deutsche Link-Format-Seite verweist nicht auf die Anleitung");
  assert.ok(lies("en/guide/load-plan-by-link.html").includes(`<a href="/${SEITEN.en}">`), "die englische Link-Format-Seite verweist nicht auf die Anleitung");
  const llms = lies("llms.txt");
  assert.ok(llms.includes(`${B}/${SEITEN.en}`) && llms.includes(`${B}/${SEITEN.de}`), "llms.txt nennt die Anleitung nicht");
});

test("die Startseite jeder Sprache fuehrt zur Anleitung -- und sagt, wenn die nur englisch ist", async () => {
  // Jareks Ja vom 29.11.26. Die Zeile steht am Ende der Liste "Zum Nachschlagen" (.wlist ist eine
  // Liste, kein Raster). Deutsch fuehrt auf die deutsche Seite, jede andere Sprache auf die englische;
  // wo die Sprache der Startseite nicht Englisch ist, sagt die Zeile das.
  const { SPRACHEN: REGISTER } = await import("../../netlify/functions/lib/rechenkern.mjs");
  const zeile = (s) => /<a href="([^"]+)"><span><h3 data-i18n="rg8_h"[^>]*>([^<]+)<\/h3><p data-i18n="rg8_p"[^>]*>([^<]+)<\/p><\/span>/.exec(s);
  const ENGLISCH = { es: /ingl[eé]s/, fr: /anglais/, zh: /英文/, nl: /Engels/, pt: /ingl[eê]s/ };
  const laengen = {};
  for (const k of REGISTER) {
    const s = lies(k === "de" ? "index.html" : `${k}/index.html`);
    const m = zeile(s);
    assert.ok(m, `${k}: die Zeile zur Anleitung fehlt auf der Startseite`);
    assert.strictEqual(m[1], k === "de" ? `/${SEITEN.de}` : `/${SEITEN.en}`, `${k}: Ziel der Zeile`);
    assert.ok(/Claude/.test(m[2]) && /ChatGPT/.test(m[2]), `${k}: die Ueberschrift nennt Claude und ChatGPT nicht (${m[2]})`);
    assert.ok(/3D/.test(m[3]), `${k}: die Beschreibung nennt den 3D-Rechner nicht`);
    if (ENGLISCH[k]) assert.ok(ENGLISCH[k].test(m[3]), `${k}: die Zeile sagt nicht, dass die Anleitung englisch ist (${m[3]})`);
    else assert.ok(k === "de" || k === "en", `${k}: neue Sprache -- hat sie eine eigene Anleitung, oder fehlt der Hinweis "auf Englisch"?`);
    // Sie ist die letzte Zeile der Liste, und nicht laenger als die laengste Nachbarin -- sonst bricht
    // sie als einzige auf zwei Zeilen um (im Browser gemessen bei 1280 px).
    const liste = s.slice(s.indexOf('<div class="wlist'), s.indexOf('data-i18n="rg_all"'));
    const texte = [...liste.matchAll(/<p data-i18n="(rg\d)_p"[^>]*>([^<]+)<\/p>/g)].map((x) => [x[1], x[2].replace(/&amp;/g, "&")]);
    assert.strictEqual(texte.at(-1)[0], "rg8", `${k}: die Zeile steht nicht am Ende der Liste`);
    assert.strictEqual(texte.length, 9, `${k}: neun Zeilen`);
    const breite = (t) => [...t].reduce((n, c) => n + (/[　-鿿＀-￯]/.test(c) ? 2 : 1), 0);
    const nachbarn = Math.max(...texte.slice(0, -1).map((x) => breite(x[1])));
    assert.ok(breite(texte.at(-1)[1]) <= Math.max(nachbarn, 50), `${k}: die Beschreibung (${breite(texte.at(-1)[1])}) ist laenger als die laengste Nachbarin (${nachbarn}) und als 50 Zeichen`);
    laengen[k] = breite(texte.at(-1)[1]);
  }
  // Im englischen Woerterbuch der deutschen Seite steht derselbe Text wie auf /en/.
  const en = zeile(lies("en/index.html"));
  assert.ok(lies("index.html").includes(`"rg8_h": ${JSON.stringify(en[2])}, "rg8_p": ${JSON.stringify(en[3])}`), "index.html: das englische Woerterbuch kennt rg8 nicht");
});
