/**
 * Fehlende Köpfe in der Ist-Stärke (KONZEPT-S1-AUSBAU.md §3, Zählregel).
 *
 * Zählt an einem Zug die eigene Meldung (`EIGEN`), stecken die Köpfe seiner
 * Teileinheiten in dieser Zahl. Steht der Zug selbst noch auf „Anmarsch“ oder
 * schon auf „Rückmarsch“, während Teileinheiten vor Ort sind, zählt die ganze
 * Zahl nicht zur Ist-Stärke — und mit ihr fehlen Kräfte, die im Einsatz
 * stehen. Die Zählregel ändert daran nichts, sie rät nicht. Hier steht, wo es
 * so ist, damit die Oberfläche es dauerhaft zeigt.
 *
 * Beim Zug mit der Summe der Teileinheiten (`TEILE`) kann das nicht vorkommen:
 * Dort zählt jede Teileinheit nach ihrem eigenen Status.
 */

import { statusTitel } from "../beschriftungen.js";
import { zaehlklasse } from "../kennzahlen.js";
import type { Id } from "../werte.js";
import type { EinheitZustand, Zustand } from "../zustand.js";
import { zaehlenderVorfahr } from "./zug.js";

/** Ein Zug, dessen Zahl nicht zur Ist-Stärke zählt, obwohl Teileinheiten vor Ort sind. */
export interface Zugwarnung {
  readonly zugId: Id;
  readonly zug: string;
  /** Warum der Zug nicht zählt, in Worten: sein Status oder sein Abschnitt. */
  readonly stand: string;
  /** Der Zug steht in einem Abschnitt, der nicht zählt (Angefordert, Eingang, Archiv); sein Status allein ändert nichts. */
  readonly imAbschnitt: boolean;
  /** Die Teileinheiten vor Ort. */
  readonly teile: readonly { readonly id: Id; readonly name: string }[];
  /** Köpfe dieser Teileinheiten, die in der Ist-Stärke fehlen. */
  readonly koepfe: number;
}

function name(einheit: EinheitZustand): string {
  const wert = einheit.bezeichnung.wert;
  return typeof wert === "string" && wert !== "" ? wert : einheit.id;
}

/** Die obersten Teileinheiten vor Ort: Was unter einer anwesenden steht, steckt schon in ihrer Zahl. */
function anwesende(zustand: Zustand, einheit: EinheitZustand): readonly EinheitZustand[] {
  return einheit.teileinheitIds.flatMap((id) => {
    const teil = zustand.einheiten[id];
    if (teil === undefined) return [];
    const summiert = teil.teileinheitIds.length > 0 && teil.wirksameStaerkeQuelle === "TEILE";
    return zaehlklasse(zustand, teil) === "ist" && !summiert ? [teil] : anwesende(zustand, teil);
  });
}

function koepfe(einheit: EinheitZustand): number {
  const s = einheit.gemeldeteStaerke;
  return s.fuehrer + s.unterfuehrer + s.mannschaft;
}

/** „Status ‚Anmarsch‘“ oder, wenn der Abschnitt entscheidet, sein Name. */
function stand(zustand: Zustand, zug: EinheitZustand): Pick<Zugwarnung, "stand" | "imAbschnitt"> {
  const abschnitt = zustand.abschnitte[zug.wirksamerAbschnittId];
  const typ = abschnitt?.typ.wert;
  if (typ === "ARCHIV" || typ === "EINGANG" || typ === "ANGEFORDERT") {
    return { stand: `Abschnitt „${typeof abschnitt?.name.wert === "string" ? abschnitt.name.wert : typ}“`, imAbschnitt: true };
  }
  return { stand: `Status „${statusTitel(typeof zug.status.wert === "string" ? zug.status.wert : "")}“`, imAbschnitt: false };
}

/** Die Warnung an diesem Zug; `undefined`, wenn nichts fehlt. */
export function zugwarnung(zustand: Zustand, zug: EinheitZustand): Zugwarnung | undefined {
  if (zug.teileinheitIds.length === 0 || zug.wirksameStaerkeQuelle !== "EIGEN" || !zug.staerkeZaehlt) return undefined;
  const klasse = zaehlklasse(zustand, zug);
  if (klasse === "ist" || klasse === "ausserhalb") return undefined;
  const teile = anwesende(zustand, zug);
  const fehlend = teile.reduce((summe, teil) => summe + koepfe(teil), 0);
  if (fehlend === 0) return undefined;
  return { zugId: zug.id, zug: name(zug), ...stand(zustand, zug), teile: teile.map((t) => ({ id: t.id, name: name(t) })), koepfe: fehlend };
}

/** Alle Warnungen des Einsatzes, nach Namen des Zuges. */
export function zugwarnungen(zustand: Zustand): readonly Zugwarnung[] {
  return Object.values(zustand.einheiten)
    .map((einheit) => zugwarnung(zustand, einheit))
    .filter((w): w is Zugwarnung => w !== undefined)
    .sort((a, b) => a.zug.localeCompare(b.zug, "de") || (a.zugId < b.zugId ? -1 : 1));
}

/** Die Warnung, die eine Tabellenzeile trägt: am Zug seine eigene, an der Teileinheit vor Ort die ihres Zuges. */
export function zugwarnungDerZeile(zustand: Zustand, einheit: EinheitZustand): Zugwarnung | undefined {
  const eigene = zugwarnung(zustand, einheit);
  if (eigene !== undefined || einheit.staerkeZaehlt || zaehlklasse(zustand, einheit) !== "ist") return eigene;
  const zugId = zaehlenderVorfahr(zustand, einheit);
  const zug = zugId === undefined ? undefined : zustand.einheiten[zugId];
  return zug === undefined ? undefined : zugwarnung(zustand, zug);
}

/** Die Warnungen, die diese Einheiten betreffen, jede einmal — für gefilterte und gruppierte Sichten. */
export function zugwarnungenBei(zustand: Zustand, einheiten: readonly EinheitZustand[]): readonly Zugwarnung[] {
  const jeZug = new Map<Id, Zugwarnung>();
  for (const einheit of einheiten) {
    const warnung = zugwarnungDerZeile(zustand, einheit);
    if (warnung !== undefined) jeZug.set(warnung.zugId, warnung);
  }
  return [...jeZug.values()];
}

/** „15 Köpfe fehlen“ — für Stellen, an denen der ganze Satz nicht steht. */
export function fehlendeKoepfeText(warnungen: readonly Zugwarnung[]): string {
  const koepfe = warnungen.reduce((summe, w) => summe + w.koepfe, 0);
  return koepfe === 1 ? "1 Kopf fehlt" : `${String(koepfe)} Köpfe fehlen`;
}

/** Der Klartext der Marke, ohne den Weg zur Lösung — den bietet die Oberfläche an. */
export function zugwarnungText(warnung: Zugwarnung): string {
  const teile = warnung.teile.map((t) => `„${t.name}“`).join(", ");
  const kopf = warnung.koepfe === 1 ? "1 Kopf fehlt" : `${String(warnung.koepfe)} Köpfe fehlen`;
  return `${kopf} in der Ist-Stärke: ${teile} ${warnung.teile.length === 1 ? "ist" : "sind"} vor Ort, gezählt wird aber beim Zug „${warnung.zug}“, und der steht auf ${warnung.stand}.`;
}
