/**
 * Prüfungen eines Entwurfs **gegen den Zustand** der Akte (nicht nur gegen
 * sein Schema).
 *
 * - Aufteilen: Der Abzug darf den Bestand der Quelle je Funktion nicht
 *   übersteigen (§5.4.2). Sonst entstünde Personal aus dem Nichts („60 von
 *   12“): Die Quelle würde auf 0 geklemmt, die neue Einheit trüge die volle
 *   Stärke, die Gesamtsumme wüchse.
 * - Funkzeit (`ereignisZeit`, bei der Funkprobe `neu.zeitpunkt`): nicht in
 *   der Zukunft. Eine Funkzeit ist die Zeit, zu der etwas geschah; sie kann
 *   nicht nach jetzt liegen.
 * - Züge (S1-Ausbau §3): kein Kreis, und Aufteilen und Zusammenführen dürfen
 *   keinen Kopf verdoppeln oder verlieren.
 *
 * Eine eigene Datei, weil `aktendienst.ts` weit über der Grenze für neue
 * Dateien liegt; dort steht nur der Aufruf.
 */

import { aufteilungPruefen, projektion, type Staerke, type Zustand } from "@s1/domaene";
import type { Ereignisentwurf } from "@s1/speicher";

import type { Bedienergebnis } from "../kontrakt/index.js";

/** Wie weit eine Funkzeit der Uhr voraus sein darf (Uhrenabweichung zwischen Geräten). */
export const FUNKZEIT_VORLAUF_MS = 5 * 60 * 1000;

function schemaFehler(meldung: string): Bedienergebnis {
  return { art: "abgewiesen", meldung, code: "SCHEMA", dauerhafterHinweis: false };
}

function alsStaerke(wert: unknown): Staerke | undefined {
  if (typeof wert !== "object" || wert === null) return undefined;
  const w = wert as Record<string, unknown>;
  if (typeof w["fuehrer"] !== "number" || typeof w["unterfuehrer"] !== "number" || typeof w["mannschaft"] !== "number") {
    return undefined;
  }
  return { fuehrer: w["fuehrer"], unterfuehrer: w["unterfuehrer"], mannschaft: w["mannschaft"] };
}

function pruefeAufteilung(zustand: Zustand, entwurf: Ereignisentwurf): Bedienergebnis | undefined {
  const nutzlast = (entwurf.nutzlast ?? {}) as Record<string, unknown>;
  const quelleId = nutzlast["quellEinheitId"];
  const abzug = alsStaerke(nutzlast["abgeteilteStaerke"]);
  const quelle = typeof quelleId === "string" ? zustand.einheiten[quelleId] : undefined;
  if (quelle === undefined || abzug === undefined) return undefined;
  // Zählen die Teileinheiten, zählt die Zahl des Zuges nicht: Eine daraus
  // abgeteilte Einheit wäre zusätzliches Personal (S1-Ausbau §3).
  if (quelle.teileinheitIds.length > 0 && quelle.wirksameStaerkeQuelle === "TEILE") {
    return zugFehler("Die Stärke dieses Zuges ist die Summe seiner Teileinheiten. Bitte die Teileinheit aufteilen, aus der die Kräfte kommen.");
  }
  const befund = aufteilungPruefen(quelle.wirksameStaerkeRechnerisch, abzug);
  return befund.ok ? undefined : { art: "abgewiesen", meldung: befund.meldung, code: "AUFTEILUNG", dauerhafterHinweis: false };
}

function zugFehler(meldung: string): Bedienergebnis {
  return { art: "abgewiesen", meldung, code: "ZUG", dauerhafterHinweis: false };
}

function pruefeZusammenfuehrung(zustand: Zustand, entwurf: Ereignisentwurf): Bedienergebnis | undefined {
  const nutzlast = (entwurf.nutzlast ?? {}) as { zielEinheitId?: unknown; quellen?: unknown };
  if (typeof nutzlast.zielEinheitId !== "string" || !Array.isArray(nutzlast.quellen)) return undefined;
  const quellIds = nutzlast.quellen.flatMap((q: { einheitId?: unknown } | null) => (typeof q?.einheitId === "string" ? [q.einheitId] : []));
  const meldung = projektion.zusammenfuehrungPruefen(zustand, nutzlast.zielEinheitId, quellIds);
  return meldung === undefined ? undefined : zugFehler(meldung);
}

/** Eine Zuordnung, die einen Kreis schlösse, höbe der Fold sofort wieder auf — hier sagt es dem Bediener jemand. */
function pruefeZuordnung(zustand: Zustand, entwurf: Ereignisentwurf): Bedienergebnis | undefined {
  const nutzlast = (entwurf.nutzlast ?? {}) as { einheitId?: unknown; feld?: unknown };
  if (nutzlast.feld !== "uebergeordneteEinheitId" || typeof nutzlast.einheitId !== "string" || typeof entwurf.neu !== "string") return undefined;
  const imKreis = entwurf.neu === nutzlast.einheitId || projektion.alleTeileinheiten(zustand, nutzlast.einheitId).some((e) => e.id === entwurf.neu);
  return imKreis ? zugFehler("Eine Einheit kann nicht zu sich selbst oder zu einer ihrer eigenen Teileinheiten gehören.") : undefined;
}

/** Die Funkzeit eines Entwurfs; die Rücknahme einer Funkprobe bringt eine alte zurück und hat keine eigene. */
function funkzeitDes(entwurf: Ereignisentwurf): unknown {
  if (entwurf.typ === "FunkprobeDurchgefuehrt") {
    return entwurf.undoOf === undefined ? (entwurf.neu as { zeitpunkt?: unknown } | null | undefined)?.zeitpunkt : undefined;
  }
  return (entwurf.nutzlast as { ereignisZeit?: unknown } | null | undefined)?.ereignisZeit;
}

function pruefeFunkzeit(entwurf: Ereignisentwurf, jetztMs: number): Bedienergebnis | undefined {
  const zeit = funkzeitDes(entwurf);
  if (zeit === undefined) return undefined;
  const ms = typeof zeit === "string" ? Date.parse(zeit) : Number.NaN;
  if (Number.isNaN(ms)) return schemaFehler("Die Zeit des Ereignisses (Funkzeit) ist keine lesbare Zeitangabe.");
  if (ms > jetztMs + FUNKZEIT_VORLAUF_MS) {
    return schemaFehler("Die Zeit des Ereignisses (Funkzeit) liegt in der Zukunft. Bitte die Uhrzeit prüfen.");
  }
  return undefined;
}

/** Liefert die Abweisung, wenn der Entwurf gegen den Zustand nicht geschrieben werden darf. */
export function pruefeGegenZustand(zustand: Zustand, entwurf: Ereignisentwurf, jetztMs: number): Bedienergebnis | undefined {
  if (entwurf.typ === "EinheitAufgeteilt") return pruefeAufteilung(zustand, entwurf);
  if (entwurf.typ === "EinheitZusammengefuehrt") return pruefeZusammenfuehrung(zustand, entwurf);
  if (entwurf.typ === "EinheitStammdatenGeaendert") return pruefeZuordnung(zustand, entwurf);
  if (entwurf.typ === "StatusGesetzt" || entwurf.typ === "FunkprobeDurchgefuehrt") return pruefeFunkzeit(entwurf, jetztMs);
  return undefined;
}
