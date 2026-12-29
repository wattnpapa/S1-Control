/**
 * Eine Kurzbezeichnung als Text → Vorlage und Ortsverband.
 *
 * „ZTr TZ OV Musterstadt“, „THW FGr N Musterstadt“, „FGr WP (A) OV …“, auch mit
 * dem Ort voran: „OV Musterstadt FGr N“. Gesucht wird die längste Wortfolge,
 * die eine Einheit nennt; der Rest ist der Ort. Passt eine Wortfolge auf
 * mehrere Vorlagen („FGr WP“ ohne Typ), wählt der Bediener.
 */

import { vorlage, vorlagenAus } from "../vorlagen/index.js";
import type { EinheitVorlage } from "../vorlagen/katalog.js";
import { leseOrt } from "./ort.js";
import type { Schnellhinweis, Schnellvorschlag } from "./typen.js";
import { beginntMit, wortliste, wortstellen, type Wort } from "./worte.js";

/** Geläufige Schreibweisen, die von der Kurzform des Vokabulars abweichen. */
const SCHREIBWEISEN: readonly (readonly [text: string, ...kennungen: string[]])[] = [
  ["Bergung", "thw-b"],
  ["BGr", "thw-b"],
  ["ZTr FK", "thw-ztr-fz-fk"],
  ["ZTr Log", "thw-ztr-fz-log"],
  ["ZTr", "thw-ztr-tz", "thw-ztr-fz-fk", "thw-ztr-fz-log"],
  ["Zugtrupp", "thw-ztr-tz", "thw-ztr-fz-fk", "thw-ztr-fz-log"],
  ["FK", "thw-fz-fk-a", "thw-fz-fk-b"],
  ["Tr TS", "thw-tr-log-ts"],
  ["Technischer Zug", "thw-tz"],
  ["Fachzug Logistik", "thw-fz-log"],
];

/** Wortfolge → die Vorlagen, die sie meinen kann. */
const EINHEITSNAMEN: ReadonlyMap<string, readonly EinheitVorlage[]> = (() => {
  const karte = new Map<string, EinheitVorlage[]>();
  const merke = (text: string, eintrag: EinheitVorlage): void => {
    const schluessel = wortliste(text).join(" ");
    const bisher = karte.get(schluessel) ?? [];
    if (!bisher.includes(eintrag)) karte.set(schluessel, [...bisher, eintrag]);
  };
  const ohneTyp = (text: string): string => text.replace(/\s*\([A-C]\)$/u, "");
  const alle = vorlagenAus("THW_STAN");
  for (const eintrag of alle) {
    for (const text of [eintrag.bezeichnung, ...(eintrag.lang === undefined ? [] : [eintrag.lang])]) {
      merke(text, eintrag);
      merke(ohneTyp(text), eintrag);
    }
  }
  for (const [text, ...kennungen] of SCHREIBWEISEN) {
    for (const kennung of kennungen) {
      const eintrag = vorlage(kennung);
      if (eintrag !== undefined) merke(text, eintrag);
    }
  }
  return karte;
})();

const NAMEN: readonly (readonly string[])[] = [...EINHEITSNAMEN.keys()].map((name) => name.split(" ")).sort((a, b) => b.length - a.length);

interface Einheitstreffer {
  readonly vorlagen: readonly EinheitVorlage[];
  /** Der Text ohne die Einheit. */
  readonly rest: string;
}

/** Die längste Einheit am Anfang der Wörter ab `stelle`. */
function einheitAb(text: string, worte: readonly Wort[], stelle: number): Einheitstreffer | undefined {
  const folge = worte.slice(stelle).map((wort) => wort.text);
  const name = NAMEN.find((kandidat) => beginntMit(folge, kandidat));
  const letztes = name === undefined ? undefined : worte[stelle + name.length - 1];
  if (name === undefined || letztes === undefined) return undefined;
  return { vorlagen: EINHEITSNAMEN.get(name.join(" ")) ?? [], rest: text.slice(letztes.ende) };
}

const istOv = (wort: Wort | undefined): boolean => wort?.text === "ov" || wort?.text === "ortsverband";

/** „OV Musterstadt FGr N“: die Einheit am Ende, davor der Ort. */
function einheitAmEnde(text: string, worte: readonly Wort[]): Einheitstreffer | undefined {
  if (!istOv(worte[0])) return undefined;
  for (let stelle = 2; stelle < worte.length; stelle += 1) {
    const treffer = einheitAb(text, worte, stelle);
    const beginn = worte[stelle]?.beginn;
    if (treffer === undefined || beginn === undefined || wortliste(treffer.rest).length > 0) continue;
    return { vorlagen: treffer.vorlagen, rest: text.slice(0, beginn) };
  }
  return undefined;
}

/**
 * Was unmittelbar hinter der Einheit steht und weder zu ihr noch zum Ort
 * gehört: ein Typ, den sie nicht führt („FGr N (A)“), ein angehängter Zusatz
 * („TZ-W“) oder eine Zählung („B 2“).
 */
const ZUSATZ = /^(?:\s*\(?[A-Z]\)|-[\p{L}\p{N}]+(?:\s*\([A-Z]\))?|\s*\d+\.?)(?=\s|$)/iu;

function ohneZusatz(rest: string, name: string): { rest: string; hinweise: Schnellhinweis[] } {
  const treffer = ZUSATZ.exec(rest);
  if (treffer === null) return { rest, hinweise: [] };
  return {
    rest: rest.slice(treffer[0].length),
    hinweise: [{ art: "NICHT_ERKANNT", text: `Der Zusatz „${treffer[0].trim()}“ hinter ${name} ist nicht erkannt. Vorlage und Bezeichnung bitte prüfen.` }],
  };
}

function unerkannt(text: string, worte: readonly Wort[]): Schnellvorschlag {
  const ov = worte.findIndex((wort) => istOv(wort));
  const vor = ov < 0 ? text : text.slice(0, worte[ov]?.beginn);
  const { ort } = ov < 0 ? {} : leseOrt(text.slice(worte[ov]?.beginn));
  const genannt = vor.trim() === "" ? "Keine Einheit genannt" : `„${vor.trim()}“ ist keine bekannte Einheit des THW`;
  return {
    art: "NICHT_ERKANNT",
    organisation: "THW",
    alternativen: [],
    ...(ort === undefined ? {} : { ort, herkunft: `OV ${ort.name}` }),
    hinweise: [{ art: "NICHT_ERKANNT", text: `${genannt}. Unten eine Vorlage suchen oder „Ohne Vorlage“ wählen.` }],
  };
}

/** Der gemeinsame Name mehrdeutiger Vorlagen: „FGr WP“ zu (A), (B), (C). */
function gemeinsamerName(vorlagen: readonly EinheitVorlage[]): string {
  return vorlagen.map((eintrag) => eintrag.bezeichnung).join(", ");
}

/** Liest den Text als Kurzbezeichnung. */
export function ausKurzbezeichnung(eingabe: string): Schnellvorschlag {
  const text = eingabe.replace(/^\s*thw\b[\s:,-]*/iu, "");
  const worte = wortstellen(text);
  const treffer = einheitAb(text, worte, 0) ?? einheitAmEnde(text, worte);
  if (treffer === undefined) return unerkannt(text, worte);
  const [erste, ...weitere] = treffer.vorlagen;
  const eindeutig = weitere.length === 0 ? erste : undefined;
  const { rest, hinweise: zusatzhinweise } = ohneZusatz(treffer.rest, eindeutig?.bezeichnung ?? gemeinsamerName(treffer.vorlagen));
  const { ort, hinweise: ortshinweise } = leseOrt(rest);
  const auswahl: Schnellhinweis[] = eindeutig === undefined ? [{ art: "MEHRDEUTIG", text: `Gemeint sein kann ${gemeinsamerName(treffer.vorlagen)}. Bitte wählen.` }] : [];
  return {
    art: "KURZBEZEICHNUNG",
    organisation: "THW",
    ...(eindeutig === undefined ? {} : { vorlageId: eindeutig.id, bezeichnung: [eindeutig.bezeichnung, ort?.name].filter((teil) => teil !== undefined).join(" ") }),
    alternativen: eindeutig === undefined ? treffer.vorlagen.map((eintrag) => eintrag.id) : [],
    ...(ort === undefined ? {} : { ort, herkunft: `OV ${ort.name}` }),
    hinweise: [...auswahl, ...zusatzhinweise, ...ortshinweise],
  };
}
