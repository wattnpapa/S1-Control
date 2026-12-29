/**
 * Der Text in Wörtern, mit ihrer Stelle im Original.
 *
 * Verglichen wird ohne Groß- und Kleinschreibung, Klammern, Bindestriche und
 * Umlautschreibweise („FGr Öl (A)“, „fgr oel a“). Der Ort dagegen soll so
 * übernommen werden, wie er getippt wurde — dafür die Stellen.
 */

export interface Wort {
  readonly text: string;
  readonly beginn: number;
  readonly ende: number;
}

function gefaltet(text: string): string {
  return text
    .toLocaleLowerCase("de")
    .replaceAll("ä", "ae")
    .replaceAll("ö", "oe")
    .replaceAll("ü", "ue")
    .replaceAll("ß", "ss");
}

/** Buchstaben samt nachgestellter Akzentzeichen: macOS liefert Umlaute zerlegt. */
const WORT = /[\p{L}\p{M}\p{N}]+/gu;

export function wortstellen(text: string): readonly Wort[] {
  return [...text.matchAll(WORT)].map((treffer) => ({
    text: gefaltet(treffer[0].normalize("NFC")),
    beginn: treffer.index,
    ende: treffer.index + treffer[0].length,
  }));
}

/** Die Wörter ohne Stelle. */
export function wortliste(text: string): readonly string[] {
  return wortstellen(text).map((wort) => wort.text);
}

/** Beginnt die Wortfolge mit `anfang`? */
export function beginntMit(worte: readonly string[], anfang: readonly string[]): boolean {
  return anfang.length > 0 && anfang.length <= worte.length && anfang.every((wort, stelle) => wort === worte[stelle]);
}
