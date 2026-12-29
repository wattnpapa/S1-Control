/**
 * „Verschieben …“ für eine oder mehrere markierte Einheiten (M3.2), an einem
 * Zug auf Wunsch mit seinen Teileinheiten (S1-Ausbau §3).
 *
 * Je Einheit ein Ereignis, und zwar nacheinander: Jede trägt ihren eigenen
 * `vorher`-Wert (§2.2a), und ein gemeinsames Ereignis für mehrere Einheiten
 * gibt es im Katalog nicht. „Rückgängig“ nimmt sie zusammen zurück.
 */

import { useState } from "react";

import type { Tabellenzeile } from "@s1/domaene";

import { verschiebung } from "../kontrakt/bedienschritte.js";
import { useLaden } from "./laden.js";
import { Maske } from "./Maske.js";
import { Abschnittswahl } from "./Maskenfelder.js";
import { useNachSchreiben } from "./useNachSchreiben.js";
import { useSchrittfolge } from "./useSchrittfolge.js";
import { useMitnahme } from "./Zugmitnahme.js";

export interface AuswahlmaskeEigenschaften {
  readonly gewaehlte: readonly Tabellenzeile[];
  readonly aufSchliessen: () => void;
  readonly aufGeschrieben?: (() => void) | undefined;
}

const MITNAHME = {
  vorgabe: true,
  folge: {
    mit: "Zug und Teileinheiten stehen danach im selben Abschnitt, auch die, die bisher woanders waren.",
    ohne: "Nur der Zug wird verschoben. Die Teileinheiten bleiben in ihrem Abschnitt und gehören weiter zum Zug.",
  },
};

export function Verschiebemaske({ gewaehlte, aufSchliessen, aufGeschrieben }: AuswahlmaskeEigenschaften): React.JSX.Element {
  // Kein vorbelegtes Ziel: Der gewählte Abschnitt ist der Herkunftsort der markierten Einheiten.
  const [ziel, setzeZiel] = useState("");
  const abschnitte = useLaden((zustand) => zustand.baum?.baum) ?? [];
  const folge = useSchrittfolge();
  const mitnahme = useMitnahme(gewaehlte, MITNAHME);
  const nachSchreiben = useNachSchreiben(aufSchliessen, aufGeschrieben);
  const einheiten = [...gewaehlte, ...mitnahme.teile];
  const plane = () =>
    einheiten.flatMap((e) => (e.abschnittId === undefined || e.abschnittId === ziel ? [] : [verschiebung(e.einheitId, e.abschnittId, ziel)]));
  const hindernis = ziel === "" ? "Zielabschnitt wählen" : (mitnahme.wartegrund ?? (plane().length === 0 ? "Ziel ist der bisherige Abschnitt – anderen Abschnitt wählen" : undefined));
  return (
    <Maske
      titel={`${String(gewaehlte.length)} Einheit(en) verschieben`}
      bestaetigungstext="Verschieben"
      bereit={!folge.gesperrt && hindernis === undefined}
      {...(hindernis === undefined ? {} : { bereitGrund: hindernis })}
      aufAbbrechen={aufSchliessen}
      aufBestaetigen={async () => {
        if (await folge.schreibe(JSON.stringify([ziel, einheiten.map((e) => e.einheitId)]), plane)) await nachSchreiben();
      }}
    >
      <label>
        Nach Abschnitt
        <Abschnittswahl wert={ziel} abschnitte={abschnitte} aufWahl={setzeZiel} />
      </label>
      {mitnahme.anzeige}
      <ul className="hinweistext">
        {gewaehlte.map((zeile) => (
          <li key={zeile.einheitId}>
            {zeile.anzeige} (bisher {zeile.abschnittName})
          </li>
        ))}
      </ul>
      {folge.anzeige}
    </Maske>
  );
}
