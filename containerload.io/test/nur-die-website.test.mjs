// Netlify veroeffentlicht den ganzen Ordner containerload.io/. Was dort nur fuers Projekt liegt
// (Notizen, Tests, Alt-Dateien), nimmt der Build-Befehl in netlify.toml vorher heraus.
import test from "node:test";
import assert from "node:assert";
import { readFileSync, readdirSync, existsSync } from "node:fs";

const ordner = new URL("../", import.meta.url);
const toml = readFileSync(new URL("../../netlify.toml", import.meta.url), "utf8");
const befehl = toml.match(/^\s*command = "([^"]+)"/m)[1];
const weg = befehl.split("rm -rf ")[1].split(" ").map((p) => p.replace(/^containerload\.io\//, ""));

test("Notizen, Tests und Alt-Dateien gehen nicht online", () => {
  const intern = readdirSync(ordner).filter((f) => /\.md$|^test$|^app-alt-/.test(f));
  assert.ok(intern.includes("CLAUDE.md") && intern.includes("test"));
  for (const f of intern) assert.ok(weg.includes(f), f + " wuerde veroeffentlicht");
});

test("herausgenommen wird nur, was die Website nicht braucht", () => {
  const seiten = readdirSync(ordner, { recursive: true }).map(String)
    .filter((f) => /\.(html|js|xml|txt|webmanifest)$|^_redirects$/.test(f) && !weg.some((w) => f === w || f.startsWith(w + "/")));
  for (const w of weg) {
    assert.ok(existsSync(new URL(w, ordner)), w + " gibt es nicht (Tippfehler?)");
    if (w === "test") continue;
    const stamm = w.replace(/\.html$/, "");
    if (w.endsWith(".md")) continue; // Kommentare im Quelltext nennen CLAUDE.md, verlinkt ist sie nicht
    for (const s of seiten) assert.ok(!readFileSync(new URL(s, ordner), "utf8").includes(stamm), s + " braucht " + w);
  }
});
