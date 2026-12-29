/**
 * Ob die Detailansicht neben der Tabelle steht — ein Merker dieses Geräts,
 * wie die übrigen in `geraetemerker.ts`: Am großen Bildschirm der
 * Führungsstelle steht sie dauernd, am Handy selten.
 */

import { useCallback, useMemo, useState } from "react";

import { istGemerkt, merke, vergiss } from "./geraetemerker.js";

export const DETAILANSICHT = "s1.detailansicht";

/** Dieselbe Grenze wie im Stylesheet: Darunter liegt die Detailansicht als Blatt über der Tabelle. */
const SCHMAL = "(max-width: 900px), (max-height: 500px)";

export interface Detailansicht {
  readonly offen: boolean;
  schalte(): void;
}

export function useDetailansicht(): Detailansicht {
  const [offen, setzeOffen] = useState(() => istGemerkt(DETAILANSICHT));
  const schalte = useCallback(() => {
    if (offen) vergiss(DETAILANSICHT);
    else merke(DETAILANSICHT);
    setzeOffen(!offen);
  }, [offen]);
  return useMemo(() => ({ offen, schalte }), [offen, schalte]);
}

export function istSchmal(): boolean {
  return typeof globalThis.matchMedia === "function" && globalThis.matchMedia(SCHMAL).matches;
}
