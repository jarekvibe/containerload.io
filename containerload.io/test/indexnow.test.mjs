// IndexNow (23.12.26, Jareks Go): nach jedem Produktions-Deploy meldet die Function
// netlify/functions/deploy-succeeded.mjs Bing die Seiten, deren Inhalt sich geaendert hat.
// Hier: der offene Schluessel, das Lesen der Sitemap, "geaendert" nach Fingerabdruck, die Form
// der Meldung und der ganze Lauf mit nachgestelltem Netz und Speicher.
//
// node --test test/indexnow.test.mjs
import fs from "node:fs";
import assert from "node:assert";
import test from "node:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { INDEXNOW_KEY, INDEXNOW_HOST, INDEXNOW_BASIS, INDEXNOW_ZIEL, MAX_SEITEN, adressenAusSitemap, geaendert, meldung, fingerabdruck, indexNowLauf } from "../../netlify/functions/lib/indexnow.mjs";

const dir = path.dirname(fileURLToPath(import.meta.url));
const seite = path.join(dir, "..");
const fnDatei = path.join(dir, "..", "..", "netlify", "functions", "deploy-succeeded.mjs");

test("der Schluessel liegt offen im Wurzelverzeichnis der Seite", () => {
  // IndexNow: 8-128 Zeichen aus a-z, A-Z, 0-9 und "-"; die Datei enthaelt genau den Schluessel.
  assert.match(INDEXNOW_KEY, /^[a-zA-Z0-9-]{8,128}$/);
  const datei = path.join(seite, `${INDEXNOW_KEY}.txt`);
  assert.ok(fs.existsSync(datei), "Schluesseldatei fehlt");
  assert.strictEqual(fs.readFileSync(datei, "utf8").trim(), INDEXNOW_KEY, "die Datei enthaelt einen anderen Schluessel");
  // Keine Weiterleitung darf /<schluessel>.txt abfangen (Muster auf eine Ebene unter /).
  const regeln = fs.readFileSync(path.join(seite, "_redirects"), "utf8").split("\n")
    .map((z) => z.trim()).filter((z) => z && !z.startsWith("#")).map((z) => z.split(/\s+/)[0]);
  for (const r of regeln) assert.ok(!/^\/(\*|:[a-z]+)$/i.test(r), `die Regel ${r} faengt die Schluesseldatei ab`);
  assert.strictEqual(INDEXNOW_HOST, "containerload.io");
  assert.strictEqual(INDEXNOW_ZIEL, "https://api.indexnow.org/indexnow");
});

test("gemeldet wird nur, was in der Sitemap steht -- und nur die eigene Seite", () => {
  const xml = fs.readFileSync(path.join(seite, "sitemap.xml"), "utf8");
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  const urls = adressenAusSitemap(xml);
  assert.ok(urls.length > 50, `nur ${urls.length} Adressen aus der Sitemap gelesen`);
  assert.deepStrictEqual(urls, [...new Set(locs)].slice(0, MAX_SEITEN), "nicht jede Adresse der Sitemap, oder nicht in ihrer Reihenfolge");
  for (const u of urls) assert.ok(u.startsWith(`${INDEXNOW_BASIS}/`), u);
  // Fremde Seiten, http und Doppelte fallen weg; &amp; wird zu &.
  const probe = "<urlset><url><loc>https://containerload.io/a</loc></url><url><loc>https://containerload.io/a</loc></url>"
    + "<url><loc>http://containerload.io/b</loc></url><url><loc>https://example.com/c</loc></url>"
    + "<url><loc> https://containerload.io/d?x=1&amp;y=2 </loc></url><url><loc>kaputt</loc></url></urlset>";
  assert.deepStrictEqual(adressenAusSitemap(probe), ["https://containerload.io/a", "https://containerload.io/d?x=1&y=2"]);
  assert.deepStrictEqual(adressenAusSitemap(""), []);
});

test("geaendert heisst: neu oder anderer Fingerabdruck -- nicht erreichbar zaehlt nicht", async () => {
  assert.deepStrictEqual(geaendert({ a: "1", b: "2" }, { a: "1", b: "3", c: "4" }), ["b", "c"]);
  assert.deepStrictEqual(geaendert(null, { a: "1" }), ["a"]);
  assert.deepStrictEqual(geaendert({ a: "1", b: "2" }, { a: "1" }), [], "eine diesmal fehlende Seite gilt als geaendert");
  assert.strictEqual(await fingerabdruck("x"), await fingerabdruck("x"));
  assert.notStrictEqual(await fingerabdruck("x"), await fingerabdruck("y"));
  assert.match(await fingerabdruck("x"), /^[0-9a-f]{64}$/);
});

test("die Meldung hat die Form, die IndexNow verlangt", () => {
  const m = meldung(["https://containerload.io/a", "https://containerload.io/b"]);
  assert.deepStrictEqual(Object.keys(m).sort(), ["host", "key", "keyLocation", "urlList"]);
  assert.strictEqual(m.host, "containerload.io");
  assert.strictEqual(m.key, INDEXNOW_KEY);
  assert.strictEqual(m.keyLocation, `https://containerload.io/${INDEXNOW_KEY}.txt`);
  assert.deepStrictEqual(m.urlList, ["https://containerload.io/a", "https://containerload.io/b"]);
  assert.strictEqual(meldung(Array.from({ length: 12000 }, (_, i) => `https://containerload.io/${i}`)).urlList.length, 10000);
});

test("der ganze Lauf: erst alles, dann nur Geaendertes, nach einer Ablehnung noch einmal", async () => {
  const sitemap = "<urlset>" + ["/", "/ratgeber/a", "/en/guide/b"].map((p) => `<url><loc>https://containerload.io${p}</loc></url>`).join("") + "</urlset>";
  const inhalt = { "https://containerload.io/": "start", "https://containerload.io/ratgeber/a": "a1", "https://containerload.io/en/guide/b": "b1" };
  const netz = { aus: new Set() };
  const holen = async (url) => {
    if (url === "https://containerload.io/sitemap.xml") return sitemap;
    if (netz.aus.has(url)) throw new Error("503");
    if (!(url in inhalt)) throw new Error("404");
    return inhalt[url];
  };
  let gespeichert = null;
  const stand = { get: async () => gespeichert, set: async (o) => { gespeichert = JSON.parse(JSON.stringify(o)); } };
  const gesendet = [];
  let antwort = 200;
  const senden = async (body) => { gesendet.push(body); return antwort; };

  // 1) Erster Lauf: alles ist neu.
  let r = await indexNowLauf({ holen, senden, stand });
  assert.deepStrictEqual(gesendet.pop().urlList, Object.keys(inhalt));
  assert.deepStrictEqual(r, { seiten: 3, gemeldet: 3, fehler: 0, status: 200 });
  assert.strictEqual(Object.keys(gespeichert).length, 3);

  // 2) Nichts geaendert: es geht nichts hinaus.
  r = await indexNowLauf({ holen, senden, stand });
  assert.strictEqual(gesendet.length, 0, "ohne Aenderung wurde trotzdem gemeldet");
  assert.strictEqual(r.gemeldet, 0);

  // 3) Eine Seite geaendert: nur sie.
  inhalt["https://containerload.io/ratgeber/a"] = "a2";
  r = await indexNowLauf({ holen, senden, stand });
  assert.deepStrictEqual(gesendet.pop().urlList, ["https://containerload.io/ratgeber/a"]);

  // 4) Die Meldung wird abgelehnt: der Stand bleibt, der naechste Lauf meldet dieselbe Seite.
  inhalt["https://containerload.io/en/guide/b"] = "b2";
  antwort = 429;
  r = await indexNowLauf({ holen, senden, stand });
  assert.deepStrictEqual(gesendet.pop().urlList, ["https://containerload.io/en/guide/b"]);
  assert.strictEqual(r.gemeldet, 0);
  antwort = 202;
  r = await indexNowLauf({ holen, senden, stand });
  assert.deepStrictEqual(gesendet.pop().urlList, ["https://containerload.io/en/guide/b"], "nach der Ablehnung wurde die Seite nicht noch einmal gemeldet");
  assert.strictEqual(r.gemeldet, 1);

  // 5) Eine Seite ist gerade nicht erreichbar: sie wird nicht gemeldet und behaelt ihren Stand.
  netz.aus.add("https://containerload.io/");
  const vorher = gespeichert["https://containerload.io/"];
  r = await indexNowLauf({ holen, senden, stand });
  assert.strictEqual(gesendet.length, 0);
  assert.strictEqual(r.fehler, 1);
  assert.strictEqual(gespeichert["https://containerload.io/"], vorher);
});

test("die Function: nur Produktion, nur dieser Lauf, nicht von aussen aufrufbar", () => {
  const src = fs.readFileSync(fnDatei, "utf8");
  // Der Dateiname ist der Ausloeser -- umbenannt liefe sie nie.
  assert.strictEqual(path.basename(fnDatei), "deploy-succeeded.mjs");
  assert.ok(src.includes('if (!payload || payload.context !== "production") return new Response(null, { status: 204 });'),
    "Deploy-Previews und Branch-Deploys wuerden ebenfalls melden");
  assert.ok(src.includes("await indexNowLauf({"), "der Lauf aus lib/indexnow.mjs wird nicht benutzt");
  assert.ok(src.includes('getStore("indexnow")'), "der Stand liegt nicht im eigenen Blobs-Speicher");
  assert.ok(!/export const config/.test(src), "eine config mit path machte die Function von aussen aufrufbar");
  assert.ok(!/context\.ip|x-forwarded-for|x-nf-client/i.test(src), "die Function liest Besucherdaten");
  assert.ok(!/process\.env|Netlify\.env/.test(src), "die Function braucht keinen Schluessel aus der Umgebung -- der IndexNow-Schluessel ist offen");
  assert.ok(/AbortSignal\.timeout/.test(src), "Abrufe ohne Frist koennen die Function haengen lassen");
});
