/**
 * Die eigenen Spalten des Einsatzes in der Auswertung
 * (KONZEPT-S1-AUSBAU.md §5).
 *
 * Sie stehen hinter den festen Spalten: Wer die Auswertung nach
 * Spaltenbuchstaben weiterverarbeitet, findet dort alles, wo es war.
 *
 * **Mit Typ und nicht als Text.** Eine Zahl wird Zahl, Ja/Nein ein Wort und
 * ein Zeitpunkt eine Zeit, die Excel sortiert und verrechnet. Für die Zeit
 * braucht die Mappe ein Zahlenformat und damit `styles.xml`; die Datei kommt
 * nur dazu, wenn es eine Zeitspalte gibt. Eine leere Zelle bleibt leer — bei
 * einer Zahl wäre die Null eine Meldung, die niemand gemacht hat.
 */

import { anzeigezoneWandzeit, projektion, type EigeneSpalte, type Zustand } from "@s1/domaene";

import { textEintrag } from "./zip.js";

/** Ein Zeitpunkt als Serienzahl von Excel, mit dem Format aus {@link STILE}. */
export interface Zeitwert {
  readonly serie: number;
}

export type Zellwert = string | number | Zeitwert;

/** Der Stilindex der Zeitzellen in `cellXfs`. */
export const ZEITSTIL = 1;

const TAG_MS = 86_400_000;

/**
 * Tage seit dem 30.12.1899 in der **Ortszeit der Anzeige**. Excel kennt keine
 * Zeitzone: In der Zelle soll stehen, was am Bildschirm steht.
 */
export function zeitwert(zeitpunkt: string): Zeitwert | undefined {
  const w = anzeigezoneWandzeit(new Date(zeitpunkt));
  if (w === undefined) return undefined;
  return { serie: (Date.UTC(w.jahr, w.monat - 1, w.tag, w.stunde, w.minute) - Date.UTC(1899, 11, 30)) / TAG_MS };
}

/** Die sichtbaren eigenen Spalten; keine, wenn die Ausgabe auf andere Gruppen beschränkt ist. */
export function eigeneAusgabespalten(zustand: Zustand, gruppen: readonly projektion.Spaltengruppe[] | undefined): readonly EigeneSpalte[] {
  return gruppen === undefined || gruppen.includes("EIGENE") ? projektion.eigeneSpalten(zustand) : [];
}

/** Der Wert einer Zelle mit seinem Typ; was nicht zur Art passt, steht als Text da. */
export function eigenerWert(spalte: EigeneSpalte, zeile: projektion.Tabellenzeile, saeubere: (text: string) => string): Zellwert {
  const zelle = zeile.eigeneWerte?.[spalte.spalteId];
  if (zelle === undefined) return "";
  if (spalte.art === "ZAHL" && typeof zelle.wert === "number") return zelle.wert;
  if (spalte.art === "ZEITPUNKT" && zelle.passt && typeof zelle.wert === "string") return zeitwert(zelle.wert) ?? saeubere(zelle.text);
  return saeubere(zelle.text);
}

const STILE = [
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
  '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
  '<numFmts count="1"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy\\ hh:mm"/></numFmts>',
  '<fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts>',
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>',
  "<borders count=\"1\"><border><left/><right/><top/><bottom/><diagonal/></border></borders>",
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>',
  '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>',
  "</styleSheet>",
].join("");

const STILTYP = '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>';
const STILVERWEIS = '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>';

export interface Stilteile {
  readonly inhaltstypen: string;
  readonly mappenverweise: string;
  readonly eintraege: readonly ReturnType<typeof textEintrag>[];
}

/** Hängt `styles.xml` an die beiden Verzeichnisse der Mappe — nur, wenn eine Zeitspalte sie braucht. */
export function mitStilen(inhaltstypen: string, mappenverweise: string, spalten: readonly EigeneSpalte[]): Stilteile {
  if (!spalten.some((spalte) => spalte.art === "ZEITPUNKT")) return { inhaltstypen, mappenverweise, eintraege: [] };
  return {
    inhaltstypen: inhaltstypen.replace("</Types>", `${STILTYP}</Types>`),
    mappenverweise: mappenverweise.replace("</Relationships>", `${STILVERWEIS}</Relationships>`),
    eintraege: [textEintrag("xl/styles.xml", STILE)],
  };
}
