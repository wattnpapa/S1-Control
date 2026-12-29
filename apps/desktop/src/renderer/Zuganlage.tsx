/**
 * Die Teileinheiten einer Zugvorlage in der Anlegemaske (S1-Ausbau §3).
 *
 * Eine Zeile je Teileinheit: Häkchen und drei Zahlen. Jede ist abwählbar, auch
 * der Stab im Fachzug Führung/Kommunikation — er kommt oft nicht mit. Ist jede
 * abgewählt, entsteht der Zug als eine Zeile.
 */

import type { StaerkeQuelle } from "@s1/domaene";

import { istStaerkeEingabe } from "../kontrakt/bedienschritte.js";
import { Staerkefelder, type Staerkeeingabe } from "./Maskenfelder.js";
import { koepfe, staerkezahlen } from "./Staerkezelle.js";
import { mitTeil, type Teilzeile, type Zugaenderungen, type Zugwerte } from "./zuganlagewerte.js";

const QUELLENTITEL: Readonly<Record<StaerkeQuelle, string>> = {
  TEILE: "Stärke je Teileinheit",
  EIGEN: "Stärke nur für den Zug",
};

const QUELLENHINWEIS: Readonly<Record<StaerkeQuelle, string>> = {
  TEILE: "Jede Teileinheit zählt mit ihrer eigenen Zahl; der Zug fasst sie zusammen.",
  EIGEN: "Es zählt eine Zahl, die des Zuges. Die Teileinheiten entstehen mit 0/0/0; was sie später melden, zählt nicht noch einmal.",
};

const ZAHLEN: readonly (readonly [keyof Staerkeeingabe, string])[] = [["fuehrer", "Führer"], ["unterfuehrer", "Unterführer"], ["mannschaft", "Mannschaft"]];

interface ZuganlageEigenschaften {
  readonly aenderungen: Zugaenderungen;
  readonly werte: Zugwerte;
  readonly aufAenderungen: (aenderungen: Zugaenderungen) => void;
}

export function Zuganlage({ aenderungen, werte, aufAenderungen }: ZuganlageEigenschaften): React.JSX.Element {
  const gewaehlt = werte.teile.filter((teil) => teil.an).length;
  return (
    <fieldset className="zuganlage">
      <legend>Teileinheiten ({gewaehlt} von {werte.teile.length})</legend>
      <div className="spaltengruppen" role="group" aria-label="Welche Stärke zählt">
        {(["TEILE", "EIGEN"] as const).map((quelle) => (
          <button key={quelle} type="button" aria-pressed={quelle === werte.quelle} disabled={quelle === "TEILE" && gewaehlt === 0} onClick={() => aufAenderungen({ ...aenderungen, quelle })}>
            {QUELLENTITEL[quelle]}
          </button>
        ))}
      </div>
      <p className="hinweistext">
        {gewaehlt === 0 ? "Keine Teileinheit gewählt: Der Zug entsteht als eine Zeile mit eigener Stärke." : QUELLENHINWEIS[werte.quelle]}
      </p>
      <ul className="teileinheiten">
        {werte.teile.map((teil) => (
          <Teilfeld
            key={teil.index}
            teil={teil}
            mitZahlen={werte.quelle === "TEILE"}
            aufAn={(an) => aufAenderungen(mitTeil(aenderungen, teil.index, { an }))}
            aufStaerke={(staerke) => aufAenderungen(mitTeil(aenderungen, teil.index, { staerke }))}
          />
        ))}
      </ul>
      {werte.quelle === "EIGEN" && <Staerkefelder wert={werte.zugstaerke} aufWert={(zugstaerke) => aufAenderungen({ ...aenderungen, zugstaerke })} />}
      <p className="zugsummenzeile" aria-live="polite">
        {werte.summe === undefined ? <span className="feldwarnung">Stärke prüfen: ganze Zahlen eintragen.</span> : <>Zählt zusammen: <strong className="mono">{staerkezahlen(werte.summe)} = {koepfe(werte.summe)}</strong></>}
      </p>
    </fieldset>
  );
}

interface TeilfeldEigenschaften {
  readonly teil: Teilzeile;
  readonly mitZahlen: boolean;
  readonly aufAn: (an: boolean) => void;
  readonly aufStaerke: (staerke: Staerkeeingabe) => void;
}

function Teilfeld({ teil, mitZahlen, aufAn, aufStaerke }: TeilfeldEigenschaften): React.JSX.Element {
  return (
    <li className={teil.an ? undefined : "abgewaehlt"}>
      <label className="schalter" title={teil.lang}>
        <input type="checkbox" checked={teil.an} onChange={(e) => aufAn(e.target.checked)} />
        {teil.bezeichnung}
      </label>
      {mitZahlen && (
        <span className="teilstaerke">
          {ZAHLEN.map(([feld, titel]) => (
            <input
              key={feld}
              className="mono"
              inputMode="numeric"
              aria-label={`${titel} ${teil.bezeichnung}`}
              title={titel}
              value={teil.staerke[feld]}
              disabled={!teil.an}
              aria-invalid={teil.an && !istStaerkeEingabe(teil.staerke[feld])}
              onChange={(e) => aufStaerke({ ...teil.staerke, [feld]: e.target.value })}
            />
          ))}
        </span>
      )}
    </li>
  );
}
