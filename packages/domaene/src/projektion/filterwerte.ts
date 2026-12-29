/**
 * Was der Filter zur Auswahl stellt: nur Werte, die im Einsatz vorkommen, mit
 * der Zahl der Einheiten (KONZEPT-S1-AUSBAU.md §6).
 *
 * Gezählt wird unter den **übrigen** Bedingungen: Wer schon „OV Oldenburg“
 * gewählt hat, sieht bei „AGT“, wie viele Einheiten dieses OV welche haben.
 * Ein gewählter Wert bleibt in der Liste, auch wenn ihn keine Einheit mehr
 * trägt — sonst ließe er sich dort nicht lösen.
 */

import { zaehlklasse } from "../kennzahlen.js";
import type { Id } from "../werte.js";
import type { EinheitZustand } from "../zustand.js";
import { bedingungstext, filtere, istOhneAngabe, istPersonenmerkmal, titelverzeichnis, type Filterbedingung } from "./einheitenfilter.js";
import type { Einheitenindex } from "./einheitenindex.js";
import { fahrzeugtyp, FILTERMERKMALE, merkmalTitel, merkmalwerte, OHNE_ANGABE, ohneAngabeTitel, type Filtermerkmal } from "./einheitenmerkmale.js";
import { eingetrageneKlassen, type Merkmalwert } from "./qualifikation.js";
import { eigeneSpalten } from "./spalten.js";

export interface Filterwert extends Merkmalwert {
  /** Einheiten mit diesem Wert unter den übrigen Bedingungen. */
  readonly einheiten: number;
  /** Bei Qualifikation, Fahrerlaubnis und Fahrzeugtyp: Personen bzw. Fahrzeuge vor Ort. */
  readonly vorOrt?: number;
}

/** Ein Merkmal mit seinen Werten, wie das Filtermenü es zeigt. */
export interface Filterauswahl {
  readonly merkmal: Filtermerkmal;
  readonly spalteId?: Id;
  readonly titel: string;
  /** Nur eigene Zahlenspalte: Grenzen statt einzelner Werte. */
  readonly zahl?: boolean;
  readonly werte: readonly Filterwert[];
}

interface Zaehler {
  titel: string;
  einheiten: number;
  vorOrt: number;
}

/** Wie viele Personen oder Fahrzeuge der Einheit den Wert tragen; sonst keine. */
function stueck(index: Einheitenindex, einheit: EinheitZustand, merkmal: Filtermerkmal): ReadonlyMap<string, number> {
  const zahl = new Map<string, number>();
  const plus = (wert: string): void => void zahl.set(wert, (zahl.get(wert) ?? 0) + 1);
  if (merkmal === "fahrzeugtyp") {
    for (const f of index.fahrzeuge(einheit.id)) plus(fahrzeugtyp(f.typ?.wert)?.wert ?? OHNE_ANGABE);
  } else if (istPersonenmerkmal(merkmal)) {
    for (const p of index.personen(einheit.id)) {
      for (const w of merkmal === "qualifikation" ? index.qualifikationen(p) : index.fahrerlaubnisse(p)) plus(w.wert);
    }
  }
  return zahl;
}

/** Von den Fahrerlaubnissen stehen nur die eingetragenen Klassen zur Wahl, nicht alle eingeschlossenen. */
function zurWahl(index: Einheitenindex, einheiten: readonly EinheitZustand[], merkmal: Filtermerkmal): (wert: string) => boolean {
  if (merkmal !== "fahrerlaubnis") return () => true;
  const eingetragen = new Set(einheiten.flatMap((e) => index.personen(e.id).flatMap(eingetrageneKlassen)));
  return (wert) => wert === OHNE_ANGABE || eingetragen.has(wert);
}

function werteDes(index: Einheitenindex, einheiten: readonly EinheitZustand[], bedingung: Filterbedingung): readonly Filterwert[] {
  const { merkmal, spalteId } = bedingung;
  const gezaehlt = new Map<string, Zaehler>();
  for (const einheit of einheiten) {
    const werte = merkmalwerte(index, einheit, merkmal, spalteId);
    const alle = istOhneAngabe(index, einheit, merkmal, werte) ? [...werte, { wert: OHNE_ANGABE, titel: ohneAngabeTitel(merkmal) }] : werte;
    const zahlen = zaehlklasse(index.zustand, einheit) === "ist" ? stueck(index, einheit, merkmal) : undefined;
    for (const { wert, titel } of alle) {
      const eintrag = gezaehlt.get(wert) ?? { titel, einheiten: 0, vorOrt: 0 };
      eintrag.einheiten += 1;
      eintrag.vorOrt += zahlen?.get(wert) ?? 0;
      gezaehlt.set(wert, eintrag);
    }
  }
  if (bedingung.werte.some((wert) => !gezaehlt.has(wert))) {
    for (const { wert, titel } of bedingungstext(index, bedingung, titelverzeichnis(index, bedingung)).werte) {
      if (!gezaehlt.has(wert)) gezaehlt.set(wert, { titel, einheiten: 0, vorOrt: 0 });
    }
  }
  const mitStueck = istPersonenmerkmal(merkmal) || merkmal === "fahrzeugtyp";
  const waehlbar = zurWahl(index, einheiten, merkmal);
  return [...gezaehlt]
    .filter(([wert]) => waehlbar(wert) || bedingung.werte.includes(wert))
    .map(([wert, z]) => ({ wert, titel: z.titel, einheiten: z.einheiten, ...(mitStueck && wert !== OHNE_ANGABE ? { vorOrt: z.vorOrt } : {}) }))
    .sort(ordnung);
}

/** Alphabetisch mit Zahlen als Zahlen; „ohne Angabe“ zuletzt. */
export function ordnung(a: Merkmalwert, b: Merkmalwert): number {
  if ((a.wert === OHNE_ANGABE) !== (b.wert === OHNE_ANGABE)) return a.wert === OHNE_ANGABE ? 1 : -1;
  return a.titel.localeCompare(b.titel, "de", { numeric: true }) || (a.wert < b.wert ? -1 : a.wert > b.wert ? 1 : 0);
}

/** Die Auswahl über alle Merkmale; ein Merkmal ohne Werte fehlt. */
export function filterauswahl(index: Einheitenindex, umfeld: readonly EinheitZustand[], bedingungen: readonly Filterbedingung[]): readonly Filterauswahl[] {
  const spalten = eigeneSpalten(index.zustand);
  const merkmale: { readonly merkmal: Filtermerkmal; readonly spalteId?: Id; readonly zahl?: boolean }[] = [
    ...FILTERMERKMALE.filter((m) => m !== "spalte").map((merkmal) => ({ merkmal })),
    ...spalten.map((s) => ({ merkmal: "spalte" as const, spalteId: s.spalteId, ...(s.art === "ZAHL" ? { zahl: true } : {}) })),
  ];
  return merkmale.flatMap((m) => {
    const eigene = bedingungen.find((b) => b.merkmal === m.merkmal && b.spalteId === m.spalteId) ?? { merkmal: m.merkmal, spalteId: m.spalteId, werte: [] };
    const einheiten = filtere(index, umfeld, bedingungen.filter((b) => b !== eigene));
    const werte = werteDes(index, einheiten, eigene);
    const nurOhneAngabe = werte.every((w) => w.wert === OHNE_ANGABE);
    if (nurOhneAngabe && eigene.werte.length === 0 && m.zahl !== true) return [];
    return [{ ...m, titel: merkmalTitel(index, m.merkmal, m.spalteId), werte }];
  });
}
