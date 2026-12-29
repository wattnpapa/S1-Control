/**
 * Eine Einheit über die Schnellanlage: Der S1 tippt den Funkrufnamen, den das
 * anfahrende Fahrzeug am Funk nennt, und die Maske füllt den Rest vor.
 *
 * Derselbe Weg wie in `EinheitAnlegen.tsx`: `schnellvorschlag` liest den Text,
 * dann folgen die Anlage aus der Vorlage und das Fahrzeug mit dem Funkrufnamen.
 * Die Einheit ist noch im Anmarsch und wartet am Meldekopf auf ihre Anmeldung.
 */

import { schnellvorschlag, vorlage } from "@s1/domaene";

import { anlageAusVorlage } from "../../kontrakt/bedienschritte.js";
import { funkrufnameDerAnlage } from "../../kontrakt/schnellanlage.js";
import { AB } from "./demostruktur.js";
import { STELLE, schrittAls, vorhandene, type Demoschritt } from "./drehbuch.js";
import { statusNeu, zelleNeu } from "./zelle.js";

/** Was der S1 in „Funkrufname oder Kurzbezeichnung“ tippt. */
export const DEMO_SCHNELLTEXT = "heros cloppenburg 24 / 55";
export const DEMO_SCHNELLEINHEIT = "demo-e-schnell";
const FAHRZEUG = "demo-f-schnell";

export function schnellanlageschritte(): Demoschritt[] {
  const vorschlag = schnellvorschlag(DEMO_SCHNELLTEXT);
  const gewaehlt = vorschlag?.vorlageId === undefined ? undefined : vorlage(vorschlag.vorlageId);
  if (vorschlag === undefined || gewaehlt === undefined) throw new Error(`Demo-Drehbuch: „${DEMO_SCHNELLTEXT}“ ergibt keine Vorlage.`);
  const { bezeichnung, herkunft } = vorschlag;
  const anlage = anlageAusVorlage({
    einheitId: DEMO_SCHNELLEINHEIT,
    abschnittId: AB.angefordert,
    vorlage: gewaehlt,
    reihenfolge: 60,
    ...(bezeichnung === undefined ? {} : { bezeichnung }),
    ...(herkunft === undefined ? {} : { herkunft }),
  });
  const funk = funkrufnameDerAnlage(DEMO_SCHNELLEINHEIT, FAHRZEUG, DEMO_SCHNELLTEXT);
  return vorhandene([
    schrittAls(STELLE.s1, 696, anlage),
    funk === undefined ? undefined : schrittAls(STELLE.s1, 696, funk),
    schrittAls(STELLE.s1, 698, statusNeu(DEMO_SCHNELLEINHEIT, "ANMARSCH")),
    schrittAls(STELLE.s1, 699, zelleNeu("bemerkung", DEMO_SCHNELLEINHEIT, (einheit) => einheit.bemerkung?.wert, "Über Funk angemeldet, Erfassungsbogen folgt am Meldekopf")),
  ]);
}
