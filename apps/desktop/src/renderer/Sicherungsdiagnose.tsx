/**
 * Die Sicherung in der Diagnose (KONZEPT-S1-AUSBAU.md §7): wohin, in welchem
 * Takt, wann zuletzt, was dabei schiefging — und „Jetzt sichern“.
 *
 * Der Knopf stößt den Lauf nur an. Wie er ausgeht, zeigt das Lagebild; eine
 * Antwort, auf die gewartet wird, käme von einem hängenden Ziel nie.
 */

import { standText } from "@s1/domaene";

import type { Sicherungsstand } from "../kontrakt/index.js";
import { rufe } from "./bruecke.js";
import { useLaden } from "./laden.js";
import { alter } from "./Statuszeile.js";

function letzteText(s: Sicherungsstand, jetzt: number): string {
  return s.letzte === "" ? "noch keine" : `${standText(s.letzte)} (${alter(s.letzte, jetzt)})`;
}

function taktText(s: Sicherungsstand): string {
  if (!s.an) return "aus, nur mit „Jetzt sichern“";
  return `alle ${String(s.taktMinuten)} Minuten nach Änderungen, die jüngsten ${String(s.aufbewahren)} bleiben`;
}

export function Sicherungsdiagnose({ jetzt }: { readonly jetzt: number }): React.JSX.Element {
  const stand = useLaden((z) => z.lagebild?.sicherung);
  const akteId = useLaden((z) => z.akteId);
  const vorgegeben = useLaden((z) => z.umgebung?.sicherungVorgegeben === true);
  const sichere = (): void => {
    if (akteId === undefined) return;
    rufe({ art: "sicherungJetzt", akteId })
      .then((begonnen) => {
        if (!begonnen) useLaden.getState().melde("warnung", "Es läuft schon eine Sicherung.");
      })
      .catch((fehler: unknown) => useLaden.getState().melde("warnung", fehler instanceof Error ? fehler.message : String(fehler)));
  };
  return (
    <section aria-label="Sicherung">
      <h3>Sicherung</h3>
      {stand === undefined ? (
        <p className="hinweistext">
          Keine automatische Sicherung eingestellt. {vorgegeben ? "Das Ziel gibt der Dienst vor (S1_SICHERUNG_ZIEL)." : "Einrichten: Einsatzauswahl, „Dieser Arbeitsplatz“, „Ändern“."}
        </p>
      ) : (
        <>
          <dl className="pfade">
            <dt>Letzte gelungene Sicherung</dt>
            <dd>{letzteText(stand, jetzt)}</dd>
            <dt>Zielordner</dt>
            <dd>{stand.ziel}</dd>
            <dt>Takt</dt>
            <dd>{taktText(stand)}</dd>
            <dt>Einheitenliste als Excel</dt>
            <dd>{stand.excel ? "ja" : "nein"}</dd>
          </dl>
          {stand.fehler !== "" && (
            <p className="warnung" role="status">
              ⚠ {stand.fehler}
            </p>
          )}
          <button type="button" disabled={stand.laeuft || akteId === undefined} onClick={sichere}>
            {stand.laeuft ? "Sicherung läuft …" : "Jetzt sichern"}
          </button>
        </>
      )}
    </section>
  );
}
