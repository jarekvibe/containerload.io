// IndexNow: nach jedem Produktions-Deploy bekommen Bing und die anderen IndexNow-Suchmaschinen
// (Yandex, Seznam, Naver ...) die Adressen gemeldet, deren Inhalt sich geaendert hat. Bing nennt
// es seine erste Empfehlung fuer containerload.io, und Bing ist der Suchkanal, der am meisten
// bringt (Dezember 2026: 57 Klicks in 11 Tagen, Google 78 in 28) -- ChatGPT und Copilot suchen
// ueber Bing.
//
// Was "geaendert" heisst, entscheidet der Inhalt, nicht das Datum: jede Seite der Sitemap wird
// abgerufen, ihr Fingerabdruck (SHA-256) mit dem Stand des letzten Laufs verglichen, und nur was
// neu ist oder anders aussieht, wird gemeldet. IndexNow will genau das (geaenderte Adressen, nicht
// jedes Mal alle), und die lastmod-Daten der Sitemap werden von Hand gepflegt -- sie sagen nicht
// zuverlaessig, was sich bewegt hat. Beim allerersten Lauf ist alles neu: dann geht die ganze
// Sitemap hinaus, und das ist fuer den Anfang so vorgesehen.
//
// Der Schluessel ist KEIN Geheimnis: er liegt offen unter https://containerload.io/<KEY>.txt,
// damit die Suchmaschine pruefen kann, dass die Meldung von der Seite selbst kommt.
// Es verlaesst nichts die Seite ausser den eigenen Adressen -- keine Besucherdaten, keine IP.

export const INDEXNOW_KEY = "58f752986601dd6185537d7c0427db46";
export const INDEXNOW_HOST = "containerload.io";
export const INDEXNOW_BASIS = `https://${INDEXNOW_HOST}`;
export const INDEXNOW_ZIEL = "https://api.indexnow.org/indexnow";
// Obergrenzen: IndexNow nimmt bis 10.000 Adressen je Meldung; die Sitemap hat rund hundert.
// Mehr als MAX_SEITEN wird nicht abgerufen -- eine aus dem Ruder gelaufene Sitemap soll die
// Funktion nicht minutenlang beschaeftigen.
export const MAX_SEITEN = 500;
export const GLEICHZEITIG = 8;

// Die Adressen aus der Sitemap -- nur die eigene Seite, ohne Doppelte, in Sitemap-Reihenfolge.
export function adressenAusSitemap(xml) {
  const aus = [];
  const gesehen = new Set();
  for (const m of String(xml || "").matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    const url = m[1].replace(/&amp;/g, "&");
    let u;
    try { u = new URL(url); } catch { continue; }
    if (u.protocol !== "https:" || u.host !== INDEXNOW_HOST) continue;
    if (gesehen.has(u.href)) continue;
    gesehen.add(u.href);
    aus.push(u.href);
  }
  return aus.slice(0, MAX_SEITEN);
}

// Was seit dem letzten Lauf neu ist oder einen anderen Fingerabdruck hat. Eine Seite, die
// diesmal nicht abgerufen werden konnte (neu[url] fehlt), gilt NICHT als geaendert.
export function geaendert(alt, neu) {
  const a = alt && typeof alt === "object" ? alt : {};
  return Object.keys(neu || {}).filter((url) => a[url] !== neu[url]);
}

// Der Inhalt der Meldung, wie IndexNow ihn als JSON erwartet.
export function meldung(urls) {
  return {
    host: INDEXNOW_HOST,
    key: INDEXNOW_KEY,
    keyLocation: `${INDEXNOW_BASIS}/${INDEXNOW_KEY}.txt`,
    urlList: urls.slice(0, 10000),
  };
}

export async function fingerabdruck(text) {
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(String(text)).digest("hex");
}

// Ein Lauf. holen(url) liefert den Seitentext oder wirft; senden(body) liefert den HTTP-Status
// der Meldung; stand ist der gespeicherte Stand ({ get(), set(obj) }). Alles uebergeben, damit
// der Test den Lauf ohne Netz und ohne Blobs nachstellen kann.
// Der neue Stand wird NUR gespeichert, wenn die Meldung angenommen wurde (200/202) -- sonst
// kaeme dieselbe Aenderung beim naechsten Deploy nicht noch einmal.
export async function indexNowLauf({ holen, senden, stand, log = () => {} }) {
  const xml = await holen(`${INDEXNOW_BASIS}/sitemap.xml`);
  const urls = adressenAusSitemap(xml);
  const neu = {};
  let fehler = 0;
  for (let i = 0; i < urls.length; i += GLEICHZEITIG) {
    await Promise.all(urls.slice(i, i + GLEICHZEITIG).map(async (url) => {
      try { neu[url] = await fingerabdruck(await holen(url)); } catch { fehler++; }
    }));
  }
  const alt = (await stand.get()) || {};
  const liste = geaendert(alt, neu);
  if (!liste.length) {
    log(`indexnow: ${urls.length} Seiten, nichts geaendert${fehler ? `, ${fehler} nicht erreichbar` : ""}`);
    return { seiten: urls.length, gemeldet: 0, fehler, status: null };
  }
  const status = await senden(meldung(liste));
  const ok = status === 200 || status === 202;
  if (ok) await stand.set({ ...alt, ...neu });
  log(`indexnow: ${urls.length} Seiten, ${liste.length} gemeldet, Antwort ${status}${fehler ? `, ${fehler} nicht erreichbar` : ""}`);
  return { seiten: urls.length, gemeldet: ok ? liste.length : 0, fehler, status };
}
