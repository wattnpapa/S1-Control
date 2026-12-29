/**
 * Hinweise an den Werten der eigenen Spalten (KONZEPT-S1-AUSBAU.md §5).
 *
 * Der Wert wird gefaltet und behalten, auch wenn er nicht zur Art der Spalte
 * passt oder die Spalte (noch) fehlt: Er ist gemeldet. Der Hinweis entsteht
 * bei jeder Materialisierung neu (§3.8) und verschwindet von selbst, sobald
 * der Wert passt oder die Anlage der Spalte eintrifft.
 */

import { passtZurSpaltenart } from "./zug-werte.js";
import type { Feld, Konflikthinweis } from "./zustand.js";

/** Strukturell, damit `fold.ts` nichts exportieren muss. */
interface GebauteFelder {
  readonly felder: ReadonlyMap<string, Feld<unknown>>;
}

export const SPALTENWERT_PRAEFIX = "spaltenwerte/";

export function spaltenwertHinweise(
  einheiten: ReadonlyMap<string, GebauteFelder>,
  spalten: ReadonlyMap<string, GebauteFelder>,
): Konflikthinweis[] {
  const hinweise: Konflikthinweis[] = [];
  for (const [einheitId, einheit] of einheiten) {
    for (const [name, feld] of einheit.felder) {
      if (!name.startsWith(SPALTENWERT_PRAEFIX)) continue;
      const spalteId = name.slice(SPALTENWERT_PRAEFIX.length);
      const feldpfad = `einheit/${einheitId}/${name}`;
      const art = spalten.get(spalteId)?.felder.get("art")?.wert;
      if (!spalten.has(spalteId)) hinweise.push({ art: "fremdreferenzUnbekannt", feldpfad, verweistAuf: spalteId });
      else if (!passtZurSpaltenart(String(art), feld.wert)) {
        hinweise.push({ art: "spaltenwertPasstNicht", feldpfad, spaltenart: String(art), ereignis: feld.durch ?? "" });
      }
    }
  }
  return hinweise;
}
