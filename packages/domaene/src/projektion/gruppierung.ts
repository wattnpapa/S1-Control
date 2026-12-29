/**
 * Die Einheitentabelle nach einem Merkmal gruppiert, mit Zwischensumme je
 * Gruppe (KONZEPT-S1-AUSBAU.md §6).
 *
 * Der Bereich bleibt die Vorgabe und hat mit `gliederung.ts` seine eigene
 * Ordnung (den Abschnittsbaum). Hier stehen die übrigen Merkmale. Gezählt
 * wird mit derselben Regel; was in einer Gruppe steht, ohne dort zu zählen,
 * nennt die Kopfzeile getrennt.
 */

import { EINHEIT_STATUS } from "../ereignis.js";
import { zaehlstand } from "../kennzahlen.js";
import type { Id, Staerke } from "../werte.js";
import type { EinheitZustand } from "../zustand.js";
import { merkmalzahlen, nichtGezaehlt, type Bedingungstext, type Filterbedingung, type Merkmalzahl, type NichtGezaehlt } from "./einheitenfilter.js";
import type { Einheitenindex } from "./einheitenindex.js";
import { merkmalTitel, merkmalwerte, OHNE_ANGABE, ohneAngabeTitel, type Gruppenmerkmal } from "./einheitenmerkmale.js";
import { ordnung } from "./filterwerte.js";
import { einsatzsumme, type Einsatzsumme } from "./gliederung.js";
import type { Merkmalwert } from "./qualifikation.js";
import { eigeneSpalten } from "./spalten.js";
import { spaltensummen, type Summenwerte } from "./spaltensummen.js";
import { alleTeileinheiten } from "./zug.js";

export interface Gruppierungswahl {
  readonly nach: Gruppenmerkmal;
  /** Nur bei `spalte`: welche eigene Spalte. */
  readonly spalteId?: Id | undefined;
}

/** Die Kopfzeile einer Gruppe. */
export interface Gruppenkopf {
  readonly schluessel: string;
  readonly titel: string;
  /** Index der ersten Zeile dieser Gruppe in der Liste der sichtbaren Zeilen. */
  readonly von: number;
  /** Einheiten der Gruppe, auch wenn sie zugeklappt ist. */
  readonly zeilen: number;
  readonly zugeklappt: boolean;
  /** Einheiten vor Ort und ihre Stärke. */
  readonly einheiten: number;
  readonly staerke: Staerke;
  /** Erwartete und beendete Köpfe. */
  readonly erwartet: number;
  readonly beendet: number;
  readonly nichtGezaehlt: NichtGezaehlt;
  /** Personen und Fahrzeuge der Filterbedingungen in dieser Gruppe. */
  readonly zahlen: readonly Merkmalzahl[];
  /** Summen der eigenen Zahlenspalten; fehlt, solange es keine solche Spalte gibt. */
  readonly spaltensummen?: Summenwerte;
}

export interface Tabellengruppierung {
  readonly nach: Gruppenmerkmal;
  readonly spalteId?: Id;
  readonly titel: string;
  readonly gruppen: readonly Gruppenkopf[];
  /** Zeilen in aufgeklappten Gruppen — die Länge der Liste, auf die `von` zeigt. */
  readonly sichtbareZeilen: number;
  readonly einsatz: Einsatzsumme;
}

export interface GruppierteEinheiten {
  /** Die Einheiten der aufgeklappten Gruppen in Anzeigereihenfolge. */
  readonly einheiten: readonly EinheitZustand[];
  readonly gruppierung: Tabellengruppierung;
}

export interface Gruppierungsumfeld {
  readonly zugeklappt?: readonly string[];
  readonly bedingungen?: readonly Filterbedingung[];
  readonly texte?: readonly Bedingungstext[];
}

interface Gruppe extends Merkmalwert {
  readonly mitglieder: EinheitZustand[];
}

/** Der eine Wert, unter dem die Einheit steht; bei Zügen in Zügen der oberste. */
function gruppenwert(index: Einheitenindex, einheit: EinheitZustand, wahl: Gruppierungswahl): Merkmalwert {
  return merkmalwerte(index, einheit, wahl.nach, wahl.spalteId)[0] ?? { wert: OHNE_ANGABE, titel: ohneAngabeTitel(wahl.nach) };
}

const STATUS_ORDNUNG: ReadonlyMap<string, number> = new Map(EINHEIT_STATUS.map((s, i) => [s, i]));

function vergleich(nach: Gruppenmerkmal): (a: Merkmalwert, b: Merkmalwert) => number {
  if (nach === "status") return (a, b) => (STATUS_ORDNUNG.get(a.wert) ?? 99) - (STATUS_ORDNUNG.get(b.wert) ?? 99) || ordnung(a, b);
  // Tage einer Zeitspalte ordnen nach dem Schlüssel (Jahr voran), nicht nach „08.09.“.
  if (nach === "spalte") {
    return (a, b) => (/^\d{4}-\d\d-\d\d$/u.test(a.wert) && /^\d{4}-\d\d-\d\d$/u.test(b.wert) ? (a.wert < b.wert ? -1 : 1) : ordnung(a, b));
  }
  return ordnung;
}

/** Der Zug zuerst, dann seine Teileinheiten in der Ordnung der Gliederung. */
function zugordnung(index: Einheitenindex, gruppe: Gruppe): readonly EinheitZustand[] {
  if (gruppe.wert === OHNE_ANGABE) return gruppe.mitglieder;
  const stelle = new Map([gruppe.wert, ...alleTeileinheiten(index.zustand, gruppe.wert).map((e) => e.id)].map((id, i) => [id, i]));
  return [...gruppe.mitglieder].sort((a, b) => (stelle.get(a.id) ?? Infinity) - (stelle.get(b.id) ?? Infinity));
}

function koepfe(s: Staerke): number {
  return s.fuehrer + s.unterfuehrer + s.mannschaft;
}

function kopf(index: Einheitenindex, gruppe: Gruppe, von: number, umfeld: Gruppierungsumfeld): Gruppenkopf {
  const stand = zaehlstand(index.zustand, gruppe.mitglieder);
  const zahlspalten = eigeneSpalten(index.zustand).filter((s) => s.art === "ZAHL");
  const { bedingungen = [], texte = [], zugeklappt = [] } = umfeld;
  return {
    schluessel: gruppe.wert,
    titel: gruppe.titel,
    von,
    zeilen: gruppe.mitglieder.length,
    zugeklappt: zugeklappt.includes(gruppe.wert),
    einheiten: stand.einheitenIst,
    staerke: stand.ist,
    erwartet: koepfe(stand.erwartet),
    beendet: koepfe(stand.beendet),
    nichtGezaehlt: nichtGezaehlt(index, gruppe.mitglieder),
    zahlen: merkmalzahlen(index, gruppe.mitglieder, bedingungen, texte),
    ...(zahlspalten.length === 0 ? {} : { spaltensummen: spaltensummen(gruppe.mitglieder, zahlspalten).gesamt }),
  };
}

/** Gruppiert die gefilterten, sortierten Einheiten; innerhalb einer Gruppe bleibt die Sortierung erhalten. */
export function gruppiereEinheiten(
  index: Einheitenindex,
  einheiten: readonly EinheitZustand[],
  wahl: Gruppierungswahl,
  umfeld: Gruppierungsumfeld = {},
): GruppierteEinheiten {
  const gruppen = new Map<string, Gruppe>();
  for (const einheit of einheiten) {
    const { wert, titel } = gruppenwert(index, einheit, wahl);
    const gruppe = gruppen.get(wert);
    if (gruppe === undefined) gruppen.set(wert, { wert, titel, mitglieder: [einheit] });
    else gruppe.mitglieder.push(einheit);
  }
  const sichtbar: EinheitZustand[] = [];
  const koepfeDerGruppen: Gruppenkopf[] = [];
  for (const gruppe of [...gruppen.values()].sort(vergleich(wahl.nach))) {
    const zeile = kopf(index, gruppe, sichtbar.length, umfeld);
    koepfeDerGruppen.push(zeile);
    if (!zeile.zugeklappt) sichtbar.push(...(wahl.nach === "zug" ? zugordnung(index, gruppe) : gruppe.mitglieder));
  }
  return {
    einheiten: sichtbar,
    gruppierung: {
      nach: wahl.nach,
      ...(wahl.spalteId === undefined ? {} : { spalteId: wahl.spalteId }),
      titel: merkmalTitel(index, wahl.nach, wahl.spalteId),
      gruppen: koepfeDerGruppen,
      sichtbareZeilen: sichtbar.length,
      einsatz: einsatzsumme(index.zustand, einheiten),
    },
  };
}
