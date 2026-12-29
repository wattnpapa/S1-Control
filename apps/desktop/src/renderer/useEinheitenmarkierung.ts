/**
 * Die Markierung in der Einheitentabelle: welche Zeilen gewählt sind und wo
 * das Kontextmenü der Auswahl aufging.
 *
 * Klick markiert eine Zeile allein (ein zweiter Klick hebt sie auf), mit Strg
 * kommt sie dazu oder geht weg. Rechtsklick markiert ebenso, hebt aber nie
 * auf: Ohne Strg ist die Zeile danach allein markiert, mit Strg kommt sie
 * dazu — und das Kontextmenü gilt der Auswahl, die dann steht.
 *
 * Die Auswahlleiste klebt unten im Fenster. Erschiene sie sofort, läge sie
 * beim ersten Klick auf eine der untersten Zeilen schon unter dem Zeiger: Der
 * zweite Klick eines Doppelklicks träfe die Leiste statt der Zelle, im
 * schlechten Fall den Knopf „Entfernen“. Dort wartet sie den Doppelklick ab.
 */

import { useCallback, useEffect, useState } from "react";

import type { Kontextort } from "./Klappmenue.js";
import { umgeschaltet } from "./useSpaltenwahl.js";

/** So hoch ist der Streifen am unteren Fensterrand, in dem die Leiste erscheint. */
const LEISTENHOEHE = 90;

/** Übliche Frist, in der zwei Klicks als Doppelklick gelten. */
const DOPPELKLICK_MS = 500;

type Klick = Pick<React.MouseEvent, "ctrlKey" | "metaKey" | "clientY" | "detail">;

/** Ein Klick mit dem Zeiger (`detail` > 0), wo gleich die Leiste stünde. */
function unterDerLeiste(klick: Klick): boolean {
  return klick.detail > 0 && window.innerHeight - klick.clientY < LEISTENHOEHE;
}

export interface Einheitenmarkierung {
  readonly markiert: readonly string[];
  /** Wartet die Auswahlleiste noch einen möglichen Doppelklick ab? */
  readonly leisteWartet: boolean;
  /** Wo das Kontextmenü aufging; es gilt nur, solange etwas markiert ist. */
  readonly kontext: Kontextort | undefined;
  klick(einheitId: string, ereignis: Klick): void;
  rechtsklick(einheitId: string, ereignis: React.MouseEvent): void;
  hebeAuf(): void;
  schliesseKontext(): void;
}

export function useEinheitenmarkierung(aufEinheit: (einheitId: string | undefined) => void): Einheitenmarkierung {
  const [markiert, setzeMarkiert] = useState<readonly string[]>([]);
  const [kontext, setzeKontext] = useState<Kontextort | undefined>(undefined);
  const [leisteWartet, setzeLeisteWartet] = useState(false);
  useEffect(() => {
    if (!leisteWartet) return;
    const uhr = setTimeout(() => {
      setzeLeisteWartet(false);
    }, DOPPELKLICK_MS);
    return () => {
      clearTimeout(uhr);
    };
  }, [leisteWartet]);
  const hebeAuf = useCallback(() => {
    setzeMarkiert([]);
  }, []);
  const schliesseKontext = useCallback(() => {
    setzeKontext(undefined);
  }, []);
  return {
    markiert,
    leisteWartet,
    kontext: markiert.length > 0 ? kontext : undefined,
    klick: (id, ereignis) => {
      const mitStrg = ereignis.ctrlKey || ereignis.metaKey;
      if (markiert.length === 0 && unterDerLeiste(ereignis)) setzeLeisteWartet(true);
      setzeMarkiert((bisher) => (mitStrg ? umgeschaltet(bisher, id) : bisher.length === 1 && bisher[0] === id ? [] : [id]));
      aufEinheit(id);
    },
    rechtsklick: (id, ereignis) => {
      // Das Menü des Browsers trüge hier nichts bei (Entwurf, offene Fragen).
      ereignis.preventDefault();
      const mitStrg = ereignis.ctrlKey || ereignis.metaKey;
      setzeMarkiert((bisher) => (!mitStrg ? [id] : bisher.includes(id) ? bisher : [...bisher, id]));
      aufEinheit(id);
      setzeKontext({ x: ereignis.clientX, y: ereignis.clientY });
    },
    hebeAuf,
    schliesseKontext,
  };
}
