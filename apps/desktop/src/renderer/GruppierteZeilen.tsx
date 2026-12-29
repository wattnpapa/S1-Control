/**
 * Die Tabellenkörper der freien Gruppierung (KONZEPT-S1-AUSBAU.md §6) —
 * Aufbau wie `Tabellengliederung.tsx`: Einsatzkopf, dann je Gruppe ein
 * `<tbody>` mit Kopfzeile, Zwischensumme und Einheiten.
 *
 * Die Kopfzeilen stehen alle da, auch zugeklappt und jenseits des
 * Ausschnitts: Die Frage „Kräfte je Einheitstyp“ beantworten die Köpfe
 * allein. Fehlen Zeilen, sagt eine Zeile, wie viele.
 */

import { kennzahlen, projektion, type Spalte, type Summenwerte, type Tabellenzeile } from "@s1/domaene";

import { Einsatzkopf, Kopfzellen, vorlauf } from "./Tabellengliederung.js";

export interface GruppierteZeilenEigenschaften {
  readonly gruppierung: projektion.Tabellengruppierung;
  readonly zeilen: readonly Tabellenzeile[];
  readonly fenster: {
    readonly von: number;
    readonly gefiltert: boolean;
    /** Nach Herkunft gruppiert sagt keine Kopfzeile, wo die Einheit steht: Dann steht die Spalte Abschnitt vorn. */
    readonly mitAbschnitt: boolean;
  };
  readonly spalten: readonly Spalte[];
  /** Die Summen der eigenen Zahlspalten über alle Gruppen. */
  readonly summen: Summenwerte | undefined;
  readonly zeileFuer: (zeile: Tabellenzeile, tiefe: number) => React.JSX.Element;
  readonly aufGruppe: (schluessel: string) => void;
}

export function GruppierteZeilen({ gruppierung, zeilen, fenster, spalten, summen, zeileFuer, aufGruppe }: GruppierteZeilenEigenschaften): React.JSX.Element {
  const dazu = Number(fenster.mitAbschnitt);
  return (
    <>
      <Einsatzkopf gliederung={gruppierung} spalten={spalten} summen={summen} gefiltert={fenster.gefiltert} mitAbschnitt={fenster.mitAbschnitt} />
      {gruppierung.gruppen.map((gruppe) => {
        const unter = gruppe.zugeklappt ? [] : zeilen.slice(Math.max(0, gruppe.von - fenster.von), Math.max(0, gruppe.von + gruppe.zeilen - fenster.von));
        const fehlen = gruppe.zugeklappt ? 0 : gruppe.zeilen - unter.length;
        return (
          <tbody key={gruppe.schluessel} aria-label={gruppe.titel}>
            <Gruppenkopfzeile gruppe={gruppe} spalten={spalten} dazu={dazu} aufGruppe={aufGruppe} />
            {unter.map((zeile) => zeileFuer(zeile, 1))}
            {fehlen > 0 && (
              <tr>
                <td colSpan={spalten.length + dazu} className="hinweistext">
                  {fehlen === 1 ? "1 weitere Einheit" : `${String(fehlen)} weitere Einheiten`} nicht gezeigt; andere Gruppen zuklappen oder filtern.
                </td>
              </tr>
            )}
          </tbody>
        );
      })}
    </>
  );
}

/** „3 Einh. · +9 erwartet · dazu 12 Köpfe, gezählt beim Zug · AGT: 4 Personen vor Ort“. */
export function gruppenhinweise(gruppe: projektion.Gruppenkopf): readonly string[] {
  return [
    `${String(gruppe.zeilen)} Einh.`,
    ...(gruppe.erwartet > 0 ? [kennzahlen.erwartetKurz(gruppe.erwartet)] : []),
    ...(gruppe.beendet > 0 ? [`${String(gruppe.beendet)} beendet/Rückmarsch`] : []),
    ...projektion.nichtGezaehltTexte(gruppe.nichtGezaehlt),
    ...(gruppe.zugwarnungen.length === 0 ? [] : [`⚠ ${projektion.fehlendeKoepfeText(gruppe.zugwarnungen)} in der Ist-Stärke`]),
    ...gruppe.zahlen.map(projektion.merkmalzahlText),
  ];
}

interface GruppenkopfzeileEigenschaften {
  readonly gruppe: projektion.Gruppenkopf;
  readonly spalten: readonly Spalte[];
  readonly dazu: number;
  readonly aufGruppe: (schluessel: string) => void;
}

function Gruppenkopfzeile({ gruppe, spalten, dazu, aufGruppe }: GruppenkopfzeileEigenschaften): React.JSX.Element {
  return (
    <tr className="bereichskopf">
      <th scope="rowgroup" colSpan={vorlauf(spalten) + dazu}>
        <button
          type="button"
          className="gruppenknopf"
          aria-expanded={!gruppe.zugeklappt}
          onClick={() => {
            aufGruppe(gruppe.schluessel);
          }}
        >
          <span aria-hidden="true">{gruppe.zugeklappt ? "▸" : "▾"}</span> {gruppe.titel}
        </button>
        <span className="nebenwert"> · {gruppenhinweise(gruppe).join(" · ")}</span>
      </th>
      <Kopfzellen spalten={spalten} staerke={gruppe.staerke} summen={gruppe.spaltensummen} />
    </tr>
  );
}
