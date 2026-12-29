/**
 * „Filter ▾“ im Kopf der Einheitenkarte (KONZEPT-S1-AUSBAU.md §6).
 *
 * Das Blatt zeigt nur, was im Einsatz vorkommt, mit der Zahl der Einheiten
 * und, bei Qualifikation, Fahrerlaubnis und Fahrzeug, der Stückzahl vor Ort.
 * Es ist kein `role="menu"`: Darin stehen Kästchen, Zahlenfelder und eine
 * Suche, die mit Tab erreichbar bleiben müssen.
 *
 * Die Suche geht über alle Merkmale zugleich: Wer „AGT“ tippt, muss nicht
 * wissen, ob das eine Qualifikation oder eine Funktion ist.
 */

import { useCallback, useEffect, useId, useRef, useState } from "react";

import type { projektion } from "@s1/domaene";

import { FilterwertListe, Zahlgrenzen } from "./Filterwerte.js";
import { gleichesMerkmal, type Auswertung } from "./useAuswertung.js";
import { useDraussenSchliessen } from "./useDraussenSchliessen.js";
import { istSchmal } from "./useDetailansicht.js";
import { umgeschaltet } from "./useSpaltenwahl.js";

type Filterauswahl = projektion.Filterauswahl;

export interface FiltermenueEigenschaften {
  readonly auswertung: Auswertung;
  /** Die Auswahl aus der Tabelle; fehlt, solange sie geholt wird. */
  readonly auswahl: readonly Filterauswahl[] | undefined;
  readonly treffer: number;
}

export function Filtermenue({ auswertung, auswahl, treffer }: FiltermenueEigenschaften): React.JSX.Element {
  const [offen, setzeOffen] = useState(false);
  const knopf = useRef<HTMLButtonElement>(null);
  const id = useId();
  const { setzeMenueOffen } = auswertung;
  const schliesse = useCallback(() => {
    setzeOffen(false);
  }, []);
  const huelle = useDraussenSchliessen<HTMLDivElement>(offen, schliesse);
  useEffect(() => {
    setzeMenueOffen(offen);
  }, [offen, setzeMenueOffen]);
  const anzahl = auswertung.filter.length;
  return (
    <div ref={huelle} className="klappmenue rechts filtermenue">
      <button
        ref={knopf}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={offen}
        aria-controls={offen ? id : undefined}
        aria-pressed={anzahl > 0}
        title="Nach Qualifikation, Fahrzeug, Herkunft und weiteren Merkmalen filtern"
        onClick={() => {
          setzeOffen(!offen);
        }}
      >
        Filter{anzahl > 0 && ` (${String(anzahl)})`} <span aria-hidden="true">▾</span>
      </button>
      {offen && (
        <div
          id={id}
          role="dialog"
          aria-label="Einheiten filtern"
          className="filterblatt"
          onKeyDown={(ereignis) => {
            if (ereignis.key !== "Escape") return;
            // Wie im Menü: Esc schließt nur das Blatt und hebt keine Auswahl auf.
            ereignis.preventDefault();
            ereignis.stopPropagation();
            schliesse();
            knopf.current?.focus();
          }}
        >
          <Filterblatt auswertung={auswertung} auswahl={auswahl} />
          <div className="filterfuss">
            <span role="status">{treffer === 1 ? "1 Einheit" : `${String(treffer)} Einheiten`}</span>
            <button type="button" disabled={anzahl === 0} onClick={auswertung.loeseFilter}>
              Alle lösen
            </button>
            <button type="button" className="haupt" onClick={schliesse}>
              Fertig
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function schluessel({ merkmal, spalteId }: Filterauswahl): string {
  return `${merkmal}/${spalteId ?? ""}`;
}

/** Kurze Wörter nur am Wortanfang: „AGT“ meint nicht „Beauftragter“. */
function enthaelt(titel: string, text: string): boolean {
  const klein = titel.toLocaleLowerCase("de-DE");
  return text.length > 3 ? klein.includes(text) : klein.split(/[^\p{L}\p{N}]+/u).some((wort) => wort.startsWith(text));
}

/** Trifft die Suche den Titel des Merkmals, bleiben alle seine Werte; sonst nur die passenden. */
export function sucheInAuswahl(auswahl: readonly Filterauswahl[], suche: string): readonly Filterauswahl[] {
  const text = suche.trim().toLocaleLowerCase("de-DE");
  if (text === "") return auswahl;
  const trifft = (titel: string): boolean => enthaelt(titel, text);
  return auswahl.flatMap((a) => {
    if (trifft(a.titel)) return [a];
    const werte = a.werte.filter((w) => trifft(w.titel));
    return werte.length === 0 ? [] : [{ ...a, werte }];
  });
}

function Filterblatt({ auswertung, auswahl }: Pick<FiltermenueEigenschaften, "auswertung" | "auswahl">): React.JSX.Element {
  const [suche, setzeSuche] = useState("");
  const [aufgeklappt, setzeAufgeklappt] = useState<readonly string[]>([]);
  const suchend = suche.trim() !== "";
  const gezeigt = sucheInAuswahl(auswahl ?? [], suche);
  return (
    <>
      <label className="filtersuche">
        Merkmal oder Wert suchen
        <input
          // Am Handy klappte sonst sofort die Tastatur über das halbe Blatt.
          autoFocus={!istSchmal()}
          value={suche}
          placeholder="AGT, Bagger, OV …"
          onChange={(e) => {
            setzeSuche(e.target.value);
          }}
        />
      </label>
      <div className="filtermerkmale">
        {auswahl === undefined && <p className="hinweistext">Wird geladen …</p>}
        {auswahl !== undefined && gezeigt.length === 0 && (
          <p className="hinweistext">{suchend ? "Kommt in diesem Einsatz nicht vor." : "Noch keine Einheiten mit Merkmalen erfasst."}</p>
        )}
        {gezeigt.map((a) => (
          <Merkmalgruppe
            key={schluessel(a)}
            auswahl={a}
            auswertung={auswertung}
            offen={suchend || aufgeklappt.includes(schluessel(a))}
            aufSchalten={() => {
              setzeAufgeklappt((bisher) => umgeschaltet(bisher, schluessel(a)));
            }}
          />
        ))}
      </div>
    </>
  );
}

interface MerkmalgruppeEigenschaften {
  readonly auswahl: Filterauswahl;
  readonly auswertung: Auswertung;
  readonly offen: boolean;
  readonly aufSchalten: () => void;
}

function Merkmalgruppe({ auswahl, auswertung, offen, aufSchalten }: MerkmalgruppeEigenschaften): React.JSX.Element {
  const id = useId();
  const bezug = { merkmal: auswahl.merkmal, ...(auswahl.spalteId === undefined ? {} : { spalteId: auswahl.spalteId }) };
  const bedingung = auswertung.filter.find((b) => gleichesMerkmal(b, bezug)) ?? { ...bezug, werte: [] };
  const gewaehlt = bedingung.werte.length;
  const begrenzt = bedingung.mindestens !== undefined || bedingung.hoechstens !== undefined;
  return (
    <section className="filtermerkmal">
      <h3>
        <button type="button" aria-expanded={offen} aria-controls={offen ? id : undefined} onClick={aufSchalten}>
          <span aria-hidden="true">{offen ? "▾" : "▸"}</span> {auswahl.titel}
          {(gewaehlt > 0 || begrenzt) && <span className="kurz">{begrenzt ? "begrenzt" : `${String(gewaehlt)} gewählt`}</span>}
        </button>
      </h3>
      {offen && (
        <div id={id} role="group" aria-label={auswahl.titel}>
          {auswahl.zahl === true && <Zahlgrenzen bedingung={bedingung} aufBedingung={auswertung.setzeBedingung} />}
          <FilterwertListe auswahl={auswahl} bedingung={bedingung} aufBedingung={auswertung.setzeBedingung} />
        </div>
      )}
    </section>
  );
}
