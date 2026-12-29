/**
 * Züge und eigene Spalten zusammen (KONZEPT-S1-AUSBAU.md §3, §5): Einrückung
 * und Klammern bleiben, und die Summe einer eigenen Spalte zählt auch, was
 * eine Teileinheit gemeldet hat, deren Köpfe beim Zug zählen. Verbaute
 * Sandsäcke stecken nicht in der Stärkemeldung des Zuges.
 */

import { describe, expect, it } from "vitest";

import { einheitentabelle } from "../../domaene/src/projektion/tabelle.js";
import { anlageEreignis, staerke } from "../../domaene/src/pruefhilfen/ereignisbau.js";
import { Zuglage } from "../../domaene/src/pruefhilfen/zuglage.js";
import type { Zustand } from "../../domaene/src/zustand.js";

import { einheitenlistendaten } from "./einheitenliste-daten.js";
import { einheitenlisteAlsHtml } from "./einheitenliste.js";
import { auswertungAlsXlsx } from "./xlsx.js";
import { liesZip } from "./zip.js";

const KOPF = { datum: "2026-09-08", einsatzName: "Hochwasser", stand: "Stand: 08.09.2026, 08:00" };

/** Z (EIGEN 1/3/20) mit T im selben Abschnitt; U steht davor in der Tabelle und gehört zu keinem Zug. */
function lage(spalten: number): Zustand {
  const l = new Zuglage().grundlage();
  l.einheit("T", staerke(0, 1, 8), { reihenfolge: 1 }).einheit("U", staerke(0, 0, 3), { reihenfolge: 2 }).einheit("Z", staerke(1, 3, 20), { reihenfolge: 3, ebene: "ZUG" });
  l.zuordnen("T", "Z").quelle("Z", "EIGEN");
  for (let i = 1; i <= spalten; i += 1) {
    const spalteId = `S${String(i)}`;
    l.nimm((h, n) => anlageEreignis(h, n, "SpalteAngelegt", { spalteId, name: `Säcke ${String(i)}`, art: "ZAHL", reihenfolge: i }));
    for (const [einheitId, neu] of [["T", 100], ["U", 20], ["Z", 3]] as const) l.feld("SpaltenwertGesetzt", { einheitId, spalteId }, neu, null);
  }
  return l.falte();
}

describe("Züge mit eigenen Spalten", () => {
  it("die gegliederte Tabelle rückt ein, die Spaltensumme zählt die Teileinheit mit, die Stärke nicht", () => {
    const tabelle = einheitentabelle(lage(1), { gliederung: true });
    expect(tabelle.zeilen.map((z) => [z.einheitId, z.zugTiefe])).toEqual([["U", undefined], ["Z", undefined], ["T", 1]]);
    expect(tabelle.zeilen[2]).toMatchObject({ staerkeZaehlt: false, gesamt: 0, eigeneWerte: { S1: { wert: 100 } } });
    expect(tabelle.spaltensummen).toMatchObject({ gesamt: { S1: 123 }, jeBereich: { A: { S1: 123 } } });
    expect(tabelle.gliederung?.einsatz.staerke).toEqual(staerke(1, 3, 23));
  });

  it("die Einheitenliste rückt neben den Spalten und im Anhang ein und behält die Klammern", () => {
    for (const anzahl of [1, 4]) {
      const html = einheitenlisteAlsHtml(einheitenlistendaten(lage(anzahl)), KOPF);
      expect(html).toContain("(9)");
      expect(html.match(/class="name teil-1"/g)).toHaveLength(anzahl === 1 ? 1 : 2);
      expect(html).toContain('aufgeführten Einheiten)</th><td class="zahl">123</td>');
    }
  });

  it("die Auswertung führt erst die Zugspalten, dann die eigenen, und summiert nur diese", () => {
    const eintrag = liesZip(auswertungAlsXlsx(lage(1))).find((e) => e.pfad === "xl/worksheets/sheet1.xml");
    const blatt = new TextDecoder().decode(eintrag?.bytes);
    // Leere Zellen fehlen im Blatt; gelesen wird deshalb nach Spaltenbuchstaben.
    const zellen = (nr: number): ReadonlyMap<string, string> =>
      new Map(
        [...(new RegExp(`<row r="${String(nr)}">.*?</row>`, "s").exec(blatt)?.[0] ?? "").matchAll(/<c r="([A-Z]+)\d+".*?<\/c>/g)].map(([zelle, spalte]) => [spalte ?? "", zelle.replace(/<[^>]*>/g, "")]),
      );
    const spalten = [...zellen(3).keys()].slice(-7);
    const zeile = (nr: number): string[] => spalten.map((spalte) => zellen(nr).get(spalte) ?? "");
    expect(zeile(3)).toEqual(["Fü gemeldet", "UFü gemeldet", "He gemeldet", "Gesamt gemeldet", "Gehört zu Zug", "Zählt in", "Säcke 1"]);
    // Dieselben Köpfe stehen am Zug und an der Teileinheit: dort keine Summe.
    expect(zeile(2)).toEqual(["", "", "", "", "", "", "123"]);
    expect(zeile(6)).toEqual(["0", "1", "8", "9", "Einheit Z", "Zug „Einheit Z“", "100"]);
  });
});
