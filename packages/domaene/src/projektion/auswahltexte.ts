/**
 * Die Sätze zur gefilterten Sicht — dieselben in der Tabelle, in der
 * Kopfzeile einer Gruppe und auf dem Ausdruck.
 */

import type { Staerke } from "../werte.js";
import type { Einheitenkoepfe, Filterergebnis, Merkmalzahl, NichtGezaehlt } from "./einheitenfilter.js";

/** Der Satz, der über jeder gefilterten Sicht steht. */
export const TEILMENGE_TEXT = "Gefiltert: Teilmenge, nicht die Ist-Stärke des Einsatzes";

function einheiten(anzahl: number): string {
  return anzahl === 1 ? "1 Einheit" : `${String(anzahl)} Einheiten`;
}

function mitErwarteten(ist: number, erwartet: number, wort: (zahl: number) => string): string {
  if (erwartet === 0) return wort(ist);
  return ist === 0 ? `${wort(erwartet)} erwartet` : `${wort(ist)}, ${String(erwartet)} weitere erwartet`;
}

const koepfe = (zahl: number): string => (zahl === 1 ? "1 Kopf" : `${String(zahl)} Köpfe`);

/** „dazu 9 Köpfe, gezählt beim Zug“; leer, wenn alle Treffer selbst zählen. */
export function nichtGezaehltTexte({ beimZug, beiTeileinheiten }: NichtGezaehlt): readonly string[] {
  const satz = (menge: Einheitenkoepfe, wo: string): readonly string[] =>
    menge.ist + menge.erwartet === 0 ? [] : [`dazu ${mitErwarteten(menge.ist, menge.erwartet, koepfe)}, gezählt ${wo}`];
  return [...satz(beimZug, "beim Zug"), ...satz(beiTeileinheiten, "bei Teileinheiten außerhalb der Auswahl")];
}

/** „Atemschutzgeräteträger/in (AGT): 18 Personen vor Ort, 3 erwartet“. */
export function merkmalzahlText({ art, titel, ist, erwartet, beendet }: Merkmalzahl): string {
  const wort = art === "personen" ? (ist === 1 ? "Person" : "Personen") : ist === 1 ? "Fahrzeug" : "Fahrzeuge";
  return [
    `${titel}: ${String(ist)} ${wort} vor Ort`,
    ...(erwartet > 0 ? [`${String(erwartet)} erwartet`] : []),
    ...(beendet > 0 ? [`${String(beendet)} beendet/Rückmarsch`] : []),
  ].join(", ");
}

/** „2 Einheiten (14 Köpfe) ohne Personenerfassung, hier nicht enthalten“; leer, wenn überall Personen erfasst sind. */
export function ohnePersonenText(ohne: Einheitenkoepfe | undefined): string {
  if (ohne === undefined || ohne.einheiten === 0) return "";
  return `${einheiten(ohne.einheiten)} (${mitErwarteten(ohne.ist, ohne.erwartet, koepfe)}) ohne Personenerfassung, hier nicht enthalten`;
}

export function staerkeKurz(s: Staerke): string {
  return `${String(s.fuehrer)}/${String(s.unterfuehrer)}/${String(s.mannschaft)} // ${String(s.fuehrer + s.unterfuehrer + s.mannschaft)}`;
}

/** Die Zählung der Treffer als Sätze in fester Reihenfolge, für Bildschirm und Papier. */
export function auswahlTexte(ergebnis: Filterergebnis): readonly string[] {
  const { stand } = ergebnis;
  const summe = (s: Staerke): number => s.fuehrer + s.unterfuehrer + s.mannschaft;
  return [
    `Vor Ort in der Auswahl: ${einheiten(stand.einheitenIst)}, Stärke ${staerkeKurz(stand.ist)}`,
    ...(stand.einheitenErwartet > 0 ? [`erwartet: ${einheiten(stand.einheitenErwartet)}, ${koepfe(summe(stand.erwartet))}`] : []),
    ...(stand.einheitenBeendet > 0 ? [`beendet/Rückmarsch: ${einheiten(stand.einheitenBeendet)}, ${koepfe(summe(stand.beendet))}`] : []),
    ...nichtGezaehltTexte(ergebnis.nichtGezaehlt),
    ...ergebnis.zahlen.map(merkmalzahlText),
    ...[ohnePersonenText(ergebnis.ohnePersonen)].filter((t) => t !== ""),
  ];
}
