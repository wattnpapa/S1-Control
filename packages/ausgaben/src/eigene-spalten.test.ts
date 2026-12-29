/**
 * Die eigenen Spalten in Einheitenliste und Auswertung (KONZEPT-S1-AUSBAU.md
 * §5): Werte mit Typ, kein Zerreißen der A4-Seite und keine Einschleusung —
 * Spaltenname und Text kommen von jedem Arbeitsplatz.
 */

import { describe, expect, it } from "vitest";

import { anlageEreignis } from "../../domaene/src/pruefhilfen/ereignisbau.js";
import { Zuglage } from "../../domaene/src/pruefhilfen/zuglage.js";
import type { Zustand } from "../../domaene/src/zustand.js";

import { einheitenlistendaten } from "./einheitenliste-daten.js";
import { einheitenlisteAlsHtml } from "./einheitenliste.js";
import { auswertungAlsXlsx, oldenburgAlsXlsx } from "./xlsx.js";
import { zeitwert } from "./xlsx-spalten.js";
import { liesZip } from "./zip.js";

const KOPF = { datum: "2026-09-08", einsatzName: "Hochwasser", stand: "Stand: 08.09.2026, 08:00" };

type Spaltenangabe = readonly [id: string, name: string, art: string, werte: Readonly<Record<string, unknown>>];

function lage(...spalten: Spaltenangabe[]): Zustand {
  const l = new Zuglage().grundlage().einheit("E1").einheit("E2");
  spalten.forEach(([spalteId, name, art, werte], i) => {
    l.nimm((h, n) => anlageEreignis(h, n, "SpalteAngelegt", { spalteId, name, art, reihenfolge: i + 1 }));
    for (const [einheitId, neu] of Object.entries(werte)) l.feld("SpaltenwertGesetzt", { einheitId, spalteId }, neu, null);
  });
  return l.falte();
}

const VIER: readonly Spaltenangabe[] = [
  ["S1", "Säcke", "ZAHL", { E1: 900, E2: 1.5 }],
  ["S2", "Belehrt", "JANEIN", { E1: true }],
  ["S3", "Rückruf", "ZEITPUNKT", { E1: "2026-09-08T12:30:00.000Z" }],
];

function html(zustand: Zustand): string {
  return einheitenlisteAlsHtml(einheitenlistendaten(zustand), KOPF);
}

function teil(bytes: Uint8Array, pfad: string): string {
  const eintrag = liesZip(bytes).find((e) => e.pfad === pfad);
  if (eintrag === undefined) throw new Error(`${pfad} fehlt`);
  return new TextDecoder().decode(eintrag.bytes);
}

describe("Eigene Spalten in der Einheitenliste", () => {
  it("stehen bis zu dritt neben den festen, mit Zwischensumme und Summe", () => {
    const seite = html(lage(...VIER));
    expect(seite).toContain('<th scope="col" class="eigen">Säcke</th>');
    expect(seite).toContain('<td class="eigen zahl">900</td>');
    expect(seite).toContain('<td class="eigen zahl">901,5</td>');
    expect(seite).toContain('<td class="eigen">ja</td>');
    expect(seite).toContain('<td class="eigen">08.09.2026 14:30</td>');
    expect(seite).toContain('Summe „Säcke“ (alle aufgeführten Einheiten)</th><td class="zahl">901,5</td>');
    expect(seite).not.toContain('class="anhang"');
    // Umbruch an jeder Stelle nur mit Mindestbreite: Sonst druckt Chromium einen Buchstaben je Zeile.
    expect(seite).toMatch(/\.eigen \{ min-width: 17mm; .*overflow-wrap: anywhere/);
  });

  it("jede Zeile hat gleich viele Zellen wie der Kopf", () => {
    for (const zustand of [lage(...VIER), lage()]) {
      const tabelle = /<table class="einheitenliste">[\s\S]*?<\/table>/.exec(html(zustand))?.[0] ?? "";
      const breiten = (tabelle.match(/<tr[\s\S]*?<\/tr>/g) ?? []).map((zeile) =>
        [...zeile.matchAll(/<t[hd](?: [^>]*?)?>/g)].reduce((summe, [marke]) => summe + Number(/colspan="(\d+)"/.exec(marke)?.[1] ?? 1), 0),
      );
      expect(new Set(breiten).size).toBe(1);
    }
  });

  it("wandern ab der vierten in eigene Tabellen zu je sechs, damit die A4-Seite hält", () => {
    const viele = Array.from({ length: 8 }, (_, i): Spaltenangabe => [`S${String(i)}`, `Spalte ${String(i)}`, "TEXT", { E1: `Wert ${String(i)}` }]);
    const seite = html(lage(...viele));
    const [liste = "", anhang = ""] = seite.split('<section class="anhang">');
    expect(liste).not.toContain('class="eigen"');
    expect(liste).toContain("8 eigene Spalten stehen auf der nächsten Seite");
    expect(anhang.match(/<table /g)).toHaveLength(2);
    for (const [, , , werte] of viele) expect(anhang).toContain(String(werte["E1"]));
    expect(seite).toContain("break-before: page");
  });

  it("maskieren Spaltenname und Wert, auch im Anhang", () => {
    const boese = "<img src=x onerror=alert(1)>";
    const spalte = (i: number): Spaltenangabe => [`S${String(i)}`, boese, "TEXT", { E1: boese }];
    for (const zustand of [lage(spalte(1)), lage(spalte(1), spalte(2), spalte(3), spalte(4)), lage(["S1", boese, "ZAHL", { E1: boese }])]) {
      expect(html(zustand)).not.toContain("<img");
      expect(html(zustand)).toContain("&lt;img src=x");
    }
  });

  it("kennzeichnen einen Wert, der nicht zur Art passt, und zählen ihn nicht", () => {
    const seite = html(lage(["S1", "Säcke", "ZAHL", { E1: "drei", E2: 4 }]));
    expect(seite).toContain("drei ⚠");
    expect(seite).toContain("passt nicht zur Art der Spalte");
    expect(seite).toContain('aufgeführten Einheiten)</th><td class="zahl">4</td>');
  });

  it("lassen die Seite ohne eigene Spalten unverändert", () => {
    expect(html(lage())).not.toContain("eigen");
  });
});

describe("Eigene Spalten in der Auswertung", () => {
  it("stehen am Ende: Zahl als Zahl, Zeitpunkt als Zeit, Ja/Nein als Wort, leer bleibt leer", () => {
    const bytes = auswertungAlsXlsx(lage(...VIER));
    const blatt = teil(bytes, "xl/worksheets/sheet1.xml");
    expect(blatt).toMatch(/<v>900<\/v><\/c><c r="[A-Z]+4" t="inlineStr"><is><t xml:space="preserve">ja<\/t><\/is><\/c><c r="[A-Z]+4" s="1"><v>46273\.604166\d*<\/v><\/c><\/row>/);
    // E2: 1,5 Säcke, nicht belehrt gemeldet, kein Rückruf — keine Null, kein „nein".
    expect(blatt).toMatch(/<v>1\.5<\/v><\/c><\/row>/);
    expect(blatt).toMatch(/<row r="2">.*<v>901\.5<\/v><\/c><\/row>/);
    expect(teil(bytes, "xl/styles.xml")).toContain("yyyy");
    expect(teil(bytes, "[Content_Types].xml")).toContain("/xl/styles.xml");
    expect(teil(bytes, "xl/_rels/workbook.xml.rels")).toContain('Target="styles.xml"');
  });

  it("nennen keine Null als Summe, solange niemand etwas gemeldet hat", () => {
    const zustand = lage(["S1", "Säcke", "ZAHL", {}]);
    const zeile2 = /<row r="2">.*?<\/row>/.exec(teil(auswertungAlsXlsx(zustand), "xl/worksheets/sheet1.xml"))?.[0] ?? "";
    const ohne = /<row r="2">.*?<\/row>/.exec(teil(auswertungAlsXlsx(lage()), "xl/worksheets/sheet1.xml"))?.[0];
    expect(zeile2).toBe(ohne);
    expect(html(zustand)).toContain("aufgeführten Einheiten)</th><td class=\"zahl\">keine Angabe</td>");
  });

  it("schreiben die Zeit in der Anzeigezone, im Sommer wie im Winter", () => {
    // 01.01.2026 ist in Excel der Tag 46023; 11:00 UTC sind 12:00 in Berlin.
    expect(zeitwert("2026-01-01T11:00:00.000Z")).toEqual({ serie: 46023.5 });
    expect(zeitwert("2026-07-01T10:00:00.000Z")).toEqual({ serie: 46204.5 });
  });

  it("kommen als Text und nie als Formel an, auch im Spaltennamen", () => {
    const formeln = ["=1+1", "+49 441 1", "-2+3", "@SUM(A1)", '=HYPERLINK("http://x","y")'];
    for (const formel of formeln) {
      const blatt = teil(auswertungAlsXlsx(lage(["S1", formel, "TEXT", { E1: formel }])), "xl/worksheets/sheet1.xml");
      expect(blatt).not.toContain("<f");
      const text = formel.replaceAll('"', "&quot;");
      expect(blatt.split(`t="inlineStr"><is><t xml:space="preserve">${text}</t>`)).toHaveLength(3);
    }
  });

  it("kommen ohne Zeitspalte ohne Stildatei aus und fehlen bei beschränkten Gruppen", () => {
    const ohneZeit = auswertungAlsXlsx(lage(["S1", "Säcke", "ZAHL", {}]));
    expect(liesZip(ohneZeit).map((e) => e.pfad)).not.toContain("xl/styles.xml");
    expect(teil(auswertungAlsXlsx(lage(...VIER), { gruppen: ["GRUNDDATEN"] }), "xl/worksheets/sheet1.xml")).not.toContain("Säcke");
    expect(teil(auswertungAlsXlsx(lage(...VIER), { gruppen: ["GRUNDDATEN", "EIGENE"] }), "xl/worksheets/sheet1.xml")).toContain("Säcke");
  });

  it("lassen das Oldenburger Spaltenformat Byte für Byte, wie es war", () => {
    const zeitpunkt = new Date("2026-09-08T08:00:00Z");
    expect(oldenburgAlsXlsx(lage(...VIER), { zeitpunkt })).toEqual(oldenburgAlsXlsx(lage(), { zeitpunkt }));
  });
});
