/**
 * „Gruppieren ▾“ im Kopf der Einheitenkarte (KONZEPT-S1-AUSBAU.md §6) und
 * die Ausgabe der Sicht, die dabei entsteht.
 *
 * „Bereich“ ist die Vorgabe und dieselbe Gliederung wie bisher; die übrigen
 * Merkmale ersetzen sie. Eine eigene Spalte steht unter ihrem Namen.
 */

import type { EigeneSpalte, projektion } from "@s1/domaene";

import type { Gruppierungsangabe } from "../kontrakt/index.js";
import { Klappmenue, Menueeintrag, Menuehaken } from "./Klappmenue.js";
import { Sichteintraege } from "./Sichtausgabe.js";
import type { Auswertung } from "./useAuswertung.js";
import type { Sichtausgabe } from "./useSichtausgabe.js";
import type { Spaltenwahl } from "./useSpaltenwahl.js";

const MERKMALE: readonly { readonly nach: Exclude<Gruppierungsangabe["nach"], "spalte">; readonly titel: string }[] = [
  { nach: "herkunft", titel: "Herkunft (OV, Dienststelle)" },
  { nach: "einheitstyp", titel: "Einheitstyp" },
  { nach: "status", titel: "Status" },
  { nach: "organisation", titel: "Organisation" },
  { nach: "zug", titel: "Zug" },
  { nach: "funkrufnummer", titel: "Hintere Funkrufnummer" },
];

export interface GruppierungsmenueEigenschaften {
  readonly auswertung: Auswertung;
  readonly wahl: Pick<Spaltenwahl, "gliederung" | "setzeGliederung">;
  readonly eigeneSpalten: readonly EigeneSpalte[];
  readonly gruppen: readonly projektion.Gruppenkopf[];
  readonly ausgabe: Sichtausgabe;
}

export function Gruppierungsmenue({ auswertung, wahl, eigeneSpalten, gruppen, ausgabe }: GruppierungsmenueEigenschaften): React.JSX.Element {
  const { gruppierung } = auswertung;
  const nachBereich = (an: boolean): void => {
    auswertung.gruppiere(undefined);
    wahl.setzeGliederung({ ...wahl.gliederung, an });
  };
  return (
    <Klappmenue
      huelle="rechts"
      knopf={{
        inhalt: (
          <>
            Gruppieren <span aria-hidden="true">▾</span>
          </>
        ),
        titel: "Zeilen nach einem Merkmal zusammenfassen, mit Zwischensumme je Gruppe; die Sicht ausgeben",
      }}
      menue={{ beschriftung: "Gruppieren", id: "gruppierungsmenue" }}
      inhalt={(waehle) => (
        <>
          <span className="titel" role="presentation">
            Gruppieren nach
          </span>
          <Menuehaken text="Bereich" kurz="Vorgabe" an={gruppierung === undefined && wahl.gliederung.an} aufWahl={waehle(() => { nachBereich(true); })} />
          {MERKMALE.map(({ nach, titel }) => (
            <Menuehaken key={nach} text={titel} an={gruppierung?.nach === nach} aufWahl={waehle(() => { auswertung.gruppiere({ nach }); })} />
          ))}
          {eigeneSpalten.map(({ spalteId, name }) => (
            <Menuehaken
              key={spalteId}
              text={name}
              kurz="eigene Spalte"
              an={gruppierung?.spalteId === spalteId}
              aufWahl={waehle(() => { auswertung.gruppiere({ nach: "spalte", spalteId }); })}
            />
          ))}
          <Menuehaken text="Ohne Gruppen" an={gruppierung === undefined && !wahl.gliederung.an} aufWahl={waehle(() => { nachBereich(false); })} />
          {gruppen.length > 0 && <hr />}
          {gruppen.length > 0 && <Menueeintrag text="Alle zuklappen" aufWahl={waehle(() => { auswertung.setzeZugeklappt(gruppen.map((g) => g.schluessel)); })} />}
          {gruppen.length > 0 && <Menueeintrag text="Alle aufklappen" aufWahl={waehle(() => { auswertung.setzeZugeklappt([]); })} />}
          <hr />
          <Sichteintraege ausgabe={ausgabe} waehle={waehle} />
        </>
      )}
    />
  );
}
