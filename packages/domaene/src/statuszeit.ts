/**
 * „Status seit" und die Abwesenheit vom Standort (KONZEPT-S1-AUSBAU.md §2).
 *
 * Beides ist abgeleitet und steht in keinem eigenen Feld. Die Reihenfolge der
 * Statuswechsel bestimmt weiter die HLC: Eine nachgetragene ältere Zeit macht
 * einen Wechsel nicht unwirksam, sie datiert ihn nur.
 */

import type { Zeitpunkt } from "./werte.js";
import type { EinheitZustand } from "./zustand.js";

/** Seit wann der geltende Status gilt: die fachliche Zeit, sonst die Zeit des Eintragens. */
export function statusSeit(einheit: Pick<EinheitZustand, "status">): Zeitpunkt | undefined {
  return einheit.status.fachlicheZeit ?? einheit.status.wanduhr;
}

export interface OvAbwesenheit {
  readonly von: Zeitpunkt;
  /** Fehlt, solange die Einheit noch unterwegs ist. */
  readonly bis?: Zeitpunkt;
  readonly dauerMs: number;
}

function ms(zeitpunkt: unknown): number {
  return typeof zeitpunkt === "string" ? Date.parse(zeitpunkt) : Number.NaN;
}

/**
 * Wie lange die Einheit von ihrem Standort (OV) weg ist: von `ovVerlassenAm`
 * bis zur Rückführung oder bis jetzt. Eine geplante Rückführung, die noch
 * bevorsteht, beendet nichts.
 *
 * `undefined` ohne `ovVerlassenAm` — die Anzeige setzt dann einen Strich.
 * Geraten wird nicht aus `eingetroffenAm`: Zwischen Abfahrt und Eintreffen
 * liegen Stunden, und an dieser Zahl hängen Ruhezeit und Lohnausfall.
 */
export function ovAbwesenheit(
  einheit: Pick<EinheitZustand, "ovVerlassenAm" | "rueckfuehrungAm">,
  jetztMs: number,
): OvAbwesenheit | undefined {
  return ovAbwesenheitAus({ ovVerlassenAm: einheit.ovVerlassenAm?.wert, rueckfuehrungAm: einheit.rueckfuehrungAm?.wert }, jetztMs);
}

/** Dieselbe Rechnung über die Zeitpunkte einer Tabellen- oder Übersichtszeile, die keinen Zustand trägt. */
export function ovAbwesenheitAus(
  zeiten: { readonly ovVerlassenAm?: unknown; readonly rueckfuehrungAm?: unknown },
  jetztMs: number,
): OvAbwesenheit | undefined {
  const von = zeiten.ovVerlassenAm;
  const vonMs = ms(von);
  if (typeof von !== "string" || Number.isNaN(vonMs)) return undefined;
  const rueck = zeiten.rueckfuehrungAm;
  const beendet = typeof rueck === "string" && ms(rueck) <= jetztMs;
  const dauerMs = (beendet ? ms(rueck) : jetztMs) - vonMs;
  if (dauerMs < 0) return undefined;
  return { von, ...(beendet ? { bis: rueck } : {}), dauerMs };
}
