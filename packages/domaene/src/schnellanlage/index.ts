/**
 * Schnellanlage: aus einem Funkrufnamen oder einer Kurzbezeichnung wird ein
 * Vorschlag für die Anlagemaske (KONZEPT-S1-AUSBAU.md §4).
 *
 * Reine Textregel über dem geteilten Vokabular, kein Ereignis und kein
 * Bestandteil des Folds. Geraten wird nicht: Was der Text nicht hergibt oder
 * mehrfach bedeuten kann, steht in den Hinweisen, und die Wahl bleibt beim
 * Bediener. Derzeit nur das THW — für die übrigen Organisationen führt das
 * Vokabular keine Kennzahlen.
 */

import { ausFunkrufname } from "./funkrufname.js";
import { ausKurzbezeichnung } from "./kurzbezeichnung.js";
import type { Schnellvorschlag } from "./typen.js";

export type {
  Funkrufziel,
  Schnellhinweis,
  Schnellhinweisart,
  Schnellort,
  Schnellvorschlag,
  StrukturierterFunkrufname,
} from "./typen.js";

/** Der Vorschlag zu einem Text; `undefined` bei leerer Eingabe. */
export function schnellvorschlag(eingabe: string): Schnellvorschlag | undefined {
  const text = eingabe.normalize("NFC").trim();
  if (text === "") return undefined;
  return ausFunkrufname(text) ?? ausKurzbezeichnung(text);
}
