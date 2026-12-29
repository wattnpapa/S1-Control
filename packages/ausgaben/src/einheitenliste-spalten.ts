/**
 * Die eigenen Spalten in der Einheitenliste (KONZEPT-S1-AUSBAU.md §5).
 *
 * Die Liste hat schon sechzehn Spalten auf einer A4-Seite quer. Bis zu
 * {@link IN_DER_ZEILE} eigene stehen rechts daneben, mit Zwischensumme in der
 * Bereichskopfzeile. Werden es mehr, wäre jede Spalte nur noch wenige
 * Millimeter breit: Dann stehen sie in einer zweiten Tabelle auf eigener
 * Seite, in Blöcken zu {@link JE_BLOCK}, mit derselben laufenden Nummer.
 *
 * Eine leere Zelle bleibt leer: Dort wird von Hand weitergeschrieben.
 */

import { projektion, type EigeneSpalte, type Zustand } from "@s1/domaene";

import { htmlMaskieren } from "./index.js";
import { namenszelle } from "./einheitenliste-zellen.js";
import type { Einheitenlistendaten, Einheitenlistenzeile } from "./einheitenliste-daten.js";

/** So viele eigene Spalten passen neben die sechzehn festen, ohne dass Wörter zerfallen. */
export const IN_DER_ZEILE = 3;
/** Spalten je Tabelle des Anhangs. */
export const JE_BLOCK = 6;

export interface Listenspalte {
  readonly name: string;
  readonly zahl: boolean;
  /** Nur bei Zahlen: die Summe über alle aufgeführten Einheiten, als Text. */
  readonly summe?: string;
}

// ---- Die Zellen -----------------------------------------------------------

/** Die Werte einer Zeile in der Reihenfolge der Spalten; was nicht zur Art passt, trägt „⚠". */
export function eigeneZellen(zeile: projektion.Tabellenzeile, spalten: readonly EigeneSpalte[] | undefined): { readonly eigene?: readonly string[] } {
  if (spalten === undefined || spalten.length === 0) return {};
  return {
    eigene: spalten.map(({ spalteId }) => {
      const zelle = zeile.eigeneWerte?.[spalteId];
      return zelle === undefined ? "" : zelle.passt ? zelle.text : `${zelle.text} ⚠`;
    }),
  };
}

/** Die Summen als Text, leer unter Spalten ohne Summe. */
export function summentexte(spalten: readonly EigeneSpalte[], summen: projektion.Summenwerte | undefined): readonly string[] {
  return spalten.map(({ spalteId }) => (summen?.[spalteId] === undefined ? "" : projektion.spaltenwertText("ZAHL", summen[spalteId])));
}

/** Die Zwischensummen eines Bereichs, leer unter Spalten ohne Summe. */
export function eigeneBereichssummen(tabelle: projektion.Tabellenausschnitt): { readonly eigeneSummen?: readonly string[] } {
  const spalten = tabelle.eigeneSpalten ?? [];
  return spalten.length === 0 ? {} : { eigeneSummen: summentexte(spalten, tabelle.spaltensummen?.gesamt) };
}

/** Die Spalten mit ihrer Summe über genau die aufgeführten Einheiten. */
export function listenspalten(zustand: Zustand, einheitIds: readonly string[]): { readonly eigeneSpalten?: readonly Listenspalte[] } {
  const spalten = projektion.eigeneSpalten(zustand);
  if (spalten.length === 0) return {};
  const einheiten = einheitIds.flatMap((id) => zustand.einheiten[id] ?? []);
  const summen = summentexte(spalten, projektion.spaltensummen(einheiten, spalten).gesamt);
  return {
    eigeneSpalten: spalten.map((spalte, i) => ({
      name: spalte.name,
      zahl: spalte.art === "ZAHL",
      ...(spalte.art === "ZAHL" ? { summe: summen[i] || "keine Angabe" } : {}),
    })),
  };
}

// ---- Neben den festen Spalten ---------------------------------------------

/** Die Spalten, die in der Hauptliste stehen; keine, sobald sie in den Anhang müssen. */
export function spaltenInDerZeile(daten: Einheitenlistendaten): readonly Listenspalte[] {
  const spalten = daten.eigeneSpalten ?? [];
  return spalten.length <= IN_DER_ZEILE ? spalten : [];
}

export function eigeneKopfzellen(spalten: readonly Listenspalte[]): string[] {
  return spalten.map((spalte) => `        <th scope="col" class="eigen">${htmlMaskieren(spalte.name)}</th>`);
}

export function eigeneWertzellen(spalten: readonly Listenspalte[], werte: readonly string[]): string[] {
  return spalten.map((spalte, i) => `        <td class="${spalte.zahl ? "eigen zahl" : "eigen"}">${htmlMaskieren(werte[i] ?? "").replace(/\n/g, "<br />")}</td>`);
}

// ---- Unter der Liste ------------------------------------------------------

/** Die Zeilen der Summentabelle: Titel und Wert je Zahlspalte. */
export function eigeneSummenzeilen(daten: Einheitenlistendaten): string[][] {
  return (daten.eigeneSpalten ?? []).flatMap((spalte) =>
    spalte.summe === undefined ? [] : [[`Summe „${spalte.name}“ (alle aufgeführten Einheiten)`, spalte.summe]],
  );
}

/** Was die Fußnote zu den eigenen Spalten sagt; leer, wenn es nichts zu sagen gibt. */
export function spaltenfussnote(daten: Einheitenlistendaten): string {
  const spalten = daten.eigeneSpalten ?? [];
  const anhang = spalten.length > IN_DER_ZEILE ? ` ${String(spalten.length)} eigene Spalten stehen auf der nächsten Seite, mit derselben Nummer je Einheit.` : "";
  const unpassend = daten.bereiche.some((b) => b.zeilen.some((z) => z.eigene?.some((wert) => wert.endsWith("⚠")) === true))
    ? " ⚠: Der Wert passt nicht zur Art der Spalte und zählt nicht in die Summe."
    : "";
  return `${anhang}${unpassend}`;
}

function anhangblock(daten: Einheitenlistendaten, von: number): string {
  const spalten = (daten.eigeneSpalten ?? []).slice(von, von + JE_BLOCK);
  const zeile = (z: Einheitenlistenzeile): string =>
    [
      "      <tr>",
      `        <td class="nr">${String(z.nr)}</td>`,
      `        ${namenszelle(z)}`,
      ...eigeneWertzellen(spalten, (z.eigene ?? []).slice(von, von + JE_BLOCK)),
      "      </tr>",
    ].join("\n");
  return [
    '  <table class="einheitenliste eigenespalten">',
    "    <thead>",
    '      <tr><th scope="col" class="nr">Nr.</th><th scope="col">Einheit</th>',
    ...eigeneKopfzellen(spalten),
    "      </tr>",
    "    </thead>",
    "    <tbody>",
    ...daten.bereiche.flatMap((b) => b.zeilen.map(zeile)),
    "    </tbody>",
    "  </table>",
  ].join("\n");
}

/** Die zweite Tabelle, wenn die eigenen Spalten nicht neben die festen passen. */
export function anhangAlsHtml(daten: Einheitenlistendaten): string[] {
  const zahl = daten.eigeneSpalten?.length ?? 0;
  if (zahl <= IN_DER_ZEILE) return [];
  const bloecke = Array.from({ length: Math.ceil(zahl / JE_BLOCK) }, (_, i) => anhangblock(daten, i * JE_BLOCK));
  return ['  <section class="anhang">', "  <h2>Eigene Spalten</h2>", ...bloecke, "  </section>"];
}

/** Der Stil; er steht nur in der Seite, wenn es eigene Spalten gibt. */
export function spaltenstil(daten: Einheitenlistendaten): string[] {
  if ((daten.eigeneSpalten ?? []).length === 0) return [];
  return [
    // Lange Wörter brechen um, statt die Tabelle über den Blattrand zu schieben. Die
    // Mindestbreite gehört dazu: Ohne sie dürfte der Umbruch die Spalte auf einen Buchstaben quetschen.
    "    table.einheitenliste .eigen { min-width: 17mm; max-width: 24mm; overflow-wrap: anywhere; }",
    "    table.einheitenliste td.eigen.zahl { white-space: normal; }",
    "    .anhang { break-before: page; page-break-before: always; }",
    "    .anhang h2 { font-size: 11pt; margin: 0 0 2mm; }",
    "    table.eigenespalten { table-layout: fixed; margin: 0 0 5mm; }",
    "    table.eigenespalten th.nr { width: 9mm; }",
    "    table.eigenespalten th:nth-child(2) { width: 62mm; }",
    "    table.eigenespalten .eigen { min-width: 0; max-width: none; }",
  ];
}
