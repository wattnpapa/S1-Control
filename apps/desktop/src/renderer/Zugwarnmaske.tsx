/**
 * „Köpfe fehlen in der Ist-Stärke“ — die Maske, die es auflöst (S1-Ausbau §3).
 *
 * Erreichbar an der Ist-Stärke im Kopfband und an der Tabellenzeile. Es gibt
 * zwei richtige Antworten, und welche stimmt, weiß nur der Bediener: Der Zug
 * ist selbst schon da (dann fehlt sein Status), oder die Teileinheiten melden
 * einzeln (dann zählen sie einzeln). Vorgewählt ist nichts.
 */

import { useState } from "react";

import { projektion, statusTitel, type Zugwarnung } from "@s1/domaene";

import { einbuchungsschritte } from "../kontrakt/einbuchungsschritte.js";
import type { Entwurf, Zugeinheit } from "../kontrakt/index.js";
import { staerkeQuelleSetzen } from "../kontrakt/zugschritte.js";
import { useLaden } from "./laden.js";
import { Maske } from "./Maske.js";
import { Abschnittswahl } from "./Maskenfelder.js";
import { staerkezahlen } from "./Staerkezelle.js";
import { quellenfolge } from "./Staerkequelle.js";
import { useNachSchreiben } from "./useNachSchreiben.js";
import { useSchrittfolge } from "./useSchrittfolge.js";
import { useZugansicht } from "./useZugansicht.js";

type Antwort = "TEILE" | "VOR_ORT";

/** Die Status, mit denen ein Zug vor Ort zählt. */
const VOR_ORT_STATUS = ["IM_EINSATZ", "EINSATZBEREIT", "RUHE"] as const;

interface ZugwarnmaskeEigenschaften {
  readonly warnungen: readonly Zugwarnung[];
  readonly aufSchliessen: () => void;
}

interface Eingaben {
  readonly antwort: Antwort | undefined;
  readonly status: string;
  readonly abschnittId: string;
}

function schritte(zug: Zugeinheit, eingaben: Eingaben): readonly Entwurf[] {
  if (eingaben.antwort === "TEILE") return [staerkeQuelleSetzen(zug.einheitId, zug.staerkeQuelle, "TEILE")];
  return einbuchungsschritte(zug, { status: eingaben.status, abschnittId: eingaben.abschnittId, eingetroffenAm: new Date().toISOString() });
}

function hindernis(eingaben: Eingaben, warnung: Zugwarnung, geladen: boolean): string | undefined {
  if (!geladen) return "Angaben zum Zug werden geladen";
  if (eingaben.antwort === undefined) return "Wählen, was stimmt";
  return eingaben.antwort === "VOR_ORT" && warnung.imAbschnitt && eingaben.abschnittId === "" ? "Abschnitt des Zuges wählen" : undefined;
}

export function Zugwarnmaske({ warnungen, aufSchliessen }: ZugwarnmaskeEigenschaften): React.JSX.Element | null {
  // Festgehalten beim Öffnen: Das eigene Schreiben löst die Warnung auf, die Maske schließt danach selbst.
  const [liste] = useState(warnungen);
  const [zugId, setzeZugId] = useState(liste[0]?.zugId ?? "");
  const [eingaben, setzeEingaben] = useState<Eingaben>({ antwort: undefined, status: "IM_EINSATZ", abschnittId: "" });
  const folge = useSchrittfolge();
  const nachSchreiben = useNachSchreiben(aufSchliessen);
  const { ansicht, fehler } = useZugansicht(zugId === "" ? [] : [zugId]);
  const warnung = liste.find((w) => w.zugId === zugId);
  const zug = ansicht?.einheiten[zugId];
  if (warnung === undefined) return null;
  const grund = fehler === undefined ? hindernis(eingaben, warnung, zug !== undefined) : `Angaben zum Zug nicht geladen: ${fehler}`;
  return (
    <Maske
      titel="Köpfe fehlen in der Ist-Stärke"
      bereit={!folge.gesperrt && grund === undefined}
      {...(grund === undefined ? {} : { bereitGrund: grund })}
      aufAbbrechen={aufSchliessen}
      aufBestaetigen={async () => {
        if (zug !== undefined && (await folge.schreibe(JSON.stringify([zugId, eingaben]), () => schritte(zug, eingaben)))) await nachSchreiben();
      }}
    >
      {liste.length > 1 && (
        <label>
          Zug ({liste.length} betroffen)
          <select value={zugId} onChange={(e) => setzeZugId(e.target.value)}>
            {liste.map((w) => <option key={w.zugId} value={w.zugId}>{w.zug} – {w.koepfe} Köpfe</option>)}
          </select>
        </label>
      )}
      <p className="warnung">{projektion.zugwarnungText(warnung)}</p>
      <Antworten eingaben={eingaben} aufEingaben={(teil) => setzeEingaben((bisher) => ({ ...bisher, ...teil }))} warnung={warnung} zug={zug} />
      <p className="hinweistext">Sind die Teileinheiten gar nicht vor Ort, stimmt ihr Status nicht: dann dort „Status …“ ändern.</p>
      {folge.anzeige}
    </Maske>
  );
}

interface AntwortenEigenschaften {
  readonly eingaben: Eingaben;
  readonly aufEingaben: (teil: Partial<Eingaben>) => void;
  readonly warnung: Zugwarnung;
  readonly zug: Zugeinheit | undefined;
}

function Antworten({ eingaben, aufEingaben, warnung, zug }: AntwortenEigenschaften): React.JSX.Element {
  const baum = useLaden((zustand) => zustand.baum?.baum);
  return (
    <fieldset className="antworten">
      <legend>Was stimmt?</legend>
      <label className="schalter">
        <input type="radio" name="zugantwort" checked={eingaben.antwort === "TEILE"} onChange={() => aufEingaben({ antwort: "TEILE" })} />
        Die Teileinheiten sollen einzeln zählen
      </label>
      {eingaben.antwort === "TEILE" && zug !== undefined && <p className="hinweistext">{quellenfolge("TEILE", zug)}</p>}
      <label className="schalter">
        <input type="radio" name="zugantwort" checked={eingaben.antwort === "VOR_ORT"} onChange={() => aufEingaben({ antwort: "VOR_ORT" })} />
        Der Zug „{warnung.zug}“ ist auch vor Ort
      </label>
      {eingaben.antwort === "VOR_ORT" && (
        <>
          <label>
            Status des Zuges
            <select value={eingaben.status} onChange={(e) => aufEingaben({ status: e.target.value })}>
              {VOR_ORT_STATUS.map((s) => <option key={s} value={s}>{statusTitel(s)}</option>)}
            </select>
          </label>
          {warnung.imAbschnitt && (
            <label>
              Abschnitt des Zuges
              <Abschnittswahl wert={eingaben.abschnittId} abschnitte={baum ?? []} aufWahl={(abschnittId) => aufEingaben({ abschnittId })} />
            </label>
          )}
          {zug !== undefined && (
            <p className="hinweistext">
              Danach zählt die ganze Meldung des Zuges, {staerkezahlen(zug.gemeldeteStaerke)} – auch Kräfte, die noch unterwegs sind. Der Status gilt ab jetzt; einen früheren Zeitpunkt setzt „Status …“.
            </p>
          )}
        </>
      )}
    </fieldset>
  );
}
