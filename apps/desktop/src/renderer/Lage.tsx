/**
 * Das Lagebild — der Rahmen, in dem die Ansichten von M3 nebeneinanderstehen.
 *
 * Er hält **eine** Sache: die Auswahl. Welcher Abschnitt gewählt ist,
 * entscheidet, was die Einheitentabelle zeigt; welche Einheit gewählt ist,
 * entscheidet, was das Tagebuch filtert. Diese Auswahl gehört weder in den
 * Baum noch in die Tabelle, sondern dorthin, wo beide sie sehen — und sie
 * gehört **nicht** in den Store: Sie ist eine Sache dieses Fensters und
 * überlebt keinen Wechsel der Akte.
 */

import { useEffect, useMemo, useState } from "react";

import { Abschnittsbaum } from "./Abschnittsbaum.js";
import { Einheitendetail } from "./Einheitendetail.js";
import { istSchmal, useDetailansicht } from "./useDetailansicht.js";
import { Einheitentabelle } from "./Einheitentabelle.js";
import { Ausgaben } from "./Ausgaben.js";
import { useLagesprung } from "./nachrichtenbezug.js";
import { Scanner } from "./Scanner.js";
import { Tagebuch } from "./Tagebuch.js";
import { useKuerzel } from "./tastatur.js";
import type { Lageblatt } from "./blaetter.js";

export interface LageEigenschaften {
  /** Welches der drei Blätter der Lage oben liegt (`blaetter.ts`). */
  readonly blatt: Lageblatt;
  /** Schlägt ein anderes Blatt der Lage auf — für „Im Tagebuch zeigen“. */
  readonly aufBlatt?: ((blatt: Lageblatt) => void) | undefined;
}

export function Lage({ blatt, aufBlatt }: LageEigenschaften): React.JSX.Element {
  const [abschnittId, setzeAbschnittId] = useState<string | undefined>(undefined);
  const [einheitId, setzeEinheitId] = useState<string | undefined>(undefined);
  const detail = useDetailansicht();
  const [scannerOffen, setzeScannerOffen] = useState(false);
  /** „Im Tagebuch zeigen“: Das Tagebuch beginnt dann auf die gewählte Einheit beschränkt. */
  const [tagebuchAufEinheit, setzeTagebuchAufEinheit] = useState(false);
  useEffect(() => {
    if (blatt !== "tagebuch") setzeTagebuchAufEinheit(false);
  }, [blatt]);
  // R2-ETB P2-6: „In der Lage zeigen“ an einer Nachricht wählt Abschnitt oder Einheit ihres Bezugs.
  const sprung = useLagesprung();
  useEffect(() => {
    if (sprung.folge === 0) return;
    setzeAbschnittId(sprung.abschnittId);
    setzeEinheitId(sprung.einheitId);
  }, [sprung]);

  // Strg+Q öffnet den Scanner — der Buchstabe der Excel für „digitalen EEB in
  // neue Zeile" (m_makroFunktionen). Er wird hier angemeldet und nicht in der
  // Tabelle: Der Scanner braucht den gewählten Abschnitt, und den hält die
  // Lage. Seit Runde 6 („Entlastung", 3.3) gibt es keine Werkzeugzeile der
  // Lage mehr; der Weg mit der Maus ist „Einheit anlegen ▾" der Tabelle.
  useKuerzel(
    useMemo(
      () => ({
        eeb: () => {
          setzeScannerOffen(true);
        },
      }),
      [],
    ),
  );

  // Die Auswahl hält die Lage, das Blatt der Arbeitsplatz: Das Tagebuch
  // filtert dann nach genau dieser Einheit.
  const zeigeImTagebuch =
    aufBlatt === undefined
      ? undefined
      : (gewaehlt: string): void => {
          setzeEinheitId(gewaehlt);
          setzeTagebuchAufEinheit(true);
          aufBlatt("tagebuch");
        };

  return (
    <section aria-label="S1" className="lage">
      <div className={detail.offen ? "lagespalten mit-detail" : "lagespalten"} hidden={blatt !== "lage"}>
        <Abschnittsbaum
          gewaehlt={abschnittId}
          aufWahl={(gewaehlt) => {
            setzeAbschnittId(gewaehlt);
            // Ein Abschnittswechsel hebt die Einheitenwahl auf: Die gewählte
            // Einheit steht danach fast immer außerhalb des Filters, und eine
            // Auswahl, die man nicht sieht, ist schlimmer als keine.
            setzeEinheitId(undefined);
          }}
        />
        <Einheitentabelle
          abschnittId={abschnittId}
          einheitId={einheitId}
          aufEinheit={setzeEinheitId}
          aufScanner={() => {
            setzeScannerOffen(true);
          }}
          aufTagebuch={zeigeImTagebuch}
          detail={detail}
        />
        {detail.offen && (
          <Einheitendetail
            einheitId={einheitId}
            aufEinheit={setzeEinheitId}
            aufTagebuch={zeigeImTagebuch}
            aufSchliessen={() => {
              // Schmal liegt sie als Blatt über der Tabelle: Schließen legt nur dieses Blatt weg.
              if (istSchmal() && einheitId !== undefined) setzeEinheitId(undefined);
              else detail.schalte();
            }}
          />
        )}
      </div>

      {blatt === "ausgaben" && <Ausgaben />}

      {scannerOffen && (
        <Scanner
          abschnittId={abschnittId}
          aufSchliessen={() => {
            setzeScannerOffen(false);
          }}
        />
      )}

      {blatt === "tagebuch" && <Tagebuch einheitId={einheitId} abschnittId={abschnittId} aufAuswahl={tagebuchAufEinheit} />}
    </section>
  );
}
