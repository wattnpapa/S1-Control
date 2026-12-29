/**
 * Die eigenen Spalten und ihre Werte je Einheit (KONZEPT-S1-AUSBAU.md §5).
 *
 * `eigeneSpalten` liefert die Liste in der Ordnung der Anzeige; die Werte je
 * Einheit sind typisiert und tragen ihren Anzeigetext, damit Tabelle,
 * Detailansicht, Einheitenliste und Auswertung dasselbe zeigen.
 */

import { zeitpunktText } from "../beschriftungen.js";
import type { Id } from "../werte.js";
import { SPALTENART_WORT, passtZurSpaltenart, type Spaltenart, type Spaltenwert } from "../zug-werte.js";
import type { EinheitZustand, Zustand } from "../zustand.js";

export interface EigeneSpalte {
  readonly spalteId: Id;
  readonly name: string;
  /** Eine unbekannte Art einer neueren Fassung wird wie Text gezeigt (§3.7). */
  readonly art: Spaltenart;
  readonly artWort: string;
  readonly reihenfolge: number;
  /** Entfernt heißt ausgeblendet; die Werte sind noch da. */
  readonly entfernt: boolean;
}

export interface Spaltenzelle {
  readonly text: string;
  /** Der gesehene Wert — `vorher` des nächsten Schreibens (§2.2a); `null` ohne Wert. */
  readonly wert: Spaltenwert;
  /** `false`: Der Wert passt nicht zur Art der Spalte; er wird gezeigt, aber nicht summiert. */
  readonly passt: boolean;
  readonly umstritten: boolean;
  readonly wanduhr?: string;
}

function alsArt(wert: unknown): Spaltenart {
  return typeof wert === "string" && Object.hasOwn(SPALTENART_WORT, wert) ? (wert as Spaltenart) : "TEXT";
}

/** Die Spalten nach `reihenfolge`, dann Id; ausgeblendete nur auf Wunsch. */
export function eigeneSpalten(zustand: Zustand, optionen: { readonly mitEntfernten?: boolean } = {}): readonly EigeneSpalte[] {
  return Object.values(zustand.spalten ?? {})
    .map((spalte) => {
      const art = alsArt(spalte.art.wert);
      return {
        spalteId: spalte.id,
        name: typeof spalte.name.wert === "string" ? spalte.name.wert : spalte.id,
        art,
        artWort: SPALTENART_WORT[art],
        reihenfolge: typeof spalte.reihenfolge.wert === "number" ? spalte.reihenfolge.wert : 0,
        entfernt: spalte.entfernt?.wert === true,
      };
    })
    .filter((spalte) => optionen.mitEntfernten === true || !spalte.entfernt)
    .sort((a, b) => a.reihenfolge - b.reihenfolge || (a.spalteId < b.spalteId ? -1 : a.spalteId > b.spalteId ? 1 : 0));
}

/** Der Anzeigetext eines Werts: „ja/nein", Ortszeit, Zahl mit Komma; leer bleibt leer. */
export function spaltenwertText(art: Spaltenart, wert: unknown): string {
  if (wert === null || wert === undefined) return "";
  if (typeof wert === "boolean") return wert ? "ja" : "nein";
  if (typeof wert === "number") return String(wert).replace(".", ",");
  if (typeof wert === "string") return art === "ZEITPUNKT" && passtZurSpaltenart(art, wert) ? zeitpunktText(wert) : wert;
  return JSON.stringify(wert);
}

/** Die Zellen einer Einheit für die genannten Spalten, je `spalteId`. */
export function spaltenwerteDerEinheit(
  zustand: Zustand,
  einheit: EinheitZustand,
  spalten: readonly EigeneSpalte[] = eigeneSpalten(zustand),
): { readonly [spalteId: string]: Spaltenzelle } {
  const zellen = Object.create(null) as Record<string, Spaltenzelle>;
  for (const { spalteId, art } of spalten) {
    const feld = einheit.spaltenwerte?.[spalteId];
    const pfad = `einheit/${einheit.id}/spaltenwerte/${spalteId}`;
    zellen[spalteId] = {
      text: spaltenwertText(art, feld?.wert),
      wert: feld?.wert ?? null,
      passt: passtZurSpaltenart(art, feld?.wert),
      umstritten: zustand.hinweise.some((h) => h.feldpfad === pfad),
      ...(feld?.wanduhr === undefined ? {} : { wanduhr: feld.wanduhr }),
    };
  }
  return zellen;
}

/** Die Summe einer Zahlenspalte über die Einheiten; Werte, die keine Zahl sind, zählen nicht. */
export function spaltensumme(einheiten: readonly EinheitZustand[], spalteId: Id): number {
  const summe = einheiten.reduce((bisher, e) => {
    const wert = e.spaltenwerte?.[spalteId]?.wert;
    return typeof wert === "number" ? bisher + wert : bisher;
  }, 0);
  // 0,1 + 0,2 soll 0,3 heißen und nicht 0,30000000000000004.
  return Number(summe.toFixed(9));
}
