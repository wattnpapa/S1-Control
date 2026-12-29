/**
 * Ein Lesestand: jede Datei und jedes Verzeichnis genau einmal gelesen.
 *
 * Das Packen der Einsatzakte liest den Einsatzordner zweimal: einmal für die
 * Prüfung, aus der `zustandsHash` und Zahl der Ereignisse im Manifest kommen,
 * und einmal für den Inhalt. Schreibt dazwischen ein anderer Arbeitsplatz,
 * nennt das Manifest einen Zustand, den die gepackten Dateien nicht ergeben,
 * und `s1 akte importiere` weist die Akte ab. Bei der Akte am Einsatzende ist
 * das selten; die Sicherung im Takt läuft mitten im Betrieb.
 *
 * Der Lesestand merkt sich deshalb die erste Antwort und gibt sie beim
 * zweiten Mal wieder.
 */

import type { Lesezugriff } from "./dateisystem.js";

/** Hängt den Merker vor ein Dateisystem. Er lebt so lange wie ein Packvorgang. */
export function lesestand(dateisystem: Lesezugriff): Lesezugriff {
  const dateien = new Map<string, Promise<Uint8Array>>();
  const ordner = new Map<string, Promise<readonly string[]>>();
  return {
    async liesAb(pfad, offset) {
      let ganz = dateien.get(pfad);
      if (ganz === undefined) {
        ganz = dateisystem.liesAb(pfad, 0);
        dateien.set(pfad, ganz);
      }
      const bytes = await ganz;
      return offset === 0 ? bytes : bytes.subarray(offset);
    },
    listeVerzeichnis(pfad) {
      const bekannt = ordner.get(pfad);
      if (bekannt !== undefined) return bekannt;
      const neu = dateisystem.listeVerzeichnis(pfad);
      ordner.set(pfad, neu);
      return neu;
    },
  };
}
