/**
 * Der Ereigniskatalog als Tabelle — die fuenf Spalten aus
 * KONZEPT-EREIGNISSE.md §5.1 in maschinenlesbarer Form.
 *
 * Der Fold liest **diese** Tabelle und keine Fallunterscheidung nach
 * Ereignisart. Das ist der Unterschied zu M0.2, wo jede Art ihren eigenen
 * Zweig hatte: Eine Regel, die nur im Code steht, ist eine Auslegung; eine
 * Regel in dieser Tabelle laesst sich gegen §5 des Konzepts Zeile fuer Zeile
 * pruefen.
 */

import type { z } from "zod";

import * as S from "./schemata.js";

export * from "./bausteine.js";
export * as schemata from "./schemata.js";

/**
 * Die drei Formen aus §2.2.
 *
 * (a) setzt **ein** Feld, und der Wert steht im Rahmen (`neu`/`vorher`).
 * (b) legt eine Entitaet an; die Werte stehen in der Nutzlast.
 * (c) wirkt auf **mehrere** Entitaeten zugleich (Aufteilen, Zusammenfuehren).
 */
export type Form = "a" | "b" | "c";

/** Die fuenf Konfliktklassen aus §3.4. */
export type Konfliktklasse = "LWW_FELD" | "LWW_ENTITAET" | "ADDITIV" | "REGEL" | "ERSTWERT";

/** Die Wurzeln der Datensammlungen des Zustands (§3.2). */
export type Entitaetsart =
  | "einsatz"
  | "abschnitt"
  | "einheit"
  | "fahrzeug"
  | "person"
  | "auftrag"
  | "anforderung"
  | "dienstposten"
  | "schichtplan"
  | "meldung"
  | "anhang"
  | "etbEintrag"
  | "unterkunft"
  | "ausgabestelle"
  | "bestellung"
  | "rufgruppe"
  | "nachricht"
  // Fachlage (Stab-Review 2026-11-22, `schemata-fachlage.ts`).
  | "abschnittslage"
  | "pegelmessung"
  | "deichschaden"
  | "patient"
  | "amtshilfe"
  | "material"
  | "pressemitteilung"
  | "stoerung"
  // Eigene Spalten (S1-Ausbau §5, `schemata-spalten.ts`).
  | "spalte"
  | "archivierungen";

/**
 * Woher der Restpfad des gesetzten Feldes kommt.
 *
 * `fest` bei den Arten, die genau ein Feld treffen (`AbschnittUmbenannt` →
 * `name`); `ausNutzlast` bei denen, die es in der Nutzlast benennen
 * (`EinheitStammdatenGeaendert.feld`) — dort steht der Name unter dem
 * angegebenen Schluessel, gegebenenfalls unter einem Praefix
 * (`LogistikGesetzt` → `logistik/<feld>`).
 */
export type Feldwahl =
  | { readonly art: "fest"; readonly pfad: string }
  | { readonly art: "ausNutzlast"; readonly schluessel: string; readonly praefix?: string };

export interface Katalogeintrag {
  readonly typ: string;
  readonly form: Form;
  readonly schema: z.ZodType;
  /** Aktuelle Version dieser Nutzlast (§3.7); erhoeht sich mit jedem Upcaster. */
  readonly nutzlastVersion: number;
  readonly entitaet: Entitaetsart;
  /** Der Nutzlastschluessel, unter dem die Entitaets-Id steht. */
  readonly idFeld: string;
  /** Nur bei Form (a): welches Feld gesetzt wird. */
  readonly feld?: Feldwahl;
  /**
   * Ein fester Wert fuer `neu`, wo die Art ihn bestimmt (§2.2).
   *
   * `EinheitEntfernt` setzt `true`, `EinheitWiederhergestellt` `false`,
   * `EinsatzWiedereroeffnet` `null`. Ein Ereignis, dessen `neu` davon
   * abweicht, ist ein Protokollbruch und kein Freiheitsgrad.
   */
  readonly festerWert?: unknown;
  readonly klasse: Konfliktklasse;
  /** Feldpfade, die von der Klasse der Zeile abweichen (§5.4, §5.5). */
  readonly klasseJeFeld?: { readonly [feld: string]: Konfliktklasse };
  /** `grund` ist Pflicht (§2.4) — die vollstaendige Liste steht dort. */
  readonly grundPflicht?: true;
  /** Das benannte Gegenereignis aus §6 U2; fehlt, wo Undo ausgeschlossen ist. */
  readonly gegenereignis?: string;
  /** `true`, wo §6 U2 Undo ausdruecklich ausschliesst. */
  readonly ohneUndo?: true;
  /**
   * Nutzlastfelder einer Anlage, deren Bestandteile je einen **eigenen**
   * Feldpfad belegen (§2.3).
   *
   * Nur `EinsatzAngelegt.kosten`: Die vier Kostenparameter stehen als
   * `einsatz/kosten/<feld>` im Zustand, damit ein spaeteres
   * `KostenParameterGeaendert` denselben Pfad trifft.
   */
  readonly anlageUnterpfade?: readonly string[];
}

const e = (eintrag: Katalogeintrag): Katalogeintrag => eintrag;
const fest = (pfad: string): Feldwahl => ({ art: "fest", pfad });
const ausNutzlast = (schluessel: string, praefix?: string): Feldwahl =>
  praefix === undefined
    ? { art: "ausNutzlast", schluessel }
    : { art: "ausNutzlast", schluessel, praefix };

/** Alle Eintraege des Katalogs, in der Reihenfolge von §5. */
export const KATALOG_EINTRAEGE: readonly Katalogeintrag[] = [
  // §5.2 Einsatz
  e({ typ: "EinsatzAngelegt", form: "b", schema: S.EinsatzAngelegt, nutzlastVersion: 1,
      entitaet: "einsatz", idFeld: "einsatzId", klasse: "REGEL", ohneUndo: true,
      anlageUnterpfade: ["kosten"] }),
  e({ typ: "EinsatzStammdatenGeaendert", form: "a", schema: S.EinsatzStammdatenGeaendert,
      nutzlastVersion: 1, entitaet: "einsatz", idFeld: "einsatzId",
      feld: ausNutzlast("feld"), klasse: "LWW_FELD",
      gegenereignis: "EinsatzStammdatenGeaendert" }),
  e({ typ: "KostenParameterGeaendert", form: "a", schema: S.KostenParameterGeaendert,
      nutzlastVersion: 1, entitaet: "einsatz", idFeld: "einsatzId",
      feld: ausNutzlast("feld", "kosten"), klasse: "LWW_FELD",
      gegenereignis: "KostenParameterGeaendert" }),
  e({ typ: "EinsatzBeendet", form: "a", schema: S.EinsatzBeendet, nutzlastVersion: 1,
      entitaet: "einsatz", idFeld: "einsatzId", feld: fest("ende"), klasse: "LWW_FELD",
      gegenereignis: "EinsatzWiedereroeffnet" }),
  e({ typ: "EinsatzWiedereroeffnet", form: "a", schema: S.EinsatzWiedereroeffnet,
      nutzlastVersion: 1, entitaet: "einsatz", idFeld: "einsatzId", feld: fest("ende"),
      festerWert: null, klasse: "LWW_FELD" }),
  e({ typ: "EinsatzArchiviert", form: "b", schema: S.EinsatzArchiviert, nutzlastVersion: 1,
      entitaet: "archivierungen", idFeld: "einsatzId", klasse: "REGEL", ohneUndo: true }),
  e({ typ: "ArchivierungZurueckgenommen", form: "b", schema: S.ArchivierungZurueckgenommen,
      nutzlastVersion: 1, entitaet: "archivierungen", idFeld: "archivierungEreignisId",
      klasse: "REGEL", grundPflicht: true, ohneUndo: true }),

  // §5.3 Abschnitt
  e({ typ: "AbschnittAngelegt", form: "b", schema: S.AbschnittAngelegt, nutzlastVersion: 1,
      entitaet: "abschnitt", idFeld: "abschnittId", klasse: "ADDITIV",
      gegenereignis: "AbschnittAufgeloest" }),
  e({ typ: "AbschnittUmbenannt", form: "a", schema: S.AbschnittUmbenannt, nutzlastVersion: 1,
      entitaet: "abschnitt", idFeld: "abschnittId", feld: fest("name"), klasse: "LWW_FELD" }),
  e({ typ: "AbschnittTypGeaendert", form: "a", schema: S.AbschnittTypGeaendert,
      nutzlastVersion: 1, entitaet: "abschnitt", idFeld: "abschnittId", feld: fest("typ"),
      klasse: "LWW_FELD", grundPflicht: true }),
  e({ typ: "AbschnittUmgehaengt", form: "a", schema: S.AbschnittUmgehaengt, nutzlastVersion: 1,
      entitaet: "abschnitt", idFeld: "abschnittId", feld: fest("parentId"), klasse: "REGEL" }),
  e({ typ: "AbschnittUmsortiert", form: "a", schema: S.AbschnittUmsortiert, nutzlastVersion: 1,
      entitaet: "abschnitt", idFeld: "abschnittId", feld: fest("reihenfolge"),
      klasse: "LWW_FELD" }),
  e({ typ: "AbschnittBemerkungGesetzt", form: "a", schema: S.AbschnittBemerkungGesetzt,
      nutzlastVersion: 1, entitaet: "abschnitt", idFeld: "abschnittId", feld: fest("bemerkung"),
      klasse: "LWW_FELD" }),
  e({ typ: "AbschnittZeichenGesetzt", form: "a", schema: S.AbschnittZeichenGesetzt,
      nutzlastVersion: 1, entitaet: "abschnitt", idFeld: "abschnittId",
      feld: fest("taktischesZeichen"), klasse: "LWW_FELD" }),
  e({ typ: "AbschnittAufgeloest", form: "a", schema: S.AbschnittAufgeloest, nutzlastVersion: 1,
      entitaet: "abschnitt", idFeld: "abschnittId", feld: fest("aufgeloest"),
      klasse: "LWW_ENTITAET", gegenereignis: "AbschnittWiederhergestellt" }),
  e({ typ: "AbschnittWiederhergestellt", form: "a", schema: S.AbschnittWiederhergestellt,
      nutzlastVersion: 1, entitaet: "abschnitt", idFeld: "abschnittId", feld: fest("aufgeloest"),
      festerWert: null, klasse: "LWW_ENTITAET" }),

  // §5.4 Einheit
  e({ typ: "EinheitGemeldet", form: "b", schema: S.EinheitGemeldet, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", klasse: "ADDITIV",
      gegenereignis: "EinheitEntfernt" }),
  e({ typ: "EinheitStammdatenGeaendert", form: "a", schema: S.EinheitStammdatenGeaendert,
      nutzlastVersion: 1, entitaet: "einheit", idFeld: "einheitId", feld: ausNutzlast("feld"),
      klasse: "LWW_FELD",
      klasseJeFeld: { hierarchie: "LWW_ENTITAET", fuehrungskraft: "LWW_ENTITAET",
                      taktischesZeichen: "LWW_ENTITAET",
                      // Funkplan F2: die Liste gilt als Ganzes wie `hierarchie`.
                      weitereRufgruppenIds: "LWW_ENTITAET" } }),
  e({ typ: "StaerkeGeaendert", form: "a", schema: S.StaerkeGeaendert, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: fest("staerke"), klasse: "LWW_ENTITAET" }),
  e({ typ: "StatusGesetzt", form: "a", schema: S.StatusGesetzt, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: fest("status"), klasse: "LWW_FELD" }),
  e({ typ: "SchichtGesetzt", form: "a", schema: S.SchichtGesetzt, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: fest("schicht"), klasse: "LWW_FELD" }),
  e({ typ: "ZeitpunktGesetzt", form: "a", schema: S.ZeitpunktGesetzt, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: ausNutzlast("feld"), klasse: "LWW_FELD" }),
  e({ typ: "EinheitVerschoben", form: "a", schema: S.EinheitVerschoben, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: fest("abschnittId"), klasse: "REGEL" }),
  e({ typ: "EinheitUmsortiert", form: "a", schema: S.EinheitUmsortiert, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: fest("reihenfolge"), klasse: "LWW_FELD" }),
  e({ typ: "EinheitArchiviert", form: "a", schema: S.EinheitArchiviert, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: fest("abschnittId"),
      festerWert: "ARCHIV", klasse: "REGEL" }),
  e({ typ: "LogistikGesetzt", form: "a", schema: S.LogistikGesetzt, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: ausNutzlast("feld", "logistik"),
      klasse: "LWW_FELD" }),
  e({ typ: "SofortbedarfGesetzt", form: "a", schema: S.SofortbedarfGesetzt, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: fest("sofortbedarf"),
      klasse: "LWW_ENTITAET" }),
  e({ typ: "PsaBedarfGesetzt", form: "a", schema: S.PsaBedarfGesetzt, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: fest("psaSaetzeProTag"),
      klasse: "LWW_FELD" }),
  e({ typ: "EinheitAufgeteilt", form: "c", schema: S.EinheitAufgeteilt, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "neueEinheitId", klasse: "REGEL",
      gegenereignis: "EinheitZusammengefuehrt" }),
  e({ typ: "EinheitZusammengefuehrt", form: "c", schema: S.EinheitZusammengefuehrt,
      nutzlastVersion: 1, entitaet: "einheit", idFeld: "zielEinheitId", klasse: "REGEL",
      gegenereignis: "EinheitAufgeteilt" }),
  e({ typ: "EinheitEntfernt", form: "a", schema: S.EinheitEntfernt, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: fest("entfernt"), festerWert: true,
      klasse: "LWW_FELD", grundPflicht: true, gegenereignis: "EinheitWiederhergestellt" }),
  e({ typ: "EinheitWiederhergestellt", form: "a", schema: S.EinheitWiederhergestellt,
      nutzlastVersion: 1, entitaet: "einheit", idFeld: "einheitId", feld: fest("entfernt"),
      festerWert: false, klasse: "LWW_FELD" }),

  // §5.5 Fahrzeug und Person
  e({ typ: "FahrzeugAngelegt", form: "b", schema: S.FahrzeugAngelegt, nutzlastVersion: 1,
      entitaet: "fahrzeug", idFeld: "fahrzeugId", klasse: "ADDITIV",
      gegenereignis: "FahrzeugEntfernt" }),
  e({ typ: "FahrzeugGeaendert", form: "a", schema: S.FahrzeugGeaendert, nutzlastVersion: 1,
      entitaet: "fahrzeug", idFeld: "fahrzeugId", feld: ausNutzlast("feld"), klasse: "LWW_FELD",
      klasseJeFeld: { funkrufname: "LWW_ENTITAET", taktischesZeichen: "LWW_ENTITAET" } }),
  e({ typ: "FahrzeugVerschoben", form: "a", schema: S.FahrzeugVerschoben, nutzlastVersion: 1,
      entitaet: "fahrzeug", idFeld: "fahrzeugId", feld: fest("abschnittId"), klasse: "REGEL" }),
  e({ typ: "FahrzeugEinheitGewechselt", form: "a", schema: S.FahrzeugEinheitGewechselt,
      nutzlastVersion: 1, entitaet: "fahrzeug", idFeld: "fahrzeugId", feld: fest("einheitId"),
      klasse: "LWW_FELD" }),
  e({ typ: "FahrzeugEntfernt", form: "a", schema: S.FahrzeugEntfernt, nutzlastVersion: 1,
      entitaet: "fahrzeug", idFeld: "fahrzeugId", feld: fest("entfernt"), festerWert: true,
      klasse: "LWW_FELD", grundPflicht: true, gegenereignis: "FahrzeugWiederhergestellt" }),
  e({ typ: "FahrzeugWiederhergestellt", form: "a", schema: S.FahrzeugWiederhergestellt,
      nutzlastVersion: 1, entitaet: "fahrzeug", idFeld: "fahrzeugId", feld: fest("entfernt"),
      festerWert: false, klasse: "LWW_FELD" }),
  e({ typ: "PersonHinzugefuegt", form: "b", schema: S.PersonHinzugefuegt, nutzlastVersion: 1,
      entitaet: "person", idFeld: "personId", klasse: "ADDITIV",
      gegenereignis: "PersonEntfernt" }),
  e({ typ: "PersonGeaendert", form: "a", schema: S.PersonGeaendert, nutzlastVersion: 1,
      entitaet: "person", idFeld: "personId", feld: ausNutzlast("feld"), klasse: "LWW_FELD",
      klasseJeFeld: { funktionen: "LWW_ENTITAET", fahrerlaubnisse: "LWW_ENTITAET",
                      kontakte: "LWW_ENTITAET", zusatzqualifikationen: "LWW_ENTITAET" } }),
  e({ typ: "PersonEntfernt", form: "a", schema: S.PersonEntfernt, nutzlastVersion: 1,
      entitaet: "person", idFeld: "personId", feld: fest("entfernt"), festerWert: true,
      klasse: "LWW_FELD", grundPflicht: true, gegenereignis: "PersonWiederhergestellt" }),
  e({ typ: "PersonWiederhergestellt", form: "a", schema: S.PersonWiederhergestellt,
      nutzlastVersion: 1, entitaet: "person", idFeld: "personId", feld: fest("entfernt"),
      festerWert: false, klasse: "LWW_FELD" }),

  // §5.6 Auftrag und Anforderung
  e({ typ: "AuftragErfasst", form: "b", schema: S.AuftragErfasst, nutzlastVersion: 1,
      entitaet: "auftrag", idFeld: "auftragId", klasse: "ADDITIV",
      gegenereignis: "AuftragZurueckgenommen" }),
  e({ typ: "AuftragBeendet", form: "a", schema: S.AuftragBeendet, nutzlastVersion: 1,
      entitaet: "auftrag", idFeld: "auftragId", feld: fest("bis"), klasse: "LWW_FELD" }),
  e({ typ: "AuftragZurueckgenommen", form: "a", schema: S.AuftragZurueckgenommen,
      nutzlastVersion: 1, entitaet: "auftrag", idFeld: "auftragId", feld: fest("zurueckgenommen"),
      festerWert: true, klasse: "LWW_FELD" }),
  e({ typ: "AnforderungAngelegt", form: "b", schema: S.AnforderungAngelegt, nutzlastVersion: 1,
      entitaet: "anforderung", idFeld: "anforderungId", klasse: "ADDITIV",
      gegenereignis: "AnforderungStorniert" }),
  e({ typ: "AnforderungGeaendert", form: "a", schema: S.AnforderungGeaendert, nutzlastVersion: 1,
      entitaet: "anforderung", idFeld: "anforderungId", feld: ausNutzlast("feld"),
      klasse: "LWW_FELD" }),
  e({ typ: "AbloesungZugesagt", form: "a", schema: S.AbloesungZugesagt, nutzlastVersion: 1,
      entitaet: "anforderung", idFeld: "anforderungId", feld: fest("zusage"),
      klasse: "LWW_ENTITAET", gegenereignis: "ZusageZurueckgenommen" }),
  e({ typ: "ZusageZurueckgenommen", form: "a", schema: S.ZusageZurueckgenommen,
      nutzlastVersion: 1, entitaet: "anforderung", idFeld: "anforderungId", feld: fest("zusage"),
      festerWert: null, klasse: "LWW_ENTITAET" }),
  e({ typ: "AnforderungErledigt", form: "a", schema: S.AnforderungErledigt, nutzlastVersion: 1,
      entitaet: "anforderung", idFeld: "anforderungId", feld: fest("erledigung"),
      klasse: "LWW_ENTITAET", gegenereignis: "ErledigungZurueckgenommen" }),
  e({ typ: "ErledigungZurueckgenommen", form: "a", schema: S.ErledigungZurueckgenommen,
      nutzlastVersion: 1, entitaet: "anforderung", idFeld: "anforderungId",
      feld: fest("erledigung"), festerWert: null, klasse: "LWW_ENTITAET" }),
  e({ typ: "AnforderungStorniert", form: "a", schema: S.AnforderungStorniert, nutzlastVersion: 1,
      entitaet: "anforderung", idFeld: "anforderungId", feld: fest("storno"), festerWert: true,
      klasse: "LWW_FELD", grundPflicht: true, gegenereignis: "StornoZurueckgenommen" }),
  e({ typ: "StornoZurueckgenommen", form: "a", schema: S.StornoZurueckgenommen,
      nutzlastVersion: 1, entitaet: "anforderung", idFeld: "anforderungId", feld: fest("storno"),
      festerWert: null, klasse: "LWW_FELD" }),

  // §5.7 Dienstposten und Schichtplan
  e({ typ: "DienstpostenAngelegt", form: "b", schema: S.DienstpostenAngelegt, nutzlastVersion: 1,
      entitaet: "dienstposten", idFeld: "dienstpostenId", klasse: "ADDITIV",
      gegenereignis: "DienstpostenEntfernt" }),
  e({ typ: "DienstpostenGeaendert", form: "a", schema: S.DienstpostenGeaendert,
      nutzlastVersion: 1, entitaet: "dienstposten", idFeld: "dienstpostenId",
      feld: ausNutzlast("feld"), klasse: "LWW_FELD" }),
  e({ typ: "DienstpostenBesetzt", form: "a", schema: S.DienstpostenBesetzt, nutzlastVersion: 1,
      entitaet: "dienstposten", idFeld: "dienstpostenId", feld: fest("besetzung"),
      klasse: "LWW_ENTITAET" }),
  e({ typ: "DienstpostenEntfernt", form: "a", schema: S.DienstpostenEntfernt, nutzlastVersion: 1,
      entitaet: "dienstposten", idFeld: "dienstpostenId", feld: fest("entfernt"),
      festerWert: true, klasse: "LWW_FELD",
      gegenereignis: "DienstpostenWiederhergestellt" }),
  e({ typ: "DienstpostenWiederhergestellt", form: "a", schema: S.DienstpostenWiederhergestellt,
      nutzlastVersion: 1, entitaet: "dienstposten", idFeld: "dienstpostenId",
      feld: fest("entfernt"), festerWert: false, klasse: "LWW_FELD" }),
  e({ typ: "SchichtplanEintragGesetzt", form: "a", schema: S.SchichtplanEintragGesetzt,
      nutzlastVersion: 1, entitaet: "schichtplan", idFeld: "dienstpostenId",
      feld: ausNutzlast("datum"), klasse: "LWW_FELD" }),

  // §5.8 EEB-Meldungen und Anhaenge
  e({ typ: "EebMeldungEmpfangen", form: "b", schema: S.EebMeldungEmpfangen, nutzlastVersion: 1,
      entitaet: "meldung", idFeld: "meldungId", klasse: "REGEL", ohneUndo: true }),
  e({ typ: "EebMeldungZugeordnet", form: "a", schema: S.EebMeldungZugeordnet, nutzlastVersion: 1,
      entitaet: "meldung", idFeld: "meldungId", feld: fest("einheitSchluessel"),
      klasse: "LWW_FELD" }),
  e({ typ: "EebMeldungUebernommen", form: "a", schema: S.EebMeldungUebernommen,
      nutzlastVersion: 1, entitaet: "meldung", idFeld: "meldungId", feld: fest("uebernahme"),
      klasse: "LWW_ENTITAET", gegenereignis: "EebMeldungUebernahmeZurueckgenommen" }),
  e({ typ: "EebMeldungUebernahmeZurueckgenommen", form: "a",
      schema: S.EebMeldungUebernahmeZurueckgenommen, nutzlastVersion: 1, entitaet: "meldung",
      idFeld: "meldungId", feld: fest("uebernahme"), festerWert: null, klasse: "LWW_ENTITAET" }),
  e({ typ: "EebMeldungAbgelehnt", form: "a", schema: S.EebMeldungAbgelehnt, nutzlastVersion: 1,
      entitaet: "meldung", idFeld: "meldungId", feld: fest("abgelehnt"), klasse: "LWW_FELD",
      grundPflicht: true, gegenereignis: "EebMeldungAbgelehnt" }),
  e({ typ: "EebMeldeStatusGesetzt", form: "a", schema: S.EebMeldeStatusGesetzt,
      nutzlastVersion: 1, entitaet: "meldung", idFeld: "meldungId", feld: fest("meldeStatus"),
      klasse: "LWW_FELD" }),
  e({ typ: "AnhangHinzugefuegt", form: "b", schema: S.AnhangHinzugefuegt, nutzlastVersion: 1,
      entitaet: "anhang", idFeld: "anhangId", klasse: "REGEL",
      gegenereignis: "AnhangEntfernt" }),
  e({ typ: "AnhangEntfernt", form: "a", schema: S.AnhangEntfernt, nutzlastVersion: 1,
      entitaet: "anhang", idFeld: "anhangId", feld: fest("entfernt"), festerWert: true,
      klasse: "LWW_FELD", gegenereignis: "AnhangWiederhergestellt" }),
  e({ typ: "AnhangWiederhergestellt", form: "a", schema: S.AnhangWiederhergestellt,
      nutzlastVersion: 1, entitaet: "anhang", idFeld: "anhangId", feld: fest("entfernt"),
      festerWert: false, klasse: "LWW_FELD" }),

  // S4.2 Unterkunft und Zuweisung (KONZEPT-S4.md §6)
  e({ typ: "UnterkunftAngelegt", form: "b", schema: S.UnterkunftAngelegt, nutzlastVersion: 1,
      entitaet: "unterkunft", idFeld: "unterkunftId", klasse: "ADDITIV",
      gegenereignis: "UnterkunftAufgeloest" }),
  e({ typ: "UnterkunftGeaendert", form: "a", schema: S.UnterkunftGeaendert, nutzlastVersion: 1,
      entitaet: "unterkunft", idFeld: "unterkunftId", feld: ausNutzlast("feld"),
      klasse: "LWW_FELD" }),
  e({ typ: "UnterkunftAufgeloest", form: "a", schema: S.UnterkunftAufgeloest, nutzlastVersion: 1,
      entitaet: "unterkunft", idFeld: "unterkunftId", feld: fest("aufgeloest"), festerWert: true,
      klasse: "LWW_FELD", grundPflicht: true, gegenereignis: "UnterkunftWiederhergestellt" }),
  e({ typ: "UnterkunftWiederhergestellt", form: "a", schema: S.UnterkunftWiederhergestellt,
      nutzlastVersion: 1, entitaet: "unterkunft", idFeld: "unterkunftId", feld: fest("aufgeloest"),
      festerWert: false, klasse: "LWW_FELD" }),
  e({ typ: "EinheitUntergebracht", form: "a", schema: S.EinheitUntergebracht, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: fest("unterkunftId"), klasse: "LWW_FELD" }),
  e({ typ: "UnterbringungAufgehoben", form: "a", schema: S.UnterbringungAufgehoben,
      nutzlastVersion: 1, entitaet: "einheit", idFeld: "einheitId", feld: fest("unterkunftId"),
      festerWert: null, klasse: "LWW_FELD", gegenereignis: "EinheitUntergebracht" }),

  // S4.3 Mahlzeitenregel, Ausgabestellen, Bestellung (KONZEPT-S4.md §6)
  e({ typ: "MahlzeitenregelGesetzt", form: "a", schema: S.MahlzeitenregelGesetzt, nutzlastVersion: 1,
      entitaet: "einsatz", idFeld: "einsatzId", feld: fest("mahlzeitenregel"),
      klasse: "LWW_ENTITAET" }),
  e({ typ: "AusgabestelleAngelegt", form: "b", schema: S.AusgabestelleAngelegt, nutzlastVersion: 1,
      entitaet: "ausgabestelle", idFeld: "ausgabestelleId", klasse: "ADDITIV",
      gegenereignis: "AusgabestelleEntfernt" }),
  e({ typ: "AusgabestelleEntfernt", form: "a", schema: S.AusgabestelleEntfernt, nutzlastVersion: 1,
      entitaet: "ausgabestelle", idFeld: "ausgabestelleId", feld: fest("entfernt"), festerWert: true,
      klasse: "LWW_FELD", gegenereignis: "AusgabestelleWiederhergestellt" }),
  e({ typ: "AusgabestelleWiederhergestellt", form: "a", schema: S.AusgabestelleWiederhergestellt,
      nutzlastVersion: 1, entitaet: "ausgabestelle", idFeld: "ausgabestelleId", feld: fest("entfernt"),
      festerWert: false, klasse: "LWW_FELD" }),
  e({ typ: "AbschnittAusgabestelleGesetzt", form: "a", schema: S.AbschnittAusgabestelleGesetzt,
      nutzlastVersion: 1, entitaet: "abschnitt", idFeld: "abschnittId", feld: fest("ausgabestelleId"),
      klasse: "LWW_FELD" }),
  e({ typ: "MahlzeitBestellt", form: "b", schema: S.MahlzeitBestellt, nutzlastVersion: 1,
      entitaet: "bestellung", idFeld: "bestellungId", klasse: "ADDITIV",
      gegenereignis: "MahlzeitStorniert" }),
  e({ typ: "MahlzeitGeliefert", form: "a", schema: S.MahlzeitGeliefert, nutzlastVersion: 1,
      entitaet: "bestellung", idFeld: "bestellungId", feld: fest("geliefert"), klasse: "LWW_FELD" }),
  e({ typ: "MahlzeitStorniert", form: "a", schema: S.MahlzeitStorniert, nutzlastVersion: 1,
      entitaet: "bestellung", idFeld: "bestellungId", feld: fest("storniert"), festerWert: true,
      klasse: "LWW_FELD", grundPflicht: true, gegenereignis: "MahlzeitStornoZurueckgenommen" }),
  e({ typ: "MahlzeitStornoZurueckgenommen", form: "a", schema: S.MahlzeitStornoZurueckgenommen,
      nutzlastVersion: 1, entitaet: "bestellung", idFeld: "bestellungId", feld: fest("storniert"),
      festerWert: false, klasse: "LWW_FELD" }),

  // S4.4 Sofortbedarf-Abarbeitung
  e({ typ: "SofortbedarfErledigt", form: "a", schema: S.SofortbedarfErledigt, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: ausNutzlast("feld", "sofortbedarfErledigt"),
      festerWert: true, klasse: "LWW_FELD", gegenereignis: "SofortbedarfWiederOffen" }),
  e({ typ: "SofortbedarfWiederOffen", form: "a", schema: S.SofortbedarfWiederOffen,
      nutzlastVersion: 1, entitaet: "einheit", idFeld: "einheitId",
      feld: ausNutzlast("feld", "sofortbedarfErledigt"), festerWert: false, klasse: "LWW_FELD",
      gegenereignis: "SofortbedarfErledigt" }),

  // Funkplan F1: Rufgruppe und Hauptrufgruppe der Einheit (KONZEPT-FUNKPLAN.md §8)
  e({ typ: "RufgruppeAngelegt", form: "b", schema: S.RufgruppeAngelegt, nutzlastVersion: 1,
      entitaet: "rufgruppe", idFeld: "rufgruppeId", klasse: "ADDITIV",
      gegenereignis: "RufgruppeAufgeloest" }),
  e({ typ: "RufgruppeGeaendert", form: "a", schema: S.RufgruppeGeaendert, nutzlastVersion: 1,
      entitaet: "rufgruppe", idFeld: "rufgruppeId", feld: ausNutzlast("feld"),
      klasse: "LWW_FELD" }),
  e({ typ: "RufgruppeAufgeloest", form: "a", schema: S.RufgruppeAufgeloest, nutzlastVersion: 1,
      entitaet: "rufgruppe", idFeld: "rufgruppeId", feld: fest("aufgeloest"), festerWert: true,
      klasse: "LWW_FELD", grundPflicht: true, gegenereignis: "RufgruppeWiederhergestellt" }),
  // Die Rücknahme einer Wiederherstellung löst wieder auf, mit Grund; dieselbe
  // Art mit `festerWert: false` noch einmal zu schreiben, nähme nichts zurück.
  e({ typ: "RufgruppeWiederhergestellt", form: "a", schema: S.RufgruppeWiederhergestellt,
      nutzlastVersion: 1, entitaet: "rufgruppe", idFeld: "rufgruppeId", feld: fest("aufgeloest"),
      festerWert: false, klasse: "LWW_FELD", gegenereignis: "RufgruppeAufgeloest" }),
  e({ typ: "EinheitRufgruppeGesetzt", form: "a", schema: S.EinheitRufgruppeGesetzt,
      nutzlastVersion: 1, entitaet: "einheit", idFeld: "einheitId", feld: fest("rufgruppeId"),
      klasse: "LWW_FELD" }),

  // Funkplan F3: Funkprobe und Schwelle „kein Kontakt" (KONZEPT-FUNKPLAN.md §3, §8).
  // Das Ergebnis wählt den Pfad, damit „kein Kontakt" den letzten Kontakt
  // nicht verdrängt; die Rücknahme ist dieselbe Art mit dem Vorher-Wert.
  e({ typ: "FunkprobeDurchgefuehrt", form: "a", schema: S.FunkprobeDurchgefuehrt, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: ausNutzlast("ergebnis", "letzteFunkprobe"),
      klasse: "LWW_ENTITAET" }),
  e({ typ: "FunkParameterGesetzt", form: "a", schema: S.FunkParameterGesetzt, nutzlastVersion: 1,
      entitaet: "einsatz", idFeld: "einsatzId", feld: fest("funkKontaktSchwelleMinuten"),
      klasse: "LWW_FELD", gegenereignis: "FunkParameterGesetzt" }),

  // Nachrichten N1 (KONZEPT-NACHRICHTEN.md §9). Die Vermerke der FmZ und des
  // Sichters sind Strukturwerte (LWW_ENTITAET, §3.4); ihre Rücknahme ist
  // dieselbe Art mit dem Vorher-Wert. Kenntnis und Erledigung wählen den Pfad
  // nach der Stelle aus der Nutzlast, wie `SofortbedarfErledigt` nach dem Feld.
  e({ typ: "NachrichtVerfasst", form: "b", schema: S.NachrichtVerfasst, nutzlastVersion: 1,
      entitaet: "nachricht", idFeld: "nachrichtId", klasse: "ADDITIV", ohneUndo: true }),
  e({ typ: "NachrichtAngenommen", form: "a", schema: S.NachrichtAngenommen, nutzlastVersion: 1,
      entitaet: "nachricht", idFeld: "nachrichtId", feld: fest("annahme"), klasse: "LWW_ENTITAET",
      gegenereignis: "NachrichtAngenommen" }),
  e({ typ: "NachrichtUebermittlungVorgeschlagen", form: "a", schema: S.NachrichtUebermittlungVorgeschlagen, nutzlastVersion: 1,
      entitaet: "nachricht", idFeld: "nachrichtId", feld: fest("vorschlag"), klasse: "LWW_ENTITAET",
      gegenereignis: "NachrichtUebermittlungVorgeschlagen" }),
  e({ typ: "NachrichtBefoerdert", form: "a", schema: S.NachrichtBefoerdert, nutzlastVersion: 1,
      entitaet: "nachricht", idFeld: "nachrichtId", feld: fest("befoerderung"),
      klasse: "LWW_ENTITAET", gegenereignis: "NachrichtBefoerdert" }),
  // Additiv (FM P2-7, Runde 1): „Aufnahme berichtigen“ — derselbe Strukturwert wie die
  // Aufnahme der Anlage (Form a auf `aufnahme`, LWW), mit Pflichtgrund; Rücknahme dieselbe Art.
  e({ typ: "NachrichtAufnahmeBerichtigt", form: "a", schema: S.NachrichtAufnahmeBerichtigt, nutzlastVersion: 1,
      entitaet: "nachricht", idFeld: "nachrichtId", feld: fest("aufnahme"), klasse: "LWW_ENTITAET",
      grundPflicht: true, gegenereignis: "NachrichtAufnahmeBerichtigt" }),
  e({ typ: "NachrichtNachgewiesen", form: "a", schema: S.NachrichtNachgewiesen, nutzlastVersion: 1,
      entitaet: "nachricht", idFeld: "nachrichtId", feld: fest("nachweis"), klasse: "LWW_ENTITAET",
      gegenereignis: "NachrichtNachgewiesen" }),
  e({ typ: "NachrichtGesichtet", form: "a", schema: S.NachrichtGesichtet, nutzlastVersion: 1,
      entitaet: "nachricht", idFeld: "nachrichtId", feld: fest("sichtung"), klasse: "LWW_ENTITAET",
      gegenereignis: "NachrichtGesichtet" }),
  // Der Eingangsschritt des LdF (additiv, 2026-11-17): Strukturwert wie die
  // Vermerke der FmZ, Rücknahme dieselbe Art mit dem Vorher-Wert.
  e({ typ: "NachrichtWeitergegeben", form: "a", schema: S.NachrichtWeitergegeben, nutzlastVersion: 1,
      entitaet: "nachricht", idFeld: "nachrichtId", feld: fest("weitergabe"),
      klasse: "LWW_ENTITAET", gegenereignis: "NachrichtWeitergegeben" }),
  // Eigenes Feld `vermerke` statt `sichtung/vermerke`: `sichtung` ist ein
  // Feld<T>, und ein Pfad darunter schriebe in dessen Beobachtung hinein.
  e({ typ: "NachrichtVermerkt", form: "a", schema: S.NachrichtVermerkt, nutzlastVersion: 1,
      entitaet: "nachricht", idFeld: "nachrichtId", feld: fest("vermerke"), klasse: "LWW_FELD",
      gegenereignis: "NachrichtVermerkt" }),
  // Gelesen ist gelesen: keine Rücknahme (§9).
  e({ typ: "NachrichtKenntnisGenommen", form: "a", schema: S.NachrichtKenntnisGenommen,
      nutzlastVersion: 1, entitaet: "nachricht", idFeld: "nachrichtId",
      feld: ausNutzlast("stelle", "kenntnis"), klasse: "LWW_ENTITAET", ohneUndo: true }),
  e({ typ: "NachrichtErledigt", form: "a", schema: S.NachrichtErledigt, nutzlastVersion: 1,
      entitaet: "nachricht", idFeld: "nachrichtId", feld: ausNutzlast("stelle", "erledigt"),
      festerWert: true, klasse: "LWW_FELD", gegenereignis: "ErledigungDerNachrichtZurueckgenommen" }),
  e({ typ: "ErledigungDerNachrichtZurueckgenommen", form: "a",
      schema: S.ErledigungDerNachrichtZurueckgenommen, nutzlastVersion: 1, entitaet: "nachricht",
      idFeld: "nachrichtId", feld: ausNutzlast("stelle", "erledigt"), festerWert: false,
      klasse: "LWW_FELD", gegenereignis: "NachrichtErledigt" }),
  // Die Rücknahme einer Fehlanlage; ein Wiederherstellen gibt es nicht (N3),
  // und dieselbe Art mit `festerWert: true` noch einmal nähme nichts zurück.
  e({ typ: "NachrichtZurueckgezogen", form: "a", schema: S.NachrichtZurueckgezogen,
      nutzlastVersion: 1, entitaet: "nachricht", idFeld: "nachrichtId", feld: fest("entfernt"),
      festerWert: true, klasse: "LWW_FELD", grundPflicht: true, ohneUndo: true }),
  e({ typ: "NachrichtenParameterGesetzt", form: "a", schema: S.NachrichtenParameterGesetzt,
      nutzlastVersion: 1, entitaet: "einsatz", idFeld: "einsatzId", feld: ausNutzlast("feld"),
      klasse: "LWW_FELD", gegenereignis: "NachrichtenParameterGesetzt" }),

  // §5.9 Einsatztagebuch und Korrekturen
  e({ typ: "EtbEintragErfasst", form: "b", schema: S.EtbEintragErfasst, nutzlastVersion: 1,
      entitaet: "etbEintrag", idFeld: "etbId", klasse: "ADDITIV", ohneUndo: true }),
  e({ typ: "EtbEintragBerichtigt", form: "b", schema: S.EtbEintragBerichtigt, nutzlastVersion: 1,
      entitaet: "etbEintrag", idFeld: "etbId", klasse: "ADDITIV", grundPflicht: true,
      ohneUndo: true }),
  // Fachlage (Stab-Review 2026-11-22): je Bereich die Anlage (Form b, ohne Undo wie
  // ein Tagebucheintrag) und die Feldänderung (Form a, LWW, rücknehmbar).
  e({ typ: "AbschnittslageGemeldet", form: "b", schema: S.AbschnittslageGemeldet, nutzlastVersion: 1,
      entitaet: "abschnittslage", idFeld: "lageId", klasse: "ADDITIV", ohneUndo: true }),
  e({ typ: "AbschnittslageGeaendert", form: "a", schema: S.AbschnittslageGeaendert, nutzlastVersion: 1,
      entitaet: "abschnittslage", idFeld: "lageId", feld: ausNutzlast("feld"), klasse: "LWW_FELD" }),
  e({ typ: "PegelstandGemessen", form: "b", schema: S.PegelstandGemessen, nutzlastVersion: 1,
      entitaet: "pegelmessung", idFeld: "messungId", klasse: "ADDITIV", ohneUndo: true }),
  e({ typ: "PegelstandGeaendert", form: "a", schema: S.PegelstandGeaendert, nutzlastVersion: 1,
      entitaet: "pegelmessung", idFeld: "messungId", feld: ausNutzlast("feld"), klasse: "LWW_FELD" }),
  e({ typ: "DeichschadenGemeldet", form: "b", schema: S.DeichschadenGemeldet, nutzlastVersion: 1,
      entitaet: "deichschaden", idFeld: "schadenId", klasse: "ADDITIV", ohneUndo: true }),
  e({ typ: "DeichschadenGeaendert", form: "a", schema: S.DeichschadenGeaendert, nutzlastVersion: 1,
      entitaet: "deichschaden", idFeld: "schadenId", feld: ausNutzlast("feld"), klasse: "LWW_FELD" }),
  e({ typ: "PatientErfasst", form: "b", schema: S.PatientErfasst, nutzlastVersion: 1,
      entitaet: "patient", idFeld: "patientId", klasse: "ADDITIV", ohneUndo: true }),
  e({ typ: "PatientGeaendert", form: "a", schema: S.PatientGeaendert, nutzlastVersion: 1,
      entitaet: "patient", idFeld: "patientId", feld: ausNutzlast("feld"), klasse: "LWW_FELD" }),
  e({ typ: "AmtshilfeBeantragt", form: "b", schema: S.AmtshilfeBeantragt, nutzlastVersion: 1,
      entitaet: "amtshilfe", idFeld: "antragId", klasse: "ADDITIV", ohneUndo: true }),
  e({ typ: "AmtshilfeGeaendert", form: "a", schema: S.AmtshilfeGeaendert, nutzlastVersion: 1,
      entitaet: "amtshilfe", idFeld: "antragId", feld: ausNutzlast("feld"), klasse: "LWW_FELD" }),
  e({ typ: "MaterialAngefordert", form: "b", schema: S.MaterialAngefordert, nutzlastVersion: 1,
      entitaet: "material", idFeld: "materialId", klasse: "ADDITIV", ohneUndo: true }),
  e({ typ: "MaterialGeaendert", form: "a", schema: S.MaterialGeaendert, nutzlastVersion: 1,
      entitaet: "material", idFeld: "materialId", feld: ausNutzlast("feld"), klasse: "LWW_FELD" }),
  e({ typ: "PressemitteilungVerfasst", form: "b", schema: S.PressemitteilungVerfasst, nutzlastVersion: 1,
      entitaet: "pressemitteilung", idFeld: "mitteilungId", klasse: "ADDITIV", ohneUndo: true }),
  e({ typ: "PressemitteilungGeaendert", form: "a", schema: S.PressemitteilungGeaendert, nutzlastVersion: 1,
      entitaet: "pressemitteilung", idFeld: "mitteilungId", feld: ausNutzlast("feld"), klasse: "LWW_FELD" }),
  e({ typ: "StoerungGemeldet", form: "b", schema: S.StoerungGemeldet, nutzlastVersion: 1,
      entitaet: "stoerung", idFeld: "stoerungId", klasse: "ADDITIV", ohneUndo: true }),
  e({ typ: "StoerungGeaendert", form: "a", schema: S.StoerungGeaendert, nutzlastVersion: 1,
      entitaet: "stoerung", idFeld: "stoerungId", feld: ausNutzlast("feld"), klasse: "LWW_FELD" }),
  // Eigene Spalten (KONZEPT-S1-AUSBAU.md §5): Entfernen blendet aus, die Werte
  // bleiben an der Einheit unter `spaltenwerte/<spalteId>`.
  e({ typ: "SpalteAngelegt", form: "b", schema: S.SpalteAngelegt, nutzlastVersion: 1,
      entitaet: "spalte", idFeld: "spalteId", klasse: "ADDITIV", gegenereignis: "SpalteEntfernt" }),
  e({ typ: "SpalteGeaendert", form: "a", schema: S.SpalteGeaendert, nutzlastVersion: 1,
      entitaet: "spalte", idFeld: "spalteId", feld: ausNutzlast("feld"), klasse: "LWW_FELD" }),
  e({ typ: "SpalteEntfernt", form: "a", schema: S.SpalteEntfernt, nutzlastVersion: 1,
      entitaet: "spalte", idFeld: "spalteId", feld: fest("entfernt"), festerWert: true,
      klasse: "LWW_FELD", gegenereignis: "SpalteWiederhergestellt" }),
  e({ typ: "SpalteWiederhergestellt", form: "a", schema: S.SpalteWiederhergestellt, nutzlastVersion: 1,
      entitaet: "spalte", idFeld: "spalteId", feld: fest("entfernt"), festerWert: false,
      klasse: "LWW_FELD", gegenereignis: "SpalteEntfernt" }),
  e({ typ: "SpaltenwertGesetzt", form: "a", schema: S.SpaltenwertGesetzt, nutzlastVersion: 1,
      entitaet: "einheit", idFeld: "einheitId", feld: ausNutzlast("spalteId", "spaltenwerte"),
      klasse: "LWW_FELD" }),
];

/**
 * `KorrekturVon` steht **nicht** in der Tabelle.
 *
 * Es wirkt wie ein Ereignis seines `zielTyp` (§5.9.2) und hat deshalb keine
 * eigene Zeile mit Form, Feldpfad und Klasse — die stehen beim Ziel. Sein
 * Schema und seine `grund`-Pflicht stehen hier, damit die Pruefung sie findet.
 */
export const KORREKTUR_VON = e({
  typ: "KorrekturVon",
  form: "a",
  schema: S.KorrekturVon,
  nutzlastVersion: 1,
  entitaet: "einsatz",
  idFeld: "korrigiertesEreignisId",
  klasse: "REGEL",
  grundPflicht: true,
  ohneUndo: true,
});

/** Der Katalog nach `typ`, wie der Fold ihn nachschlaegt. */
export const KATALOG: ReadonlyMap<string, Katalogeintrag> = new Map(
  [...KATALOG_EINTRAEGE, KORREKTUR_VON].map((eintrag) => [eintrag.typ, eintrag]),
);

/** `true`, wenn dieser Client die Art kennt (§3.7 Regel 1). */
export function istBekannterTyp(typ: string): boolean {
  return KATALOG.has(typ);
}

/** Die dreizehn Anlagearten aus §3.11 — jede legt eine Entitaet an. */
export const ANLAGEARTEN: readonly string[] = KATALOG_EINTRAEGE.filter(
  (eintrag) => eintrag.form === "b" && eintrag.entitaet !== "archivierungen",
)
  .map((eintrag) => eintrag.typ)
  .concat("EinheitAufgeteilt")
  .sort();

/** Die neun Arten mit Pflicht-`grund` (§2.4). */
export const GRUND_PFLICHT: readonly string[] = [...KATALOG_EINTRAEGE, KORREKTUR_VON]
  .filter((eintrag) => eintrag.grundPflicht === true)
  .map((eintrag) => eintrag.typ)
  .sort();

/**
 * Die `grund`-Pflicht aus §2.4 — **eine** Stelle fuer beide Seiten.
 *
 * Der Fold braucht sie beim Lesen: Ein Ereignis, das sie verletzt, faellt
 * nach §3.7 Regel 4 unter `unbekannt` und wirkt nicht. Der Schreiber braucht
 * dieselbe Regel, und zwar **vorher** — sonst nimmt er einen Bedienschritt
 * an, schreibt ihn in ein append-only-Protokoll und wirft ihn beim naechsten
 * Falten weg. Der Bediener saehe „geschrieben" und keine Wirkung.
 *
 * Die eine Ausnahme haengt am Wert des Rahmenfeldes `neu` und nicht allein an
 * der Art: `EebMeldungAbgelehnt` mit `neu = false` ist die **Ruecknahme** der
 * Ablehnung, und fuer sie ist der Grund frei (§5.8.1). Im Nutzlastschema ist
 * das nicht ausdrueckbar, deshalb steht es hier.
 */
export function grundPasst(
  eintrag: Katalogeintrag,
  ereignis: { readonly grund?: string; readonly neu?: unknown },
): boolean {
  if (eintrag.grundPflicht !== true) return true;
  if (eintrag.typ === "EebMeldungAbgelehnt" && ereignis.neu === false) return true;
  return typeof ereignis.grund === "string" && ereignis.grund.length > 0;
}
