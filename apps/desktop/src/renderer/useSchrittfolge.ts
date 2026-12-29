/**
 * Mehrere Ereignisse als ein Bedienschritt einer Maske (S1-Ausbau §3).
 *
 * Baut auf `useAnlegeversuch` auf und regelt, was bei einer Folge dazukommt:
 *
 *  * **Ein Rückgängig.** Der erste geschriebene Schritt ist der Hauptschritt,
 *    die übrigen gehören zu ihm (`alsTeilschritt`).
 *  * **Nichts doppelt.** Bricht die Folge mittendrin ab, merkt sich der Hook
 *    den Plan und die Stelle. Ein zweites Übernehmen mit denselben Eingaben
 *    setzt dort fort, mit demselben Körper — der Dienst erkennt einen
 *    Schritt, dessen Antwort verloren ging (`web/wiederholung.ts`). Ändert der
 *    Bediener die Eingaben, wird aus dem dann geltenden Stand neu geplant.
 */

import { useCallback, useRef, useState } from "react";

import type { Entwurf } from "../kontrakt/index.js";
import { alsTeilschritt } from "../kontrakt/teilschritte.js";
import { useAnlegeversuch, type Anlegeversuch } from "./Anlegeversuch.js";

interface Plan {
  readonly eingaben: string;
  readonly schritte: readonly Entwurf[];
  fertig: number;
}

export interface Schrittfolge extends Pick<Anlegeversuch, "gesperrt" | "kennung" | "anzeige" | "sperre"> {
  /** Wie weit eine abgebrochene Folge kam; `undefined`, solange nichts halb geschrieben ist. */
  readonly teilweise: { readonly fertig: number; readonly gesamt: number } | undefined;
  /** Ein eigener Schritt neben der Folge, ohne Verweis auf sie (Funkrufname nach der Anlage). */
  readonly schreibeEinzeln: Anlegeversuch["schreibe"];
  /**
   * Schreibt die Folge; `true`, wenn alles geschrieben ist.
   *
   * @param eingaben Was der Plan aus der Maske liest, als Text; gleich heißt: fortsetzen.
   */
  readonly schreibe: (eingaben: string, plane: () => readonly Entwurf[]) => Promise<boolean>;
}

export function useSchrittfolge(): Schrittfolge {
  const versuch = useAnlegeversuch();
  const plan = useRef<Plan | undefined>(undefined);
  const hauptId = useRef<string | undefined>(undefined);
  const [teilweise, setzeTeilweise] = useState<Schrittfolge["teilweise"]>(undefined);
  const { schreibe: schreibeEinen } = versuch;

  const schreibe = useCallback(
    async (eingaben: string, plane: () => readonly Entwurf[]): Promise<boolean> => {
      if (plan.current?.eingaben !== eingaben) plan.current = { eingaben, schritte: plane(), fertig: 0 };
      const lauf = plan.current;
      for (const schritt of lauf.schritte.slice(lauf.fertig)) {
        const ergebnis = await schreibeEinen(alsTeilschritt(schritt, hauptId.current));
        if (ergebnis?.art !== "geschrieben") {
          setzeTeilweise(lauf.fertig === 0 ? undefined : { fertig: lauf.fertig, gesamt: lauf.schritte.length });
          return false;
        }
        hauptId.current ??= ergebnis.ereignisId;
        lauf.fertig += 1;
      }
      setzeTeilweise(undefined);
      return true;
    },
    [schreibeEinen],
  );

  return { gesperrt: versuch.gesperrt, kennung: versuch.kennung, anzeige: versuch.anzeige, sperre: versuch.sperre, schreibeEinzeln: schreibeEinen, teilweise, schreibe };
}
