/** Eigene Spalten (KONZEPT-S1-AUSBAU.md §5): Fold, Hinweise, Projektion. */

import { describe, expect, it } from "vitest";

import { anlageEreignis } from "./pruefhilfen/ereignisbau.js";
import { Zuglage } from "./pruefhilfen/zuglage.js";
import { eigeneSpalten, spaltensumme, spaltenwerteDerEinheit, einheitentabelle } from "./projektion/index.js";

function anlage(lage: Zuglage, spalteId: string, name: string, art: string, reihenfolge: number): Zuglage {
  return lage.nimm((h, n) => anlageEreignis(h, n, "SpalteAngelegt", { spalteId, name, art, reihenfolge }));
}

function lage(): Zuglage {
  const l = new Zuglage().grundlage().einheit("E1").einheit("E2");
  anlage(l, "S2", "Tauchpumpen", "ZAHL", 2);
  anlage(l, "S1", "Quartier", "TEXT", 1);
  return l;
}

const wert = (l: Zuglage, einheitId: string, spalteId: string, neu: unknown): Zuglage => l.feld("SpaltenwertGesetzt", { einheitId, spalteId }, neu, null);

describe("Eigene Spalten", () => {
  it("stehen in der Reihenfolge der Anzeige und führen typisierte Werte", () => {
    const l = wert(wert(wert(lage(), "E1", "S2", 3), "E2", "S2", 1.5), "E1", "S1", "Halle 2");
    const z = l.falte();
    expect(z.hinweise).toEqual([]);
    expect(eigeneSpalten(z).map((s) => [s.name, s.artWort])).toEqual([["Quartier", "Text"], ["Tauchpumpen", "Zahl"]]);
    const e2 = z.einheiten["E2"];
    if (e2 === undefined) throw new Error("E2 fehlt");
    expect(spaltenwerteDerEinheit(z, e2)).toMatchObject({ S1: { text: "", wert: null }, S2: { text: "1,5", wert: 1.5, passt: true } });
    expect(spaltensumme(Object.values(z.einheiten), "S2")).toBe(4.5);
    expect(einheitentabelle(z).zeilen.find((r) => r.einheitId === "E1")?.eigeneWerte?.["S1"]?.text).toBe("Halle 2");
  });

  it("blenden beim Entfernen nur aus; die Werte sind nach dem Wiederherstellen noch da", () => {
    const l = wert(lage(), "E1", "S1", "Halle 2").feld("SpalteEntfernt", { spalteId: "S1" }, true);
    expect(eigeneSpalten(l.falte()).map((s) => s.spalteId)).toEqual(["S2"]);
    expect(eigeneSpalten(l.falte(), { mitEntfernten: true })).toHaveLength(2);
    expect(l.falte().einheiten["E1"]?.spaltenwerte?.["S1"]?.wert).toBe("Halle 2");
    l.feld("SpalteWiederhergestellt", { spalteId: "S1" }, false);
    expect(eigeneSpalten(l.falte()).map((s) => s.spalteId)).toEqual(["S1", "S2"]);
  });

  it("zeigen einen Wert, der nicht zur Art passt, mit Hinweis und zählen ihn nicht", () => {
    const z = wert(lage(), "E1", "S2", "drei").falte();
    expect(z.hinweise).toContainEqual(expect.objectContaining({ art: "spaltenwertPasstNicht", feldpfad: "einheit/E1/spaltenwerte/S2", spaltenart: "ZAHL" }));
    const e1 = z.einheiten["E1"];
    if (e1 === undefined) throw new Error("E1 fehlt");
    expect(spaltenwerteDerEinheit(z, e1)["S2"]).toMatchObject({ text: "drei", passt: false, umstritten: true });
    expect(spaltensumme([e1], "S2")).toBe(0);
  });

  it("behalten einen Wert, dessen Spalte noch fehlt, und melden den Verweis", () => {
    const l = wert(new Zuglage().grundlage().einheit("E1"), "E1", "S9", "x");
    expect(l.falte().hinweise).toContainEqual(expect.objectContaining({ art: "fremdreferenzUnbekannt", verweistAuf: "S9" }));
    anlage(l, "S9", "Nachgereicht", "TEXT", 1);
    expect(l.falte().hinweise).toEqual([]);
  });

  it("übernehmen Umbenennen und Reihenfolge je Feld", () => {
    const z = lage().feld("SpalteGeaendert", { spalteId: "S1", feld: "name" }, "Unterbringung", "Quartier").feld("SpalteGeaendert", { spalteId: "S1", feld: "reihenfolge" }, 9, 1).falte();
    expect(eigeneSpalten(z).map((s) => s.name)).toEqual(["Tauchpumpen", "Unterbringung"]);
  });
});
