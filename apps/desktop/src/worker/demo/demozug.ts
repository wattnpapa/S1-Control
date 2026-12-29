/**
 * Demo-Einsatz: Züge mit Teileinheiten, Statuszeit und Abwesenheit vom
 * Standort (KONZEPT-S1-AUSBAU.md §2, §3).
 *
 * Zwei Züge, je eine Stärkequelle:
 *
 * - Der **Technische Zug OV Oldenburg** hat keine eigene Zahl (`TEILE`): Es
 *   zählen Zugtrupp, Bergungs- und Fachgruppen, die mit Bogen da sind — auch
 *   die Fachgruppe N, die im Nachbarabschnitt steht.
 * - Der **Fachzug der Feuerwehr Ammerland** hat sich geschlossen gemeldet
 *   (`EIGEN`). Seine Gruppe am Füllplatz ist einzeln geführt, ihre Köpfe
 *   stecken in der Meldung des Zuges und zählen nicht noch einmal.
 *
 * Die Gesamtstärke des Einsatzes ändert keiner der Schritte.
 */

import type { EinheitZustand } from "@s1/domaene";

import { einbuchungsschritte, type Einbuchungsstand, type Einbuchungswahl } from "../../kontrakt/einbuchungsschritte.js";
import { einheitsanlage } from "../../kontrakt/einheitsanlage.js";
import { loesung, staerkeQuelleSetzen, zuordnung } from "../../kontrakt/zugschritte.js";
import { EH } from "./demoeinheiten.js";
import { AB } from "./demostruktur.js";
import { STELLE, schrittAls, type Demoschritt, type Demozeit, type Entwurfsbauer, type Schrittentwurf } from "./drehbuch.js";
import { statusNeu } from "./zelle.js";

/** Der Technische Zug: eine Einheit ohne eigene Kräfte, die ihre Teileinheiten zusammenhält. */
export const TECHNISCHER_ZUG = "demo-eh-tz-ol";
/** Die Gruppe des Fachzugs, die am Füllplatz arbeitet. */
export const GRUPPE_AMMERLAND = "demo-eh-fwamm-gruppe";

const s1 = (minute: number, entwurf: Schrittentwurf): Demoschritt => schrittAls(STELLE.s1, minute, entwurf);

function zugVon(einheit: EinheitZustand | undefined): string | undefined {
  const wert = einheit?.uebergeordneteEinheitId?.wert;
  return typeof wert === "string" ? wert : undefined;
}

function zuZug(einheitId: string, zugId: string): Entwurfsbauer {
  return (zustand) => zuordnung([{ einheitId, zugId: zugVon(zustand.einheiten[einheitId]) }], zugId)[0];
}

function ausZug(einheitId: string): Entwurfsbauer {
  return (zustand) => loesung([{ einheitId, zugId: zugVon(zustand.einheiten[einheitId]) }])[0];
}

/** Ein Schritt aus „Status …": die Maske schreibt jeden einzeln, das Drehbuch auch. */
function einbuchung(einheitId: string, typ: "StatusGesetzt" | "ZeitpunktGesetzt", wahl: Einbuchungswahl): Entwurfsbauer {
  return (zustand) => {
    const einheit = zustand.einheiten[einheitId];
    if (einheit === undefined) return undefined;
    const stand: Einbuchungsstand = {
      einheitId,
      status: einheit.status.wert ?? undefined,
      ovVerlassenAm: einheit.ovVerlassenAm?.wert ?? undefined,
    };
    return einbuchungsschritte(stand, wahl).find((schritt) => schritt.typ === typ);
  };
}

function technischerZug(): Demoschritt[] {
  return [
    s1(28, einheitsanlage({ einheitId: TECHNISCHER_ZUG, abschnittId: AB.ea1, bezeichnung: "Technischer Zug", organisation: "THW", ebene: "ZUG", staerke: { fuehrer: 0, unterfuehrer: 0, mannschaft: 0 }, reihenfolge: 43, herkunft: "OV Oldenburg", staerkeQuelle: "TEILE" })),
    s1(29, zuZug(EH.ztrTz.id, TECHNISCHER_ZUG)),
    s1(29, zuZug(EH.bOl.id, TECHNISCHER_ZUG)),
    s1(31, statusNeu(TECHNISCHER_ZUG, "IM_EINSATZ")),
    s1(54, zuZug(EH.rOl.id, TECHNISCHER_ZUG)),
    // Steht in EA 2 und gehört trotzdem zum Zug.
    s1(57, zuZug(EH.nOl.id, TECHNISCHER_ZUG)),
    // Versehentlich zugeordnet und wieder gelöst: Die Fachgruppe I arbeitet eigenständig im Klärwerk.
    s1(332, zuZug(EH.iOl.id, TECHNISCHER_ZUG)),
    s1(336, ausZug(EH.iOl.id)),
  ];
}

function fachzugAmmerland(zeit: Demozeit): Demoschritt[] {
  return [
    s1(38, einheitsanlage({ einheitId: GRUPPE_AMMERLAND, abschnittId: AB.fuellplatz, bezeichnung: "Gruppe Sandsackfüllung", organisation: "FEUERWEHR", ebene: "GRUPPE", staerke: { fuehrer: 0, unterfuehrer: 1, mannschaft: 5 }, reihenfolge: 44, herkunft: "Feuerwehr Ammerland", uebergeordneteEinheitId: EH.fwAmm.id })),
    s1(39, staerkeQuelleSetzen(EH.fwAmm.id, null, "EIGEN")),
    // Nachgetragen: Der Funkspruch kam zehn Minuten vor dem Eintrag.
    s1(58, einbuchung(GRUPPE_AMMERLAND, "StatusGesetzt", { status: "IM_EINSATZ", statusZeit: zeit.um(48) })),
  ];
}

/** „OV verlassen": einige haben es gemeldet, bei den übrigen steht der Strich — das ist der offene Teil. */
function abfahrten(zeit: Demozeit): Demoschritt[] {
  const abfahrt = (einheitId: string, eingetragen: number, ab: number): Demoschritt =>
    s1(eingetragen, einbuchung(einheitId, "ZeitpunktGesetzt", { ovVerlassenAm: zeit.um(ab) }));
  return [
    abfahrt(EH.ztrTz.id, 32, 2),
    abfahrt(EH.bOl.id, 33, 4),
    abfahrt(EH.bNh.id, 60, 8),
    abfahrt(GRUPPE_AMMERLAND, 59, 6),
    // Schon zurückgeführt: Die Abwesenheit endet mit der Rückführung.
    abfahrt(EH.fwEmd.id, 102, 55),
    abfahrt(EH.wLe.id, 294, 215),
    abfahrt(EH.bWe.id, 562, 520),
  ];
}

export function zugschritte(zeit: Demozeit): Demoschritt[] {
  return [...technischerZug(), ...fachzugAmmerland(zeit), ...abfahrten(zeit)];
}
