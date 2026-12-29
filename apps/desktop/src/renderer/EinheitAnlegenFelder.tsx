/**
 * Die Felder der Anlagemaske: „Aus Vorlage“, „Ohne Vorlage“ und der
 * Funkrufname, den beide Wege kennen. Der Zustand liegt in `EinheitAnlegen.tsx`.
 */

import {
  ORGANISATIONEN,
  TAKTISCHE_EBENEN,
  ebeneTitel,
  organisationTitel,
  vorlage as vorlageNach,
  vorlagenOrganisationen,
  type Organisation,
  type TaktischeEbene,
} from "@s1/domaene";

import { Staerkefelder, type Staerkeeingabe } from "./Maskenfelder.js";
import { Vorlagenwahl, sollText } from "./Vorlagenwahl.js";
import { funkrufwirkung } from "../kontrakt/schnellanlage.js";

export interface FreieEingabe {
  readonly bezeichnung: string;
  readonly organisation: Organisation | "";
  readonly ebene: TaktischeEbene | "";
  readonly staerke: Staerkeeingabe;
  /** Nur bei einer Kopie aus einer Zeile, die selbst aus einer Vorlage stammt. */
  readonly vorlageId?: string;
}

export function AusVorlage({
  vorlageId,
  organisation,
  bezeichnung,
  aufVorlage,
  aufOrganisation,
  aufBezeichnung,
}: {
  readonly vorlageId: string;
  readonly organisation: Organisation | "";
  /** Leer heißt: die Bezeichnung der Vorlage. */
  readonly bezeichnung: string;
  readonly aufVorlage: (id: string) => void;
  readonly aufOrganisation: (organisation: Organisation) => void;
  readonly aufBezeichnung: (bezeichnung: string) => void;
}): React.JSX.Element {
  const gewaehlt = vorlageNach(vorlageId);
  // Die Träger der Vorlage zuerst, dann alle übrigen: Eine KatS-Einheit kann
  // auch eine Organisation stellen, an die der Katalog nicht gedacht hat.
  const traeger = gewaehlt === undefined ? [] : vorlagenOrganisationen(gewaehlt);
  const auswahl = [...traeger, ...ORGANISATIONEN.filter((eintrag) => !traeger.includes(eintrag))];
  return (
    <>
      <Vorlagenwahl gewaehlt={vorlageId} aufWahl={aufVorlage} />
      {gewaehlt !== undefined && (
        <>
          <p className="vorlagengewaehlt" aria-live="polite">
            Gewählt: <strong>{gewaehlt.bezeichnung}</strong>
            {gewaehlt.lang === undefined ? "" : ` — ${gewaehlt.lang}`}
            {gewaehlt.sollStaerke === undefined ? ", ohne Soll-Stärke" : ` (Soll ${sollText(gewaehlt)})`}
          </p>
          <label>
            Bezeichnung
            <input
              value={bezeichnung}
              placeholder={gewaehlt.bezeichnung}
              onChange={(e) => {
                aufBezeichnung(e.target.value);
              }}
            />
          </label>
          <label>
            Organisation
            <select
              value={organisation === "" ? gewaehlt.organisation : organisation}
              onChange={(e) => {
                aufOrganisation(e.target.value as Organisation);
              }}
            >
              {auswahl.map((eintrag) => (
                <option key={eintrag} value={eintrag}>
                  {organisationTitel(eintrag)}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
    </>
  );
}

export function FreieFelder({
  wert,
  aufWert,
}: {
  readonly wert: FreieEingabe;
  readonly aufWert: (wert: FreieEingabe) => void;
}): React.JSX.Element {
  return (
    <>
      <label>
        Bezeichnung
        <input
          value={wert.bezeichnung}
          onChange={(e) => {
            aufWert({ ...wert, bezeichnung: e.target.value });
          }}
          placeholder="z. B. FW LZ Hude"
        />
      </label>
      <label>
        Organisation
        <select
          value={wert.organisation}
          onChange={(e) => {
            aufWert({ ...wert, organisation: e.target.value as Organisation | "" });
          }}
        >
          <option value="">— bitte wählen —</option>
          {ORGANISATIONEN.map((eintrag) => (
            <option key={eintrag} value={eintrag}>
              {organisationTitel(eintrag)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Ebene
        <select
          value={wert.ebene}
          onChange={(e) => {
            aufWert({ ...wert, ebene: e.target.value as TaktischeEbene | "" });
          }}
        >
          <option value="">— bitte wählen —</option>
          {TAKTISCHE_EBENEN.map((eintrag) => (
            <option key={eintrag} value={eintrag}>
              {ebeneTitel(eintrag)}
            </option>
          ))}
        </select>
      </label>
      <Staerkefelder
        wert={wert.staerke}
        aufWert={(staerke) => {
          aufWert({ ...wert, staerke });
        }}
      />
    </>
  );
}

/** Der Funkrufname mit der Auskunft, was aus ihm wird: ein Fahrzeug oder ein Eintrag an der Einheit. */
export function Funkruffeld({ wert, aufWert }: { readonly wert: string; readonly aufWert: (wert: string) => void }): React.JSX.Element {
  const wirkung = funkrufwirkung(wert);
  return (
    <>
      <label>
        Funkrufname
        <input
          value={wert}
          maxLength={200}
          onChange={(e) => {
            aufWert(e.target.value);
          }}
          placeholder="freiwillig, z. B. Heros Musterstadt 22/51"
        />
      </label>
      {wirkung !== undefined && (
        <p className="hinweistext">
          {wirkung.art === "FAHRZEUG"
            ? `Mit der Einheit wird das Fahrzeug „${wirkung.typ}“ mit diesem Funkrufnamen angelegt.`
            : "Wird als Funkrufname der Einheit eingetragen, ohne Fahrzeug."}
        </p>
      )}
    </>
  );
}
