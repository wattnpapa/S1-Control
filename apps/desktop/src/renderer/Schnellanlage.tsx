/**
 * Das Eingabefeld „Funkrufname oder Kurzbezeichnung“ der Anlagemaske.
 *
 * „Heros Musterstadt 22/51“ oder „FGr N OV Musterstadt“ füllt Vorlage,
 * Bezeichnung, Herkunft und Funkrufname vor (`schnellanlagewerte.ts`). Es ist
 * ein Vorschlag: Geschrieben wird erst mit „Einheit anlegen“, jedes Feld
 * bleibt änderbar, und was von Hand eingetragen ist, bleibt stehen.
 *
 * **Tastatur** wie in der Vorlagensuche: Das erste Enter gehört dem Feld, das
 * zweite bestätigt die Maske. So sieht der Bediener den Vorschlag, bevor er
 * ihn anlegt.
 */

import { useState } from "react";

import { schnellvorschlag, vorlage, type Schnellvorschlag } from "@s1/domaene";

import { abweichungen, mitDeutung, mitText, ohneHand, type Schnellfeld, type Schnellzustand } from "./schnellanlagewerte.js";

const FELDNAME: Readonly<Record<Schnellfeld, string>> = {
  vorlageId: "Vorlage",
  bezeichnung: "Bezeichnung",
  herkunft: "Herkunft",
  funkrufname: "Funkrufname",
};

const FELD_ID = "schnellanlage-hinweise";

export interface SchnellanlageEigenschaften {
  readonly zustand: Schnellzustand;
  readonly aufZustand: (zustand: Schnellzustand) => void;
  /** Erkannt, aber ohne Vorlage (Regionalstelle): weiter als freie Zeile mit dieser Bezeichnung. */
  readonly aufOhneVorlage: (bezeichnung: string) => void;
}

export function Schnellanlage({ zustand, aufZustand, aufOhneVorlage }: SchnellanlageEigenschaften): React.JSX.Element {
  const [gesehen, setzeGesehen] = useState("");
  const vorschlag = schnellvorschlag(zustand.text);

  return (
    <div className="schnellanlage">
      <label>
        Funkrufname oder Kurzbezeichnung
        <input
          value={zustand.text}
          maxLength={200}
          autoComplete="off"
          aria-describedby={FELD_ID}
          placeholder="z. B. Heros Musterstadt 22/51 oder FGr N OV Musterstadt"
          onChange={(e) => {
            aufZustand(mitText(zustand, e.target.value));
          }}
          onKeyDown={(e) => {
            if (e.key !== "Enter" || vorschlag === undefined || gesehen === zustand.text) return;
            e.preventDefault();
            setzeGesehen(zustand.text);
          }}
        />
      </label>
      <div id={FELD_ID} aria-live="polite">
        {vorschlag !== undefined && <Vorschlagstext vorschlag={vorschlag} />}
        {gesehen !== "" && gesehen === zustand.text && vorschlag?.vorlageId !== undefined && (
          <p className="hinweistext">Vorschlag prüfen; Enter legt die Einheit an.</p>
        )}
      </div>
      {vorschlag !== undefined && (
        <Deutungen vorschlag={vorschlag} zustand={zustand} aufZustand={aufZustand} aufOhneVorlage={aufOhneVorlage} />
      )}
      <Abweichungen zustand={zustand} aufZustand={aufZustand} />
    </div>
  );
}

/** Was gelesen wurde und was nicht. Vorlage und Stärke stehen darunter bei „Gewählt“. */
function Vorschlagstext({ vorschlag }: { readonly vorschlag: Schnellvorschlag }): React.JSX.Element {
  const { ort, ziel, hinweise } = vorschlag;
  const erkannt = [
    vorschlag.bezeichnung,
    ziel === undefined ? undefined : `${ziel.art === "FAHRZEUG" ? "Fahrzeug" : "Funktion"}: ${ziel.kurz}`,
    ort?.amtlich === undefined ? undefined : `OV ${ort.amtlich} bekannt${ort.landesverband === undefined ? "" : ` (LV ${ort.landesverband})`}`,
  ].filter((teil) => teil !== undefined);
  return (
    <>
      {erkannt.length > 0 && <p className="vorlagengewaehlt">Erkannt: {erkannt.join(" · ")}</p>}
      {hinweise.length > 0 && (
        <ul className="hinweistext schnellhinweise">
          {hinweise.map((hinweis) => (
            <li key={hinweis.text} data-art={hinweis.art}>
              {hinweis.text}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Deutungen({
  vorschlag,
  zustand,
  aufZustand,
  aufOhneVorlage,
}: SchnellanlageEigenschaften & { readonly vorschlag: Schnellvorschlag }): React.JSX.Element | null {
  const { alternativen, vorlageId, bezeichnung } = vorschlag;
  if (alternativen.length === 0) {
    if (vorlageId !== undefined || bezeichnung === undefined) return null;
    return (
      <button
        type="button"
        onClick={() => {
          aufOhneVorlage(bezeichnung);
        }}
      >
        „{bezeichnung}“ ohne Vorlage anlegen
      </button>
    );
  }
  const auswahl = [...(vorlageId === undefined ? [] : [vorlageId]), ...alternativen];
  const gewaehlt = zustand.vonHand.vorlageId ?? (zustand.wahl?.zu === zustand.text ? zustand.wahl.vorlageId : vorlageId);
  return (
    <div className="spaltengruppen" role="group" aria-label="Gemeint ist">
      {auswahl.map((id) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === gewaehlt}
          onClick={() => {
            aufZustand(mitDeutung(zustand, id));
          }}
        >
          {vorlage(id)?.bezeichnung ?? id}
        </button>
      ))}
    </div>
  );
}

function Abweichungen({ zustand, aufZustand }: Pick<SchnellanlageEigenschaften, "zustand" | "aufZustand">): React.JSX.Element | null {
  const liste = abweichungen(zustand);
  if (liste.length === 0) return null;
  return (
    <ul className="hinweistext schnellhinweise" aria-label="Von Hand eingetragen">
      {liste.map(({ feld, vorschlag }) => {
        const text = feld === "vorlageId" ? (vorlage(vorschlag)?.bezeichnung ?? vorschlag) : vorschlag;
        return (
          <li key={feld}>
            {FELDNAME[feld]} von Hand eingetragen und nicht geändert. Vorgeschlagen ist „{text}“.{" "}
            <button
              type="button"
              aria-label={`${FELDNAME[feld]}: Vorschlag übernehmen`}
              onClick={() => {
                aufZustand(ohneHand(zustand, feld));
              }}
            >
              Vorschlag übernehmen
            </button>
          </li>
        );
      })}
    </ul>
  );
}
