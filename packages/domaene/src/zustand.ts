/**
 * Der materialisierte Zustand — Zielmodell nach KONZEPT-EREIGNISSE.md §3.2.
 *
 * Jede Beobachtung traegt die HLC des Ereignisses, das sie gemacht hat
 * (Auflage 4, KONZEPT-SPEICHER.md §7.4). Diese HLC ist ausdruecklich
 * Bestandteil des Zustands und fliesst in die kanonische Serialisierung und
 * damit in den `zustandsHash` ein (§7.6): Zwei Clients mit gleichen Werten,
 * aber verschiedenen Gewinner-HLC sind *nicht* konvergent, weil der naechste
 * Rebase bei ihnen unterschiedlich entschiede.
 *
 * Der Zustand ist bewusst eine reine JSON-Struktur ohne `Map` und ohne
 * Klassen: Nur so laesst er sich unveraendert an die kanonische
 * Serialisierung reichen. **Ein nie gesetztes Feld fehlt** (§3.2); ein
 * erfundener Anfangswert stuende im Hash und machte zwei Umsetzungen bei
 * jedem gesunden Einsatz nicht konvergent.
 *
 * Paragraphenverweise zeigen auf `docs/v2/konzepte/KONZEPT-EREIGNISSE.md`,
 * sofern nichts anderes dabeisteht.
 */

import type { EreignisId } from "./ereignis.js";
import type { Fachlagesammlungen } from "./zustand-fachlage.js";
import type { SpalteZustand } from "./zustand-spalten.js";
import type { Spaltenwert, StaerkeQuelle } from "./zug-werte.js";
import type { NachrichtZustand } from "./zustand-nachricht.js";
import type { Hlc } from "./hlc.js";
import type { KanonischerWert } from "./kanonisch.js";
import type {
  HierarchieEbene,
  Id,
  Kontakt,
  Sofortbedarf,
  Staerke,
  StaerkeRechnerisch,
  Zeitpunkt,
} from "./werte.js";

/**
 * Version der Fold-Implementierung; harte Schranke fuer Schnappschuesse
 * (KONZEPT-SPEICHER.md §7.3, Auflage 4).
 *
 * Jede Aenderung an den Fold-Regeln erhoeht diese Zahl. Ein Schnappschuss mit
 * abweichender Version wird stillschweigend ignoriert und der Zustand aus den
 * Ereignissen gefaltet. **2** seit dem Zielmodell aus M1.3: Der Zustand traegt
 * jetzt die Eingangsdaten der Hinweise mit, die M0.2 nur im Akkumulator
 * hielt (§3.8). **3**, seit der systemseitige Eingang den eigenen Typ
 * `EINGANG` traegt und nicht mehr in die Gesamtstaerke zaehlt (§5.3.4).
 * **4** mit der Versorgung (S4): Unterkunft als Entitaet und das Feld
 * `unterkunftId` an der Einheit — ein Schnappschuss der Fassung 3 haette
 * diese Ereignisse als unbekannt gefaltet. **5** mit Mahlzeitenregel,
 * Ausgabestellen und Bestellungen (S4.3). **6** mit der Abarbeitung des
 * Sofortbedarfs je Feld (S4.4). **7** mit dem Funkplan (F1): Rufgruppe als
 * Entitaet, die Felder `rufgruppeId` und `funkrufnameOverride` an der Einheit
 * und die Betriebsart als offener Bereich. **8** mit dem Funkplan (F2): die
 * Stammdatenfelder `weitereRufgruppenIds` und `funkHinweis` (eine Fassung 7
 * faltete sie als unbekannt nach dem Schema) und die Fremdreferenzprüfung je
 * Kennung der Liste. **9** mit dem Funkplan (F3): `FunkprobeDurchgefuehrt` auf
 * `letzteFunkprobe/<ergebnis>` der Einheit mit der Funkzeit als Ist-Zeit,
 * `FunkParameterGesetzt` auf `funkKontaktSchwelleMinuten` des Einsatzes und
 * die Funkzeit `ereignisZeit` einer Statusmeldung als `fachlicheZeit` am
 * Statusfeld. **10** mit den Nachrichten (N1, KONZEPT-NACHRICHTEN.md §9): die
 * Entität `nachricht` mit abgeleitetem `laufzustand`, die Hinweisart
 * `nachweisnummerDoppelt`, fünf neue offene Bereiche und die Parameter
 * `sichtungAuchAusgang` und `fmzSchwelleMinuten` des Einsatzes. **11** mit dem
 * Übermittlungsvorschlag des LdF: `NachrichtUebermittlungVorgeschlagen` auf
 * das Feld `vorschlag` der Nachricht.
 * **12** mit dem LdF als eigener Station (2026-11-17): das Feld
 * `weitergabe` der Nachricht (`NachrichtWeitergegeben`), der Laufzustand
 * VOR_LDF und der Parameter `ldfStation` des Einsatzes — ein Schnappschuss
 * der Fassung 11 kennte den Laufzustand nicht.
 * **13** (Audits Nachrichten Runde 2, Konflikthinweis im frischen Einsatz):
 * Der Einsatzbeginn darf bis zu sieben Tage vor der Wanduhr liegen, ohne
 * `meldezeitUnplausibel` — ein Schnappschuss der Fassung 12 trüge den
 * Hinweis noch.
 * **14** (Audits Nachrichten Runde 2, dritte Behebung): die Ereignisart
 * `NachrichtAufnahmeBerichtigt` auf dem Feld `aufnahme` (FM P2-7) und die
 * Parameter `sichterSchwelleBlitzMinuten`/`sichterSchwelleSofortMinuten` des
 * Einsatzes (R2-FM P2-5, R2-Si P2-2) — ein Schnappschuss der Fassung 13
 * hätte die Berichtigung als unbekannte Art gefaltet.
 * **15** (2026-11-21, Fernmelder als eigene Stellen): Mit `ldfStation` steht
 * ein Ausgang schon vor der Annahme beim LdF (VOR_LDF), bis der LdF ihn einem
 * Fernmelder zuteilt — ein Schnappschuss der Fassung 14 führte ihn VOR_FMZ.
 * **16** (2026-11-21): Mit `ldfStation` steht ein beförderter Ausgang noch
 * einmal beim LdF (Nachweisung, Weitergabe) und nach der Weitergabe vor dem
 * Sichter — ein Schnappschuss der Fassung 15 führte ihn ERLEDIGT.
 * **17** (2026-11-22): Ohne Parameter `ldfStation` ist der LdF Station
 * (`ldfstation.ts`); ein Schnappschuss der Fassung 16 faltete solche Einsätze
 * ohne LdF.
 * **18** (Review Runde 2): Nach Rücknahme und Neusichtung zählen Kenntnis und
 * Erledigung einer Stelle nur, wenn sie nach der neuen Sichtung kamen.
 * **19** (S1-Ausbau, KONZEPT-S1-AUSBAU.md §3, §5): Züge mit Teileinheiten —
 * `wirksameStaerke` ist für Einheiten null, deren Köpfe schon beim Zug oder bei
 * den Teileinheiten zählen, dazu die abgeleiteten Felder `gemeldeteStaerke`,
 * `staerkeZaehlt`, `teileinheitIds` —, der Zeitpunkt `ovVerlassenAm` und die
 * eigenen Spalten (Entität `spalte`, `spaltenwerte/<id>` an der Einheit). Ein
 * Schnappschuss der Fassung 18 trüge die abgeleiteten Felder nicht und führte
 * die neuen Ereignisse als unbekannt. Eine Akte ohne diese Ereignisse faltet
 * zu denselben Zahlen (`fold-zug-altakte.test.ts`).
 */
export const FOLD_VERSION = 19;

/**
 * Eingangsabschnitt fuer Einheiten, deren Abschnitt (noch) nicht existiert
 * oder aufgeloest ist (Auflage 10, §5.3.2 und §5.3.3).
 *
 * Der Typ ist `EINGANG` und damit weder zaehlend noch im Druck: Der Eingang
 * ist kein Teil der Fuehrungsorganisation, sondern die Warteschlange davor.
 * Eine Einheit zaehlt erst, wenn sie in einem gemeldeten Abschnitt haengt.
 * Der Typ traegt aus demselben Grund kein taktisches Zeichen. Die Id ist
 * **reserviert**; eine Anlage oder Aenderung darauf wirkt nicht und erzeugt `reservierteIdVerworfen` (§5.3.4).
 */
export const EINGANG_ABSCHNITT_ID = "EINGANG";

/** Systemseitiger Archivabschnitt; ebenfalls reservierte Id (§5.3.4). */
export const ARCHIV_ABSCHNITT_ID = "ARCHIV";

// ---------------------------------------------------------------------------
// Beobachtung, Feld, Erstwert (§3.2, §3.3)
// ---------------------------------------------------------------------------

/**
 * Eine einzelne Beobachtung eines Feldes.
 *
 * `wert` darf `null` sein — das ist ein **gesetztes** Nichts (`einsatz.ende`
 * nach einer Wiedereroeffnung) und von „nie gesetzt" zu unterscheiden, das
 * durch Abwesenheit der ganzen Beobachtung ausgedrueckt wird (§3.2).
 */
export interface Beobachtung<T> {
  readonly wert: T | null;
  readonly hlc: Hlc;
  /** Das Ereignis, das diese Beobachtung gemacht hat; fehlt bei den Systemabschnitten (§5.3.4). */
  readonly durch?: EreignisId;
  /**
   * Der gesehene Vorher-Wert (§2.2a, Auflage 6).
   *
   * Ein **Objekt** und kein blosser Wert, weil `undefined` und `null` sich
   * sonst nicht unterscheiden liessen: „kein Vorher-Wert mitgefuehrt" gegen
   * „ausdruecklich als ungesetzt gesehen".
   */
  readonly gesehenerVorher?: { readonly wert: T | null };
  /** ISO-8601 des setzenden Ereignisses; fehlt nur bei den Systemabschnitten (§5.3.4). */
  readonly wanduhr?: string;
  /** Die fachliche Zeit aus §2.5, sofern die Art eine traegt. */
  readonly fachlicheZeit?: string;
  /** Welche Schwelle fuer `meldezeitUnplausibel` gilt (§2.5). */
  readonly zeitklasse?: "IST" | "PLAN";
  /**
   * An jeder Beobachtung, deren Ereignis eines traegt — am Gewinner, am
   * `zweiter`, in `verdraengt` und in `wartend` (§6, U6).
   */
  readonly undoOf?: EreignisId;
}

/**
 * Ein Feld mit gewoehnlicher Auswahl: die groesste HLC gewinnt (§3.3).
 *
 * Der `zweiter` ist kein Zierat: Ohne ihn liesse sich `vorherPasstNicht` nach
 * einem Schnappschuss nicht mehr bilden, und der Akkumulator waere keine
 * Mengenfunktion mehr.
 */
export interface Feld<T> extends Beobachtung<T> {
  readonly zweiter?: Beobachtung<T>;
}

/**
 * Ein Feld, dessen **erste** Beobachtung gilt (§3.3, Sammelform „Erstwert").
 *
 * Die verdraengten stehen daneben, weil ohne sie weder der Hinweis noch die
 * Mengeneigenschaft traegt: Ein Max-2-Akkumulator verloere bei drei Vorgaengen
 * ausgerechnet den Gewinner.
 */
export interface Erstwert<T> extends Beobachtung<T> {
  readonly verdraengt: readonly Beobachtung<T>[];
}

/** Eine verworfene Zweitanlage — Eingangsdatum von `zweiteAnlageVerworfen` (§3.11). */
export interface VerworfeneAnlage {
  readonly durch: EreignisId;
  readonly hlc: Hlc;
  /**
   * Die Ereignisart der verworfenen Anlage.
   *
   * Noetig, weil die Entitaet die Art nur eingrenzt: `EinheitGemeldet` und
   * `EinheitAufgeteilt` legen beide eine Einheit an (§3.6).
   */
  readonly ereignisart: string;
  /** Die reine Nutzlast — ohne Rahmenfelder (§3.6). */
  readonly inhalt: KanonischerWert;
  /** Getrennt gehalten, weil `grund` ein Rahmenfeld ist (§2.4). */
  readonly grund?: string;
}

/**
 * Die Anlagedaten, die jede Entitaet mitfuehrt (§3.2, §3.11).
 *
 * Zusammen mit `verworfeneAnlagen` haelt der Zustand damit **alle** Anlagen
 * einer Entitaet; die Auswahl daraus ist eine reine Funktion und ueberlebt
 * jeden Schnappschuss.
 */
export interface Anlage {
  readonly angelegtDurch: EreignisId;
  readonly angelegtMit: Hlc;
  readonly angelegtMitNutzlast: KanonischerWert;
  readonly angelegtMitGrund?: string;
  readonly angelegtMitArt: string;
}

// ---------------------------------------------------------------------------
// Entitaeten (§3.2)
// ---------------------------------------------------------------------------

export interface EinsatzZustand extends Anlage {
  readonly name: Feld<string>;
  readonly art: Feld<string>;
  readonly fuestName: Feld<string>;
  readonly uebergeordneteFuestName?: Feld<string>;
  readonly ort?: Feld<string>;
  readonly beginn: Feld<Zeitpunkt>;
  readonly schichtmodell: Feld<string>;
  /** `null` = wiedereroeffnet; fehlt = nie beendet (§3.2). */
  readonly ende?: Feld<Zeitpunkt>;
  /** S4.3: die Mahlzeitenregel des Einsatzes; fehlt sie, gilt die Vorbelegung. */
  readonly mahlzeitenregel?: Feld<KanonischerWert>;
  /** Funkplan F3: die Schwelle „kein Kontakt" in Minuten; fehlt sie, gilt die Vorbelegung (60). */
  readonly funkKontaktSchwelleMinuten?: Feld<number>;
  /** Nachrichten (Entscheidung 8): Ausgänge laufen nach der Beförderung zum Sichter; fehlt = nein. */
  readonly sichtungAuchAusgang?: Feld<boolean>;
  /** Nachrichten (§5): angenommen, aber unbefördert länger als diese Minuten; fehlt = 20. */
  readonly fmzSchwelleMinuten?: Feld<number>;
  /** Nachrichten (additiv): der LdF ist eigene Station im Laufweg; fehlt = nein. */
  readonly ldfStation?: Feld<boolean>;
  /** Nachrichten (R2-FM P2-5, R2-Si P2-2): Minuten vor dem Sichter bei Blitz; fehlt = 5. */
  readonly sichterSchwelleBlitzMinuten?: Feld<number>;
  /** Nachrichten (R2-FM P2-5, R2-Si P2-2): Minuten vor dem Sichter bei Sofort; fehlt = 10. */
  readonly sichterSchwelleSofortMinuten?: Feld<number>;
  readonly kosten: {
    readonly psaKostenProSatz?: Feld<number>;
    readonly vdaProTag?: Feld<number>;
    readonly ukVerpflegungProTag?: Feld<number>;
    readonly geplanteEinsatztage?: Feld<number>;
  };
  readonly verworfeneAnlagen: readonly VerworfeneAnlage[];
  // abgeleitet:
  /** §7.1 — das einzige Kennungsfeld ohne Kartenschluessel. */
  readonly id: Id;
  readonly status: "AKTIV" | "BEENDET" | "ARCHIVIERT";
  readonly archiviertDurch?: EreignisId;
  readonly archiviertMit?: Hlc;
}

export interface AbschnittZustand {
  readonly id: Id;
  /** Fehlt bei den Systemabschnitten; sie entstehen ohne Ereignis (§5.3.4). */
  readonly angelegtDurch?: EreignisId;
  readonly angelegtMit: Hlc;
  readonly angelegtMitNutzlast?: KanonischerWert;
  readonly angelegtMitGrund?: string;
  readonly angelegtMitArt?: string;
  readonly name: Feld<string>;
  readonly typ: Feld<string>;
  readonly reihenfolge: Feld<number>;
  readonly parentId?: Feld<Id>;
  readonly bemerkung?: Feld<string>;
  /**
   * Das frei gewaehlte taktische Zeichen — die Kennung aus dem Zeichensatz.
   *
   * Fehlt es, zeigt die Ansicht das Zeichen, das aus `typ` und Tiefe folgt.
   * Das ist der Regelfall; dieses Feld ist der Widerspruch dagegen, und er
   * gehoert in die Akte: Wer am Nebenplatz auf denselben Einsatz schaut, soll
   * dasselbe Bild sehen.
   */
  readonly taktischesZeichen?: Feld<string>;
  readonly aufgeloest?: Feld<{ readonly zielAbschnittId: Id; readonly aufgeloestAm: Zeitpunkt }>;
  /** S4.3: die Ausgabestelle, die den Bereich verpflegt. */
  readonly ausgabestelleId?: Feld<Id>;
  readonly verworfeneAnlagen: readonly VerworfeneAnlage[];
  /** `true` bei `EINGANG` und `ARCHIV` (§5.3.4). */
  readonly systemAbschnitt?: true;
  // abgeleitet:
  readonly wirksamerParentId?: Id;
  readonly zaehltInGesamtstaerke: boolean;
}

export interface EinheitZustand extends Anlage {
  readonly id: Id;
  readonly abschnittId: Feld<Id>;
  readonly reihenfolge: Feld<number>;
  readonly bezeichnung: Feld<string>;
  readonly organisation: Feld<string>;
  readonly organisationName?: Feld<string>;
  readonly hierarchie?: Feld<readonly HierarchieEbene[]>;
  readonly standortRef?: Feld<number>;
  readonly fuestKennung?: Feld<string>;
  readonly ebene: Feld<string>;
  readonly teilEtikett?: Feld<string>;
  readonly vorlageId?: Feld<Id>;
  readonly meldungId?: Feld<Id>;
  readonly einheitSchluessel?: Feld<string>;
  readonly istFuehrungDesAbschnitts?: Feld<boolean>;
  readonly bemerkung?: Feld<string>;
  readonly fuehrungskraft?: Feld<{ readonly name: string; readonly kontakte: readonly Kontakt[] }>;
  readonly erreichbarkeitOverride?: Feld<string>;
  readonly taktischesZeichen?: Feld<KanonischerWert>;
  /** Absolut, nie relativ (§5.4.2). */
  readonly staerke: Feld<Staerke>;
  readonly personalErfassung: Feld<string>;
  readonly status: Feld<string>;
  readonly schicht?: Feld<string>;
  readonly eingetroffenAm?: Feld<Zeitpunkt>;
  readonly verfuegbarBis?: Feld<Zeitpunkt>;
  readonly einsatzendeAm?: Feld<Zeitpunkt>;
  readonly rueckfuehrungAm?: Feld<Zeitpunkt>;
  /** S1-Ausbau §2: wann die Einheit ihren Standort (OV) verlassen hat. */
  readonly ovVerlassenAm?: Feld<Zeitpunkt>;
  /** S1-Ausbau §3: der gemeldete Zug; ob er gilt, sagt `wirksameUebergeordneteId`. */
  readonly uebergeordneteEinheitId?: Feld<Id>;
  /** S1-Ausbau §3: `EIGEN`, `TEILE` oder `null` für die Vorgabe. */
  readonly staerkeQuelle?: Feld<string>;
  /** S1-Ausbau §5: Werte der eigenen Spalten je `spalteId`. */
  readonly spaltenwerte?: { readonly [spalteId: string]: Feld<Spaltenwert> };
  /** Override je Feld (§5.4). */
  readonly logistik: { readonly [feld: string]: Feld<number> };
  readonly sofortbedarf?: Feld<Sofortbedarf>;
  /** S4.4: je Feld des Sofortbedarfs erledigt (`true`) oder wieder offen (`false`). */
  readonly sofortbedarfErledigt?: { readonly [feld: string]: Feld<boolean> };
  /** S4.2: die Unterkunft, in der die Einheit schläft; `null` nach Aufhebung. */
  readonly unterkunftId?: Feld<Id>;
  /** Funkplan F1: die Hauptrufgruppe, über die die Führungsstelle ruft; `null` = keine. */
  readonly rufgruppeId?: Feld<Id>;
  /** Funkplan: der Funkrufname der Einheit, wo die Ableitung (K31) nicht passt. */
  readonly funkrufnameOverride?: Feld<string>;
  /**
   * Funkplan F2: die Rufgruppen, auf denen die Einheit außer der Hauptgruppe
   * mithört. LWW über die ganze Liste wie `hierarchie`; `null` = keine.
   */
  readonly weitereRufgruppenIds?: Feld<readonly Id[]>;
  /** Funkplan F2: was die Sprechfunker zu dieser Einheit wissen müssen. */
  readonly funkHinweis?: Feld<string>;
  /**
   * Funkplan F3: die letzte Funkprobe je Ergebnis. Getrennt, weil „kein
   * Kontakt" den letzten Kontakt nicht verdrängen darf; die Zeitfolge aller
   * Proben ist eine Projektion des Ereignisstroms, nicht Teil des Zustands.
   */
  readonly letzteFunkprobe?: {
    readonly KONTAKT?: Feld<Funkprobenwert>;
    readonly KEIN_KONTAKT?: Feld<Funkprobenwert>;
  };
  readonly psaSaetzeProTag?: Feld<number>;
  readonly abgeteiltVon?: Erstwert<{
    readonly quellEinheitId: Id;
    readonly abgeteilteStaerke: Staerke;
    readonly gesehen: Staerke;
  }>;
  readonly aufgegangenIn?: Erstwert<{ readonly zielEinheitId: Id; readonly gesehen: Staerke }>;
  /** Fehlt = nie entfernt (§3.2). */
  readonly entfernt?: Feld<boolean>;
  readonly verworfeneAnlagen: readonly VerworfeneAnlage[];
  // abgeleitet:
  readonly wirksamerAbschnittId: Id;
  /** Ungeklemmt, kann negativ sein — die Bilanzgroesse fuer P4 (§5.4.2). */
  readonly wirksameStaerkeRechnerisch: StaerkeRechnerisch;
  /**
   * Die Stärke, die in Summen eingeht: je Rolle bei 0 geklemmt (§5.4.2) und
   * **null, wenn die Köpfe an anderer Stelle zählen** (`staerkeZaehlt`). Wer
   * die gemeldete Zahl zeigt oder als gesehenen Wert schreibt, nimmt
   * {@link gemeldeteStaerke}.
   */
  readonly wirksameStaerke: Staerke;
  /** S1-Ausbau §3: die geklemmte Stärke der Einheit selbst, ob sie zählt oder nicht. */
  readonly gemeldeteStaerke: Staerke;
  /** Der Zug, zu dem die Einheit wirksam gehört; fehlt bei unbekanntem, entferntem oder aufgegangenem Zug und bei einem Zyklus. */
  readonly wirksameUebergeordneteId?: Id;
  /** Die wirksamen direkten Teileinheiten in Codepoint-Ordnung, ohne entfernte und aufgegangene. */
  readonly teileinheitIds: readonly Id[];
  /** Nur bei Einheiten mit Teileinheiten von Bedeutung. */
  readonly wirksameStaerkeQuelle: StaerkeQuelle;
  /** Zählt die Einheit mit ihrer eigenen Stärke (Zählregel, `fold-zug.ts`)? */
  readonly staerkeZaehlt: boolean;
  readonly wirksamAufgegangen: boolean;
  readonly zaehlt: boolean;
}

/**
 * Der Wert einer Funkprobe (Funkplan F3): die Funkzeit, die Rufgruppe, über
 * die geprobt wurde, und bei „kein Kontakt" der Grund. Der Grund steht hier
 * und nicht nur im Rahmen, weil der Zustand den Rahmen nicht hält und der
 * Funkplan ihn neben dem letzten Kontakt zeigt.
 */
export interface Funkprobenwert {
  readonly zeitpunkt: Zeitpunkt;
  readonly rufgruppeId?: Id;
  readonly grund?: string;
}

export interface FahrzeugZustand extends Anlage {
  readonly id: Id;
  readonly typ: Feld<string>;
  readonly bezeichnung: Feld<string>;
  readonly kennzeichen?: Feld<string>;
  readonly funkrufname?: Feld<string>;
  readonly stanKonform?: Feld<boolean>;
  readonly aenderungen?: Feld<string>;
  readonly nutzlastText?: Feld<string>;
  readonly status?: Feld<string>;
  readonly taktischesZeichen?: Feld<KanonischerWert>;
  /** Sitzplaetze inkl. Fahrer/in, aus dem Bogen (Schema 9). */
  readonly sitzplaetze?: Feld<number>;
  /** Abweichende Grundfarbe des taktischen Zeichens (`KOMMUNAL`, `GRAU`), aus dem Bogen (Schema 13). */
  readonly zeichenfarbe?: Feld<string>;
  readonly abschnittId?: Feld<Id>;
  readonly einheitId?: Feld<Id>;
  readonly entfernt?: Feld<boolean>;
  readonly verworfeneAnlagen: readonly VerworfeneAnlage[];
  // abgeleitet:
  /**
   * **Abwesend**, wenn der gemeldete Abschnitt unmittelbar unbekannt ist
   * (§5.3.3): Das Fahrzeug haengt dann an seiner Einheit. Den Eingang bekommt
   * es nie — der ist eine Zusicherung ueber Staerkezahlen, und ein Fahrzeug
   * traegt keine.
   */
  readonly wirksamerAbschnittId?: Id;
}

export interface PersonZustand extends Anlage {
  readonly id: Id;
  readonly nachname: Feld<string>;
  readonly vorname: Feld<string>;
  readonly rolle?: Feld<string>;
  readonly funktionen?: Feld<readonly string[]>;
  readonly fahrerlaubnisse?: Feld<readonly string[]>;
  readonly geschlecht?: Feld<string>;
  readonly ernaehrung?: Feld<string>;
  readonly kontakte?: Feld<readonly Kontakt[]>;
  readonly zusatzqualifikationen?: Feld<readonly string[]>;
  readonly bemerkung?: Feld<string>;
  readonly einheitId?: Feld<Id>;
  readonly entfernt?: Feld<boolean>;
  readonly verworfeneAnlagen: readonly VerworfeneAnlage[];
}

export interface AuftragZustand extends Anlage {
  readonly id: Id;
  readonly einheitId?: Feld<Id>;
  readonly von?: Feld<Zeitpunkt>;
  readonly bis?: Feld<Zeitpunkt>;
  readonly abschnittId?: Feld<Id>;
  readonly text: Feld<string>;
  readonly quelle?: Feld<string>;
  readonly zurueckgenommen?: Feld<boolean>;
  readonly verworfeneAnlagen: readonly VerworfeneAnlage[];
}

export interface AnforderungZustand extends Anlage {
  readonly id: Id;
  /** Fehlt, wenn die Anlage keine Kennung trug (Altbestand): nie `.wert` ohne `?.`. */
  readonly kennung?: Feld<string>;
  readonly abzuloesendeEinheitId?: Feld<Id>;
  readonly vorgeseheneEinheitText?: Feld<string>;
  readonly vorgesehenerAuftrag?: Feld<string>;
  readonly angefordertAm?: Feld<Zeitpunkt>;
  readonly bemerkung?: Feld<string>;
  readonly zusage?: Feld<{ readonly einheitText: string; readonly zugesagtAm: Zeitpunkt }>;
  readonly erledigung?: Feld<{ readonly erledigtAm: Zeitpunkt }>;
  readonly storno?: Feld<{ readonly storniertAm: Zeitpunkt }>;
  readonly verworfeneAnlagen: readonly VerworfeneAnlage[];
  // abgeleitet (§5.6.2):
  readonly zustand: "OFFEN" | "ZUGESAGT" | "EINGETROFFEN" | "STORNIERT";
}

/** Eine Unterkunft der Versorgung (S4.2, KONZEPT-S4.md §6) — Rahmenfelder wie Abschnitt. */
export interface UnterkunftZustand extends Anlage {
  readonly id: Id;
  readonly name: Feld<string>;
  readonly ort?: Feld<string>;
  /** Eine Zahl, nicht nach m/w/d getrennt (Entscheidung 2). */
  readonly kapazitaet: Feld<number>;
  readonly bemerkung?: Feld<string>;
  readonly aufgeloest?: Feld<boolean>;
  readonly verworfeneAnlagen: readonly VerworfeneAnlage[];
}

/**
 * Eine Rufgruppe des Funkplans (KONZEPT-FUNKPLAN.md §8) — Rahmenfelder wie
 * Abschnitt und Unterkunft. `aufgeloest` ist ein Schalter wie bei der
 * Unterkunft; wann aufgelöst wurde, steht in seiner `wanduhr`.
 */
export interface RufgruppeZustand extends Anlage {
  readonly id: Id;
  /** TMO, DMO, ANALOG — offener Bereich (§3.7). */
  readonly betriebsart: Feld<string>;
  readonly name: Feld<string>;
  readonly zweck?: Feld<string>;
  readonly hoert?: Feld<string>;
  readonly gateway?: Feld<string>;
  readonly bemerkung?: Feld<string>;
  readonly reihenfolge?: Feld<number>;
  /** Bereichsbezug ohne Automatik (Entscheidung 3). */
  readonly abschnittId?: Feld<Id>;
  readonly aufgeloest?: Feld<boolean>;
  readonly verworfeneAnlagen: readonly VerworfeneAnlage[];
}

/** Eine Ausgabestelle der Verpflegung (S4.3) — Feldküche, Lieferung, Kantine. */
export interface AusgabestelleZustand extends Anlage {
  readonly id: Id;
  readonly name: Feld<string>;
  readonly ort?: Feld<string>;
  readonly traeger?: Feld<string>;
  readonly mahlzeiten?: Feld<readonly string[]>;
  readonly entfernt?: Feld<boolean>;
  readonly verworfeneAnlagen: readonly VerworfeneAnlage[];
}

/** Eine Bestellung einer Mahlzeit (S4.3). */
export interface BestellungZustand extends Anlage {
  readonly id: Id;
  readonly datum: Feld<string>;
  readonly mahlzeit: Feld<string>;
  readonly ausgabestelleId?: Feld<Id>;
  readonly portionen: Feld<number>;
  readonly vegetarisch: Feld<number>;
  readonly vegan: Feld<number>;
  readonly bestelltBei?: Feld<string>;
  readonly bestelltVon?: Feld<string>;
  readonly geliefert?: Feld<number>;
  readonly storniert?: Feld<boolean>;
  readonly verworfeneAnlagen: readonly VerworfeneAnlage[];
}

export interface DienstpostenZustand extends Anlage {
  readonly id: Id;
  readonly teileinheit: Feld<string>;
  readonly funktion: Feld<string>;
  readonly schicht?: Feld<string>;
  readonly reihenfolge: Feld<number>;
  readonly besetzung?: Feld<string>;
  readonly entfernt?: Feld<boolean>;
  readonly verworfeneAnlagen: readonly VerworfeneAnlage[];
}

export interface MeldungZustand extends Anlage {
  readonly id: Id;
  readonly einheitSchluessel?: Feld<string>;
  readonly meldeStatus?: Feld<string>;
  /** `null` = Uebernahme zurueckgenommen; fehlt = nie uebernommen (§5.8.1). */
  readonly uebernahme?: Feld<{
    readonly einheitId: Id;
    readonly uebernommeneFelder: readonly string[];
  }>;
  readonly abgelehnt?: Feld<boolean>;
  // unveraenderliche Anlagewerte, trotzdem `Feld<T>` (§3.2):
  readonly stand: Feld<Zeitpunkt>;
  readonly empfangenAm: Feld<Zeitpunkt>;
  readonly quelle?: Feld<string>;
  readonly signatur?: Feld<string>;
  readonly rohPayload?: Feld<string>;
  readonly bogen?: Feld<KanonischerWert>;
  // abgeleitet (§5.8.1):
  readonly uebernahmeZustand: "NEU" | "UEBERNOMMEN" | "GEAENDERT" | "ABGELEHNT";
}

export interface AnhangZustand extends Anlage {
  readonly id: Id;
  readonly einheitId?: Feld<Id>;
  readonly dateiname: Feld<string>;
  readonly mimeTyp?: Feld<string>;
  readonly groesse?: Feld<number>;
  readonly hinzugefuegtAm?: Feld<Zeitpunkt>;
  readonly entfernt?: Feld<boolean>;
}

export interface EtbEintragZustand extends Anlage {
  readonly id: Id;
  readonly zeitpunkt: Feld<Zeitpunkt>;
  readonly text: Feld<string>;
  readonly bezug?: Feld<string>;
  /** Nur bei der Berichtigung (§5.9.2). */
  readonly berichtigtEintragId?: Feld<Id>;
  readonly verworfeneAnlagen: readonly VerworfeneAnlage[];
}

/**
 * Eine Archivierung — an der Wurzel und nicht unter `einsatz` (§7.2).
 *
 * Ein Grabstein kann vor `EinsatzAngelegt` eintreffen, und `wartend` kann ihn
 * nicht halten: Er hat keine HLC und gehoert in keine der beiden
 * Akkumulatorklassen.
 */
export interface ArchivierungZustand {
  readonly gilt: boolean;
  /** Fehlen beim reinen Grabstein (§7.2). */
  readonly hlc?: Hlc;
  readonly wanduhr?: string;
  readonly zeitpunkt?: Zeitpunkt;
  readonly snapshotHash?: string;
  /** Nach `ereignisId` sortiert (§7.2). */
  readonly zurueckgenommenDurch: readonly {
    readonly ereignisId: EreignisId;
    /** Textform der erwarteten Archivierungs-HLC (§7.2). */
    readonly erwarteteHlc: string;
    /** Die eigene HLC der Ruecknahme (§7.3). */
    readonly hlc: Hlc;
  }[];
}

// ---------------------------------------------------------------------------
// Hinweise (§3.8, §3.8a)
// ---------------------------------------------------------------------------

/** Die sechs Stellen aus §3.12 — geschlossene Liste. */
export const WIRKUNGSLOSGRUENDE = [
  "STORNO_NACH_EINGETROFFEN",
  "ZUSAGE_NACH_ERLEDIGUNG",
  "ZWEITE_ARCHIVIERUNG",
  "QUELLE_BEREITS_AUFGEGANGEN",
  "ZWEITE_AUFTEILUNG",
  "RUECKNAHME_OHNE_PASSENDE_ARCHIVIERUNG",
] as const;
export type Wirkungslosgrund = (typeof WIRKUNGSLOSGRUENDE)[number];

/**
 * Ein Konflikthinweis ist Teil des Zustands, nicht der Oberflaeche (§3.8).
 *
 * Auflage 6 und §2.2a: Last-Writer-Wins ohne diesen Hinweis waere stilles
 * Verwerfen. P3 verlangt, dass zwei Clients mit derselben Ereignismenge auch
 * dieselben Hinweise fuehren. **Kein Hinweis traegt eine Wanduhr, einen
 * Akteur oder einen Text** (§3.8a): Ein Freitext waere in zwei
 * Sprachfassungen zwei Hashes.
 */
export type Konflikthinweis =
  | {
      readonly art: "vorherPasstNicht";
      readonly feldpfad: string;
      readonly gewinner: EreignisId;
      readonly verdraengt: EreignisId;
      readonly gesehen: KanonischerWert;
      readonly verdraengterWert: KanonischerWert;
    }
  | {
      readonly art: "ohneVorherWertVerdraengt";
      readonly feldpfad: string;
      readonly gewinner: EreignisId;
      readonly verdraengt: EreignisId;
      readonly verdraengterWert: KanonischerWert;
    }
  | {
      readonly art: "zweiteAnlageVerworfen";
      readonly feldpfad: string;
      readonly verworfen: EreignisId;
      readonly gilt: EreignisId;
      readonly ereignisart: string;
      readonly inhalt: KanonischerWert;
      readonly grund?: string;
    }
  | {
      readonly art: "reservierteIdVerworfen";
      readonly feldpfad: string;
      readonly verworfen: EreignisId;
      readonly id: Id;
    }
  | {
      readonly art: "inhaltsschluesselWidersprochen";
      readonly feldpfad: string;
      readonly verworfen: EreignisId;
      readonly gilt: EreignisId;
      readonly schluessel: string;
    }
  | {
      readonly art: "anlageFehlt";
      readonly feldpfad: string;
      /** Aufsteigend, und nur die, die `wartend` haelt (§3.10). */
      readonly wartende: readonly EreignisId[];
    }
  | {
      readonly art: "fremdreferenzUnbekannt";
      readonly feldpfad: string;
      /** Am Ende einer Aufloesungskette das unbekannte **Ende** (§3.10). */
      readonly verweistAuf: Id;
    }
  | {
      readonly art: "abschnittUnbekannt";
      readonly feldpfad: string;
      readonly gemeldeterAbschnittId: Id;
    }
  | {
      readonly art: "abschnittAufgeloest";
      readonly feldpfad: string;
      /** Beides vom **ersten** Kettenglied (§5.3.2). */
      readonly aufgeloesterAbschnittId: Id;
      readonly zielAbschnittId: Id;
    }
  | {
      readonly art: "zyklusAufgeloest";
      readonly feldpfad: string;
      readonly ereignis: EreignisId;
      readonly gewuenschterParentId: Id;
    }
  | {
      readonly art: "staerkeGeklemmt";
      readonly feldpfad: string;
      readonly rechnerisch: StaerkeRechnerisch;
    }
  | {
      readonly art: "aufteilungKreis";
      readonly feldpfad: string;
      readonly kanten: readonly EreignisId[];
      readonly unwirksam: EreignisId;
    }
  | {
      readonly art: "zusammenfuehrungKreis";
      readonly feldpfad: string;
      readonly kanten: readonly EreignisId[];
      readonly unwirksam: EreignisId;
    }
  | {
      readonly art: "entfernungNimmtZugewachsenes";
      readonly feldpfad: string;
      readonly entfernt: EreignisId;
      /** Nach `einheitId` sortiert; `staerke` ist das `gesehen` der Kante (§3.8a). */
      readonly betroffene: readonly {
        readonly einheitId: Id;
        readonly richtung: "QUELLE" | "ZIEL";
        readonly staerke: Staerke;
      }[];
    }
  | {
      readonly art: "vorgangSummeWeichtAb";
      readonly feldpfad: string;
      readonly vorgangsart: "AUFTEILUNG" | "ZUSAMMENFUEHRUNG";
      readonly vorgang: EreignisId;
      readonly gesehen: Staerke;
      readonly berechnet: StaerkeRechnerisch;
    }
  | {
      readonly art: "moeglicheDublette";
      readonly feldpfad: string;
      readonly schluessel: string;
      readonly ids: readonly Id[];
    }
  | {
      readonly art: "meldezeitUnplausibel";
      readonly feldpfad: string;
      readonly ereignis: EreignisId;
      readonly fachlicheZeit: string;
      readonly wanduhr: string;
      readonly zeitklasse: "IST" | "PLAN";
    }
  | {
      readonly art: "unbekannterWert";
      readonly feldpfad: string;
      readonly wert: string;
    }
  | {
      /** S1-Ausbau §5: Der Wert einer eigenen Spalte passt nicht zu ihrer Art; er bleibt stehen. */
      readonly art: "spaltenwertPasstNicht";
      readonly feldpfad: string;
      readonly spaltenart: string;
      readonly ereignis: EreignisId;
    }
  | {
      readonly art: "wirkungslosGegenTerminalzustand";
      readonly feldpfad: string;
      readonly ereignis: EreignisId;
      readonly grund: Wirkungslosgrund;
    }
  | {
      readonly art: "nachArchivierungEingegangen";
      readonly feldpfad: string;
      readonly archivierung: EreignisId;
      readonly betroffeneFelder: readonly string[];
    }
  | {
      /**
       * Zwei nicht zurückgezogene Nachrichten tragen dieselbe
       * Nachweisungsnummer (KONZEPT-NACHRICHTEN.md §9). Je Nummer ein Hinweis
       * wie bei `moeglicheDublette`; `feldpfad` ist der Nachweis der kleinsten
       * Nachrichten-Id.
       */
      readonly art: "nachweisnummerDoppelt";
      readonly feldpfad: string;
      readonly nummer: number;
      /** Die Nachrichten, nach Id geordnet. */
      readonly ids: readonly Id[];
      /** Die Ereignisse, die die Nummer gesetzt haben, nach Id geordnet. */
      readonly ereignisse: readonly EreignisId[];
    }
  | {
      readonly art: "undoTrifftFremdenStand";
      readonly feldpfad: string;
      /** Die Kompensation. */
      readonly undo: EreignisId;
      /** Das Ereignis, das sie zuruecknimmt, aus `undoOf`. */
      readonly original: EreignisId;
      readonly verdraengt: EreignisId;
      readonly verdraengterWert: KanonischerWert;
    };

/** Die 21 Hinweisarten aus §3.8 und `nachweisnummerDoppelt` — geschlossene Liste. */
export type Hinweisart = Konflikthinweis["art"];

// ---------------------------------------------------------------------------
// Zustandsteile ohne Entitaet (§3.2)
// ---------------------------------------------------------------------------

/** Ein Ereignis, das dieser Client nicht deuten kann (§3.7). */
export interface UnbekanntesEreignis {
  readonly id: EreignisId;
  readonly typ: string;
  readonly schemaVersion: number;
  readonly hlc: Hlc;
  readonly akteurBenutzer: string;
  readonly akteurHost: string;
  readonly grund: "ART" | "VERSION" | "SCHEMA";
}

/** Eine Beobachtung, deren Entitaet noch nicht angelegt ist (§3.10). */
export interface WartendeBeobachtung {
  readonly feld: string;
  readonly beobachtung: Beobachtung<unknown>;
}

/** Ein verworfener fachlicher Schluessel (§3.6). */
export interface VerworfenerSchluessel {
  readonly art: "INHALTSSCHLUESSEL" | "RESERVIERTE_ID";
  readonly schluessel: string;
  readonly verworfen: EreignisId;
  readonly hlc: Hlc;
  readonly ereignisart: string;
  /** Stets die reine Nutzlast (§3.6). */
  readonly inhalt: KanonischerWert;
  readonly neu?: KanonischerWert;
  readonly vorher?: KanonischerWert;
  readonly grund?: string;
}

/**
 * Obergrenze fuer die beiden kappbaren Zustandsteile (Startwert S12, §3.2).
 *
 * Gilt **global** fuer `unbekannt` und fuer die Eintraege in
 * `verworfeneSchluessel` mit `art: "RESERVIERTE_ID"`. `wartend` und
 * `archivierungen` werden ausdruecklich **nicht** gekappt: `wartend`
 * schrumpft, und ueber einer schrumpfenden Menge ist die Minimumsauswahl
 * nicht rebase-fest (§3.2, Schranke 4).
 */
export const KAPPUNG_MAX = 50;

/** Das Ergebnis des Folds (§3.2). */
export interface Zustand extends Fachlagesammlungen {
  readonly foldVersion: number;
  readonly einsatz?: EinsatzZustand;
  readonly abschnitte: { readonly [id: string]: AbschnittZustand };
  readonly einheiten: { readonly [id: string]: EinheitZustand };
  readonly fahrzeuge: { readonly [id: string]: FahrzeugZustand };
  readonly personen: { readonly [id: string]: PersonZustand };
  readonly auftraege: { readonly [id: string]: AuftragZustand };
  readonly anforderungen: { readonly [id: string]: AnforderungZustand };
  readonly dienstposten: { readonly [id: string]: DienstpostenZustand };
  readonly schichtplan: {
    readonly [dienstpostenId: string]: { readonly [datum: string]: Feld<string> };
  };
  readonly meldungen: { readonly [meldungId: string]: MeldungZustand };
  readonly anhaenge: { readonly [anhangId: string]: AnhangZustand };
  readonly etbEintraege: { readonly [etbId: string]: EtbEintragZustand };
  readonly archivierungen: { readonly [ereignisId: string]: ArchivierungZustand };
  /**
   * S4.2: die Unterkünfte. **Fehlt, solange es keine gibt** — so bleibt die
   * Serialisierung eines Einsatzes ohne Versorgung unverändert.
   */
  readonly unterkuenfte?: { readonly [unterkunftId: string]: UnterkunftZustand };
  /** S4.3: Ausgabestellen und Bestellungen — ebenfalls nur, wenn es welche gibt. */
  readonly ausgabestellen?: { readonly [ausgabestelleId: string]: AusgabestelleZustand };
  readonly bestellungen?: { readonly [bestellungId: string]: BestellungZustand };
  /** Funkplan F1: die Rufgruppen. Fehlt, solange es keine gibt — wie `unterkuenfte`. */
  readonly rufgruppen?: { readonly [rufgruppeId: string]: RufgruppeZustand };
  /** Nachrichten N1: die Vordrucke. Fehlt, solange es keine gibt — wie `rufgruppen`. */
  readonly nachrichten?: { readonly [nachrichtId: string]: NachrichtZustand };
  /** S1-Ausbau §5: die eigenen Spalten. Fehlt, solange es keine gibt — wie `rufgruppen`. */
  readonly spalten?: { readonly [spalteId: string]: SpalteZustand };
  /** Deterministisch geordnet, und eine **Menge**: bytegleiche Eintraege fallen zusammen (§3.8). */
  readonly hinweise: readonly Konflikthinweis[];
  /** Nach `id` geordnet (§3.7). */
  readonly unbekannt: readonly UnbekanntesEreignis[];
  readonly wartend: { readonly [entitaetspfad: string]: readonly WartendeBeobachtung[] };
  readonly verworfeneSchluessel: readonly VerworfenerSchluessel[];
}
