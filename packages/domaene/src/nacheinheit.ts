/**
 * Personen und Fahrzeuge eines Stands, einmal nach Einheit sortiert.
 *
 * Kennzahlen und Tabelle fragen je Einheit nach ihren Personen und
 * Fahrzeugen. Wer dafür jedes Mal über alle läuft, läuft bei hundert Zeilen
 * hundertmal über zehntausend Fahrzeuge. Der Fold liefert nach jedem Ereignis
 * neue Sammlungen und ändert an den alten nichts; deshalb darf die Sortierung
 * an der Sammlung hängen und verschwindet mit ihr.
 *
 * Entfernte Einträge fehlen: Sie sind nicht mehr da und zählen nirgends.
 */

import type { Id } from "./werte.js";
import type { FahrzeugZustand, PersonZustand, Zustand } from "./zustand.js";

interface Zugehoerig {
  readonly id: Id;
  readonly einheitId?: { readonly wert: unknown };
  readonly entfernt?: { readonly wert: unknown };
}

type JeEinheit<T> = ReadonlyMap<Id, readonly T[]>;

function sortiere<T extends Zugehoerig>(eintraege: { readonly [id: string]: T }): JeEinheit<T> {
  const karte = new Map<Id, T[]>();
  for (const eintrag of Object.values(eintraege)) {
    const einheitId = eintrag.einheitId?.wert;
    if (typeof einheitId !== "string" || eintrag.entfernt?.wert === true) continue;
    const bisher = karte.get(einheitId);
    if (bisher === undefined) karte.set(einheitId, [eintrag]);
    else bisher.push(eintrag);
  }
  // Codepoint-Ordnung der Kennungen: Zwei Clients zeigen dieselbe Reihenfolge.
  for (const eigene of karte.values()) eigene.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return karte;
}

const PERSONEN = new WeakMap<Zustand["personen"], JeEinheit<PersonZustand>>();
const FAHRZEUGE = new WeakMap<Zustand["fahrzeuge"], JeEinheit<FahrzeugZustand>>();

/** Die nicht entfernten Personen einer Einheit, nach Kennung. */
export function personenNachEinheit(zustand: Zustand, einheitId: Id): readonly PersonZustand[] {
  let karte = PERSONEN.get(zustand.personen);
  if (karte === undefined) PERSONEN.set(zustand.personen, (karte = sortiere(zustand.personen)));
  return karte.get(einheitId) ?? [];
}

/** Die nicht entfernten Fahrzeuge einer Einheit, nach Kennung. */
export function fahrzeugeNachEinheit(zustand: Zustand, einheitId: Id): readonly FahrzeugZustand[] {
  let karte = FAHRZEUGE.get(zustand.fahrzeuge);
  if (karte === undefined) FAHRZEUGE.set(zustand.fahrzeuge, (karte = sortiere(zustand.fahrzeuge)));
  return karte.get(einheitId) ?? [];
}
