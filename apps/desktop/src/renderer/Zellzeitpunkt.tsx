/**
 * „Zeit …“ neben der Statusauswahl in der Tabellenzelle (S1-Ausbau §2).
 *
 * Der schnelle Weg bleibt, wie er ist: Status wählen, Enter. Wer einen
 * nachgetragenen Wechsel datieren will, klappt das Feld auf, tippt die
 * Funkzeit und drückt dort Enter. Leer heißt jetzt.
 */

import { useState } from "react";

import type { Entwurf } from "../kontrakt/index.js";
import { liesVergangeneZeit } from "./statuszeitpunkt.js";

export const TEXT_ZEIT_OHNE_WECHSEL = "Der Status ist unverändert. Ein Zeitpunkt gehört zu einem Wechsel: neuen Status wählen oder Esc.";

/** Was eine Zelle außer ihrem Wert mitschreibt. */
export interface Zellzusatz {
  /** Wann der Status galt, wenn nicht jetzt. */
  readonly statusZeit?: string;
}

/** Der Statuswechsel mit seinem Zeitpunkt; jeder andere Entwurf bleibt unverändert. */
export function mitZeitpunkt(entwurf: Entwurf, zusatz: Zellzusatz | undefined): Entwurf {
  if (entwurf.typ !== "StatusGesetzt" || zusatz?.statusZeit === undefined) return entwurf;
  return { ...entwurf, nutzlast: { ...(entwurf.nutzlast as Record<string, unknown>), ereignisZeit: zusatz.statusZeit } };
}

interface Zelltasten {
  readonly uebernehme: () => void;
  readonly abbrechen: () => void;
}

export interface Zellzeitpunkt {
  readonly fehler: string | undefined;
  readonly zusatz: Zellzusatz | undefined;
  readonly anzeige: (tasten: Zelltasten) => React.JSX.Element | null;
}

export function useZellzeitpunkt(anStatus: boolean): Zellzeitpunkt {
  const [eingabe, setzeEingabe] = useState<string | undefined>(undefined);
  const { zeit, fehler } = liesVergangeneZeit(eingabe);
  return {
    fehler,
    zusatz: zeit === undefined ? undefined : { statusZeit: zeit },
    anzeige: (tasten) => (anStatus ? <Zeitfeld eingabe={eingabe} aufEingabe={setzeEingabe} tasten={tasten} /> : null),
  };
}

function Zeitfeld({ eingabe, aufEingabe, tasten }: { readonly eingabe: string | undefined; readonly aufEingabe: (eingabe: string) => void; readonly tasten: Zelltasten }): React.JSX.Element {
  if (eingabe === undefined) {
    return (
      <button
        type="button"
        title="Zeitpunkt des Statuswechsels eintragen; ohne ihn gilt jetzt"
        // Der Knopf nimmt der Auswahl den Fokus nicht — sonst gälte der Tipp als Wegklicken.
        onMouseDown={(e) => e.preventDefault()}
        onClick={(e) => {
          e.stopPropagation();
          aufEingabe("");
        }}
      >
        Zeit …
      </button>
    );
  }
  return (
    <input
      autoFocus
      className="mono zellzeit"
      value={eingabe}
      aria-label="Zeitpunkt des Statuswechsels"
      placeholder="jetzt, 1045"
      title="Funkzeit „1045“ oder Datum-Zeit-Gruppe „171045nov26“; leer gilt jetzt"
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => aufEingabe(e.target.value)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        if (e.key === "Enter") tasten.uebernehme();
        else tasten.abbrechen();
      }}
    />
  );
}
