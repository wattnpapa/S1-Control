/**
 * „Entfernen …“ einer Einheit (M3.2): mit Grund (§2.4), denn es nimmt eine
 * gemeldete Kraft aus allen Summen, ohne sie zu löschen (§5.4.5).
 *
 * An einem Zug fragt die Maske nach den Teileinheiten (S1-Ausbau §3).
 * Vorbelegt ist nein: Wer den Zug auflöst, will meist die Gruppen behalten.
 */

import { useState } from "react";

import { projektion, type Tabellenzeile } from "@s1/domaene";

import { entfernung } from "../kontrakt/bedienschritte.js";
import { Maske } from "./Maske.js";
import { koepfe, staerkezahlen } from "./Staerkezelle.js";
import { useNachSchreiben } from "./useNachSchreiben.js";
import { useSchrittfolge } from "./useSchrittfolge.js";
import { useMitnahme } from "./Zugmitnahme.js";

interface EntfernmaskeEigenschaften {
  readonly zeile: Tabellenzeile;
  readonly aufSchliessen: () => void;
  readonly aufGeschrieben?: (() => void) | undefined;
}

/** Was mit der Stärke geschieht, wenn der Zug geht und die Teileinheiten bleiben. */
function ohneTeile(zeile: Tabellenzeile): string {
  return zeile.wirksameStaerkeQuelle === "TEILE"
    ? "Die Teileinheiten bleiben, gehören zu keinem Zug mehr und zählen weiter selbst. Die Gesamtstärke ändert sich nicht."
    : `Die Teileinheiten bleiben und zählen danach wieder selbst, zusammen ${staerkezahlen(zeile.teileinheitenSumme ?? { fuehrer: 0, unterfuehrer: 0, mannschaft: 0 })} statt der Meldung des Zuges.`;
}

export function Entfernmaske({ zeile, aufSchliessen, aufGeschrieben }: EntfernmaskeEigenschaften): React.JSX.Element {
  const [grund, setzeGrund] = useState("");
  const folge = useSchrittfolge();
  const mitnahme = useMitnahme([zeile], {
    vorgabe: false,
    folge: { mit: "Zug und Teileinheiten fallen mit demselben Grund aus allen Summen.", ohne: ohneTeile(zeile) },
  });
  const nachSchreiben = useNachSchreiben(aufSchliessen, aufGeschrieben);
  const kennungen = [zeile.einheitId, ...mitnahme.teile.map((teil) => teil.einheitId)];
  const hindernis = grund.trim() === "" ? "Grund eintragen (Pflicht)" : mitnahme.wartegrund;
  const gemeldet = projektion.gemeldeteStaerkeDerZeile(zeile);
  return (
    <Maske
      titel={`„${zeile.anzeige}“ entfernen`}
      bestaetigungstext="Entfernen"
      bereit={!folge.gesperrt && hindernis === undefined}
      {...(hindernis === undefined ? {} : { bereitGrund: hindernis })}
      aufAbbrechen={aufSchliessen}
      aufBestaetigen={async () => {
        const fertig = await folge.schreibe(JSON.stringify([grund, kennungen]), () => kennungen.map((id) => entfernung(id, grund.trim())));
        if (fertig) await nachSchreiben();
      }}
    >
      <p className="hinweistext" data-testid="entfernen-betrifft">
        Betrifft: „{zeile.anzeige}“, Stärke {staerkezahlen(gemeldet)} ({String(koepfe(gemeldet))} Kräfte).
      </p>
      {mitnahme.anzeige}
      <label>
        Grund (Pflicht)
        <input
          value={grund}
          onChange={(e) => {
            setzeGrund(e.target.value);
          }}
        />
      </label>
      <p className="hinweistext">
        Entfernen ist kein Löschen: Die Einheit bleibt in der Akte und im Tagebuch, fällt
        aber aus allen Summen. Wer das später liest, soll erfahren, warum eine gemeldete Kraft
        nicht mehr zählt — deshalb ist der Grund Pflicht.
      </p>
      {folge.anzeige}
    </Maske>
  );
}
