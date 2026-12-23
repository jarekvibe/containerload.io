// Laeuft nach jedem fertigen Deploy (Netlify-Ereignis "deploy-succeeded": der Dateiname IST
// der Ausloeser) und meldet Bing per IndexNow die Seiten, deren Inhalt sich geaendert hat --
// siehe lib/indexnow.mjs. Nur fuer die Produktion: Deploy-Previews und Branch-Deploys laufen
// unter einer anderen Adresse, und gemeldet wird ohnehin nur containerload.io.
//
// Die Nutzlast ist das Deploy-Objekt der Netlify-API (payload.context = "production",
// "deploy-preview" oder "branch-deploy"). Die Function ist von aussen nicht aufrufbar:
// Netlify signiert das Ereignis und prueft es vor dem Aufruf.
import { INDEXNOW_ZIEL, indexNowLauf } from "./lib/indexnow.mjs";

const mitFrist = (ms) => (typeof AbortSignal !== "undefined" && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);

export default async (req) => {
  let payload = null;
  try { ({ payload } = await req.json()); } catch {}
  if (!payload || payload.context !== "production") return new Response(null, { status: 204 });
  try {
    const { getStore } = await import("@netlify/blobs");
    const store = getStore("indexnow");
    await indexNowLauf({
      holen: async (url) => {
        const r = await fetch(url, { signal: mitFrist(8000), headers: { "user-agent": "containerload-indexnow" } });
        if (!r.ok) throw new Error(String(r.status));
        return r.text();
      },
      senden: async (body) => {
        const r = await fetch(INDEXNOW_ZIEL, {
          method: "POST",
          headers: { "content-type": "application/json; charset=utf-8" },
          body: JSON.stringify(body),
          signal: mitFrist(10000),
        });
        return r.status;
      },
      stand: {
        get: () => store.get("stand", { type: "json" }),
        set: (obj) => store.setJSON("stand", obj),
      },
      log: (s) => console.log(s),
    });
  } catch (e) {
    console.error("indexnow:", e && e.message);
  }
  return new Response(null, { status: 204 });
};
