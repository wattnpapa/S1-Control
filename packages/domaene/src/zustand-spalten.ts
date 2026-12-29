/**
 * Die eigenen Spalten im Zustand (KONZEPT-S1-AUSBAU.md §5).
 *
 * Gefaltet wird generisch wie jede Anlage mit Feldern (§3.2). Entfernen setzt
 * `entfernt`: Die Spalte ist ausgeblendet, ihre Werte bleiben an den Einheiten
 * stehen und sind nach dem Wiederherstellen wieder da.
 */

import type { Id } from "./werte.js";
import type { Anlage, Feld, VerworfeneAnlage } from "./zustand.js";

export interface SpalteZustand extends Anlage {
  readonly id: Id;
  readonly name: Feld<string>;
  /** `TEXT`, `ZAHL`, `JANEIN`, `ZEITPUNKT` und, was eine neuere Fassung kennt. */
  readonly art: Feld<string>;
  readonly reihenfolge: Feld<number>;
  /** Fehlt = nie entfernt (§3.2). */
  readonly entfernt?: Feld<boolean>;
  readonly verworfeneAnlagen: readonly VerworfeneAnlage[];
}
