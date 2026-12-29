/**
 * Die gefilterte, gruppierte Sicht als Seite und als XLSX
 * (KONZEPT-S1-AUSBAU.md §6).
 *
 * Der Kopf nennt die Bedingungen und dass die Liste eine Teilmenge ist: Ein
 * Blatt mit einer Stärke darauf, das neben der Lagekarte liegen bleibt, wird
 * sonst für die Ist-Stärke gehalten.
 */

import { projektion, type Staerke } from "@s1/domaene";

import type { Auswahlgruppe, Auswahllistendaten, Auswahlzeile } from "./auswahlliste-daten.js";
import { druckseiteAlsHtml, tabellenrahmen } from "./druckseite.js";
import { htmlMaskieren, type Ausgabekopf } from "./index.js";
import { einblattmappe, zellentext, type Ausgabespalte } from "./xlsx.js";
import type { Zellwert } from "./xlsx-spalten.js";
import type { Zipoptionen } from "./zip.js";
import { zughinweiseAlsHtml } from "./zughinweise.js";

const SPALTEN = ["Einheit", "Organisation", "Herkunft", "Bereich", "Zug", "Funkrufname", "Fahrzeuge", "Status", "Fü", "UFü", "He", "Gesamt", "Bemerkung"] as const;

/** Spalten vor der Stärke; die Kopfzeile einer Gruppe fasst sie zusammen. */
const VOR_DER_STAERKE = 8;

const gesamt = (s: Staerke): number => s.fuehrer + s.unterfuehrer + s.mannschaft;

function td(inhalt: string | number, zahl = false): string {
  const text = typeof inhalt === "number" ? String(inhalt).replace(".", ",") : htmlMaskieren(inhalt).replace(/\n/g, "<br />");
  return zahl ? `<td style="text-align:right;white-space:nowrap">${text}</td>` : `<td>${text}</td>`;
}

function staerkezellen(s: Staerke, klammern: boolean): readonly string[] {
  return [s.fuehrer, s.unterfuehrer, s.mannschaft, gesamt(s)].map((zahl) => td(klammern ? `(${String(zahl)})` : zahl, true));
}

function zeileAlsHtml(z: Auswahlzeile): string {
  const texte = [z.organisation, z.herkunft, z.bereich, z.zug, z.funkrufname, z.fahrzeuge, z.status];
  return `      <tr>${[
    // Teileinheiten rücken unter ihren Zug, wie am Bildschirm.
    z.zugTiefe === 0 ? td(z.einheit) : td(z.einheit).replace("<td>", `<td style="padding-left:${String(1 + 3 * Math.min(z.zugTiefe, 2))}mm">`),
    ...texte.map((t) => td(t)),
    ...staerkezellen(z.nichtGezaehlt ?? z.staerke, z.nichtGezaehlt !== undefined),
    td(z.bemerkung),
    ...z.eigene.map((wert) => td(wert, typeof wert === "number")),
  ].join("")}</tr>`;
}

function gruppeAlsHtml(gruppe: Auswahlgruppe): string {
  const kopf = `<th scope="rowgroup" colspan="${String(VOR_DER_STAERKE)}" style="text-align:left;background:#e3e3e3">${htmlMaskieren(gruppe.titel)} <small style="font-weight:400">${gruppe.hinweise.map(htmlMaskieren).join(" · ")}</small></th>`;
  const rest = ["", ...gruppe.eigeneSummen].map((summe) => td(summe, true)).join("");
  return ["    <tbody>", `      <tr style="break-after:avoid;font-weight:700">${kopf}${staerkezellen(gruppe.staerke, false).join("")}${rest}</tr>`, ...gruppe.zeilen.map(zeileAlsHtml), "    </tbody>"].join("\n");
}

function fussnote(daten: Auswahllistendaten): readonly string[] {
  return daten.gruppen.some((g) => g.zeilen.some((z) => z.nichtGezaehlt !== undefined))
    ? ['  <p class="hinweis">Zahlen in Klammern zählen beim Zug oder bei den Teileinheiten und nicht noch einmal.</p>']
    : [];
}

const eingeschraenkt = (daten: Auswahllistendaten): boolean => daten.bedingungen.length > 0;

export function auswahllisteAlsHtml(daten: Auswahllistendaten, kopf: Ausgabekopf): string {
  const koepfe = [...SPALTEN, ...daten.eigeneSpalten.map((s) => s.name)];
  const tabelle = [
    '  <table class="liste" style="font-size:8pt">',
    `    <thead><tr>${koepfe.map((k, i) => `<th scope="col"${i < SPALTEN.length ? ` style="white-space:nowrap${k === "Zug" ? ";min-width:18mm" : ""}"` : ""}>${htmlMaskieren(k)}</th>`).join("")}</tr></thead>`,
    ...daten.gruppen.map(gruppeAlsHtml),
    ...(daten.gruppen.length === 0 ? [`    <tbody><tr><td colspan="${String(koepfe.length)}">Keine Einheit erfüllt diese Bedingungen.</td></tr></tbody>`] : []),
    `    <tfoot><tr style="font-weight:700"><th scope="row" colspan="${String(VOR_DER_STAERKE)}" style="text-align:left">${eingeschraenkt(daten) ? "Vor Ort in der Auswahl" : "Vor Ort (Ist-Stärke)"}</th>${staerkezellen(daten.ist, false).join("")}${["", ...daten.eigeneSummen].map((summe) => td(summe, true)).join("")}</tr></tfoot>`,
    "  </table>",
  ].join("\n");
  return druckseiteAlsHtml({
    titel: "Einheiten nach Auswahl",
    kopf,
    querformat: true,
    inhalt: [
      `  <h2>Einheiten nach Auswahl, gruppiert nach ${htmlMaskieren(daten.gruppiertNach)}</h2>`,
      ...(eingeschraenkt(daten)
        ? [
            `  <p style="border:0.6mm solid #000;padding:1.5mm;margin:0 0 2mm;font-size:9pt"><strong>${htmlMaskieren(projektion.TEILMENGE_TEXT)}.</strong><br />${daten.bedingungen.map(htmlMaskieren).join("<br />und ")}</p>`,
            `  <p class="hinweis">${daten.zaehlung.map(htmlMaskieren).join("<br />")}</p>`,
          ]
        : []),
      ...zughinweiseAlsHtml(daten.warnungen),
      tabellenrahmen(tabelle),
      ...fussnote(daten),
    ],
  });
}

/** Zahlen in Klammern gibt es in der Tabellenkalkulation nicht: Die gemeldete Zahl steht in einer eigenen Spalte. */
function xlsxZeile(z: Auswahlzeile): readonly Zellwert[] {
  const texte = [z.gruppe, z.einheit, z.organisation, z.herkunft, z.bereich, z.zug, z.funkrufname, z.fahrzeuge, z.status].map(zellentext);
  const s = z.staerke;
  return [
    ...texte,
    s.fuehrer,
    s.unterfuehrer,
    s.mannschaft,
    gesamt(s),
    z.nichtGezaehlt === undefined ? "" : gesamt(z.nichtGezaehlt),
    zellentext(z.bemerkung),
    ...z.eigeneZellwerte,
  ];
}

export interface Auswahlxlsxoptionen extends Zipoptionen {
  readonly einsatzName: string;
  readonly stand: string;
}

/** Ein Blatt mit Autofilter; die Bedingungen stehen in der Titelzeile, die Gruppe in der ersten Spalte. */
export function auswahllisteAlsXlsx(daten: Auswahllistendaten, optionen: Auswahlxlsxoptionen): Uint8Array {
  const text = (kopf: string): Ausgabespalte => ({ kopf, zahl: false });
  const zahl = (kopf: string): Ausgabespalte => ({ kopf, zahl: true });
  const [vorn, staerken, bemerkung] = [SPALTEN.slice(0, VOR_DER_STAERKE), SPALTEN.slice(VOR_DER_STAERKE, -1), SPALTEN.slice(-1)];
  const titel = [
    `${optionen.einsatzName} — ${optionen.stand}`,
    ...(eingeschraenkt(daten) ? [projektion.TEILMENGE_TEXT, ...daten.bedingungen, ...daten.zaehlung] : []),
    ...daten.warnungen,
  ].join(" · ");
  return einblattmappe(
    {
      name: "Auswahl",
      titel: zellentext(titel),
      koepfe: [
        text(`Gruppe (${daten.gruppiertNach})`),
        ...vorn.map(text),
        ...staerken.map(zahl),
        text("Gemeldet, zählt beim Zug oder bei Teileinheiten"),
        ...bemerkung.map(text),
        ...daten.eigeneSpalten.map((s) => (s.art === "ZAHL" ? zahl(zellentext(s.name)) : text(zellentext(s.name)))),
      ],
      daten: daten.gruppen.flatMap((g) => g.zeilen.map((z) => ({ werte: xlsxZeile(z) }))),
      eigene: daten.eigeneSpalten,
    },
    optionen,
  );
}
