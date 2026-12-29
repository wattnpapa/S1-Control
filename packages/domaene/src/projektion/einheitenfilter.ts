/**
 * Filter über beliebige Merkmale und die Zählung der Treffer
 * (KONZEPT-S1-AUSBAU.md §6).
 *
 * Innerhalb einer Bedingung gilt „oder“ (AGT oder CBRN), zwischen den
 * Bedingungen „und“ (AGT und OV Oldenburg). Bei Qualifikation und
 * Fahrerlaubnis ist die Einheit der Treffer, gezählt werden die Personen.
 *
 * **Eine Teilsumme darf niemand für die Lage halten.** Trifft der Filter eine
 * Teileinheit, deren Köpfe beim Zug zählen, stünde in der Summe null, obwohl
 * neun Leute gemeint sind; sie nachzuzählen hieße, sie doppelt zu zählen,
 * sobald der Zug auch im Treffer ist. Deshalb stehen sie getrennt daneben
 * ({@link NichtGezaehlt}).
 */

import { zaehlklasse, zaehlstand, type Zaehlstand } from "../kennzahlen.js";
import type { Id, Staerke } from "../werte.js";
import type { EinheitZustand, PersonZustand, Zustand } from "../zustand.js";
import type { Einheitenindex } from "./einheitenindex.js";
import { fahrzeugtyp, merkmalTitel, merkmalwerte, ohneAngabeTitel, vorfahren, OHNE_ANGABE, type Filtermerkmal } from "./einheitenmerkmale.js";
import type { Merkmalwert } from "./qualifikation.js";
import { alleTeileinheiten, teileinheitenSumme } from "./zug.js";
import { zugwarnungenBei, type Zugwarnung } from "./zugwarnung.js";

/** Eine Bedingung des Filters. Leere `werte` ohne Grenzen lassen alles durch. */
export interface Filterbedingung {
  readonly merkmal: Filtermerkmal;
  /** Nur bei `spalte`: welche eigene Spalte. */
  readonly spalteId?: Id | undefined;
  /** Einer davon genügt; der leere Wert heißt „ohne Angabe“. */
  readonly werte: readonly string[];
  /** Nur bei einer Zahlenspalte: Grenzen, beide einschließlich. */
  readonly mindestens?: number | undefined;
  readonly hoechstens?: number | undefined;
}

/** Köpfe oder Stückzahlen nach der einen Zählregel getrennt. */
export interface Klassenzahl {
  readonly ist: number;
  readonly erwartet: number;
  readonly beendet: number;
}

/** Wie viele Personen oder Fahrzeuge eine Bedingung trifft. */
export interface Merkmalzahl extends Klassenzahl {
  readonly art: "personen" | "fahrzeuge";
  readonly merkmal: Filtermerkmal;
  /** „Atemschutzgeräteträger/in (AGT)“, bei mehreren Werten mit „oder“ verbunden. */
  readonly titel: string;
}

/** Köpfe von Treffern, die nicht in der Summe stehen, weil sie an anderer Stelle zählen. */
export interface NichtGezaehlt {
  /** Teileinheiten im Treffer, deren Köpfe der Zug (nicht im Treffer) meldet. */
  readonly beimZug: Einheitenkoepfe;
  /** Züge im Treffer, deren Köpfe bei Teileinheiten zählen, die nicht im Treffer sind. */
  readonly beiTeileinheiten: Einheitenkoepfe;
}

export interface Einheitenkoepfe {
  readonly einheiten: number;
  readonly ist: number;
  readonly erwartet: number;
}

/** Eine Bedingung im Klartext — für Marken, Ausdruck und Tabellenkopf. */
export interface Bedingungstext {
  readonly merkmal: Filtermerkmal;
  readonly spalteId?: Id;
  readonly titel: string;
  readonly werte: readonly Merkmalwert[];
  /** „Qualifikation: Atemschutzgeräteträger/in (AGT) oder CBRN-Helfer/in (CBRN)“. */
  readonly text: string;
}

export interface Filterergebnis {
  readonly bedingungen: readonly Bedingungstext[];
  /** Die Treffer nach der einen Zählregel. */
  readonly stand: Zaehlstand;
  readonly nichtGezaehlt: NichtGezaehlt;
  /** Züge, deretwegen Köpfe unter den Treffern in der Ist-Stärke fehlen. */
  readonly zugwarnungen: readonly Zugwarnung[];
  /** Je Bedingung über Personen oder Fahrzeuge eine Zahl. */
  readonly zahlen: readonly Merkmalzahl[];
  /**
   * Nur mit einer Bedingung über Personen: Einheiten mit Kräften, zu denen
   * keine Personen erfasst sind — über sie sagt der Filter nichts.
   */
  readonly ohnePersonen?: Einheitenkoepfe;
}

const PERSONENMERKMALE: ReadonlySet<Filtermerkmal> = new Set(["qualifikation", "fahrerlaubnis"]);

export function istPersonenmerkmal(merkmal: Filtermerkmal): boolean {
  return PERSONENMERKMALE.has(merkmal);
}

function hatGrenze(bedingung: Filterbedingung): boolean {
  return bedingung.mindestens !== undefined || bedingung.hoechstens !== undefined;
}

/** Nur Bedingungen, die etwas einschränken. */
export function wirksameBedingungen(bedingungen: readonly Filterbedingung[] = []): readonly Filterbedingung[] {
  return bedingungen.filter((b) => b.werte.length > 0 || hatGrenze(b));
}

function inGrenzen(einheit: EinheitZustand, bedingung: Filterbedingung): boolean {
  const wert = bedingung.spalteId === undefined ? undefined : einheit.spaltenwerte?.[bedingung.spalteId]?.wert;
  if (typeof wert !== "number") return false;
  return wert >= (bedingung.mindestens ?? -Infinity) && wert <= (bedingung.hoechstens ?? Infinity);
}

export function erfuellt(index: Einheitenindex, einheit: EinheitZustand, bedingung: Filterbedingung): boolean {
  if (hatGrenze(bedingung) && inGrenzen(einheit, bedingung)) return true;
  if (bedingung.werte.length === 0) return false;
  const werte = merkmalwerte(index, einheit, bedingung.merkmal, bedingung.spalteId);
  if (bedingung.werte.includes(OHNE_ANGABE) && istOhneAngabe(index, einheit, bedingung.merkmal, werte)) return true;
  return werte.some((w) => bedingung.werte.includes(w.wert));
}

/** Bei Personenmerkmalen heißt „ohne Angabe“: keine Personen erfasst — nicht: niemand hat die Qualifikation. */
export function istOhneAngabe(index: Einheitenindex, einheit: EinheitZustand, merkmal: Filtermerkmal, werte: readonly Merkmalwert[]): boolean {
  if (istPersonenmerkmal(merkmal)) return ohnePersonenerfassung(index, einheit);
  return werte.length === 0;
}

/** Einheiten, die alle Bedingungen erfüllen. */
export function filtere(index: Einheitenindex, einheiten: readonly EinheitZustand[], bedingungen: readonly Filterbedingung[]): readonly EinheitZustand[] {
  return bedingungen.length === 0 ? einheiten : einheiten.filter((e) => bedingungen.every((b) => erfuellt(index, e, b)));
}

function koepfe(s: Staerke): number {
  return s.fuehrer + s.unterfuehrer + s.mannschaft;
}

/** Köpfe gemeldet, aber weder an der Einheit noch an ihren Teileinheiten Personen erfasst. */
function ohnePersonenerfassung(index: Einheitenindex, einheit: EinheitZustand): boolean {
  if (index.personen(einheit.id).length > 0 || !einheit.staerkeZaehlt || koepfe(einheit.gemeldeteStaerke) === 0) return false;
  return alleTeileinheiten(index.zustand, einheit.id).every((teil) => index.personen(teil.id).length === 0);
}

type Zaehler = { einheiten: number; ist: number; erwartet: number };

function zaehle(zaehler: Zaehler, zustand: Zustand, einheit: EinheitZustand, anzahl: number): void {
  const klasse = zaehlklasse(zustand, einheit);
  if (klasse !== "ist" && klasse !== "erwartet") return;
  zaehler.einheiten += 1;
  zaehler[klasse] += anzahl;
}

function eigeneKoepfe(zustand: Zustand, einheit: EinheitZustand): number {
  const ausTeilen = einheit.wirksameStaerkeQuelle === "TEILE" && einheit.teileinheitIds.length > 0;
  return koepfe(ausTeilen ? teileinheitenSumme(zustand, einheit) : einheit.gemeldeteStaerke);
}

/**
 * Was die Treffer an Köpfen haben, ohne dass die Summe sie nennt.
 *
 * Ist ein Zug über der Teileinheit selbst im Treffer, sind ihre Köpfe über
 * ihn gezählt oder über ihn ausgewiesen; sie noch einmal zu nennen, wäre die
 * Doppelzählung, die diese Zahl verhindern soll.
 */
export function nichtGezaehlt(index: Einheitenindex, treffer: readonly EinheitZustand[]): NichtGezaehlt {
  const { zustand } = index;
  const drin = new Set(treffer.map((e) => e.id));
  const beimZug: Zaehler = { einheiten: 0, ist: 0, erwartet: 0 };
  const beiTeileinheiten: Zaehler = { einheiten: 0, ist: 0, erwartet: 0 };
  for (const einheit of treffer) {
    if (einheit.staerkeZaehlt) continue;
    const kette = vorfahren(index, einheit);
    if (kette.some((zug) => drin.has(zug.id))) continue;
    if (kette.some((zug) => zug.wirksameStaerkeQuelle === "EIGEN")) {
      zaehle(beimZug, zustand, einheit, eigeneKoepfe(zustand, einheit));
      continue;
    }
    for (const teil of alleTeileinheiten(zustand, einheit.id)) {
      if (teil.staerkeZaehlt && !drin.has(teil.id)) zaehle(beiTeileinheiten, zustand, teil, koepfe(teil.wirksameStaerke));
    }
  }
  return { beimZug, beiTeileinheiten };
}

function personHat(index: Einheitenindex, person: PersonZustand, bedingung: Filterbedingung): boolean {
  const werte = bedingung.merkmal === "qualifikation" ? index.qualifikationen(person) : index.fahrerlaubnisse(person);
  return werte.some((w) => bedingung.werte.includes(w.wert));
}

function anzahlIn(index: Einheitenindex, einheit: EinheitZustand, bedingung: Filterbedingung): number {
  if (istPersonenmerkmal(bedingung.merkmal)) return index.personen(einheit.id).filter((p) => personHat(index, p, bedingung)).length;
  return index.fahrzeuge(einheit.id).filter((f) => bedingung.werte.includes(fahrzeugtyp(f.typ?.wert)?.wert ?? OHNE_ANGABE)).length;
}

/** Personen und Fahrzeuge, die die Bedingungen treffen, je Zählklasse ihrer Einheit. */
export function merkmalzahlen(index: Einheitenindex, treffer: readonly EinheitZustand[], bedingungen: readonly Filterbedingung[], texte: readonly Bedingungstext[]): readonly Merkmalzahl[] {
  return bedingungen.flatMap((bedingung, i) => {
    const art = istPersonenmerkmal(bedingung.merkmal) ? "personen" : bedingung.merkmal === "fahrzeugtyp" ? "fahrzeuge" : undefined;
    const benannt = texte[i]?.werte.filter((w) => w.wert !== OHNE_ANGABE) ?? [];
    if (art === undefined || benannt.length === 0) return [];
    const zahl = { ist: 0, erwartet: 0, beendet: 0 };
    for (const einheit of treffer) {
      const klasse = zaehlklasse(index.zustand, einheit);
      if (klasse !== "ausserhalb") zahl[klasse] += anzahlIn(index, einheit, bedingung);
    }
    return [{ art, merkmal: bedingung.merkmal, titel: benannt.map((w) => w.titel).join(" oder "), ...zahl }];
  });
}

const zahlText = (zahl: number): string => String(zahl).replace(".", ",");

function grenzText({ mindestens, hoechstens }: Filterbedingung): string | undefined {
  if (mindestens !== undefined && hoechstens !== undefined) return `${zahlText(mindestens)} bis ${zahlText(hoechstens)}`;
  if (mindestens !== undefined) return `mindestens ${zahlText(mindestens)}`;
  return hoechstens === undefined ? undefined : `höchstens ${zahlText(hoechstens)}`;
}

/**
 * Die Bedingung in Worten. Die Titel kommen aus dem Einsatz; ein Wert, den
 * dort niemand mehr trägt, steht mit seinem Schlüssel da, statt zu
 * verschwinden — die Bedingung gilt ja weiter.
 */
export function bedingungstext(index: Einheitenindex, bedingung: Filterbedingung, titel: ReadonlyMap<string, string>): Bedingungstext {
  const werte = bedingung.werte.map((wert) => ({
    wert,
    titel: wert === OHNE_ANGABE ? ohneAngabeTitel(bedingung.merkmal) : (titel.get(wert) ?? wert.replace(/^[a-z]+:/u, "")),
  }));
  const name = merkmalTitel(index, bedingung.merkmal, bedingung.spalteId);
  const teile = [grenzText(bedingung), ...werte.map((w) => w.titel)].filter((t): t is string => t !== undefined);
  return {
    merkmal: bedingung.merkmal,
    ...(bedingung.spalteId === undefined ? {} : { spalteId: bedingung.spalteId }),
    titel: name,
    werte,
    text: `${name}: ${teile.join(" oder ")}`,
  };
}

/** Schlüssel → Anzeigetext aller Werte, die im Einsatz vorkommen. */
export function titelverzeichnis(index: Einheitenindex, bedingung: Filterbedingung): ReadonlyMap<string, string> {
  const titel = new Map<string, string>();
  for (const einheit of Object.values(index.zustand.einheiten)) {
    for (const w of merkmalwerte(index, einheit, bedingung.merkmal, bedingung.spalteId)) if (!titel.has(w.wert)) titel.set(w.wert, w.titel);
  }
  return titel;
}

/**
 * Zählt die Treffer.
 *
 * @param umfeld die Einheiten, auf die der Filter angewandt wurde — für die
 *   Einheiten ohne Personen, die unter den Treffern nicht stehen können.
 */
export function filterergebnis(index: Einheitenindex, umfeld: readonly EinheitZustand[], treffer: readonly EinheitZustand[], bedingungen: readonly Filterbedingung[]): Filterergebnis {
  const texte = bedingungen.map((b) => bedingungstext(index, b, titelverzeichnis(index, b)));
  const uebrige = bedingungen.filter((b) => !istPersonenmerkmal(b.merkmal));
  const ohne: Zaehler = { einheiten: 0, ist: 0, erwartet: 0 };
  if (uebrige.length < bedingungen.length) {
    for (const einheit of filtere(index, umfeld, uebrige)) {
      if (ohnePersonenerfassung(index, einheit)) zaehle(ohne, index.zustand, einheit, koepfe(einheit.wirksameStaerke));
    }
  }
  return {
    bedingungen: texte,
    stand: zaehlstand(index.zustand, treffer),
    nichtGezaehlt: nichtGezaehlt(index, treffer),
    zugwarnungen: zugwarnungenBei(index.zustand, treffer),
    zahlen: merkmalzahlen(index, treffer, bedingungen, texte),
    ...(uebrige.length === bedingungen.length ? {} : { ohnePersonen: ohne }),
  };
}
