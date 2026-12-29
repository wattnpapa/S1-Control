/**
 * Demo-Einsatz: ein Zug aus der Zugvorlage, der noch kommt
 * (KONZEPT-S1-AUSBAU.md §3).
 *
 * Der Technische Zug aus Meppen ist mit einem Schritt der Anlegemaske
 * angefordert: Zug und Teileinheiten, Herkunft einmal, Stärke je Teileinheit.
 * Zugtrupp und Bergungsgruppe sind losgefahren, die Fachgruppe Räumen steht
 * noch auf „Angefordert“ — das ist der offene Teil. Weil jede Teileinheit
 * selbst zählt, fehlt auch dann kein Kopf in der Ist-Stärke, wenn die erste
 * vor den anderen eintrifft; eine Warnung zeigt der Demo-Einsatz bewusst nicht.
 */

import { teilvorlagen, vorlage } from "@s1/domaene";

import { teilbezeichnungen, zuganlage } from "../../kontrakt/zuganlage.js";
import { AB } from "./demostruktur.js";
import { STELLE, schrittAls, type Demoschritt } from "./drehbuch.js";
import { statusNeu } from "./zelle.js";

export const DEMO_VORLAGENZUG = "demo-eh-tz-mep";
const HERKUNFT = "OV Meppen";

/** Die Kennungen der Teileinheiten in der Reihenfolge der Vorlage. */
export const DEMO_VORLAGENTEILE = [`${DEMO_VORLAGENZUG}-ztr`, `${DEMO_VORLAGENZUG}-b`, `${DEMO_VORLAGENZUG}-r`] as const;

export function zuganlageschritte(): Demoschritt[] {
  const zug = vorlage("thw-tz-r-c");
  if (zug === undefined) throw new Error("Demo-Drehbuch: Die Zugvorlage TZ-R (C) fehlt.");
  const bezeichnung = `${zug.bezeichnung} Meppen`;
  const namen = teilbezeichnungen(zug, bezeichnung, HERKUNFT);
  const anlage = zuganlage({
    einheitId: DEMO_VORLAGENZUG,
    abschnittId: AB.angefordert,
    vorlage: zug,
    bezeichnung,
    organisation: zug.organisation,
    herkunft: HERKUNFT,
    reihenfolge: 60,
    staerkeQuelle: "TEILE",
    staerke: { fuehrer: 0, unterfuehrer: 0, mannschaft: 0 },
    teile: teilvorlagen(zug.id).map((teil, i) => ({
      einheitId: DEMO_VORLAGENTEILE[i] ?? `${DEMO_VORLAGENZUG}-${String(i)}`,
      vorlage: teil,
      bezeichnung: namen[i] ?? teil.bezeichnung,
      staerke: teil.sollStaerke ?? { fuehrer: 0, unterfuehrer: 0, mannschaft: 0 },
    })),
  });
  const [zugtrupp, bergung] = DEMO_VORLAGENTEILE;
  return [
    ...anlage.map((entwurf) => schrittAls(STELLE.s1, 676, entwurf)),
    ...[DEMO_VORLAGENZUG, zugtrupp, bergung].map((id) => schrittAls(STELLE.s1, 702, statusNeu(id, "ANMARSCH"))),
  ];
}
