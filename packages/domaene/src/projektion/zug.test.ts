import { describe, expect, it } from "vitest";

import { staerke } from "../pruefhilfen/ereignisbau.js";
import { Zuglage } from "../pruefhilfen/zuglage.js";
import { gemeldeteStaerkeDerZeile, moeglicheZuege, einheitentabelle, tagebuchausschnitt, zusammenfuehrungPruefen } from "./index.js";

const zug = () => new Zuglage().grundlage().einheit("Z", staerke(1, 3, 20)).einheit("G1", staerke(0, 2, 7)).einheit("G2").einheit("F", staerke(0, 1, 2)).zuordnen("G1", "Z").zuordnen("G2", "Z");

describe("Die Tabellenzeile", () => {
  it("zeigt die gemeldete Zahl, summiert die wirksame und nennt Zug und Teile", () => {
    const zeilen = einheitentabelle(zug().falte()).zeilen;
    const g1 = zeilen.find((z) => z.einheitId === "G1");
    expect(g1).toMatchObject({ staerke: staerke(0, 0, 0), gesamt: 0, gemeldeteStaerke: staerke(0, 2, 7), staerkeZaehlt: false, uebergeordnet: { id: "Z", name: "Einheit Z" } });
    expect(g1?.zellen.staerke?.text).toContain("2");
    expect(g1 === undefined ? undefined : gemeldeteStaerkeDerZeile(g1)).toEqual(staerke(0, 2, 7));
    expect(zeilen.find((z) => z.einheitId === "Z")).toMatchObject({ teileinheitIds: ["G1", "G2"], teileinheitenSumme: staerke(0, 3, 15), wirksameStaerkeQuelle: "EIGEN" });
    expect(zeilen.reduce((n, z) => n + z.gesamt, 0)).toBe(27);
    expect(g1?.statusSeit).toBeDefined();
  });
});

describe("Die Auswahl eines Zuges", () => {
  it("bietet weder die Einheit selbst noch ihre Teileinheiten an und stellt Züge voran", () => {
    const z = zug().falte();
    expect(moeglicheZuege(z, ["Z"]).map((w) => w.id)).toEqual(["F"]);
    expect(moeglicheZuege(z, ["F"]).map((w) => w.id)).toEqual(["Z", "G1", "G2"]);
  });
});

describe("Die Prüfung vor dem Zusammenführen", () => {
  it("lässt zu, was die Summe nicht ändert", () => {
    const z = zug().einheit("F2").falte();
    expect(zusammenfuehrungPruefen(z, "F", ["F2"])).toBeUndefined();
    expect(zusammenfuehrungPruefen(z, "G1", ["G2"])).toBeUndefined();
  });

  it("weist ab, was Köpfe verdoppelte oder verlöre", () => {
    const z = zug().falte();
    expect(zusammenfuehrungPruefen(z, "F", ["G1"])).toMatch(/doppelt/);
    expect(zusammenfuehrungPruefen(z, "G1", ["F"])).toMatch(/fielen aus der Lage/);
    // Mit dem Zug fielen seine Teileinheiten in die eigene Zählung zurück.
    expect(zusammenfuehrungPruefen(z, "F", ["Z"])).toMatch(/zuerst „Einheit F“ zuordnen/);
    expect(zusammenfuehrungPruefen(zug().zuordnen("G1", "F").zuordnen("G2", "F").falte(), "F", ["Z"])).toBeUndefined();
  });
});

describe("Das Tagebuch", () => {
  it("nennt Zug, Stärkequelle und Spalte in Klartext", () => {
    const l = zug().quelle("Z", "TEILE").zuordnen("G1", null);
    const texte = tagebuchausschnitt(l.falte(), l.ereignisse).zeilen.map((t) => t.satz);
    expect(texte.some((t) => t.includes("gehört zu Einheit Z"))).toBe(true);
    expect(texte.some((t) => t.includes("aus dem Zug gelöst"))).toBe(true);
    expect(texte.some((t) => t.includes("Summe der Teileinheiten"))).toBe(true);
    expect(texte.join(" ")).not.toMatch(/uebergeordneteEinheitId|staerkeQuelle|TEILE/);
  });
});
