/**
 * Die Anlegemaske der Einheitentabelle — aus Vorlage oder ohne (M3.2).
 *
 * Die Excel kennt beide Wege: eine Zeile aus den Kopiervorlagen kopieren oder
 * eine leere Zeile frei ausfüllen. Beide schreiben hier dasselbe Ereignis
 * (`einheitsanlage.ts`); was die Maske unterscheidet, ist nur, woher
 * Bezeichnung, Ebene und Stärke kommen.
 *
 * Der Umschalter sind zwei Knöpfe und keine Optionsfelder: Die Maske setzt den
 * Fokus ins erste Eingabefeld, und das soll das Suchfeld bzw. die Bezeichnung
 * sein — nicht der Umschalter, den man seltener braucht als das Tippen.
 *
 * „Zeile kopieren“ ist dieselbe Maske mit einer `vorbelegung` (aus
 * `einheitKopie.ts`): Sie beginnt auf „Ohne Vorlage“ mit den Werten der
 * Quellzeile und schreibt, was dann dasteht — eine Kopie ist eine Anlage.
 *
 * Über der Vorlagensuche steht die Schnellanlage (`Schnellanlage.tsx`): Ein
 * Funkrufname oder eine Kurzbezeichnung füllt die Felder vor.
 *
 * Ist die Vorlage ein Zug, kommen seine Teileinheiten dazu (`Zuganlage.tsx`,
 * S1-Ausbau §3). Bricht das Anlegen mittendrin ab, sind die Felder gesperrt:
 * Geschrieben wird dann nur noch, was fehlt.
 */

import { useState } from "react";

import { istZugvorlage, vorlage as vorlageNach, type Organisation } from "@s1/domaene";

import { Maske } from "./Maske.js";
import { Abschnittswahl, zahl } from "./Maskenfelder.js";
import { AusVorlage, FreieFelder, Funkruffeld, type FreieEingabe } from "./EinheitAnlegenFelder.js";
import { Schnellanlage } from "./Schnellanlage.js";
import type { Anlagevorbelegung } from "./einheitKopie.js";
import { feldwerte, schnellzustand, vonHandGesetzt, type Schnellfeld } from "./schnellanlagewerte.js";
import { anlageAusVorlage, istStaerkeEingabe } from "../kontrakt/bedienschritte.js";
import { einheitsanlage } from "../kontrakt/einheitsanlage.js";
import type { Entwurf } from "../kontrakt/index.js";
import { useLaden } from "./laden.js";
import { useEinheitsanlage } from "./useEinheitsanlage.js";
import { Zuganlage } from "./Zuganlage.js";
import { zugaenderungen, zugentwuerfe, zugwerte } from "./zuganlagewerte.js";

export type Weg = "vorlage" | "frei";

const LEER: FreieEingabe = {
  bezeichnung: "",
  organisation: "",
  ebene: "",
  staerke: { fuehrer: "0", unterfuehrer: "0", mannschaft: "0" },
};

interface Gemeinsam {
  readonly einheitId: string;
  readonly ziel: string;
  readonly herkunft: string;
  readonly reihenfolge: number;
}

/** Vollständig ist die freie Zeile mit Bezeichnung, Organisation, Ebene, Ziel und gültiger Stärke. */
function freiVollstaendig(eingabe: FreieEingabe, ziel: string): boolean {
  const { fuehrer, unterfuehrer, mannschaft } = eingabe.staerke;
  return (
    eingabe.bezeichnung.trim() !== "" &&
    eingabe.organisation !== "" &&
    eingabe.ebene !== "" &&
    ziel !== "" &&
    [fuehrer, unterfuehrer, mannschaft].every(istStaerkeEingabe)
  );
}

function freierEntwurf(eingabe: FreieEingabe, gemeinsam: Gemeinsam): Entwurf | undefined {
  const { fuehrer, unterfuehrer, mannschaft } = eingabe.staerke;
  if (!freiVollstaendig(eingabe, gemeinsam.ziel) || eingabe.organisation === "" || eingabe.ebene === "") return undefined;
  return einheitsanlage({
    einheitId: gemeinsam.einheitId,
    abschnittId: gemeinsam.ziel,
    bezeichnung: eingabe.bezeichnung,
    organisation: eingabe.organisation,
    ebene: eingabe.ebene,
    staerke: { fuehrer: zahl(fuehrer), unterfuehrer: zahl(unterfuehrer), mannschaft: zahl(mannschaft) },
    reihenfolge: gemeinsam.reihenfolge,
    herkunft: gemeinsam.herkunft,
    ...(eingabe.vorlageId === undefined ? {} : { vorlageId: eingabe.vorlageId }),
  });
}

function freiAus(vorbelegung: Anlagevorbelegung): FreieEingabe {
  const { bezeichnung, organisation, ebene, staerke, vorlageId } = vorbelegung;
  return { bezeichnung, organisation, ebene, staerke, ...(vorlageId === undefined ? {} : { vorlageId }) };
}

interface Vorlagenangaben {
  readonly vorlageId: string;
  readonly organisation: Organisation | "";
  readonly bezeichnung: string;
}

function vorlagenEntwurf({ vorlageId, organisation, bezeichnung }: Vorlagenangaben, gemeinsam: Gemeinsam): Entwurf | undefined {
  const gewaehlt = vorlageNach(vorlageId);
  if (gewaehlt === undefined || gemeinsam.ziel === "") return undefined;
  return anlageAusVorlage({
    einheitId: gemeinsam.einheitId,
    abschnittId: gemeinsam.ziel,
    vorlage: gewaehlt,
    reihenfolge: gemeinsam.reihenfolge,
    ...(organisation === "" ? {} : { organisation }),
    ...(bezeichnung.trim() === "" ? {} : { bezeichnung: bezeichnung.trim() }),
    ...(gemeinsam.herkunft.trim() === "" ? {} : { herkunft: gemeinsam.herkunft.trim() }),
  });
}

export interface EinheitAnlegenEigenschaften {
  readonly abschnittId: string | undefined;
  readonly aufSchliessen: () => void;
  /** „Zeile kopieren“: beginnt auf „Ohne Vorlage“ mit diesen Werten. */
  readonly vorbelegung?: Anlagevorbelegung;
  /** Mit welchem Weg die Maske beginnt — „Ohne Vorlage“ aus dem Menü „Einheit anlegen ▾“. */
  readonly anfangsweg?: Weg;
}

function Teilweise(): React.JSX.Element {
  return (
    <p role="status" className="warnung">
      Die Einheit ist angelegt, nur der Funkrufname fehlt noch. Erneutes Bestätigen trägt ihn nach; alles andere bitte in
      der Tabelle ändern.
    </p>
  );
}

function Halb({ fertig, gesamt }: { readonly fertig: number; readonly gesamt: number }): React.JSX.Element {
  return (
    <p role="status" className="warnung">
      {fertig} von {gesamt} Einheiten des Zuges sind angelegt. „Rest anlegen“ schreibt nur die fehlenden, nichts entsteht doppelt. „Abbrechen“ lässt die
      angelegten stehen; „Rückgängig“ nimmt sie zusammen zurück.
    </p>
  );
}

export function EinheitAnlegen({ abschnittId, aufSchliessen, vorbelegung, anfangsweg }: EinheitAnlegenEigenschaften): React.JSX.Element {
  const laden = useLaden();
  const [weg, setzeWeg] = useState<Weg>(anfangsweg ?? (vorbelegung === undefined ? "vorlage" : "frei"));
  const [schnell, setzeSchnell] = useState(() => schnellzustand(vorbelegung?.herkunft));
  const [vorlagenOrganisation, setzeVorlagenOrganisation] = useState<Organisation | "">("");
  const [frei, setzeFrei] = useState<FreieEingabe>(vorbelegung === undefined ? LEER : freiAus(vorbelegung));
  const [ziel, setzeZiel] = useState(vorbelegung?.abschnittId ?? abschnittId ?? "");
  const { vorlageId, bezeichnung, herkunft, funkrufname } = feldwerte(schnell);

  const { folge, einheitSteht, schreibe } = useEinheitsanlage(aufSchliessen);
  const [gehalten, setzeZug] = useState(() => zugaenderungen(""));
  const istZug = weg === "vorlage" && istZugvorlage(vorlageId);
  // Geändertes gilt für die Vorlage, zu der es eingegeben wurde.
  const zug = gehalten.vorlageId === vorlageId ? gehalten : zugaenderungen(vorlageId);
  const werte = zugwerte(zug, bezeichnung, herkunft);
  const halb = folge.teilweise !== undefined;

  const vollstaendig =
    ziel !== "" && (weg === "frei" ? freiVollstaendig(frei, ziel) : vorlageNach(vorlageId) !== undefined && (!istZug || werte.summe !== undefined));

  function setzeFeld(feld: Schnellfeld, wert: string): void {
    setzeSchnell((bisher) => vonHandGesetzt(bisher, feld, wert));
  }

  async function bestaetige(): Promise<void> {
    const angaben = { bezeichnung, organisation: vorlagenOrganisation, herkunft, ziel };
    await schreibe(funkrufname, JSON.stringify([weg, angaben, weg === "frei" ? frei : vorlageId, istZug ? zug : null]), (kennung) => {
      if (istZug) return zugentwuerfe(zug, angaben, kennung);
      const gemeinsam: Gemeinsam = { ...kennung, ziel, herkunft };
      const einheit = weg === "frei" ? freierEntwurf(frei, gemeinsam) : vorlagenEntwurf({ vorlageId, organisation: vorlagenOrganisation, bezeichnung }, gemeinsam);
      return einheit === undefined ? undefined : [einheit];
    });
  }

  return (
    <Maske
      titel={vorbelegung === undefined ? "Einheit anlegen" : `„${vorbelegung.quelle}“ kopieren`}
      bestaetigungstext={halb ? "Rest anlegen" : istZug ? "Zug anlegen" : vorbelegung === undefined ? "Einheit anlegen" : "Kopie anlegen"}
      bereit={!folge.gesperrt && (vollstaendig || einheitSteht)}
      aufAbbrechen={aufSchliessen}
      aufBestaetigen={bestaetige}
    >
      {folge.anzeige}
      {folge.teilweise !== undefined && <Halb {...folge.teilweise} />}
      {einheitSteht && <Teilweise />}
      <fieldset className="felderhuelle" disabled={halb}>
        <Wegschalter weg={weg} aufWeg={setzeWeg} />
        {weg === "vorlage" ? (
          <>
            <Schnellanlage
              zustand={schnell}
              aufZustand={setzeSchnell}
              aufOhneVorlage={(name) => {
                setzeFrei((bisher) => ({ ...bisher, bezeichnung: name, organisation: "THW" }));
                setzeWeg("frei");
              }}
            />
            <AusVorlage
              vorlageId={vorlageId}
              organisation={vorlagenOrganisation}
              bezeichnung={bezeichnung}
              aufVorlage={(id) => {
                setzeFeld("vorlageId", id);
                setzeVorlagenOrganisation("");
              }}
              aufOrganisation={setzeVorlagenOrganisation}
              aufBezeichnung={(wert) => {
                setzeFeld("bezeichnung", wert);
              }}
            />
          </>
        ) : (
          <FreieFelder wert={frei} aufWert={setzeFrei} />
        )}
        <label>
          Herkunft
          <input
            value={herkunft}
            onChange={(e) => {
              setzeFeld("herkunft", e.target.value);
            }}
            placeholder="z. B. THW OV Oldenburg"
          />
        </label>
        <Funkruffeld
          wert={funkrufname}
          aufWert={(wert) => {
            setzeFeld("funkrufname", wert);
          }}
        />
        <label>
          Abschnitt
          <Abschnittswahl wert={ziel} abschnitte={laden.baum?.baum ?? []} aufWahl={setzeZiel} />
        </label>
        {istZug && <Zuganlage aenderungen={zug} werte={werte} aufAenderungen={setzeZug} />}
      </fieldset>
      <Anlagehinweis weg={weg} kopie={vorbelegung !== undefined} />
    </Maske>
  );
}

/** „Aus Vorlage“ oder „Ohne Vorlage“ — zwei Knöpfe, siehe Kopf der Datei. */
function Wegschalter({ weg, aufWeg }: { readonly weg: Weg; readonly aufWeg: (weg: Weg) => void }): React.JSX.Element {
  return (
    <div className="spaltengruppen" role="group" aria-label="Anlegen">
      <button type="button" aria-pressed={weg === "vorlage"} onClick={() => aufWeg("vorlage")}>
        Aus Vorlage
      </button>
      <button type="button" aria-pressed={weg === "frei"} onClick={() => aufWeg("frei")}>
        Ohne Vorlage
      </button>
    </div>
  );
}

function Anlagehinweis({ weg, kopie }: { readonly weg: Weg; readonly kopie: boolean }): React.JSX.Element {
  return (
    <p className="hinweistext">
      Der Status ist „Angefordert“: Wer anlegt, plant Kräfte und meldet sie nicht als anwesend.
      {weg === "vorlage"
        ? " Die Soll-Stärke der Vorlage wird übernommen; fehlt sie, steht 0/0/0 da. „Annahme“ heißt: Die Vorlage nennt keine Stärke, eingetragen ist die übliche Gliederung — am Standort prüfen."
        : " Die Stärke steht so da, wie sie hier eingetragen ist."}
      {kopie &&
        " Eine Kopie ist eine neue, angeforderte Einheit: Aufträge, Fahrzeuge, Personen, Status und Zeiten der Quelle werden nicht übernommen."}
    </p>
  );
}
