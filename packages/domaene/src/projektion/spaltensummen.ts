/**
 * Die Summen der eigenen Zahlspalten in der Einheitentabelle
 * (KONZEPT-S1-AUSBAU.md §5).
 *
 * Gerechnet wird über **alle** Treffer des Filters, nicht über den
 * übertragenen Ausschnitt: Eine Zwischensumme, die nur die ersten hundert
 * Zeilen kennt, wäre auf Seite 1 falsch. Ein Bereich zählt seine
 * Unterabschnitte mit, wie die Stärke in derselben Kopfzeile.
 *
 * Die Zählregel der Stärke gilt hier nicht: Verbaute Sandsäcke bleiben
 * verbaut, auch wenn die Einheit auf dem Rückmarsch ist. Nur entfernte und
 * aufgegangene Einheiten zählen wie überall nicht mit.
 */

import type { Id } from "../werte.js";
import type { EinheitZustand } from "../zustand.js";
import { spaltensumme, type EigeneSpalte } from "./spalten.js";

/** Je `spalteId` die Summe; fehlt, solange niemand eine Zahl gemeldet hat — das ist keine Null. */
export type Summenwerte = { readonly [spalteId: string]: number };

export interface Spaltensummen {
  readonly gesamt: Summenwerte;
  /** Je Abschnitt, mit Unterabschnitten; fehlt ohne Gliederung. */
  readonly jeBereich?: { readonly [abschnittId: string]: Summenwerte };
}

/** Was eine Kopfzeile der Gliederung dafür mitbringt (`Bereichskopf`). */
interface Bereichslage {
  readonly abschnittId: Id;
  readonly tiefe: number;
  readonly von: number;
  readonly zeilen: number;
}

function summenwerte(einheiten: readonly EinheitZustand[], zahlspalten: readonly EigeneSpalte[]): Summenwerte {
  const gezaehlt = einheiten.filter((e) => e.entfernt?.wert !== true && !e.wirksamAufgegangen);
  return Object.fromEntries(
    zahlspalten
      .filter(({ spalteId }) => gezaehlt.some((e) => typeof e.spaltenwerte?.[spalteId]?.wert === "number"))
      .map(({ spalteId }) => [spalteId, spaltensumme(gezaehlt, spalteId)]),
  );
}

/** Das Ende des Teilbaums: Tiefere Bereiche stehen unmittelbar darunter. */
function teilbaumende(bereiche: readonly Bereichslage[], stelle: number): number {
  const tiefe = bereiche[stelle]?.tiefe ?? 0;
  const danach = bereiche.findIndex((b, i) => i > stelle && b.tiefe <= tiefe);
  const letzter = bereiche[(danach === -1 ? bereiche.length : danach) - 1];
  return letzter === undefined ? 0 : letzter.von + letzter.zeilen;
}

/**
 * @param einheiten alle Treffer in der Reihenfolge der Tabelle.
 * @param bereiche die Kopfzeilen der Gliederung über denselben Treffern.
 */
export function spaltensummen(
  einheiten: readonly EinheitZustand[],
  spalten: readonly EigeneSpalte[],
  bereiche?: readonly Bereichslage[],
): Spaltensummen {
  const zahlspalten = spalten.filter((spalte) => spalte.art === "ZAHL");
  const gesamt = summenwerte(einheiten, zahlspalten);
  if (bereiche === undefined) return { gesamt };
  const jeBereich = bereiche.map((bereich, stelle) => [
    bereich.abschnittId,
    summenwerte(einheiten.slice(bereich.von, teilbaumende(bereiche, stelle)), zahlspalten),
  ]);
  return { gesamt, jeBereich: Object.fromEntries(jeBereich) as Record<string, Summenwerte> };
}
