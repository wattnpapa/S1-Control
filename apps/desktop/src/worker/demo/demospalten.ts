/**
 * Demo-Einsatz: zwei eigene Spalten (KONZEPT-S1-AUSBAU.md §5) — eine Zahl mit
 * Summe und ein Ja/Nein. Einige Zellen bleiben leer: Sie sind die Arbeit, die
 * S1 beim Öffnen vorfindet.
 */

import type { Spaltenwert } from "@s1/domaene";

import { spalteAendern, spalteAnlegen, spalteAusblenden, spalteEinblenden, spaltenwertSetzen } from "../../kontrakt/spaltenschritte.js";
import { EH } from "./demoeinheiten.js";
import { STELLE, schrittAls, type Demoschritt, type Entwurfsbauer, type Schrittentwurf } from "./drehbuch.js";

export const SPALTE_SANDSAECKE = "demo-sp-sandsaecke";
export const SPALTE_BELEHRUNG = "demo-sp-belehrung";

const s1 = (minute: number, entwurf: Schrittentwurf): Demoschritt => schrittAls(STELLE.s1, minute, entwurf);

function wert(einheitId: string, spalteId: string, neu: Spaltenwert): Entwurfsbauer {
  return (zustand) => spaltenwertSetzen(einheitId, spalteId, { vorher: zustand.einheiten[einheitId]?.spaltenwerte?.[spalteId]?.wert ?? null, neu });
}

export function spaltenschritte(): Demoschritt[] {
  const saecke = (minute: number, einheitId: string, zahl: number): Demoschritt => s1(minute, wert(einheitId, SPALTE_SANDSAECKE, zahl));
  const belehrt = (minute: number, einheitId: string, ja: boolean): Demoschritt => s1(minute, wert(einheitId, SPALTE_BELEHRUNG, ja));
  return [
    s1(72, spalteAnlegen(SPALTE_BELEHRUNG, "Belehrung", "JANEIN", 2)),
    s1(73, spalteAendern(SPALTE_BELEHRUNG, "name", { vorher: "Belehrung", neu: "Deich-Belehrung" })),
    belehrt(74, EH.bOl.id, true),
    belehrt(74, EH.bNh.id, true),
    belehrt(75, EH.rOl.id, false),
    belehrt(150, EH.bVa.id, true),
    belehrt(210, EH.rOl.id, true),
    belehrt(565, EH.bWe.id, false),
    s1(240, spalteAnlegen(SPALTE_SANDSAECKE, "Sandsäcke verbaut", "ZAHL", 1)),
    saecke(245, EH.bOl.id, 900),
    saecke(246, EH.bNh.id, 650),
    saecke(247, EH.bVa.id, 1100),
    saecke(480, EH.bOl.id, 2100),
    saecke(482, EH.bNh.id, 1750),
    // Nachts ausgeblendet, weil die Tabelle zu breit war; zur Ablösung wieder gebraucht. Die Werte sind noch da.
    s1(500, spalteAusblenden(SPALTE_BELEHRUNG)),
    s1(561, spalteEinblenden(SPALTE_BELEHRUNG)),
  ];
}
