/**
 * Welche Zahl eines Zuges gilt: seine eigene Meldung oder die Summe der
 * Teileinheiten (S1-Ausbau §3).
 *
 * Beide Zahlen stehen nebeneinander, darunter in Klartext, was danach zählt.
 * Die Anwendung wechselt nie von selbst.
 */

import { STAERKE_QUELLE_WORT, type Staerke, type StaerkeQuelle } from "@s1/domaene";

import { koepfe, staerkezahlen } from "./Staerkezelle.js";

const NULL: Staerke = { fuehrer: 0, unterfuehrer: 0, mannschaft: 0 };

export interface Zugzahlen {
  readonly gemeldeteStaerke: Staerke;
  readonly teileinheitenSumme?: Staerke | undefined;
}

export function zahlDer(zahlen: Zugzahlen, quelle: StaerkeQuelle): Staerke {
  return quelle === "EIGEN" ? zahlen.gemeldeteStaerke : (zahlen.teileinheitenSumme ?? NULL);
}

/** Der Klartext zur Wahl: was zählt, und wo. */
export function quellenfolge(quelle: StaerkeQuelle, zahlen: Zugzahlen): string {
  const zahl = zahlDer(zahlen, quelle);
  return quelle === "EIGEN"
    ? `Danach zählt ${staerkezahlen(zahl)} beim Zug, dort, wo er steht, und nach seinem Status. Die Teileinheiten stehen in Klammern und zählen nicht noch einmal.`
    : `Danach zählt jede Teileinheit selbst, dort, wo sie steht, und nach ihrem Status – zusammen ${staerkezahlen(zahl)}. Die Meldung des Zuges bleibt stehen, zählt aber nicht.`;
}

interface StaerkequelleEigenschaften {
  readonly zahlen: Zugzahlen;
  readonly wert: StaerkeQuelle;
  readonly bisher: StaerkeQuelle;
  readonly aufWahl: (quelle: StaerkeQuelle) => void;
}

export function Staerkequelle({ zahlen, wert, bisher, aufWahl }: StaerkequelleEigenschaften): React.JSX.Element {
  return (
    <fieldset className="staerkequelle">
      <legend>Welche Zahl zählt?</legend>
      <div className="zahlenpaar">
        {(["EIGEN", "TEILE"] as const).map((quelle) => {
          const zahl = zahlDer(zahlen, quelle);
          return (
            <label key={quelle} className={quelle === wert ? "zahlwahl gewaehlt" : "zahlwahl"}>
              <span>
                <input type="radio" name="staerkequelle" checked={quelle === wert} onChange={() => aufWahl(quelle)} /> {STAERKE_QUELLE_WORT[quelle]}
              </span>
              <strong className="mono">{staerkezahlen(zahl)} = {koepfe(zahl)}</strong>
              {quelle === bisher && <span className="nebenwert">gilt jetzt</span>}
            </label>
          );
        })}
      </div>
      <p className="hinweistext">{quellenfolge(wert, zahlen)}</p>
      {koepfe(zahlDer(zahlen, wert)) === 0 && <p className="feldwarnung" role="alert">Diese Zahl ist 0 – der Zug zählte dann mit niemandem.</p>}
    </fieldset>
  );
}
