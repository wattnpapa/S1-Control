/**
 * Die Projektionen des Lagebilds (M3.0).
 *
 * Die Ableitungen, die sich alle Ansichten teilen: aus M3 der Abschnittsbaum,
 * die Einheitentabelle und das Einsatztagebuch, aus M5 die Anforderungsliste,
 * das Blatt der Führungsstelle, die Logistikzeilen und die Kostenübersicht. Sie stehen in Ring 2 und nicht im
 * Renderer, weil an jeder von ihnen festgeschriebene Regeln hängen —
 * Sekundärsortierung (§5.3), Zyklusregel (§5.3.1), Auflösungskette (§5.3.2),
 * die Zuordnung Spalte → Ereignisart (§5.4), die Ordnung des Tagebuchs
 * (§2.6, §5.9.1) und die Zustandsmaschine der Anforderung (§5.6.2). Eine Regel in einer `.tsx` ist gegen das Konzept nicht
 * prüfbar; hier läuft sie im Test in beiden Umgebungen.
 */

export {
  abschnittsbaum,
  aufloesungsziele,
  baumZeilen,
  schluesseZyklus,
  type Baumknoten,
  type Baumoptionen,
} from "./baum.js";

export {
  gliedereEinheiten,
  type Bereichskopf,
  type Einsatzsumme,
  type GegliederteEinheiten,
  type Gliederungsoptionen,
  type Tabellengliederung,
} from "./gliederung.js";

export {
  SICHTBARE_GRUPPEN_VORBELEGUNG,
  SPALTEN,
  SPALTENGRUPPEN,
  auswahlwerte,
  einheitentabelle,
  einheitspfad,
  spalte,
  spaltenDerGruppen,
  gemeldeteStaerkeDerZeile,
  tabellenzeile,
  untertabelle,
  type Schreibweg,
  type Spalte,
  type Spaltengruppe,
  type Statuszaehler,
  type Tabellenausschnitt,
  type Tabellenoptionen,
  type Tabellenzeile,
  type Untertabelle,
  type Zelle,
} from "./tabelle.js";

export {
  ART_TEXT,
  FELD_TEXT,
  ereignisgegenstand,
  tagebuchausschnitt,
  tagebuchsatz,
  tagebuchzeile,
  trifftFilter,
  vergleicheZeilen,
  type Tagebuchfilter,
  type Tagebuchzeile,
} from "./tagebuch.js";

export {
  ANFORDERUNG_ZUSTAENDE,
  anforderungZurEinheit,
  anforderungsliste,
  anforderungspfad,
  anforderungszeile,
  vergleicheAnforderungen,
  type Anforderungsausschnitt,
  type Anforderungsoptionen,
  type Anforderungszeile,
  type Anforderungszustand,
  abloesendeEinheitId,
} from "./anforderung.js";

export {
  einheitenwahl,
  einheitsvorschlag,
  type Einheitenwahl,
  type Einheitsvorschlag,
} from "./anforderung-einheit.js";

export {
  ABLOESUNGSSPALTEN,
  abloesungDerEinheit,
  verfuegbarkeitsmarke,
  type Abloesungsstand,
  type Marke,
  type Markenton,
} from "./abloesung.js";

export { offeneAbloesungen, type OffeneAbloesung } from "./abloesung-offen.js";

export {
  TEILBEREICHE,
  dienstpostenblatt,
  dienstpostenzeile,
  fuestStaerke,
  rolleDerFunktion,
  schichtplanblatt,
  vergleicheDienstposten,
  type Dienstpostenoptionen,
  type Dienstpostenzeile,
  type Schichtplanblatt,
  type Schichtplanoptionen,
  type Schichtplanzeile,
  type Teilbereichsblock,
} from "./fuest.js";

export {
  LOG_MAENNLICH,
  LOG_SCHICHTEN,
  logistikblatt,
  logistikzeile,
  type Logistikblatt,
  type Logistikoptionen,
  type Logistikzeile,
} from "./logistik.js";

export {
  kostenblatt,
  kostenparameter,
  type Kostenblatt,
  type Kostenparameter,
  type Kostenzeile,
} from "./kosten.js";

export {
  FREIE_STAMMDATENFELDER,
  STAMMDATENFELDER,
  einsatzstammdaten,
  stammdatenwertFehler,
  type Einsatzstammdaten,
  type Stammdatenfeld,
} from "./stammdaten.js";

export {
  MELDE_ZUSTAENDE,
  eingangskorb,
  fassungsvergleich,
  letzteAenderung,
  meldungszeile,
  revisionen,
  vergleicheMeldungen,
  type Meldezustand,
  type Meldungsausschnitt,
  type Meldungsoptionen,
  type Meldungszeile,
  type Fassungsvergleich,
} from "./meldung.js";

export {
  KOST_NULL,
  VERSORGUNG_ZAEHLREGEL,
  VORAUSSCHAU_REGEL,
  ausgabetermine,
  kostDer,
  kostPlus,
  versorgungsbewegungen,
  versorgungseinheiten,
  versorgungsschicht,
  vorausschau,
  vorausschauAus,
  type Ausgabetermin,
  type Kost,
  type Mahlzeitvorausschau,
  type Versorgungsbewegung,
  type Versorgungseinheit,
  type Versorgungsklasse,
  type Versorgungsoptionen,
  type Vorausschau,
} from "./versorgung.js";

export {
  MAHLZEIT_LANG,
  MAHLZEIT_TEXT,
  mahlzeitenplan,
  regeltext,
  versorgungsblatt,
  versorgungszahlen,
  type Bestellstand,
  type Mahlzeitenplan,
  type Mahlzeitzahlen,
  type Planzeile,
  type Versorgungsblatt,
  type Versorgungszahlen,
} from "./versorgung-blatt.js";

export {
  ausgabestelleDes,
  ausgabestellen,
  bestellverlauf,
  geltendeBestellung,
  type Ausgabestellenzeile,
  type Bestellzeile,
} from "./bestellung.js";

export { mahlzeitenregelDes, regelFehler, regelstand } from "./mahlzeitenregel.js";

export {
  belegung,
  ohneUnterbringungsbedarf,
  unterbringung,
  unterbringungsbedarf,
  type Bedarfszeile,
  type Belegung,
  type Belegungszeile,
  type Bettensumme,
  type Ohnebedarfszeile,
  type Unterbringungsbedarf,
  type Unterbringungszustand,
  type Unterkunftskarte,
} from "./unterkunft.js";

export {
  sofortbedarfsliste,
  type Sofortbedarfsfeld,
  type Sofortbedarfsliste,
  type Sofortbedarfssumme,
  type Sofortbedarfszeile,
} from "./sofortbedarf.js";

// Funkplan F1 (KONZEPT-FUNKPLAN.md §3, §5, §7)
export {
  HINWEIS_BEREICH_ABWEICHEND,
  auchRufgruppen,
  funkplan,
  hinweisspalte,
  type Funkbereich,
  type Funkplan,
  type Funkteilnehmer,
  type Funkzahlen,
  type Rufgruppenkarte,
  type WeitereRufgruppe,
} from "./funkplan.js";
export { rufgruppeGilt, rufgruppenAnzeige, rufgruppenAuswahl, rufgruppenListe } from "./rufgruppen.js";
export { FUNKFELDER_DER_EINHEIT, betriebsartWort, istFunkzeile, rufgruppenname } from "./tagebuch-funk.js";
// Funkplan F3: letzter Kontakt, Schwelle und Funkproben
export {
  STATUS_OHNE_KONTAKTPFLICHT,
  alterText,
  funkKontaktSchwelle,
  istUeberSchwelle,
  kontaktartWort,
  kontaktmarke,
  kontaktpflicht,
  kontaktText,
  uhrzeitKurz,
  type KeinKontaktGemeldet,
  type Kontaktart,
  type Kontaktmarke,
  type Kontaktstand,
  type LetzteFunkproben,
  type LetzterKontakt,
} from "./funkkontakt.js";
export { FUNKPROBEN_GRENZE, funkprobenfolge, type Funkprobenzeile } from "./funkproben.js";

// Stärketafeln des Sachgebiets 1 für den Monitor (je Abschnitt, je Organisation)
export { OHNE_ORGANISATION, organisationszeilen, staerketafel, type Staerketafel, type Staerketafelzeile } from "./staerketafel.js";
export {
  KRAEFTESPALTEN,
  kraeftespaltenTitel,
  stabsuebersicht,
  vergleicheAuftraege,
  type Auftragsuebersichtzeile,
  type Kraeftespalte,
  type Kraeftezeile,
  type Stabsuebersicht,
} from "./stabsuebersicht.js";
// S1-Ausbau: Züge und Teileinheiten (§3), eigene Spalten (§5).
export {
  alleTeileinheiten,
  moeglicheZuege,
  teileinheitenSumme,
  zaehlenderVorfahr,
  zugangaben,
  zusammenfuehrungPruefen,
  type Zugangaben,
  type Zugwahl,
} from "./zug.js";
export { ordneZuege, type Zugordnung } from "./zugordnung.js";
export { zugwarnung, zugwarnungDerZeile, zugwarnungText, zugwarnungen, type Zugwarnung, fehlendeKoepfeText, zugwarnungenBei } from "./zugwarnung.js";
export {
  eigeneSpalten,
  spaltensumme,
  spaltenwertText,
  spaltenwerteDerEinheit,
  type EigeneSpalte,
  type Spaltenzelle,
} from "./spalten.js";
// S1-Ausbau §6: Filter, Gruppierung und Suche über beliebige Merkmale.
export { FILTERMERKMALE, GRUPPENMERKMALE, OHNE_ANGABE, hintereFunkrufnummer, type Filtermerkmal, type Gruppenmerkmal } from "./einheitenmerkmale.js";
export {
  istPersonenmerkmal,
  wirksameBedingungen,
  type Bedingungstext,
  type Einheitenkoepfe,
  type Filterbedingung,
  type Filterergebnis,
  type Klassenzahl,
  type Merkmalzahl,
  type NichtGezaehlt,
} from "./einheitenfilter.js";
export { type Filterauswahl, type Filterwert } from "./filterwerte.js";
export { type Gruppenkopf, type Gruppierungswahl, type Tabellengruppierung } from "./gruppierung.js";
export { TEILMENGE_TEXT, auswahlTexte, merkmalzahlText, nichtGezaehltTexte, ohnePersonenText, staerkeKurz } from "./auswahltexte.js";
export { qualifikationenAus, type Merkmalwert } from "./qualifikation.js";
export { spaltensummen, type Spaltensummen, type Summenwerte } from "./spaltensummen.js";
export { einsatzzeiten, type Einsatzzeitzeile } from "./einsatzzeiten.js";
export { ruecklauf, type Ruecklaufkopie, type Ruecklaufzeile } from "./ruecklauf.js";
export {
  FACHLAGE_BEREICHE,
  VORGABESTAND,
  fachlage,
  type Fachlage,
  type Fachlagebereich,
  type Fachlagewert,
  type Fachlagezeile,
  type Pegelstand,
} from "./fachlage.js";
export { LAGEVORTRAG_EINTRAEGE, lagevortrag, type Lagevortrag } from "./lagevortrag.js";
export { fmzPlaetze, hoertPlatz, type Fmzlage, type Fmzplatz, type Praesenzplatz } from "./fmzplaetze.js";
export { NACHTRAG_MINUTEN, VERWALTUNGSSCHRITTE, istNachtrag, istVerwaltungsschritt } from "./tagebuch-relevanz.js";
export { STATUSSPALTEN, statusspalte, statustafel, type Statusspalte, type Statustafel, type Statuszeile, type Statuszelle } from "./einsatzstatus.js";
export { kommenUndGehen, type Bewegung, type Bewegungsart } from "./kommengehen.js";
export { laufendeAuftraege, type Auftragszeile } from "./auftragslage.js";

// Nachrichten N1 (KONZEPT-NACHRICHTEN.md §6, §9): Sichten, Zahlen, Nummernvorbelegung
export {
  NACHRICHTEN_SICHTEN,
  inSicht,
  nachrichtenausschnitt,
  nachrichtenlage,
  nachrichtNach,
  naechsteNachweisnummer,
  posteingangsstand,
  type Nachrichtenanfrage,
  type Nachrichtenausschnitt,
  type Nachrichtenlage,
  type Nachrichtensicht,
  type Posteingangsstand,
} from "./nachrichten.js";
export { nachrichtenZaehlung } from "./nachrichtenzaehlung.js";
// Additiv (Audits 2026-11-17): Stand der Listen, offene Nachrichten, Nummernlücken
export { LAUFSTAENDE, TEXT_NICHT_UEBERMITTELT, TITEL_QUITTUNG_GEGENSTELLE, fmzVermerkTextAus, haengtBeimLdf, laufstandWort, ldfSchrittDer, standDerZeile, ueberWarteschwelle, type Laufstand, type Ldfschritt, type Wartegrundlage } from "./nachrichtenstand.js";
// Additiv (zweiter Durchlauf): Wartezeit aus einer Quelle, Zurückziehen, Mittel und Zeitraum der Nachweisung, ETB-Nummer
export {
  etbNummern,
  mitTagebuchbezug,
  nachweisungImZeitraum,
  nachweisungsmittel,
  nachweisungszeit,
  nachweisungszeitraum,
  tagebuchbezug,
  wartegrundlage,
  wartezeitMinuten,
  wartezeitVorSichterMinuten,
  // Additiv (R2-LdF P1-2, R2-Si P1-2): Uhr beim LdF, beide Vermerke bei zwei Sichtungen.
  vereinigteVermerke,
  wartezeitBeimLdfMinuten,
  type Tagebuchbezug,
  type Zurueckziehung,
} from "./nachrichtenzusatz.js";
export {
  nummernluecken,
  nummernlueckenText,
  offeneNachrichten,
  offenFuerStellen,
  ohneNummerZeilen,
  type OffeneNachrichten,
  type Offenumfeld,
} from "./nachrichtenoffen.js";
export {
  fmzSchwelle,
  vergleicheNachNummer,
  vergleicheNachrichten,
  vorrangstufe,
  type Nachrichtenmarke,
  type Nachrichtenzeile,
  type Vorrangstufe,
} from "./nachrichtenzeile.js";
export { GRUND_ERSATZSICHTER, GRUND_ERSATZ_LDF, kopieWort, mittelWort, nachrichtenname, stellenWort } from "./tagebuch-nachrichten.js";
// Additiv (R2-ETB P1-1, R2-SGL P1-2): Kopien nach der Beförderung und der Papier-Nachtrag als Grund.
export { GRUND_KOPIEN, GRUND_NACHTRAG, istKopienNachBefoerderung } from "./tagebuch-nachrichten.js";
// Additiv (R2-FM P2-5, R2-Si P2-2): Schwelle vor dem Sichter je Vorrang und die Ersatzsichtung am säumigen Sichter vorbei.
export { GRUND_SICHTER_SAEUMIG, istErsatzsichtung } from "./tagebuch-nachrichten.js";
export { sichterschwelleFuer, sichterschwellen, type Sichterschwellen } from "./sichterschwelle.js";
export { verfasserIstNachweiser, vorschlagsabweichung } from "./vorschlagsabweichung.js";
// Additiv (R2-LdF P2-7, R2-ETB P2-2): der Abschlussvermerk beim Beenden.
export { abschlussvermerk } from "./nachrichtenoffen.js";
// Additiv (R2-ETB P2-7): Handzeichen → Namen, Stellen, erster und letzter Eintrag.
export { handzeichenverzeichnis, type Handzeicheneintrag } from "./handzeichenverzeichnis.js";
// Additiv (R2-ETB P2-4, R2-SGL P2-2): Konflikthinweise an Nachrichten mit Nummer, Betreff und Werten.
export { konflikthinweisText, nachrichtKurzname } from "./konflikthinweistext.js";
// Additiv (ETB P1-7): Stelle und Handzeichen statt „Arbeitsplatz“ in der Spalte Akteur.
export { akteurText, stelleDer } from "./tagebuch-nachrichtenbezug.js";
// Additiv (Audits Nachrichten Runde 2, dritte Behebung): eigene Kopie des Verfassers (R2-FaBe P1-4).
export { istEigeneKopie, verfasserstelleAus } from "./verfasserstelle.js";
