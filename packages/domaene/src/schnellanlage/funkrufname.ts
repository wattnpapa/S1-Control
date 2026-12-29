/**
 * Ein THW-Funkrufname als Text → Teileinheit, Fahrzeug oder Funktion, Ort.
 *
 * „Heros Musterstadt 21/10“, „Musterstadt 21 / 10“, „heros bad zwischenahn
 * 22/51“. Das Kennwort darf fehlen; gesprochen wird es trotzdem und steht
 * deshalb im Ergebnis. Die Folge „00“ wird nicht gesprochen: „21/00“ und
 * „21“ meinen dieselbe Funkstelle, die Teileinheit selbst.
 */

import { FUNKRUF_KENNWOERTER } from "@bos/vokabulare";

import { teileinheitZu, zielZu, type Teileinheit } from "./kennzahlen.js";
import { leseOrt } from "./ort.js";
import type { Funkrufziel, Schnellhinweis, Schnellort, Schnellvorschlag } from "./typen.js";
import { wortliste } from "./worte.js";

const HEROS = "Heros";

/** Zwei Kennzahlen am Ende, Leerzeichen um den Schrägstrich erlaubt. */
const ZWEI_ZAHLEN = /^(.*?)\s*(?<!\d)(\d{1,3})\s*[/⁄∕]\s*(\d{1,3})$/su;
/** Eine Kennzahl allein: nur mit vorangestelltem Kennwort eindeutig ein Funkrufname. */
const EINE_ZAHL = /^((?:thw\s+)?heros\b.*?)\s+(\d{2})$/isu;
/** Alles, was wie ein Funkrufname endet, auch wenn die Zahlen nicht passen. */
const ZAHLENENDE = /\d+\s*[/⁄∕]\s*\d+(?:\s*[/⁄∕]\s*\d+)*$/u;

interface Zerlegung {
  readonly davor: string;
  readonly erste: number;
  readonly zweite: number;
}

function zerlege(text: string): Zerlegung | undefined {
  const treffer = ZWEI_ZAHLEN.exec(text) ?? EINE_ZAHL.exec(text);
  // „21/10/1“ hat drei Zahlen: Welche zwei gälten, wäre geraten.
  if (treffer === null || /\d\s*[/⁄∕]?$/u.test(treffer[1] ?? "")) return undefined;
  return { davor: treffer[1] ?? "", erste: Number(treffer[2]), zweite: Number(treffer[3] ?? 0) };
}

/** Das Kennwort einer anderen Organisation am Textanfang („Florian“). */
function fremdesKennwort(text: string): string | undefined {
  const [erstes] = wortliste(text);
  return FUNKRUF_KENNWOERTER.find((eintrag) => eintrag.kurz !== HEROS && wortliste(eintrag.kurz)[0] === erstes)?.name;
}

function abgewiesen(hinweis: Schnellhinweis): Schnellvorschlag {
  return { art: "NICHT_ERKANNT", organisation: "THW", alternativen: [], hinweise: [hinweis] };
}

function deutungen(teileinheit: Teileinheit): Schnellhinweis[] {
  const { alternativen, vorlage, kennzahl, name } = teileinheit;
  if (vorlage === undefined) {
    return [{ art: "AUSKUNFT", text: `Die ${String(kennzahl)} steht für „${name}“. Dafür gibt es keine Vorlage; Ebene und Stärke bitte von Hand eintragen.` }];
  }
  if (alternativen.length === 0) return [];
  const namen = alternativen.map((eintrag) => eintrag.bezeichnung).join(", ");
  return [{ art: "MEHRDEUTIG", text: `Die ${String(kennzahl)} kann auch ${namen} sein.` }];
}

/** „OV Musterstadt“ — bei einer Dienststelle, die kein Ortsverband ist, deren Kurzform. */
function herkunftVon(teileinheit: Teileinheit, ort: Schnellort): string {
  const dienststelle = teileinheit.vorlage === undefined && teileinheit.kennzahl >= 81 && teileinheit.kennzahl <= 85;
  return `${dienststelle ? teileinheit.kurz : "OV"} ${ort.name}`;
}

function ortsteil(teileinheit: Teileinheit, ort: Schnellort | undefined, teile: readonly number[], gueltig: boolean): Partial<Schnellvorschlag> {
  if (ort === undefined) return {};
  return {
    ort,
    herkunft: herkunftVon(teileinheit, ort),
    // Ein Name mit einer Zahl, die es nicht gibt, wird nicht in die Akte vorgeschlagen.
    ...(gueltig ? { funkrufname: { kennwort: HEROS, eigenerStandort: true, ort: ort.name, teile } } : {}),
  };
}

function zielteil(zweite: number, teileinheit: Teileinheit): { ziel?: Funkrufziel; hinweise: readonly Schnellhinweis[]; gueltig: boolean } {
  if (zweite === 0) return { hinweise: [], gueltig: true };
  const lesung = zielZu(zweite, teileinheit);
  return { ...lesung, gueltig: lesung.ziel !== undefined };
}

function ausZahlen({ davor, erste, zweite }: Zerlegung): Schnellvorschlag {
  const teileinheit = teileinheitZu(erste);
  if (teileinheit === undefined) {
    return abgewiesen({ art: "UNGUELTIG", text: `Die erste Kennzahl ${String(erste)} ist beim THW nicht belegt. Den Funkrufnamen bitte prüfen.` });
  }
  const { ziel, hinweise: zielhinweise, gueltig } = zielteil(zweite, teileinheit);
  const { ort, hinweise: ortshinweise } = leseOrt(davor.replace(/^\s*(?:thw\s+)?heros\b/iu, ""));
  const kurz = teileinheit.bezeichnung ?? teileinheit.vorlage?.bezeichnung ?? teileinheit.kurz;
  return {
    art: "FUNKRUFNAME",
    organisation: "THW",
    ...(teileinheit.vorlage === undefined ? {} : { vorlageId: teileinheit.vorlage.id }),
    alternativen: teileinheit.alternativen.map((eintrag) => eintrag.id),
    bezeichnung: ort === undefined ? kurz : `${kurz} ${ort.name}`,
    ...ortsteil(teileinheit, ort, zweite === 0 ? [erste] : [erste, zweite], gueltig),
    ...(ziel === undefined ? {} : { ziel }),
    hinweise: [...deutungen(teileinheit), ...zielhinweise, ...ortshinweise],
  };
}

/**
 * Liest den Text als Funkrufnamen; `undefined`, wenn er keiner ist und eine
 * Kurzbezeichnung sein kann.
 */
export function ausFunkrufname(text: string): Schnellvorschlag | undefined {
  const zerlegt = zerlege(text);
  if (zerlegt === undefined && !ZAHLENENDE.test(text) && !/^(?:thw\s+)?heros\b/iu.test(text)) return undefined;
  const fremd = fremdesKennwort(text);
  if (fremd !== undefined) return abgewiesen({ art: "NICHT_ERKANNT", text: `„${fremd}“: Die Schnellanlage kennt nur Funkrufnamen des THW.` });
  if (zerlegt === undefined) {
    return abgewiesen({ art: "NICHT_ERKANNT", text: "Ein THW-Funkrufname endet auf zwei Kennzahlen, zum Beispiel „Heros Musterstadt 21/10“." });
  }
  return ausZahlen(zerlegt);
}
