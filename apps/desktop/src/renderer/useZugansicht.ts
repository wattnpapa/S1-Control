/**
 * Zug und Teileinheiten zu markierten Einheiten (`zugAnfordern`, S1-Ausbau §3).
 *
 * Die Masken fragen den Dienst und lesen nicht die Tabelle: Dort fehlen
 * Teileinheiten, die der Filter ausblendet oder die in einem anderen
 * Abschnitt stehen — und gerade die sollen mitkommen. Ändert ein anderer
 * Arbeitsplatz etwas, wird nachgefragt.
 */

import { useEffect, useState } from "react";

import type { Zugansicht } from "../kontrakt/index.js";
import { rufe } from "./bruecke.js";
import { useLaden } from "./laden.js";

export interface Zugabfrage {
  readonly ansicht: Zugansicht | undefined;
  /** Warum die Angaben fehlen; `undefined`, solange gewartet wird oder alles da ist. */
  readonly fehler: string | undefined;
}

const OHNE: Zugabfrage = { ansicht: undefined, fehler: undefined };

/** @param einheitIds leer heißt: nichts zu fragen. */
export function useZugansicht(einheitIds: readonly string[]): Zugabfrage {
  const akteId = useLaden((zustand) => zustand.akteId);
  const lageZeiger = useLaden((zustand) => zustand.lagebild?.lageZeiger);
  const schluessel = einheitIds.join("\n");
  const [stand, setzeStand] = useState<Zugabfrage>(OHNE);
  useEffect(() => {
    if (akteId === undefined || schluessel === "") return undefined;
    let gilt = true;
    rufe({ art: "zugAnfordern", akteId, einheitIds: schluessel.split("\n") })
      .then((ansicht: Zugansicht | null) => {
        if (gilt) setzeStand(ansicht === null ? { ansicht: undefined, fehler: "keine Antwort" } : { ansicht, fehler: undefined });
      })
      .catch((fehler: unknown) => {
        // Was schon da ist, bleibt stehen: Ein Aussetzer beim Nachfragen nimmt der Maske nichts weg.
        if (gilt) setzeStand((bisher) => (bisher.ansicht === undefined ? { ansicht: undefined, fehler: fehler instanceof Error ? fehler.message : String(fehler) } : bisher));
      });
    return () => {
      gilt = false;
    };
  }, [akteId, lageZeiger, schluessel]);
  return stand;
}
