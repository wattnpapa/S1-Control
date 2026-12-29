/**
 * Namen, Ablage und Aufräumen der Sicherungsdateien.
 *
 * Alles, was eine Sicherung über sich wissen muss, steht in ihrem Namen:
 *
 *     <einsatzId>_sicherung_<reihe>_<JJJJ-MM-TT_HHMMSS>_<marke>.zip
 *     <einsatzId>_einheitenliste_<reihe>_<JJJJ-MM-TT_HHMMSS>_<marke>.xlsx
 *
 * `reihe` ist das Kennungspräfix des Arbeitsplatzes, in der Web-Schale „web“.
 * Zwei Arbeitsplätze mit demselben Ziel führen damit getrennte Reihen: Keiner
 * überschreibt, zählt oder löscht Dateien des anderen. `marke` steht für den
 * gesicherten Stand. Ob seit der jüngsten Sicherung etwas geschah, sagt
 * deshalb der Zielordner selbst — auch nach einem Neustart, und ein frisch
 * eingesteckter leerer Stick bekommt gleich eine Sicherung.
 *
 * **Gelöscht wird nur, was vollständig auf das Muster passt**, mit der
 * eigenen Einsatzkennung und der eigenen Reihe, und nur Dateien.
 */

import path from "node:path";

import { anzeigezoneWandzeit, zeitpunktAusWandzeit } from "@s1/domaene";
import type { Dateisystem } from "@s1/speicher";

import { dateimarke } from "./dateimarke.js";

/** Die beiden Arten: die Einsatzakte und die Einheitenliste daneben. */
const ARTEN = {
  akte: { wort: "sicherung", endung: "zip" },
  excel: { wort: "einheitenliste", endung: "xlsx" },
} as const;
export type Sicherungsart = keyof typeof ARTEN;

/** Wessen Dateien gemeint sind. */
export interface Sicherungsreihe {
  readonly einsatzId: string;
  readonly reihe: string;
  /** Kennungspräfix dieses Arbeitsplatzes; steht in den vorläufigen Namen. */
  readonly platz: string;
}

/** Eine fertige Sicherungsdatei, aus ihrem Namen gelesen. */
export interface Sicherungsdatei {
  readonly name: string;
  readonly zeitMs: number;
  readonly marke: string;
}

const REST = /^(\d{4})-(\d{2})-(\d{2})_(\d{2})(\d{2})(\d{2})_([0-9a-f]{8})$/;
/** Ein vorläufiger Name von vor mehr als einem Tag gehört keinem laufenden Vorgang mehr. */
const VORLAEUFIG_VERWAIST_MS = 24 * 3_600_000;

/** Der Name der Sicherung eines Zeitpunkts. Wie jede Zeit in Dateinamen in der Anzeigezone. */
export function sicherungsname(r: Sicherungsreihe, art: Sicherungsart, jetzt: Date, marke: string): string {
  const sekunde = String(anzeigezoneWandzeit(jetzt)?.sekunde ?? 0).padStart(2, "0");
  return `${r.einsatzId}_${ARTEN[art].wort}_${r.reihe}_${dateimarke(jetzt)}${sekunde}_${marke}.${ARTEN[art].endung}`;
}

/** Liest einen Namen dieser Reihe; `undefined` für alles, was nicht vollständig passt. */
export function liesSicherungsname(r: Sicherungsreihe, art: Sicherungsart, name: string): Sicherungsdatei | undefined {
  const anfang = `${r.einsatzId}_${ARTEN[art].wort}_${r.reihe}_`;
  const ende = `.${ARTEN[art].endung}`;
  if (!name.startsWith(anfang) || !name.endsWith(ende)) return undefined;
  const treffer = REST.exec(name.slice(anfang.length, -ende.length));
  if (treffer === null) return undefined;
  const [jahr, monat, tag, stunde, minute, sekunde] = treffer.slice(1, 7).map(Number) as [number, number, number, number, number, number];
  const zeit = zeitpunktAusWandzeit({ jahr, monat, tag, stunde, minute, sekunde });
  return zeit === undefined ? undefined : { name, zeitMs: Date.parse(zeit), marke: treffer[7] as string };
}

/** Die Dateien einer Art dieser Reihe, jüngste zuerst. */
export function eigeneSicherungen(r: Sicherungsreihe, art: Sicherungsart, namen: readonly string[]): readonly Sicherungsdatei[] {
  return namen
    .map((name) => liesSicherungsname(r, art, name))
    .filter((datei): datei is Sicherungsdatei => datei !== undefined)
    .sort((a, b) => b.zeitMs - a.zeitMs || (a.name < b.name ? 1 : -1));
}

function vorlaeufigerName(r: Sicherungsreihe, name: string): string {
  return `${name}.${r.platz}.teil`;
}

/**
 * Schreibt unter vorläufigem Namen und benennt dann um. Wer im Ziel eine
 * Datei mit fertigem Namen findet, hat eine ganze: Ein gezogener Stick lässt
 * höchstens eine `.teil` zurück.
 *
 * Das Verbot des Umbenennens (KONZEPT-SPEICHER.md §1.3) gilt dem Datenpfad
 * auf dem Share; hier liest niemand mit, und der neue Name ist noch frei.
 */
export async function schreibeSicherung(dateisystem: Dateisystem, ziel: string, r: Sicherungsreihe, name: string, bytes: Uint8Array): Promise<void> {
  const teil = path.join(ziel, vorlaeufigerName(r, name));
  try {
    await dateisystem.loesche(teil);
    await dateisystem.schreibeNeuAnlegen(teil, bytes);
    await dateisystem.benenneUm(teil, path.join(ziel, name));
  } catch (fehler) {
    // Auf einem vollen Datenträger nähme das Bruchstück der nächsten Sicherung den Platz.
    await dateisystem.loesche(teil).catch(() => undefined);
    throw fehler;
  }
}

/** Vorläufige Dateien dieser Reihe, die ein abgebrochener Lauf liegen ließ. */
function verwaiste(r: Sicherungsreihe, art: Sicherungsart, namen: readonly string[], jetztMs: number): readonly string[] {
  return namen.filter((name) => {
    const treffer = /^(.+)\.([0-9a-z]{1,8})\.teil$/.exec(name);
    const datei = treffer === null ? undefined : liesSicherungsname(r, art, treffer[1] as string);
    if (treffer === null || datei === undefined) return false;
    return treffer[2] === r.platz || jetztMs - datei.zeitMs > VORLAEUFIG_VERWAIST_MS;
  });
}

export interface Aufraeumauftrag {
  readonly art: Sicherungsart;
  /** Die eben geschriebene Datei; sie bleibt in jedem Fall. */
  readonly neu: string;
  readonly aufbewahren: number;
  readonly jetztMs: number;
}

/**
 * Löscht die überzähligen Dateien einer Art. Gerufen wird es erst, wenn die
 * neue Datei fertig im Ziel liegt. Liefert die Zahl der Dateien, die sich
 * nicht löschen ließen — kein Grund, die neue Sicherung für gescheitert zu
 * erklären.
 */
export async function raeumeSicherungenAuf(dateisystem: Dateisystem, ziel: string, r: Sicherungsreihe, a: Aufraeumauftrag): Promise<number> {
  const namen = await dateisystem.listeVerzeichnis(ziel);
  const alte: string[] = [];
  for (const { name } of eigeneSicherungen(r, a.art, namen)) {
    // Ein Ordner, der zufällig so heißt, ist keine Sicherung: weder zählen noch anfassen.
    if (name !== a.neu && !(await dateisystem.existiert(path.join(ziel, name)))) alte.push(name);
  }
  let geblieben = 0;
  for (const name of [...alte.slice(a.aufbewahren - 1), ...verwaiste(r, a.art, namen, a.jetztMs)]) {
    try {
      const pfad = path.join(ziel, name);
      if (!(await dateisystem.existiert(pfad))) await dateisystem.loesche(pfad);
    } catch {
      geblieben += 1;
    }
  }
  return geblieben;
}
