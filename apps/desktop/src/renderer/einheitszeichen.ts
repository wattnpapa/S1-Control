/**
 * Das genormte Zeichen zu einer Einheit, aus ihrer Bezeichnung abgelesen.
 *
 * An der Einheit ist kein Zeichen gespeichert. Hier wird nicht geschätzt:
 * Die Bezeichnung muss mit dem Titel eines Zeichens der Organisation
 * beginnen („Fachgruppe Räumen Typ A“ in „FGr Räumen (A) Oldenburg“), das
 * längste gewinnt. Sonst gilt die Gliederungsebene (Trupp, Gruppe, Zug), und
 * wo auch die fehlt, steht kein Zeichen.
 */

import { alleZeichen, type Zeichenangabe } from "./zeichensatz.js";

const KATEGORIEN: Readonly<Record<string, readonly string[]>> = {
  THW: ["THW_Einheiten"],
  FEUERWEHR: ["Feuerwehr_Einheiten"],
  DRK: ["Rettungswesen_Einheiten"],
  ASB: ["Rettungswesen_Einheiten"],
  JUH: ["Rettungswesen_Einheiten"],
  MHD: ["Rettungswesen_Einheiten"],
  RETTUNGSDIENST: ["Rettungswesen_Einheiten"],
  DLRG: ["Wasserrettung_Einheiten"],
  POLIZEI: ["Polizei_Einheiten"],
};

const JE_EBENE: Readonly<Record<string, string>> = { TRUPP: "Trupp", STAFFEL: "Staffel", GRUPPE: "Gruppe", ZUG: "Zug" };

function vergleichsform(text: string): string {
  const klein = text
    .toLocaleLowerCase("de-DE")
    .replace(/\bfgr\b/gu, "fachgruppe")
    .replace(/\((?:typ )?([a-c])\)/gu, " typ $1 ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  return ` ${klein} `;
}

let titelliste: readonly { readonly kategorie: string; readonly form: string; readonly zeichen: Zeichenangabe }[] | undefined;

function titel(): NonNullable<typeof titelliste> {
  titelliste ??= alleZeichen()
    .map((zeichen) => ({ kategorie: zeichen.kennung.split("/")[0] ?? "", form: vergleichsform(zeichen.titel), zeichen }))
    .sort((a, b) => b.form.length - a.form.length);
  return titelliste;
}

export function einheitszeichen(bezeichnung: string, organisation: string, ebene: string): Zeichenangabe | undefined {
  const form = vergleichsform(bezeichnung);
  const kategorien = KATEGORIEN[organisation] ?? [];
  const nachName = titel().find((t) => kategorien.includes(t.kategorie) && form.startsWith(t.form));
  if (nachName !== undefined) return nachName.zeichen;
  const kategorie = organisation === "THW" ? "THW_Einheiten" : "Einheiten";
  return titel().find((t) => t.zeichen.kennung === `${kategorie}/${JE_EBENE[ebene] ?? ""}`)?.zeichen;
}
