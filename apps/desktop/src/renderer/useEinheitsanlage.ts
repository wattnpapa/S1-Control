/**
 * Was die Anlegemaske schreibt: die Einheit — oder den Zug mit seinen
 * Teileinheiten — und danach, wo genannt, den Funkrufnamen.
 *
 * Es sind mehrere Bedienschritte, weil es mehrere Ereignisse sind. Bricht es
 * mittendrin ab, setzt das nächste Bestätigen an der Stelle fort: Die Folge
 * merkt sich, wie weit sie kam (`useSchrittfolge.ts`), und die Kennungen
 * bleiben, bis der Dialog schließt. So entsteht nichts doppelt.
 */

import { useRef, useState } from "react";

import type { Entwurf } from "../kontrakt/index.js";
import { funkrufnameDerAnlage } from "../kontrakt/schnellanlage.js";
import { neueId } from "./kennungen.js";
import { useLaden } from "./laden.js";
import { useSchrittfolge, type Schrittfolge } from "./useSchrittfolge.js";

/**
 * Kennung und Reihenfolge, die ein Dialog für seine Anlage einmal vergibt.
 *
 * Bleibt die Antwort aus („Unklar, ob gespeichert"), schickt der Bediener
 * dieselbe Eingabe erneut. Mit frischer Kennung wäre das eine **zweite**
 * Einheit; mit derselben ist es dieselbe Anfrage, und der Dienst legt sie nur
 * einmal an (`web/wiederholung.ts`).
 */
export interface Anlagekennung {
  readonly einheitId: string;
  readonly fahrzeugId: string;
  readonly reihenfolge: number;
  /** Die Kennung der Teileinheit an dieser Stelle der Zugvorlage. */
  readonly teilId: (index: number) => string;
}

function neueKennung(reihenfolge: number): Anlagekennung {
  const teile = new Map<number, string>();
  return {
    einheitId: neueId("E"),
    fahrzeugId: neueId("F"),
    reihenfolge,
    teilId: (index) => {
      const id = teile.get(index) ?? neueId("E");
      teile.set(index, id);
      return id;
    },
  };
}

export interface Einheitsanlagevorgang {
  readonly folge: Schrittfolge;
  /** Die Einheiten stehen, nur der Funkrufname fehlt. */
  readonly einheitSteht: boolean;
  /** @param eingaben Der Inhalt der Maske als Text: gleich heißt fortsetzen. */
  readonly schreibe: (funkrufname: string, eingaben: string, bauEinheiten: (kennung: Anlagekennung) => readonly Entwurf[] | undefined) => Promise<void>;
}

export function useEinheitsanlage(aufSchliessen: () => void): Einheitsanlagevorgang {
  const laden = useLaden();
  const folge = useSchrittfolge();
  const steht = useRef(false);
  const [einheitSteht, setzeEinheitSteht] = useState(false);

  async function schreibe(funkrufname: string, eingaben: string, bauEinheiten: (kennung: Anlagekennung) => readonly Entwurf[] | undefined): Promise<void> {
    // Die Kennung entsteht erst beim Bestätigen: Jede Anlage bekommt ihre eigene –
    // und behält sie, bis der Dialog schließt (siehe `Anlagekennung`).
    const kennung = folge.kennung(() => neueKennung((laden.tabelle?.gesamtzahl ?? 0) + 1));
    if (!steht.current) {
      const einheiten = bauEinheiten(kennung);
      if (einheiten === undefined || !(await folge.schreibe(eingaben, () => einheiten))) return;
      steht.current = true;
    }
    const funk = funkrufnameDerAnlage(kennung.einheitId, kennung.fahrzeugId, funkrufname);
    const vollstaendig = funk === undefined || (await folge.schreibeEinzeln(funk))?.art === "geschrieben";
    if (vollstaendig) aufSchliessen();
    else setzeEinheitSteht(true);
    await laden.holeTabelle();
    await laden.holeBaum();
  }

  return { folge, einheitSteht, schreibe };
}
