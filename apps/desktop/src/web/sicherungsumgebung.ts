/**
 * Die Sicherung der Web-Schale aus der Umgebung (KONZEPT-S1-AUSBAU.md §7).
 *
 * Ziel und Takt stehen beim Dienst und nicht im Browser: Das Ziel ist ein
 * Ordner auf dem Server. Ein unklarer Wert ist wie beim Zugang ein
 * Startfehler — wer sich auf eine Sicherung verlässt, soll beim Start
 * erfahren, dass sie nicht läuft, und nicht erst, wenn er sie braucht.
 */

import {
  SICHERUNG_ANZAHL_MAX,
  SICHERUNG_ANZAHL_VORGABE,
  SICHERUNG_TAKT_MAX,
  SICHERUNG_TAKT_MIN,
  SICHERUNG_TAKT_VORGABE,
} from "../kontrakt/index.js";
import type { Sicherungsvorgabe } from "../main/sicherungsweg.js";

const ZUSAETZE = ["S1_SICHERUNG_TAKT_MIN", "S1_SICHERUNG_ANZAHL", "S1_SICHERUNG_EXCEL"] as const;

function ganzeZahl(umgebung: NodeJS.ProcessEnv, name: string, g: { readonly vorgabe: number; readonly von: number; readonly bis: number }): number {
  const text = umgebung[name]?.trim() || String(g.vorgabe);
  const zahl = Number(text);
  if (!Number.isInteger(zahl) || zahl < g.von || zahl > g.bis) {
    throw new Error(`${name} ist „${text}“: erlaubt sind ganze Zahlen von ${String(g.von)} bis ${String(g.bis)}.`);
  }
  return zahl;
}

function schalter(umgebung: NodeJS.ProcessEnv, name: string): boolean {
  const text = umgebung[name]?.trim() || "0";
  if (text !== "0" && text !== "1") throw new Error(`${name} ist „${text}“: erlaubt sind „1“ und „0“.`);
  return text === "1";
}

/** Liest die Vorgabe; ohne `S1_SICHERUNG_ZIEL` ist die Sicherung aus. */
export function liesSicherungsumgebung(umgebung: NodeJS.ProcessEnv): Sicherungsvorgabe {
  const ziel = umgebung["S1_SICHERUNG_ZIEL"]?.trim() ?? "";
  if (ziel === "") {
    const verwaist = ZUSAETZE.find((name) => (umgebung[name]?.trim() ?? "") !== "");
    if (verwaist !== undefined) throw new Error(`${verwaist} ist gesetzt, aber S1_SICHERUNG_ZIEL fehlt: Es würde nichts gesichert.`);
    return {};
  }
  return {
    einstellung: {
      an: true,
      ziel,
      taktMinuten: ganzeZahl(umgebung, "S1_SICHERUNG_TAKT_MIN", { vorgabe: SICHERUNG_TAKT_VORGABE, von: SICHERUNG_TAKT_MIN, bis: SICHERUNG_TAKT_MAX }),
      aufbewahren: ganzeZahl(umgebung, "S1_SICHERUNG_ANZAHL", { vorgabe: SICHERUNG_ANZAHL_VORGABE, von: 1, bis: SICHERUNG_ANZAHL_MAX }),
      excel: schalter(umgebung, "S1_SICHERUNG_EXCEL"),
    },
  };
}
