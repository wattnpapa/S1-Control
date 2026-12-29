/**
 * Die gefilterte, gruppierte Sicht der Einheitentabelle als Daten
 * (KONZEPT-S1-AUSBAU.md §6).
 *
 * Die Liste zeigt, was am Bildschirm steht: dieselben Bedingungen, dieselbe
 * Gruppierung, dieselben Zwischensummen, denn sie kommt aus derselben
 * Projektion. Zugeklappte Gruppen gibt es auf dem Papier nicht; dort lässt
 * sich nichts aufklappen.
 */

import { projektion, statusTitel, type EigeneSpalte, type Staerke, type Zustand } from "@s1/domaene";

import { summentexte } from "./einheitenliste-spalten.js";
import { eigenerWert, type Zellwert } from "./xlsx-spalten.js";
import { zellentext } from "./xlsx.js";

/** Was die Sicht bestimmt — dieselben Optionen wie beim Anzeigen, ohne Ausschnitt. */
export type Auswahlsicht = Pick<projektion.Tabellenoptionen, "abschnittId" | "suche" | "mitStillgelegten" | "status" | "filter" | "gruppierung">;

export interface Auswahlzeile {
  readonly einheitId: string;
  readonly gruppe: string;
  readonly einheit: string;
  readonly organisation: string;
  readonly herkunft: string;
  readonly bereich: string;
  readonly zug: string;
  /** Einrücktiefe unter dem Zug, 0 ohne. */
  readonly zugTiefe: number;
  readonly funkrufname: string;
  readonly fahrzeuge: string;
  readonly status: string;
  readonly staerke: Staerke;
  /** Die gemeldete Stärke oder die Summe der Teileinheiten, wenn die Köpfe woanders zählen; `staerke` ist dann null. */
  readonly nichtGezaehlt?: Staerke;
  readonly bemerkung: string;
  /** Je Spalte aus `eigeneSpalten` ein Text, Zahlen als Zahl. */
  readonly eigene: readonly (string | number)[];
  /** Dieselben Werte für die Tabellenkalkulation: Ein Zeitpunkt bleibt dort eine Zeit. */
  readonly eigeneZellwerte: readonly Zellwert[];
}

export interface Auswahlgruppe {
  readonly titel: string;
  readonly staerke: Staerke;
  /** „3 Einheiten“ und was nicht in der Summe steht, als Sätze. */
  readonly hinweise: readonly string[];
  readonly zeilen: readonly Auswahlzeile[];
  /** Je eigener Spalte die Summe als Text, leer ohne Summe. */
  readonly eigeneSummen: readonly string[];
}

export interface Auswahllistendaten {
  /** Alles, was die Sicht einschränkt, im Klartext. */
  readonly bedingungen: readonly string[];
  readonly gruppiertNach: string;
  readonly gruppen: readonly Auswahlgruppe[];
  readonly einheiten: number;
  readonly ist: Staerke;
  /** Die Zählung der Auswahl als Sätze. */
  readonly zaehlung: readonly string[];
  /** Fehlende Köpfe in der Ist-Stärke, als Sätze; auch ohne Filter. */
  readonly warnungen: readonly string[];
  readonly eigeneSpalten: readonly EigeneSpalte[];
  readonly eigeneSummen: readonly string[];
}

const koepfe = (s: Staerke): number => s.fuehrer + s.unterfuehrer + s.mannschaft;

function abschnittName(zustand: Zustand, id: string): string {
  const name = zustand.abschnitte[id]?.name.wert;
  return typeof name === "string" && name !== "" ? name : id;
}

/** Bereich, Suche und Status stehen am Bildschirm neben dem Filter und schränken genauso ein. */
function bedingungen(zustand: Zustand, sicht: Auswahlsicht, tabelle: projektion.Tabellenausschnitt): readonly string[] {
  const suche = sicht.suche?.trim() ?? "";
  return [
    ...(sicht.abschnittId === undefined ? [] : [`Bereich: ${abschnittName(zustand, sicht.abschnittId)}`]),
    ...(suche === "" ? [] : [`Suche: „${suche}“`]),
    ...(sicht.status === undefined || sicht.status.length === 0 ? [] : [`Status: ${sicht.status.map(statusTitel).join(" oder ")}`]),
    ...(tabelle.auswahl?.bedingungen ?? []).map((b) => b.text),
  ];
}

function auswahlzeile(zeile: projektion.Tabellenzeile, gruppe: string, spalten: readonly EigeneSpalte[]): Auswahlzeile {
  const text = (schluessel: string): string => zeile.zellen[schluessel]?.text ?? "";
  const gemeldet = (zeile.wirksameStaerkeQuelle === "TEILE" ? zeile.teileinheitenSumme : undefined) ?? projektion.gemeldeteStaerkeDerZeile(zeile);
  return {
    einheitId: zeile.einheitId,
    gruppe,
    einheit: zeile.anzeige,
    organisation: text("organisation"),
    herkunft: text("herkunft"),
    bereich: zeile.abschnittName,
    zug: zeile.uebergeordnet?.name ?? "",
    zugTiefe: zeile.zugTiefe ?? 0,
    funkrufname: text("funkrufname"),
    fahrzeuge: text("geraete"),
    status: text("status"),
    staerke: zeile.staerke,
    ...(zeile.staerkeZaehlt === false && koepfe(gemeldet) > 0 ? { nichtGezaehlt: gemeldet } : {}),
    bemerkung: text("bemerkung"),
    eigene: spalten.map(({ spalteId }) => {
      const zelle = zeile.eigeneWerte?.[spalteId];
      return typeof zelle?.wert === "number" ? zelle.wert : (zelle?.text ?? "");
    }),
    eigeneZellwerte: spalten.map((spalte) => eigenerWert(spalte, zeile, zellentext)),
  };
}

const anzahlText = (n: number): string => (n === 1 ? "1 Einheit" : `${String(n)} Einheiten`);

interface Kopfangaben {
  readonly zeilen: number;
  readonly erwartet: number;
  readonly beendet?: number;
  readonly nichtGezaehlt?: projektion.NichtGezaehlt;
  readonly zahlen?: readonly projektion.Merkmalzahl[];
}

function hinweise({ zeilen, erwartet, beendet = 0, nichtGezaehlt, zahlen = [] }: Kopfangaben): readonly string[] {
  return [
    anzahlText(zeilen),
    ...(erwartet > 0 ? [`+${String(erwartet)} erwartet`] : []),
    ...(beendet > 0 ? [`${String(beendet)} beendet/Rückmarsch`] : []),
    ...(nichtGezaehlt === undefined ? [] : projektion.nichtGezaehltTexte(nichtGezaehlt)),
    ...zahlen.map(projektion.merkmalzahlText),
  ];
}

/** Rechnet die Liste aus derselben Projektion wie die Tabelle am Bildschirm. */
export function auswahllistendaten(zustand: Zustand, sicht: Auswahlsicht): Auswahllistendaten {
  // Ohne Gruppierung gilt die Vorgabe der Tabelle: nach Bereichen.
  const tabelle = projektion.einheitentabelle(zustand, { ...sicht, gliederung: true, ohneLeereBereiche: true });
  const spalten = tabelle.eigeneSpalten ?? [];
  const inhalt = (von: number, zeilen: number, titel: string): Pick<Auswahlgruppe, "zeilen" | "eigeneSummen"> => {
    const eigene = tabelle.zeilen.slice(von, von + zeilen);
    const einheiten = eigene.flatMap((z) => zustand.einheiten[z.einheitId] ?? []);
    return { zeilen: eigene.map((z) => auswahlzeile(z, titel, spalten)), eigeneSummen: summentexte(spalten, projektion.spaltensummen(einheiten, spalten).gesamt) };
  };
  const gruppen: readonly Auswahlgruppe[] =
    tabelle.gruppierung !== undefined
      ? tabelle.gruppierung.gruppen.map((g) => ({ titel: g.titel, staerke: g.staerke, hinweise: hinweise(g), ...inhalt(g.von, g.zeilen, g.titel) }))
      : (tabelle.gliederung?.bereiche ?? [])
          .filter((b) => b.zeilen > 0)
          .map((b) => ({ titel: b.name, staerke: b.staerke, hinweise: hinweise(b), ...inhalt(b.von, b.zeilen, b.name) }));
  const ist = (tabelle.gruppierung ?? tabelle.gliederung)?.einsatz.staerke ?? { fuehrer: 0, unterfuehrer: 0, mannschaft: 0 };
  return {
    bedingungen: bedingungen(zustand, sicht, tabelle),
    gruppiertNach: tabelle.gruppierung?.titel ?? "Bereich",
    gruppen,
    einheiten: tabelle.gesamtzahl,
    ist,
    zaehlung: tabelle.auswahl === undefined ? [] : projektion.auswahlTexte(tabelle.auswahl),
    warnungen: projektion
      .zugwarnungenBei(zustand, tabelle.zeilen.flatMap((z) => zustand.einheiten[z.einheitId] ?? []))
      .map((warnung) => `Achtung: ${projektion.zugwarnungText(warnung)}`),
    eigeneSpalten: spalten,
    eigeneSummen: summentexte(spalten, tabelle.spaltensummen?.gesamt),
  };
}
