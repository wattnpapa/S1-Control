/**
 * Züge und Teileinheiten für Anzeige und Masken (KONZEPT-S1-AUSBAU.md §3).
 *
 * Welche Stärke zählt, entscheidet allein der Fold (`fold-zug.ts`); hier steht,
 * was die Tabelle und die Masken dazu zeigen und was vor dem Schreiben zu
 * prüfen ist.
 */

import type { StaerkeQuelle } from "../zug-werte.js";
import { STAERKE_NULL, staerkePlus, type Id, type Staerke } from "../werte.js";
import type { EinheitZustand, Zustand } from "../zustand.js";

/** Die Angaben einer Tabellenzeile zu Zug und Teileinheiten. */
export interface Zugangaben {
  /** Die geklemmte Stärke der Einheit selbst — zum Anzeigen und als gesehener Wert; `staerke` ist, was in Summen eingeht. */
  readonly gemeldeteStaerke: Staerke;
  /** `false`: Die Köpfe zählen beim Zug oder bei den Teileinheiten; die Anzeige setzt die Zahl in Klammern. */
  readonly staerkeZaehlt: boolean;
  /** Der Zug, zu dem die Einheit wirksam gehört. */
  readonly uebergeordnet?: { readonly id: Id; readonly name: string };
  readonly teileinheitIds: readonly Id[];
  /** Nur mit Teileinheiten: ihre Summe, zum Vergleich mit der gemeldeten Stärke des Zuges. */
  readonly teileinheitenSumme?: Staerke;
  readonly wirksameStaerkeQuelle: StaerkeQuelle;
}

function einheitName(einheit: EinheitZustand): string {
  const name = einheit.bezeichnung.wert;
  return typeof name === "string" && name !== "" ? name : einheit.id;
}

/**
 * Was die Teileinheiten zusammen stellen, unabhängig davon, ob sie gerade
 * zählen: je Teileinheit die gemeldete Stärke, bei einer Teileinheit mit
 * `TEILE` wiederum die Summe ihrer Teile.
 */
export function teileinheitenSumme(zustand: Zustand, einheit: EinheitZustand): Staerke {
  return einheit.teileinheitIds.reduce<Staerke>((summe, id) => {
    const teil = zustand.einheiten[id];
    if (teil === undefined) return summe;
    const ausTeilen = teil.teileinheitIds.length > 0 && teil.wirksameStaerkeQuelle === "TEILE";
    return staerkePlus(summe, ausTeilen ? teileinheitenSumme(zustand, teil) : teil.gemeldeteStaerke);
  }, STAERKE_NULL);
}

/** Alle Nachfahren in fester Ordnung: je Ebene die Teileinheit, dann ihre Teile. */
export function alleTeileinheiten(zustand: Zustand, einheitId: Id): readonly EinheitZustand[] {
  return (zustand.einheiten[einheitId]?.teileinheitIds ?? []).flatMap((id) => {
    const teil = zustand.einheiten[id];
    return teil === undefined ? [] : [teil, ...alleTeileinheiten(zustand, id)];
  });
}

export function zugangaben(zustand: Zustand, einheit: EinheitZustand): Zugangaben {
  const zugId = einheit.wirksameUebergeordneteId;
  const zug = zugId === undefined ? undefined : zustand.einheiten[zugId];
  return {
    gemeldeteStaerke: einheit.gemeldeteStaerke,
    staerkeZaehlt: einheit.staerkeZaehlt,
    ...(zug === undefined ? {} : { uebergeordnet: { id: zug.id, name: einheitName(zug) } }),
    teileinheitIds: einheit.teileinheitIds,
    ...(einheit.teileinheitIds.length === 0 ? {} : { teileinheitenSumme: teileinheitenSumme(zustand, einheit) }),
    wirksameStaerkeQuelle: einheit.wirksameStaerkeQuelle,
  };
}

/** Eine Einheit, die als Zug gewählt werden kann. */
export interface Zugwahl {
  readonly id: Id;
  readonly name: string;
  readonly teileinheiten: number;
  /** Was als Zug zählen würde: die eigene Meldung oder die Summe der Teileinheiten — für den Klartext vor der Zuordnung. */
  readonly staerkeQuelle: StaerkeQuelle;
  readonly gemeldeteStaerke: Staerke;
}

/**
 * Die Einheiten, denen `einheitIds` zugeordnet werden können: in der Lage,
 * nicht sie selbst und keiner ihrer Nachfahren (das wäre ein Zyklus). Wer
 * schon Teileinheiten führt, steht oben.
 */
export function moeglicheZuege(zustand: Zustand, einheitIds: readonly Id[]): readonly Zugwahl[] {
  const gesperrt = new Set(einheitIds.flatMap((id) => [id, ...alleTeileinheiten(zustand, id).map((e) => e.id)]));
  return Object.values(zustand.einheiten)
    .filter((e) => !gesperrt.has(e.id) && e.entfernt?.wert !== true && !e.wirksamAufgegangen)
    .map((e) => ({ id: e.id, name: einheitName(e), teileinheiten: e.teileinheitIds.length, staerkeQuelle: e.wirksameStaerkeQuelle, gemeldeteStaerke: e.gemeldeteStaerke }))
    .sort((a, b) => Number(b.teileinheiten > 0) - Number(a.teileinheiten > 0) || a.name.localeCompare(b.name, "de") || (a.id < b.id ? -1 : 1));
}

/** Der oberste Vorfahr mit `EIGEN` — bei ihm zählen die Köpfe der Einheit; fehlt, wenn keiner `EIGEN` ist. */
export function zaehlenderVorfahr(zustand: Zustand, einheit: EinheitZustand): Id | undefined {
  let oberster: Id | undefined;
  for (let id = einheit.wirksameUebergeordneteId; id !== undefined; id = zustand.einheiten[id]?.wirksameUebergeordneteId) {
    if (zustand.einheiten[id]?.wirksameStaerkeQuelle === "EIGEN") oberster = id;
  }
  return oberster;
}

function koepfe(s: Staerke): number {
  return s.fuehrer + s.unterfuehrer + s.mannschaft;
}

/**
 * Prüft vor dem Zusammenführen, ob danach noch jeder Kopf einmal zählt.
 *
 * Beim Zusammenführen wandert die gemeldete Stärke der Quelle zum Ziel
 * (§5.4.2). Zählen die Köpfe der Quelle schon in der Meldung ihres Zuges,
 * zählten sie am Ziel ein zweites Mal; zählt umgekehrt das Ziel nicht selbst,
 * verschwänden sie aus der Lage. Erlaubt ist beides nur innerhalb desselben
 * Zuges, wo die Zahl des Zuges unverändert gilt.
 *
 * @returns die Meldung für den Bediener oder `undefined`, wenn nichts dagegen spricht.
 */
export function zusammenfuehrungPruefen(zustand: Zustand, zielId: Id, quellIds: readonly Id[]): string | undefined {
  const ziel = zustand.einheiten[zielId];
  if (ziel === undefined) return undefined;
  const zielVorfahr = zaehlenderVorfahr(zustand, ziel);
  for (const id of quellIds) {
    const quelle = zustand.einheiten[id];
    if (quelle === undefined || koepfe(quelle.gemeldeteStaerke) === 0) continue;
    if (quelle.staerkeZaehlt && quelle.teileinheitIds.length > 0) {
      // Ihre Köpfe stecken in der Meldung der Quelle; ohne sie zählten sie wieder selbst.
      return `„${einheitName(quelle)}“ hat noch Teileinheiten, deren Kräfte in ihrer Stärke enthalten sind. Bitte die Teileinheiten zuerst „${einheitName(ziel)}“ zuordnen, sonst zählten sie doppelt.`;
    }
    if (quelle.staerkeZaehlt && ziel.staerkeZaehlt) continue;
    const vorfahr = zaehlenderVorfahr(zustand, quelle);
    if (vorfahr !== undefined && vorfahr === zielVorfahr) continue;
    return quelle.staerkeZaehlt
      ? `Die Stärke von „${einheitName(ziel)}“ zählt nicht selbst, sondern beim Zug oder bei den Teileinheiten. Die Kräfte von „${einheitName(quelle)}“ fielen aus der Lage. Bitte zuerst die Zugehörigkeit oder die Stärkequelle ändern.`
      : `Die Stärke von „${einheitName(quelle)}“ zählt schon beim Zug oder bei den Teileinheiten. Zusammengeführt zählten diese Kräfte doppelt. Bitte zuerst die Zugehörigkeit oder die Stärkequelle ändern.`;
  }
  return undefined;
}
