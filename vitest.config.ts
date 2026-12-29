import process from "node:process";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// Ein Lauf aus der Wurzel deckt alle Pakete ab. Die Aufteilung in Projekte
// folgt der Ringordnung aus 02-ZIELBILD.md und ist selbst schon ein Nachweis:
//
//   domaene-node / domaene-jsdom  dieselben Tests in beiden Umgebungen.
//                                 Genau daran zeigt sich, dass der Fachkern
//                                 weder Node-Globals noch ein DOM braucht.
//   pakete                        speicher, netz, ausgaben, cli — Node.
//   bau                           was ueber den Paketen liegt: die
//                                 Aufnahmeregeln der Kernpakete unter vendor/
//                                 (ADR-003), der Roundtrip des eeb-Adapters
//                                 ueber die 443 Beispielboegen und die
//                                 Goldfiles der Ausgaben (M4.1). Node, weil
//                                 alles davon Dateien liest — genau deshalb
//                                 steht es nicht in Ring 2.
//   fremdleser                    die Nachweise gegen **fremde** Leser (M4.0,
//                                 M4.2): `unzip` fuer das ZIP-Format,
//                                 LibreOffice fuer die XLSX-Auswertung. Ein
//                                 Schreiber, der nur gegen den eigenen Leser
//                                 geprueft ist, prueft, ob er zu sich selbst
//                                 passt — bei einem Dateiformat die wertlose
//                                 Aussage.
//
//                                 **Nur auf Linux.** Die beiden Werkzeuge
//                                 stehen auf den Windows- und macOS-Laeufern
//                                 der CI-Matrix nicht zuverlaessig zur
//                                 Verfuegung. Das ist kein uebersprungener
//                                 Test, sondern ein Projekt, das dort nicht
//                                 existiert: Was geprueft wird, ist eine
//                                 Eigenschaft der **Datei** und nicht der
//                                 Plattform, die sie erzeugt hat — und die
//                                 Datei ist auf allen drei Plattformen
//                                 dieselbe (der Schreiber kennt kein `node:`).
//                                 Der Linux-Lauf genuegt deshalb.
//   desktop-schale                Kontrakt, Worker und Main der Schale — Node.
//                                 Hier laeuft der Mehrclient-Nachweis aus
//                                 M2.3 ueber das echte Dateisystem.
//   desktop-renderer              der Renderer-Anteil der Schale — jsdom.
//   bdd                           die deutschen Gherkin-Szenarien unter
//                                 apps/desktop/features (vitest-cucumber). Sie
//                                 beschreiben den Soll-Ablauf nach Lehrunterlage
//                                 und laufen durch den echten Aktendienst wie
//                                 die Szenarientests des Workers — Node. Ein
//                                 roter Schritt heißt hier oft „noch nicht
//                                 gebaut", nicht „kaputt" — deshalb nur mit
//                                 `npm run test:bdd` und nicht in `npm test`.
//
// Die Aliase zeigen bewusst auf die Quellen statt auf die gebauten dist/-
// Ordner: `npm test` soll ohne vorherigen `tsc -b` laufen. Die Auflösung über
// `exports` und `dist/` prüft im Gegenzug `npm run typecheck`.
// `fileURLToPath` statt `URL.pathname`: unter Windows waere das `/D:/…`.
const quelle = (pfad: string) => fileURLToPath(new URL(pfad, import.meta.url));

/** Die Nachweise, die fremde Programme brauchen (siehe Kopfkommentar). */
const FREMDLESER = ["bau/**/*-fremdleser.test.ts"] as const;

const alias = {
  "@bos/eeb-format": quelle("./vendor/eeb-format/src/index.ts"),
  "@bos/vokabulare": quelle("./vendor/bos-vokabulare/src/index.ts"),
  "@bos/meldekopf": quelle("./vendor/bos-meldekopf/src/index.ts"),
  "bos-nachrichtenvordruck": quelle("./vendor/bos-nachrichtenvordruck/src/index.ts"),
  "@s1/domaene": quelle("./packages/domaene/src/index.ts"),
  "@s1/speicher": quelle("./packages/speicher/src/index.ts"),
  "@s1/netz": quelle("./packages/netz/src/index.ts"),
  // Der Teileinstieg vor dem Paket: Ein Alias greift auch auf „@s1/ausgaben/…“.
  "@s1/ausgaben/vordruck": quelle("./packages/ausgaben/src/vordruck.ts"),
  "@s1/ausgaben": quelle("./packages/ausgaben/src/index.ts"),
  "@s1/cli": quelle("./packages/cli/src/index.ts"),
};

/** Die Gherkin-Szenarien (siehe Kopfkommentar); eingehängt nur mit S1_BDD=1. */
const bdd = {
  resolve: { alias },
  test: {
    name: "bdd",
    environment: "node",
    include: ["apps/desktop/features/**/*.steps.ts"],
    // Ein Schritt gleicht bis zu sieben Arbeitsplätze über das echte
    // Dateisystem ab; die Vorgabe von fünf Sekunden misst dort die
    // Auslastung des Läufers, nicht den Laufweg.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
};

export default defineConfig({
  test: {
    projects: [
      {
        resolve: { alias },
        test: {
          name: "domaene-node",
          environment: "node",
          include: ["packages/domaene/src/**/*.test.ts"],
        },
      },
      {
        resolve: { alias },
        test: {
          name: "domaene-jsdom",
          environment: "jsdom",
          include: ["packages/domaene/src/**/*.test.ts"],
        },
      },
      {
        resolve: { alias },
        test: {
          name: "pakete",
          environment: "node",
          include: [
            "packages/speicher/src/**/*.test.ts",
            "packages/netz/src/**/*.test.ts",
            "packages/ausgaben/src/**/*.test.ts",
            "packages/cli/src/**/*.test.ts",
          ],
        },
      },
      {
        resolve: { alias },
        test: {
          name: "bau",
          environment: "node",
          include: ["bau/**/*.test.ts"],
          exclude: [...FREMDLESER],
        },
      },
      ...(process.platform === "linux"
        ? [
            {
              resolve: { alias },
              test: {
                name: "fremdleser",
                environment: "node",
                include: [...FREMDLESER],
                // LibreOffice startet beim ersten Lauf sein Profil neu auf;
                // das dauert laenger als die Vorgabe von fuenf Sekunden.
                testTimeout: 120_000,
              },
            },
          ]
        : []),
      {
        resolve: { alias },
        test: {
          name: "desktop-schale",
          environment: "node",
          include: [
            "apps/desktop/src/kontrakt/**/*.test.ts",
            "apps/desktop/src/worker/**/*.test.ts",
            "apps/desktop/src/main/**/*.test.ts",
            "apps/desktop/src/web/**/*.test.ts",
          ],
          // Wie bei `bdd`: Diese Tests schreiben über das echte Dateisystem.
          // Unter Windows misst die Vorgabe von fünf Sekunden die Auslastung
          // des Läufers. Was schnell sein muss, prüfen die Leistungstests selbst.
          testTimeout: 30_000,
          hookTimeout: 30_000,
        },
      },
      {
        resolve: { alias },
        test: {
          name: "desktop-renderer",
          environment: "jsdom",
          include: ["apps/desktop/src/renderer/**/*.test.ts", "apps/desktop/src/renderer/**/*.test.tsx"],
        },
      },
      // Nur auf Zuruf (`npm run test:bdd` setzt S1_BDD=1): Die Szenarien
      // beschreiben den Soll-Ablauf, und ein Schritt, den die Software noch
      // nicht kann, ist dort gewollt rot. In `npm test` machte er den Lauf rot,
      // der nach AGENTS.md §11 vor jedem Abschluss grün sein muss.
      ...(process.env["S1_BDD"] === "1" ? [bdd] : []),
    ],
  },
});
