/**
 * Die Bedienschritte der Einheitentabelle als reine Funktionen (M3.2).
 *
 * **Das Gegenstück zu den Projektionen.** Jene leiten aus dem Zustand ab, was
 * die Ansicht zeigt; diese leiten aus einer Handlung ab, welches Ereignis
 * geschrieben wird. Beides sind Regeln aus §5.4, und beides gehört aus
 * demselben Grund nicht in eine `.tsx`: Eine Regel, die zwischen JSX steht,
 * ist nur über das DOM prüfbar — und dann prüft man die Darstellung mit.
 *
 * Sie liegen hier und nicht in `@s1/domaene`, weil sie den {@link Entwurf} des
 * IPC-Kontrakts bauen und damit zur Schale gehören. Und sie liegen **beim
 * Kontrakt** und nicht beim Renderer, obwohl sie von Masken gerufen werden:
 * Die Szenarientests fahren dieselben Entwürfe gegen den Aktendienst, und der
 * gehört zum Main-Projekt. Läge das Modul beim Renderer, hätte ein Test
 * entweder die Ringgrenze zu brechen oder eine zweite Bauweise zu erfinden —
 * und die zweite ist immer die ältere (02-ZIELBILD.md, „Vier Ringe“). Was sie **nicht** tun: Id,
 * HLC, Akteur und Wanduhr setzen. Die gehören dem Schreiber
 * (KONZEPT-SPEICHER.md §2.4); ein Renderer, der eine HLC vergäbe, hätte eine
 * Uhr und damit Fachzustand.
 *
 * **Jeder setzende Schritt trägt seinen `vorher`-Wert** (§2.2a, Auflage 6).
 * Er kommt aus der Zelle, die dieses Fenster gerade zeigt — „was ich gesehen
 * habe", nicht „was gilt“. Genau diese Unterscheidung macht den
 * Konflikthinweis erst möglich.
 */

import type { EinheitVorlage, Organisation, Spalte, Spaltenart, Spaltenwert, Staerke, Stammdatenfeld, Tabellenzeile } from "@s1/domaene";
import { anzeigezoneWandzeit, projektion, zeitpunktAusWandzeit } from "@s1/domaene";

import { STATUS_VORBELEGUNG, einheitsanlage } from "./einheitsanlage.js";
import type { Entwurf } from "./index.js";
import { spaltenwertAus, spaltenwertSetzen } from "./spaltenschritte.js";

// Der Vorbelegungsstatus gehört der Anlage; Aufteilen setzt ihn ebenfalls.
export { STATUS_VORBELEGUNG };

/**
 * Baut den Entwurf einer Inline-Änderung.
 *
 * Die Zuordnung Spalte → Ereignisart steht in der Spaltentabelle von Ring 2
 * (`projektion/tabelle.ts`); hier wird sie nur ausgeführt. Eine
 * Fallunterscheidung über Spaltennamen an dieser Stelle wäre dieselbe Tabelle
 * ein zweites Mal — und die zweite veraltet.
 */
export function inlineEntwurf(
  spalte: Spalte,
  einheitId: string,
  vorher: unknown,
  neu: unknown,
  grund?: string,
): Entwurf | undefined {
  const weg = spalte.schreibt;
  if (weg === undefined) return undefined;
  const rahmen = { vorher, neu, ...(grund === undefined ? {} : { grund }) };
  switch (weg.art) {
    case "stammdaten":
      return { typ: "EinheitStammdatenGeaendert", nutzlast: { einheitId, feld: weg.feld }, ...rahmen };
    case "zeitpunkt":
      return { typ: "ZeitpunktGesetzt", nutzlast: { einheitId, feld: weg.feld }, ...rahmen };
    case "logistik":
      return { typ: "LogistikGesetzt", nutzlast: { einheitId, feld: weg.feld }, ...rahmen };
    case "festeArt":
      return { typ: weg.typ, nutzlast: { einheitId }, ...rahmen };
    case "spaltenwert":
      return spaltenwertSetzen(einheitId, weg.spalteId, { vorher: vorher as Spaltenwert, neu: neu as Spaltenwert });
  }
}

/**
 * Wandelt die Eingabe eines Feldes in den Wert, den das Ereignis trägt.
 *
 * Eine leere Eingabe wird **`null`** und nicht `""` oder `undefined`: §3.2
 * unterscheidet „nie gesetzt“ (das Feld fehlt) von „ausdrücklich als leer
 * gesetzt" (`null`). Wer ein Feld leert, meint das zweite — und ein `""`
 * stünde im Zustand als gesetzter leerer Text und im Ausdruck als leere
 * Zelle, die von einer nie gefüllten nicht zu unterscheiden wäre.
 */
export function eingabeAlsWert(spalte: Spalte, eingabe: string): unknown {
  const geputzt = eingabe.trim();
  if (geputzt === "") return null;
  if (spalte.schreibt?.art === "spaltenwert") return eigenerWert(spalte.schreibt.spaltenart, geputzt);
  if (spalte.art === "zahl") {
    const zahl = Number.parseInt(geputzt, 10);
    return Number.isNaN(zahl) ? null : zahl;
  }
  // Die Stärkezelle zeigt „0/1/8“, das Ereignis trägt das Tripel (§5.4).
  // Vorher ging der Text als `neu` ins Protokoll, und jede Summe darüber
  // wurde NaN — an allen Arbeitsplätzen, ohne Hinweis.
  if (spalte.art === "staerke") return staerkeAusEingabe(geputzt) ?? UNGUELTIGE_EINGABE;
  if (spalte.art === "zeitpunkt") return zeitpunktAusEingabe(geputzt) ?? UNGUELTIGE_EINGABE;
  return geputzt;
}

/** Der Wert einer eigenen Spalte: Zahlen auch mit Komma, Zeiten wie in jedem Zeitfeld (S1-Ausbau §5). */
function eigenerWert(art: Spaltenart, eingabe: string): unknown {
  const text = art === "ZEITPUNKT" ? zeitpunktAusEingabe(eingabe) : eingabe;
  const wert = text === undefined ? undefined : spaltenwertAus(art, text);
  return wert === undefined ? UNGUELTIGE_EINGABE : wert;
}

/**
 * Der Wert, den {@link eingabeAlsWert} für eine Eingabe liefert, die kein
 * Ereignis tragen darf. Die Tabelle schreibt dann nichts und nennt die Regel.
 */
export const UNGUELTIGE_EINGABE: unique symbol = Symbol("ungültige Eingabe");

/**
 * „Fü/UFü/He“ oder „Fü/UFü/He/Gesamt“ als Tripel; die Gesamtzahl der Excel
 * wird mitgelesen, aber nicht geglaubt — sie ist dort eine Formel.
 */
export function staerkeAusEingabe(eingabe: string): Staerke | undefined {
  const teile = eingabe.trim().split("/").map((teil) => teil.trim());
  if (teile.length !== 3 && teile.length !== 4) return undefined;
  if (!teile.every((teil) => /^\d{1,3}$/.test(teil))) return undefined;
  const [fuehrer, unterfuehrer, mannschaft] = teile.map((teil) => Number.parseInt(teil, 10));
  return { fuehrer: fuehrer ?? 0, unterfuehrer: unterfuehrer ?? 0, mannschaft: mannschaft ?? 0 };
}

/**
 * Eine Zeitangabe, wie die Führungsstelle sie schreibt, als ISO-Zeitpunkt:
 * „29.10.2026 14:30“, „29.10. 14:30“ (dieses Jahr), „14:30“ (heute) oder ein
 * ISO-Zeitpunkt. Gelesen in der **Anzeigezone Europe/Berlin**, nicht in der
 * Ortszeit des Rechners: Sonst las ein Notebook auf UTC „10:45“ als 10:45 UTC,
 * und Vordruck und Bildschirm zeigten 11:45 (Audits Nachrichten FM P2-1,
 * LdF P2-4). Was nicht lesbar ist, ist undefined.
 */
export function zeitpunktAusEingabe(eingabe: string, jetzt: Date = new Date()): string | undefined {
  const text = eingabe.trim();
  if (text === "") return undefined;
  const iso = /^\d{4}-\d{2}-\d{2}T/.test(text) ? new Date(text) : undefined;
  if (iso !== undefined) return Number.isNaN(iso.getTime()) ? undefined : iso.toISOString();
  const heute = anzeigezoneWandzeit(jetzt);
  if (heute === undefined) return undefined;
  const voll = /^(\d{1,2})\.(\d{1,2})\.(\d{4})[ T]+(\d{1,2}):(\d{2})$/.exec(text);
  const kurz = /^(\d{1,2})\.(\d{1,2})\.[ T]*(\d{1,2}):(\d{2})$/.exec(text);
  const nurZeit = /^(\d{1,2}):(\d{2})$/.exec(text);
  const zahlen = (treffer: RegExpExecArray): number[] => treffer.slice(1).map(Number);
  if (voll !== null) {
    const [tag, monat, jahr, stunde, minute] = zahlen(voll) as [number, number, number, number, number];
    return zeitpunktAusWandzeit({ jahr, monat, tag, stunde, minute });
  }
  if (kurz !== null) {
    const [tag, monat, stunde, minute] = zahlen(kurz) as [number, number, number, number];
    return zeitpunktAusWandzeit({ jahr: heute.jahr, monat, tag, stunde, minute });
  }
  if (nurZeit !== null) {
    const [stunde, minute] = zahlen(nurZeit) as [number, number];
    return zeitpunktAusWandzeit({ jahr: heute.jahr, monat: heute.monat, tag: heute.tag, stunde, minute });
  }
  return undefined;
}

/**
 * Die Funkzeit „0630“ (heute) oder „280630“ (Tag des laufenden Monats), sonst
 * wie {@link zeitpunktAusEingabe} — in der Anzeigezone Europe/Berlin (FM P2-1).
 *
 * Für `renderer/funkzeit.ts`: Dort stand dieselbe Regel in der Ortszeit des
 * Browsers; der Renderer reicht seine Funkzeit hierher weiter, damit Lesen und
 * Anzeigen (Datum-Zeit-Gruppe) dieselbe Zone haben.
 */
export function funkzeitInAnzeigezone(eingabe: string, jetzt: Date = new Date()): string | undefined {
  const text = eingabe.trim();
  if (!/^\d{4}$/.test(text) && !/^\d{6}$/.test(text)) return zeitpunktAusEingabe(text, jetzt);
  const heute = anzeigezoneWandzeit(jetzt);
  if (heute === undefined) return undefined;
  const tag = text.length === 6 ? Number.parseInt(text.slice(0, 2), 10) : heute.tag;
  const stunde = Number.parseInt(text.slice(-4, -2), 10);
  const minute = Number.parseInt(text.slice(-2), 10);
  return zeitpunktAusWandzeit({ jahr: heute.jahr, monat: heute.monat, tag, stunde, minute });
}

/** Die Obergrenze einer Teilstärke in einer Maske — ein Zahlendreher wie 80 statt 8 bleibt drin, 800 nicht. */
export const STAERKE_OBERGRENZE = 999;

/**
 * Ob eine Eingabe in ein Stärkefeld der Masken gilt: leer (heißt null) oder
 * eine ganze Zahl von null bis {@link STAERKE_OBERGRENZE}.
 *
 * Vorher wurde alles Ungültige still zu null — „8a“, „-3“, „1e9“ —, und die
 * Maske schrieb, was niemand eingegeben hatte. Die Excel verweigert eine
 * solche Zelle mit einer Meldung; das soll die Maske auch.
 */
export function istStaerkeEingabe(eingabe: string): boolean {
  const geputzt = eingabe.trim();
  if (geputzt === "") return true;
  if (!/^\d{1,3}$/.test(geputzt)) return false;
  return Number.parseInt(geputzt, 10) <= STAERKE_OBERGRENZE;
}

export interface AnlageAusVorlage {
  readonly einheitId: string;
  readonly abschnittId: string;
  readonly vorlage: EinheitVorlage;
  readonly reihenfolge: number;
  /** Abweichende Stärke; ohne sie gilt die Soll-Stärke der Vorlage. */
  readonly staerke?: Staerke;
  readonly herkunft?: string;
  /**
   * Abweichende Organisation; ohne sie gilt die der Vorlage. Die KatS-Vorlagen
   * haben mehrere mögliche Träger, und die Vorlage kennt nur die Vorbelegung.
   */
  readonly organisation?: Organisation;
  /** Eigene Bezeichnung („FGr N Musterstadt“); ohne sie gilt die der Vorlage. */
  readonly bezeichnung?: string;
}

/**
 * Eine Einheit aus einer Vorlage anlegen.
 *
 * **Die Soll-Stärke wird übernommen, nicht erfunden.** Fehlt sie der Vorlage
 * (`sollStaerke` ist optional, weil die Quelle nicht immer eine hergibt),
 * steht 0/0/0 da — und nicht ein geschätzter Wert. Eine Zahl, die niemand
 * gemeldet hat, ist in einer Stärkeübersicht der gefährlichere Fehler.
 *
 * Gebaut wird der Entwurf von {@link einheitsanlage}, derselben Funktion wie
 * für die freie Zeile ohne Vorlage. `vorlageId` bleibt an der Einheit stehen,
 * damit später nachvollziehbar ist, woher die Soll-Werte kamen (ZDM §3.2).
 */
export function anlageAusVorlage(auftrag: AnlageAusVorlage): Entwurf {
  return einheitsanlage({
    einheitId: auftrag.einheitId,
    abschnittId: auftrag.abschnittId,
    bezeichnung: auftrag.bezeichnung ?? auftrag.vorlage.bezeichnung,
    organisation: auftrag.organisation ?? auftrag.vorlage.organisation,
    ebene: auftrag.vorlage.ebene,
    staerke: auftrag.staerke ?? auftrag.vorlage.sollStaerke ?? { fuehrer: 0, unterfuehrer: 0, mannschaft: 0 },
    reihenfolge: auftrag.reihenfolge,
    ...(auftrag.herkunft === undefined ? {} : { herkunft: auftrag.herkunft }),
    vorlageId: auftrag.vorlage.id,
  });
}

/**
 * Eine Einheit verschieben.
 *
 * §5.3.2 Punkt 2: Die Verschiebung wird gefaltet, auch wenn der Zielabschnitt
 * inzwischen aufgelöst ist — die Wirkung ist dann der Weiterlauf ins Ziel der
 * Auflösung. Die Maske prüft das deshalb **nicht** nach: Eine Prüfung, die der
 * Fold ohnehin anders entscheidet, wäre eine zweite Regel.
 */
export function verschiebung(einheitId: string, vonAbschnittId: string, nachAbschnittId: string): Entwurf {
  return {
    typ: "EinheitVerschoben",
    nutzlast: { einheitId },
    vorher: vonAbschnittId,
    neu: nachAbschnittId,
  };
}

export interface Aufteilung {
  readonly quelle: Tabellenzeile;
  readonly neueEinheitId: string;
  readonly bezeichnung: string;
  readonly abgeteilteStaerke: Staerke;
  readonly abschnittId: string;
  readonly reihenfolge: number;
  readonly organisation: string;
  readonly ebene: string;
  /** Fahrzeuge und Personen, die mitwandern (§5.9.2, letzter Absatz). */
  readonly fahrzeugIds?: readonly string[];
  readonly personIds?: readonly string[];
}

/**
 * Eine Einheit aufteilen.
 *
 * **Die Wirkung ist relativ** (§5.4.2, Auflage 10): `abgeteilteStaerke` wird
 * der Quelle abgezogen, und der Abzug steht an der **neuen** Einheit, nicht
 * als absolute Neuberechnung an der Quelle. Zwei nebenläufige Aufteilungen
 * derselben Quelle ergeben so beide ihren Abzug; eine absolute Angabe ließe
 * die zweite die erste überschreiben, und zwölf Helfer verschwänden.
 *
 * `gesehen` ist die Quellstärke, die dieser Bediener beim Aufteilen vor sich
 * hatte. Sie ist der `vorher`-Wert dieses Vorgangs (§5.4.3) — ohne sie könnte
 * der Fold `vorgangSummeWeichtAb` nicht bilden.
 *
 * Die Fahrzeuge und Personen wandern **in demselben Vorgang** mit: §5.9.2
 * hält fest, dass sonst alles, was auf die Quelle zeigt, weiter dorthin zeigt.
 */
export function aufteilung(auftrag: Aufteilung): Entwurf {
  return {
    typ: "EinheitAufgeteilt",
    nutzlast: {
      quellEinheitId: auftrag.quelle.einheitId,
      neueEinheitId: auftrag.neueEinheitId,
      neueEinheit: {
        abschnittId: auftrag.abschnittId,
        bezeichnung: auftrag.bezeichnung,
        organisation: auftrag.organisation,
        hierarchie: [],
        ebene: auftrag.ebene,
        staerke: auftrag.abgeteilteStaerke,
        personalErfassung: "NUR_STAERKE",
        status: STATUS_VORBELEGUNG,
        reihenfolge: auftrag.reihenfolge,
        istFuehrungDesAbschnitts: false,
        // Aus einer Teileinheit abgeteilt heißt weiter im selben Zug (S1-Ausbau §3);
        // zählt der Zug selbst, zählten die Köpfe sonst ein zweites Mal.
        ...(auftrag.quelle.uebergeordnet === undefined ? {} : { uebergeordneteEinheitId: auftrag.quelle.uebergeordnet.id }),
      },
      abgeteilteStaerke: auftrag.abgeteilteStaerke,
      // Die gemeldete Stärke: Zählt die Einheit beim Zug, ist die wirksame null.
      gesehen: projektion.gemeldeteStaerkeDerZeile(auftrag.quelle),
      uebernommeneFahrzeuge: (auftrag.fahrzeugIds ?? []).map((fahrzeugId) => ({
        fahrzeugId,
        gesehenEinheitId: auftrag.quelle.einheitId,
      })),
      uebernommenePersonen: (auftrag.personIds ?? []).map((personId) => ({
        personId,
        gesehenEinheitId: auftrag.quelle.einheitId,
      })),
    },
  };
}

/**
 * Einheiten zusammenführen.
 *
 * Je Quelle die Stärke, die der Bediener sah (§5.4.3) — dieselbe Begründung
 * wie beim Aufteilen: Die Wirkung ist additiv am Ziel und einmalig je Quelle,
 * und der gesehene Wert ist das, woran der Fold eine Abweichung erkennt.
 *
 * **Der Weg zurück gibt die Quelle nicht wieder her** (§5.9.2): Wer eine
 * Zusammenführung rückgängig macht, teilt aus dem Ziel eine Einheit mit
 * **neuer** Id ab. Das ist keine Eigenheit dieser Funktion, sondern der Grund,
 * aus dem die Maske vor dem Zusammenführen fragt.
 */
export function zusammenfuehrung(zielEinheitId: string, quellen: readonly Tabellenzeile[]): Entwurf {
  return {
    typ: "EinheitZusammengefuehrt",
    nutzlast: {
      zielEinheitId,
      quellen: quellen.map((zeile) => ({ einheitId: zeile.einheitId, gesehen: projektion.gemeldeteStaerkeDerZeile(zeile) })),
    },
  };
}

/**
 * Eine Einheit entfernen.
 *
 * §2.4 macht den Grund zur Pflicht, und §5.4.5 sagt, warum: Entfernen ist
 * kein Löschen. Die Einheit bleibt im Zustand, fällt aber aus allen Summen —
 * wer das später liest, muss erfahren, warum eine gemeldete Kraft nicht mehr
 * zählt.
 */
export function entfernung(einheitId: string, grund: string): Entwurf {
  return {
    typ: "EinheitEntfernt",
    nutzlast: { einheitId },
    vorher: null,
    neu: true,
    grund,
  };
}

/**
 * Eine entfernte Einheit zurückholen — das Gegenereignis zu {@link entfernung}.
 * Der Bogenimport nutzt es, wenn eine früher gelöschte Einheit erneut kommt.
 */
export function einheitWiederhergestellt(einheitId: string): Entwurf {
  return {
    typ: "EinheitWiederhergestellt",
    nutzlast: { einheitId },
    vorher: true,
    neu: false,
  };
}

/**
 * Die vier Kostenparameter des Einsatzes (M5.2).
 *
 * Sie stehen in der Anlage `EinsatzAngelegt.kosten` und belegen die Pfade
 * `einsatz/kosten/<feld>` (§5.2). Waeren sie Konstanten im Code, haette der
 * Zustand einen Anfangswert ohne Ereignisquelle, und `vorher` der ersten
 * Aenderung passte auf nichts — deshalb traegt schon die Anlage sie mit.
 *
 * `einsatzId` gehoert in die Nutzlast, obwohl es je Akte nur einen Einsatz
 * gibt: Der Rahmen benennt den Bezug, und ein Ereignis ohne ihn waere in einer
 * zusammengefuehrten Akte nicht mehr zuzuordnen (§2.2).
 */
export const KOSTENFELDER = [
  "psaKostenProSatz",
  "vdaProTag",
  "ukVerpflegungProTag",
  "geplanteEinsatztage",
] as const;

export type Kostenfeld = (typeof KOSTENFELDER)[number];

export function kostenParameter(
  einsatzId: string,
  feld: Kostenfeld,
  vorher: number,
  neu: number,
): Entwurf {
  return { typ: "KostenParameterGeaendert", nutzlast: { einsatzId, feld }, vorher, neu };
}

/**
 * Eine Angabe des Blattes „Stammdaten“ (§5.2): ein Feld je Ereignis.
 *
 * Ein Feld und nicht die ganze Maske in einem Ereignis, weil der Fold je
 * Feldpfad entscheidet (§2.3): Ändern zwei Arbeitsplätze gleichzeitig den
 * Ort und den FüSt-Namen, gelten beide — ein Sammelereignis überschriebe
 * das eine mit dem gesehenen Altwert des anderen. Ein geleertes freies Feld
 * trägt `null` (§3.2).
 */
export function stammdatenAenderung(
  einsatzId: string,
  feld: Stammdatenfeld,
  vorher: string | null,
  neu: string | null,
): Entwurf {
  return { typ: "EinsatzStammdatenGeaendert", nutzlast: { einsatzId, feld }, vorher, neu };
}

// ---------------------------------------------------------------------------
// Der Abschluss des Einsatzes (§5.2)
// ---------------------------------------------------------------------------

/**
 * Den Einsatz beenden — die Excel schließt hier mit „Speichern mit
 * Einsatzname und Datum" ab.
 *
 * `vorher` ist das Ende, das dieses Fenster sah (`null`: keines, §2.2a);
 * `neu` der Zeitpunkt des Endes, und das ist zugleich die fachliche Zeit der
 * Zeile im Tagebuch (§2.5). Die Nutzlast kennt keine Bemerkung — sie reist
 * als `grund` im Rahmen und steht im Tagebuch neben dem Satz.
 */
export function einsatzBeendet(
  einsatzId: string,
  vorher: string | null,
  zeitpunkt: string,
  bemerkung?: string,
): Entwurf {
  const grund = bemerkung?.trim() ?? "";
  return {
    typ: "EinsatzBeendet",
    nutzlast: { einsatzId },
    vorher,
    neu: zeitpunkt,
    ...(grund === "" ? {} : { grund }),
  };
}

/** Wiedereröffnen setzt das Ende auf `null` — der feste Wert des Katalogs (§2.2). */
export function einsatzWiedereroeffnet(einsatzId: string, vorher: string | null): Entwurf {
  return { typ: "EinsatzWiedereroeffnet", nutzlast: { einsatzId }, vorher, neu: null };
}

// ---------------------------------------------------------------------------
// Anforderungen (M5.3)
// ---------------------------------------------------------------------------

/** Die Anlage einer Anforderung — Form (b): die Nutzlast **ist** die Anlage (§2.2). */
export interface Anforderungsanlage {
  readonly anforderungId: string;
  readonly kennung?: string;
  readonly abzuloesendeEinheitId?: string;
  readonly vorgeseheneEinheitText?: string;
  readonly vorgesehenerAuftrag?: string;
  readonly angefordertAm: string;
  readonly bemerkung?: string;
}

export function anforderungAnlegen(anlage: Anforderungsanlage): Entwurf {
  // Ohne `vorher` und ohne `neu`: Eine Anlage hat keinen Vorher-Wert, und
  // §2.2a prueft an ihr nichts.
  return { typ: "AnforderungAngelegt", nutzlast: { ...anlage } };
}

/** Die Felder, die `AnforderungGeaendert` kennt (§5.6). */
export const ANFORDERUNGSFELDER = [
  "kennung",
  "abzuloesendeEinheitId",
  "vorgeseheneEinheitText",
  "vorgesehenerAuftrag",
  "bemerkung",
  "angefordertAm",
] as const;

export type Anforderungsfeld = (typeof ANFORDERUNGSFELDER)[number];

export function anforderungGeaendert(
  anforderungId: string,
  feld: Anforderungsfeld,
  vorher: unknown,
  neu: unknown,
): Entwurf {
  return { typ: "AnforderungGeaendert", nutzlast: { anforderungId, feld }, vorher, neu };
}

/**
 * Die Zusage (§5.6.2).
 *
 * Der Wert traegt `zugesagtFuer` — genau diesen Schluessel plausibilisiert der
 * Fold als Planzeit (§2.5). `zustand.ts` beschreibt das Feld abweichend; die
 * Fassung des Folds gilt, weil an ihr Verhalten haengt.
 */
export function abloesungZugesagt(
  anforderungId: string,
  zugesagtFuer: string,
  zugesagtVon: string,
): Entwurf {
  return {
    typ: "AbloesungZugesagt",
    nutzlast: { anforderungId },
    vorher: null,
    neu: { zugesagtFuer, zugesagtVon },
  };
}

/**
 * „Eingetroffen“ (§5.6.2). Mit `abloesendeEinheitId` trägt der Wert die
 * Einheit, die aus der Anforderung angelegt wurde (`zErledigung`) — die
 * Spalte „Ablösung durch“ der Einheitentabelle liest sie dort.
 */
export function anforderungErledigt(
  anforderungId: string,
  erledigtAm: string,
  abloesendeEinheitId?: string,
): Entwurf {
  return {
    typ: "AnforderungErledigt",
    nutzlast: { anforderungId },
    vorher: null,
    neu: abloesendeEinheitId === undefined ? { erledigtAm } : { erledigtAm, abloesendeEinheitId },
  };
}

/** Das Storno — §2.4 macht den Grund hier zur Pflicht. */
export function anforderungStorniert(anforderungId: string, grund: string): Entwurf {
  return {
    typ: "AnforderungStorniert",
    nutzlast: { anforderungId },
    vorher: false,
    neu: true,
    grund,
  };
}

/**
 * Die drei Ruecknahmen (§5.6.2).
 *
 * Sie sind **keine** Undo-Ereignisse: Undo nimmt das juengste eigene Ereignis
 * zurueck (U1), eine Ruecknahme hier setzt ein bestimmtes Feld auf `null` und
 * darf jederzeit kommen — auch fuer ein fremdes Ereignis, auch spaeter. Ohne
 * sie waere ein Rueckschritt nur durch Ausschluss des Originals aus der
 * Ereignismenge darstellbar, und genau das schliesst U1 aus.
 */
export const RUECKNAHMEN = {
  zusage: "ZusageZurueckgenommen",
  erledigung: "ErledigungZurueckgenommen",
  storno: "StornoZurueckgenommen",
} as const;

export function ruecknahme(
  anforderungId: string,
  was: keyof typeof RUECKNAHMEN,
  grund?: string,
): Entwurf {
  return {
    typ: RUECKNAHMEN[was],
    nutzlast: { anforderungId },
    neu: null,
    ...(grund === undefined ? {} : { grund }),
  };
}

// ---------------------------------------------------------------------------
// Dienstposten und Schichtplan (M5.4)
// ---------------------------------------------------------------------------

/** Die Anlage eines Dienstpostens — Form (b), §5.7. */
export interface Dienstpostenanlage {
  readonly dienstpostenId: string;
  readonly teileinheit: string;
  readonly funktion: string;
  readonly schicht: string;
  readonly reihenfolge: number;
}

export function dienstpostenAnlegen(anlage: Dienstpostenanlage): Entwurf {
  return { typ: "DienstpostenAngelegt", nutzlast: { ...anlage } };
}

export const DIENSTPOSTENFELDER = ["teileinheit", "funktion", "schicht", "reihenfolge"] as const;
export type Dienstpostenfeld = (typeof DIENSTPOSTENFELDER)[number];

export function dienstpostenGeaendert(
  dienstpostenId: string,
  feld: Dienstpostenfeld,
  vorher: unknown,
  neu: unknown,
): Entwurf {
  // `feld` steht in der **Nutzlast**: Der Katalog liest es mit
  // `ausNutzlast("feld")`, und der Rahmen kennt kein solches Feld (§2.2).
  return { typ: "DienstpostenGeaendert", nutzlast: { dienstpostenId, feld }, vorher, neu };
}

/**
 * Die Besetzung eines Dienstpostens (§5.7).
 *
 * Die Vorlage traegt sie als „1" in der Rollenspalte
 * (`excel-domaenenmodell.md` §5); hier steht der **Name**. Das ist mehr und
 * nicht weniger: Die Rolle folgt der Funktion des Postens, gezaehlt wird
 * ueber K17, und wer den Posten besetzt, steht damit auch im Tagebuch.
 *
 * Ein leerer Name raeumt den Posten: Der Wert wird `null`, das Feld bleibt
 * stehen (§3.2), und K17 zaehlt ihn nicht mehr.
 */
export function dienstpostenBesetzt(
  dienstpostenId: string,
  vorher: string | null,
  besetzung: string,
): Entwurf {
  return {
    typ: "DienstpostenBesetzt",
    nutzlast: { dienstpostenId },
    vorher,
    neu: besetzung.trim() === "" ? null : besetzung.trim(),
  };
}

/** §5.4.5 sinngemaess: Entfernen ist kein Loeschen. */
export function dienstpostenEntfernt(dienstpostenId: string, grund: string): Entwurf {
  return {
    typ: "DienstpostenEntfernt",
    nutzlast: { dienstpostenId },
    vorher: false,
    neu: true,
    grund,
  };
}

export function dienstpostenWiederhergestellt(dienstpostenId: string): Entwurf {
  return {
    typ: "DienstpostenWiederhergestellt",
    nutzlast: { dienstpostenId },
    vorher: true,
    neu: false,
  };
}

/**
 * Eine Zelle des Schichtplans (§5.7).
 *
 * Der Schluessel ist das **Paar** (`dienstpostenId`, `datum`): Zwei Clients,
 * die denselben Tag desselben Postens beschreiben, meinen dieselbe Zelle des
 * FueSt-Blatts. Mit zwei Entitaets-Ids haetten sie zwei Eintraege fuer eine
 * Zelle.
 *
 * `datum` ist **keine** fachliche Zeit, sondern Schluesselbestandteil — es
 * wird deshalb nicht plausibilisiert (§2.5). Ein Dienstplan fuer uebermorgen
 * ist der Normalfall, ein Eintrag fuer vorgestern eine zulaessige
 * Nachtragung.
 */
export function schichtplanEintrag(
  dienstpostenId: string,
  datum: string,
  vorher: string | null,
  text: string,
): Entwurf {
  return {
    typ: "SchichtplanEintragGesetzt",
    nutzlast: { dienstpostenId, datum },
    vorher,
    neu: text.trim() === "" ? null : text,
  };
}

// ---------------------------------------------------------------------------
// Der Eingangskorb (M6.1)
// ---------------------------------------------------------------------------

/**
 * Eine Meldung ablehnen (§5.8.1).
 *
 * **Kein Loeschen.** Der Empfang ist eine Tatsache: `EebMeldungEmpfangen` ist
 * nicht ruecknehmbar, die Meldung bleibt sichtbar, und wer sie nicht will,
 * lehnt sie ab. §2.4 macht den Grund zur Pflicht — eine abgelehnte Meldung
 * ohne Begruendung waere im Nachhinein nicht von einem Versehen zu
 * unterscheiden.
 *
 * `abgelehnt` ist ein **eigenes** Feld und nicht `uebernahme = null`: Sonst
 * waere eine abgelehnte Meldung von einer nie uebernommenen nicht zu
 * unterscheiden, und `ABGELEHNT` aus dem Zustand nicht entscheidbar (§5.8.1).
 */
export function meldungAbgelehnt(meldungId: string, grund: string): Entwurf {
  return {
    typ: "EebMeldungAbgelehnt",
    nutzlast: { meldungId },
    vorher: false,
    neu: true,
    grund,
  };
}

/**
 * Die Ablehnung zuruecknehmen.
 *
 * Dieselbe Art mit `neu = false` — und dann **ohne** Pflicht-`grund` (§5.8.1,
 * Tabellenzeile zu `EebMeldungAbgelehnt`). Das ist kein Schlupfloch: Der
 * Grund gehoert zur Ablehnung, nicht zu ihrer Ruecknahme.
 */
export function ablehnungZurueckgenommen(meldungId: string): Entwurf {
  return { typ: "EebMeldungAbgelehnt", nutzlast: { meldungId }, vorher: true, neu: false };
}

/**
 * Die Uebernahme zuruecknehmen (§5.8.1).
 *
 * Sie setzt `uebernahme` auf `null`; die Meldung faellt damit auf `NEU`
 * zurueck und steht wieder im Korb. Die Feldereignisse, die die Uebernahme
 * geschrieben hat, bleiben stehen — sie sind eigenstaendige Ereignisse
 * (§5.8.2), und was einmal in der Lage stand, verschwindet nicht dadurch,
 * dass man den Vermerk zuruecknimmt. Wer den Wert zuruecksetzen will, setzt
 * ihn zurueck.
 */
export function uebernahmeZurueckgenommen(meldungId: string): Entwurf {
  return { typ: "EebMeldungUebernahmeZurueckgenommen", nutzlast: { meldungId }, neu: null };
}

/** Die drei Werte, die §5.8 fuer den Meldestatus kennt. */
export const MELDESTATUS = ["ANWESEND", "ABGERUECKT", "AUFGEGANGEN"] as const;
export type Meldestatus = (typeof MELDESTATUS)[number];

/**
 * Den Meldestatus setzen (§5.8).
 *
 * `AUFGEGANGEN` trennt zwei Dinge, die sonst verwechselt wuerden: Ein
 * zusammengefuehrter Truppteil ist **nicht** abgerueckt — er ist wieder Teil
 * seiner Einheit und steckt in deren Zahlen. Als „abgerueckt" gemeldet, laese
 * die Fuehrungsstelle einen Abgang, den es nie gab (`@bos/meldekopf`,
 * `einsaetze.ts`).
 */
export function meldeStatusGesetzt(
  meldungId: string,
  vorher: string | null,
  neu: Meldestatus,
): Entwurf {
  return { typ: "EebMeldeStatusGesetzt", nutzlast: { meldungId }, vorher, neu };
}

/**
 * Eine Meldung einer anderen Revisionsreihe zuordnen (§5.8.1).
 *
 * Die Zuordnung ist eine **Heuristik** — die Anwendung schlaegt den
 * Fingerabdruck vor, der Mensch bestaetigt oder ueberschreibt
 * (`@bos/meldekopf`, Modulkopf). Ein hartes Zusammenfuehren waere bei einem
 * Fingerabdruck aus Organisation, Typ und Herkunft eine Wette. Deshalb gibt
 * es dieses Ereignis: Es korrigiert die Reihe, und der Fold folgt ihm — „eine
 * Revisionsreihe ist die Menge der Meldungen mit demselben **gefalteten**
 * `einheitSchluessel`".
 */
export function meldungZugeordnet(
  meldungId: string,
  vorher: string,
  einheitSchluessel: string,
): Entwurf {
  return {
    typ: "EebMeldungZugeordnet",
    nutzlast: { meldungId },
    vorher,
    neu: einheitSchluessel,
  };
}
