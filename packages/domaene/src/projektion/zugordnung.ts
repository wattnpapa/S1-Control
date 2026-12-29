/**
 * Teileinheiten unter ihrem Zug (KONZEPT-S1-AUSBAU.md §3).
 *
 * Eine Teileinheit rückt in der Tabelle unter ihren Zug, wenn beide im selben
 * Abschnitt stehen und beide in der Liste sind. Steht sie woanders, bleibt sie
 * dort — der Abschnitt führt, wo die Kräfte sind; die Zeile nennt dann ihren
 * Zug. Die Ordnung der übrigen Zeilen ändert sich nicht.
 */

import type { Id } from "../werte.js";
import type { EinheitZustand } from "../zustand.js";

export interface Zugordnung {
  readonly einheiten: readonly EinheitZustand[];
  /** Einrücktiefe unter dem Zug; nur Zeilen mit mehr als 0. */
  readonly tiefe: ReadonlyMap<Id, number>;
}

/**
 * @param sortiert die Einheiten in der Ordnung der Tabelle.
 * @param gleicheGruppe ob zwei Einheiten untereinander stehen dürfen; Vorgabe: derselbe wirksame Abschnitt.
 */
export function ordneZuege(
  sortiert: readonly EinheitZustand[],
  gleicheGruppe: (a: EinheitZustand, b: EinheitZustand) => boolean = (a, b) => a.wirksamerAbschnittId === b.wirksamerAbschnittId,
): Zugordnung {
  const nachId = new Map(sortiert.map((e) => [e.id, e]));
  const teile = new Map<Id, EinheitZustand[]>();
  const oben: EinheitZustand[] = [];
  for (const einheit of sortiert) {
    const zug = einheit.wirksameUebergeordneteId === undefined ? undefined : nachId.get(einheit.wirksameUebergeordneteId);
    if (zug === undefined || !gleicheGruppe(zug, einheit)) oben.push(einheit);
    else teile.set(zug.id, [...(teile.get(zug.id) ?? []), einheit]);
  }
  const einheiten: EinheitZustand[] = [];
  const tiefe = new Map<Id, number>();
  const haenge = (einheit: EinheitZustand, stufe: number): void => {
    einheiten.push(einheit);
    if (stufe > 0) tiefe.set(einheit.id, stufe);
    for (const teil of teile.get(einheit.id) ?? []) haenge(teil, stufe + 1);
  };
  for (const einheit of oben) haenge(einheit, 0);
  return { einheiten, tiefe };
}
