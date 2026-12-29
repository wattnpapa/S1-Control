/**
 * Die automatische Sicherung im Kontrakt (KONZEPT-S1-AUSBAU.md §7).
 *
 * Eine Einstellung des Arbeitsplatzes und kein Ereignis: Wohin dieser Rechner
 * sichert, geht die anderen nichts an, und die Akte soll nicht davon
 * erzählen, dass sie kopiert wurde. Der Stand reist im Lagebild, weil
 * Statuszeile und Diagnose ihn zeigen.
 */

import { z } from "zod";

/** Der Takt in Minuten. */
export const SICHERUNG_TAKT_MIN = 5;
export const SICHERUNG_TAKT_MAX = 240;
export const SICHERUNG_TAKT_VORGABE = 30;
/** Wie viele Sicherungen je Einsatz und Arbeitsplatz liegen bleiben. */
export const SICHERUNG_ANZAHL_MAX = 999;
export const SICHERUNG_ANZAHL_VORGABE = 24;

/**
 * Großzügig geprüft: Ein Wert außerhalb der Grenzen soll nicht die ganzen
 * Einstellungen kosten. {@link sicherungGeputzt} zieht ihn in die Grenzen.
 */
export const zSicherungseinstellung = z.object({
  an: z.boolean(),
  /** Der Zielordner; er bleibt gemerkt, wenn die Automatik aus ist. */
  ziel: z.string().max(2000),
  taktMinuten: z.number(),
  aufbewahren: z.number(),
  /** Die Einheitenliste als Excel-Datei neben jede Sicherung legen. */
  excel: z.boolean(),
});
export type Sicherungseinstellung = z.infer<typeof zSicherungseinstellung>;

function begrenzt(wert: number, von: number, bis: number): number {
  return Math.min(bis, Math.max(von, Math.round(wert)));
}

/** Zieht Takt und Anzahl in die Grenzen; ohne Zielordner ist die Automatik aus. */
export function sicherungGeputzt(e: Sicherungseinstellung): Sicherungseinstellung {
  const ziel = e.ziel.trim();
  return {
    an: e.an && ziel !== "",
    ziel,
    taktMinuten: begrenzt(e.taktMinuten, SICHERUNG_TAKT_MIN, SICHERUNG_TAKT_MAX),
    aufbewahren: begrenzt(e.aufbewahren, 1, SICHERUNG_ANZAHL_MAX),
    excel: e.excel,
  };
}

/**
 * Der Stand der Sicherung dieses Einsatzes an diesem Arbeitsplatz: die
 * geltende Einstellung und was der letzte Lauf ergab.
 *
 * Leere Zeichenkette statt fehlendem Feld wie bei `einsatzEnde`: Ein Delta
 * reist in der Web-Schale als JSON, und ein `undefined` verschwände dort.
 */
export const zSicherungsstand = zSicherungseinstellung.extend({
  laeuft: z.boolean(),
  /** Zeit der letzten gelungenen Sicherung (ISO); leer, wenn keine bekannt ist. */
  letzte: z.string(),
  /** Warum der letzte Lauf nicht oder nicht ganz gelang; leer, wenn alles gut ist. */
  fehler: z.string(),
});
export type Sicherungsstand = z.infer<typeof zSicherungsstand>;
