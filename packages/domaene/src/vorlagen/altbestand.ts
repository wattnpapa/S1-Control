/**
 * Kennungen, die der Katalog nicht mehr fuehrt, Akten aber noch tragen.
 *
 * Bis zum Umbau auf das geteilte Vokabular stammten die THW-Vorlagen aus einer
 * PDF-Auslese; ihre Kennungen waren aus den ausgelesenen Titeln gebildet. Die
 * meisten sind gleich geblieben. Fuer die uebrigen steht hier, worauf sie
 * jetzt zeigen — eine `vorlageId` in einer Akte wird nie umgeschrieben, sie
 * muss sich also auf Dauer aufloesen lassen.
 */

import type { EinheitVorlage } from "./katalog.js";

/** Alte Kennung → heutige Vorlage. */
export const VORLAGE_ERSETZT_DURCH: Readonly<Record<string, string>> = {
  "thw-erganzungsausstattung": "thw-ov-stab", // Titelrest der StAN OV (00-01)
  "thw-die-seewa-ist-gebietsma-ig-bundesweit-in-3-module-mit-jeweils-einer-fachgruppe-als": "thw-seewa",
  "thw-3-1-seelift": "thw-seelift",
  "thw-tr-ts": "thw-tr-log-ts",
};

/**
 * Vorlagen ohne Nachfolger. Sie loesen auf, werden aber nicht mehr angeboten:
 * Der eine Eintrag stammt aus der Vorbemerkung der StAN und beschrieb ein
 * Fahrzeug, keine Einheit.
 */
export const ABGELOESTE_VORLAGEN: readonly EinheitVorlage[] = [
  {
    id: "thw-lastkraftwagen-1-5-t-nutzlast-mit-ladekran-780-knm",
    katalog: "THW_STAN",
    katalogVersion: "2026-07-01",
    organisation: "THW",
    bezeichnung: "LKW Lkr",
    lang: "Lastkraftwagen mit Ladekran",
    ebene: "UNBESTIMMT",
    fahrzeuge: [{ typ: "LKW Lkr", anzahl: 1 }],
  },
];
