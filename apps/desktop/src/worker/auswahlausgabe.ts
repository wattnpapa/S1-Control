/**
 * Die gefilterte, gruppierte Sicht als Ausgabe (KONZEPT-S1-AUSBAU.md §6):
 * dieselben Optionen wie am Bildschirm, nur ohne Ausschnitt. Aus
 * `aktendienst.ts` herausgehalten wie `listenausgaben.ts`.
 */

import { auswahllisteAlsHtml, auswahllisteAlsXlsx, auswahllistendaten, bildschirmtauglich, type Ausgabekopf, type Auswahlsicht } from "@s1/ausgaben";
import type { Zustand } from "@s1/domaene";

import type { Auswahlsichtwahl } from "../kontrakt/index.js";
import { dateimarke } from "./dateimarke.js";

/** Die Felder der Sicht, ohne die nicht gesetzten. */
export function tabellenoptionen(sicht: Auswahlsichtwahl): Auswahlsicht {
  const { abschnittId, suche, mitStillgelegten, status, filter, gruppierung } = sicht;
  return {
    ...(abschnittId === undefined ? {} : { abschnittId }),
    ...(suche === undefined ? {} : { suche }),
    ...(mitStillgelegten === undefined ? {} : { mitStillgelegten }),
    ...(status === undefined ? {} : { status }),
    ...(filter === undefined ? {} : { filter }),
    ...(gruppierung === undefined ? {} : { gruppierung }),
  };
}

export function auswahlseite(zustand: Zustand, sicht: Auswahlsichtwahl, kopf: Ausgabekopf, marke: string): { dateiname: string; html: string } {
  return { dateiname: `auswahl_${marke}`, html: bildschirmtauglich(auswahllisteAlsHtml(auswahllistendaten(zustand, tabellenoptionen(sicht)), kopf)) };
}

export function auswahlmappe(zustand: Zustand, sicht: Auswahlsichtwahl, kopf: Ausgabekopf, zeitpunkt: Date): { dateiname: string; bytes: Uint8Array } {
  return {
    dateiname: `auswahl_${dateimarke(zeitpunkt)}`,
    bytes: auswahllisteAlsXlsx(auswahllistendaten(zustand, tabellenoptionen(sicht)), { einsatzName: kopf.einsatzName, stand: kopf.stand, zeitpunkt }),
  };
}
