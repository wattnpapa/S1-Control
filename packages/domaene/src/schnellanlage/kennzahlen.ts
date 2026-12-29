/**
 * Die Kennzahlen des THW-Funkrufnamens (Taschenkarte im geteilten Vokabular).
 *
 * Erste Zahl: Teileinheit oder Dienststelle. Zweite Zahl: Fahrzeug oder
 * Funktion. Eine Zahl, die dort nicht steht, wird nicht gedeutet.
 */

import { TEILEINHEIT_KENNZAHL_JE_EINHEITSTYP, THW_FAHRZEUG_KENNZAHLEN, THW_TEILEINHEIT_KENNZAHLEN } from "@bos/vokabulare";

import { vorlagenAus } from "../vorlagen/index.js";
import type { EinheitVorlage } from "../vorlagen/katalog.js";
import type { Funkrufziel, Schnellhinweis } from "./typen.js";
import { wortliste } from "./worte.js";

export interface Teileinheit {
  readonly kennzahl: number;
  readonly name: string;
  /** Kurzform für die Bezeichnung, wo es keine Vorlage gibt. */
  readonly kurz: string;
  readonly vorlage?: EinheitVorlage;
  /** Kurzform, wo sie mehr sagt als die der Vorlage („B 2. TZ“). */
  readonly bezeichnung?: string;
  readonly alternativen: readonly EinheitVorlage[];
}

/**
 * Teileinheiten, die das Vokabular nur als Zahl des ersten Zugs führt:
 * Kennzahl → Kennzahl derselben Einheit im ersten TZ und ihre Bezeichnung.
 */
const WIE_IM_ERSTEN_ZUG: Readonly<Record<number, readonly [kennzahl: number, bezeichnung: string]>> = {
  23: [22, "2. B"],
  26: [21, "ZTr 2. TZ"],
  27: [22, "B 2. TZ"],
  28: [24, "FGr N 2. TZ"],
};

/** Die Kennzahl eines Zugtrupps ruft auch den ganzen Zug („ZTr / Zug / Zug-BefSt“). */
const ZUEGE_DER_KENNZAHL: Readonly<Record<number, RegExp>> = { 21: /^thw-tz(-|$)/, 26: /^thw-tz(-|$)/, 16: /^thw-fz-fk-/, 61: /^thw-fz-log$/ };

/** Zahlbereiche der Taschenkarte, die das Vokabular nur im Kommentar nennt: THW-Führungsstellen. */
function istFuehrungsstelle(kennzahl: number): boolean {
  return (kennzahl >= 10 && kennzahl <= 15) || (kennzahl >= 94 && kennzahl <= 99);
}

function einheitenDer(kennzahl: number): readonly EinheitVorlage[] {
  const gesucht = WIE_IM_ERSTEN_ZUG[kennzahl]?.[0] ?? kennzahl;
  // Reihenfolge des Vokabulars: Die Grundform (B, FGr Log-MW) steht vor ihrer Abwandlung (B (ASH), Trupps).
  return vorlagenAus("THW_STAN").filter(
    (eintrag) => eintrag.einheitstyp !== undefined && TEILEINHEIT_KENNZAHL_JE_EINHEITSTYP[eintrag.einheitstyp] === gesucht,
  );
}

/** Die Teileinheit zur ersten Kennzahl; `undefined`, wenn die Taschenkarte sie nicht kennt. */
export function teileinheitZu(kennzahl: number): Teileinheit | undefined {
  const eintrag = THW_TEILEINHEIT_KENNZAHLEN.find((zeile) => zeile.kennzahl === kennzahl);
  if (eintrag === undefined) {
    return istFuehrungsstelle(kennzahl) ? { kennzahl, name: "THW-Führungsstelle", kurz: "THW-FüSt", alternativen: [] } : undefined;
  }
  const [vorlage, ...weitere] = einheitenDer(kennzahl);
  const muster = ZUEGE_DER_KENNZAHL[kennzahl];
  const zuege = muster === undefined ? [] : vorlagenAus("THW_STAN").filter((zug) => muster.test(zug.id));
  const bezeichnung = WIE_IM_ERSTEN_ZUG[kennzahl]?.[1];
  return {
    kennzahl,
    name: eintrag.name,
    kurz: eintrag.kurz,
    ...(vorlage === undefined ? {} : { vorlage }),
    ...(bezeichnung === undefined ? {} : { bezeichnung }),
    alternativen: [...weitere, ...zuege],
  };
}

const eins = (text: string): string => wortliste(text).join("");

/** Das Fahrzeug, das die StAN der Vorlage unter dieser Kennzahl führt. */
function stanFahrzeug(vorlage: EinheitVorlage | undefined, kennzahl: number): string | undefined {
  return vorlage?.fahrzeuge.find((fahrzeug) => fahrzeug.kennzahlen?.includes(kennzahl) === true)?.typ;
}

export interface Ziellesung {
  readonly ziel?: Funkrufziel;
  readonly hinweise: readonly Schnellhinweis[];
}

/** Ab hier benennt die zweite Kennzahl eine Funktion und kein Fahrzeug. */
const ERSTE_PERSONENKENNZAHL = 91;

/** Die Teileinheiten des FZ FK; nur sie führen die Fahrzeuge 11 bis 17. */
const FUEHRUNG_KOMMUNIKATION: ReadonlySet<number> = new Set([16, 17, 18, 19]);

function nurFuehrungKommunikation(hinweis: string | undefined): boolean {
  return hinweis !== undefined && /^nur (FZ FK|FGr K)/.test(hinweis);
}

/**
 * Was die zweite Kennzahl benennt.
 *
 * Sagt die StAN der Teileinheit es genauer („LKW Kipper“ zu „LKW“), gilt ihre
 * Kurzform. Sagt sie etwas anderes („FüKW“ zu 10, laut Taschenkarte MTW),
 * bleibt die Taschenkarte, und die Auskunft nennt beides.
 */
export function zielZu(kennzahl: number, { kennzahl: erste, vorlage }: Teileinheit): Ziellesung {
  const eintrag = THW_FAHRZEUG_KENNZAHLEN.find((zeile) => zeile.kennzahl === kennzahl);
  if (eintrag === undefined) {
    return { hinweise: [{ art: "UNGUELTIG", text: `Die zweite Kennzahl ${String(kennzahl)} ist beim THW nicht belegt. Den Funkrufnamen bitte prüfen.` }] };
  }
  if (kennzahl >= ERSTE_PERSONENKENNZAHL) return { ziel: { art: "PERSON", kennzahl, kurz: eintrag.kurz, name: eintrag.name }, hinweise: [] };
  if (nurFuehrungKommunikation(eintrag.hinweis) && !FUEHRUNG_KOMMUNIKATION.has(erste)) {
    const text = `Die ${String(kennzahl)} (${eintrag.kurz}) führt laut Taschenkarte nur der Fachzug Führung/Kommunikation. Den Funkrufnamen bitte prüfen.`;
    return { ziel: { art: "FAHRZEUG", kennzahl, kurz: eintrag.kurz, name: eintrag.name }, hinweise: [{ art: "AUSKUNFT", text }] };
  }
  const stan = stanFahrzeug(vorlage, kennzahl);
  const genauer = stan !== undefined && eins(stan).includes(eins(eintrag.kurz));
  const ziel: Funkrufziel = { art: "FAHRZEUG", kennzahl, kurz: genauer ? stan : eintrag.kurz, name: eintrag.name };
  if (stan === undefined || genauer) return { ziel, hinweise: [] };
  return {
    ziel,
    hinweise: [{ art: "MEHRDEUTIG", text: `Die ${String(kennzahl)} steht für „${eintrag.kurz}“; die StAN führt bei ${vorlage?.bezeichnung ?? ""} hier „${stan}“. Den Fahrzeugtyp bitte prüfen.` }],
  };
}
