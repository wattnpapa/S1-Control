/**
 * „Teileinheiten mitnehmen“ an Verschieben, „Status …“ und Entfernen
 * (S1-Ausbau §3).
 *
 * Der Schalter erscheint nur, wenn unter den markierten Einheiten ein Zug ist.
 * Er nennt jede Teileinheit mit ihrem jetzigen Status und Abschnitt: Eine, die
 * bewusst woanders arbeitet, soll niemand unbemerkt mitnehmen. Bis die Liste
 * da ist, bleibt das Übernehmen gesperrt.
 */

import { useState } from "react";

import { projektion, statusTitel, type Tabellenzeile } from "@s1/domaene";

import type { Zugteil } from "../kontrakt/index.js";
import { useLaden } from "./laden.js";
import { useZugansicht } from "./useZugansicht.js";

export interface Mitnahme {
  /** Die Teileinheiten, die mitkommen; leer, wenn der Schalter aus ist. */
  readonly teile: readonly Zugteil[];
  /** Ist unter den Markierten ein Zug mit Teileinheiten, die nicht selbst markiert sind? */
  readonly gefragt: boolean;
  /** Der Schalter steht auf ja, aber die Liste fehlt noch: der Grund für den gesperrten Knopf. */
  readonly wartegrund: string | undefined;
  readonly anzeige: React.JSX.Element | null;
}

export interface Mitnahmewahl {
  readonly vorgabe: boolean;
  /** Was mit den Teileinheiten geschieht, je nach Schalter. */
  readonly folge: { readonly mit: string; readonly ohne: string };
}

/** Die Teileinheiten aller markierten Züge, jede einmal und ohne die selbst markierten. */
function teileDer(gewaehlte: readonly Tabellenzeile[], teileinheiten: { readonly [id: string]: readonly Zugteil[] }): readonly Zugteil[] {
  const gesehen = new Set(gewaehlte.map((zeile) => zeile.einheitId));
  return gewaehlte.flatMap((zeile) => teileinheiten[zeile.einheitId] ?? []).filter((teil) => {
    if (gesehen.has(teil.einheitId)) return false;
    gesehen.add(teil.einheitId);
    return true;
  });
}

export function useMitnahme(gewaehlte: readonly Tabellenzeile[], wahl: Mitnahmewahl): Mitnahme {
  const [an, setzeAn] = useState(wahl.vorgabe);
  const zuege = gewaehlte.filter((zeile) => (zeile.teileinheitIds ?? []).length > 0).map((zeile) => zeile.einheitId);
  const { ansicht, fehler } = useZugansicht(zuege);
  const alle = ansicht === undefined ? [] : teileDer(gewaehlte, ansicht.teileinheiten);
  const laedt = zuege.length > 0 && ansicht === undefined;
  const gefragt = laedt || alle.length > 0;
  return {
    teile: an ? alle : [],
    gefragt,
    wartegrund: !laedt || !an ? undefined : fehler === undefined ? "Teileinheiten werden geladen" : "Teileinheiten nicht geladen – ohne sie übernehmen oder erneut öffnen",
    anzeige: gefragt ? <Mitnahmeschalter an={an} aufAn={setzeAn} teile={alle} fehler={laedt ? fehler : undefined} folge={an ? wahl.folge.mit : wahl.folge.ohne} /> : null,
  };
}

interface MitnahmeschalterEigenschaften {
  readonly an: boolean;
  readonly aufAn: (an: boolean) => void;
  readonly teile: readonly Zugteil[];
  readonly fehler: string | undefined;
  readonly folge: string;
}

function Mitnahmeschalter({ an, aufAn, teile, fehler, folge }: MitnahmeschalterEigenschaften): React.JSX.Element {
  const baum = useLaden((zustand) => zustand.baum?.baum);
  const abschnitte = new Map(projektion.baumZeilen(baum ?? []).map((knoten) => [knoten.id, knoten.name]));
  const ort = (teil: Zugteil): string => [statusTitel(teil.status ?? "") || "ohne Status", abschnitte.get(teil.abschnittId ?? "")].filter((t) => t !== undefined && t !== "").join(", ");
  return (
    <fieldset className="mitnahme">
      <label className="schalter">
        <input type="checkbox" checked={an} onChange={(e) => aufAn(e.target.checked)} />
        Teileinheiten mitnehmen{teile.length === 0 ? "" : ` (${String(teile.length)})`}
      </label>
      {fehler !== undefined && <p className="feldwarnung" role="alert">Die Teileinheiten ließen sich nicht laden: {fehler}</p>}
      <p className="hinweistext">{folge}</p>
      <ul className="hinweistext">
        {teile.map((teil) => (
          <li key={teil.einheitId}>{teil.name} ({ort(teil)})</li>
        ))}
      </ul>
    </fieldset>
  );
}
