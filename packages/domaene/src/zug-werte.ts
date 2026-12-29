/**
 * Wertelisten der Züge und der eigenen Spalten (KONZEPT-S1-AUSBAU.md §3, §5).
 *
 * Eigene Datei wie `fachlage-werte.ts`: Schema, Fold, Projektion und
 * Oberfläche lesen dieselbe Liste.
 */

/**
 * Woher die Stärke eines Zuges kommt: aus der eigenen Meldung (`EIGEN`) oder
 * als Summe seiner Teileinheiten (`TEILE`). Ein offener Bereich (§3.7): Ein
 * unbekannter Wert gilt wie „nicht gesetzt" und bekommt einen Hinweis.
 */
export const STAERKE_QUELLEN = ["EIGEN", "TEILE"] as const;
export type StaerkeQuelle = (typeof STAERKE_QUELLEN)[number];

export const STAERKE_QUELLE_WORT: Readonly<Record<StaerkeQuelle, string>> = {
  EIGEN: "eigene Meldung des Zuges",
  TEILE: "Summe der Teileinheiten",
};

/** Die Arten einer eigenen Spalte; nach der Anlage fest. */
export const SPALTENARTEN = ["TEXT", "ZAHL", "JANEIN", "ZEITPUNKT"] as const;
export type Spaltenart = (typeof SPALTENARTEN)[number];

export const SPALTENART_WORT: Readonly<Record<Spaltenart, string>> = {
  TEXT: "Text",
  ZAHL: "Zahl",
  JANEIN: "Ja/Nein",
  ZEITPUNKT: "Zeitpunkt",
};

/** Was eine Zelle einer eigenen Spalte tragen kann; `null` heißt ausdrücklich leer. */
export type Spaltenwert = string | number | boolean | null;

/** Ein vollständiger ISO-Zeitpunkt mit Zeitzone, wie `zZeitpunkt` ihn verlangt. */
const ISO_MIT_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/;

/** Passt der Wert zur Art der Spalte? `null` (geleert) passt zu jeder. */
export function passtZurSpaltenart(art: string, wert: unknown): boolean {
  if (wert === null || wert === undefined) return true;
  switch (art) {
    case "ZAHL":
      return typeof wert === "number" && Number.isFinite(wert);
    case "JANEIN":
      return typeof wert === "boolean";
    case "ZEITPUNKT":
      return typeof wert === "string" && ISO_MIT_ZONE.test(wert) && !Number.isNaN(Date.parse(wert));
    default:
      return typeof wert === "string";
  }
}
