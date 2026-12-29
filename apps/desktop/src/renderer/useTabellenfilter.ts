/** Der Ruf der Einheitentabelle folgt dem, was über ihr eingestellt ist. */

import { useEffect } from "react";

import type { Auswertungsfelder } from "../kontrakt/index.js";
import { useLaden } from "./laden.js";
import type { Gliederungswahl } from "./Tabellengliederung.js";

export interface Filterwahl {
  readonly abschnittId: string | undefined;
  readonly suche: string;
  readonly statuswahl: readonly string[];
  readonly gliederung: Gliederungswahl;
  readonly stillgelegte: boolean;
  readonly auswertung: Auswertungsfelder;
}

/** Bestellt den Ausschnitt beim Worker, sobald sich ein Filter ändert. */
export function useTabellenfilter({ abschnittId, suche, statuswahl, gliederung, stillgelegte, auswertung }: Filterwahl): void {
  const setzeTabellenfilter = useLaden((zustand) => zustand.setzeTabellenfilter);
  const akteId = useLaden((zustand) => zustand.akteId);
  useEffect(() => {
    if (akteId === undefined) return;
    void setzeTabellenfilter({
      ...(abschnittId === undefined ? {} : { abschnittId }),
      ...(suche === "" ? {} : { suche }),
      ...(statuswahl.length === 0 ? {} : { status: statuswahl }),
      ...(gliederung.an ? { gliederung: true, ohneLeereBereiche: gliederung.ohneLeere } : {}),
      ...(stillgelegte ? { mitStillgelegten: true } : {}),
      auswertung,
    });
  }, [akteId, abschnittId, suche, statuswahl, gliederung, stillgelegte, auswertung, setzeTabellenfilter]);
}
