/**
 * „Zugehörigkeit …“ für markierte Einheiten (S1-Ausbau §3): einem Zug
 * zuordnen, aus der Auswahl einen Zug bilden, aus dem Zug lösen — und an einem
 * Zug, welche seiner beiden Zahlen gilt.
 *
 * Abschnitt und Status bleiben dabei, wie sie sind. Jede Wahl sagt vorher, was
 * danach zählt: Der häufigste Fehler wäre, dieselben Köpfe zweimal zu melden.
 */

import { useState } from "react";

import type { StaerkeQuelle, Tabellenzeile, Zugwahl } from "@s1/domaene";

import type { Zugansicht, Zugeinheit } from "../kontrakt/index.js";
import { neueId } from "./kennungen.js";
import { Maske } from "./Maske.js";
import { koepfe, staerkezahlen } from "./Staerkezelle.js";
import { Staerkequelle } from "./Staerkequelle.js";
import { useNachSchreiben } from "./useNachSchreiben.js";
import { useSchrittfolge } from "./useSchrittfolge.js";
import { useZugansicht } from "./useZugansicht.js";
import { zughindernis, zugschritteAus, type Zugeingaben, type Zugvorhaben } from "./zugbildung.js";

export interface ZugehoerigkeitsmaskeEigenschaften {
  readonly gewaehlte: readonly Tabellenzeile[];
  /** „quelle“ aus der Marke an der Stärke; sonst wählt die Maske. */
  readonly anfang?: Zugvorhaben;
  readonly aufSchliessen: () => void;
  readonly aufGeschrieben?: (() => void) | undefined;
}

const TITEL: Readonly<Record<Zugvorhaben, string>> = {
  zuordnen: "Einem Zug zuordnen",
  bilden: "Neuen Zug aus der Auswahl bilden",
  loesen: "Aus dem Zug lösen",
  quelle: "Stärkequelle des Zuges wählen",
};

/** Was mit dieser Auswahl geht. */
function vorhabenFuer(gewaehlte: readonly Tabellenzeile[]): readonly Zugvorhaben[] {
  const erste = gewaehlte[0];
  const zug = gewaehlte.length === 1 && (erste?.teileinheitIds ?? []).length > 0;
  return ["zuordnen", "bilden", ...(gewaehlte.some((z) => z.uebergeordnet !== undefined) ? (["loesen"] as const) : []), ...(zug ? (["quelle"] as const) : [])];
}

function anfangsvorhaben(gewaehlte: readonly Tabellenzeile[], anfang: Zugvorhaben | undefined): Zugvorhaben {
  if (anfang !== undefined) return anfang;
  return vorhabenFuer(gewaehlte).includes("quelle") ? "quelle" : "zuordnen";
}

export function Zugehoerigkeitsmaske({ gewaehlte, anfang, aufSchliessen, aufGeschrieben }: ZugehoerigkeitsmaskeEigenschaften): React.JSX.Element {
  const folge = useSchrittfolge();
  const nachSchreiben = useNachSchreiben(aufSchliessen, aufGeschrieben);
  const { ansicht, fehler } = useZugansicht(gewaehlte.map((zeile) => zeile.einheitId));
  const [eingaben, setzeEingaben] = useState<Zugeingaben>(() => ({
    vorhaben: anfangsvorhaben(gewaehlte, anfang), zugId: "", bezeichnung: "", herkunft: "", quelle: undefined,
  }));
  const ein = gewaehlte.length === 1 ? ansicht?.einheiten[gewaehlte[0]?.einheitId ?? ""] : undefined;
  // Vorgeschlagen ist die andere Zahl: Wer die Maske öffnet, will wechseln.
  const quelle: StaerkeQuelle | undefined = eingaben.quelle ?? (ein === undefined ? undefined : ein.wirksameStaerkeQuelle === "EIGEN" ? "TEILE" : "EIGEN");
  const wahl = { ...eingaben, quelle };
  const plane = (): ReturnType<typeof zugschritteAus> => (ansicht === undefined ? [] : zugschritteAus(gewaehlte, ansicht, wahl, () => folge.kennung(() => neueId("E"))));
  const wirkung = wahl.vorhaben === "quelle" ? Number(ein !== undefined && quelle !== ein.wirksameStaerkeQuelle) : wahl.vorhaben === "bilden" ? 1 : plane().length;
  const grund = fehler === undefined ? zughindernis(wahl, ansicht, wirkung) : `Züge nicht geladen: ${fehler}`;
  const kennungen = gewaehlte.map((zeile) => zeile.einheitId);
  return (
    <Maske
      titel={`Zugehörigkeit · ${gewaehlte.length === 1 ? (gewaehlte[0]?.anzeige ?? "") : `${String(gewaehlte.length)} Einheiten`}`}
      bereit={!folge.gesperrt && grund === undefined}
      {...(grund === undefined ? {} : { bereitGrund: grund })}
      aufAbbrechen={aufSchliessen}
      aufBestaetigen={async () => {
        if (await folge.schreibe(JSON.stringify([wahl, kennungen]), plane)) await nachSchreiben();
      }}
    >
      <Vorhabenwahl moegliche={vorhabenFuer(gewaehlte)} wert={wahl.vorhaben} aufWahl={(vorhaben) => setzeEingaben((b) => ({ ...b, vorhaben }))} />
      <Vorhabenfelder wahl={wahl} aufEingaben={(teil) => setzeEingaben((b) => ({ ...b, ...teil }))} ansicht={ansicht} ein={ein} />
      <Markierte gewaehlte={gewaehlte} />
      {folge.anzeige}
    </Maske>
  );
}

function Vorhabenwahl({ moegliche, wert, aufWahl }: { readonly moegliche: readonly Zugvorhaben[]; readonly wert: Zugvorhaben; readonly aufWahl: (v: Zugvorhaben) => void }): React.JSX.Element {
  return (
    <fieldset className="antworten">
      <legend>Was soll geschehen?</legend>
      {moegliche.map((vorhaben) => (
        <label key={vorhaben} className="schalter">
          <input type="radio" name="zugvorhaben" checked={vorhaben === wert} onChange={() => aufWahl(vorhaben)} />
          {TITEL[vorhaben]}
        </label>
      ))}
    </fieldset>
  );
}

interface VorhabenfelderEigenschaften {
  readonly wahl: Zugeingaben;
  readonly aufEingaben: (teil: Partial<Zugeingaben>) => void;
  readonly ansicht: Zugansicht | undefined;
  readonly ein: Zugeinheit | undefined;
}

function Vorhabenfelder({ wahl, aufEingaben, ansicht, ein }: VorhabenfelderEigenschaften): React.JSX.Element | null {
  switch (wahl.vorhaben) {
    case "zuordnen":
      return <Zugauswahl zuege={ansicht?.zuege ?? []} zugId={wahl.zugId} aufWahl={(zugId) => aufEingaben({ zugId })} />;
    case "bilden":
      return (
        <>
          <label>
            Bezeichnung des Zuges
            <input value={wahl.bezeichnung} placeholder="Technischer Zug" onChange={(e) => aufEingaben({ bezeichnung: e.target.value })} />
          </label>
          <label>
            Herkunft
            <input value={wahl.herkunft} placeholder="OV …" onChange={(e) => aufEingaben({ herkunft: e.target.value })} />
          </label>
          <p className="hinweistext">
            Der Zug steht im Abschnitt und im Status der ersten markierten Einheit. Er bekommt keine eigene Stärke: Es zählen weiter seine Teileinheiten, die Gesamtzahl ändert sich nicht.
          </p>
        </>
      );
    case "loesen":
      return (
        <p className="hinweistext">
          Die Einheiten bleiben in ihrem Abschnitt und zählen danach selbst. Hat der Zug sich mit einer eigenen Zahl gemeldet, bleibt die stehen: Bitte prüfen, ob sie diese Kräfte noch enthält.
        </p>
      );
    case "quelle":
      return ein === undefined || wahl.quelle === undefined ? null : (
        <Staerkequelle zahlen={ein} wert={wahl.quelle} bisher={ein.wirksameStaerkeQuelle} aufWahl={(quelle) => aufEingaben({ quelle })} />
      );
  }
}

function zuordnungsfolge(zug: Zugwahl): string {
  const zahl = `${staerkezahlen(zug.gemeldeteStaerke)} = ${String(koepfe(zug.gemeldeteStaerke))}`;
  return zug.staerkeQuelle === "EIGEN"
    ? `„${zug.name}“ zählt mit seiner eigenen Meldung (${zahl}). Die zugeordneten Einheiten gelten als darin enthalten: Sie stehen danach in Klammern und zählen nicht noch einmal. Kommen sie dazu, danach am Zug die Stärkequelle auf die Summe der Teileinheiten stellen.`
    : `Bei „${zug.name}“ zählt die Summe der Teileinheiten. Die zugeordneten Einheiten zählen weiter selbst.`;
}

function Zugauswahl({ zuege, zugId, aufWahl }: { readonly zuege: readonly Zugwahl[]; readonly zugId: string; readonly aufWahl: (zugId: string) => void }): React.JSX.Element {
  const gewaehlt = zuege.find((zug) => zug.id === zugId);
  const mitTeilen = zuege.filter((zug) => zug.teileinheiten > 0);
  const ohneTeile = zuege.filter((zug) => zug.teileinheiten === 0);
  return (
    <>
      <label>
        Zug
        <select value={zugId} onChange={(e) => aufWahl(e.target.value)}>
          <option value="">— bitte wählen —</option>
          {mitTeilen.length > 0 && (
            <optgroup label="Züge">
              {mitTeilen.map((zug) => <option key={zug.id} value={zug.id}>{zug.name} ({zug.teileinheiten} Teileinheiten)</option>)}
            </optgroup>
          )}
          <optgroup label="Einheiten ohne Teileinheiten">
            {ohneTeile.map((zug) => <option key={zug.id} value={zug.id}>{zug.name}</option>)}
          </optgroup>
        </select>
      </label>
      {gewaehlt !== undefined && <p className="hinweistext">{zuordnungsfolge(gewaehlt)}</p>}
    </>
  );
}

function Markierte({ gewaehlte }: { readonly gewaehlte: readonly Tabellenzeile[] }): React.JSX.Element {
  return (
    <ul className="hinweistext">
      {gewaehlte.map((zeile) => (
        <li key={zeile.einheitId}>
          {zeile.anzeige} ({zeile.abschnittName}{zeile.uebergeordnet === undefined ? "" : `, bisher im Zug „${zeile.uebergeordnet.name}“`})
        </li>
      ))}
    </ul>
  );
}
