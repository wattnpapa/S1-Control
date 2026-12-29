/**
 * Die Schrittbauer der eigenen Spalten (KONZEPT-S1-AUSBAU.md §5). Dieselben
 * Bauer benutzen die Oberfläche und das Demo-Drehbuch (CLAUDE.md).
 */

import { passtZurSpaltenart, type Spaltenart, type Spaltenwert } from "@s1/domaene";

import type { Entwurf } from "./index.js";

/** Die Art steht nur hier: Nach der Anlage ist sie fest. */
export function spalteAnlegen(spalteId: string, name: string, art: Spaltenart, reihenfolge: number): Entwurf {
  return { typ: "SpalteAngelegt", nutzlast: { spalteId, name: name.trim(), art, reihenfolge } };
}

export function spalteAendern(
  spalteId: string,
  feld: "name" | "reihenfolge",
  wechsel: { readonly vorher: string | number; readonly neu: string | number },
): Entwurf {
  const neu = typeof wechsel.neu === "string" ? wechsel.neu.trim() : wechsel.neu;
  return { typ: "SpalteGeaendert", nutzlast: { spalteId, feld }, vorher: wechsel.vorher, neu };
}

/** Blendet die Spalte für alle Arbeitsplätze aus; die Werte bleiben. */
export function spalteAusblenden(spalteId: string): Entwurf {
  return { typ: "SpalteEntfernt", nutzlast: { spalteId }, vorher: null, neu: true };
}

export function spalteEinblenden(spalteId: string): Entwurf {
  return { typ: "SpalteWiederhergestellt", nutzlast: { spalteId }, vorher: true, neu: false };
}

export function spaltenwertSetzen(
  einheitId: string,
  spalteId: string,
  wechsel: { readonly vorher: Spaltenwert; readonly neu: Spaltenwert },
): Entwurf {
  return { typ: "SpaltenwertGesetzt", nutzlast: { einheitId, spalteId }, vorher: wechsel.vorher, neu: wechsel.neu };
}

const JA = new Set(["ja", "j", "x", "1", "wahr"]);
const NEIN = new Set(["nein", "n", "0", "falsch"]);

/**
 * Eine Eingabe in den Wert der Spaltenart; leer wird `null` („ausdrücklich
 * leer"), `undefined` heißt: passt nicht zur Art. Ein Zeitpunkt kommt schon
 * als ISO-Zeit aus dem Zeitfeld.
 */
export function spaltenwertAus(art: Spaltenart, eingabe: string): Spaltenwert | undefined {
  const text = eingabe.trim();
  if (text === "") return null;
  if (art === "ZAHL") {
    // „1,5" und „1.5" gelten; Tausenderpunkte nicht: „1.500" heißt hier
    // eintausendfünfhundert, gelesen würde anderthalb.
    if (!/^-?\d+(,\d+|\.\d{1,2})?$/.test(text)) return undefined;
    // Jenseits davon rechnet JavaScript ungenau, und „1e+21" liest niemand als Zahl.
    const zahl = Number(text.replace(",", "."));
    return Math.abs(zahl) <= Number.MAX_SAFE_INTEGER ? zahl : undefined;
  }
  if (art === "JANEIN") {
    const klein = text.toLocaleLowerCase("de-DE");
    return JA.has(klein) ? true : NEIN.has(klein) ? false : undefined;
  }
  return passtZurSpaltenart(art, text) ? text : undefined;
}
