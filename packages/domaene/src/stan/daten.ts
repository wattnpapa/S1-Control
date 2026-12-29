/**
 * Der THW-StAN-Datensatz fuer den Vorschlag aus einem freien Namen (M1.4).
 *
 * Eine Ansicht auf die THW-Vorlagen (`../vorlagen/thw.ts`), kein eigener
 * Datenbestand: Beide kommen aus dem geteilten Vokabular. Die fruehere
 * Fassung war aus den StAN-PDFs ausgelesen und trug deren Fehler doppelt.
 *
 * Von den Zuegen steht nur der Technische Zug hier. Die uebrigen teilen ihre
 * Woerter mit ihren Teileinheiten („TZ-SB (B)“ mit „B“) und verdraengten sie
 * beim Wortvergleich.
 */

import type { EinheitVorlage } from "../vorlagen/katalog.js";
import { THW_VORLAGEN } from "../vorlagen/thw.js";

export interface StanEintrag {
  readonly id: string;
  readonly titel: string;
  /** Nur in der frueheren PDF-Auslese belegt. */
  readonly quelldatei?: string;
  readonly sollStaerke?: { readonly fuehrer: number; readonly unterfuehrer: number; readonly mannschaft: number };
  readonly fahrzeuge?: readonly string[];
}

function stanEintrag(vorlage: EinheitVorlage): StanEintrag {
  const fahrzeuge = vorlage.fahrzeuge.map((fahrzeug) => fahrzeug.typ);
  return {
    id: vorlage.id.replace(/^thw-/, ""),
    titel: vorlage.bezeichnung,
    ...(vorlage.sollStaerke === undefined ? {} : { sollStaerke: vorlage.sollStaerke }),
    ...(fahrzeuge.length === 0 ? {} : { fahrzeuge }),
  };
}

/** Der Technische Zug und die Einheitstypen der StAN. */
export const THW_STAN: readonly StanEintrag[] = THW_VORLAGEN.filter(
  (vorlage) => vorlage.einheitstyp !== undefined || vorlage.id === "thw-tz",
).map(stanEintrag);
