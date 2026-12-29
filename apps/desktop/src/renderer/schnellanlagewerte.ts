/**
 * Was in den Feldern der Anlagemaske steht, solange die Schnellanlage mitredet.
 *
 * Gehalten wird nicht der Feldinhalt, sondern woher er kommt: der Text der
 * Schnellanlage und das, was der Bediener **von Hand** gesetzt hat. Der
 * angezeigte Wert folgt daraus — von Hand Gesetztes gilt immer, sonst der
 * Vorschlag. Damit kann ein neuer Vorschlag nichts überschreiben, was jemand
 * getippt hat, und es braucht keine Regel, wann welches Feld nachgezogen wird.
 * Wo beide auseinandergehen, nennt `abweichungen` es, und der Bediener
 * entscheidet.
 */

import { funkrufnameText, schnellvorschlag, vorlage, type Schnellvorschlag } from "@s1/domaene";

export type Schnellfeld = "vorlageId" | "bezeichnung" | "herkunft" | "funkrufname";

export const SCHNELLFELDER: readonly Schnellfeld[] = ["vorlageId", "bezeichnung", "herkunft", "funkrufname"];

export interface Schnellzustand {
  readonly text: string;
  /** Die Wahl unter mehreren Deutungen; sie gilt nur für den Text, zu dem sie getroffen wurde. */
  readonly wahl?: { readonly zu: string; readonly vorlageId: string };
  readonly vonHand: Partial<Readonly<Record<Schnellfeld, string>>>;
}

export function schnellzustand(herkunft = ""): Schnellzustand {
  return { text: "", vonHand: herkunft === "" ? {} : { herkunft } };
}

export function mitText(zustand: Schnellzustand, text: string): Schnellzustand {
  return { ...zustand, text };
}

/** Eine der genannten Deutungen wählen. Eine Vorlage von Hand träte davor und fällt deshalb weg. */
export function mitDeutung(zustand: Schnellzustand, vorlageId: string): Schnellzustand {
  return { ...ohneHand(zustand, "vorlageId"), wahl: { zu: zustand.text, vorlageId } };
}

export function vonHandGesetzt(zustand: Schnellzustand, feld: Schnellfeld, wert: string): Schnellzustand {
  return { ...zustand, vonHand: { ...zustand.vonHand, [feld]: wert } };
}

/** Gibt das Feld dem Vorschlag zurück. */
export function ohneHand(zustand: Schnellzustand, feld: Schnellfeld): Schnellzustand {
  const vonHand = { ...zustand.vonHand };
  delete vonHand[feld];
  return { ...zustand, vonHand };
}

function vorgeschlageneVorlage(zustand: Schnellzustand, vorschlag: Schnellvorschlag | undefined): string {
  if (zustand.wahl !== undefined && zustand.wahl.zu === zustand.text) return zustand.wahl.vorlageId;
  return vorschlag?.vorlageId ?? "";
}

/** Die Bezeichnung zur Vorlage, die gilt: Wer statt „B“ die „B (ASH)“ wählt, bekommt sie auch im Namen. */
function vorgeschlageneBezeichnung(vorschlag: Schnellvorschlag | undefined, vorlageId: string): string {
  if (vorschlag === undefined || vorlageId === "") return "";
  if (vorlageId === vorschlag.vorlageId) return vorschlag.bezeichnung ?? "";
  // Ohne Ort trägt die Einheit den Namen ihrer Vorlage; das ist der leere Wert.
  if (vorschlag.ort === undefined) return "";
  return `${vorlage(vorlageId)?.bezeichnung ?? ""} ${vorschlag.ort.name}`;
}

/** Der Vorschlag je Feld; leer, wo es keinen gibt. */
export function vorgeschlagen(zustand: Schnellzustand): Readonly<Record<Schnellfeld, string>> {
  const vorschlag = schnellvorschlag(zustand.text);
  const vorlageId = vorgeschlageneVorlage(zustand, vorschlag);
  return {
    vorlageId,
    bezeichnung: vorgeschlageneBezeichnung(vorschlag, zustand.vonHand.vorlageId ?? vorlageId),
    herkunft: vorschlag?.herkunft ?? "",
    funkrufname: funkrufnameText(vorschlag?.funkrufname) ?? "",
  };
}

/** Was in den Feldern steht. */
export function feldwerte(zustand: Schnellzustand): Readonly<Record<Schnellfeld, string>> {
  return { ...vorgeschlagen(zustand), ...zustand.vonHand };
}

export interface Abweichung {
  readonly feld: Schnellfeld;
  readonly vorschlag: string;
}

/** Felder, in denen von Hand etwas anderes steht als vorgeschlagen. */
export function abweichungen(zustand: Schnellzustand): readonly Abweichung[] {
  const vorschlag = vorgeschlagen(zustand);
  return SCHNELLFELDER.filter((feld) => {
    const hand = zustand.vonHand[feld];
    return hand !== undefined && vorschlag[feld] !== "" && hand.trim() !== vorschlag[feld];
  }).map((feld) => ({ feld, vorschlag: vorschlag[feld] }));
}
