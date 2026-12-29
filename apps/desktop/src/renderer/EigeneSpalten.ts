/**
 * Die eigenen Spalten des Einsatzes in der Einheitentabelle
 * (KONZEPT-S1-AUSBAU.md §5).
 *
 * Die Projektion liefert Spalten (`eigeneSpalten`) und Werte (`eigeneWerte`)
 * getrennt von den festen Spalten der Excel. Hier werden beide in die Form
 * gebracht, die Tabelle, Zelle und Zellbearbeitung schon kennen: eine
 * `Spalte` mit Schreibweg und eine Zelle in `zeile.zellen`. So gelten Sperre,
 * Vorwert-Prüfung und Tastatur des Bestands ohne eine zweite Fassung.
 */

import { SPALTENART_WORT, type EigeneSpalte, type Spalte, type Spaltenart, type Tabellenzeile, type Zelle } from "@s1/domaene";

/** Trennt eigene Schlüssel von denen der festen Spalten: Eine Spalten-Id ist frei. */
const PRAEFIX = "eigen:";

/** Wie die Zelle eingibt und ausrichtet; Ja/Nein hat eine eigene Eingabe (`JaNeinZelle.tsx`). */
const ZELLART: Readonly<Record<Spaltenart, Spalte["art"]>> = {
  TEXT: "text",
  ZAHL: "zahl",
  JANEIN: "text",
  ZEITPUNKT: "zeitpunkt",
};

function schluessel(spalteId: string): string {
  return `${PRAEFIX}${spalteId}`;
}

/** Die eigenen Spalten als Spalten der Tabelle, in ihrer Reihenfolge. */
export function anzeigespalten(eigene: readonly EigeneSpalte[]): readonly Spalte[] {
  return eigene.map(({ spalteId, name, art }) => ({
    schluessel: schluessel(spalteId),
    kopf: name,
    excel: "—",
    gruppe: "EIGENE",
    art: ZELLART[art],
    schreibt: { art: "spaltenwert", spalteId, spaltenart: art },
    feldpfad: `spaltenwerte/${spalteId}`,
  }));
}

function eigeneZelle(spalte: EigeneSpalte, zeile: Tabellenzeile): Zelle {
  const wert = zeile.eigeneWerte?.[spalte.spalteId];
  if (wert === undefined) return { text: "", wert: null, umstritten: false };
  return {
    text: wert.text,
    wert: wert.wert,
    umstritten: wert.umstritten || !wert.passt,
    ...(wert.passt ? {} : { hinweistext: `„${wert.text}“ passt nicht zur Art „${SPALTENART_WORT[spalte.art]}“ dieser Spalte und zählt nicht in Summen. Bitte neu eintragen oder leeren.` }),
    ...(wert.wanduhr === undefined ? {} : { wanduhr: wert.wanduhr }),
  };
}

/** Stellt die eigenen Werte neben die Zellen der festen Spalten. */
export function mitEigenenZellen(zeilen: readonly Tabellenzeile[], eigene: readonly EigeneSpalte[]): readonly Tabellenzeile[] {
  if (eigene.length === 0) return zeilen;
  return zeilen.map((zeile) => ({
    ...zeile,
    zellen: { ...zeile.zellen, ...Object.fromEntries(eigene.map((spalte) => [schluessel(spalte.spalteId), eigeneZelle(spalte, zeile)])) },
  }));
}

/** Die Art einer eigenen Spalte; `undefined` bei den festen. */
export function eigeneArt(spalte: Spalte): Spaltenart | undefined {
  return spalte.schreibt?.art === "spaltenwert" ? spalte.schreibt.spaltenart : undefined;
}

/** Die Id einer eigenen Zahlspalte — nur sie hat eine Summe. */
export function summierteSpalte(spalte: Spalte): string | undefined {
  return spalte.schreibt?.art === "spaltenwert" && spalte.schreibt.spaltenart === "ZAHL" ? spalte.schreibt.spalteId : undefined;
}
