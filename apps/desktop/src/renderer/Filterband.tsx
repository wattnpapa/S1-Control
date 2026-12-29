/**
 * Das Band über der gefilterten Tabelle (KONZEPT-S1-AUSBAU.md §6).
 *
 * Es ist mit Absicht auffällig: Eine gefilterte Tabelle zeigt eine
 * Teilsumme, und wer die für die Ist-Stärke hält, meldet eine falsche Zahl.
 * Suche und Status schränken genauso ein wie der Filter und stehen deshalb
 * mit im Band. Jede Marke löst ihre Bedingung, „Alle lösen“ alle.
 */

import { projektion, statusTitel } from "@s1/domaene";

import type { Filterbedingungswahl } from "../kontrakt/index.js";
import type { Auswertung } from "./useAuswertung.js";

export interface Filterbandangaben {
  readonly auswertung: Auswertung;
  readonly suche: { readonly wert: string; readonly aufSuche: (suche: string) => void };
  readonly status: { readonly wahl: readonly string[]; readonly aufAlle: () => void };
  /** Der gewählte Abschnitt: Er steht dabei, gelöst wird er im Baum. */
  readonly abschnittName: string | undefined;
  /** Zählung und Klartext der Bedingungen aus der Tabelle. */
  readonly auswahl: projektion.Filterergebnis | undefined;
}

export function istGefiltert({ auswertung, suche, status }: Pick<Filterbandangaben, "auswertung" | "suche" | "status">): boolean {
  return auswertung.filter.length > 0 || suche.wert.trim() !== "" || status.wahl.length > 0;
}

/** Bis die Antwort da ist, steht nur das Merkmal da; geraten wird nichts. */
function bedingungstext(bedingung: Filterbedingungswahl, auswahl: Filterbandangaben["auswahl"]): string {
  return auswahl?.bedingungen.find((b) => b.merkmal === bedingung.merkmal && b.spalteId === bedingung.spalteId)?.text ?? "Bedingung";
}

export function Filterband(angaben: Filterbandangaben): React.JSX.Element | null {
  const { auswertung, suche, status, abschnittName, auswahl } = angaben;
  if (!istGefiltert(angaben)) return null;
  const loeseSuche = (): void => {
    suche.aufSuche("");
  };
  return (
    <div className="filterband" role="region" aria-label="Filter aktiv">
      <strong>{projektion.TEILMENGE_TEXT}</strong>
      <div className="filtermarken">
        {abschnittName !== undefined && <span className="filterbereich">Bereich: {abschnittName}</span>}
        {suche.wert.trim() !== "" && <Marke text={`Suche: „${suche.wert.trim()}“`} aufLoesen={loeseSuche} />}
        {status.wahl.length > 0 && <Marke text={`Status: ${status.wahl.map(statusTitel).join(" oder ")}`} aufLoesen={status.aufAlle} />}
        {auswertung.filter.map((b) => (
          <Marke
            key={`${b.merkmal}/${b.spalteId ?? ""}`}
            text={bedingungstext(b, auswahl)}
            aufLoesen={() => {
              auswertung.setzeBedingung({ ...(b.spalteId === undefined ? {} : { spalteId: b.spalteId }), merkmal: b.merkmal, werte: [] });
            }}
          />
        ))}
        <button
          type="button"
          className="alsLink"
          onClick={() => {
            loeseSuche();
            status.aufAlle();
            auswertung.loeseFilter();
          }}
        >
          Alle Filter lösen
        </button>
      </div>
      {auswahl !== undefined && <p>{projektion.auswahlTexte(auswahl).join(" · ")}</p>}
      {auswahl?.zugwarnungen.map((warnung) => (
        <p key={warnung.zugId} className="filterwarnung">⚠ {projektion.zugwarnungText(warnung)}</p>
      ))}
    </div>
  );
}

function Marke({ text, aufLoesen }: { readonly text: string; readonly aufLoesen: () => void }): React.JSX.Element {
  return (
    <button type="button" className="filtermarke" aria-label={`${text} – Filter lösen`} title="Diesen Filter lösen" onClick={aufLoesen}>
      {text} <span aria-hidden="true">✕</span>
    </button>
  );
}
