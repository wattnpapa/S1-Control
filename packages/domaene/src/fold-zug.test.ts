/** Züge und Teileinheiten (KONZEPT-S1-AUSBAU.md §3): jeder Kopf zählt genau einmal. */

import { describe, expect, it } from "vitest";

import { einsatzGesamtstaerke, abschnittStaerke, kosten, logistik, matrixStatus, uebernachtung, imDruckSichtbar } from "./kennzahlen.js";
import { anlageEreignis, staerke } from "./pruefhilfen/ereignisbau.js";
import { Zuglage } from "./pruefhilfen/zuglage.js";
import type { Hlc } from "./hlc.js";
import type { Staerke } from "./werte.js";
import type { Zustand } from "./zustand.js";

const NULL = staerke(0, 0, 0);

function koepfe(zustand: Zustand): number {
  const { fuehrer, unterfuehrer, mannschaft } = einsatzGesamtstaerke(zustand).gesamt;
  return fuehrer + unterfuehrer + mannschaft;
}

/** Ein Zug 1/3/20 mit zwei Gruppen 0/2/7 und 0/1/8; der Zug meldet selbst. */
function zug(): Zuglage {
  return new Zuglage().grundlage().einheit("Z", staerke(1, 3, 20)).einheit("G1", staerke(0, 2, 7)).einheit("G2", staerke(0, 1, 8)).zuordnen("G1", "Z").zuordnen("G2", "Z");
}

describe("Die Stärkequelle eines Zuges", () => {
  it("zählt mit EIGEN den Zug und nicht die Teileinheiten", () => {
    const z = zug().falte();
    expect(koepfe(z)).toBe(24);
    expect(z.einheiten["Z"]).toMatchObject({ teileinheitIds: ["G1", "G2"], wirksameStaerkeQuelle: "EIGEN", staerkeZaehlt: true, wirksameStaerke: staerke(1, 3, 20) });
    expect(z.einheiten["G1"]).toMatchObject({ wirksameUebergeordneteId: "Z", staerkeZaehlt: false, wirksameStaerke: NULL, gemeldeteStaerke: staerke(0, 2, 7), wirksameStaerkeRechnerisch: staerke(0, 2, 7) });
  });

  it("zählt mit TEILE die Teileinheiten und nicht den Zug", () => {
    const z = zug().quelle("Z", "TEILE").falte();
    expect(koepfe(z)).toBe(18);
    expect(z.einheiten["Z"]).toMatchObject({ staerkeZaehlt: false, wirksameStaerke: NULL, gemeldeteStaerke: staerke(1, 3, 20) });
    expect(z.einheiten["G2"]?.staerkeZaehlt).toBe(true);
  });

  it("nimmt ohne Angabe TEILE, wenn der Zug keine eigene Zahl gemeldet hat", () => {
    const z = new Zuglage().grundlage().einheit("Z", NULL).einheit("G1").zuordnen("G1", "Z").falte();
    expect(z.einheiten["Z"]?.wirksameStaerkeQuelle).toBe("TEILE");
    expect(koepfe(z)).toBe(9);
  });

  it("nimmt Zug und Quelle auch aus der Anlage", () => {
    const z = new Zuglage().grundlage().einheit("Z", staerke(1, 0, 0), { staerkeQuelle: "TEILE" }).einheit("G1", undefined, { uebergeordneteEinheitId: "Z" }).falte();
    expect(koepfe(z)).toBe(9);
    expect(z.hinweise).toEqual([]);
  });

  it("behandelt eine unbekannte Quelle wie keine und meldet sie (§3.7)", () => {
    const z = zug().quelle("Z", "NEUERES").falte();
    expect(z.einheiten["Z"]?.wirksameStaerkeQuelle).toBe("EIGEN");
    expect(koepfe(z)).toBe(24);
    expect(z.hinweise.map((h) => h.feldpfad)).toContain("einheit/Z/staerkeQuelle");
  });
});

describe("Zug und Teileinheit stehen nicht am selben Ort", () => {
  it("zählt den Zug in seinem Abschnitt und die Teileinheit in keinem", () => {
    const z = zug().feld("EinheitVerschoben", { einheitId: "G1" }, "B", "A").falte();
    expect(abschnittStaerke(z, "A")).toEqual(staerke(1, 3, 20));
    expect(abschnittStaerke(z, "B")).toEqual(NULL);
    expect(imDruckSichtbar(z, "B")).toBe(true);
    expect(koepfe(z)).toBe(24);
  });

  it("zählt mit TEILE jede Teileinheit dort und in dem Status, in dem sie steht", () => {
    const z = zug().quelle("Z", "TEILE").feld("EinheitVerschoben", { einheitId: "G1" }, "B", "A").feld("StatusGesetzt", { einheitId: "G1" }, "RUHE", "IM_EINSATZ").falte();
    expect(abschnittStaerke(z, "A")).toEqual(staerke(0, 1, 8));
    expect(abschnittStaerke(z, "B")).toEqual(staerke(0, 2, 7));
    const status = matrixStatus(z);
    expect(status["IM_EINSATZ"]?.gesamt).toBe(9);
    expect(status["RUHE"]?.gesamt).toBe(9);
  });
});

describe("Teil und Zug verlassen die Lage", () => {
  it("lässt mit einer entfernten Teileinheit die Zahl des Zuges stehen", () => {
    const z = zug().feld("EinheitEntfernt", { einheitId: "G1" }, true).falte();
    expect(z.einheiten["Z"]?.teileinheitIds).toEqual(["G2"]);
    expect(koepfe(z)).toBe(24);
  });

  it("lässt die Teileinheiten wieder selbst zählen, wenn der Zug entfernt wird, und wieder nicht, wenn er zurückkommt", () => {
    const lage = zug().feld("EinheitEntfernt", { einheitId: "Z" }, true);
    expect(koepfe(lage.falte())).toBe(18);
    expect(lage.falte().einheiten["G1"]).toMatchObject({ staerkeZaehlt: true });
    expect(lage.falte().einheiten["G1"]?.wirksameUebergeordneteId).toBeUndefined();
    expect(koepfe(lage.feld("EinheitWiederhergestellt", { einheitId: "Z" }, false).falte())).toBe(24);
  });

  it("zählt nach dem Lösen die Einheit wieder selbst", () => {
    expect(koepfe(zug().zuordnen("G1", null).falte())).toBe(33);
  });

  it("führt eine aufgegangene Einheit weder als Zug noch als Teileinheit", () => {
    const z = zug()
      .nimm((h, n) => zusammen(h, n, "G2", "G1", staerke(0, 2, 7)))
      .falte();
    expect(z.einheiten["Z"]?.teileinheitIds).toEqual(["G2"]);
    expect(z.einheiten["G2"]?.gemeldeteStaerke).toEqual(staerke(0, 3, 15));
    expect(koepfe(z)).toBe(24);
  });

  it("lässt die Teileinheiten selbst zählen, wenn ihr Zug in einer anderen Einheit aufgeht", () => {
    const z = new Zuglage().grundlage().einheit("Z", NULL).einheit("E").einheit("G1").zuordnen("G1", "Z").nimm((h, n) => zusammen(h, n, "E", "Z", NULL)).falte();
    expect(z.einheiten["G1"]?.wirksameUebergeordneteId).toBeUndefined();
    expect(koepfe(z)).toBe(18);
  });
});

function zusammen(h: Hlc, n: number, zielEinheitId: string, einheitId: string, gesehen: Staerke) {
  return anlageEreignis(h, n, "EinheitZusammengefuehrt", { zielEinheitId, quellen: [{ einheitId, gesehen }] });
}

describe("Drei Ebenen", () => {
  const verband = () => zug().einheit("V", staerke(3, 5, 40)).zuordnen("Z", "V");

  it("zählt nur den obersten Verband mit eigener Zahl", () => {
    const z = verband().falte();
    expect(koepfe(z)).toBe(48);
    expect(["Z", "G1", "G2"].map((id) => z.einheiten[id]?.staerkeZaehlt)).toEqual([false, false, false]);
  });

  it("geht mit TEILE eine Ebene tiefer und hält dort beim Zug mit eigener Zahl", () => {
    expect(koepfe(verband().quelle("V", "TEILE").falte())).toBe(24);
  });

  it("geht mit TEILE auf beiden Ebenen bis zu den Gruppen", () => {
    expect(koepfe(verband().quelle("V", "TEILE").quelle("Z", "TEILE").falte())).toBe(18);
  });
});

describe("Zyklen und unbekannte Züge", () => {
  it("löst einen Zyklus aus gleichzeitigen Zuordnungen, indem die jüngste Kante fällt", () => {
    const basis = new Zuglage().grundlage().einheit("E1").einheit("E2");
    const anderer = new Zuglage("bb", 50).zuordnen("E2", "E1");
    basis.zuordnen("E1", "E2");
    basis.ereignisse.push(...anderer.ereignisse);
    const z = basis.falte();
    expect(z.einheiten["E1"]?.wirksameUebergeordneteId).toBe("E2");
    expect(z.einheiten["E2"]?.wirksameUebergeordneteId).toBeUndefined();
    // Die Meldung bleibt stehen, nur die Wirkung fällt.
    expect(z.einheiten["E2"]?.uebergeordneteEinheitId?.wert).toBe("E1");
    expect(z.hinweise).toContainEqual(expect.objectContaining({ art: "zyklusAufgeloest", feldpfad: "einheit/E2/uebergeordneteEinheitId", gewuenschterParentId: "E1" }));
    expect(koepfe(z)).toBe(9);
  });

  it("löst die Zuordnung zu sich selbst", () => {
    const z = new Zuglage().grundlage().einheit("E1").zuordnen("E1", "E1").falte();
    expect(z.einheiten["E1"]?.wirksameUebergeordneteId).toBeUndefined();
    expect(koepfe(z)).toBe(9);
  });

  it("meldet einen unbekannten Zug und lässt die Einheit selbst zählen", () => {
    const z = new Zuglage().grundlage().einheit("E1").zuordnen("E1", "GIBTSNICHT").falte();
    expect(z.hinweise).toContainEqual(expect.objectContaining({ art: "fremdreferenzUnbekannt", verweistAuf: "GIBTSNICHT" }));
    expect(koepfe(z)).toBe(9);
  });
});

describe("Verpflegung, Übernachtung und Kosten zählen dieselben Köpfe einmal", () => {
  it("führt eine nicht zählende Einheit mit null, auch mit eigenen Angaben", () => {
    const z = zug().feld("LogistikGesetzt", { einheitId: "G1", feld: "vegetarisch" }, 4).feld("LogistikGesetzt", { einheitId: "G1", feld: "uebernachtungM" }, 9).falte();
    const g1 = z.einheiten["G1"];
    if (g1 === undefined) throw new Error("G1 fehlt");
    expect(logistik(z, g1)).toEqual({ weiblich: 0, divers: 0, maennlich: 0, vegetarisch: 0, vegan: 0 });
    expect(uebernachtung(z, g1)).toEqual({ m: 0, w: 0, d: 0 });
    expect(Object.values(kosten(z, g1)).every((k) => k === 0)).toBe(true);
  });
});
