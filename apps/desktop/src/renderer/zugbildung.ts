/**
 * Die Schritte hinter „Zugehörigkeit …“ — rein, damit sie ohne Maske prüfbar
 * sind (S1-Ausbau §3).
 */

import type { Organisation, StaerkeQuelle, Tabellenzeile } from "@s1/domaene";

import { einbuchungsschritte } from "../kontrakt/einbuchungsschritte.js";
import { STATUS_VORBELEGUNG, einheitsanlage } from "../kontrakt/einheitsanlage.js";
import type { Entwurf, Zugansicht } from "../kontrakt/index.js";
import { loesung, staerkeQuelleSetzen, zuordnung, type Zugstand } from "../kontrakt/zugschritte.js";

/** Was mit den markierten Einheiten geschehen soll. */
export type Zugvorhaben = "zuordnen" | "bilden" | "loesen" | "quelle";

export interface Zugeingaben {
  readonly vorhaben: Zugvorhaben;
  readonly zugId: string;
  readonly bezeichnung: string;
  readonly herkunft: string;
  readonly quelle: StaerkeQuelle | undefined;
}

function wert(zeile: Tabellenzeile | undefined, schluessel: string): string | undefined {
  const w = zeile?.zellen[schluessel]?.wert;
  return typeof w === "string" && w !== "" ? w : undefined;
}

/**
 * Der neue Zug steht, wo die erste markierte Einheit steht, mit ihrem Status
 * und ihrer Organisation. Eine eigene Stärke hat er nicht: Es zählen seine
 * Teileinheiten, die Gesamtzahl ändert sich also nicht.
 */
function neuerZug(erste: Tabellenzeile, eingaben: Zugeingaben, zugId: string): readonly Entwurf[] {
  const anlage = einheitsanlage({
    einheitId: zugId,
    abschnittId: erste.abschnittId,
    bezeichnung: eingaben.bezeichnung,
    organisation: (wert(erste, "organisation") ?? "THW") as Organisation,
    ebene: "ZUG",
    staerke: { fuehrer: 0, unterfuehrer: 0, mannschaft: 0 },
    reihenfolge: erste.reihenfolge,
    herkunft: eingaben.herkunft,
    staerkeQuelle: "TEILE",
  });
  return [anlage, ...einbuchungsschritte({ einheitId: zugId, status: STATUS_VORBELEGUNG }, { status: wert(erste, "status") ?? STATUS_VORBELEGUNG })];
}

/** Die markierten Einheiten mit dem gesetzten Verweis, den die Maske gesehen hat. */
export function staendeAus(gewaehlte: readonly Tabellenzeile[], ansicht: Zugansicht): readonly Zugstand[] {
  return gewaehlte.map((zeile) => ({ einheitId: zeile.einheitId, zugId: ansicht.einheiten[zeile.einheitId]?.zugId }));
}

/** @param neueZugId die Kennung eines neuen Zuges, stabil über Wiederholungen. */
export function zugschritteAus(gewaehlte: readonly Tabellenzeile[], ansicht: Zugansicht, eingaben: Zugeingaben, neueZugId: () => string): readonly Entwurf[] {
  const staende = staendeAus(gewaehlte, ansicht);
  const erste = gewaehlte[0];
  if (erste === undefined) return [];
  switch (eingaben.vorhaben) {
    case "zuordnen":
      return zuordnung(staende, eingaben.zugId);
    case "loesen":
      return loesung(staende);
    case "bilden": {
      const zugId = neueZugId();
      return [...neuerZug(erste, eingaben, zugId), ...zuordnung(staende, zugId)];
    }
    case "quelle": {
      const zug = ansicht.einheiten[erste.einheitId];
      return zug === undefined || eingaben.quelle === undefined ? [] : [staerkeQuelleSetzen(zug.einheitId, zug.staerkeQuelle, eingaben.quelle)];
    }
  }
}

/** Warum noch nicht übernommen werden kann; `undefined` heißt bereit. */
export function zughindernis(eingaben: Zugeingaben, ansicht: Zugansicht | undefined, anzahlMitWirkung: number): string | undefined {
  if (ansicht === undefined) return "Züge werden geladen";
  if (eingaben.vorhaben === "bilden") return eingaben.bezeichnung.trim() === "" ? "Bezeichnung des Zuges eintragen" : undefined;
  if (eingaben.vorhaben === "zuordnen" && eingaben.zugId === "") return "Zug wählen";
  if (eingaben.vorhaben === "quelle") return anzahlMitWirkung === 0 ? "Es zählt schon diese Zahl" : undefined;
  return anzahlMitWirkung === 0 ? "Die markierten Einheiten gehören schon zu diesem Zug" : undefined;
}
