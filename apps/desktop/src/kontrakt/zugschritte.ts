/**
 * Die Schrittbauer der Züge (KONZEPT-S1-AUSBAU.md §3).
 *
 * Zuordnen und Lösen ändern nur die Zugehörigkeit, nie Abschnitt oder Status:
 * Eine Teileinheit darf woanders stehen als ihr Zug. Dieselben Bauer benutzen
 * die Oberfläche und das Demo-Drehbuch (CLAUDE.md).
 */

import type { StaerkeQuelle } from "@s1/domaene";

import { einbuchungsschritte, type Einbuchungsstand, type Einbuchungswahl } from "./einbuchungsschritte.js";
import type { Entwurf } from "./index.js";

/** Eine Einheit und der Zug, den die Maske an ihr zeigt (§2.2a). */
export interface Zugstand {
  readonly einheitId: string;
  readonly zugId?: string | undefined;
}

function zugfeld(einheitId: string, feld: string, wechsel: { readonly vorher: string | null; readonly neu: string | null }): Entwurf {
  return { typ: "EinheitStammdatenGeaendert", nutzlast: { einheitId, feld }, vorher: wechsel.vorher, neu: wechsel.neu };
}

/** Ordnet die Einheiten dem Zug zu; wer schon dort ist und der Zug selbst bleiben aus. */
export function zuordnung(einheiten: readonly Zugstand[], zugId: string): readonly Entwurf[] {
  return einheiten
    .filter((e) => e.einheitId !== zugId && e.zugId !== zugId)
    .map((e) => zugfeld(e.einheitId, "uebergeordneteEinheitId", { vorher: e.zugId ?? null, neu: zugId }));
}

/** Löst die Einheiten aus ihrem Zug; ohne Zug entsteht kein Schritt. */
export function loesung(einheiten: readonly Zugstand[]): readonly Entwurf[] {
  return einheiten
    .filter((e) => e.zugId !== undefined)
    .map((e) => zugfeld(e.einheitId, "uebergeordneteEinheitId", { vorher: e.zugId ?? null, neu: null }));
}

/**
 * Setzt, welche Zahl eines Zuges gilt; `null` stellt die Vorgabe wieder her
 * (eigene Meldung, wenn eine da ist, sonst die Summe der Teileinheiten).
 */
export function staerkeQuelleSetzen(einheitId: string, vorher: StaerkeQuelle | null, neu: StaerkeQuelle | null): Entwurf {
  return zugfeld(einheitId, "staerkeQuelle", { vorher, neu });
}

/**
 * „Status …" und Verschieben an einem Zug, mit seinen Teileinheiten.
 *
 * Je Einheit nur, was sich ändert, mit ihrem eigenen Vorher-Wert: Eine
 * Teileinheit, die schon am Ziel steht, bekommt keinen Schritt. Wer
 * mitgenommen wird, wählt die Maske über `teileinheiten` (aus `zugAnfordern`);
 * die leere Liste heißt „nur der Zug".
 */
export function zugEinbuchung(zug: Einbuchungsstand, teileinheiten: readonly Einbuchungsstand[], wahl: Einbuchungswahl): readonly Entwurf[] {
  return [zug, ...teileinheiten].flatMap((stand) => einbuchungsschritte(stand, wahl));
}
