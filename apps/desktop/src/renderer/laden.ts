/**
 * Der Zustand-Store des Renderers (M2.2).
 *
 * Er hält, was das Fenster zeigt, und sonst nichts: die Umgebung, die
 * Einstellungen, die Liste der Einsätze, die offene Akte und ihr Lagebild.
 * **Er faltet nicht.** Der Fachzustand liegt im Worker (02-ZIELBILD.md); was
 * hier ankommt, ist eine fertige Projektion.
 *
 * Der Grund, aus dem dieser Store überhaupt eigene Logik hat, ist der
 * Delta-Weg. Ein volles Bild kommt beim Öffnen und auf Anforderung, alles
 * dazwischen sind Änderungen mit einer laufenden Folge. Drei Dinge müssen
 * deshalb hier entschieden werden, und jedes davon ist unten geprüft:
 *
 *  * ein Delta, das auf **kein** Bild trifft, wird verworfen statt geraten;
 *  * eine **Lücke** in der Folge führt zur Anforderung des vollen Standes,
 *    nicht zum stillen Weiterzeichnen auf einem halben Bild;
 *  * Hinweise werden **gekappt**. Ein Fenster, das über acht Stunden jede
 *    Meldung sammelt, wächst mit der Zahl der Störungen — genau das, was
 *    KONZEPT-EREIGNISSE.md §3.1 dem Zustand verbietet und was hier nicht
 *    anders ist.
 */

import { create } from "zustand";

import type { Fassungsvergleich, Meldungszeile } from "@s1/domaene";

import { spieleBlitzton } from "./blitzton.js";
import { rufe } from "./bruecke.js";
import { VERBINDUNGSMELDUNGEN } from "./verbindung.js";
import { meldungsklartext } from "./Ereignisnamen.js";
import { Bestaetigungsfolge, obersterSchritt, ruecknahmeBestaetigung, type Bestaetigung } from "./bestaetigungsfolge.js";
import { CODE_EINSATZ_ABGESCHLOSSEN, lagebildMit } from "../kontrakt/index.js";
import type {
  Ausgabeergebnis,
  Erfassungsbogenergebnis,
  Buendelergebnis,
  Anforderungsansicht,
  Baumansicht,
  Eingangskorbansicht,
  Vokabelkorrekturergebnis,
  Fuestansicht,
  Kostenansicht,
  Bedienergebnis,
  Bezugsbefund,
  Bildschirm,
  Diagnose,
  EebStand,
  EinsatzEintrag,
  Einstellungen,
  Entwurf,
  Lagebild,
  Mitteilung,
  Programmbefund,
  Ruf,
  Sitzungsstellen,
  Tabellenansicht,
  Tagebuchansicht,
  Theme,
  Sammeluebernahme,
  Uebernahmeergebnis,
  Umgebung,
  Untertabellenansicht,
  Auswertungsfelder,
} from "../kontrakt/index.js";

/** Wie viele Hinweise das Fenster höchstens behält. */
export const HINWEISE_MAX = 50;

/**
 * Wie viele Zeilen eine Ansicht auf einmal holt (M3.7).
 *
 * Deutlich unter `AUSSCHNITT_MAX` des Kontrakts: Die Schranke dort schützt den
 * Worker vor einem Ruf, den niemand lesen will; diese Zahl hier ist die, die
 * tatsächlich auf einen Bildschirm passt. Wer weiter blättert, holt die
 * nächste Seite — das ist billiger als eine Antwort, die zehnmal so groß ist
 * wie das, was das Fenster zeigt.
 */
export const SEITE = 100;

/** Was der Ruf `einsatzAnlegen` neben Name und Datum trägt. */
export interface Einsatzanlagedaten {
  readonly einsatzArt: string;
  readonly fuestName: string;
  /** ISO-Zeitpunkt. */
  readonly beginn: string;
  readonly schichtmodell: string;
}

export interface Hinweis {
  readonly nummer: number;
  readonly stufe: "info" | "warnung" | "fehler";
  readonly text: string;
  /** Additiv (Audits Fernmelder P3-7, LdF P3-4): wann der Hinweis entstand (Uhr des Rechners, ms) — für Uhrzeit und Verfall. */
  readonly zeit?: number;
}

export interface Tabellenfilter {
  readonly abschnittId?: string;
  readonly suche?: string;
  readonly mitStillgelegten?: boolean;
  /** Nur diese Statuswerte; leer heißt alle. */
  readonly status?: readonly string[];
  /** Nach Bereichen gegliedert, mit Kopfzeilen und Zwischensummen. */
  readonly gliederung?: boolean;
  /** Mit Gliederung: Bereiche ohne Einheiten weglassen. */
  readonly ohneLeereBereiche?: boolean;
  /** S1-Ausbau §6: Filter und Gruppierung nach Merkmalen (`useAuswertung.ts`). */
  readonly auswertung?: Auswertungsfelder;
  readonly von?: number;
}

export interface Tagebuchfilterwahl {
  readonly einheitId?: string;
  readonly abschnittId?: string;
  readonly suche?: string;
  readonly nurRuecknahmen?: boolean;
  /** Additiv (Stab-Review ETB E1): ohne Verwaltungsschritte. */
  readonly nurTagebuchrelevant?: boolean;
  readonly von?: number;
}

/** Die Filterwahl des Eingangskorbs (M6.1). */
export interface Eingangsfilterwahl {
  readonly zustaende?: readonly ("NEU" | "GEAENDERT" | "UEBERNOMMEN" | "ABGELEHNT")[];
  /** Auf eine Revisionsreihe zuschneiden — das ist die Revisionsansicht (M6.2). */
  readonly einheitSchluessel?: string;
  readonly suche?: string;
  readonly nurKoepfe?: boolean;
  readonly von?: number;
}

/** Die Filterwahl der Anforderungsliste (M5.3). */
export interface Anforderungsfilterwahl {
  readonly zustaende?: readonly ("OFFEN" | "ZUGESAGT" | "EINGETROFFEN" | "STORNIERT")[];
  readonly suche?: string;
  readonly von?: number;
}

export interface Laden {
  readonly umgebung: Umgebung | undefined;
  readonly einstellungen: Einstellungen;
  readonly einsaetze: readonly EinsatzEintrag[];
  readonly akteId: string | undefined;
  readonly lagebild: Lagebild | undefined;
  /** Folge der zuletzt eingearbeiteten Standmitteilung. */
  readonly folge: number;
  /** Der letzte Fehler eines Rufs — das Fehlerbild des Fensters. */
  readonly fehler: string | undefined;
  readonly hinweise: readonly Hinweis[];
  /** Läuft gerade ein Ruf? Die Oberfläche sperrt dann ihre Knöpfe. */
  readonly beschaeftigt: boolean;
  /**
   * Die Bestätigung des letzten eigenen Schreibens oder Zurücknehmens
   * (Entwurf „Entlastung", 3.3) — die Statuszeile zeigt sie zehn Sekunden.
   */
  readonly letzteBestaetigung: Bestaetigung | undefined;

  starte(): Promise<void>;
  setzeEinstellungen(neu: Einstellungen): Promise<void>;
  /**
   * Wählt das Erscheinungsbild dieses Geräts (Entwurf „Oberfläche").
   *
   * Anders als {@link Laden.setzeEinstellungen} sperrt es nichts und wirft
   * kein Fehlerbild: Der Wechsel ist sofort sichtbar, das Speichern läuft
   * hinterher. Ein Arbeitsplatz, der wegen einer nicht schreibbaren
   * Einstellungsdatei im hellen Bild stehen bliebe, wäre im dunklen Fahrzeug
   * unbedienbar — die Anzeige wiegt hier schwerer als die Buchführung.
   */
  waehleTheme(theme: Theme): Promise<void>;
  ladeEinsaetze(): Promise<void>;
  /**
   * Legt einen Einsatz an und öffnet ihn; liefert seine Kennung, oder
   * `undefined`, wenn es nicht ging (der Grund steht dann in `fehler`).
   * Ohne `anlage` gelten die Vorbelegungen: Art Einsatz, Anzeigename als
   * FüSt, Beginn jetzt, zwei Schichten.
   */
  legeEinsatzAn(name: string, datum: string, anlage?: Einsatzanlagedaten): Promise<string | undefined>;
  /**
   * Legt den Demo-Einsatz an und öffnet ihn: zwölf Stunden Lage mit Einheiten,
   * Abschnitten, Funkplan, Nachrichten und Versorgung. `true`, wenn er steht.
   */
  legeDemoEinsatzAn(): Promise<boolean>;
  /**
   * Öffnet einen Einsatz; additiv mit Stelle und Handzeichen der Sitzung
   * (KONZEPT-NACHRICHTEN.md Entscheidung 3), wie die Abfrage beim Öffnen sie
   * erhoben hat.
   */
  oeffneEinsatz(ordner: string, sitzung?: Sitzungsstellen): Promise<void>;
  schliesseEinsatz(): Promise<void>;
  /** Die drei Ansichten. `undefined` heißt: noch nie geholt (M3.7). */
  readonly baum: Baumansicht | undefined;
  readonly tabelle: Tabellenansicht | undefined;
  readonly tagebuch: Tagebuchansicht | undefined;
  /** Die Untertabellen der aufgeklappten Einheit — höchstens einer. */
  readonly untertabelle: Untertabellenansicht | undefined;
  /** Die Kostenübersicht (M5.2); `undefined` heißt „noch nie geholt“. */
  readonly kosten: Kostenansicht | undefined;
  /** Die Anforderungsliste (M5.3). */
  readonly anforderungen: Anforderungsansicht | undefined;
  readonly anforderungsfilter: Anforderungsfilterwahl;
  /** Das Blatt der Führungsstelle (M5.4). */
  readonly fuest: Fuestansicht | undefined;
  /** Der Eingangskorb des Meldekopfs (M6.1). */
  readonly eingangskorb: Eingangskorbansicht | undefined;
  readonly eingangsfilter: Eingangsfilterwahl;
  readonly tabellenfilter: Tabellenfilter;
  readonly tagebuchfilter: Tagebuchfilterwahl;

  holeBaum(): Promise<void>;
  holeTabelle(): Promise<void>;
  holeTagebuch(): Promise<void>;
  holeUntertabelle(einheitId: string): Promise<void>;
  holeKosten(): Promise<void>;
  holeAnforderungen(): Promise<void>;
  holeFuest(): Promise<void>;
  holeEingangskorb(): Promise<void>;
  setzeEingangsfilter(filter: Eingangsfilterwahl): Promise<void>;
  /**
   * Die Fassungen **einer** Reihe (M6.2).
   *
   * Sie werden geholt und nicht gehalten: Das Fenster darüber ist ein Dialog,
   * der aufgeht, gelesen und geschlossen wird. Im Store zu stehen hieße, ihn
   * bei jedem Zeigerstand mitzuerneuern, auch wenn niemand ihn offen hat —
   * genau das, was M3.7 vermeidet.
   */
  holeRevisionen(einheitSchluessel: string): Promise<readonly Meldungszeile[]>;
  /**
   * Was sich von der vorletzten zur letzten Fassung geändert hat (M6.2).
   *
   * `null`, wenn die Reihe nur eine Fassung hat oder ein Bogen fehlt — dort
   * gibt es keine Bewegung, nur einen Stand.
   */
  holeAenderung(einheitSchluessel: string): Promise<Fassungsvergleich | null>;
  /** Liest eine Bündeldatei ein (M6.3); der Text kommt aus dem Dateifeld. */
  lieseBuendel(text: string, abschnittId: string): Promise<Buendelergebnis | undefined>;
  /** Schreibt die Meldungen dieser Akte als Bündeldatei nach `ausgaben\`. */
  schreibeBuendel(): Promise<Ausgabeergebnis | undefined>;
  /** Die Erfassungsbögen der gewählten Einheiten als eine Datei nach `ausgaben\`. */
  schreibeErfassungsboegen(einheitIds: readonly string[]): Promise<Erfassungsbogenergebnis | undefined>;
  /** Ersetzt rohe Vokabularcodes („#3") übernommener Einheiten durch Namen. */
  korrigiereVokabeln(): Promise<Vokabelkorrekturergebnis | undefined>;
  setzeAnforderungsfilter(filter: Anforderungsfilterwahl): Promise<void>;

  /** Der Sammelstand des Handscanners (M3.4); `undefined` heißt „noch nichts gescannt“. */
  readonly eeb: EebStand | undefined;
  /** Der Stand eines laufenden Massenimports; `undefined`, wenn keiner läuft. */
  readonly eebFortschritt:
    | { readonly fertig: number; readonly gesamt: number; readonly abbrechend?: boolean }
    | undefined;
  scanne(text: string): Promise<void>;
  /** Der Datei-Weg: die JSON-Texte aus PDFs der Erfassungsbogen-App. */
  liesBogendateien(texte: readonly string[]): Promise<void>;
  /** Legt den angezeigten Bogen beiseite; der nächste der Datei rückt nach. */
  ueberspringeScan(): Promise<void>;
  setzeScanZurueck(): Promise<void>;
  uebernimmScan(abschnittId: string): Promise<Uebernahmeergebnis | undefined>;
  /** Massenimport: der angezeigte und alle wartenden Bögen in einen Abschnitt. */
  uebernimmAlleScans(abschnittId: string): Promise<Sammeluebernahme | undefined>;
  /** Hält den laufenden Massenimport nach dem aktuellen Bogen an. */
  brecheMassenimportAb(): Promise<void>;

  /** Erzeugt eine Kernausgabe und liefert, wo sie liegt (M4.1). */
  erzeugeAusgabe(
    ausgabe:
      | "druck"
      | "status"
      | "auswertung"
      | "oldenburg"
      | "log"
      | "logfrei"
      | "kosten"
      | "fueorg"
      | "einheitenliste"
      | "anforderungen"
      | "tagebuch"
      | "papier"
      | "belegung"
      | "bestellliste"
      | "vorausschau"
      | "kraftstoff"
      | "funkplan"
      | "nachweisung"
      | "lagevortrag",
    format: "html" | "pdf" | "xlsx",
    organisation?: string,
  ): Promise<Ausgabeergebnis | undefined>;

  /** Wo die Datei des HTML-Monitors liegt; `undefined` heißt „aus“ (M4.3). */
  readonly htmlMonitor: string | undefined;
  schalteHtmlMonitor(an: boolean, mitStatus?: boolean, organisation?: string): Promise<void>;

  /** Die angeschlossenen Bildschirme; `undefined` heißt „noch nicht gefragt“ (M3.5). */
  readonly bildschirme: readonly Bildschirm[] | undefined;
  ladeBildschirme(): Promise<void>;
  oeffneMonitor(bildschirmId?: string): Promise<void>;
  schliesseMonitor(): Promise<void>;
  setzeTabellenfilter(filter: Tabellenfilter): Promise<void>;
  setzeTagebuchfilter(filter: Tagebuchfilterwahl): Promise<void>;
  /** Holt jede Ansicht neu, die schon einmal geholt wurde. */
  frischeAnsichten(): Promise<void>;

  /** Was der Programmordner des Shares hergibt (M7.2); `undefined` heißt „nicht gefragt“. */
  readonly programmstand: Programmbefund | undefined;
  pruefeProgrammstand(): Promise<void>;

  /**
   * Ein Paket aus der Veröffentlichung holen und in den Share legen (M9.1).
   *
   * Läuft, solange `holtPaket` gesetzt ist; das Ergebnis steht danach in
   * `bezug`. Beides im Store und nicht in der Komponente, weil der Vorgang
   * Minuten dauern kann und ein Wechsel der Ansicht ihn nicht abbrechen soll.
   */
  readonly bezug: Bezugsbefund | undefined;
  readonly holtPaket: boolean;
  holePaket(): Promise<void>;

  /** Was dieser Arbeitsplatz über sich weiß (M7.3); `undefined` heißt „nicht gefragt“. */
  readonly diagnose: Diagnose | undefined;
  holeDiagnose(): Promise<void>;

  bediene(entwurf: Entwurf): Promise<Bedienergebnis | undefined>;
  zurueck(grund?: string): Promise<Bedienergebnis | undefined>;
  nimmMitteilung(mitteilung: Mitteilung): void;
  /** Trägt einen Hinweis in die Leiste ein — für Antworten, die keine Maske öffnen. */
  melde(stufe: Hinweis["stufe"], text: string): void;
  loescheFehler(): void;
  /** Additiv (Fernmelder P3-7): nimmt die genannten Hinweise aus der Leiste; ohne Angabe alle. */
  loescheHinweise(nummern?: readonly number[]): void;
  /** Nimmt Fehlerbild und Hinweise zurück, die nur die Unterbrechung betrafen (Wiederverbindung). */
  entferneVerbindungsmeldungen(): void;
}

const LEERE_EINSTELLUNGEN: Einstellungen = { sharePfad: "", anzeigename: "" };

/**
 * Was von den Ansichten bleibt, wenn die Akte wechselt: nichts.
 *
 * Ein Baum aus dem vorigen Einsatz im Fenster des nächsten wäre nicht bloß
 * unschön, sondern falsch — die Ids sind je Akte vergeben, und ein Klick
 * darauf schriebe in die neue Akte auf einen Abschnitt, den es dort nicht
 * gibt.
 */
const LEERE_ANSICHTEN = {
  baum: undefined,
  tabelle: undefined,
  tagebuch: undefined,
  untertabelle: undefined,
  kosten: undefined,
  anforderungen: undefined,
  // Auch der Sammelstand: Er gehört zur Akte, nicht zum Fenster. Ein halb
  // gescannter Bogen ohne Akte hat kein Ziel (M3.4).
  eeb: undefined,
  eebFortschritt: undefined,
  // Und der HTML-Monitor: Er schreibt in den Ordner **dieser** Akte; nach
  // einem Wechsel zeigte der Schalter auf eine Datei, die zu einem anderen
  // Einsatz gehört (M4.3).
  htmlMonitor: undefined,
  // Und die Bestätigung: „gespeichert“ gilt für die Akte, in der geschrieben wurde.
  letzteBestaetigung: undefined,
} as const;

let hinweisNummer = 0;

/** Folgt dem laufenden Schreiben bis zum Lagebild, das seinen Gegenstand nennt. */
const bestaetigungen = new Bestaetigungsfolge();

/**
 * Eine laufende Nummer je Ansicht — der Schutz gegen die überholte Antwort.
 *
 * Zwei Rufe derselben Ansicht können sich überholen: Wer schnell tippt,
 * schickt drei Suchen, und die Antworten kommen in beliebiger Reihenfolge
 * zurück. Ohne diese Nummer trüge das Fenster am Ende das Ergebnis der
 * zweiten Suche, weil es zuletzt eintraf. Verworfen wird deshalb jede
 * Antwort, die nicht zum **jüngsten** Ruf ihrer Ansicht gehört.
 */
const laufendeNummer: Record<"baum" | "tabelle" | "tagebuch" | "untertabelle" | "kosten" | "anforderungen" | "fuest" | "eingangskorb", number> = {
  baum: 0,
  tabelle: 0,
  tagebuch: 0,
  untertabelle: 0,
  kosten: 0,
  anforderungen: 0,
  fuest: 0,
  eingangskorb: 0,
};

export const useLaden = create<Laden>((setze, hole) => {
  /** Führt einen Ruf aus und macht aus einem Fehler ein Fehlerbild statt eines Absturzes. */
  async function mitFehlerbild<T>(tue: () => Promise<T>): Promise<T | undefined> {
    setze({ beschaeftigt: true });
    try {
      const wert = await tue();
      setze({ fehler: undefined });
      return wert;
    } catch (fehler) {
      setze({ fehler: meldungsklartext(fehler instanceof Error ? fehler.message : String(fehler)) });
      return undefined;
    } finally {
      setze({ beschaeftigt: false });
    }
  }

  /**
   * Holt eine Ansicht und trägt sie ein — sofern sie nicht überholt ist.
   *
   * Sie läuft **nicht** über `mitFehlerbild`: Ein fehlgeschlagener
   * Ansichtsruf ist kein Fehlerbild über dem ganzen Fenster. Er wird als
   * Hinweis geführt, und die Ansicht behält, was sie hatte — ein Lagebild,
   * das bei einer kurzen Störung leer wird, ist schlechter als eines, das
   * sichtbar altert.
   */
  async function holeAnsicht<
    A extends
      | "baum"
      | "tabelle"
      | "tagebuch"
      | "untertabelle"
      | "kosten"
      | "anforderungen"
      | "fuest"
      | "eingangskorb",
  >(
    welche: A,
    baueRuf: (akteId: string) => Extract<Ruf, { art: `${A}Anfordern` }>,
  ): Promise<void> {
    const akteId = hole().akteId;
    if (akteId === undefined) return;
    laufendeNummer[welche] += 1;
    const meine = laufendeNummer[welche];
    try {
      const antwort = await rufe(baueRuf(akteId));
      if (meine !== laufendeNummer[welche]) return;
      if (hole().akteId !== akteId) return;
      setze({ [welche]: antwort } as unknown as Partial<Laden>);
    } catch (fehler) {
      merkeHinweis("warnung", fehler instanceof Error ? fehler.message : String(fehler));
    }
  }

  /** Trägt den Gegenstand in die Bestätigung nach, sobald das Bild ihn nennt. */
  function nachgetrageneBestaetigung(lagebild: Lagebild): void {
    const bestaetigung = bestaetigungen.nachgetragen(lagebild);
    if (bestaetigung !== undefined) setze({ letzteBestaetigung: bestaetigung });
  }

  function merkeHinweis(stufe: Hinweis["stufe"], text: string): void {
    // Dieselbe Verbindungsmeldung steht nur einmal da, nicht je fehlgeschlagenem Ansichtsruf.
    if (VERBINDUNGSMELDUNGEN.includes(text) && hole().hinweise.some((h) => h.text === text)) return;
    hinweisNummer += 1;
    const hinweise = [...hole().hinweise, { nummer: hinweisNummer, stufe, text: meldungsklartext(text), zeit: Date.now() }];
    setze({ hinweise: hinweise.slice(-HINWEISE_MAX) });
  }

  return {
    umgebung: undefined,
    einstellungen: LEERE_EINSTELLUNGEN,
    einsaetze: [],
    akteId: undefined,
    lagebild: undefined,
    folge: -1,
    fehler: undefined,
    hinweise: [],
    beschaeftigt: false,
    letzteBestaetigung: undefined,

    async starte() {
      await mitFehlerbild(async () => {
        const [umgebung, einstellungen] = await Promise.all([
          rufe({ art: "umgebung" }),
          rufe({ art: "einstellungenLesen" }),
        ]);
        setze({ umgebung, einstellungen });
        // Die Liste erst danach: Ohne Share-Pfad gäbe sie nichts her, und ein
        // Fehler beim Auflisten überschriebe sonst die Umgebung im Fehlerbild.
        if (einstellungen.sharePfad.length > 0) await hole().ladeEinsaetze();
      });
    },

    async setzeEinstellungen(neu) {
      await mitFehlerbild(async () => {
        const gespeichert = await rufe({ art: "einstellungenSetzen", einstellungen: neu });
        setze({ einstellungen: gespeichert });
        await hole().ladeEinsaetze();
      });
    },

    async waehleTheme(theme) {
      const einstellungen = { ...hole().einstellungen, theme };
      setze({ einstellungen });
      try {
        setze({ einstellungen: await rufe({ art: "einstellungenSetzen", einstellungen }) });
      } catch {
        merkeHinweis(
          "warnung",
          "Das Erscheinungsbild gilt für dieses Fenster, ist aber nicht gespeichert.",
        );
      }
    },

    async ladeEinsaetze() {
      const einsaetze = await rufe({ art: "einsaetzeAuflisten" });
      setze({ einsaetze });
    },

    async legeEinsatzAn(name, datum, anlage) {
      return mitFehlerbild(async () => {
        const angelegt = await rufe({
          art: "einsatzAnlegen",
          name,
          datum,
          // Ohne Angaben die Vorbelegungen, mit denen eine Führungsstelle
          // beginnt (Startwert S6); der Anzeigename ist dann nur der
          // Platzhalter, den die Anlage als Pflichtangabe verlangt (§5.2).
          // Die Maske „Neuer Einsatz …" (Runde 6, 3.8) gibt sie mit.
          einsatzArt: anlage?.einsatzArt ?? "EINSATZ",
          fuestName: anlage?.fuestName ?? hole().einstellungen.anzeigename,
          beginn: anlage?.beginn ?? new Date().toISOString(),
          schichtmodell: anlage?.schichtmodell ?? "ZWEI_SCHICHT",
        });
        setze({ akteId: angelegt.akteId, lagebild: undefined, folge: -1, ...LEERE_ANSICHTEN });
        await hole().ladeEinsaetze();
        return angelegt.einsatzId;
      });
    },

    async legeDemoEinsatzAn() {
      const angelegt = await mitFehlerbild(async () => {
        const demo = await rufe({ art: "demoEinsatzAnlegen" });
        setze({ akteId: demo.akteId, lagebild: undefined, folge: -1, ...LEERE_ANSICHTEN });
        await hole().ladeEinsaetze();
        return true;
      });
      return angelegt === true;
    },

    async oeffneEinsatz(ordner, sitzung) {
      await mitFehlerbild(async () => {
        const geoeffnet = await rufe({
          art: "einsatzOeffnen",
          ordner,
          ...(sitzung === undefined ? {} : { stellen: [...sitzung.stellen] }),
          ...(sitzung?.handzeichen === undefined ? {} : { handzeichen: sitzung.handzeichen }),
        });
        setze({ akteId: geoeffnet.akteId, lagebild: undefined, folge: -1, ...LEERE_ANSICHTEN });
      });
    },

    async schliesseEinsatz() {
      const akteId = hole().akteId;
      if (akteId === undefined) return;
      await mitFehlerbild(async () => {
        await rufe({ art: "einsatzSchliessen", akteId });
        setze({ akteId: undefined, lagebild: undefined, folge: -1, ...LEERE_ANSICHTEN });
      });
    },

    baum: undefined,
    tabelle: undefined,
    tagebuch: undefined,
    untertabelle: undefined,
    kosten: undefined,
    anforderungen: undefined,
    anforderungsfilter: {},
    fuest: undefined,
    eingangskorb: undefined,
    eingangsfilter: {},
    eeb: undefined,
    eebFortschritt: undefined,
    htmlMonitor: undefined,
    bildschirme: undefined,
    tabellenfilter: {},
    tagebuchfilter: {},

    async holeBaum() {
      await holeAnsicht("baum", (akteId) => ({ art: "baumAnfordern", akteId, ohneArchiv: false }));
    },

    async holeTabelle() {
      const filter = hole().tabellenfilter;
      await holeAnsicht("tabelle", (akteId) => ({
        art: "tabelleAnfordern",
        akteId,
        von: filter.von ?? 0,
        anzahl: SEITE,
        ...(filter.abschnittId === undefined ? {} : { abschnittId: filter.abschnittId }),
        ...(filter.suche === undefined ? {} : { suche: filter.suche }),
        ...(filter.mitStillgelegten === undefined ? {} : { mitStillgelegten: filter.mitStillgelegten }),
        ...(filter.status === undefined || filter.status.length === 0 ? {} : { status: [...filter.status] }),
        ...(filter.gliederung === true ? { gliederung: true } : {}),
        ...(filter.gliederung === true && filter.ohneLeereBereiche === true ? { ohneLeereBereiche: true } : {}),
        ...filter.auswertung,
      }));
    },

    async holeKosten() {
      await holeAnsicht("kosten", (akteId) => ({ art: "kostenAnfordern", akteId }));
    },

    async holeAnforderungen() {
      const filter = hole().anforderungsfilter;
      await holeAnsicht("anforderungen", (akteId) => ({
        art: "anforderungenAnfordern",
        akteId,
        von: filter.von ?? 0,
        anzahl: SEITE,
        ...(filter.zustaende === undefined ? {} : { zustaende: [...filter.zustaende] }),
        ...(filter.suche === undefined ? {} : { suche: filter.suche }),
      }));
    },

    async holeFuest() {
      await holeAnsicht("fuest", (akteId) => ({ art: "fuestAnfordern", akteId }));
    },

    async holeEingangskorb() {
      const filter = hole().eingangsfilter;
      await holeAnsicht("eingangskorb", (akteId) => ({
        art: "eingangskorbAnfordern",
        akteId,
        von: filter.von ?? 0,
        anzahl: SEITE,
        ...(filter.zustaende === undefined ? {} : { zustaende: [...filter.zustaende] }),
        ...(filter.einheitSchluessel === undefined
          ? {}
          : { einheitSchluessel: filter.einheitSchluessel }),
        ...(filter.suche === undefined ? {} : { suche: filter.suche }),
        ...(filter.nurKoepfe === undefined ? {} : { nurKoepfe: filter.nurKoepfe }),
      }));
    },

    async holeRevisionen(einheitSchluessel) {
      const akteId = hole().akteId;
      if (akteId === undefined) return [];
      // **Nicht über `mitFehlerbild`** — dieselbe Regel wie bei den anderen
      // Ansichtsrufen (siehe `holeAnsicht`): Ein fehlgeschlagener Ansichtsruf
      // ist kein Fehlerbild über dem ganzen Fenster. Er wird als Hinweis
      // geführt, und der Dialog bleibt leer.
      let antwort;
      try {
        antwort = await rufe({ art: "eingangskorbAnfordern", akteId, einheitSchluessel });
      } catch (fehler) {
        merkeHinweis("warnung", fehler instanceof Error ? fehler.message : String(fehler));
        return [];
      }
      // Nach `stand` geordnet und nicht nach Empfangszeit: Ein nachgescannter
      // Papierbogen von gestern kommt später an und ist trotzdem die ältere
      // Fassung (§2.6).
      return [...antwort.zeilen].sort((links, rechts) => {
        const nachStand = links.stand.localeCompare(rechts.stand);
        return nachStand !== 0 ? nachStand : links.empfangenAm.localeCompare(rechts.empfangenAm);
      });
    },

    async holeAenderung(einheitSchluessel) {
      const akteId = hole().akteId;
      if (akteId === undefined) return null;
      try {
        return await rufe({ art: "fassungsvergleichAnfordern", akteId, einheitSchluessel });
      } catch (fehler) {
        merkeHinweis("warnung", fehler instanceof Error ? fehler.message : String(fehler));
        return null;
      }
    },

    async lieseBuendel(text, abschnittId) {
      const akteId = hole().akteId;
      if (akteId === undefined) return undefined;
      // **Über `mitFehlerbild`**, anders als die Ansichtsrufe: Das Einlesen
      // ist ein Bedienschritt und schreibt in die Akte. Scheitert er, ist das
      // ein Fehlerbild und kein Hinweis am Rand.
      return mitFehlerbild(() => rufe({ art: "buendelEinlesen", akteId, text, abschnittId }));
    },

    async schreibeBuendel() {
      const akteId = hole().akteId;
      if (akteId === undefined) return undefined;
      return mitFehlerbild(() => rufe({ art: "buendelSchreiben", akteId }));
    },

    async schreibeErfassungsboegen(einheitIds) {
      const akteId = hole().akteId;
      if (akteId === undefined || einheitIds.length === 0) return undefined;
      return mitFehlerbild(() => rufe({ art: "erfassungsboegenSchreiben", akteId, einheitIds: [...einheitIds] }));
    },

    async korrigiereVokabeln() {
      const akteId = hole().akteId;
      if (akteId === undefined) return undefined;
      return mitFehlerbild(() => rufe({ art: "vokabelnKorrigieren", akteId }));
    },

    async setzeEingangsfilter(filter) {
      setze({ eingangsfilter: filter });
      await hole().holeEingangskorb();
    },

    async setzeAnforderungsfilter(filter) {
      setze({ anforderungsfilter: filter });
      await hole().holeAnforderungen();
    },

    async holeTagebuch() {
      const filter = hole().tagebuchfilter;
      await holeAnsicht("tagebuch", (akteId) => ({
        art: "tagebuchAnfordern",
        akteId,
        von: filter.von ?? 0,
        anzahl: SEITE,
        ...(filter.einheitId === undefined ? {} : { einheitId: filter.einheitId }),
        ...(filter.abschnittId === undefined ? {} : { abschnittId: filter.abschnittId }),
        ...(filter.suche === undefined ? {} : { suche: filter.suche }),
        ...(filter.nurRuecknahmen === undefined ? {} : { nurRuecknahmen: filter.nurRuecknahmen }),
        ...(filter.nurTagebuchrelevant === undefined ? {} : { nurTagebuchrelevant: filter.nurTagebuchrelevant }),
      }));
    },

    async holeUntertabelle(einheitId) {
      await holeAnsicht("untertabelle", (akteId) => ({
        art: "untertabelleAnfordern",
        akteId,
        einheitId,
      }));
    },

    async scanne(text) {
      const akteId = hole().akteId;
      if (akteId === undefined) return;
      // **Kein** `mitFehlerbild`: Ein misslungener Scan ist kein Fehler des
      // Fensters, sondern ein Befund über den Scan — und er steht als
      // Meldung im Sammelstand, wo die Maske ihn zeigt.
      const stand = await rufe({ art: "eebScan", akteId, text });
      setze({ eeb: stand });
    },

    async liesBogendateien(texte) {
      const akteId = hole().akteId;
      if (akteId === undefined) return;
      // Wie beim Scan: Eine Datei ohne Bogen ist ein Befund, kein Fehlerbild.
      const stand = await rufe({ art: "eebDatei", akteId, texte: [...texte] });
      // Eine Datei ohne Bogen verdrängt nichts: Der Worker hält den zuvor
      // gelesenen Bogen weiter, also bleibt auch seine Vorschau stehen.
      const vorher = hole().eeb;
      const bleibt = stand.art === "unlesbar" && vorher?.vorschau !== undefined && stand.meldung !== undefined;
      setze({ eeb: bleibt ? { ...vorher, meldung: stand.meldung } : stand });
    },

    async ueberspringeScan() {
      const akteId = hole().akteId;
      if (akteId === undefined) return;
      setze({ eeb: await rufe({ art: "eebUeberspringen", akteId }) });
    },

    async setzeScanZurueck() {
      const akteId = hole().akteId;
      if (akteId === undefined) return;
      setze({ eeb: await rufe({ art: "eebZuruecksetzen", akteId }) });
    },

    async uebernimmScan(abschnittId) {
      const akteId = hole().akteId;
      if (akteId === undefined) return undefined;
      const ergebnis = await mitFehlerbild(() =>
        rufe({ art: "eebUebernehmen", akteId, abschnittId }),
      );
      if (ergebnis?.art === "uebernommen") {
        setze({ eeb: ergebnis.naechster });
        await hole().frischeAnsichten();
      }
      return ergebnis;
    },

    async uebernimmAlleScans(abschnittId) {
      const akteId = hole().akteId;
      if (akteId === undefined) return undefined;
      const gesamt = (hole().eeb?.wartend ?? 0) + 1;
      setze({ eebFortschritt: { fertig: 0, gesamt } });
      const ergebnis = await mitFehlerbild(() =>
        rufe({ art: "eebAlleUebernehmen", akteId, abschnittId }),
      );
      setze({ eebFortschritt: undefined });
      if (ergebnis !== undefined) {
        // Nach einem Abbruch steht der nächste offene Bogen in der Maske.
        setze({ eeb: ergebnis.naechster });
        await hole().frischeAnsichten();
      }
      return ergebnis;
    },

    async brecheMassenimportAb() {
      const akteId = hole().akteId;
      const fortschritt = hole().eebFortschritt;
      if (akteId === undefined || fortschritt === undefined) return;
      setze({ eebFortschritt: { ...fortschritt, abbrechend: true } });
      await mitFehlerbild(() => rufe({ art: "eebAbbrechen", akteId }));
    },

    async erzeugeAusgabe(ausgabe, format, organisation) {
      const akteId = hole().akteId;
      if (akteId === undefined) return undefined;
      return mitFehlerbild(() =>
        rufe({
          art: "ausgabeErzeugen",
          akteId,
          ausgabe,
          format,
          ...(organisation === undefined ? {} : { organisation }),
        }),
      );
    },

    async schalteHtmlMonitor(an, mitStatus, organisation) {
      const akteId = hole().akteId;
      if (akteId === undefined) return;
      await mitFehlerbild(async () => {
        const pfad = await rufe({
          art: "htmlMonitorSchalten",
          akteId,
          an,
          ...(mitStatus === undefined ? {} : { mitStatus }),
          ...(organisation === undefined ? {} : { organisation }),
        });
        setze({ htmlMonitor: pfad ?? undefined });
      });
    },

    async ladeBildschirme() {
      await mitFehlerbild(async () => {
        setze({ bildschirme: await rufe({ art: "bildschirmeAuflisten" }) });
      });
    },

    async oeffneMonitor(bildschirmId) {
      await mitFehlerbild(async () => {
        await rufe({
          art: "monitorOeffnen",
          ...(bildschirmId === undefined ? {} : { bildschirmId }),
        });
      });
    },

    async schliesseMonitor() {
      await mitFehlerbild(async () => {
        await rufe({ art: "monitorSchliessen" });
      });
    },

    async setzeTabellenfilter(filter) {
      // Ein geänderter Filter setzt den Ausschnitt zurück: Wer auf Seite 4
      // steht und dann sucht, will nicht Seite 4 der neuen Treffermenge.
      setze({ tabellenfilter: { von: 0, ...filter } });
      await hole().holeTabelle();
    },

    async setzeTagebuchfilter(filter) {
      setze({ tagebuchfilter: { von: 0, ...filter } });
      await hole().holeTagebuch();
    },

    async frischeAnsichten() {
      const zustand = hole();
      // Nur, was schon einmal geholt wurde: Eine zugeklappte Ansicht kostet
      // so nichts, und genau darauf beruht der Zuschnitt aus M3.7 — geschoben
      // wird ein Zeiger, geholt wird, was offen ist.
      const einheitId = zustand.untertabelle?.einheitId;
      await Promise.all([
        zustand.baum === undefined ? undefined : zustand.holeBaum(),
        zustand.tabelle === undefined ? undefined : zustand.holeTabelle(),
        zustand.tagebuch === undefined ? undefined : zustand.holeTagebuch(),
        einheitId === undefined ? undefined : zustand.holeUntertabelle(einheitId),
        zustand.kosten === undefined ? undefined : zustand.holeKosten(),
        zustand.anforderungen === undefined ? undefined : zustand.holeAnforderungen(),
        zustand.fuest === undefined ? undefined : zustand.holeFuest(),
        zustand.eingangskorb === undefined ? undefined : zustand.holeEingangskorb(),
      ]);
    },

    bezug: undefined,
    holtPaket: false,

    async holePaket() {
      // **Kein `mitFehlerbild`**: Der Vorgang hat sein eigenes Ergebnisfeld,
      // und eine Ablehnung ist hier eine Auskunft und kein Fehler des
      // Fensters. Ein Fehlerbild über allem verdeckte genau den Grund.
      if (hole().holtPaket) return;
      setze({ holtPaket: true, bezug: undefined });
      try {
        const befund = await rufe({ art: "programmpaketHolen" });
        if (befund !== null && typeof befund === "object") setze({ bezug: befund as Bezugsbefund });
      } catch (fehler) {
        setze({
          bezug: {
            art: "abgelehnt",
            grund: "netzfehler",
            meldung: fehler instanceof Error ? fehler.message : String(fehler),
          },
        });
      } finally {
        setze({ holtPaket: false });
        // Nach einem geholten Paket steht auf dem Share etwas Neues — der
        // Hinweis daneben soll das sofort zeigen und nicht erst beim
        // nächsten Start.
        await hole().pruefeProgrammstand();
      }
    },

    diagnose: undefined,

    async holeDiagnose() {
      // Wie beim Programmstand **kein** `mitFehlerbild`: Diese Ansicht wird
      // geöffnet, **weil** etwas klemmt. Ein Fehlerbild über dem Fenster
      // verdeckte dann genau die Auskunft, die jemand sucht.
      try {
        const befund = await rufe({ art: "diagnoseAnfordern" });
        if (befund !== null && typeof befund === "object") setze({ diagnose: befund as Diagnose });
      } catch (fehler) {
        merkeHinweis("warnung", fehler instanceof Error ? fehler.message : String(fehler));
      }
    },

    programmstand: undefined,

    async pruefeProgrammstand() {
      // **Nicht über `mitFehlerbild`**: Ein Share ohne Programmordner ist der
      // Normalfall, und ein Fehlerbild über dem ganzen Fenster wäre eine
      // Meldung über einen Normalzustand.
      try {
        const befund = await rufe({ art: "programmstandPruefen" });
        // Ein `null` ueber die Prozessgrenze ist kein Befund. Es kommt vor,
        // wenn eine Schale den Ruf nicht kennt — und eine Ansicht, die darauf
        // ein Feld liest, stuerzt ab, statt nichts zu zeigen.
        if (befund !== null && typeof befund === "object") setze({ programmstand: befund });
      } catch (fehler) {
        merkeHinweis("warnung", fehler instanceof Error ? fehler.message : String(fehler));
      }
    },

    async bediene(entwurf) {
      const akteId = hole().akteId;
      if (akteId === undefined) return undefined;
      bestaetigungen.beginne(entwurf.typ, hole().lagebild);
      const ergebnis = await mitFehlerbild(() => rufe({ art: "bedienen", akteId, entwurf }));
      const bestaetigung =
        ergebnis?.art === "geschrieben" ? bestaetigungen.geschrieben(hole().lagebild, Date.now()) : undefined;
      if (bestaetigung === undefined) bestaetigungen.vergiss();
      else setze({ letzteBestaetigung: bestaetigung });
      // Ein beendeter oder archivierter Einsatz weist jedes Schreiben ab. Viele
      // Masken und Zellen werten ein `abgewiesen` nicht aus; ohne diesen
      // Hinweis bliebe der Versuch dort stumm, und der Bediener hielte die
      // Eingabe für angekommen.
      if (ergebnis?.art === "abgewiesen" && ergebnis.code === CODE_EINSATZ_ABGESCHLOSSEN) {
        merkeHinweis("warnung", ergebnis.meldung);
      }
      return ergebnis;
    },

    async zurueck(grund) {
      const akteId = hole().akteId;
      if (akteId === undefined) return undefined;
      // Der Name vorher: Nach der Rücknahme steht oben schon der Schritt davor.
      const schritt = obersterSchritt(hole().lagebild);
      bestaetigungen.vergiss();
      const ergebnis = await mitFehlerbild(() =>
        rufe({ art: "zurueck", akteId, ...(grund === undefined ? {} : { grund }) }),
      );
      if (ergebnis?.art === "geschrieben") setze({ letzteBestaetigung: ruecknahmeBestaetigung(schritt, Date.now()) });
      return ergebnis;
    },

    melde(stufe, text) {
      merkeHinweis(stufe, text);
    },

    nimmMitteilung(mitteilung) {
      const zustand = hole();
      if (mitteilung.art === "hinweis") {
        merkeHinweis(mitteilung.stufe, mitteilung.text);
        // Entscheidung 6: Ton bei Blitz, abschaltbar je Arbeitsplatz (Vorbelegung an).
        if (mitteilung.ton === "blitz" && zustand.einstellungen.tonBeiBlitz !== false) spieleBlitzton();
        return;
      }
      if (mitteilung.art === "eebFortschritt") {
        // Nur solange der Massenimport läuft: Ein Nachzügler nach dem Ende
        // ließe den Balken sonst wieder erscheinen.
        if (mitteilung.akteId !== zustand.akteId || zustand.eebFortschritt === undefined) return;
        setze({ eebFortschritt: { ...zustand.eebFortschritt, fertig: mitteilung.fertig, gesamt: mitteilung.gesamt } });
        return;
      }
      if (mitteilung.art === "akteGeschlossen") {
        if (mitteilung.akteId !== zustand.akteId) return;
        merkeHinweis("warnung", mitteilung.meldung);
        setze({ akteId: undefined, lagebild: undefined, folge: -1, ...LEERE_ANSICHTEN });
        return;
      }
      // Eine Mitteilung für eine andere Akte gehört einem anderen Fenster.
      if (mitteilung.akteId !== zustand.akteId) return;

      if (mitteilung.voll !== undefined) {
        const vorher = zustand.lagebild?.lageZeiger;
        setze({ lagebild: mitteilung.voll, folge: mitteilung.folge });
        nachgetrageneBestaetigung(mitteilung.voll);
        if (vorher !== mitteilung.voll.lageZeiger) void hole().frischeAnsichten();
        return;
      }
      if (zustand.lagebild === undefined) {
        // Ein Delta ohne Bild: Es gibt nichts, worauf es sich auftragen ließe.
        // Der volle Stand wird angefordert, statt ein halbes Bild zu erfinden.
        void rufe({ art: "standAnfordern", akteId: mitteilung.akteId });
        return;
      }
      if (mitteilung.folge !== zustand.folge + 1) {
        // Eine Lücke. Sie ist im Betrieb möglich — ein Fenster, das während
        // eines Deltas neu lädt, hat die vorherige Mitteilung nie gesehen.
        void rufe({ art: "standAnfordern", akteId: mitteilung.akteId });
        return;
      }
      const neuesBild = lagebildMit(zustand.lagebild, mitteilung.geaendert ?? {});
      setze({ lagebild: neuesBild, folge: mitteilung.folge });
      nachgetrageneBestaetigung(neuesBild);
      // M3.7: Der Zeiger ist die einzige Auskunft, die der Worker über
      // fachliche Änderungen schiebt. Ändert er sich, ist jedes offene Bild
      // veraltet — und nur die offenen werden nachgeholt.
      if (zustand.lagebild.lageZeiger !== neuesBild.lageZeiger) void hole().frischeAnsichten();
    },

    loescheFehler() {
      setze({ fehler: undefined });
    },

    loescheHinweise(nummern) {
      setze({ hinweise: nummern === undefined ? [] : hole().hinweise.filter((h) => !nummern.includes(h.nummer)) });
    },

    entferneVerbindungsmeldungen() {
      const zustand = hole();
      const fehler = zustand.fehler !== undefined && VERBINDUNGSMELDUNGEN.includes(zustand.fehler);
      setze({
        ...(fehler ? { fehler: undefined } : {}),
        hinweise: zustand.hinweise.filter((h) => !VERBINDUNGSMELDUNGEN.includes(h.text)),
      });
    },
  };
});
