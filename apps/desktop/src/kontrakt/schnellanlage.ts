/**
 * Der Bedienschritt, mit dem ein Funkrufname an eine neue Einheit kommt.
 *
 * Die Einheit selbst trägt keinen: Ihr Funkrufname ist der ihres ersten
 * Fahrzeugs mit Funkrufnamen (K31). Nennt der Name ein Fahrzeug, entsteht
 * deshalb das Fahrzeug, und der Name steht dort, wo ihn auch ein
 * Erfassungsbogen einträgt. Nennt er eine Funktion („…/91“), die Teileinheit
 * allein oder eine andere Organisation, wird er als Funkrufname der Einheit
 * eingetragen (`funkrufnameOverride`).
 */

import { funkrufnameText, schnellvorschlag, type StrukturierterFunkrufname } from "@s1/domaene";

import { fahrzeugAnlegen } from "./einheitsteile.js";
import { funkrufnameUeberschreiben } from "./funkschritte.js";
import type { Entwurf } from "./index.js";

/** Wohin ein getippter Funkrufname geht; `undefined` bei leerem Feld. */
export type Funkrufwirkung =
  | { readonly art: "FAHRZEUG"; readonly typ: string; readonly funkrufname: StrukturierterFunkrufname; readonly text: string }
  | { readonly art: "EINHEIT"; readonly text: string };

export function funkrufwirkung(eingabe: string): Funkrufwirkung | undefined {
  const text = eingabe.trim().replace(/\s+/gu, " ");
  if (text === "") return undefined;
  const vorschlag = schnellvorschlag(text);
  const funkrufname = vorschlag?.funkrufname;
  if (funkrufname === undefined) return { art: "EINHEIT", text };
  const gesprochen = funkrufnameText(funkrufname) ?? text;
  if (vorschlag?.ziel?.art !== "FAHRZEUG") return { art: "EINHEIT", text: gesprochen };
  return { art: "FAHRZEUG", typ: vorschlag.ziel.kurz, funkrufname, text: gesprochen };
}

/** Der Schritt nach der Anlage der Einheit; `undefined`, wenn kein Funkrufname genannt ist. */
export function funkrufnameDerAnlage(einheitId: string, fahrzeugId: string, eingabe: string): Entwurf | undefined {
  const wirkung = funkrufwirkung(eingabe);
  if (wirkung === undefined) return undefined;
  if (wirkung.art === "EINHEIT") return funkrufnameUeberschreiben(einheitId, undefined, wirkung.text);
  return fahrzeugAnlegen({ fahrzeugId, einheitId, typ: wirkung.typ, funkrufname: wirkung.funkrufname, status: "EINSATZBEREIT" });
}
