/**
 * Was die Zellen „Stärke“ und „Gesamt“ zeigen (S1-Ausbau §3).
 *
 * Eine Stärke, die nicht selbst zählt, steht in Klammern; der Tooltip sagt,
 * wo die Köpfe zählen. Die Zahl im Zustand und beim Bearbeiten bleibt die
 * gemeldete, ohne Klammern.
 */

import { projektion, type Spalte, type Staerke, type Tabellenzeile } from "@s1/domaene";

export function staerkezahlen(s: Staerke): string {
  return `${String(s.fuehrer)}/${String(s.unterfuehrer)}/${String(s.mannschaft)}`;
}

export function koepfe(s: Staerke): number {
  return s.fuehrer + s.unterfuehrer + s.mannschaft;
}

/** Zählt die Zeile nicht selbst? Zeilen ohne die Angabe zählen. */
export function zaehltNicht(zeile: Tabellenzeile): boolean {
  return zeile.staerkeZaehlt === false;
}

/** Wo die Köpfe zählen — der Tooltip zur Klammer. */
export function klammergrund(zeile: Tabellenzeile): string {
  if ((zeile.teileinheitIds ?? []).length > 0 && zeile.wirksameStaerkeQuelle === "TEILE") {
    return "Zählt nicht selbst: Es zählt die Summe der Teileinheiten.";
  }
  return zeile.uebergeordnet === undefined
    ? "Zählt nicht selbst: Die Stärke zählt beim Zug."
    : `Zählt nicht selbst: Die Stärke ist in der Meldung von „${zeile.uebergeordnet.name}“ enthalten oder zählt dort.`;
}

function betrifft(zeile: Tabellenzeile, spalte: Spalte): boolean {
  return zaehltNicht(zeile) && (spalte.schluessel === "staerke" || spalte.schluessel === "gesamt");
}

export function zelltext(zeile: Tabellenzeile, spalte: Spalte, text: string): string {
  if (!betrifft(zeile, spalte)) return text;
  return spalte.schluessel === "gesamt" ? `(${String(koepfe(projektion.gemeldeteStaerkeDerZeile(zeile)))})` : `(${text})`;
}

export function zelltitel(zeile: Tabellenzeile, spalte: Spalte): string | undefined {
  return betrifft(zeile, spalte) ? klammergrund(zeile) : undefined;
}
