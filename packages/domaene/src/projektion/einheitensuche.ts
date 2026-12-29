/**
 * Die Suche der Einheitentabelle.
 *
 * Neben Bezeichnung, Organisation, FüSt-Kennung und Herkunft findet sie
 * Funkrufname, Zug, Einheitsführer, Kennzeichen, Fahrzeugtyp, Qualifikation
 * und Bemerkung (KONZEPT-S1-AUSBAU.md §6). Die Texte kommen aus dem
 * {@link Einheitenindex} und werden je Stand einmal gebaut.
 */

import { herkunftText } from "../kennzahlen.js";
import type { EinheitZustand } from "../zustand.js";
import type { Einheitenindex } from "./einheitenindex.js";
import { fahrzeugtyp, vorfahren } from "./einheitenmerkmale.js";
import { liste } from "./qualifikation.js";

/**
 * Bis zu dieser Länge muss ein Treffer in den Zusatzfeldern am Wortanfang
 * stehen. „agt“ steckt auch in „Beauftragter“; wer drei Buchstaben tippt,
 * meint ein Kürzel.
 */
const KUERZEL_BIS = 3;

const klein = (text: string): string => text.toLocaleLowerCase("de-DE");

function texte(...werte: readonly unknown[]): readonly string[] {
  return werte.filter((w): w is string => typeof w === "string" && w !== "");
}

/** Die Felder, über die schon immer gesucht wird — zusammenhängend, damit „THW OV Leer“ trifft. */
function grundfelder(einheit: EinheitZustand): string {
  return texte(einheit.bezeichnung.wert, einheit.organisation.wert, einheit.organisationName?.wert, einheit.fuestKennung?.wert, herkunftText(einheit)).join(" ");
}

function zusatzfelder(index: Einheitenindex, einheit: EinheitZustand): readonly string[] {
  const kraft = einheit.fuehrungskraft?.wert as { readonly name?: unknown } | null | undefined;
  const felder = new Set<string>(texte(index.funkrufname(einheit), kraft?.name, einheit.bemerkung?.wert));
  for (const zug of vorfahren(index, einheit)) for (const t of texte(zug.bezeichnung.wert)) felder.add(t);
  for (const f of index.fahrzeuge(einheit.id)) {
    const kennzeichen = texte(f.kennzeichen?.wert)[0];
    // „THW-81234“ findet auch, wer „THW 81234“ oder „THW81234“ tippt.
    if (kennzeichen !== undefined) for (const t of [kennzeichen, kennzeichen.replace(/[\s-]+/gu, " "), kennzeichen.replace(/[\s-]+/gu, "")]) felder.add(t);
    for (const t of texte(f.typ?.wert, fahrzeugtyp(f.typ?.wert)?.titel, f.bezeichnung?.wert)) felder.add(t);
  }
  for (const p of index.personen(einheit.id)) {
    for (const w of index.qualifikationen(p)) felder.add(w.titel);
    for (const t of [...liste(p.funktionen?.wert), ...liste(p.zusatzqualifikationen?.wert)]) felder.add(t);
    for (const k of liste(p.fahrerlaubnisse?.wert)) felder.add(`Klasse ${k}`);
  }
  return [...felder];
}

const TRENNER = "\n";

/** Beide Teile in einem Text, getrennt durch eine Leerzeile, damit der Index nur einen Eintrag hält. */
function suchtext(index: Einheitenindex, einheit: EinheitZustand): string {
  return index.suchtext(einheit.id, () => klein([grundfelder(einheit), "", ...zusatzfelder(index, einheit)].join(TRENNER)));
}

const BUCHSTABE = /[\p{L}\p{N}]/u;

function amWortanfang(text: string, suche: string, ab: number): boolean {
  for (let stelle = text.indexOf(suche, ab); stelle !== -1; stelle = text.indexOf(suche, stelle + 1)) {
    if (stelle === ab || !BUCHSTABE.test(text.charAt(stelle - 1))) return true;
  }
  return false;
}

/** Trifft die Suche die Einheit? `suche` ist bereits beschnitten und klein geschrieben. */
export function trifftSuche(index: Einheitenindex, einheit: EinheitZustand, suche: string): boolean {
  const text = suchtext(index, einheit);
  const stelle = text.indexOf(suche);
  if (stelle === -1) return false;
  if (suche.length > KUERZEL_BIS) return true;
  const grenze = text.indexOf(TRENNER);
  return stelle + suche.length <= grenze || amWortanfang(text, suche, grenze + 1);
}
