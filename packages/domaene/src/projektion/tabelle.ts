/**
 * Die Einheitentabelle als Projektion (M3.2).
 *
 * Die Excel führt eine Einheit als **eine Zeile mit 48 Spalten** (Blatt
 * „Stärke“, B..AW; Bestandsaufnahme `excel-domaenenmodell.md` §2). Drei
 * Spaltengruppen sind darin ausgeblendet und per Menü zuschaltbar —
 * „Ressourcenplanung“ (L:Y), „Logistikdaten“ (AC:AI), „Kostenübersicht“
 * (AN:AW). Genau diese Gruppen nennt die DoD von M3.2 mit „ein- und
 * ausblendbar", und genau sie stehen deshalb hier: als Tabelle, nicht als
 * Fallunterscheidung in einer Komponente.
 *
 * **Warum die Spalten in Ring 2 stehen.** An jeder Spalte hängt mehr als eine
 * Überschrift: der Feldpfad, unter dem der Wert im Zustand liegt (§3.2), die
 * Ereignisart, mit der eine Änderung geschrieben wird (§5.4), und damit auch
 * die Stelle, an der ein `vorherPasstNicht` sichtbar wird (§2.2a, Auflage 6).
 * Wer diese Zuordnung im Renderer führt, führt sie neben dem Katalog ein
 * zweites Mal — und eine Inline-Bearbeitung, die die falsche Ereignisart
 * schreibt, fällt erst am Konflikthinweis eines anderen Arbeitsplatzes auf.
 *
 * **Die Excel-Spaltenbuchstaben stehen mit dabei.** Sie sind kein Zierat: Die
 * Führungsstelle arbeitet die Referenzlage (Entscheidung 8) in der Excel und
 * vergleicht sie Spalte für Spalte gegen diese Tabelle.
 */

import {
  EINHEIT_STATUS,
  ORGANISATIONEN,
  PERSONAL_ERFASSUNGEN,
  SCHICHTEN,
  TAKTISCHE_EBENEN,
} from "../ereignis.js";
import { spaltenwertTitel, zeitpunktText } from "../beschriftungen.js";
import type { Auswahlwert } from "../beschriftungen-einheitsteile.js";
import {
  anzeigename,
  auftragsText,
  erreichbarkeit,
  funkrufnameDerEinheit,
  gesamtstaerke,
  geraeteText,
  herkunftText,
  logistik,
  zaehlklasse,
  type Zaehlklasse,
} from "../kennzahlen.js";
import { funkrufnameText } from "../funkrufname.js";
import { statusSeit } from "../statuszeit.js";
import type { Spaltenart } from "../zug-werte.js";
import type { Id, Staerke, Zeitpunkt } from "../werte.js";
import type { Beobachtung, EinheitZustand, Konflikthinweis, Zustand } from "../zustand.js";
import { abloesungDerEinheit, type Marke } from "./abloesung.js";
import { filtere, filterergebnis, wirksameBedingungen, type Filterbedingung, type Filterergebnis } from "./einheitenfilter.js";
import { einheitenindex } from "./einheitenindex.js";
import { trifftSuche } from "./einheitensuche.js";
import { filterauswahl, type Filterauswahl } from "./filterwerte.js";
import { kontaktstand, kontaktText, type Kontaktstand } from "./funkkontakt.js";
import { gliedereEinheiten, type Tabellengliederung } from "./gliederung.js";
import { gruppiereEinheiten, type Gruppierungswahl, type Tabellengruppierung } from "./gruppierung.js";
import { eingetrageneKlassen, liste } from "./qualifikation.js";
import { rufgruppeGilt, rufgruppenAnzeige, rufgruppenAuswahl } from "./rufgruppen.js";
import { eigeneSpalten, spaltenwerteDerEinheit, type EigeneSpalte, type Spaltenzelle } from "./spalten.js";
import { spaltensummen, type Spaltensummen } from "./spaltensummen.js";
import { zugangaben, type Zugangaben } from "./zug.js";
import { ordneZuege } from "./zugordnung.js";
import { zugwarnungDerZeile, type Zugwarnung } from "./zugwarnung.js";

// ---------------------------------------------------------------------------
// Die Spalten
// ---------------------------------------------------------------------------

/**
 * Die vier Gruppen der Excel plus die Stärke.
 *
 * `GRUNDDATEN` und `STAERKE` sind in der Vorlage immer sichtbar (Spalten B..K,
 * Z..AB und AJ..AM); die anderen drei sind ausgeblendet. Die Vorbelegung
 * unten führt dieselbe Wahl fort — nicht aus Nachahmung, sondern weil eine
 * Tabelle mit 48 sichtbaren Spalten auf einem Führungsstellen-Laptop
 * horizontal scrollt, und die Lage steht in den ersten elf.
 */
export type Spaltengruppe =
  | "GRUNDDATEN"
  | "STAERKE"
  | "RESSOURCENPLANUNG"
  | "LOGISTIKDATEN"
  | "KOSTENUEBERSICHT"
  | "FUNK"
  // S1-Ausbau §5: die eigenen Spalten des Einsatzes. Sie stehen im Zustand
  // und deshalb nicht in `SPALTENGRUPPEN` und `SPALTEN`.
  | "EIGENE";

export const SPALTENGRUPPEN: readonly Spaltengruppe[] = [
  "GRUNDDATEN",
  "STAERKE",
  "RESSOURCENPLANUNG",
  "LOGISTIKDATEN",
  "KOSTENUEBERSICHT",
  // Funkplan (KONZEPT-FUNKPLAN.md §6): keine Spalte der Excel, deshalb am
  // Ende und in der Vorbelegung ausgeblendet wie Logistik und Kosten.
  "FUNK",
];

/** Die Gruppen, die ohne Zutun sichtbar sind (Excel `sheet2.xml <cols>`). */
export const SICHTBARE_GRUPPEN_VORBELEGUNG: readonly Spaltengruppe[] = ["GRUNDDATEN", "STAERKE"];

/**
 * Wie eine Änderung an dieser Spalte geschrieben wird (§5.4).
 *
 * Vier Wege, und die Unterscheidung gehört in diese Tabelle und nirgendwo
 * sonst: `EinheitStammdatenGeaendert` benennt sein Feld in der Nutzlast,
 * `ZeitpunktGesetzt` und `LogistikGesetzt` ebenso (mit Präfix), und die drei
 * Arten mit festem Feld (`StatusGesetzt`, `SchichtGesetzt`,
 * `StaerkeGeaendert`) tragen gar keinen Feldnamen.
 */
export type Schreibweg =
  | { readonly art: "stammdaten"; readonly feld: string }
  | { readonly art: "festeArt"; readonly typ: string }
  | { readonly art: "zeitpunkt"; readonly feld: string }
  | { readonly art: "logistik"; readonly feld: string }
  | { readonly art: "spaltenwert"; readonly spalteId: Id; readonly spaltenart: Spaltenart };

export interface Spalte {
  /** Schlüssel der Spalte und zugleich Name des Zustandsfeldes, wo es eines gibt. */
  readonly schluessel: string;
  readonly kopf: string;
  /** Die Spalte des Blatts „Stärke“, aus der sie stammt. */
  readonly excel: string;
  readonly gruppe: Spaltengruppe;
  readonly art: "text" | "zahl" | "auswahl" | "zeitpunkt" | "staerke" | "berechnet";
  /** Bei `auswahl`: die bekannte Liste (§3.7 — der Bereich bleibt offen). */
  readonly werte?: readonly string[];
  /**
   * Bei `auswahl` ohne feste Liste: woher die Werte kommen. Die Rufgruppen
   * sind Daten des Einsatzes, keine Wertebereiche; {@link auswahlwerte}
   * liefert sie aus dem Zustand.
   */
  readonly werteAus?: "rufgruppen";
  /** Fehlt bei berechneten Spalten und bei den Sammelspalten aus Untertabellen. */
  readonly schreibt?: Schreibweg;
  /** Der Feldpfad im Zustand, an dem Hinweise dieser Spalte hängen (§3.8a). */
  readonly feldpfad?: string;
}

const s = (spalte: Spalte): Spalte => spalte;

/**
 * Die Spalten in der Reihenfolge des Blatts „Stärke“.
 *
 * Die Reihenfolge ist die der Excel und nicht die des Zielmodells: Wer die
 * Referenzlage vergleicht, liest von links nach rechts in beiden.
 */
export const SPALTEN: readonly Spalte[] = [
  // B..K — die immer sichtbaren Grunddaten
  s({ schluessel: "fuestKennung", kopf: "FüSt.", excel: "B", gruppe: "GRUNDDATEN", art: "text",
      schreibt: { art: "stammdaten", feld: "fuestKennung" }, feldpfad: "fuestKennung" }),
  s({ schluessel: "bezeichnung", kopf: "Bezeichnung", excel: "C", gruppe: "GRUNDDATEN", art: "text",
      schreibt: { art: "stammdaten", feld: "bezeichnung" }, feldpfad: "bezeichnung" }),
  s({ schluessel: "organisation", kopf: "Organisation", excel: "D", gruppe: "GRUNDDATEN",
      art: "auswahl", werte: ORGANISATIONEN,
      schreibt: { art: "stammdaten", feld: "organisation" }, feldpfad: "organisation" }),
  s({ schluessel: "herkunft", kopf: "Herkunft", excel: "E", gruppe: "GRUNDDATEN", art: "berechnet" }),
  s({ schluessel: "ebene", kopf: "Gliederungsebene", excel: "F/G/H/I", gruppe: "GRUNDDATEN",
      art: "auswahl", werte: TAKTISCHE_EBENEN,
      schreibt: { art: "stammdaten", feld: "ebene" }, feldpfad: "ebene" }),
  // Spalte J und K der Excel sind mehrzeiliger Freitext; im Zielmodell sind es
  // eigene Entitäten (Fahrzeug, Auftrag). Die Tabelle zeigt sie als Sammelzeile
  // und schreibt sie nicht — die Untertabellen tun das (ZDM §3.2).
  s({ schluessel: "geraete", kopf: "Geräte / Fahrzeuge", excel: "J", gruppe: "GRUNDDATEN", art: "berechnet" }),
  s({ schluessel: "auftraege", kopf: "Aufträge", excel: "K", gruppe: "GRUNDDATEN", art: "berechnet" }),
  s({ schluessel: "status", kopf: "Status", excel: "Z", gruppe: "GRUNDDATEN", art: "auswahl",
      werte: EINHEIT_STATUS, schreibt: { art: "festeArt", typ: "StatusGesetzt" }, feldpfad: "status" }),
  s({ schluessel: "schicht", kopf: "Schicht", excel: "AA", gruppe: "GRUNDDATEN", art: "auswahl",
      werte: SCHICHTEN, schreibt: { art: "festeArt", typ: "SchichtGesetzt" }, feldpfad: "schicht" }),
  s({ schluessel: "einheitSchluessel", kopf: "ID Erfassungsbogen", excel: "AB", gruppe: "GRUNDDATEN",
      art: "text", schreibt: { art: "stammdaten", feld: "einheitSchluessel" }, feldpfad: "einheitSchluessel" }),
  s({ schluessel: "personalErfassung", kopf: "Personalerfassung", excel: "—", gruppe: "GRUNDDATEN",
      art: "auswahl", werte: PERSONAL_ERFASSUNGEN,
      schreibt: { art: "stammdaten", feld: "personalErfassung" }, feldpfad: "personalErfassung" }),

  // AJ..AM — die Stärke
  s({ schluessel: "staerke", kopf: "Fü / UFü / He", excel: "AJ/AK/AL", gruppe: "STAERKE",
      art: "staerke", schreibt: { art: "festeArt", typ: "StaerkeGeaendert" }, feldpfad: "staerke" }),
  s({ schluessel: "gesamt", kopf: "Gesamt", excel: "AM", gruppe: "STAERKE", art: "berechnet" }),

  // L..Y — Ressourcenplanung
  s({ schluessel: "erreichbarkeit", kopf: "Erreichbarkeit", excel: "L", gruppe: "RESSOURCENPLANUNG",
      art: "text", schreibt: { art: "stammdaten", feld: "erreichbarkeitOverride" },
      feldpfad: "erreichbarkeitOverride" }),
  s({ schluessel: "verfuegbarBis", kopf: "Verfügbar bis", excel: "M", gruppe: "RESSOURCENPLANUNG",
      art: "zeitpunkt", schreibt: { art: "zeitpunkt", feld: "verfuegbarBis" }, feldpfad: "verfuegbarBis" }),
  // N..S — die Ablösung. Berechnet aus der Anforderung, die diese Einheit
  // ablösen soll (K12, `abloesung.ts`); geschrieben wird im Blatt Anforderungen.
  s({ schluessel: "abloesungAngefordert", kopf: "Ablösung angefordert", excel: "N",
      gruppe: "RESSOURCENPLANUNG", art: "berechnet" }),
  s({ schluessel: "anforderungsKennung", kopf: "Anforderungs-ID", excel: "O",
      gruppe: "RESSOURCENPLANUNG", art: "berechnet" }),
  s({ schluessel: "zugesagtFuer", kopf: "Zugesagt für", excel: "P", gruppe: "RESSOURCENPLANUNG",
      art: "berechnet" }),
  s({ schluessel: "zugesagtVon", kopf: "Zugesagt von", excel: "Q", gruppe: "RESSOURCENPLANUNG",
      art: "berechnet" }),
  s({ schluessel: "abloesungDurch", kopf: "Ablösung durch", excel: "R", gruppe: "RESSOURCENPLANUNG",
      art: "berechnet" }),
  s({ schluessel: "vorgesehenerAuftrag", kopf: "Vorgesehener Auftrag", excel: "S",
      gruppe: "RESSOURCENPLANUNG", art: "berechnet" }),
  s({ schluessel: "eingetroffenAm", kopf: "Eingetroffen", excel: "T", gruppe: "RESSOURCENPLANUNG",
      art: "zeitpunkt", schreibt: { art: "zeitpunkt", feld: "eingetroffenAm" }, feldpfad: "eingetroffenAm" }),
  s({ schluessel: "einsatzendeAm", kopf: "Einsatzende", excel: "U", gruppe: "RESSOURCENPLANUNG",
      art: "zeitpunkt", schreibt: { art: "zeitpunkt", feld: "einsatzendeAm" }, feldpfad: "einsatzendeAm" }),
  s({ schluessel: "rueckfuehrungAm", kopf: "Rückführung", excel: "V", gruppe: "RESSOURCENPLANUNG",
      art: "zeitpunkt", schreibt: { art: "zeitpunkt", feld: "rueckfuehrungAm" }, feldpfad: "rueckfuehrungAm" }),
  // S1-Ausbau §2: keine Spalte der Excel; Grundlage der OV-Abwesenheit.
  s({ schluessel: "ovVerlassenAm", kopf: "OV verlassen", excel: "—", gruppe: "RESSOURCENPLANUNG",
      art: "zeitpunkt", schreibt: { art: "zeitpunkt", feld: "ovVerlassenAm" }, feldpfad: "ovVerlassenAm" }),
  s({ schluessel: "bemerkung", kopf: "Bemerkungen", excel: "W", gruppe: "RESSOURCENPLANUNG",
      art: "text", schreibt: { art: "stammdaten", feld: "bemerkung" }, feldpfad: "bemerkung" }),

  // AC..AI — Logistikdaten
  s({ schluessel: "weiblich", kopf: "Weibl.", excel: "AC", gruppe: "LOGISTIKDATEN", art: "zahl",
      schreibt: { art: "logistik", feld: "weiblich" }, feldpfad: "logistik/weiblich" }),
  s({ schluessel: "divers", kopf: "Div.", excel: "AD", gruppe: "LOGISTIKDATEN", art: "zahl",
      schreibt: { art: "logistik", feld: "divers" }, feldpfad: "logistik/divers" }),
  s({ schluessel: "vegetarisch", kopf: "Veget.", excel: "AE", gruppe: "LOGISTIKDATEN", art: "zahl",
      schreibt: { art: "logistik", feld: "vegetarisch" }, feldpfad: "logistik/vegetarisch" }),
  s({ schluessel: "vegan", kopf: "Vegan.", excel: "AF", gruppe: "LOGISTIKDATEN", art: "zahl",
      schreibt: { art: "logistik", feld: "vegan" }, feldpfad: "logistik/vegan" }),
  s({ schluessel: "uebernachtungM", kopf: "ÜN (m)", excel: "AG", gruppe: "LOGISTIKDATEN", art: "zahl",
      schreibt: { art: "logistik", feld: "uebernachtungM" }, feldpfad: "logistik/uebernachtungM" }),
  s({ schluessel: "uebernachtungW", kopf: "ÜN (w)", excel: "AH", gruppe: "LOGISTIKDATEN", art: "zahl",
      schreibt: { art: "logistik", feld: "uebernachtungW" }, feldpfad: "logistik/uebernachtungW" }),
  s({ schluessel: "uebernachtungD", kopf: "ÜN (d)", excel: "AI", gruppe: "LOGISTIKDATEN", art: "zahl",
      schreibt: { art: "logistik", feld: "uebernachtungD" }, feldpfad: "logistik/uebernachtungD" }),

  // AN..AW — Kostenübersicht. Nur die **eine** Eingabespalte der Excel; alles
  // Übrige dort ist Formel und gehört nach Stufe 2 (Entscheidung 1).
  s({ schluessel: "psaSaetzeProTag", kopf: "PSA-Sätze pro Tag", excel: "AO", gruppe: "KOSTENUEBERSICHT",
      art: "zahl", schreibt: { art: "festeArt", typ: "PsaBedarfGesetzt" }, feldpfad: "psaSaetzeProTag" }),

  // Funk — die Hauptrufgruppe (schreibt `EinheitRufgruppeGesetzt`, leer heißt
  // „keine") und der Funkrufname der Einheit (K31). Die Erreichbarkeit bleibt
  // in der Ressourcenplanung: Eine Spalte gehört genau einer Gruppe
  // (Entscheidung 7).
  s({ schluessel: "rufgruppe", kopf: "Rufgruppe", excel: "—", gruppe: "FUNK", art: "auswahl",
      werteAus: "rufgruppen", schreibt: { art: "festeArt", typ: "EinheitRufgruppeGesetzt" },
      feldpfad: "rufgruppeId" }),
  s({ schluessel: "funkrufname", kopf: "Funkrufname", excel: "—", gruppe: "FUNK", art: "berechnet" }),
  // Funkplan F2: der Funkhinweis als Textspalte, dieselbe Zelle wie im Blatt.
  s({ schluessel: "funkhinweis", kopf: "Funkhinweis", excel: "—", gruppe: "FUNK", art: "text",
      schreibt: { art: "stammdaten", feld: "funkHinweis" }, feldpfad: "funkHinweis" }),
  // Funkplan F3: der letzte Kontakt (Funkprobe oder Statusmeldung). Die Zeile
  // trägt ihn ohne Uhr (`Tabellenzeile.letzterKontakt`); die Marke ab der
  // Schwelle setzt die Oberfläche mit ihrer Minutenuhr, wie „läuft ab" an
  // „Verfügbar bis" (K18).
  s({ schluessel: "letzterKontakt", kopf: "Letzter Kontakt", excel: "—", gruppe: "FUNK", art: "berechnet" }),
];

/** Die Spalte zu einem Schlüssel — die Tabelle wird oft und punktuell gefragt. */
const SPALTE_JE_SCHLUESSEL: ReadonlyMap<string, Spalte> = new Map(
  SPALTEN.map((spalte) => [spalte.schluessel, spalte]),
);

export function spalte(schluessel: string): Spalte | undefined {
  return SPALTE_JE_SCHLUESSEL.get(schluessel);
}

export function spaltenDerGruppen(gruppen: readonly Spaltengruppe[]): readonly Spalte[] {
  const gewaehlt = new Set(gruppen);
  return SPALTEN.filter((sp) => gewaehlt.has(sp.gruppe));
}

/**
 * Die Auswahlliste einer Spalte: die feste Liste mit dem Wort der Excel, oder
 * bei `werteAus` die Werte aus dem Zustand (die nicht aufgelösten Rufgruppen,
 * Anzeige Name). „Keine" ist kein Eintrag; die Zelle schreibt dafür `null`.
 */
export function auswahlwerte(zustand: Zustand, sp: Spalte): readonly Auswahlwert[] {
  if (sp.werteAus === "rufgruppen") return rufgruppenAuswahl(zustand);
  return (sp.werte ?? []).map((wert) => ({ wert, titel: spaltenwertTitel(sp.schluessel, wert) }));
}

// ---------------------------------------------------------------------------
// Die Zeile
// ---------------------------------------------------------------------------

/**
 * Eine Zelle.
 *
 * `wert` ist der Wert, den ein Bedienschritt als `vorher` mitschickt
 * (§2.2a, Auflage 6) — **nicht** der angezeigte Text. Die Trennung ist der
 * Kern der Inline-Bearbeitung: Angezeigt wird „9 Helfer“, geschickt wird das
 * Tripel, und geprüft wird gegen den Wert, den dieser Client gesehen hat.
 */
export interface Zelle {
  readonly text: string;
  readonly wert: unknown;
  /** `true`, sobald ein Hinweis an diesem Feldpfad hängt (§3.8). */
  readonly umstritten: boolean;
  /** Was der Hinweis sagt, wenn es nicht der übliche Vorher-Konflikt ist (Typ einer eigenen Spalte). */
  readonly hinweistext?: string;
  /** Fehlt, wo das Feld nie gesetzt wurde (§3.2). */
  readonly wanduhr?: string;
}

export interface Tabellenzeile extends Partial<Zugangaben> {
  readonly einheitId: Id;
  readonly abschnittId: Id;
  /** Der Name des wirksamen Abschnitts — die Kopfzelle „FüSt.“ der Excel liest sich als Wort, nicht als Kennung. */
  readonly abschnittName: string;
  readonly reihenfolge: number;
  readonly anzeige: string;
  /** Was in Summen eingeht; null, wenn die Köpfe beim Zug oder bei den Teileinheiten zählen. */
  readonly staerke: Staerke;
  readonly gesamt: number;
  /** Die Zählklasse nach der einen Zählregel (`kennzahlen.zaehlklasse`): Ist, erwartet, beendet. */
  readonly zaehlklasse: Zaehlklasse;
  /** §5.4.5: entfernte Einheiten bleiben im Zustand und sind hier gekennzeichnet. */
  readonly entfernt: boolean;
  /** §5.4.3: die Einheit ist in einer anderen aufgegangen und zählt nicht mehr. */
  readonly aufgegangen: boolean;
  /** Hinweise, deren Feldpfad auf diese Einheit zeigt (§3.8a). */
  readonly hinweise: readonly Konflikthinweis[];
  readonly zellen: { readonly [schluessel: string]: Zelle };
  /** K12 als Marke der Zeile — nur, wenn eine Ablösung angefordert ist. */
  readonly abloesung?: Marke;
  /**
   * Funkplan F3: der letzte Kontakt ohne Uhr, mit Schwelle und
   * Kontaktpflicht — Grundlage der Marke `kontaktmarke` an der Zelle
   * „Letzter Kontakt". Fehlt ohne Funkprobe und Statusmeldung.
   */
  readonly letzterKontakt?: Kontaktstand;
  /**
   * Die Vorlage, aus der die Einheit angelegt wurde — nur, wenn es eine gab.
   * „Zeile kopieren“ legt die Kopie mit demselben Verweis an (ZDM §3.2).
   */
  readonly vorlageId?: Id;
  /**
   * Der Name der obersten Herkunftsstufe, so wie die Anlage ihn schreibt.
   * Die Zelle „Herkunft“ setzt Stufe, Name und Kürzel zusammen (K27); wer
   * die Zeile kopiert, braucht den Namen allein.
   */
  readonly herkunftName?: string;
  /** S1-Ausbau §2: seit wann der Status gilt (`statusSeit`). */
  readonly statusSeit?: Zeitpunkt;
  /** S1-Ausbau §2: Grundlage der OV-Abwesenheit (`ovAbwesenheit` rechnet mit der Uhr der Anzeige). */
  readonly ovVerlassenAm?: Zeitpunkt;
  readonly rueckfuehrungAm?: Zeitpunkt;
  /** S1-Ausbau §3: Einrücktiefe unter dem Zug, wenn er im selben Abschnitt über der Zeile steht (`ordneZuege`). */
  readonly zugTiefe?: number;
  /** S1-Ausbau §3: Köpfe fehlen in der Ist-Stärke, weil der Zug noch nicht oder nicht mehr vor Ort zählt. */
  readonly zugwarnung?: Zugwarnung;
  /** S1-Ausbau §5: die Werte der sichtbaren eigenen Spalten; fehlt, solange es keine Spalte gibt. */
  readonly eigeneWerte?: { readonly [spalteId: string]: Spaltenzelle };
}

/**
 * Die gemeldete Stärke einer Zeile — was die Zelle zeigt und was Aufteilen,
 * Zusammenführen und Stärkeänderung als gesehenen Wert schreiben. `staerke`
 * ist bei einer nicht zählenden Einheit null und dafür falsch. Die
 * Zugangaben fehlen nur an Zeilen, die nicht aus {@link tabellenzeile} kommen.
 */
export function gemeldeteStaerkeDerZeile(zeile: Pick<Tabellenzeile, "staerke" | "gemeldeteStaerke">): Staerke {
  return zeile.gemeldeteStaerke ?? zeile.staerke;
}

function beobachtung(einheit: EinheitZustand, feld: string): Beobachtung<unknown> | undefined {
  const teile = feld.split("/");
  if (teile[0] === "logistik") {
    return (einheit.logistik as Record<string, Beobachtung<unknown> | undefined>)[teile[1] ?? ""];
  }
  return (einheit as unknown as Record<string, Beobachtung<unknown> | undefined>)[feld];
}

function alsText(wert: unknown): string {
  if (wert === undefined || wert === null) return "";
  if (typeof wert === "string") return wert;
  if (typeof wert === "number") return String(wert);
  if (typeof wert === "boolean") return wert ? "ja" : "nein";
  return "";
}

function staerkeText(staerke: Staerke): string {
  return `${String(staerke.fuehrer)}/${String(staerke.unterfuehrer)}/${String(staerke.mannschaft)}`;
}

/** Der Feldpfad, unter dem Hinweise zu dieser Einheit stehen (§3.8a). */
export function einheitspfad(einheitId: Id): string {
  return `einheit/${einheitId}`;
}

/**
 * Baut die Zellen einer Einheit.
 *
 * Die drei berechneten Spalten kommen aus den Kennzahlen und nicht aus dem
 * Zustand: `herkunftText` (K27), `geraeteText` (K12) und `auftragsText` (K13)
 * sind dort gegen die Excel-Formeln geprüft, und eine zweite Fassung hier
 * wäre eine zweite Wahrheit über dieselbe Spalte.
 */
export function tabellenzeile(zustand: Zustand, einheit: EinheitZustand): Tabellenzeile {
  const pfad = einheitspfad(einheit.id);
  const hinweise = zustand.hinweise.filter(
    (hinweis) => hinweis.feldpfad === pfad || hinweis.feldpfad.startsWith(`${pfad}/`),
  );
  const umstritten = new Set(hinweise.map((hinweis) => hinweis.feldpfad));
  const zahlen = logistik(zustand, einheit);
  const abloesung = abloesungDerEinheit(zustand, einheit.id);
  const kontakt = kontaktstand(zustand, einheit);

  const berechnet: Readonly<Record<string, string>> = {
    ...abloesung?.zellen,
    herkunft: herkunftText(einheit),
    geraete: geraeteText(zustand, einheit.id),
    auftraege: auftragsText(zustand, einheit.id),
    gesamt: String(gesamtstaerke(einheit)),
    funkrufname: funkrufnameDerEinheit(zustand, einheit),
    letzterKontakt: kontakt === undefined ? "" : kontaktText(kontakt),
  };

  const zellen: Record<string, Zelle> = {};
  for (const sp of SPALTEN) {
    if (sp.art === "berechnet") {
      zellen[sp.schluessel] = { text: berechnet[sp.schluessel] ?? "", wert: undefined, umstritten: false };
      continue;
    }
    if (sp.schluessel === "erreichbarkeit") {
      // K10: Die Erreichbarkeit ist eine Ableitung mit Vorrang des Overrides.
      // Angezeigt wird die Ableitung, geschrieben wird der Override.
      const feld = einheit.erreichbarkeitOverride;
      zellen[sp.schluessel] = {
        text: erreichbarkeit(einheit),
        wert: feld?.wert ?? null,
        umstritten: umstritten.has(`${pfad}/erreichbarkeitOverride`),
        ...(feld?.wanduhr === undefined ? {} : { wanduhr: feld.wanduhr }),
      };
      continue;
    }
    if (sp.schluessel === "rufgruppe") {
      zellen[sp.schluessel] = rufgruppenzelle(zustand, einheit, umstritten.has(`${pfad}/rufgruppeId`));
      continue;
    }
    if (sp.schluessel === "staerke") {
      zellen[sp.schluessel] = {
        // Die gemeldete Zahl, auch wenn sie nicht zählt (`staerkeZaehlt`).
        text: staerkeText(einheit.gemeldeteStaerke),
        wert: einheit.staerke.wert,
        umstritten: umstritten.has(`${pfad}/staerke`),
        ...(einheit.staerke.wanduhr === undefined ? {} : { wanduhr: einheit.staerke.wanduhr }),
      };
      continue;
    }
    if (sp.gruppe === "LOGISTIKDATEN") {
      // §5.4: Die Logistikfelder sind Overrides über einer Ableitung aus den
      // Personen. Angezeigt wird die Ableitung, geschrieben der Override.
      const feld = beobachtung(einheit, `logistik/${sp.schluessel}`);
      zellen[sp.schluessel] = {
        text: String((zahlen as unknown as Record<string, number>)[sp.schluessel] ?? 0),
        wert: feld?.wert ?? null,
        umstritten: umstritten.has(`${pfad}/${sp.feldpfad ?? sp.schluessel}`),
        ...(feld?.wanduhr === undefined ? {} : { wanduhr: feld.wanduhr }),
      };
      continue;
    }
    const feld = beobachtung(einheit, sp.feldpfad ?? sp.schluessel);
    zellen[sp.schluessel] = {
      // Auswahlspalten zeigen das Wort der Excel; `wert` bleibt der Schluessel.
      text:
        sp.art === "auswahl"
          ? spaltenwertTitel(sp.schluessel, alsText(feld?.wert))
          : sp.art === "zeitpunkt"
            ? zeitpunktText(alsText(feld?.wert))
            : alsText(feld?.wert),
      wert: feld?.wert ?? null,
      umstritten: umstritten.has(`${pfad}/${sp.feldpfad ?? sp.schluessel}`),
      ...(feld?.wanduhr === undefined ? {} : { wanduhr: feld.wanduhr }),
    };
  }

  return {
    einheitId: einheit.id,
    abschnittId: einheit.wirksamerAbschnittId,
    abschnittName: alsText(zustand.abschnitte[einheit.wirksamerAbschnittId]?.name.wert) || einheit.wirksamerAbschnittId,
    reihenfolge: typeof einheit.reihenfolge.wert === "number" ? einheit.reihenfolge.wert : 0,
    anzeige: anzeigename(einheit),
    staerke: einheit.wirksameStaerke,
    gesamt: gesamtstaerke(einheit),
    zaehlklasse: zaehlklasse(zustand, einheit),
    entfernt: einheit.entfernt?.wert === true,
    aufgegangen: einheit.wirksamAufgegangen,
    hinweise,
    zellen,
    ...(abloesung === undefined ? {} : { abloesung: abloesung.marke }),
    ...(kontakt === undefined ? {} : { letzterKontakt: kontakt }),
    ...kopierquelle(einheit),
    ...zugangaben(zustand, einheit),
    ...warnangabe(zustand, einheit),
    ...zeitangaben(einheit),
    ...(zustand.spalten === undefined ? {} : { eigeneWerte: spaltenwerteDerEinheit(zustand, einheit) }),
  };
}

function warnangabe(zustand: Zustand, einheit: EinheitZustand): Pick<Tabellenzeile, "zugwarnung"> {
  const warnung = zugwarnungDerZeile(zustand, einheit);
  return warnung === undefined ? {} : { zugwarnung: warnung };
}

function zeitangaben(einheit: EinheitZustand): Pick<Tabellenzeile, "statusSeit" | "ovVerlassenAm" | "rueckfuehrungAm"> {
  const seit = statusSeit(einheit);
  const verlassen = einheit.ovVerlassenAm?.wert;
  const rueck = einheit.rueckfuehrungAm?.wert;
  return {
    ...(seit === undefined ? {} : { statusSeit: seit }),
    ...(typeof verlassen === "string" ? { ovVerlassenAm: verlassen } : {}),
    ...(typeof rueck === "string" ? { rueckfuehrungAm: rueck } : {}),
  };
}

/**
 * Die Zelle der Hauptrufgruppe: Angezeigt wird der Name, geschickt die
 * Kennung. Eine aufgelöste Gruppe steht mit Vermerk da, damit die Zelle nicht
 * leer aussieht, obwohl die Einheit noch auf ihr steht.
 */
function rufgruppenzelle(zustand: Zustand, einheit: EinheitZustand, umstritten: boolean): Zelle {
  const feld = einheit.rufgruppeId;
  const id = typeof feld?.wert === "string" ? feld.wert : undefined;
  const gruppe = id === undefined ? undefined : zustand.rufgruppen?.[id];
  const name = gruppe === undefined ? (id ?? "") : rufgruppenAnzeige(gruppe);
  return {
    text: gruppe !== undefined && !rufgruppeGilt(gruppe) ? `${name} (aufgelöst)` : name,
    wert: feld?.wert ?? null,
    umstritten,
    ...(feld?.wanduhr === undefined ? {} : { wanduhr: feld.wanduhr }),
  };
}

/** Was „Zeile kopieren“ braucht und die Zellen nicht als Rohwert tragen. */
function kopierquelle(einheit: EinheitZustand): { vorlageId?: Id; herkunftName?: string } {
  const vorlageId = einheit.vorlageId?.wert;
  const hierarchie = einheit.hierarchie?.wert as readonly { name?: unknown }[] | null | undefined;
  const name = alsText(hierarchie?.[0]?.name);
  return {
    ...(typeof vorlageId === "string" && vorlageId !== "" ? { vorlageId } : {}),
    ...(name === "" ? {} : { herkunftName: name }),
  };
}

export interface Tabellenoptionen {
  /** Nur Einheiten dieses wirksamen Abschnitts. */
  readonly abschnittId?: Id;
  /** Suchtext ohne Groß-/Kleinschreibung; worüber gesucht wird, steht in `einheitensuche.ts`. */
  readonly suche?: string;
  /** Entfernte und aufgegangene Einheiten mitzeigen (§5.4.5). Vorbelegung: nein. */
  readonly mitStillgelegten?: boolean;
  /**
   * Nur Einheiten mit einem dieser Statuswerte. Leer oder fehlend heißt alle.
   * Die Zählung je Status ({@link Tabellenausschnitt.jeStatus}) läuft **vor**
   * diesem Filter, damit die Leiste auch die abgewählten Werte noch nennt.
   */
  readonly status?: readonly string[];
  /**
   * Nach Bereichen gliedern (Blatt „Stärke“ der Excel): Die Zeilen folgen
   * dann der Ordnung des Abschnittsbaums, und der Ausschnitt trägt je Bereich
   * eine Kopfzeile mit Zwischensumme ({@link Tabellenausschnitt.gliederung}).
   * Ohne die Option bleibt die flache Ausgabe, wie sie war.
   */
  readonly gliederung?: boolean;
  /** Mit `gliederung`: Bereiche ohne Zeilen weglassen. Vorbelegung: nein, wie in der Excel. */
  readonly ohneLeereBereiche?: boolean;
  /** S1-Ausbau §6: Bedingungen über beliebige Merkmale; alle müssen zutreffen. */
  readonly filter?: readonly Filterbedingung[];
  /** S1-Ausbau §6: nach einem Merkmal statt nach Bereichen gruppieren; geht vor `gliederung`. */
  readonly gruppierung?: Gruppierungswahl;
  /** Mit `gruppierung`: Schlüssel der zugeklappten Gruppen. Ihre Zeilen fehlen, ihre Kopfzeile bleibt. */
  readonly zugeklappt?: readonly string[];
  /** Die Auswahl für das Filtermenü mitliefern ({@link Tabellenausschnitt.filterauswahl}). */
  readonly mitFilterauswahl?: boolean;
  /** Nur diese Einheit, ihr Zug und ihre Teileinheiten — für die Detailansicht einer Zeile, die der Ausschnitt nicht enthält. */
  readonly umEinheit?: Id;
  /** Ausschnitt für die Übertragung: ab welcher Zeile. */
  readonly von?: number;
  /** Ausschnitt: wie viele Zeilen höchstens. */
  readonly anzahl?: number;
}

/** Einheiten und Stärke je Statuswert — die „Stärke nach Status“ des Blatts Status, auf den Ausschnitt bezogen. */
export interface Statuszaehler {
  readonly anzahl: number;
  readonly gesamt: number;
}

export interface Tabellenausschnitt {
  readonly zeilen: readonly Tabellenzeile[];
  /** Wie viele Zeilen der Filter insgesamt trifft — die Zahl unter der Tabelle. */
  readonly gesamtzahl: number;
  readonly von: number;
  /**
   * Zählung je Status über Abschnitt und Suche, aber **ohne** den Statusfilter
   * selbst. Fehlende Schlüssel heißen null; entfernte Einheiten zählen nicht.
   */
  readonly jeStatus: { readonly [status: string]: Statuszaehler };
  /**
   * Nur mit der Option `gliederung`: die Kopfzeilen über **alle** Treffer,
   * nicht nur über den Ausschnitt. `Bereichskopf.von` nennt den Index der
   * ersten Zeile in der gegliederten Gesamtliste, an dem die Ansicht die
   * Kopfzeile zwischen die Zeilen des Ausschnitts setzt.
   */
  readonly gliederung?: Tabellengliederung;
  /** Nur mit der Option `gruppierung`: die Kopfzeilen aller Gruppen, auch der zugeklappten. */
  readonly gruppierung?: Tabellengruppierung;
  /**
   * Nur, wenn Filter, Suche oder Statuswahl die Tabelle einschränken: die
   * Bedingungen im Klartext und die Zählung der Treffer — auch der Köpfe, die
   * nicht in der Summe stehen.
   */
  readonly auswahl?: Filterergebnis;
  /** Nur mit der Option `mitFilterauswahl`. */
  readonly filterauswahl?: readonly Filterauswahl[];
  /** S1-Ausbau §5: die sichtbaren eigenen Spalten in Anzeigereihenfolge; fehlt, solange es keine gibt. */
  readonly eigeneSpalten?: readonly EigeneSpalte[];
  /** S1-Ausbau §5: Summen der eigenen Zahlspalten über alle Treffer. */
  readonly spaltensummen?: Spaltensummen;
}

/** Alle Einheiten oder, mit `umEinheit`, nur sie, ihr Zug und ihre Teileinheiten. */
function einheitenUm(zustand: Zustand, id: Id | undefined): readonly EinheitZustand[] {
  if (id === undefined) return Object.values(zustand.einheiten);
  const einheit = zustand.einheiten[id];
  if (einheit === undefined) return [];
  return [id, ...(einheit.wirksameUebergeordneteId === undefined ? [] : [einheit.wirksameUebergeordneteId]), ...einheit.teileinheitIds].flatMap((e) => zustand.einheiten[e] ?? []);
}

/**
 * Die Tabelle, gefiltert und auf einen Ausschnitt beschnitten.
 *
 * **Der Ausschnitt ist der Grund, aus dem diese Funktion einen Ausschnitt und
 * keine Liste liefert.** Die DoD von M3.2 nennt 150 Einheiten; die Simulation
 * geht bis 5.000 (Entscheidung 10). Eine Projektion, die immer alles baut und
 * dem Aufrufer das Schneiden überlässt, baut bei 5.000 Einheiten 5.000 Zeilen
 * mit je 26 Zellen, um 50 davon zu zeigen — und zwar bei jeder Änderung.
 * Gefiltert und sortiert wird deshalb über den schmalen Zustandsobjekten,
 * gebaut werden nur die Zeilen des Ausschnitts.
 */
export function einheitentabelle(
  zustand: Zustand,
  optionen: Tabellenoptionen = {},
): Tabellenausschnitt {
  const suche = optionen.suche?.trim().toLocaleLowerCase("de-DE") ?? "";
  const index = einheitenindex(zustand);
  const bedingungen = wirksameBedingungen(optionen.filter);
  const vorFilter = einheitenUm(zustand, optionen.umEinheit).filter((einheit) => {
    if (optionen.mitStillgelegten !== true && (einheit.entfernt?.wert === true || einheit.wirksamAufgegangen)) {
      return false;
    }
    if (optionen.abschnittId !== undefined && einheit.wirksamerAbschnittId !== optionen.abschnittId) {
      return false;
    }
    return suche === "" || trifftSuche(index, einheit, suche);
  });
  const vorStatusfilter = filtere(index, vorFilter, bedingungen);

  const jeStatus: Record<string, Statuszaehler> = {};
  for (const einheit of vorStatusfilter) {
    if (einheit.entfernt?.wert === true || einheit.wirksamAufgegangen) continue;
    const status = typeof einheit.status.wert === "string" ? einheit.status.wert : "";
    if (status === "") continue;
    const bisher = jeStatus[status] ?? { anzahl: 0, gesamt: 0 };
    jeStatus[status] = { anzahl: bisher.anzahl + 1, gesamt: bisher.gesamt + gesamtstaerke(einheit) };
  }

  const statuswahl = optionen.status ?? [];
  const imStatus = (einheit: EinheitZustand): boolean =>
    statuswahl.length === 0 || statuswahl.includes(typeof einheit.status.wert === "string" ? einheit.status.wert : "");
  const gefiltert = vorStatusfilter.filter(imStatus);

  // §5.3, „Sekundärsortierung“: erst `reihenfolge`, dann die Id in
  // Codepoint-Ordnung — für Einheiten wie für Abschnitte. Ohne die zweite
  // Stufe hinge die Reihenfolge zweier gleichrangiger Zeilen an der
  // Schlüsselreihenfolge der Datensammlung, und zwei Clients zeigten
  // Verschiedenes, obwohl ihr Zustand konvergiert.
  gefiltert.sort((a, b) => {
    const ra = typeof a.reihenfolge.wert === "number" ? a.reihenfolge.wert : 0;
    const rb = typeof b.reihenfolge.wert === "number" ? b.reihenfolge.wert : 0;
    if (ra !== rb) return ra - rb;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });

  const eingeschraenkt = bedingungen.length > 0 || suche !== "" || statuswahl.length > 0;
  const auswahl = eingeschraenkt ? filterergebnis(index, vorFilter.filter(imStatus), gefiltert, bedingungen) : undefined;
  const gruppiert =
    optionen.gruppierung === undefined
      ? undefined
      : gruppiereEinheiten(index, gefiltert, optionen.gruppierung, {
          bedingungen,
          ...(auswahl === undefined ? {} : { texte: auswahl.bedingungen }),
          ...(optionen.zugeklappt === undefined ? {} : { zugeklappt: optionen.zugeklappt }),
        });
  const zugordnung = gruppiert ?? ordneZuege(gefiltert);

  const gegliedert =
    optionen.gliederung === true && gruppiert === undefined
      ? gliedereEinheiten(zustand, zugordnung.einheiten, {
          ...(optionen.abschnittId === undefined ? {} : { abschnittId: optionen.abschnittId }),
          ...(optionen.ohneLeereBereiche === undefined ? {} : { ohneLeereBereiche: optionen.ohneLeereBereiche }),
        })
      : undefined;
  const reihe = gegliedert?.einheiten ?? zugordnung.einheiten;

  const von = Math.max(0, optionen.von ?? 0);
  const anzahl = optionen.anzahl ?? reihe.length;
  return {
    zeilen: reihe.slice(von, von + anzahl).map((einheit) => {
      const zugTiefe = zugordnung.tiefe.get(einheit.id);
      const zeile = tabellenzeile(zustand, einheit);
      return zugTiefe === undefined ? zeile : { ...zeile, zugTiefe };
    }),
    // Nicht die Länge der Reihe: Zugeklappte Gruppen fehlen darin.
    gesamtzahl: gefiltert.length,
    von,
    jeStatus,
    ...(gegliedert === undefined ? {} : { gliederung: gegliedert.gliederung }),
    ...(gruppiert === undefined ? {} : { gruppierung: gruppiert.gruppierung }),
    ...(auswahl === undefined ? {} : { auswahl }),
    ...(optionen.mitFilterauswahl === true ? { filterauswahl: filterauswahl(index, vorFilter.filter(imStatus), bedingungen) } : {}),
    ...eigenerTeil(zustand, gruppiert === undefined ? reihe : gefiltert, gegliedert?.gliederung.bereiche),
  };
}

/** Die eigenen Spalten des Ausschnitts und ihre Summen; leer, solange es keine Spalte gibt. */
function eigenerTeil(
  zustand: Zustand,
  einheiten: readonly EinheitZustand[],
  bereiche: Tabellengliederung["bereiche"] | undefined,
): Pick<Tabellenausschnitt, "eigeneSpalten" | "spaltensummen"> {
  if (zustand.spalten === undefined) return {};
  const spalten = eigeneSpalten(zustand);
  return { eigeneSpalten: spalten, spaltensummen: spaltensummen(einheiten, spalten, bereiche) };
}

// ---------------------------------------------------------------------------
// Die Untertabellen (M3.2)
// ---------------------------------------------------------------------------

/**
 * Fahrzeuge, Personen und Aufträge **einer** Einheit.
 *
 * Ein eigener Ruf und keine Spalte der Tabelle, und der Grund ist derselbe wie
 * beim Ausschnitt: Eine Einheit mit vollständiger Personalerfassung führt bis
 * zu dreißig Personen (ZDM §3.4). Sie an jeder Zeile mitzuschicken hieße, bei
 * 150 Einheiten viertausend Datensätze über die Prozessgrenze zu tragen, um
 * die einer einzigen aufgeklappten Zeile zu zeigen.
 *
 * Die Excel führt dieselben Angaben als mehrzeiligen Freitext in den Spalten
 * J und K (`excel-domaenenmodell.md` §2). Dass hier Entitäten stehen und dort
 * Text, ist der eigentliche Fortschritt: Aus Text lässt sich keine Stückzahl
 * summieren.
 */
export interface Untertabelle {
  readonly fahrzeuge: readonly {
    readonly id: Id;
    readonly typ: string;
    readonly bezeichnung: string;
    readonly kennzeichen?: string;
    /**
     * Der Funkrufname als **Text**, nicht als Struktur.
     *
     * Im Katalog ist er ein Objekt aus Kennwort, Standortangabe und
     * Kennzahlen (§5.5). Die Untertabelle setzt daraus die Form zusammen, die
     * über Funk gesprochen wird — „Heros Oldenburg 21/51“ —, weil die
     * Bestandteile in einer Zeile ohnehin nur so gelesen werden. Wer sie
     * einzeln braucht, greift auf den Zustand, nicht auf diese Projektion.
     */
    readonly funkrufname?: string;
    /** Sitzplätze inkl. Fahrer/in, wenn der Bogen sie nennt (Schema 9). */
    readonly sitzplaetze?: number;
    /**
     * Abweichende Grundfarbe des taktischen Zeichens (`KOMMUNAL`, `GRAU`,
     * Schema 13): Gerät, das die Einheit führt, das ihr aber nicht gehört —
     * der Anhänger der Gemeinde, der Abrollbehälter des Havariekommandos.
     * Fehlt sie, gilt die Farbe der Organisation.
     */
    readonly zeichenfarbe?: string;
    readonly entfernt: boolean;
  }[];
  readonly personen: readonly {
    readonly id: Id;
    readonly name: string;
    readonly rolle?: string;
    /** Additiv (S1-Ausbau §6): wie im Bogen eingetragen, für Detailansicht und Personenliste. */
    readonly funktionen?: readonly string[];
    readonly zusatzqualifikationen?: readonly string[];
    readonly fahrerlaubnisse?: readonly string[];
    readonly entfernt: boolean;
  }[];
  readonly auftraege: readonly {
    readonly id: Id;
    readonly text: string;
    readonly von?: string;
    readonly bis?: string;
    readonly beendet: boolean;
  }[];
}

function text(wert: unknown): string {
  return typeof wert === "string" ? wert : "";
}

/**
 * Liest ein Feld, das **fehlen** darf, obwohl der Typ es nicht sagt.
 *
 * `FahrzeugZustand.bezeichnung` und `PersonZustand.vorname` stehen in
 * `zustand.ts` als `Feld<string>` ohne Fragezeichen; im Katalog sind
 * `bezeichnung` und `vorname` aber **optional** (§5.5). Ein Fahrzeug, das nur
 * seinen Typ meldet — und die Prüfdaten enthalten solche —, hat die
 * Beobachtung gar nicht, und `feld.wert` liefe ins Leere. Das ist ein Befund
 * am Zielmodell (F-B1 im Bericht zu M3) und wird hier nicht geheilt, sondern
 * abgefangen: Eine Projektion, die an einem gültigen Zustand abstürzt, ist
 * der schlechtere Fehler.
 */
function feldtext(feld: { readonly wert: unknown } | undefined): string {
  return feld === undefined ? "" : text(feld.wert);
}

function textOptional(wert: unknown): string | undefined {
  return typeof wert === "string" && wert !== "" ? wert : undefined;
}

function listeOptional<K extends string>(feld: K, werte: readonly string[]): { readonly [k in K]?: readonly string[] } {
  return werte.length === 0 ? {} : ({ [feld]: werte } as { readonly [k in K]?: readonly string[] });
}

/**
 * Die Untertabellen einer Einheit.
 *
 * Entfernte Einträge bleiben stehen und sind gekennzeichnet — §5.4.5 gilt für
 * Fahrzeuge und Personen wie für Einheiten: Entfernen ist kein Löschen, und
 * eine Zeile, die aus der Anzeige verschwindet, lässt sich nicht
 * wiederherstellen, weil niemand sie mehr sieht.
 */
export function untertabelle(zustand: Zustand, einheitId: Id): Untertabelle {
  const fahrzeuge = Object.values(zustand.fahrzeuge)
    .filter((fahrzeug) => fahrzeug.einheitId?.wert === einheitId)
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((fahrzeug) => ({
      id: fahrzeug.id,
      typ: feldtext(fahrzeug.typ),
      bezeichnung: feldtext(fahrzeug.bezeichnung),
      ...(textOptional(fahrzeug.kennzeichen?.wert) === undefined
        ? {}
        : { kennzeichen: textOptional(fahrzeug.kennzeichen?.wert) as string }),
      ...(funkrufnameText(fahrzeug.funkrufname?.wert) === undefined
        ? {}
        : { funkrufname: funkrufnameText(fahrzeug.funkrufname?.wert) as string }),
      ...(typeof fahrzeug.sitzplaetze?.wert === "number" && fahrzeug.sitzplaetze.wert > 0
        ? { sitzplaetze: fahrzeug.sitzplaetze.wert }
        : {}),
      ...(textOptional(fahrzeug.zeichenfarbe?.wert) === undefined
        ? {}
        : { zeichenfarbe: textOptional(fahrzeug.zeichenfarbe?.wert) as string }),
      entfernt: fahrzeug.entfernt?.wert === true,
    }));

  const personen = Object.values(zustand.personen)
    .filter((person) => person.einheitId?.wert === einheitId)
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((person) => ({
      id: person.id,
      name: `${feldtext(person.vorname)} ${feldtext(person.nachname)}`.trim(),
      ...(textOptional(person.rolle?.wert) === undefined
        ? {}
        : { rolle: textOptional(person.rolle?.wert) as string }),
      ...listeOptional("funktionen", liste(person.funktionen?.wert)),
      ...listeOptional("zusatzqualifikationen", liste(person.zusatzqualifikationen?.wert)),
      ...listeOptional("fahrerlaubnisse", eingetrageneKlassen(person)),
      entfernt: person.entfernt?.wert === true,
    }));

  const auftraege = Object.values(zustand.auftraege)
    .filter((auftrag) => auftrag.einheitId?.wert === einheitId && auftrag.zurueckgenommen?.wert !== true)
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((auftrag) => ({
      id: auftrag.id,
      text: feldtext(auftrag.text),
      ...(textOptional(auftrag.von?.wert) === undefined
        ? {}
        : { von: textOptional(auftrag.von?.wert) as string }),
      ...(textOptional(auftrag.bis?.wert) === undefined
        ? {}
        : { bis: textOptional(auftrag.bis?.wert) as string }),
      beendet: auftrag.bis?.wert != null,
    }));

  return { fahrzeuge, personen, auftraege };
}
