/**
 * Die Liste in „Eigene Spalten …": umbenennen, Reihenfolge, aus- und
 * einblenden (KONZEPT-S1-AUSBAU.md §5). Jeder Knopf wirkt sofort und für alle
 * Arbeitsplätze; ausgeblendete Spalten stehen in einer zweiten Liste.
 */

import { useState } from "react";

import type { EigeneSpalte } from "@s1/domaene";

/** Was die Liste auslöst; `true` heißt geschrieben. */
export interface Spaltenhandlungen {
  readonly benenne: (spalte: EigeneSpalte, gesehen: string, neu: string) => Promise<boolean>;
  readonly schiebe: (spalte: EigeneSpalte, richtung: -1 | 1) => void;
  readonly blende: (spalte: EigeneSpalte, aus: boolean) => void;
  /** Die Warnung zu einem Namen, den es schon gibt. */
  readonly warnung: (name: string, ausser: string) => string | undefined;
}

interface Zeileneigenschaften {
  readonly spalte: EigeneSpalte;
  readonly handlungen: Spaltenhandlungen;
  readonly gesperrt: boolean;
  readonly stelle: { readonly erste: boolean; readonly letzte: boolean };
}

/** Der Name mit „Umbenennen", solange er geändert ist; Enter tut dasselbe, nicht „Spalte anlegen". */
function Namensfeld({ spalte, handlungen, gesperrt }: Omit<Zeileneigenschaften, "stelle">): React.JSX.Element {
  // Gemerkt wird, was beim ersten Tippen da stand: Ein Kollege, der inzwischen umbenennt, wird nicht überschrieben.
  const [eingabe, setzeEingabe] = useState<{ readonly text: string; readonly gesehen: string } | undefined>(undefined);
  const text = eingabe?.text ?? spalte.name;
  const geaendert = text.trim() !== spalte.name && text.trim() !== "";
  const warnung = geaendert ? handlungen.warnung(text, spalte.spalteId) : undefined;
  const benenne = (): void => {
    if (!geaendert || gesperrt) return;
    void handlungen.benenne(spalte, eingabe?.gesehen ?? spalte.name, text).then((geschrieben) => {
      // Nach einer Abweisung gilt der zweite Versuch dem, was jetzt da steht.
      setzeEingabe(geschrieben ? undefined : { text, gesehen: spalte.name });
    });
  };
  return (
    <>
      <span className="spaltenname">
        <input
          value={text}
          aria-label={`Name der Spalte ${spalte.name}`}
          disabled={gesperrt}
          onChange={(e) => {
            setzeEingabe({ text: e.target.value, gesehen: eingabe?.gesehen ?? spalte.name });
          }}
          onKeyDown={(ereignis) => {
            if (ereignis.key !== "Enter") return;
            ereignis.preventDefault();
            ereignis.stopPropagation();
            benenne();
          }}
        />
        {geaendert && (
          <button type="button" disabled={gesperrt} onClick={benenne}>
            Umbenennen
          </button>
        )}
      </span>
      {warnung !== undefined && (
        <span className="warnung" role="alert">
          {warnung}
        </span>
      )}
    </>
  );
}

function SichtbareZeile({ spalte, handlungen, gesperrt, stelle }: Zeileneigenschaften): React.JSX.Element {
  return (
    <li>
      <Namensfeld spalte={spalte} handlungen={handlungen} gesperrt={gesperrt} />
      <span className="spaltenart">{spalte.artWort}</span>
      <span className="spaltenknoepfe">
        <button type="button" title="In der Tabelle weiter nach links" aria-label={`${spalte.name} weiter nach links`} disabled={gesperrt || stelle.erste} onClick={() => { handlungen.schiebe(spalte, -1); }}>
          ↑
        </button>
        <button type="button" title="In der Tabelle weiter nach rechts" aria-label={`${spalte.name} weiter nach rechts`} disabled={gesperrt || stelle.letzte} onClick={() => { handlungen.schiebe(spalte, 1); }}>
          ↓
        </button>
        <button type="button" title="An allen Arbeitsplätzen ausblenden; die Werte bleiben erhalten" aria-label={`${spalte.name} für alle ausblenden`} disabled={gesperrt} onClick={() => { handlungen.blende(spalte, true); }}>
          Ausblenden
        </button>
      </span>
    </li>
  );
}

export function Spaltenliste({ spalten, handlungen, gesperrt }: { readonly spalten: readonly EigeneSpalte[]; readonly handlungen: Spaltenhandlungen; readonly gesperrt: boolean }): React.JSX.Element {
  const sichtbar = spalten.filter((spalte) => !spalte.entfernt);
  const ausgeblendet = spalten.filter((spalte) => spalte.entfernt);
  return (
    <>
      {sichtbar.length > 0 && (
        <ul className="spaltenliste" aria-label="Sichtbare eigene Spalten">
          {sichtbar.map((spalte, i) => (
            <SichtbareZeile key={spalte.spalteId} spalte={spalte} handlungen={handlungen} gesperrt={gesperrt} stelle={{ erste: i === 0, letzte: i === sichtbar.length - 1 }} />
          ))}
        </ul>
      )}
      {ausgeblendet.length > 0 && (
        <>
          <h4>Ausgeblendet</h4>
          <ul className="spaltenliste" aria-label="Ausgeblendete eigene Spalten">
            {ausgeblendet.map((spalte) => (
              <li key={spalte.spalteId}>
                <span className="spaltenname">{spalte.name}</span>
                <span className="spaltenart">{spalte.artWort}</span>
                <span className="spaltenknoepfe">
                  <button type="button" aria-label={`${spalte.name} für alle einblenden`} disabled={gesperrt} onClick={() => { handlungen.blende(spalte, false); }}>
                    Einblenden
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
