/**
 * Was die Detailansicht über die Tabelle hinaus braucht: die Einheit mit Zug
 * und Teileinheiten und ihre letzten Tagebuchzeilen.
 *
 * Eigener Ruf statt Suche in der gezeigten Tabelle: Die gewählte Einheit
 * bleibt gewählt, wenn ein Filter sie ausblendet oder sie jenseits des
 * Ausschnitts steht. Geholt wird bei jeder Wahl und jedem neuen Zeigerstand;
 * eine überholte Antwort wird verworfen (wie `useFunkplanansicht`).
 */

import { useEffect, useRef, useState } from "react";

import type { EigeneSpalte, Tabellenzeile, Tagebuchzeile } from "@s1/domaene";

import { rufe } from "./bruecke.js";
import { useLaden } from "./laden.js";

export const TAGEBUCHZEILEN = 5;

export interface Einheitendetail {
  readonly einheitId: string;
  readonly zeile: Tabellenzeile;
  readonly zug: Tabellenzeile | undefined;
  readonly teileinheiten: readonly Tabellenzeile[];
  readonly eigeneSpalten: readonly EigeneSpalte[];
  readonly tagebuch: readonly Tagebuchzeile[];
  readonly tagebuchzahl: number;
}

async function hole(akteId: string, einheitId: string): Promise<Einheitendetail | undefined> {
  const [tabelle, tagebuch] = await Promise.all([
    rufe({ art: "tabelleAnfordern", akteId, umEinheit: einheitId, mitStillgelegten: true, von: 0, anzahl: 500 }),
    rufe({ art: "tagebuchAnfordern", akteId, einheitId, von: 0, anzahl: TAGEBUCHZEILEN }),
  ]);
  const zeile = tabelle.zeilen.find((z) => z.einheitId === einheitId);
  if (zeile === undefined) return undefined;
  return {
    einheitId,
    zeile,
    zug: tabelle.zeilen.find((z) => z.einheitId === zeile.uebergeordnet?.id),
    teileinheiten: tabelle.zeilen.filter((z) => zeile.teileinheitIds?.includes(z.einheitId) === true),
    eigeneSpalten: tabelle.eigeneSpalten ?? [],
    tagebuch: tagebuch.zeilen,
    tagebuchzahl: tagebuch.gesamtzahl,
  };
}

/** `undefined`, solange die Antwort für diese Einheit aussteht. */
export function useEinheitendetail(einheitId: string): Einheitendetail | undefined {
  const akteId = useLaden((z) => z.akteId);
  const lageZeiger = useLaden((z) => z.lagebild?.lageZeiger);
  const melde = useLaden((z) => z.melde);
  const [detail, setzeDetail] = useState<Einheitendetail | undefined>(undefined);
  const laufend = useRef(0);
  useEffect(() => {
    if (akteId === undefined) return;
    laufend.current += 1;
    const meine = laufend.current;
    hole(akteId, einheitId).then(
      (antwort) => {
        if (meine === laufend.current) setzeDetail(antwort);
      },
      (grund: unknown) => {
        if (meine === laufend.current) melde("warnung", grund instanceof Error ? grund.message : String(grund));
      },
    );
  }, [akteId, einheitId, lageZeiger, melde]);
  return detail?.einheitId === einheitId ? detail : undefined;
}
