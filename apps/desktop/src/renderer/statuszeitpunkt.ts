/**
 * Der Zeitpunkt eines Statuswechsels, wie Maske und Tabellenzelle ihn lesen
 * (S1-Ausbau §2).
 *
 * Unverändert heißt „jetzt“, und dann geht keine Zeit mit: Der Wechsel gilt ab
 * dem Eintragen. Eine eingetragene Zeit gilt für den Status und für die
 * Eintreffzeit. Eine Zeit in der Zukunft wird abgewiesen — ein geplanter
 * Wechsel ist noch keiner.
 */

import { zeitAusEingabe } from "./nachrichtenformate.js";

export const TEXT_ZEIT_ZUKUNFT = "Der Zeitpunkt liegt in der Zukunft. Bitte eine Zeit bis jetzt eintragen.";
export const TEXT_ZEIT_UNLESBAR = "Zeitpunkt nicht lesbar – etwa 1045 oder 171045nov26.";

export interface GeleseneZeit {
  /** Der Zeitpunkt; fehlt bei leerer oder unveränderter Eingabe und bei einem Fehler. */
  readonly zeit?: string;
  readonly fehler?: string;
}

/** `undefined` oder leer heißt unverändert. */
export function liesVergangeneZeit(eingabe: string | undefined, jetzt: Date = new Date()): GeleseneZeit {
  if (eingabe === undefined || eingabe.trim() === "") return {};
  const zeit = zeitAusEingabe(eingabe, jetzt);
  if (zeit === undefined) return { fehler: TEXT_ZEIT_UNLESBAR };
  return Date.parse(zeit) > jetzt.getTime() ? { fehler: TEXT_ZEIT_ZUKUNFT } : { zeit };
}
