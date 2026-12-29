/**
 * Die Merkmale, nach denen gefiltert und gruppiert wird, und ihre Werte je
 * Einheit (KONZEPT-S1-AUSBAU.md §6).
 *
 * Ein Merkmal liefert je Einheit null, einen oder mehrere Werte mit Schlüssel
 * und Anzeigetext. „Ohne Angabe“ ist ein eigener Wert (leerer Schlüssel): Wer
 * nach Herkunft gruppiert, darf eine Einheit ohne Herkunft nicht verlieren.
 */

import { THW_EINHEITSTYPEN, THW_FAHRZEUGTYPEN } from "@bos/vokabulare";

import { ebeneTitel, organisationTitel, schichtTitel, spaltenwertTitel, zeitpunktText } from "../beschriftungen.js";
import { herkunftText } from "../kennzahlen.js";
import type { Id } from "../werte.js";
import type { EinheitZustand } from "../zustand.js";
import { vorlage } from "../vorlagen/index.js";
import { passtZurSpaltenart } from "../zug-werte.js";
import type { Einheitenindex } from "./einheitenindex.js";
import { OV_WORT } from "./herkunft.js";
import { vergleichsschluessel, type Merkmalwert } from "./qualifikation.js";
import { eigeneSpalten, spaltenwertText } from "./spalten.js";

export const FILTERMERKMALE = [
  "qualifikation",
  "fahrerlaubnis",
  "fahrzeugtyp",
  "herkunft",
  "einheitstyp",
  "organisation",
  "abschnitt",
  "zug",
  "ebene",
  "schicht",
  "spalte",
] as const;
export type Filtermerkmal = (typeof FILTERMERKMALE)[number];

export const GRUPPENMERKMALE = ["herkunft", "einheitstyp", "status", "organisation", "zug", "funkrufnummer", "spalte"] as const;
export type Gruppenmerkmal = (typeof GRUPPENMERKMALE)[number];

export type Merkmal = Filtermerkmal | Gruppenmerkmal;

const MERKMAL_TITEL: Readonly<Record<Merkmal, string>> = {
  qualifikation: "Qualifikation",
  fahrerlaubnis: "Fahrerlaubnis",
  fahrzeugtyp: "Fahrzeugtyp",
  herkunft: "Herkunft",
  einheitstyp: "Einheitstyp",
  organisation: "Organisation",
  abschnitt: "Bereich",
  zug: "Zug",
  ebene: "Gliederungsebene",
  schicht: "Schicht",
  status: "Status",
  funkrufnummer: "Hintere Funkrufnummer",
  spalte: "Eigene Spalte",
};

/** Wie das Merkmal heißt; bei einer eigenen Spalte ihr Name. */
export function merkmalTitel(index: Einheitenindex, merkmal: Merkmal, spalteId?: Id): string {
  if (merkmal !== "spalte" || spalteId === undefined) return MERKMAL_TITEL[merkmal];
  return eigeneSpalten(index.zustand, { mitEntfernten: true }).find((s) => s.spalteId === spalteId)?.name ?? spalteId;
}

/** Der Wert „ohne Angabe“. */
export const OHNE_ANGABE = "";

export function ohneAngabeTitel(merkmal: Merkmal): string {
  if (merkmal === "zug") return "ohne Zug";
  if (merkmal === "funkrufnummer") return "ohne Funkrufnummer";
  if (merkmal === "qualifikation" || merkmal === "fahrerlaubnis") return "Personen nicht erfasst";
  if (merkmal === "fahrzeugtyp") return "ohne Fahrzeuge";
  return "ohne Angabe";
}

function text(wert: unknown): string {
  return typeof wert === "string" ? wert.trim() : "";
}

function einWert(wert: unknown, titel: (wert: string) => string): readonly Merkmalwert[] {
  const t = text(wert);
  return t === "" ? [] : [{ wert: t, titel: titel(t) }];
}

/** Kürzel und Langname des Vokabulars auf denselben Eintrag, nach Schlüssel ohne Schreibung. */
function verzeichnis(eintraege: readonly { readonly kurz: string; readonly name: string }[], titel: (e: { kurz: string; name: string }) => string): ReadonlyMap<string, Merkmalwert> {
  const karte = new Map<string, Merkmalwert>();
  for (const eintrag of eintraege) {
    const wert = { wert: `v:${eintrag.kurz}`, titel: titel(eintrag) };
    for (const form of [eintrag.kurz, eintrag.name].map(vergleichsschluessel)) if (!karte.has(form)) karte.set(form, wert);
  }
  return karte;
}

const EINHEITSTYPEN = verzeichnis(THW_EINHEITSTYPEN, (e) => e.name);
const FAHRZEUGTYPEN = verzeichnis(THW_FAHRZEUGTYPEN, (e) => (e.kurz === e.name ? e.kurz : `${e.kurz} (${e.name})`));

function ausVerzeichnis(karte: ReadonlyMap<string, Merkmalwert>, roh: string): Merkmalwert {
  const schluessel = vergleichsschluessel(roh);
  return karte.get(schluessel) ?? { wert: `t:${schluessel}`, titel: roh };
}

/** Der Typ eines Fahrzeugs; Kürzel und Langname des Vokabulars sind ein Wert. */
export function fahrzeugtyp(roh: unknown): Merkmalwert | undefined {
  const t = text(roh);
  return t === "" ? undefined : ausVerzeichnis(FAHRZEUGTYPEN, t);
}

interface Stufe {
  readonly art?: unknown;
  readonly name?: unknown;
}

function obersteStufe(einheit: EinheitZustand): Stufe | undefined {
  const hierarchie = einheit.hierarchie?.wert as unknown;
  return Array.isArray(hierarchie) ? (hierarchie[0] as Stufe | undefined) : undefined;
}

/** Gehört die Herkunft zu einem Ortsverband des THW? Ein „JUH OV Ahlhorn“ ist keiner. */
function istThwOv(einheit: EinheitZustand, stufe: Stufe): boolean {
  if (einheit.organisation.wert !== "THW") return false;
  return /^(?:ortsverband|ov)$/iu.test(text(stufe.art)) || OV_WORT.test(text(stufe.name));
}

function herkunft(index: Einheitenindex, einheit: EinheitZustand): readonly Merkmalwert[] {
  const stufe = obersteStufe(einheit);
  const name = text(stufe?.name);
  if (stufe === undefined || name === "") return [];
  if (istThwOv(einheit, stufe)) {
    const ort = index.ortsverband(name) ?? name.replace(OV_WORT, "");
    return [{ wert: `ov:${vergleichsschluessel(ort)}`, titel: `OV ${ort}` }];
  }
  const titel = herkunftText(einheit);
  return [{ wert: `h:${vergleichsschluessel(titel)}`, titel }];
}

/**
 * Der Einheitstyp: aus der Vorlage, sonst aus der Bezeichnung ohne den Ort
 * der Herkunft. Der Bogen setzt „Bergungsgruppe Varel“ aus Typ und Ort
 * zusammen; ohne diesen Schnitt stünde jede Bergungsgruppe in einer eigenen
 * Gruppe.
 */
function einheitstyp(einheit: EinheitZustand): readonly Merkmalwert[] {
  const vorlageId = text(einheit.vorlageId?.wert);
  const gewaehlt = vorlageId === "" ? undefined : vorlage(vorlageId);
  if (gewaehlt !== undefined) return [ausVerzeichnis(EINHEITSTYPEN, gewaehlt.lang ?? gewaehlt.bezeichnung)];
  const bezeichnung = text(einheit.bezeichnung.wert);
  if (bezeichnung === "") return [];
  const ort = text(obersteStufe(einheit)?.name);
  return [ausVerzeichnis(EINHEITSTYPEN, ohneOrt(bezeichnung, [ort, ort.replace(OV_WORT, "")]))];
}

function ohneOrt(bezeichnung: string, orte: readonly string[]): string {
  for (const ort of orte) {
    if (ort === "" || !bezeichnung.toLocaleLowerCase("de").endsWith(` ${ort.toLocaleLowerCase("de")}`)) continue;
    const rest = bezeichnung.slice(0, -ort.length).trim().replace(/\s+(?:OV|Ortsverband)$/iu, "");
    if (rest !== "") return rest;
  }
  return bezeichnung;
}

function einheitName(einheit: EinheitZustand): string {
  return text(einheit.bezeichnung.wert) || einheit.id;
}

/** Vom obersten Zug bis zur Einheit selbst. */
export function vorfahren(index: Einheitenindex, einheit: EinheitZustand): readonly EinheitZustand[] {
  const kette: EinheitZustand[] = [];
  for (let id = einheit.wirksameUebergeordneteId; id !== undefined; id = kette[0]?.wirksameUebergeordneteId) {
    const zug = index.zustand.einheiten[id];
    if (zug === undefined || kette.includes(zug)) break;
    kette.unshift(zug);
  }
  return kette;
}

/** Alle Züge, zu denen die Einheit gehört; ein Zug gehört zu sich selbst. */
function zuege(index: Einheitenindex, einheit: EinheitZustand): readonly Merkmalwert[] {
  const kette = [...vorfahren(index, einheit), ...(einheit.teileinheitIds.length > 0 ? [einheit] : [])];
  return kette.map((e) => ({ wert: e.id, titel: einheitName(e) }));
}

/**
 * Die hintere Zahl des Funkrufnamens: bei „Heros Oldenburg 22/51“ die 51. Sie
 * nennt die Art des Fahrzeugs und fasst gleiche Kräfte über Orte hinweg
 * zusammen. Bei drei Zahlen („Florian Ammerland 15/17/1“) steht die Art in der
 * Mitte, die letzte ist die laufende Nummer.
 */
export function hintereFunkrufnummer(funkrufname: string): string | undefined {
  const zahlen = /(?:^|\s)(\d+(?:\s*\/\s*\d+){1,3})\s*$/u.exec(funkrufname)?.[1]?.split("/").map((z) => z.trim());
  return zahlen === undefined ? undefined : zahlen[1];
}

function funkrufnummer(index: Einheitenindex, einheit: EinheitZustand): readonly Merkmalwert[] {
  const nummer = hintereFunkrufnummer(index.funkrufname(einheit));
  return nummer === undefined ? [] : [{ wert: String(Number(nummer)), titel: `…/${nummer}` }];
}

function spaltenwert(index: Einheitenindex, einheit: EinheitZustand, spalteId: Id | undefined): readonly Merkmalwert[] {
  const spalte = eigeneSpalten(index.zustand, { mitEntfernten: true }).find((s) => s.spalteId === spalteId);
  const wert = spalteId === undefined ? undefined : einheit.spaltenwerte?.[spalteId]?.wert;
  if (spalte === undefined || wert === null || wert === undefined || wert === "") return [];
  // Zeitpunkte zählen nach Tagen: Minutengenau stünde jede Einheit für sich.
  if (spalte.art === "ZEITPUNKT" && typeof wert === "string" && passtZurSpaltenart(spalte.art, wert)) {
    const tag = zeitpunktText(wert).slice(0, 10);
    // Der Schlüssel aus dem angezeigten Tag (Ortszeit), Jahr voran, damit er sich ordnen lässt.
    return [{ wert: tag.split(".").reverse().join("-"), titel: tag }];
  }
  const titel = spaltenwertText(spalte.art, wert).trim();
  return titel === "" ? [] : [{ wert: titel.toLocaleLowerCase("de"), titel }];
}

function eindeutig(werte: readonly Merkmalwert[]): readonly Merkmalwert[] {
  return [...new Map(werte.map((w) => [w.wert, w])).values()];
}

type Leser = (index: Einheitenindex, einheit: EinheitZustand, spalteId: Id | undefined) => readonly Merkmalwert[];

const LESER: Readonly<Record<Merkmal, Leser>> = {
  qualifikation: (index, e) => eindeutig(index.personen(e.id).flatMap((p) => index.qualifikationen(p))),
  fahrerlaubnis: (index, e) => eindeutig(index.personen(e.id).flatMap((p) => index.fahrerlaubnisse(p))),
  fahrzeugtyp: (index, e) => eindeutig(index.fahrzeuge(e.id).flatMap((f) => fahrzeugtyp(f.typ?.wert) ?? [])),
  herkunft,
  einheitstyp: (_index, e) => einheitstyp(e),
  organisation: (_index, e) => einWert(e.organisation.wert, organisationTitel),
  abschnitt: (index, e) => [{ wert: e.wirksamerAbschnittId, titel: text(index.zustand.abschnitte[e.wirksamerAbschnittId]?.name.wert) || e.wirksamerAbschnittId }],
  zug: zuege,
  ebene: (_index, e) => einWert(e.ebene.wert, ebeneTitel),
  schicht: (_index, e) => einWert(e.schicht?.wert, schichtTitel),
  status: (_index, e) => einWert(e.status.wert, (w) => spaltenwertTitel("status", w)),
  funkrufnummer,
  spalte: spaltenwert,
};

/** Die Werte einer Einheit zu einem Merkmal; leer heißt „ohne Angabe“. */
export function merkmalwerte(index: Einheitenindex, einheit: EinheitZustand, merkmal: Merkmal, spalteId?: Id): readonly Merkmalwert[] {
  return LESER[merkmal](index, einheit, spalteId);
}
