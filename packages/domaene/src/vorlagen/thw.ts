/**
 * THW-Vorlagen, aus dem geteilten Vokabular gebaut (KONZEPT-S1-AUSBAU.md §4).
 *
 * Quelle ist allein `@bos/vokabulare` (StAN Stand 01.07.2026): die
 * Einheitstypen, ihre Sollplaetze und ihre Fahrzeuge — dieselben Tabellen, mit
 * denen der Erfassungsbogen vorbelegt. Gebaut wird beim Laden und nicht in
 * eine Kopie erzeugt: Ein neuer Pin des Vokabulars wirkt damit sofort, und
 * zwei Staende derselben StAN kann es nicht geben. Bis M1.4 standen hier die
 * Zahlen einer PDF-Auslese; sie waren bei der Bergungsgruppe und bei der
 * Log-MW falsch und trugen Textreste als Fahrzeuge.
 *
 * **Sollstaerke** ist die Summe der Sollplaetze. Wo das Vokabular keine fuehrt
 * (SEEBA, SEEWA, SEElift, Sys BR500), steht keine — geraten wird nicht.
 *
 * **Zuege** (`ZUEGE`) sind Zusammensetzungen dieser Einheiten. Ihre Staerke und
 * ihre Fahrzeuge folgen aus den Teilen; eine eigene Zahl haben sie nicht.
 */

import { StaerkeRolle } from "@bos/eeb-format";
import {
  THW_EINHEITSTYPEN,
  THW_FAHRZEUGTYPEN,
  THW_STAN_FAHRZEUGE,
  THW_STAN_PERSONAL,
  type StanFahrzeug,
  type VokabularEintrag,
} from "@bos/vokabulare";

import { ebeneAusEinheitstyp } from "../eeb/ebene.js";
import type { Staerke, TaktischeEbene } from "../ereignis.js";
import { normalisiereText } from "../zeichen/text.js";
import type { EinheitVorlage, Vorlagenfahrzeug } from "./katalog.js";
import { summiereStaerken } from "./staerkesumme.js";

/** Der Stand der StAN, aus der das Vokabular gebaut ist. */
const KATALOG_VERSION = "2026-07-01";

/**
 * Der OV-Stab: Die StAN OV liegt dem Vokabular nicht vor, die Anzahl je Amt
 * ist dort gesetzt und nicht belegt. Die Maske nennt die Zahl deshalb
 * „Annahme“.
 */
const EINHEITSTYP_OV_STAB = 46;

/** `thw-fgr-ol-a` aus „FGr Öl (A)“. Die Kennung steht in Akten; ein Test haelt die ganze Liste fest. */
function kennung(kurz: string): string {
  return `thw-${normalisiereText(kurz).replaceAll(" ", "-")}`;
}

function sollstaerke(einheitstyp: number): Staerke | undefined {
  const plaetze = THW_STAN_PERSONAL[einheitstyp];
  if (plaetze === undefined) return undefined;
  const zahl = (rolle: StaerkeRolle): number =>
    plaetze.filter((platz) => platz.staerkeRolle === rolle).reduce((summe, platz) => summe + platz.anzahl, 0);
  return {
    fuehrer: zahl(StaerkeRolle.FUEHRER),
    unterfuehrer: zahl(StaerkeRolle.UNTERFUEHRER),
    mannschaft: zahl(StaerkeRolle.MANNSCHAFT),
  };
}

function fahrzeug(vorgabe: StanFahrzeug): Vorlagenfahrzeug {
  const { code, freitext } = vorgabe.typ;
  const typ = THW_FAHRZEUGTYPEN.find((eintrag) => eintrag.code === code)?.kurz ?? freitext ?? "Fahrzeug";
  return { typ, anzahl: vorgabe.anzahl, ...(vorgabe.kennzahlen === undefined ? {} : { kennzahlen: vorgabe.kennzahlen }) };
}

function einheitsvorlage(eintrag: VokabularEintrag): EinheitVorlage {
  const soll = sollstaerke(eintrag.code);
  return {
    id: kennung(eintrag.kurz),
    katalog: "THW_STAN",
    katalogVersion: KATALOG_VERSION,
    organisation: "THW",
    bezeichnung: eintrag.kurz,
    lang: eintrag.name,
    ebene: ebeneAusEinheitstyp(eintrag.name) as TaktischeEbene,
    ...(soll === undefined ? {} : { sollStaerke: soll }),
    ...(eintrag.code === EINHEITSTYP_OV_STAB ? { sollStaerkeAnnahme: true } : {}),
    fahrzeuge: (THW_STAN_FAHRZEUGE[eintrag.code] ?? []).map(fahrzeug),
    einheitstyp: eintrag.code,
  };
}

const EINHEITEN: readonly EinheitVorlage[] = THW_EINHEITSTYPEN.map(einheitsvorlage);

/** Die Zuege: Kurzform, Langname und die Kurzformen ihrer Teile in der Reihenfolge der Gliederung. */
const ZUEGE: readonly (readonly [kurz: string, lang: string, teile: readonly string[]])[] = [
  // Der Grundbestand ohne Fachgruppe: fuer den Zug, dessen Fachgruppe noch niemand genannt hat.
  ["TZ", "Technischer Zug, Fachgruppe offen", ["ZTr TZ", "B"]],
  ["TZ-N", "Technischer Zug mit FGr Notversorgung und Notinstandsetzung", ["ZTr TZ", "B", "FGr N"]],
  ["TZ-R (A)", "Technischer Zug mit FGr Räumen (A)", ["ZTr TZ", "B", "FGr R (A)"]],
  ["TZ-R (B)", "Technischer Zug mit FGr Räumen (B)", ["ZTr TZ", "B", "FGr R (B)"]],
  ["TZ-R (C)", "Technischer Zug mit FGr Räumen (C)", ["ZTr TZ", "B", "FGr R (C)"]],
  ["TZ-SB (A)", "Technischer Zug mit FGr Schwere Bergung (A)", ["ZTr TZ", "B", "FGr SB (A)"]],
  ["TZ-SB (B)", "Technischer Zug mit FGr Schwere Bergung (B)", ["ZTr TZ", "B", "FGr SB (B)"]],
  ["FZ FK (A)", "Fachzug Führung/Kommunikation (A)", ["ZTr FZ FK", "FGr F", "FGr K (A)", "Stab"]],
  ["FZ FK (B)", "Fachzug Führung/Kommunikation (B)", ["ZTr FZ FK", "FGr F", "FGr K (B)", "Stab"]],
  ["FZ Log", "Fachzug Logistik", ["ZTr FZ Log", "FGr Log-MW", "FGr Log-V", "Tr Log-TS"]],
];

function zugvorlage([kurz, lang, teile]: (typeof ZUEGE)[number]): EinheitVorlage {
  const vorlagen = teile.map((teil) => {
    const gefunden = EINHEITEN.find((einheit) => einheit.bezeichnung === teil);
    // Ein Teil, den ein neuer Pin umbenennt, darf nicht still aus der Summe fallen.
    if (gefunden === undefined) throw new Error(`Zugvorlage ${kurz}: Das Vokabular kennt „${teil}“ nicht.`);
    return gefunden;
  });
  return {
    id: kennung(kurz),
    katalog: "THW_STAN",
    katalogVersion: KATALOG_VERSION,
    organisation: "THW",
    bezeichnung: kurz,
    lang,
    ebene: "ZUG",
    sollStaerke: summiereStaerken(vorlagen.map((teil) => teil.sollStaerke)),
    fahrzeuge: vorlagen.flatMap((teil) => teil.fahrzeuge),
    teile: vorlagen.map((teil) => teil.id),
  };
}

/** Die Zuege zuerst — wer die Liste ohne Suche oeffnet, sieht das Groesste oben —, dann die Einheiten der StAN. */
export const THW_VORLAGEN: readonly EinheitVorlage[] = [...ZUEGE.map(zugvorlage), ...EINHEITEN];
