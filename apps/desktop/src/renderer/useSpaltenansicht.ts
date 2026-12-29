/**
 * Holt alle eigenen Spalten, ausgeblendete eingeschlossen, solange ihre Maske
 * offen ist (KONZEPT-S1-AUSBAU.md §5). Neu geholt wird bei jedem neuen
 * Zeigerstand — auch ein Kollege legt Spalten an — und auf Verlangen nach dem
 * eigenen Schreiben. Eine überholte Antwort wird verworfen.
 */

import { useCallback, useEffect, useState } from "react";

import type { EigeneSpalte } from "@s1/domaene";

import { rufe } from "./bruecke.js";
import { useLaden } from "./laden.js";

export interface Spaltenabruf {
  /** `undefined`, bis die erste Antwort da ist. */
  readonly spalten: readonly EigeneSpalte[] | undefined;
  readonly fehler: string | undefined;
  readonly holeNeu: () => void;
}

export function useSpaltenansicht(): Spaltenabruf {
  const akteId = useLaden((zustand) => zustand.akteId);
  const lageZeiger = useLaden((zustand) => zustand.lagebild?.lageZeiger);
  const [spalten, setzeSpalten] = useState<readonly EigeneSpalte[] | undefined>(undefined);
  const [fehler, setzeFehler] = useState<string | undefined>(undefined);
  const [anstoss, setzeAnstoss] = useState(0);
  useEffect(() => {
    if (akteId === undefined) return undefined;
    let gilt = true;
    rufe({ art: "spaltenAnfordern", akteId })
      .then((antwort) => {
        // Ein alter Dienst antwortet mit `null`: dann bleibt die Liste leer.
        const wert: unknown = antwort;
        if (!gilt || wert === null || typeof wert !== "object") return;
        setzeSpalten(antwort.spalten);
        setzeFehler(undefined);
      })
      .catch((grund: unknown) => {
        if (gilt) setzeFehler(grund instanceof Error ? grund.message : String(grund));
      });
    return () => {
      gilt = false;
    };
  }, [akteId, lageZeiger, anstoss]);
  const holeNeu = useCallback(() => {
    setzeAnstoss((bisher) => bisher + 1);
  }, []);
  return { spalten, fehler, holeNeu };
}
