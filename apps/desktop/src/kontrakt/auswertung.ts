/**
 * Filter und Gruppierung der Einheitentabelle im Kontrakt
 * (KONZEPT-S1-AUSBAU.md §6).
 *
 * Dieselben Felder gehen an zwei Stellen über die Naht: mit
 * `tabelleAnfordern` für den Bildschirm und mit `ausgabeErzeugen` für den
 * Ausdruck. Ein Ausdruck mit anderen Bedingungen als die Tabelle wäre eine
 * andere Auskunft.
 */

import { z } from "zod";

import type { Filtermerkmal, Gruppenmerkmal } from "@s1/domaene";

/**
 * Die Merkmale wie in `projektion.FILTERMERKMALE` und `GRUPPENMERKMALE`. Der
 * Kontrakt lädt aus Ring 2 nur Typen (siehe `index.ts`); dass beide Listen
 * gleich sind, hält ein Test fest.
 */
export const FILTERMERKMALE_LISTE = [
  "qualifikation", "fahrerlaubnis", "fahrzeugtyp", "herkunft", "einheitstyp", "organisation", "abschnitt", "zug", "ebene", "schicht", "spalte",
] as const satisfies readonly Filtermerkmal[];
export const GRUPPENMERKMALE_LISTE = ["herkunft", "einheitstyp", "status", "organisation", "zug", "funkrufnummer", "spalte"] as const satisfies readonly Gruppenmerkmal[];

/** Schutz vor einem Ruf, den niemand stellt; ein Mensch kreuzt keine zweihundert Werte an. */
const WERTE_MAX = 200;
const BEDINGUNGEN_MAX = 50;

export const zFilterbedingung = z.object({
  merkmal: z.enum(FILTERMERKMALE_LISTE),
  spalteId: z.string().min(1).optional(),
  werte: z.array(z.string()).max(WERTE_MAX),
  mindestens: z.number().optional(),
  hoechstens: z.number().optional(),
});

export const zGruppierungswahl = z.object({
  nach: z.enum(GRUPPENMERKMALE_LISTE),
  spalteId: z.string().min(1).optional(),
});

/** Die Zusatzfelder von `tabelleAnfordern`; ohne sie bleibt die Antwort, wie sie war. */
export const TABELLENAUSWERTUNG = {
  filter: z.array(zFilterbedingung).max(BEDINGUNGEN_MAX).optional(),
  gruppierung: zGruppierungswahl.optional(),
  /** Schlüssel der zugeklappten Gruppen: Ihre Zeilen belegen den Ausschnitt nicht. */
  zugeklappt: z.array(z.string()).max(1_000).optional(),
  /** Die Auswahl des Filtermenüs mitliefern — nur, solange es offen ist. */
  mitFilterauswahl: z.boolean().optional(),
  /** Nur diese Einheit, ihr Zug und ihre Teileinheiten — für die Detailansicht. */
  umEinheit: z.string().min(1).optional(),
} as const;

/** Dieselben Felder als Typ, für das Fenster. */
export type Auswertungsfelder = z.infer<z.ZodObject<typeof TABELLENAUSWERTUNG>>;
export type Filterbedingungswahl = z.infer<typeof zFilterbedingung>;
export type Gruppierungsangabe = z.infer<typeof zGruppierungswahl>;

/** Was die Ausgabe `auswahl` zeigt: die Sicht der Tabelle ohne Ausschnitt. */
export const zAuswahlsicht = z.object({
  abschnittId: z.string().optional(),
  suche: z.string().optional(),
  mitStillgelegten: z.boolean().optional(),
  status: z.array(z.string()).optional(),
  filter: TABELLENAUSWERTUNG.filter,
  gruppierung: TABELLENAUSWERTUNG.gruppierung,
});
export type Auswahlsichtwahl = z.infer<typeof zAuswahlsicht>;
