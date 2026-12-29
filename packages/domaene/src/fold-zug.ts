/**
 * Züge und Teileinheiten: die Ableitungen des Folds (KONZEPT-S1-AUSBAU.md §3).
 *
 * **Jeder Kopf zählt genau einmal.** Ein Zug kann seine Stärke selbst melden
 * (`EIGEN`) oder sie ist die Summe seiner Teileinheiten (`TEILE`). Welche der
 * beiden Zahlen gilt, entscheidet hier eine Stelle für alle Summen: Eine
 * Einheit, die nicht zählt, bekommt `wirksameStaerke` null, und jede
 * vorhandene Summe bleibt ohne Sonderfall richtig.
 *
 * Alles hier ist eine reine Funktion der gebauten Einheiten — keine Ordnung
 * der Ereignisse, keine Uhr. Die Zugehörigkeit ist von der Unterstellung
 * unabhängig; Abschnitt und Status kommen in dieser Datei nicht vor.
 */

import { loeseZyklen } from "./fold-zyklen.js";
import { vergleicheNachCodepunkt } from "./kanonisch.js";
import { STAERKE_NULL, type Id, type Staerke } from "./werte.js";
import type { StaerkeQuelle } from "./zug-werte.js";
import type { Feld, Konflikthinweis } from "./zustand.js";

/** Was der Fold je Einheit schon weiß, wenn die Züge an der Reihe sind. */
export interface Zugeingang {
  /** Die Beobachtung an `uebergeordneteEinheitId`; fehlt, wenn nie gesetzt. */
  readonly uebergeordnet?: Feld<unknown>;
  /** Der gesetzte Wert von `staerkeQuelle`. */
  readonly staerkeQuelle?: unknown;
  /** Die eigene Stärke, je Rolle bei null geklemmt. */
  readonly gemeldeteStaerke: Staerke;
  /** Entfernt oder aufgegangen: Sie führt keine Teileinheiten und ist keine. */
  readonly stillgelegt: boolean;
}

/** Die abgeleiteten Felder einer Einheit (`EinheitZustand`, Abschnitt „abgeleitet"). */
export interface Zugableitung {
  readonly wirksameUebergeordneteId?: Id;
  readonly teileinheitIds: readonly Id[];
  readonly gemeldeteStaerke: Staerke;
  readonly wirksameStaerkeQuelle: StaerkeQuelle;
  readonly staerkeZaehlt: boolean;
  readonly wirksameStaerke: Staerke;
}

function wirksameQuelle(eingang: Zugeingang): StaerkeQuelle {
  if (eingang.staerkeQuelle === "EIGEN" || eingang.staerkeQuelle === "TEILE") return eingang.staerkeQuelle;
  const s = eingang.gemeldeteStaerke;
  return s.fuehrer + s.unterfuehrer + s.mannschaft > 0 ? "EIGEN" : "TEILE";
}

/**
 * Träger → wirksame übergeordnete Einheit. Eine Kante, deren Ziel unbekannt,
 * entfernt oder aufgegangen ist, fällt **vor** der Zyklensuche weg: Sie wirkt
 * nicht und darf deshalb keine wirksame aus einem Zyklus schlagen.
 */
function wirksameKanten(einheiten: ReadonlyMap<string, Zugeingang>, hinweise: Konflikthinweis[]): Map<string, string> {
  const kanten = new Map<string, Feld<unknown>>();
  for (const [id, eingang] of einheiten) {
    const ziel = eingang.uebergeordnet?.wert;
    if (typeof ziel !== "string" || einheiten.get(ziel)?.stillgelegt !== false) continue;
    kanten.set(id, eingang.uebergeordnet as Feld<unknown>);
  }
  const gefallen = loeseZyklen(kanten, (id) => `einheit/${id}/uebergeordneteEinheitId`, hinweise);
  const wirksam = new Map<string, string>();
  for (const [id, kante] of kanten) {
    if (!gefallen.has(id)) wirksam.set(id, kante.wert as string);
  }
  return wirksam;
}

function kinderJeEinheit(einheiten: ReadonlyMap<string, Zugeingang>, eltern: ReadonlyMap<string, string>): Map<string, string[]> {
  const kinder = new Map<string, string[]>();
  for (const id of [...eltern.keys()].sort(vergleicheNachCodepunkt)) {
    if (einheiten.get(id)?.stillgelegt === true) continue;
    const zug = eltern.get(id) as string;
    kinder.set(zug, [...(kinder.get(zug) ?? []), id]);
  }
  return kinder;
}

/**
 * Leitet je Einheit Zugehörigkeit, Stärkequelle und Zählung ab.
 *
 * Eine Einheit zählt, wenn kein Vorfahr `EIGEN` ist und sie selbst keine
 * Teileinheiten hat oder `EIGEN` ist.
 */
export function leiteZuegeAb(einheiten: ReadonlyMap<string, Zugeingang>, hinweise: Konflikthinweis[]): Map<string, Zugableitung> {
  const eltern = wirksameKanten(einheiten, hinweise);
  const kinder = kinderJeEinheit(einheiten, eltern);
  const quelle = new Map<string, StaerkeQuelle>();
  for (const [id, eingang] of einheiten) quelle.set(id, wirksameQuelle(eingang));

  const vorfahrEigen = (id: string): boolean => {
    for (let zug = eltern.get(id); zug !== undefined; zug = eltern.get(zug)) {
      if (quelle.get(zug) === "EIGEN") return true;
    }
    return false;
  };

  const ergebnis = new Map<string, Zugableitung>();
  for (const [id, eingang] of einheiten) {
    const uebergeordnet = eltern.get(id);
    const teile = kinder.get(id) ?? [];
    const zaehlt = !vorfahrEigen(id) && (teile.length === 0 || quelle.get(id) === "EIGEN");
    ergebnis.set(id, {
      ...(uebergeordnet === undefined ? {} : { wirksameUebergeordneteId: uebergeordnet }),
      teileinheitIds: teile,
      gemeldeteStaerke: eingang.gemeldeteStaerke,
      wirksameStaerkeQuelle: quelle.get(id) as StaerkeQuelle,
      staerkeZaehlt: zaehlt,
      wirksameStaerke: zaehlt ? eingang.gemeldeteStaerke : STAERKE_NULL,
    });
  }
  return ergebnis;
}
