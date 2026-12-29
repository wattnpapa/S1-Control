/**
 * FOLD_VERSION 19 an einer Akte ohne die neuen Felder: dieselben Kennzahlen
 * wie vorher (KONZEPT-S1-AUSBAU.md §8). Die Sollzahlen sind von Hand gerechnet
 * und gelten für jede Fassung vor 19.
 */

import { describe, expect, it } from "vitest";

import { abschnittStaerke, einsatzGesamtstaerke, kosten, logistik, matrixStatus, uebernachtung } from "./kennzahlen.js";
import { staerke } from "./pruefhilfen/ereignisbau.js";
import { Zuglage } from "./pruefhilfen/zuglage.js";
import { einheitentabelle } from "./projektion/index.js";

/** Vier Einheiten: eine mit Logistikangaben, eine geändert, eine im Archiv, eine entfernt. */
function altakte() {
  return new Zuglage()
    .grundlage()
    .einheit("E1", staerke(1, 2, 6))
    .einheit("E2", staerke(0, 1, 8), { abschnittId: "B" })
    .einheit("E3", staerke(0, 1, 3), { abschnittId: "R" })
    .einheit("E4", staerke(0, 0, 5))
    .feld("LogistikGesetzt", { einheitId: "E1", feld: "vegetarisch" }, 2)
    .feld("LogistikGesetzt", { einheitId: "E1", feld: "uebernachtungW" }, 3)
    .feld("StaerkeGeaendert", { einheitId: "E2" }, staerke(0, 2, 10), staerke(0, 1, 8))
    .feld("StatusGesetzt", { einheitId: "E2" }, "RUHE", "IM_EINSATZ")
    .feld("EinheitEntfernt", { einheitId: "E4" }, true)
    .falte();
}

describe("Eine Akte ohne Züge und eigene Spalten", () => {
  it("liefert unter der neuen Fassung dieselben Summen", () => {
    const z = altakte();
    expect(einsatzGesamtstaerke(z)).toMatchObject({ gesamt: staerke(1, 4, 16) });
    expect(abschnittStaerke(z, "A")).toEqual(staerke(1, 2, 6));
    expect(abschnittStaerke(z, "B")).toEqual(staerke(0, 2, 10));
    expect(matrixStatus(z)["RUHE"]?.gesamt).toBe(12);
  });

  it("liefert dieselben Verpflegungs-, Übernachtungs- und Kostenzahlen", () => {
    const z = altakte();
    const e1 = z.einheiten["E1"];
    if (e1 === undefined) throw new Error("E1 fehlt");
    expect(logistik(z, e1).vegetarisch).toBe(2);
    expect(uebernachtung(z, e1).w).toBe(3);
    // Tagessätze aus der Anlage: 150 und 20 je Kopf.
    expect(kosten(z, e1).vdaUkProTag).toBe(9 * 170);
  });

  it("trägt weder Zug noch Spalte und lässt jede Einheit selbst zählen", () => {
    const z = altakte();
    expect(z.spalten).toBeUndefined();
    for (const e of Object.values(z.einheiten)) {
      expect(e.staerkeZaehlt).toBe(true);
      expect(e.wirksameStaerke).toEqual(e.gemeldeteStaerke);
      expect(e.teileinheitIds).toEqual([]);
      expect(e.spaltenwerte).toBeUndefined();
    }
    for (const zeile of einheitentabelle(z).zeilen) {
      expect(zeile.gemeldeteStaerke).toEqual(zeile.staerke);
      expect(zeile.uebergeordnet).toBeUndefined();
      expect(zeile.eigeneWerte).toBeUndefined();
    }
  });
});
