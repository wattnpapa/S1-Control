/**
 * Die gemeinsame Minutenuhr der Tabellen und Marken.
 *
 * Mit einem Zeitgeber je Zelle liefen bei hundert Zeilen hundert Zeitgeber.
 * Diese Datei hält einen einzigen, solange jemand die Zeit anzeigt.
 */

import { useSyncExternalStore } from "react";

const TAKT_MS = 60_000;
const hoerer = new Set<() => void>();
let zeitgeber: ReturnType<typeof setInterval> | undefined;
let stand = new Date().toISOString();

function abonniere(hoere: () => void): () => void {
  hoerer.add(hoere);
  if (zeitgeber === undefined) {
    stand = new Date().toISOString();
    zeitgeber = setInterval(() => {
      stand = new Date().toISOString();
      for (const h of hoerer) h();
    }, TAKT_MS);
  }
  return () => {
    hoerer.delete(hoere);
    if (hoerer.size === 0 && zeitgeber !== undefined) {
      clearInterval(zeitgeber);
      zeitgeber = undefined;
    }
  };
}

/** „Jetzt“ als ISO-Zeitpunkt, auf die Minute nachgeführt. */
export function useMinutenuhr(): string {
  return useSyncExternalStore(abonniere, () => stand);
}

/**
 * „5 h 20 min“ seit dem Zeitpunkt; leer ohne Zeitpunkt oder in der Zukunft.
 * Die Uhr geht bis zu eine Minute nach: Was gerade eben geschrieben wurde,
 * liegt scheinbar in der Zukunft und gilt seit null Minuten.
 */
export function dauerText(seit: string | undefined, jetzt: string): string {
  if (seit === undefined) return "";
  const dauerMs = Date.parse(jetzt) - Date.parse(seit);
  return minutenText(dauerMs < 0 && dauerMs > -TAKT_MS ? 0 : Math.floor(dauerMs / 60_000));
}

/** Eine Dauer in Minuten als „20 min“ oder „5 h 20 min“; leer, wenn sie keine ist. */
export function minutenText(minuten: number): string {
  if (Number.isNaN(minuten) || minuten < 0) return "";
  const stunden = Math.floor(minuten / 60);
  return stunden === 0 ? `${String(minuten)} min` : `${String(stunden)} h ${String(minuten % 60)} min`;
}
