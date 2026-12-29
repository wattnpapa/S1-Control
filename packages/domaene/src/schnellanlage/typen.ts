/** Was die Schnellanlage aus einem Text macht: ein Vorschlag, nie eine Anlage. */

import type { Organisation } from "../ereignis.js";

/**
 * `NICHT_ERKANNT` ein Teil des Textes, den niemand zuordnen konnte;
 * `MEHRDEUTIG` mehrere Deutungen, die Auswahl bleibt beim Bediener;
 * `UNGUELTIG` eine Kennzahl, die es nicht gibt;
 * `AUSKUNFT` was der Bediener wissen sollte, ohne dass etwas fehlt.
 */
export type Schnellhinweisart = "NICHT_ERKANNT" | "MEHRDEUTIG" | "UNGUELTIG" | "AUSKUNFT";

export interface Schnellhinweis {
  readonly art: Schnellhinweisart;
  readonly text: string;
}

/** Der Funkrufname in der Form, in der ein Fahrzeug ihn trägt (§5.5). */
export interface StrukturierterFunkrufname {
  readonly kennwort: string;
  readonly eigenerStandort: boolean;
  readonly ort: string;
  readonly teile: readonly number[];
}

/** Was die zweite Kennzahl benennt. */
export interface Funkrufziel {
  readonly art: "FAHRZEUG" | "PERSON";
  readonly kennzahl: number;
  readonly kurz: string;
  readonly name: string;
}

/** Der Ortsverband aus dem Text. Freitext: Ein unbekannter ist kein Fehler. */
export interface Schnellort {
  readonly name: string;
  /** Der Name im Verzeichnis der Ortsverbände; fehlt, wenn er dort nicht oder mehrfach steht. */
  readonly amtlich?: string;
  readonly landesverband?: string;
}

export interface Schnellvorschlag {
  readonly art: "FUNKRUFNAME" | "KURZBEZEICHNUNG" | "NICHT_ERKANNT";
  readonly organisation: Organisation;
  /** Fehlt, wenn nichts oder Mehrdeutiges erkannt ist — dann stehen die Deutungen in `alternativen`. */
  readonly vorlageId?: string;
  /** Weitere Vorlagen, die der Text ebenso meinen kann. */
  readonly alternativen: readonly string[];
  readonly bezeichnung?: string;
  readonly ort?: Schnellort;
  /** Die Herkunft, wie die Anlagemaske sie einträgt: „OV Musterstadt“. */
  readonly herkunft?: string;
  readonly funkrufname?: StrukturierterFunkrufname;
  readonly ziel?: Funkrufziel;
  readonly hinweise: readonly Schnellhinweis[];
}
