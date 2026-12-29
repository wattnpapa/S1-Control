/**
 * „⚠ 15 Köpfe fehlen“ neben der Ist-Stärke im Kopfband (S1-Ausbau §3): Teileinheiten sind vor Ort, gezählt wird aber bei einem Zug,
 * der noch nicht oder nicht mehr vor Ort ist.
 *
 * Steht, solange es so ist — nicht wegklickbar, denn die Zahl daneben ist so
 * lange zu klein. Der Klick öffnet die Maske, die es auflöst.
 */

import { useState } from "react";

import { projektion } from "@s1/domaene";

import type { Lagebild } from "../kontrakt/index.js";
import { Zugwarnmaske } from "./Zugwarnmaske.js";

export function Koepfewarnung({ warnungen }: { readonly warnungen: Lagebild["zugwarnungen"] }): React.JSX.Element | null {
  const [offen, setzeOffen] = useState(false);
  if (warnungen === undefined || warnungen.length === 0) return null;
  const fehlend = warnungen.reduce((summe, w) => summe + w.koepfe, 0);
  return (
    <>
      <button
        type="button"
        className="marke-zustand zugmarke fehler koepfewarnung"
        title={warnungen.map(projektion.zugwarnungText).join("\n")}
        onClick={() => setzeOffen(true)}
      >
        ⚠ {fehlend === 1 ? "1 Kopf fehlt" : `${String(fehlend)} Köpfe fehlen`}
      </button>
      {offen && <Zugwarnmaske warnungen={warnungen} aufSchliessen={() => setzeOffen(false)} />}
    </>
  );
}
