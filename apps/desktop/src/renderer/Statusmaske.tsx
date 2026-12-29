/**
 * „Status und Einbuchen …“ für eine oder mehrere markierte Einheiten.
 *
 * Gefordert im Stab-Review vom 22.11.2026 (Führungsgehilfe S1, FA-FG-1 und
 * FA-FG-2): am Meldetisch eine Einheit in einem Zug einbuchen (Abschnitt,
 * Status, Eintreffzeit, Schicht) und zum Schichtwechsel mehrere Einheiten
 * auf einmal umstellen. Vorher waren das rund 15 Handgriffe an vier Stellen
 * und je Einheit drei Klicks.
 *
 * Geschrieben wird je Einheit nacheinander, jeder Schritt mit seinem eigenen
 * Vorher-Wert (`einbuchungsschritte`). Scheitert einer, bleibt die Maske
 * offen; ein zweites Übernehmen setzt dort fort (`useSchrittfolge`).
 *
 * S1-Ausbau §2, §3: Der Zeitpunkt steht auf jetzt und ist änderbar („der
 * Funkspruch war um 1045“); er gilt für den Status und für die Eintreffzeit.
 * Unverändert geht keine Zeit mit. An einem Zug kommen die Teileinheiten mit,
 * solange der Schalter steht. Alles zusammen ist ein Schritt für „Rückgängig“.
 */

import { useState } from "react";

import { EINHEIT_STATUS, SCHICHTEN, datumZeitGruppe, projektion, schichtTitel, statusTitel, type Tabellenzeile } from "@s1/domaene";

import { einbuchungsschritte, type Einbuchungsstand, type Einbuchungswahl } from "../kontrakt/einbuchungsschritte.js";
import { Dtgfeld } from "./Dtgfeld.js";
import { useLaden } from "./laden.js";
import { Maske } from "./Maske.js";
import { useMinutenuhr } from "./Ressourcenmarken.js";
import { liesVergangeneZeit } from "./statuszeitpunkt.js";
import { useSchrittfolge } from "./useSchrittfolge.js";
import { useMitnahme } from "./Zugmitnahme.js";

/** Bei diesen Status ist eine Einheit vor Ort; dann wird die Eintreffzeit vorgeschlagen. */
const VOR_ORT: ReadonlySet<string> = new Set(["EINSATZBEREIT", "IM_EINSATZ", "RUHE", "NICHT_EINSATZBEREIT"]);

function wert(zeile: Tabellenzeile, schluessel: string): string | undefined {
  const w = zeile.zellen[schluessel]?.wert;
  return typeof w === "string" && w !== "" ? w : undefined;
}

/** Der Stand einer Tabellenzeile, wie der Schrittbauer ihn braucht. */
export function standAus(zeile: Tabellenzeile): Einbuchungsstand {
  return {
    einheitId: zeile.einheitId,
    abschnittId: zeile.abschnittId,
    status: wert(zeile, "status"),
    schicht: wert(zeile, "schicht"),
    eingetroffenAm: wert(zeile, "eingetroffenAm"),
    ovVerlassenAm: zeile.ovVerlassenAm,
  };
}

interface StatusmaskeEigenschaften {
  readonly gewaehlte: readonly Tabellenzeile[];
  readonly aufSchliessen: () => void;
  readonly aufGeschrieben?: (() => void) | undefined;
}

/** Was in der Maske steht; `zeitpunkt` fehlt, solange niemand ihn geändert hat. */
interface Statuseingaben {
  readonly status: string;
  readonly abschnittId: string;
  readonly schicht: string;
  readonly eintreffen: boolean;
  readonly zeitpunkt: string | undefined;
  readonly ovVerlassen: string;
}

const VORGABE: Statuseingaben = { status: "EINSATZBEREIT", abschnittId: "", schicht: "", eintreffen: true, zeitpunkt: undefined, ovVerlassen: "" };

const MITNAHME = {
  vorgabe: true,
  folge: {
    mit: "Status, Abschnitt, Schicht und Zeiten gelten auch für die Teileinheiten.",
    ohne: "Nur der Zug wird geändert. Die Teileinheiten behalten Status und Abschnitt.",
  },
};

/** Die Wahl für den Schrittbauer; `jetzt` ist der Zeitpunkt des Übernehmens. */
function wahlAus(eingaben: Statuseingaben, jetzt: string): Einbuchungswahl {
  const { status, abschnittId, schicht } = eingaben;
  const statusZeit = liesVergangeneZeit(eingaben.zeitpunkt).zeit;
  const ovVerlassenAm = liesVergangeneZeit(eingaben.ovVerlassen).zeit;
  return {
    status, abschnittId, schicht,
    ...(eingaben.eintreffen && VOR_ORT.has(status) ? { eingetroffenAm: statusZeit ?? jetzt } : {}),
    ...(statusZeit === undefined ? {} : { statusZeit }),
    ...(ovVerlassenAm === undefined ? {} : { ovVerlassenAm }),
  };
}

function titel(gewaehlte: readonly Tabellenzeile[]): string {
  return `Status und Einbuchen · ${gewaehlte.length === 1 ? (gewaehlte[0]?.anzeige ?? "") : `${String(gewaehlte.length)} Einheiten`}`;
}

export function Statusmaske({ gewaehlte, aufSchliessen, aufGeschrieben }: StatusmaskeEigenschaften): React.JSX.Element {
  const laden = useLaden();
  const folge = useSchrittfolge();
  const mitnahme = useMitnahme(gewaehlte, MITNAHME);
  const [eingaben, setzeEingaben] = useState(VORGABE);
  const zeitfehler = liesVergangeneZeit(eingaben.zeitpunkt).fehler ?? liesVergangeneZeit(eingaben.ovVerlassen).fehler;
  const hindernis = gewaehlte.length === 0 ? "Einheiten wählen" : (zeitfehler ?? mitnahme.wartegrund);

  const staende: readonly Einbuchungsstand[] = [...gewaehlte.map(standAus), ...mitnahme.teile];

  async function schreibe(): Promise<void> {
    const kennungen = staende.map((stand) => stand.einheitId);
    const fertig = await folge.schreibe(JSON.stringify([eingaben, kennungen]), () => {
      const wahl = wahlAus(eingaben, new Date().toISOString());
      return staende.flatMap((stand) => einbuchungsschritte(stand, wahl));
    });
    if (!fertig) return;
    aufSchliessen();
    aufGeschrieben?.();
    await laden.holeTabelle();
    await laden.holeBaum();
  }

  return (
    <Maske
      titel={titel(gewaehlte)}
      bestaetigungstext="Übernehmen"
      bereit={!folge.gesperrt && hindernis === undefined}
      {...(hindernis === undefined ? {} : { bereitGrund: hindernis })}
      aufAbbrechen={aufSchliessen}
      aufBestaetigen={schreibe}
    >
      {folge.anzeige}
      <Statusfelder eingaben={eingaben} aufEingaben={(teil) => setzeEingaben((bisher) => ({ ...bisher, ...teil }))} />
      {zeitfehler !== undefined && <p className="feldfehler" role="alert">{zeitfehler}</p>}
      {eingaben.zeitpunkt !== undefined && staende.every((stand) => stand.status === eingaben.status) && (
        <p className="feldwarnung">Der Status gilt hier schon. Der Zeitpunkt wird nur als Eintreffzeit eingetragen, „Status seit“ ändert sich nicht.</p>
      )}
      {mitnahme.anzeige}
      <ul className="hinweistext">
        {gewaehlte.map((zeile) => (
          <li key={zeile.einheitId}>
            {zeile.anzeige} (bisher {statusTitel(wert(zeile, "status") ?? "") || "ohne Status"}, {zeile.abschnittName})
          </li>
        ))}
      </ul>
    </Maske>
  );
}

interface StatusfelderEigenschaften {
  readonly eingaben: Statuseingaben;
  readonly aufEingaben: (teil: Partial<Statuseingaben>) => void;
}

function Statusfelder({ eingaben, aufEingaben }: StatusfelderEigenschaften): React.JSX.Element {
  const baum = useLaden((zustand) => zustand.baum?.baum);
  const jetzt = useMinutenuhr();
  const vorOrt = VOR_ORT.has(eingaben.status);
  return (
    <>
      <label>
        Status
        <select value={eingaben.status} onChange={(e) => aufEingaben({ status: e.target.value })}>
          {EINHEIT_STATUS.map((s) => (
            <option key={s} value={s}>{statusTitel(s)}</option>
          ))}
        </select>
      </label>
      {/* Unverändert läuft die Vorbelegung mit der Uhr mit; erst eine Eingabe hält die Zeit fest. */}
      <Dtgfeld
        beschriftung="Zeitpunkt"
        wert={eingaben.zeitpunkt ?? datumZeitGruppe(new Date(jetzt))}
        aufAenderung={(zeitpunkt) => aufEingaben({ zeitpunkt })}
        hilfe="Seit wann der Status gilt, auch als Funkzeit „1045“; unverändert gilt jetzt"
      />
      <label>
        Abschnitt
        <select value={eingaben.abschnittId} onChange={(e) => aufEingaben({ abschnittId: e.target.value })}>
          <option value="">— Abschnitt behalten —</option>
          {projektion.baumZeilen(baum ?? []).map((k) => (
            <option key={k.id} value={k.id}>{"  ".repeat(k.tiefe)}{k.name}</option>
          ))}
        </select>
      </label>
      <label>
        Schicht
        <select value={eingaben.schicht} onChange={(e) => aufEingaben({ schicht: e.target.value })}>
          <option value="">— Schicht behalten —</option>
          {SCHICHTEN.map((s) => (
            <option key={s} value={s}>{schichtTitel(s)}</option>
          ))}
        </select>
      </label>
      <label className="schalter">
        <input type="checkbox" checked={eingaben.eintreffen && vorOrt} disabled={!vorOrt} onChange={(e) => aufEingaben({ eintreffen: e.target.checked })} />
        Diesen Zeitpunkt als Eintreffzeit eintragen, wo noch keine steht
      </label>
      <Dtgfeld
        beschriftung="OV verlassen (freiwillig)"
        wert={eingaben.ovVerlassen}
        aufAenderung={(ovVerlassen) => aufEingaben({ ovVerlassen })}
        hilfe="Wann die Einheit ihren Standort verlassen hat; leer bleibt, was eingetragen ist"
        platzhalter="leer = unverändert"
      />
    </>
  );
}
