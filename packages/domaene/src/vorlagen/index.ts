/**
 * Der Vorlagenkatalog, zusammengesetzt aus seinen Quellen (M1.4).
 *
 * Alle drei Kataloge aus Zieldatenmodell §2.10 sind gefuellt; die KatS-Zeilen
 * stammen aus der Arbeitsmappe (siehe `kats-nds.ts`).
 */

import { ABGELOESTE_VORLAGEN, VORLAGE_ERSETZT_DURCH } from "./altbestand.js";
import { FEUERWEHR_VORLAGEN } from "./feuerwehr.js";
import { KATS_NDS_VORLAGEN } from "./kats-nds.js";
import { THW_VORLAGEN } from "./thw.js";
import type { EinheitVorlage, Vorlagenkatalog } from "./katalog.js";

const ALLE: readonly EinheitVorlage[] = [...THW_VORLAGEN, ...FEUERWEHR_VORLAGEN, ...KATS_NDS_VORLAGEN];

/** Alle Vorlagen, in stabiler Reihenfolge (Katalog, dann Kennung). */
export function vorlagen(): readonly EinheitVorlage[] {
  return ALLE;
}

/** Die Vorlagen eines Katalogs. */
export function vorlagenAus(katalog: Vorlagenkatalog): readonly EinheitVorlage[] {
  return ALLE.filter((vorlage) => vorlage.katalog === katalog);
}

/**
 * Eine Vorlage nach ihrer Kennung; `undefined`, wenn es sie nicht gibt.
 *
 * Kennungen aus alten Akten loesen auf ihre heutige Vorlage auf
 * (`altbestand.ts`): Die zurueckgegebene Vorlage kann also eine andere `id`
 * tragen als die gefragte.
 */
export function vorlage(id: string): EinheitVorlage | undefined {
  const heute = Object.hasOwn(VORLAGE_ERSETZT_DURCH, id) ? VORLAGE_ERSETZT_DURCH[id] : id;
  return ALLE.find((eintrag) => eintrag.id === heute) ?? ABGELOESTE_VORLAGEN.find((eintrag) => eintrag.id === heute);
}

/**
 * Die Teilvorlagen einer Zugvorlage in der Reihenfolge der Gliederung; leer bei
 * einer Einheit ohne Teile und bei einer unbekannten Kennung.
 *
 * Eine Vorlage, die der Zug mehrfach fuehrt, kommt mehrfach. Wo die Quelle die
 * Teile nur ueber `teilVon` nennt (Loeschzug), sind es diese, einmal je Zeile.
 */
export function teilvorlagen(id: string): readonly EinheitVorlage[] {
  const zug = vorlage(id);
  if (zug === undefined) return [];
  if (zug.teile === undefined) return ALLE.filter((eintrag) => eintrag.teilVon === zug.id);
  return zug.teile.map((teil) => vorlage(teil)).filter((teil): teil is EinheitVorlage => teil !== undefined);
}

/** Ob eine Vorlage ein Zug aus Teilvorlagen ist. */
export function istZugvorlage(id: string): boolean {
  return teilvorlagen(id).length > 0;
}

/**
 * Die Kataloge, die tatsaechlich Eintraege haben.
 *
 * Ausdruecklich als Funktion und nicht als Konstante: Sobald
 * `KATS_STAN_NDS` nachgezogen wird, stimmt sie ohne weiteres Zutun, und ein
 * Aufrufer, der sich darauf verlaesst, muss nicht angefasst werden.
 */
export function gefuellteKataloge(): readonly Vorlagenkatalog[] {
  const gesehen = new Set<Vorlagenkatalog>();
  for (const eintrag of ALLE) gesehen.add(eintrag.katalog);
  return [...gesehen].sort();
}
