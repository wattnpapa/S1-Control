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
 */

import { useRef, useState } from "react";

import { vorlage as vorlageNach, type Organisation } from "@s1/domaene";

import { Maske } from "./Maske.js";
import { Abschnittswahl, zahl } from "./Maskenfelder.js";
import { AusVorlage, FreieFelder, Funkruffeld, type FreieEingabe } from "./EinheitAnlegenFelder.js";
import { Schnellanlage } from "./Schnellanlage.js";
import type { Anlagevorbelegung } from "./einheitKopie.js";
import { feldwerte, schnellzustand, vonHandGesetzt, type Schnellfeld } from "./schnellanlagewerte.js";
import { anlageAusVorlage, istStaerkeEingabe } from "../kontrakt/bedienschritte.js";
import { einheitsanlage } from "../kontrakt/einheitsanlage.js";
import type { Entwurf } from "../kontrakt/index.js";
import { funkrufnameDerAnlage } from "../kontrakt/schnellanlage.js";
import { neueId } from "./kennungen.js";
import { useLaden } from "./laden.js";
import { useAnlegeversuch, type Anlegeversuch } from "./Anlegeversuch.js";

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

/**
 * Kennung und Reihenfolge, die ein Dialog für seine Anlage einmal vergibt.
 *
 * Bleibt die Antwort aus („Unklar, ob gespeichert"), schickt der Bediener
 * dieselbe Eingabe erneut. Mit frischer Kennung wäre das eine **zweite**
 * Einheit; mit derselben ist es dieselbe Anfrage, und der Dienst legt sie nur
 * einmal an (`web/wiederholung.ts`).
 */
interface Anlagekennung {
  readonly einheitId: string;
  readonly fahrzeugId: string;
  readonly reihenfolge: number;
}

/**
 * Schreibt die Einheit und danach, wo genannt, ihren Funkrufnamen.
 *
 * Zwei Bedienschritte, weil es zwei Ereignisse sind. Scheitert der zweite,
 * steht die Einheit schon da: Eine Wiederholung schreibt dann nur noch den
 * Funkrufnamen.
 */
function useAnlage(aufSchliessen: () => void): {
  readonly versuch: Anlegeversuch;
  readonly einheitSteht: boolean;
  readonly schreibe: (funkrufname: string, entwurf: (kennung: Anlagekennung) => Entwurf | undefined) => Promise<void>;
} {
  const laden = useLaden();
  const versuch = useAnlegeversuch();
  const steht = useRef(false);
  const [einheitSteht, setzeEinheitSteht] = useState(false);

  async function schreibe(funkrufname: string, bauEinheit: (kennung: Anlagekennung) => Entwurf | undefined): Promise<void> {
    // Die Kennung entsteht erst beim Bestätigen: Jede Anlage bekommt ihre eigene –
    // und behält sie, bis der Dialog schließt (siehe `Anlagekennung`).
    const kennung = versuch.kennung<Anlagekennung>(() => ({
      einheitId: neueId("E"),
      fahrzeugId: neueId("F"),
      reihenfolge: (laden.tabelle?.gesamtzahl ?? 0) + 1,
    }));
    if (!steht.current) {
      const einheit = bauEinheit(kennung);
      if (einheit === undefined || (await versuch.schreibe(einheit))?.art !== "geschrieben") return;
      steht.current = true;
    }
    const funk = funkrufnameDerAnlage(kennung.einheitId, kennung.fahrzeugId, funkrufname);
    const vollstaendig = funk === undefined || (await versuch.schreibe(funk))?.art === "geschrieben";
    if (vollstaendig) aufSchliessen();
    else setzeEinheitSteht(true);
    await laden.holeTabelle();
    await laden.holeBaum();
  }

  return { versuch, einheitSteht, schreibe };
}

function Teilweise(): React.JSX.Element {
  return (
    <p role="status" className="warnung">
      Die Einheit ist angelegt, nur der Funkrufname fehlt noch. Erneutes Bestätigen trägt ihn nach; alles andere bitte in
      der Tabelle ändern.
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

  const { versuch, einheitSteht, schreibe } = useAnlage(aufSchliessen);

  const vollstaendig = ziel !== "" && (weg === "frei" ? freiVollstaendig(frei, ziel) : vorlageNach(vorlageId) !== undefined);

  function setzeFeld(feld: Schnellfeld, wert: string): void {
    setzeSchnell((bisher) => vonHandGesetzt(bisher, feld, wert));
  }

  async function bestaetige(): Promise<void> {
    await schreibe(funkrufname, (kennung) => {
      const gemeinsam: Gemeinsam = { ...kennung, ziel, herkunft };
      return weg === "frei"
        ? freierEntwurf(frei, gemeinsam)
        : vorlagenEntwurf({ vorlageId, organisation: vorlagenOrganisation, bezeichnung }, gemeinsam);
    });
  }

  return (
    <Maske
      titel={vorbelegung === undefined ? "Einheit anlegen" : `„${vorbelegung.quelle}“ kopieren`}
      bestaetigungstext={vorbelegung === undefined ? "Einheit anlegen" : "Kopie anlegen"}
      bereit={!versuch.gesperrt && (vollstaendig || einheitSteht)}
      aufAbbrechen={aufSchliessen}
      aufBestaetigen={bestaetige}
    >
      {versuch.anzeige}
      {einheitSteht && <Teilweise />}
      <div className="spaltengruppen" role="group" aria-label="Anlegen">
        <button
          type="button"
          aria-pressed={weg === "vorlage"}
          onClick={() => {
            setzeWeg("vorlage");
          }}
        >
          Aus Vorlage
        </button>
        <button
          type="button"
          aria-pressed={weg === "frei"}
          onClick={() => {
            setzeWeg("frei");
          }}
        >
          Ohne Vorlage
        </button>
      </div>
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
      <Anlagehinweis weg={weg} kopie={vorbelegung !== undefined} />
    </Maske>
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
