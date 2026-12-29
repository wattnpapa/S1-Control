/**
 * Qualifikation und Fahrerlaubnis einer Person als vergleichbare Werte
 * (KONZEPT-S1-AUSBAU.md §6).
 *
 * Dieselbe Qualifikation steht in den Bögen auf mehrere Arten: als Kürzel aus
 * dem THW-Vokabular („AGT“, „Spr“), ausgeschrieben („Atemschutzgeräteträger“,
 * „Sprechfunker/-in“) und bei anderen Organisationen mit dem Fahrzeug in
 * Klammern („Truppführer/-in (HLF 10)“). Zusammengeführt wird **nur, was das
 * Vokabular belegt**: Kürzel und Langname desselben Eintrags, ohne Rücksicht
 * auf Schreibung und Geschlechtsform. Alles andere bleibt ein eigener Wert mit
 * dem Text des Bogens; „Bootsführerschein“ ist nicht „Bootsführer/in“, solange
 * es niemand sagt.
 */

import { THW_FUNKTIONEN_ALLE } from "@bos/vokabulare";

import { wortliste } from "../schnellanlage/worte.js";
import type { PersonZustand } from "../zustand.js";

/** Ein vergleichbarer Wert mit dem Text, unter dem er angezeigt wird. */
export interface Merkmalwert {
  readonly wert: string;
  readonly titel: string;
}

/** „Sprechfunker/-in“, „Helfer:in“, „Beauftragte/r“ → ohne die angehängte Form. */
function ohneGeschlechtsform(text: string): string {
  return text.replace(/[/:*]\s*-?(?:innen|in|r|n)(?![\p{L}\p{N}])/giu, "");
}

/** Der Vergleichsschlüssel: Wörter ohne Schreibung, Satzzeichen und Geschlechtsform. */
export function vergleichsschluessel(text: string): string {
  return wortliste(ohneGeschlechtsform(text))
    .map((wort) => (wort.length > 5 && wort.endsWith("erin") ? wort.slice(0, -2) : wort))
    .join(" ");
}

/** Kürzel unter drei Zeichen („He“, „OB“) gelten nur in genau dieser Schreibung. */
const KURZ_AB = 3;

/** Was das Vokabular selbst mit zwei Wörtern sagt und die Bögen mit einem. */
const NEBENFORMEN: Readonly<Record<string, string>> = {
  koch: "Koch",
  koechin: "Koch",
  "koch koechin": "Koch",
  fuehrungsgehilfe: "FüGeh",
  fuehrungsgehilfin: "FüGeh",
};

const TITEL_ABWEICHEND: Readonly<Record<string, string>> = { Koch: "Koch/Köchin" };

interface Verzeichnis {
  readonly genau: ReadonlyMap<string, Merkmalwert>;
  readonly schluessel: ReadonlyMap<string, Merkmalwert>;
}

const VERZEICHNIS: Verzeichnis = (() => {
  const genau = new Map<string, Merkmalwert>();
  const schluessel = new Map<string, Merkmalwert>();
  for (const { kurz, name } of THW_FUNKTIONEN_ALLE) {
    if (genau.has(kurz)) continue;
    const eintrag = { wert: `q:${kurz}`, titel: TITEL_ABWEICHEND[kurz] ?? `${name} (${kurz})` };
    genau.set(kurz, eintrag);
    for (const form of [vergleichsschluessel(name), ...(kurz.length < KURZ_AB ? [] : [vergleichsschluessel(kurz)])]) {
      if (!schluessel.has(form)) schluessel.set(form, eintrag);
    }
  }
  for (const [form, kurz] of Object.entries(NEBENFORMEN)) {
    const eintrag = genau.get(kurz);
    if (eintrag !== undefined) schluessel.set(form, eintrag);
  }
  return { genau, schluessel };
})();

function imVokabular(text: string): Merkmalwert | undefined {
  return VERZEICHNIS.genau.get(text.trim()) ?? VERZEICHNIS.schluessel.get(vergleichsschluessel(text));
}

const KLAMMER_AM_ENDE = /^(.*\S)\s*\(([^()]*)\)\s*$/u;

/**
 * Die Werte eines Eintrags. Bei Funktionen nennt die Klammer am Ende das
 * Fahrzeug oder den Teil der Einheit und gehört nicht zur Qualifikation; bei
 * Zusatzqualifikationen („(extern)“, „(Beruf)“) gehört sie dazu. Steht in der
 * Klammer selbst ein Kürzel („Feuerwehr-Doppelmitglied (AGT)“), hat die Person
 * auch diese Qualifikation.
 */
export function qualifikationenAus(roh: string, art: "funktion" | "zusatz"): readonly Merkmalwert[] {
  const text = roh.trim();
  if (text === "") return [];
  const treffer = imVokabular(text);
  if (treffer !== undefined) return [treffer];
  const [, davor, klammer] = KLAMMER_AM_ENDE.exec(text) ?? [];
  if (davor === undefined || klammer === undefined) return [eigener(text)];
  const inKlammer = VERZEICHNIS.genau.get(klammer.trim());
  const kern = art === "funktion" ? (imVokabular(davor) ?? eigener(davor)) : eigener(text);
  return inKlammer === undefined ? [kern] : [kern, inKlammer];
}

function eigener(text: string): Merkmalwert {
  return { wert: `t:${vergleichsschluessel(text)}`, titel: text };
}

/**
 * Was eine Klasse einschließt (FeV § 6 Abs. 3, Vorbesitz § 9). Wer nach
 * „Klasse C“ fragt, will auch die Fahrer mit CE sehen.
 */
const EINSCHLUSS: Readonly<Record<string, readonly string[]>> = {
  CE: ["C", "C1E", "C1", "BE", "B", "AM", "L", "T"],
  C: ["C1", "B", "AM", "L"],
  C1E: ["C1", "BE", "B", "AM", "L"],
  C1: ["B", "AM", "L"],
  DE: ["D", "D1E", "D1", "BE", "B", "AM", "L"],
  D: ["D1", "B", "AM", "L"],
  D1E: ["D1", "BE", "B", "AM", "L"],
  D1: ["B", "AM", "L"],
  BE: ["B", "AM", "L"],
  B: ["AM", "L"],
  A: ["A2", "A1", "AM"],
  A2: ["A1", "AM"],
  A1: ["AM"],
  T: ["AM", "L"],
};

const KRAFTFAHRER = /^(?:Berufskraftfahrer|Kraftfahrer|BKF|Kf)(?:[/:*]-?in)?\s+(CE|C1E|C1|C|BE|B|DE|D1E|D1|D)$/iu;

function klasse(roh: string): string {
  return roh.trim().toUpperCase().replace(/^(?:FE|KLASSE)\s+/u, "");
}

/** Die Fahrerlaubnisklassen einer Person mit den eingeschlossenen, auch aus „Kraftfahrer/in CE“. */
export function fahrerlaubnisseDer(person: PersonZustand): readonly Merkmalwert[] {
  const klassen = new Set<string>();
  const ausFunktion = [...liste(person.funktionen?.wert), ...liste(person.zusatzqualifikationen?.wert)].flatMap((t) => {
    const treffer = KRAFTFAHRER.exec(t.trim());
    return treffer?.[1] === undefined ? [] : [treffer[1]];
  });
  for (const roh of [...liste(person.fahrerlaubnisse?.wert), ...ausFunktion]) {
    const k = klasse(roh);
    if (k === "") continue;
    klassen.add(k);
    for (const weitere of EINSCHLUSS[k] ?? []) klassen.add(weitere);
  }
  return [...klassen].map((k) => ({ wert: k, titel: `Klasse ${k}` }));
}

/** Nur die eingetragenen Klassen, ohne die eingeschlossenen — was zur Auswahl steht. */
export function eingetrageneKlassen(person: PersonZustand): readonly string[] {
  return liste(person.fahrerlaubnisse?.wert).map(klasse).filter((k) => k !== "");
}

/** Texte einer Liste; ein beschädigtes Feld liefert keine. */
export function liste(wert: unknown): readonly string[] {
  return Array.isArray(wert) ? wert.filter((t): t is string => typeof t === "string" && t.trim() !== "") : [];
}

/**
 * Liest die Qualifikationen von Personen und merkt sich jeden gelesenen Text:
 * Tausende Personen tragen dieselben wenigen Dutzend Einträge.
 */
export class Qualifikationsleser {
  readonly #gemerkt = new Map<string, readonly Merkmalwert[]>();

  der(person: PersonZustand): readonly Merkmalwert[] {
    const werte = new Map<string, Merkmalwert>();
    for (const wert of [
      ...liste(person.funktionen?.wert).flatMap((t) => this.#lies(t, "funktion")),
      ...liste(person.zusatzqualifikationen?.wert).flatMap((t) => this.#lies(t, "zusatz")),
    ]) {
      if (!werte.has(wert.wert)) werte.set(wert.wert, wert);
    }
    return [...werte.values()];
  }

  #lies(text: string, art: "funktion" | "zusatz"): readonly Merkmalwert[] {
    const schluessel = `${art}:${text}`;
    const bekannt = this.#gemerkt.get(schluessel);
    if (bekannt !== undefined) return bekannt;
    const gelesen = qualifikationenAus(text, art);
    this.#gemerkt.set(schluessel, gelesen);
    return gelesen;
  }
}
