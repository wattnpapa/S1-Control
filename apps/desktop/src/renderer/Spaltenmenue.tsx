/**
 * Das Menü „Spalten ▾" im Kopf der Einheitenkarte (Entwurf „Entlastung",
 * 3.5, Option 6e).
 *
 * Es ersetzt die Reihe mit den Kontrollkästchen „Spalten:" und den
 * Umschalter „Gliederung" über der Tabelle: Was man einmal einstellt und
 * dann liest, gehört nicht in die Zeilen über der ersten Einheit. Was
 * eingestellt ist, steht trotzdem sichtbar da — klein rechts in der
 * Filterzeile (`spaltenzustand`).
 */

import { useRef, useState } from "react";

import { projektion } from "@s1/domaene";

import { EINZELN_SCHALTBAR, GRUPPENTITEL } from "./Einheitenspalten.js";
import { EigeneSpaltenMaske } from "./EigeneSpaltenMaske.js";
import { Klappmenue, Menueeintrag, Menuehaken } from "./Klappmenue.js";
import { useLaden } from "./laden.js";
import { TEXT_NUR_LESEN } from "./Maske.js";
import type { Spaltenwahl } from "./useSpaltenwahl.js";

/** Eigene Spalten stehen ganz rechts, oft außerhalb des Bildes: Nach dem Anlegen rollt die Tabelle dorthin. */
function zeigeEigeneSpalten(): void {
  const rahmen = document.querySelector(".einheiten .tabellenrahmen");
  if (rahmen !== null) rahmen.scrollLeft = rahmen.scrollWidth;
}

export function Spaltenmenue({ wahl }: { readonly wahl: Spaltenwahl }): React.JSX.Element {
  const { gliederung } = wahl;
  const [maskeOffen, setzeMaskeOffen] = useState(false);
  const angelegt = useRef(false);
  const mitEigenen = useLaden((zustand) => (zustand.tabelle?.eigeneSpalten ?? []).length > 0);
  const nurLesen = useLaden((zustand) => (zustand.lagebild?.einsatzStatus ?? "AKTIV") !== "AKTIV");
  return (
    <Klappmenue
      huelle="spaltenmenue rechts"
      knopf={{
        inhalt: (
          <>
            Spalten <span aria-hidden="true">▾</span>
          </>
        ),
        titel: "Spaltengruppen, eigene Spalten, Gliederung nach Bereich, Stillgelegte",
      }}
      menue={{ beschriftung: "Spalten", id: "spaltenmenue" }}
      inhalt={(waehle) => (
        <>
          <span className="titel" role="presentation">
            Spaltengruppen
          </span>
          {projektion.SPALTENGRUPPEN.map((gruppe) => (
            <Menuehaken
              key={gruppe}
              text={GRUPPENTITEL[gruppe] ?? gruppe}
              an={wahl.gruppen.includes(gruppe)}
              {...(gruppe === "GRUNDDATEN"
                ? { kurz: "immer", sperre: "Ohne Bezeichnung und Status ist die Tabelle keine Lage" }
                : {})}
              aufWahl={() => {
                wahl.schalteGruppe(gruppe);
              }}
            />
          ))}
          {mitEigenen && (
            <Menuehaken
              text={GRUPPENTITEL["EIGENE"] ?? "Eigene Spalten"}
              an={wahl.gruppen.includes("EIGENE")}
              titel="Nur an diesem Arbeitsplatz ein- und ausblenden"
              aufWahl={() => {
                wahl.schalteGruppe("EIGENE");
              }}
            />
          )}
          {wahl.gruppen.includes("GRUNDDATEN") && (
            <>
              <span className="titel" role="presentation">
                Weitere Grunddaten
              </span>
              {EINZELN_SCHALTBAR.map((schluessel) => (
                <Menuehaken
                  key={schluessel}
                  text={projektion.spalte(schluessel)?.kopf ?? schluessel}
                  an={!wahl.ausgeblendet.includes(schluessel)}
                  aufWahl={() => {
                    wahl.schalteSpalte(schluessel);
                  }}
                />
              ))}
            </>
          )}
          <hr />
          <Menuehaken
            text="Gliederung nach Bereich"
            an={gliederung.an}
            titel="Kopfzeile mit Zwischensumme je Abschnitt, wie in der Stärketabelle auf Papier"
            aufWahl={() => {
              wahl.setzeGliederung({ ...gliederung, an: !gliederung.an });
            }}
          />
          {gliederung.an && (
            <Menuehaken
              text="Leere Bereiche ausblenden"
              an={gliederung.ohneLeere}
              aufWahl={() => {
                wahl.setzeGliederung({ ...gliederung, ohneLeere: !gliederung.ohneLeere });
              }}
            />
          )}
          <Menuehaken
            text="Stillgelegte zeigen"
            an={wahl.stillgelegte}
            titel="Entfernte und aufgegangene Einheiten durchgestrichen mitzeigen; sie zählen nicht"
            aufWahl={wahl.schalteStillgelegte}
          />
          <hr />
          <Menueeintrag
            text="Eigene Spalten …"
            titel="Spalten für diesen Einsatz anlegen, umbenennen, ordnen, für alle ausblenden"
            sperre={nurLesen ? TEXT_NUR_LESEN : undefined}
            aufWahl={waehle(() => {
              angelegt.current = false;
              setzeMaskeOffen(true);
            })}
          />
          <Menueeintrag
            text="Spalten zurücksetzen"
            titel="Grunddaten ohne Zusatzspalten und Stärke, Gliederung wie vorgegeben, ohne Stillgelegte"
            aufWahl={waehle(wahl.setzeZurueck)}
          />
        </>
      )}
      dazu={
        maskeOffen && (
          <EigeneSpaltenMaske
            aufAngelegt={() => {
              angelegt.current = true;
              // Wer die Gruppe weggeschaltet hat und eine Spalte anlegt, will sie sehen.
              if (!wahl.gruppen.includes("EIGENE")) wahl.schalteGruppe("EIGENE");
            }}
            aufSchliessen={() => {
              setzeMaskeOffen(false);
              if (angelegt.current) zeigeEigeneSpalten();
            }}
          />
        )
      }
    />
  );
}
