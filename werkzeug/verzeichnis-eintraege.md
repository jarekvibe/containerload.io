# Einträge in Verzeichnissen für KI-Anschlüsse — vorbereitet, nicht eingereicht

Stand 29.11.26. **Nichts hiervon ist eingereicht.** Ein Eintrag ist Auftritt nach außen unter
Jareks Namen und darum seine Entscheidung. Diese Datei hält die Texte bereit, damit das
Einreichen dann Abschreiben ist.

Was die Verzeichnisse verlangen, stammt aus einer Websuche vom 29.11.26 (teils Berichte Dritter).
**Vor dem Einreichen die aktuelle Anleitung des jeweiligen Verzeichnisses lesen.**

## Die Angaben (überall dieselben)

| Feld | Inhalt |
|---|---|
| Name | ContainerLoad |
| Adresse | `https://containerload.io/mcp` |
| Art | Remote MCP server, Streamable HTTP, zustandslos |
| Anmeldung | keine (kein Konto, kein Schlüssel) |
| Werkzeug | `plan_load` — nur lesend (`readOnlyHint: true`), mit Titel |
| Anleitung | `https://containerload.io/en/guide/ai-assistant-connector` (deutsch: `/ratgeber/ki-assistent-anschluss`) |
| Datenschutz | `https://containerload.io/en/privacy` (deutsch: `/datenschutz`), Abschnitt 2 |
| Für Programme | `https://containerload.io/openapi.json`, `https://containerload.io/llms.txt` |
| Symbol | `https://containerload.io/apple-touch-icon.png` (oder `favicon.svg`) |
| Kategorien | Logistics · Shipping & freight · Supply chain · Calculators |
| Preis | kostenlos |
| Kontakt | **offen** — welche Adresse genannt wird, entscheidet Jarek |

**Kurzbeschreibung** (92 Zeichen; das offizielle Register erlaubt höchstens 100):

> Plan container and truck loads with a real 3D packing engine; returns a link to the 3D plan.

**Beschreibung, englisch:**

> ContainerLoad calculates how a cargo list fits into shipping containers or trucks. The assistant
> sends the cargo as plain text ("22 pallets 120x80x100 300kg not stackable; 6 boxes 60x40x40 12kg")
> and gets back how many containers are needed, the pieces and weight in each one, whether weight
> or space is the limit, and a link that opens exactly this plan as a free interactive 3D view —
> no account needed. Sea freight (20ft/40ft standard, high cube, open top, flat rack, reefer) and
> road freight (trailer, swap body, rigid truck, 7.5 t, van). The numbers come from the same packing
> engine as the calculator on containerload.io, not from the language model. Free, no API key.
> Geometric estimate only: it does not check load securing, axle loads or stability.

**Beschreibung, deutsch:**

> ContainerLoad rechnet aus, wie eine Ladungsliste in Seecontainer oder LKW passt. Der Assistent
> schickt die Ladung als Text („22 Paletten 120x80x100 300kg nicht stapelbar; 6 Kartons 60x40x40 12kg“)
> und bekommt zurück, wie viele Container nötig sind, was in jedem steht und wiegt, ob Gewicht oder
> Platz die Grenze ist — und einen Link, der genau diesen Plan als kostenlose 3D-Ansicht öffnet, ohne
> Konto. Die Zahlen kommen aus demselben Packer wie der Rechner auf containerload.io, nicht aus dem
> Sprachmodell. Kostenlos, ohne Schlüssel. Rein geometrische Schätzung: keine Prüfung von
> Ladungssicherung, Achslasten oder Standsicherheit.

**Beispiel-Fragen** (alle drei am 29.11.26 durch den Rechner geschickt — die Antworten in Klammern):

1. *Do 34 pallets 120x80x110 cm at 800 kg each, not stackable, fit into a 40-foot high cube?*
   (Nein: 2 Container, 40′ HC mit 23 + 20′ GP mit 11.)
2. *I have 60 boxes 60x40x40 cm at 15 kg and 18 Euro pallets 120x80x150 cm at 400 kg, not stackable.
   How many 20-foot containers do I need?* (2 × 20′ GP — oder alles in 1 × 40′ GP.)
3. *Plan a truck load: 33 Euro pallets 120x80x160 cm, 500 kg each, not stackable, on a curtainsider
   trailer.* (Alle 33 auf einem Planensattel, 16.500 von 24.000 kg.)

**Was übertragen wird** (für Formulare, die danach fragen): Der Ladungstext geht an den Server von
ContainerLoad, wird dort gerechnet und nicht gespeichert. Gezählt wird eine Zahl je Tag, ohne
IP-Adresse und ohne Inhalt. Keine Nutzerkonten, keine Cookies, keine Weitergabe.

## Wo eintragen

1. **Das offizielle MCP-Register** (`registry.modelcontextprotocol.io`). Laut mehreren Berichten die
   Quelle, aus der andere Verzeichnisse (Glama, PulseMCP, Smithery) lesen — also zuerst hier.
   Braucht: die Datei `server.json` (Entwurf unten), das Programm `mcp-publisher` und eine Anmeldung,
   die zum Namen passt:
   - mit dem GitHub-Konto → Name `io.github.jarekvibe/containerload` (der einfache Weg), oder
   - mit einem Nachweis über die Domain (DNS-Eintrag oder Datei auf der Seite) → Name
     `io.containerload/…`. Sieht besser aus, braucht aber ein Schlüsselpaar, dessen privater Teil
     nirgends im Repository stehen darf.
2. **Das Verzeichnis von Anthropic (Claude).** Einreichen über `claude.ai/directory/manage`; laut
   Anleitung kann das jeder mit einem bezahlten Claude-Tarif. Pflicht ist, dass jedes Werkzeug einen
   Titel und `readOnlyHint` oder `destructiveHint` trägt — **das erfüllt `plan_load` schon**. Der
   Server wird automatisch geprüft und als „Community"-Connector gelistet.
3. **Glama, Smithery, mcp.so.** Kostenlos. Glama und Smithery lesen GitHub bzw. das Register und
   lassen einen Eintrag „übernehmen"; mcp.so nimmt Einträge über ein Formular bzw. ein GitHub-Issue.
   PulseMCP nimmt laut eigener Seite derzeit nichts direkt an.
4. **ChatGPT.** Nicht nachgeschlagen. Vorher einmal selbst ausprobieren — die Anleitung auf der Seite
   sagt ehrlich, dass wir das noch nicht getan haben.

## Entwurf `server.json` für das offizielle Register

Nicht gegen das aktuelle Schema geprüft (die Seite des Registers ist aus der Arbeitsumgebung nicht
erreichbar; Beispiele im Netz nennen die Schema-Fassung 2025-10-17). `mcp-publisher validate` sagt,
ob etwas fehlt.

```json
{
  "$schema": "https://static.modelcontextprotocol.io/schemas/2025-10-17/server.schema.json",
  "name": "io.github.jarekvibe/containerload",
  "title": "ContainerLoad",
  "description": "Plan container and truck loads with a real 3D packing engine; returns a link to the 3D plan.",
  "version": "1.0.0",
  "websiteUrl": "https://containerload.io/en/guide/ai-assistant-connector",
  "remotes": [
    { "type": "streamable-http", "url": "https://containerload.io/mcp" }
  ]
}
```

`version` ist die des Servers (`SERVER.version` in `netlify/functions/lib/mcp.mjs`).

## Was nur Jarek kann

- entscheiden, **ob** und **wo** eingetragen wird, und welche Kontaktadresse dort steht;
- sich bei GitHub bzw. Claude anmelden und den Eintrag abschicken;
- ChatGPT einmal ausprobieren (danach den Satz auf den beiden Anleitungs-Seiten und im Test ändern).
