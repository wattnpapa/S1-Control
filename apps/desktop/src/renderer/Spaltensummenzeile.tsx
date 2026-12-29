/**
 * Die Summen der eigenen Zahlspalten unter der Einheitentabelle
 * (KONZEPT-S1-AUSBAU.md §5).
 *
 * Anders als die Stärken steht hier jede Zahl unter **ihrer** Spalte: Es kann
 * mehrere geben, und „4950" ohne Spalte ist keine Auskunft. Die Zeile fehlt,
 * solange keine eigene Zahlspalte zu sehen ist.
 */

import { projektion, type Spalte, type Summenwerte } from "@s1/domaene";

import { summierteSpalte } from "./EigeneSpalten.js";

const TITEL = "Über alle Einheiten dieser Ansicht, auch erwartete und beendete; entfernte zählen nicht.";

/** Die Summe unter oder über einer Spalte; leer, wo es keine gibt oder niemand etwas gemeldet hat. */
export function eigeneSummeText(spalte: Spalte, summen: Summenwerte | undefined): string {
  const spalteId = summierteSpalte(spalte);
  return spalteId === undefined ? "" : projektion.spaltenwertText("ZAHL", summen?.[spalteId]);
}

export function Spaltensummenzeile({ spalten, summen, vorweg }: {
  readonly spalten: readonly Spalte[];
  readonly summen: Summenwerte | undefined;
  /** Spalten vor den übergebenen (Abschnitt). */
  readonly vorweg: number;
}): React.JSX.Element | null {
  const erste = spalten.findIndex((spalte) => summierteSpalte(spalte) !== undefined);
  if (erste === -1 || summen === undefined) return null;
  return (
    <tr className="summenzeile eigenesummen">
      <th scope="row" colSpan={erste + vorweg} title={TITEL}>
        <div className="summeninhalt">
          <span className="summentitel">Summe eigene Spalten</span>
        </div>
      </th>
      {spalten.slice(erste).map((spalte) => (
        <td key={spalte.schluessel} className="zahl" title={TITEL}>
          {eigeneSummeText(spalte, summen)}
        </td>
      ))}
    </tr>
  );
}
