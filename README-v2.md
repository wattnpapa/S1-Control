# S1-Control v2 — der neue Baum

Dieses Dokument beschreibt den Baum, der auf dem Branch `v2-architektur`
entsteht. Der v1-Code liegt unverändert daneben unter `legacy-v1/` und wird
nicht mehr gebaut; auf `main` steht er weiterhin allein in der Wurzel.
Verbindlich sind `docs/v2/02-ZIELBILD.md`, `docs/v2/05-UMSETZUNGSPLAN.md` und
`docs/v2/adr/ADR-003-geteilter-kern-eeb-format.md`.

## Warum `legacy-v1/`

Die Zielstruktur aus 02-ZIELBILD.md legt `packages/` und `apps/` samt einer
eigenen Wurzel-`package.json` in das Wurzelverzeichnis. Zwei
Wurzel-`package.json` nebeneinander gibt es nicht. 02-ZIELBILD.md nennt
`legacy-v1/` ausdrücklich als Option; die Verschiebung geschah per `git mv`,
die Historie jeder Datei bleibt also erhalten. v1 wird nur noch gelesen —
STAN-Daten, Zeichen-Inferenz und die BDD-Szenarien werden daraus herausgelöst.

## Aufbau

```
S1-Control/
  package.json          npm-Workspaces, ESM
  tsconfig.json         Solution-Datei für `tsc -b`
  tsconfig.base.json    gemeinsame Compileroptionen
  eslint.config.mjs     die Ringgrenzen, maschinell erzwungen
  vitest.config.ts      vier Testprojekte (node und jsdom)
  bau/kern-bauen.mjs    baut das Submodul nach vendor/eeb-format/dist
  packages/
    domaene/  speicher/  netz/  ausgaben/  cli/
  apps/desktop/         Electron-Main, Preload, Renderer, Worker
                        + src/web: die Web-Schale (ADR-005)
  Dockerfile            Laufbild der Web-Schale; docker-compose.yml haengt Share und Daten ein
  vendor/eeb-format/      git-Submodul, geteilt mit erfassungsbogen.app
  docs/v2/              Zielbild, Umsetzungsplan, ADRs
  legacy-v1/            v1 als Referenz, wird nicht gebaut
```

Alle Pakete sind derzeit **Gerüste**: je eine kleine, fachlich sinnvolle
Funktion mit Test. Der Fachinhalt kommt ab M0.2.

## Die vier Ringe

Grundregel: jeder Ring darf nur **nach innen** importieren, nie nach außen.

| Ring | Paket | erlaubt | verboten |
|---|---|---|---|
| 1 | `@bos/eeb-format` | reines TypeScript | `node:`, DOM, React, Electron (im Kern-Repo geprüft) |
| 2 | `@s1/domaene` | `@bos/eeb-format` | `node:`, DOM, React, Electron, andere `@s1/*` |
| 3 | `@s1/speicher` | `node:fs`, `node:crypto`, `@s1/domaene` | DOM, React, Electron, `@s1/ausgaben`, `@s1/cli` |
| 3 | `@s1/netz` | `node:dgram`, `@s1/domaene` | DOM, React, Electron, `@s1/ausgaben`, `@s1/cli` |
| 3 | `@s1/ausgaben` | `@s1/domaene`, `@bos/eeb-format` | `node:`, Electron, React, `@s1/speicher`, `@s1/netz`, `@s1/cli` |
| 3 | `@s1/cli` | alle `@s1/*`, `node:` | Electron, React |
| 4 | `apps/desktop` | alles nach innen | Main-Prozess zieht keine Renderer-Bibliotheken; kein Paket importiert aus `apps/*` |

Die Grenzen stehen an **drei** Stellen, damit keine einzelne umgangen werden
kann:

1. **ESLint** (`eslint.config.mjs`, `@typescript-eslint/no-restricted-imports`)
   fängt jeden verbotenen Import — auch die Kernmodulnamen ohne `node:`-Präfix.
2. **TypeScript**: `packages/domaene/tsconfig.json` setzt `"types": []` und
   lässt `"DOM"` aus `lib` weg. Damit scheitert schon die Typprüfung an
   `process`, `document` oder `fetch` — selbst ohne Import.
3. **Vitest**: `@s1/domaene` läuft in zwei Projekten, einmal unter `node` und
   einmal unter `jsdom`. Wer eine Plattform-API zur Laufzeit braucht, fällt in
   einem der beiden Läufe durch.

## Das Submodul `vendor/eeb-format`

`@bos/eeb-format` ist der geteilte Kern mit erfassungsbogen.app (ADR-003) und hängt
als git-Submodul unter `vendor/eeb-format`. Er ist zugleich ein npm-Workspace,
`@s1/domaene` und `@s1/ausgaben` binden ihn per `"file:../../vendor/eeb-format"`
ein und rufen ihn tatsächlich auf.

> **Offen:** Das Kern-Repo hat noch **kein** GitHub-Remote — Johannes hat es
> bewusst noch nicht freigegeben. `.gitmodules` zeigt deshalb auf den lokalen
> Pfad `/Users/johannes/Developer/eeb-format`. Diese URL **muss umgeschrieben
> werden**, sobald das Remote existiert:
>
> ```bash
> git submodule set-url vendor/eeb-format git@github.com:<konto>/eeb-format.git
> git submodule sync --recursive
> ```
>
> Bis dahin ist der Submodul-Checkout in der CI nicht auflösbar; der Workflow
> `.github/workflows/build-v2.yml` läuft deswegen ausschließlich manuell (siehe
> dort).

Der Kern wird nach `vendor/eeb-format/dist/` gebaut, bevor irgendetwas anderes
läuft. Das erledigt `bau/kern-bauen.mjs` als `postinstall` der Wurzel — nicht
das `prepare`-Skript des Kerns, weil neuere npm-Versionen Install-Skripte von
Abhängigkeiten nicht mehr ungefragt ausführen.

## Erste Schritte

Voraussetzung: Node 24 (`.nvmrc`). Die `.npmrc` zeigt bewusst auf die
öffentliche npm-Registry, weil global eine CodeArtifact-Registry konfiguriert
ist.

```bash
git submodule update --init --recursive
npm install            # installiert und baut anschließend vendor/eeb-format

npm run typecheck      # tsc -b über alle Projekte, mit echten Emits
npm run lint           # die Ringgrenzen
npm test               # alle Pakete; @s1/domaene unter node und jsdom
npm run test:bdd       # die deutschen Gherkin-Szenarien (Soll-Ablauf, siehe „Tests“)
npm run build          # Renderer (Vite) + Main/Preload (esbuild)
npm start              # leeres Electron-Fenster
npm run start:rauchprobe   # startet, meldet den Fensterzustand, beendet sich
S1_SHARE=/pfad/zum/share npm run start:web   # dieselbe Anwendung im Browser (ADR-005)
```

Zwei Kleinigkeiten machen `tsc -b` gegen einen geleerten Baum robust, und
beide sind aus einem echten Fehlschlag entstanden, nicht aus Vorsicht:
`tsconfig.base.json` löst die eigenen `@s1/*`-Pakete per `paths` über die
Quellen auf (die `exports` zeigen auf `dist/`, das es vor dem ersten Bau nicht
gibt), und jedes Projekt legt seinen `tsBuildInfoFile` in den eigenen
Ausgabeordner (wer `dist/` löscht, löscht den Bauzustand mit — sonst hält sich
`tsc -b` für fertig und emittiert nichts). Zur Laufzeit bleibt es beim
gewöhnlichen Weg über `node_modules` und `exports`.

`npm run typecheck` ist ein echter `tsc -b`: nach dem Lauf liegen in jedem
Paket `dist/index.js` und `dist/index.d.ts`. Die Wurzel-`tsconfig.json` ist
eine Solution-Datei; sie enthält selbst keine Quellen, baut aber über ihre
Referenzen alle sechs Projekte in Abhängigkeitsreihenfolge.

### Tests

Neben `npm test` laufen mit `npm run test:bdd` die deutschen Gherkin-Szenarien
unter `apps/desktop/features/` (Vitest-Projekt `bdd`, Runner
`@amiceli/vitest-cucumber`) durch den echten Aktendienst mit einem Arbeitsplatz
je Stelle, so wie die Szenarientests des Workers. Sie beschreiben den
Soll-Ablauf nach Lehrunterlage und Stabsdienstordnung — ein roter Schritt
heißt „noch nicht gebaut“ und hält deshalb `npm test` nicht an
(`S1_BDD_ALLE_SCHRITTE=1` lässt auch die Schritte nach dem ersten roten laufen).

### Warum zwei TypeScript-Einträge

Gebaut und typgeprüft wird mit TypeScript 7 (`@typescript/native`, liefert das
`tsc` auf dem Pfad). TypeScript 7 bringt keine JavaScript-Compiler-API mehr
mit, `typescript-eslint` bricht damit beim Laden ab. Deshalb steht zusätzlich
die Kompatibilitätsschiene `"typescript": "npm:@typescript/typescript6"` im
Baum — genau wie im Kern-Repo. Sie fällt weg, sobald `typescript-eslint`
TypeScript 7 unterstützt.

### Warum esbuild statt tsup

02-ZIELBILD.md nennt tsup für Main und Preload. tsup bringt für
Typdeklarationen eine eigene TypeScript-Schiene mit und wäre damit die dritte
TypeScript-Fassung im Baum. Die Schale braucht überhaupt keine
Deklarationsdateien — sie wird nie importiert, sondern nur gestartet. Übrig
bleibt reines Bündeln, und das erledigt esbuild direkt. Die Typprüfung macht
ohnehin `tsc -b`, nicht der Bündler.

Zwei Ausgabeformate mit Absicht: `out/main.mjs` als ESM (Electron 43 lädt
ESM-Main), `out/preload.cjs` als CommonJS (Preload-Skripte werden in der
Sandbox nur als CommonJS geladen).

### Web-Schale und Docker (ADR-005)

Derselbe Kern laeuft auch ohne Electron: `apps/desktop/src/web/` ist eine
zweite Schale in Ring 4, die den gebauten Renderer ueber HTTP ausliefert und
die Rufe des Browsers an dieselbe `Vermittlung`, denselben `Arbeiterhof` und
dieselben Worker reicht wie der Main. Sie ist fuer die Rechner der
Fuehrungsstelle gedacht, auf denen sich nichts installieren laesst, und laeuft
im **Mischbetrieb** neben den Desktop-Arbeitsplaetzen auf demselben Share.

Fachlich ist die Web-Schale kein Server, sondern ein Rechner mit mehreren
Arbeitsplaetzen: **Jeder Browser ist ein Arbeitsplatz** mit eigener
`clientId`, eigenem Spiegel, eigenen Ereignisdateien und eigenem Undo-Stapel.
Die Zuordnung ist ein `HttpOnly`-Cookie; der Share-Pfad kommt vom Dienst und
ist im Browser nicht umstellbar; der Anzeigename wird zum Akteur der
Ereignisse. Der Datenpfad bleibt unveraendert — auf dem Share sieht ein
Browser aus wie ein weiterer Windows-Rechner. Der Staerke-Monitor ist unter
`/#monitor` erreichbar (ein zweiter Reiter oder ein Fernseher mit Browser).

| Variable | Bedeutung | Vorgabe |
|---|---|---|
| `S1_SHARE` | Wurzel des Shares (Pflicht) | — |
| `S1_DATEN` | Profile, Spiegel, Protokoll der Web-Arbeitsplaetze | `~/.s1-control-web` |
| `S1_WEB_HOST` / `S1_WEB_PORT` | Adresse und Port | `127.0.0.1` / `8080` |
| `S1_WEB_GNADENFRIST_S` | wie lange ein Arbeitsplatz ohne Browser offen bleibt | `120` |
| `S1_APP_VERSION` | Programmversion fuer Praesenz und Statuszeile | `0.0.0` |
| `S1_WEB_ZUGANG` | `offen` oder `anmeldung` (ADR-006) | `offen` |
| `S1_WEB_ANMELDENAME` / `S1_WEB_PASSWORT` | der gemeinsame Zugang bei `anmeldung` (Passwort mind. 12 Zeichen) | — |
| `S1_WEB_SITZUNG_H` | Lebensdauer einer Sitzung ab letzter Nutzung, Stunden | `12` |
| `S1_WEB_HINTER_PROXY` / `S1_WEB_SICHER` | `1`: hinter einem TLS-Proxy / Sitzungscookie immer `Secure` | — |
| `S1_SICHERUNG_ZIEL` | vorhandener Ordner fuer die automatische Sicherung der Einsatzakten; leer = aus | — |
| `S1_SICHERUNG_TAKT_MIN` | Takt der Sicherung in Minuten, 5 bis 240 | `30` |
| `S1_SICHERUNG_ANZAHL` | wie viele Sicherungen je Einsatz bleiben | `24` |
| `S1_SICHERUNG_EXCEL` | `1`: die Einheitenliste als Excel-Datei dazu | — |

Im Container (`Dockerfile`, zwei Stufen; das Laufbild enthaelt nur Node und
`out/`) sind `S1_SHARE=/share` und `S1_DATEN=/daten` vorbelegt. Die
`docker-compose.yml` haengt das Share auf zwei Wegen ein: als Bind-Mount eines
auf dem Host bereits eingehaengten SMB-Shares, oder — auskommentiert — als
Docker-Volume mit dem cifs-Treiber und Zugangsdaten aus `.env`
(Vorlage `.env.beispiel`). Betrieb und Grenzen: `docs/v2/BETRIEB.md`.

```bash
git submodule update --init --recursive   # der Bau-Kontext ist eine Kopie des Arbeitsbaums
docker compose up -d --build              # http://<rechner>:8080
```

Drei Wege, mehr nicht: `POST /ruf` (ein Ruf, eine Antwort), `GET
/mitteilungen` (Server-Sent Events fuer die Mitteilungen), `GET /...` (der
Renderer). Keine Anmeldung — wer den Dienst im Netz der Fuehrungsstelle
erreicht, arbeitet mit, wie auf dem Share jeder schreibt, der das Verzeichnis
sieht; Rufe werden nur aus derselben Herkunft angenommen. Was im Browser
fehlt: PDF-Ausgaben der Listen (sie brauchen `printToPDF` aus Electron; HTML
und XLSX gehen), die Kamera und das Oeffnen des Monitors als eigenes Fenster.
Der Nachrichtenvordruck ist die Ausnahme: Er entsteht mit jsPDF im Worker und
damit auch im Browser als PDF (ADR-008); der Automatikdruck geht dort nur in
ein Verzeichnis, nicht an einen Drucker.

Fuer die zentrale Bereitstellung im Internet gibt es eine zuschaltbare
Anmeldung mit einem gemeinsamen Zugang (`S1_WEB_ZUGANG=anmeldung`, ADR-006);
`docker-compose.internet.yml` stellt den Dienst dafuer hinter Caddy mit
automatischem TLS (`docker compose -f docker-compose.internet.yml up -d
--build`, Zugangsdaten und `S1_DOMAIN` in `.env`). Einrichtung und Grenzen:
`docs/v2/BETRIEB.md`, „Bereitstellung im Internet mit Anmeldung“.

**Verbindungsausfall.** Die Web-Schale zeigt den Kontakt zum Dienst ehrlich an
(„Keine Verbindung zum Dienst seit …"), sperrt dann Schreibaktionen und lädt
nach der Wiederverbindung neu. Ein **Offline-Schreiben ohne Dienst ist nicht
vorgesehen** — Datenintegrität geht vor Funktionsumfang; Begründung und
Grenzen in ADR-007. Schreibrufe tragen eine Anfrage-ID, damit eine Wiederholung
nach verlorener Antwort nichts doppelt anlegt.

### Der Demo-Einsatz

In der Einsatzauswahl legt „Demo-Einsatz" ohne Maske einen Übungseinsatz an
und öffnet ihn; das dauert etwa eine Viertelminute. Er beginnt zwölf Stunden
vor dem Klick und trägt, was die Anwendung kann: zwölf Abschnitte, 28
Einheiten mit rund 195 Kräften aus neun Organisationen, die Führungsstelle mit
Schichtplan, acht Rufgruppen mit Funkproben, 21 Nachrichten in allen Stationen
des Wegs, Unterkünfte, Verpflegung und Sofortbedarf, sechs Anforderungen und
das Einsatztagebuch dazu. Ein zweiter Demo-Einsatz am selben Tag heißt „… 2".

25 der Einheiten melden sich mit einem **Übungsbogen** an: vierzehn THW-Bögen
der Regionalstelle Oldenburg (acht davon OV Oldenburg), dazu Feuerwehr,
Katastrophenschutz Niedersachsen, DLRG, DRK, JUH, MHD, ASB und Bundeswehr. Die
Bögen stammen aus `wattnpapa/erfassungsbogen` und liegen unter
`apps/desktop/src/worker/demo/boegen/` (`HERKUNFT.md` dort). Die Übernahme legt
jede Einheit mit Personen, Fahrzeugen, Funkrufnamen und Sofortbedarf an, wie am
Meldekopf.

Das Drehbuch liegt in `apps/desktop/src/worker/demo/` und besteht aus rund 590
Schritten, gebaut mit den Schrittbauern der Oberfläche. Ein kurzlebiger
Arbeiter mit gestellter Uhr spielt sie über den Aktendienst ein, sodass jedes
Ereignis die Wanduhr seines Schritts trägt; danach öffnet der Einsatz wie
jeder andere. Wer ein Feature baut, erweitert das Drehbuch mit (`AGENTS.md`
§13); `demoeinsatz.test.ts` scheitert, wenn eine Ereignisart des Katalogs im
Demo-Einsatz fehlt. Andere Einheiten: Bogen nach `boegen/` legen und in
`demoeinheiten.ts` eintragen.

### Die Rauchprobe

`S1_SMOKE=1` lässt die Schale sich selbst beenden, sobald das Fenster sichtbar
ist. Sie meldet vorher Sichtbarkeit, Titel, Größe und den aus dem Renderer
zurückgelesenen Text und beendet sich mit Exitcode 0. Damit ist ein
erfolgreicher Start ohne Zuschauer belegbar — auch in einem Skript.
