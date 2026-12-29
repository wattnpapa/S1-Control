/** Die Werte eines Merkmals im Filterblatt: Kästchen mit Zahlen, bei Zahlenspalten Grenzen. */

import { useState } from "react";

import type { projektion } from "@s1/domaene";

import type { Filterbedingungswahl } from "../kontrakt/index.js";
import { umgeschaltet } from "./useSpaltenwahl.js";

interface BedingungEigenschaften {
  readonly bedingung: Filterbedingungswahl;
  readonly aufBedingung: (bedingung: Filterbedingungswahl) => void;
}

/** „3 Einh. · 12 Pers. vor Ort“. */
export function wertzahl(merkmal: projektion.Filtermerkmal, { einheiten, vorOrt }: projektion.Filterwert): string {
  const einh = `${String(einheiten)} Einh.`;
  return vorOrt === undefined ? einh : `${einh} · ${String(vorOrt)} ${merkmal === "fahrzeugtyp" ? "Fzg." : "Pers."} vor Ort`;
}

export function FilterwertListe({
  auswahl,
  bedingung,
  aufBedingung,
}: BedingungEigenschaften & { readonly auswahl: projektion.Filterauswahl }): React.JSX.Element {
  return (
    <ul>
      {auswahl.werte.map((w) => (
        <li key={w.wert}>
          <label>
            <input
              type="checkbox"
              checked={bedingung.werte.includes(w.wert)}
              onChange={() => {
                aufBedingung({ ...bedingung, werte: [...umgeschaltet(bedingung.werte, w.wert)] });
              }}
            />
            <span>{w.titel}</span>
            <span className="kurz">{wertzahl(auswahl.merkmal, w)}</span>
          </label>
        </li>
      ))}
    </ul>
  );
}

/** Deutsches Komma und Punkt; Unlesbares setzt keine Grenze. */
export function alsGrenze(text: string): number | undefined {
  const roh = text.trim().replace(",", ".");
  const zahl = Number(roh);
  return roh === "" || !Number.isFinite(zahl) ? undefined : zahl;
}

export function Zahlgrenzen({ bedingung, aufBedingung }: BedingungEigenschaften): React.JSX.Element {
  return (
    <div className="zahlgrenzen">
      <Grenze titel="mindestens" wert={bedingung.mindestens} aufWert={(wert) => { aufBedingung({ ...ohne(bedingung, "mindestens"), ...(wert === undefined ? {} : { mindestens: wert }) }); }} />
      <Grenze titel="höchstens" wert={bedingung.hoechstens} aufWert={(wert) => { aufBedingung({ ...ohne(bedingung, "hoechstens"), ...(wert === undefined ? {} : { hoechstens: wert }) }); }} />
    </div>
  );
}

function ohne(bedingung: Filterbedingungswahl, grenze: "mindestens" | "hoechstens"): Filterbedingungswahl {
  const { [grenze]: weg, ...rest } = bedingung;
  void weg;
  return rest;
}

interface GrenzeEigenschaften {
  readonly titel: string;
  readonly wert: number | undefined;
  readonly aufWert: (wert: number | undefined) => void;
}

function Grenze({ titel, wert, aufWert }: GrenzeEigenschaften): React.JSX.Element {
  // Der getippte Text bleibt stehen, auch solange er noch keine Zahl ist („1,“).
  const [text, setzeText] = useState(wert === undefined ? "" : String(wert).replace(".", ","));
  const gezeigt = wert === undefined && alsGrenze(text) !== undefined ? "" : text;
  return (
    <label>
      {titel}
      <input
        inputMode="decimal"
        value={gezeigt}
        onChange={(e) => {
          setzeText(e.target.value);
          aufWert(alsGrenze(e.target.value));
        }}
      />
    </label>
  );
}
