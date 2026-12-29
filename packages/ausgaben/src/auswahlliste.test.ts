/** Die gefilterte, gruppierte Sicht als Seite und als XLSX (KONZEPT-S1-AUSBAU.md §6). */

import { describe, expect, it } from "vitest";

import { projektion } from "../../domaene/src/index.js";
import { anlageEreignis, staerke } from "../../domaene/src/pruefhilfen/ereignisbau.js";
import { Zuglage } from "../../domaene/src/pruefhilfen/zuglage.js";

import { auswahllistendaten } from "./auswahlliste-daten.js";
import { auswahllisteAlsHtml, auswahllisteAlsXlsx } from "./auswahlliste.js";
import { liesZip } from "./zip.js";

const KOPF = { datum: "2026-09-08", einsatzName: "Übung <Weser>", stand: "Stand: 08.09.2026, 08:00" };

const lage = () =>
  new Zuglage()
    .grundlage()
    .einheit("Z", staerke(1, 3, 20), { bezeichnung: "Technischer Zug" })
    .einheit("G", staerke(0, 2, 7), { bezeichnung: "Bergungsgruppe <1>", bemerkung: "Zelt 4" })
    .zuordnen("G", "Z")
    .einheit("F", staerke(0, 1, 5), { bezeichnung: "Löschstaffel", organisation: "FEUERWEHR", abschnittId: "B" })
    .falte();

const blatt = (bytes: Uint8Array): string => new TextDecoder().decode(liesZip(bytes).find((e) => e.pfad === "xl/worksheets/sheet1.xml")?.bytes);

describe("Die Auswahlliste", () => {
  it("nennt im Kopf jede Bedingung und dass sie eine Teilmenge ist", () => {
    const daten = auswahllistendaten(lage(), {
      abschnittId: "A",
      suche: " berg ",
      status: ["IM_EINSATZ"],
      filter: [{ merkmal: "organisation", werte: ["THW"] }],
    });
    expect(daten.bedingungen).toEqual(["Bereich: Abschnitt A", "Suche: „berg“", "Status: Einsatz", "Organisation: THW"]);
    const html = auswahllisteAlsHtml(daten, KOPF);
    expect(html).toContain(projektion.TEILMENGE_TEXT);
    for (const bedingung of daten.bedingungen) expect(html).toContain(bedingung);
    expect(html).toContain("Bergungsgruppe &lt;1&gt;");
    expect(html).not.toContain("Löschstaffel");
  });

  it("zählt die Köpfe einer Teileinheit nicht in die Summe und sagt, wo sie zählen", () => {
    const daten = auswahllistendaten(lage(), { suche: "berg" });
    expect(daten.ist).toEqual(staerke(0, 0, 0));
    expect(daten.zaehlung).toContain("dazu 9 Köpfe, gezählt beim Zug");
    const html = auswahllisteAlsHtml(daten, KOPF);
    expect(html).toContain("(9)");
    expect(html).toContain("Zahlen in Klammern zählen beim Zug");
  });

  it("gruppiert wie die Tabelle, mit Zwischensumme je Gruppe", () => {
    const daten = auswahllistendaten(lage(), { gruppierung: { nach: "organisation" } });
    expect(daten.gruppiertNach).toBe("Organisation");
    expect(daten.gruppen.map((g) => [g.titel, g.zeilen.length, g.staerke])).toEqual([
      ["Feuerwehr", 1, staerke(0, 1, 5)],
      ["THW", 2, staerke(1, 3, 20)],
    ]);
  });

  it("steht ohne Gruppierung nach Bereichen und ist ohne Bedingung keine Teilmenge", () => {
    const daten = auswahllistendaten(lage(), {});
    expect(daten.gruppen.map((g) => g.titel)).toEqual(["Abschnitt A", "Abschnitt B"]);
    const html = auswahllisteAlsHtml(daten, KOPF);
    expect(html).not.toContain(projektion.TEILMENGE_TEXT);
    expect(html).toContain("Vor Ort (Ist-Stärke)");
  });

  it("summiert eigene Zahlspalten je Gruppe und lässt eigene Zeitpunkte in der XLSX Zeiten bleiben", () => {
    const zustand = new Zuglage()
      .grundlage()
      .einheit("F", staerke(0, 1, 5), { bezeichnung: "Löschstaffel", organisation: "FEUERWEHR" })
      .einheit("G", staerke(0, 1, 5), { bezeichnung: "Löschgruppe", organisation: "FEUERWEHR" })
      .einheit("T", staerke(0, 2, 7), { bezeichnung: "Bergungsgruppe" })
      .nimm((h, n) => anlageEreignis(h, n, "SpalteAngelegt", { spalteId: "S", name: "Pumpen", art: "ZAHL", reihenfolge: 1 }))
      .nimm((h, n) => anlageEreignis(h, n, "SpalteAngelegt", { spalteId: "Z", name: "Belehrt am", art: "ZEITPUNKT", reihenfolge: 2 }))
      .feld("SpaltenwertGesetzt", { einheitId: "F", spalteId: "S" }, 4)
      .feld("SpaltenwertGesetzt", { einheitId: "G", spalteId: "S" }, 2)
      .feld("SpaltenwertGesetzt", { einheitId: "G", spalteId: "Z" }, "2026-09-08T10:00:00.000Z")
      .falte();
    const daten = auswahllistendaten(zustand, { gruppierung: { nach: "organisation" } });
    expect(daten.gruppen.map((g) => [g.titel, g.eigeneSummen])).toEqual([["Feuerwehr", ["6", ""]], ["THW", ["", ""]]]);
    expect(daten.eigeneSummen).toEqual(["6", ""]);
    const mappe = auswahllisteAlsXlsx(daten, { einsatzName: "Übung", stand: "Stand: heute", zeitpunkt: new Date(0) });
    expect(liesZip(mappe).map((e) => e.pfad)).toContain("xl/styles.xml");
    expect(blatt(mappe)).toMatch(/s="1"[^>]*><v>46273/u);
  });

  it("warnt im Kopf, wenn Köpfe in der Ist-Stärke fehlen, mit und ohne Filter", () => {
    const zustand = new Zuglage()
      .grundlage()
      .einheit("Z", staerke(1, 3, 20), { bezeichnung: "Technischer Zug", status: "ANMARSCH" })
      .einheit("G", staerke(0, 2, 7), { bezeichnung: "Bergungsgruppe" })
      .zuordnen("G", "Z")
      .falte();
    for (const sicht of [{}, { suche: "bergung" }]) {
      const daten = auswahllistendaten(zustand, sicht);
      expect(daten.warnungen).toHaveLength(1);
      expect(auswahllisteAlsHtml(daten, KOPF)).toContain("Achtung: 9 Köpfe fehlen in der Ist-Stärke");
    }
  });

  it("sagt, wenn nichts zutrifft", () => {
    const html = auswahllisteAlsHtml(auswahllistendaten(lage(), { suche: "gibtesnicht" }), KOPF);
    expect(html).toContain("Keine Einheit erfüllt diese Bedingungen.");
  });

  it("schreibt dieselben Zeilen als XLSX, Bedingungen in der Titelzeile, Zahlen als Zahlen", () => {
    const optionen = { einsatzName: "Übung", stand: "Stand: heute", zeitpunkt: new Date(0) };
    const xml = blatt(auswahllisteAlsXlsx(auswahllistendaten(lage(), { suche: "zug", gruppierung: { nach: "organisation" } }), optionen));
    expect(xml).toContain("Suche: „zug“");
    expect(xml).toContain("Gruppe (Organisation)");
    expect(xml).toContain("Technischer Zug");
    expect(xml).toMatch(/<c r="M4"><v>24<\/v><\/c>/u);
  });
});
