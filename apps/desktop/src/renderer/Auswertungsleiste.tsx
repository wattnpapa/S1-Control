/**
 * „Filter ▾“, „Gruppieren ▾“ und „Details“ im Kopf der Einheitenkarte
 * (KONZEPT-S1-AUSBAU.md §6), zusammengesetzt aus dem, was die Tabelle
 * zuletzt geliefert hat.
 */

import type { Auswahlsichtwahl, Tabellenansicht } from "../kontrakt/index.js";
import { Ausgabedatei } from "./Ausgabedatei.js";
import { Filtermenue } from "./Filtermenue.js";
import { Gruppierungsmenue } from "./Gruppierungsmenue.js";
import type { Auswertung } from "./useAuswertung.js";
import type { Detailansicht } from "./useDetailansicht.js";
import { useSichtausgabe } from "./useSichtausgabe.js";
import type { Spaltenwahl } from "./useSpaltenwahl.js";

export interface AuswertungsleisteEigenschaften {
  readonly auswertung: Auswertung;
  readonly tabelle: Tabellenansicht | undefined;
  readonly wahl: Spaltenwahl;
  /** Was gerade gezeigt wird, für die Ausgabe. */
  readonly sicht: Auswahlsichtwahl;
  readonly detail: Detailansicht | undefined;
}

export function Auswertungsleiste({ auswertung, tabelle, wahl, sicht, detail }: AuswertungsleisteEigenschaften): React.JSX.Element {
  const ausgabe = useSichtausgabe(sicht);
  return (
    <>
      <Filtermenue auswertung={auswertung} auswahl={tabelle?.filterauswahl} treffer={tabelle?.gesamtzahl ?? 0} />
      <Gruppierungsmenue
        auswertung={auswertung}
        wahl={wahl}
        eigeneSpalten={tabelle?.eigeneSpalten ?? []}
        gruppen={tabelle?.gruppierung?.gruppen ?? []}
        ausgabe={ausgabe}
      />
      {detail !== undefined && (
        <button type="button" aria-pressed={detail.offen} title="Einzelheiten der gewählten Einheit daneben zeigen" onClick={detail.schalte}>
          Details
        </button>
      )}
      {ausgabe.pfad !== undefined && <Ausgabedatei pfad={ausgabe.pfad} vorsatz="Geschrieben" />}
    </>
  );
}

/** Die Sicht aus den Teilen, die das Fenster einstellt. */
export function gezeigteSicht(teile: {
  readonly abschnittId: string | undefined;
  readonly suche: string;
  readonly statuswahl: readonly string[];
  readonly stillgelegte: boolean;
  readonly auswertung: Auswertung;
}): Auswahlsichtwahl {
  const { abschnittId, suche, statuswahl, stillgelegte, auswertung } = teile;
  return {
    ...(abschnittId === undefined ? {} : { abschnittId }),
    ...(suche.trim() === "" ? {} : { suche }),
    ...(statuswahl.length === 0 ? {} : { status: [...statuswahl] }),
    ...(stillgelegte ? { mitStillgelegten: true } : {}),
    ...(auswertung.filter.length === 0 ? {} : { filter: [...auswertung.filter] }),
    ...(auswertung.gruppierung === undefined ? {} : { gruppierung: auswertung.gruppierung }),
  };
}
