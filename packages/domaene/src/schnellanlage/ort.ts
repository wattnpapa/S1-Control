/**
 * Der Ortsverband der Schnellanlage.
 *
 * Orte sind Freitext: Was nicht im Verzeichnis steht, wird übernommen, wie es
 * getippt ist. Steht der Name dort genau einmal, nennt der Vorschlag den
 * amtlichen Namen und den Landesverband als Bestätigung.
 */

import { THW_OV_REGIONALSTRUKTUR } from "@bos/vokabulare";

import type { Schnellhinweis, Schnellort } from "./typen.js";
import { wortliste } from "./worte.js";

/** „Oldenburg (NI)“ → „Oldenburg“, „Rotenburg - HE“ → „Rotenburg“: der Ort ohne den Unterscheidungszusatz. */
function ohneZusatz(name: string): string {
  return name.replace(/\s*\([^)]*\)\s*$/u, "").replace(/\s+-\s+[A-Z]{2}$/u, "");
}

const schluessel = (name: string): string => wortliste(name).join(" ");

/** Alle Namen, unter denen ein Ortsverband gefunden wird: der ganze und der ohne Zusatz. */
const VERZEICHNIS: ReadonlyMap<string, readonly string[]> = (() => {
  const karte = new Map<string, string[]>();
  for (const name of Object.keys(THW_OV_REGIONALSTRUKTUR)) {
    for (const gesucht of new Set([schluessel(name), schluessel(ohneZusatz(name))])) {
      karte.set(gesucht, [...(karte.get(gesucht) ?? []), name]);
    }
  }
  return karte;
})();

/** Kleine Wörter, die im Ortsnamen klein bleiben: „Neustadt an der Weinstraße“. */
const KLEIN = new Set(["a", "am", "an", "auf", "bei", "der", "den", "die", "im", "in", "ob", "vor", "zu"]);

/** „bad zwischenahn“ → „Bad Zwischenahn“. Nur bei durchgehend kleiner oder großer Schreibung. */
function schreibung(text: string): string {
  const eintoenig = text === text.toLocaleLowerCase("de") || (text.length > 3 && text === text.toLocaleUpperCase("de"));
  if (!eintoenig) return text;
  return text
    .toLocaleLowerCase("de")
    .replace(/[\p{L}\p{M}]+/gu, (wort, stelle: number) =>
      stelle > 0 && KLEIN.has(wort) ? wort : `${wort.charAt(0).toLocaleUpperCase("de")}${wort.slice(1)}`,
    );
}

/** Räumt Trennzeichen und „OV“, „THW“, „aus“ vor dem Ort weg; leer, wenn kein Ort übrig bleibt. */
export function ortstext(text: string): string {
  return text
    .replace(/^[\s,;:/)–-]+/u, "")
    .replace(/^(?:(?:thw|ov|ortsverband|aus|vom|des)\b[\s.,:-]*)+/iu, "")
    .replace(/[\s,;:/(–-]+$/u, "")
    .replace(/\s+/gu, " ");
}

export interface Ortslesung {
  readonly ort?: Schnellort;
  readonly hinweise: readonly Schnellhinweis[];
}

/** Liest den Ort aus dem Rest des Textes. */
export function leseOrt(text: string): Ortslesung {
  const roh = ortstext(text);
  if (wortliste(roh).length === 0) return { hinweise: [{ art: "NICHT_ERKANNT", text: "Kein Ortsverband genannt. Die Herkunft bitte von Hand eintragen." }] };
  const name = schreibung(roh);
  const treffer = VERZEICHNIS.get(schluessel(roh)) ?? [];
  const [amtlich] = treffer;
  if (amtlich === undefined) return { ort: { name }, hinweise: [] };
  if (treffer.length > 1) {
    return { ort: { name }, hinweise: [{ art: "MEHRDEUTIG", text: `Mehrere Ortsverbände heißen so: ${treffer.join(", ")}.` }] };
  }
  const landesverband = THW_OV_REGIONALSTRUKTUR[amtlich]?.landesverband;
  return { ort: { name, amtlich, ...(landesverband === undefined ? {} : { landesverband }) }, hinweise: [] };
}
