/** Warum eine Sicherung scheiterte, in Worten für die Statuszeile und die Diagnose. */

import { DateisystemFehler } from "@s1/speicher";

/** Ein Grund, der schon als Satz für den Bediener formuliert ist. */
export class Sicherungsfehler extends Error {}

export const FEHLER_AKTE_UNVOLLSTAENDIG =
  "Die Einsatzakte ließ sich auf dem Share nicht vollständig lesen. Es wurde nichts gesichert.";
export const FEHLER_IM_EINSATZORDNER =
  "Der Zielordner liegt im Ordner des Einsatzes. Jede Sicherung enthielte dann die vorigen; bitte einen anderen Ordner wählen.";
export const FEHLER_ANDERER_HAENGT =
  "Eine andere Sicherung dieses Programms wartet auf ein Ziel, das nicht antwortet. Dieser Einsatz ist so lange nicht an der Reihe.";

export function zielFehltText(ziel: string): string {
  return `Den Zielordner „${ziel}“ gibt es nicht. Datenträger abgezogen, Netzlaufwerk getrennt oder Ordner umbenannt?`;
}

export function zielHaengtText(ziel: string): string {
  return `Der Zielordner „${ziel}“ antwortet nicht. Die Sicherung wartet; Eingaben und Abgleich laufen weiter.`;
}

export const LESEN_HAENGT_TEXT =
  "Der Share antwortet beim Lesen der Einsatzakte nicht. Die Sicherung wartet; Eingaben laufen weiter.";

const JE_CODE: Readonly<Record<string, string>> = {
  ENOSPC: "Auf dem Ziel ist kein Platz mehr. Platz schaffen oder einen anderen Zielordner wählen; ältere Sicherungen löscht das Programm erst nach einer gelungenen.",
  EACCES: "Im Zielordner fehlen die Rechte zum Schreiben.",
  EROFS: "Das Ziel ist schreibgeschützt.",
};
const GLEICH: Readonly<Record<string, string>> = { EDQUOT: "ENOSPC", EKURZSCHREIBUNG: "ENOSPC", EPERM: "EACCES" };

/** Der Satz zu einem Fehler beim Schreiben ins Ziel. */
export function schreibfehlerText(fehler: unknown, ziel: string): string {
  if (fehler instanceof Sicherungsfehler) return fehler.message;
  const code = fehler instanceof DateisystemFehler ? fehler.code : "";
  if (code === "ENOENT") return zielFehltText(ziel);
  const text = JE_CODE[GLEICH[code] ?? code];
  if (text !== undefined) return text;
  return `Das Schreiben in „${ziel}“ ist gescheitert (${code === "" ? (fehler as Error).message : code}).`;
}
