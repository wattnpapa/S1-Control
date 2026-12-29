/**
 * Die gezeigte Sicht als Datei: dieselben Bedingungen und dieselbe
 * Gruppierung wie in der Tabelle (KONZEPT-S1-AUSBAU.md §6). Der Weg ist der
 * vorhandene Ruf `ausgabeErzeugen`; ohne Filter und Gruppierung entsteht die
 * Liste nach Bereichen.
 */

import { useState } from "react";

import type { Auswahlsichtwahl } from "../kontrakt/index.js";
import { rufe } from "./bruecke.js";
import { useLaden } from "./laden.js";

export interface Sichtausgabe {
  readonly erzeuge: (format: "pdf" | "html" | "xlsx") => void;
  readonly pfad: string | undefined;
  /** Im Browser gibt es kein PDF (ADR-005). */
  readonly imBrowser: boolean;
}

export function useSichtausgabe(sicht: Auswahlsichtwahl): Sichtausgabe {
  const akteId = useLaden((z) => z.akteId);
  const melde = useLaden((z) => z.melde);
  const imBrowser = useLaden((z) => z.umgebung?.plattform === "web");
  const [pfad, setzePfad] = useState<string | undefined>(undefined);
  const erzeuge = (format: "pdf" | "html" | "xlsx"): void => {
    if (akteId === undefined) return;
    setzePfad(undefined);
    rufe({ art: "ausgabeErzeugen", akteId, ausgabe: "auswahl", format, sicht }).then(
      (ergebnis) => {
        setzePfad(ergebnis.pfad);
      },
      (grund: unknown) => {
        melde("fehler", grund instanceof Error ? grund.message : String(grund));
      },
    );
  };
  return { erzeuge, pfad, imBrowser };
}
