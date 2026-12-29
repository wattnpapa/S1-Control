/**
 * Was Suche, Filter und Gruppierung je Einheit brauchen, einmal je Stand
 * gelesen (KONZEPT-S1-AUSBAU.md §6): Qualifikationen, Fahrerlaubnisse,
 * Ortsverbände und Suchtexte. Gebaut wird nur, wonach gefragt wird.
 */

import { funkrufnameDerEinheit } from "../kennzahlen.js";
import { fahrzeugeNachEinheit, personenNachEinheit } from "../nacheinheit.js";
import type { Id } from "../werte.js";
import type { EinheitZustand, FahrzeugZustand, PersonZustand, Zustand } from "../zustand.js";
import { alsOrtsverband } from "./herkunft.js";
import { fahrerlaubnisseDer, Qualifikationsleser, type Merkmalwert } from "./qualifikation.js";

export class Einheitenindex {
  readonly #leser = new Qualifikationsleser();
  readonly #orte = new Map<string, string | undefined>();
  readonly #qualifikationen = new Map<Id, readonly Merkmalwert[]>();
  readonly #klassen = new Map<Id, readonly Merkmalwert[]>();
  readonly #texte = new Map<Id, string>();

  constructor(readonly zustand: Zustand) {}

  personen(einheitId: Id): readonly PersonZustand[] {
    return personenNachEinheit(this.zustand, einheitId);
  }

  fahrzeuge(einheitId: Id): readonly FahrzeugZustand[] {
    return fahrzeugeNachEinheit(this.zustand, einheitId);
  }

  qualifikationen(person: PersonZustand): readonly Merkmalwert[] {
    return gemerkt(this.#qualifikationen, person.id, () => this.#leser.der(person));
  }

  fahrerlaubnisse(person: PersonZustand): readonly Merkmalwert[] {
    return gemerkt(this.#klassen, person.id, () => fahrerlaubnisseDer(person));
  }

  /** Der amtliche Ortsverband zu einem Namen, wenn das Verzeichnis genau einen kennt. */
  ortsverband(name: string): string | undefined {
    return gemerkt(this.#orte, name, () => alsOrtsverband(name));
  }

  /** Der Suchtext einer Einheit, je Stand einmal gebaut (`einheitensuche.ts`). */
  suchtext(einheitId: Id, baue: () => string): string {
    return gemerkt(this.#texte, einheitId, baue);
  }

  /** K31. */
  funkrufname(einheit: EinheitZustand): string {
    return funkrufnameDerEinheit(this.zustand, einheit);
  }
}

function gemerkt<K, V>(karte: Map<K, V>, schluessel: K, baue: () => V): V {
  if (karte.has(schluessel)) return karte.get(schluessel) as V;
  const wert = baue();
  karte.set(schluessel, wert);
  return wert;
}

/**
 * Der Index zu einem Stand. Der Fold liefert nach jedem Ereignis einen neuen
 * Zustand; am selben Objekt ändert sich nichts mehr. Deshalb darf der Index
 * daran hängen: Wer in der Suche weitertippt, baut ihn nicht je Taste neu.
 */
const JE_STAND = new WeakMap<Zustand, Einheitenindex>();

export function einheitenindex(zustand: Zustand): Einheitenindex {
  const bekannt = JE_STAND.get(zustand);
  if (bekannt !== undefined) return bekannt;
  const neu = new Einheitenindex(zustand);
  JE_STAND.set(zustand, neu);
  return neu;
}
