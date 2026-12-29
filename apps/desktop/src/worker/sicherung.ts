/**
 * Die automatische Sicherung der Einsatzakte (KONZEPT-S1-AUSBAU.md §7).
 *
 * Sie hängt am Takt des Aktendienstes und hat keinen eigenen Zeitgeber:
 * {@link Sicherung.takt} entscheidet an der Uhr, ob ein Lauf fällig ist, und
 * **stößt ihn nur an**. Der Takt wartet nie auf den Zielordner. Ein Stick,
 * der hakt, oder ein NAS ohne Strom hält deshalb weder die Spiegelung noch
 * eine Eingabe auf; es läuft höchstens ein Lauf zur selben Zeit.
 *
 * Gesichert wird, was auf dem Share liegt, mit demselben Kern wie
 * „Einsatzakte erzeugen“ (`packeAkte`). Die lesbaren Beilagen — Tagebuch,
 * Nachweisung, fehlende Vordrucke — erzeugt die Sicherung **nicht**: Sie
 * schriebe sonst in jedem Takt neue Dateien nach `ausgaben\`, und das
 * Zeichnen der Vordrucke hielte die Eingaben auf. Sie nimmt mit, was dort
 * schon liegt; alles andere ergibt sich aus den Ereignissen.
 *
 * Geschrieben wird nur, wenn seit der jüngsten Sicherung etwas geschah
 * (`marke` im Dateinamen, `sicherungsdateien.ts`).
 */

import path from "node:path";

import { schreibeZip } from "@s1/ausgaben";
import { packeAkte, sha256Hex, type Dateisystem, type Zeitquelle } from "@s1/speicher";

import type { Sicherungseinstellung, Sicherungsstand } from "../kontrakt/index.js";
import {
  eigeneSicherungen,
  raeumeSicherungenAuf,
  schreibeSicherung,
  sicherungsname,
  type Sicherungsart,
  type Sicherungsreihe,
} from "./sicherungsdateien.js";
import {
  FEHLER_AKTE_UNVOLLSTAENDIG,
  FEHLER_ANDERER_HAENGT,
  FEHLER_IM_EINSATZORDNER,
  LESEN_HAENGT_TEXT,
  Sicherungsfehler,
  schreibfehlerText,
  zielFehltText,
  zielHaengtText,
} from "./sicherungsfehler.js";
import type { Sicherungsplatz } from "./sicherungsplatz.js";

/** Nach einem Fehler früher als im vollen Takt noch einmal: Der Stick steckt meist bald wieder. */
export const WIEDERHOLUNG_MS = 5 * 60_000;
/** Ab hier gilt ein laufender Lauf als hängend und wird gemeldet. */
export const HAENGT_NACH_MS = 2 * 60_000;

/** Was der Dienst über den Stand der Lage sagt: Zahl der Ereignisse und jüngste HLC. */
export interface Lagemarke {
  readonly ereignisse: number;
  readonly hlc: string;
}

export interface SicherungOptionen {
  readonly dateisystem: Dateisystem;
  readonly zeit: Zeitquelle;
  readonly einsatzordner: string;
  readonly einsatzId: string;
  /** Kennungspräfix des Arbeitsplatzes — als Funktion, weil §4.5 die Kennung wechseln kann. */
  readonly platz: () => string;
  readonly lage: () => Lagemarke;
  readonly einheitenliste: () => Uint8Array;
  /** Fehlt in den Tests und in der Werkstatt; dann sichert jeder für sich. */
  readonly sicherungsplatz?: Sicherungsplatz | undefined;
}

/** Was ein Lauf mitbringt; er arbeitet zu Ende, auch wenn sich die Einstellung ändert. */
interface Lauf {
  readonly e: Sicherungseinstellung;
  readonly reihe: Sicherungsreihe;
  readonly beginnMs: number;
  readonly erzwungen: boolean;
}

interface Laufergebnis {
  /** Zeit der jüngsten vollständigen Sicherung, wenn dieser Lauf eine kennt. */
  readonly letzteMs?: number;
  readonly hinweis?: string;
  /** Wann der nächste Lauf fällig ist, wenn nicht nach einem vollen Takt. */
  readonly wartenMs?: number;
}

export class Sicherung {
  readonly #o: SicherungOptionen;
  #e: Sicherungseinstellung | undefined;
  #reihenname: string | undefined;
  #basisMs = Number.NEGATIVE_INFINITY;
  #wartenMs = 0;
  #laeuftSeit: number | undefined;
  #wartetSeit: number | undefined;
  #liestShare = false;
  #letzteMs: number | undefined;
  #fehler = "";
  #lauf: Promise<void> = Promise.resolve();

  constructor(optionen: SicherungOptionen) {
    this.#o = optionen;
  }

  /**
   * Setzt die Einstellung. Der Main schickt sie bei jeder Änderung an den
   * Einstellungen, auch am Erscheinungsbild; nur eine andere Sicherung setzt
   * die Fälligkeit zurück. `reihe` gibt die Web-Schale vor.
   */
  setze(e: Sicherungseinstellung | undefined, reihe?: string): void {
    this.#reihenname = reihe;
    if (JSON.stringify(e) === JSON.stringify(this.#e)) return;
    if (e?.ziel !== this.#e?.ziel) this.#letzteMs = undefined;
    this.#e = e;
    this.#basisMs = Number.NEGATIVE_INFINITY;
    this.#wartetSeit = undefined;
    this.#fehler = "";
  }

  /** Stößt einen fälligen Lauf an und kehrt sofort zurück. */
  takt(jetztMs: number): void {
    if (this.#e === undefined) return;
    if (this.#laeuftSeit !== undefined) {
      if (jetztMs - this.#laeuftSeit >= HAENGT_NACH_MS) this.#fehler = this.#liestShare ? LESEN_HAENGT_TEXT : zielHaengtText(this.#e.ziel);
      return;
    }
    // Eine zurückgestellte Uhr macht fällig, statt bis zur alten Zeit zu schweigen.
    const vergangen = jetztMs - this.#basisMs;
    if (!this.#e.an || (vergangen >= 0 && vergangen < this.#wartenMs)) return;
    if (this.#starte(jetztMs, false)) return;
    this.#wartetSeit ??= jetztMs;
    if (jetztMs - this.#wartetSeit >= HAENGT_NACH_MS) this.#fehler = FEHLER_ANDERER_HAENGT;
  }

  /** „Jetzt sichern“: ein Lauf ohne Rücksicht auf Takt und Änderungen; `false`, wenn schon einer läuft. */
  jetzt(): boolean {
    if (this.#e === undefined) throw new Error("Für die Sicherung ist kein Zielordner eingestellt.");
    return this.#laeuftSeit === undefined && this.#starte(this.#o.zeit(), true);
  }

  /** Wartet auf den angestoßenen Lauf — für die Nachweise. */
  fertig(): Promise<void> {
    return this.#lauf;
  }

  /** Der Teil des Lagebilds; ohne Zielordner fehlt er. */
  stand(): Sicherungsstand | undefined {
    if (this.#e === undefined) return undefined;
    return {
      ...this.#e,
      laeuft: this.#laeuftSeit !== undefined,
      letzte: this.#letzteMs === undefined ? "" : new Date(this.#letzteMs).toISOString(),
      fehler: this.#fehler,
    };
  }

  #starte(jetztMs: number, erzwungen: boolean): boolean {
    const e = this.#e;
    if (e === undefined || this.#o.sicherungsplatz?.belege() === false) return false;
    const platz = this.#o.platz();
    const lauf: Lauf = {
      e,
      reihe: { einsatzId: this.#o.einsatzId, reihe: this.#reihenname ?? platz, platz },
      beginnMs: jetztMs,
      erzwungen,
    };
    this.#laeuftSeit = jetztMs;
    this.#wartetSeit = undefined;
    this.#lauf = this.#sichere(lauf)
      .catch((fehler: unknown): Laufergebnis => ({ hinweis: schreibfehlerText(fehler, e.ziel), wartenMs: WIEDERHOLUNG_MS }))
      .then((ergebnis) => {
        this.#laeuftSeit = undefined;
        this.#o.sicherungsplatz?.gib();
        this.#merke(lauf, ergebnis);
      });
    return true;
  }

  #merke(lauf: Lauf, ergebnis: Laufergebnis): void {
    // Was zu einem inzwischen gewechselten Ziel gehört, sagt über das neue nichts.
    if (lauf.e.ziel !== this.#e?.ziel) return;
    if (ergebnis.letzteMs !== undefined) this.#letzteMs = ergebnis.letzteMs;
    this.#fehler = ergebnis.hinweis ?? "";
    this.#basisMs = lauf.beginnMs;
    this.#wartenMs = Math.min(ergebnis.wartenMs ?? Number.POSITIVE_INFINITY, this.#e.taktMinuten * 60_000);
  }

  async #sichere(lauf: Lauf): Promise<Laufergebnis> {
    const { ziel, taktMinuten } = lauf.e;
    if (liegtIn(ziel, this.#o.einsatzordner)) throw new Sicherungsfehler(FEHLER_IM_EINSATZORDNER);
    // Kein stilles Anlegen (wie beim Automatikdruck): Ein abgezogener Stick
    // bekäme sonst einen gleichnamigen Ordner auf der eigenen Platte.
    if (!(await this.#o.dateisystem.existiert(ziel))) throw new Sicherungsfehler(zielFehltText(ziel));
    const vorhanden = await this.#o.dateisystem.listeVerzeichnis(ziel);
    const juengste = eigeneSicherungen(lauf.reihe, "akte", vorhanden)[0];
    if (!lauf.erzwungen && juengste !== undefined) {
      const alterMs = lauf.beginnMs - juengste.zeitMs;
      const fehlend = this.#fehlend(lauf, vorhanden, juengste.marke);
      if (fehlend.length === 0) return { letzteMs: juengste.zeitMs };
      // Nach einem Neustart, oder weil in der Web-Schale ein anderer Browser
      // dieselbe Reihe eben fortgeschrieben hat: Der Takt gilt ab der Datei.
      if (alterMs >= 0 && alterMs < taktMinuten * 60_000) {
        return { letzteMs: juengste.zeitMs, wartenMs: taktMinuten * 60_000 - alterMs };
      }
      if (!fehlend.includes("akte")) return { letzteMs: juengste.zeitMs, ...(await this.#legeExcelAb(lauf, juengste.marke)) };
    }
    const marke = await this.#legeAkteAb(lauf);
    const ungeloescht = await this.#raeumeAuf(lauf, "akte", marke);
    const excel = lauf.e.excel ? await this.#legeExcelAb(lauf, marke) : {};
    return { letzteMs: lauf.beginnMs, ...ungeloescht, ...excel };
  }

  /** Was zum heutigen Stand im Ziel fehlt; leer heißt: seit der jüngsten Sicherung geschah nichts. */
  #fehlend(lauf: Lauf, vorhanden: readonly string[], juengsteMarke: string): readonly Sicherungsart[] {
    const marke = markeAus(this.#o.lage(), true);
    if (juengsteMarke !== marke) return ["akte"];
    const hatListe = eigeneSicherungen(lauf.reihe, "excel", vorhanden)[0]?.marke === marke;
    return lauf.e.excel && !hatListe ? ["excel"] : [];
  }

  /** Packt und schreibt die Einsatzakte; liefert die Marke des gesicherten Standes. */
  async #legeAkteAb(lauf: Lauf): Promise<string> {
    const jetzt = new Date(lauf.beginnMs);
    // Die Lage **vor** dem Packen: Was währenddessen eintrifft, zählt als neue Änderung.
    const lage = this.#o.lage();
    const { bytes, manifest } = await this.#packe(jetzt);
    // Bricht der Share mitten im Lesen weg, sehen die restlichen Ordner leer aus.
    if (manifest.einsatzId === undefined || !(await this.#o.dateisystem.existiert(this.#o.einsatzordner))) {
      throw new Sicherungsfehler(FEHLER_AKTE_UNVOLLSTAENDIG);
    }
    // Liegt noch nicht alles auf dem Share, ist der Stand nicht der heutige:
    // Die Marke sagt es, und der nächste Takt sichert noch einmal.
    const marke = markeAus(lage, manifest.ereignisse >= lage.ereignisse);
    await schreibeSicherung(this.#o.dateisystem, lauf.e.ziel, lauf.reihe, sicherungsname(lauf.reihe, "akte", jetzt, marke), bytes);
    return marke;
  }

  async #packe(jetzt: Date): ReturnType<typeof packeAkte> {
    this.#liestShare = true;
    try {
      return await packeAkte(this.#o.dateisystem, this.#o.einsatzordner, jetzt, schreibeZip);
    } catch (fehler) {
      throw new Sicherungsfehler(`${FEHLER_AKTE_UNVOLLSTAENDIG} (${(fehler as Error).message})`);
    } finally {
      this.#liestShare = false;
    }
  }

  /** Die Einheitenliste daneben. Scheitert sie, bleibt die Sicherung gelungen; der Hinweis nennt es. */
  async #legeExcelAb(lauf: Lauf, marke: string): Promise<Laufergebnis> {
    try {
      const name = sicherungsname(lauf.reihe, "excel", new Date(lauf.beginnMs), marke);
      await schreibeSicherung(this.#o.dateisystem, lauf.e.ziel, lauf.reihe, name, this.#o.einheitenliste());
      return await this.#raeumeAuf(lauf, "excel", marke);
    } catch (fehler) {
      return {
        hinweis: `Die Einsatzakte ist gesichert, die Einheitenliste (Excel) nicht: ${schreibfehlerText(fehler, lauf.e.ziel)}`,
        wartenMs: WIEDERHOLUNG_MS,
      };
    }
  }

  async #raeumeAuf(lauf: Lauf, art: Sicherungsart, marke: string): Promise<Laufergebnis> {
    const auftrag = {
      art,
      neu: sicherungsname(lauf.reihe, art, new Date(lauf.beginnMs), marke),
      aufbewahren: lauf.e.aufbewahren,
      jetztMs: lauf.beginnMs,
    };
    const geblieben = await raeumeSicherungenAuf(this.#o.dateisystem, lauf.e.ziel, lauf.reihe, auftrag).catch(() => 1);
    if (geblieben === 0) return {};
    return { hinweis: "Gesichert, aber ältere Sicherungen ließen sich nicht löschen. Den freien Platz im Zielordner im Blick behalten." };
  }
}

/** Acht Zeichen für einen Stand der Lage; ein unvollständiger bekommt nie die Marke des vollständigen. */
function markeAus(lage: Lagemarke, vollstaendig: boolean): string {
  return sha256Hex(`${String(lage.ereignisse)}|${lage.hlc}|${vollstaendig ? "" : "offen"}`).slice(0, 8);
}

function liegtIn(ziel: string, ordner: string): boolean {
  const relativ = path.relative(path.resolve(ordner), path.resolve(ziel));
  return relativ === "" || (relativ !== ".." && !relativ.startsWith(`..${path.sep}`) && !path.isAbsolute(relativ));
}
