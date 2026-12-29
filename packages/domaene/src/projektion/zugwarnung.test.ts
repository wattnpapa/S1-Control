import { describe, expect, it } from "vitest";

import { zaehlstand } from "../kennzahlen.js";
import { staerke } from "../pruefhilfen/ereignisbau.js";
import { Zuglage } from "../pruefhilfen/zuglage.js";
import { einheitentabelle, zugwarnungText, zugwarnungen } from "./index.js";

/** Zug mit eigener Zahl 1/3/20 im Status `zugstatus`, zwei Teileinheiten vor Ort. */
const lage = (zugstatus: string) =>
  new Zuglage().grundlage()
    .einheit("Z", staerke(1, 3, 20), { status: zugstatus })
    .einheit("G1", staerke(0, 2, 7)).einheit("G2", staerke(0, 1, 5))
    .zuordnen("G1", "Z").zuordnen("G2", "Z");

describe("Fehlende Köpfe in der Ist-Stärke", () => {
  it.each(["ANMARSCH", "ANGEFORDERT", "RUECKMARSCH"])("warnt, wenn der Zug auf %s steht und Teileinheiten vor Ort sind", (status) => {
    const zustand = lage(status).falte();
    expect(zaehlstand(zustand).ist).toEqual(staerke(0, 0, 0));
    expect(zugwarnungen(zustand)).toMatchObject([{ zugId: "Z", zug: "Einheit Z", koepfe: 15, teile: [{ id: "G1" }, { id: "G2" }] }]);
  });

  it("warnt auch, wenn der Zug im Archiv steht, und nennt den Abschnitt", () => {
    const zustand = lage("IM_EINSATZ").feld("EinheitVerschoben", { einheitId: "Z" }, "R").falte();
    expect(zugwarnungen(zustand)[0]?.stand).toBe("Abschnitt „Abschnitt R“");
  });

  it("schweigt, wenn der Zug zählt, die Teileinheiten zählen oder niemand vor Ort ist", () => {
    expect(zugwarnungen(lage("IM_EINSATZ").falte())).toEqual([]);
    expect(zugwarnungen(lage("ANMARSCH").quelle("Z", "TEILE").falte())).toEqual([]);
    const alleUnterwegs = lage("ANMARSCH").feld("StatusGesetzt", { einheitId: "G1" }, "ANMARSCH").feld("StatusGesetzt", { einheitId: "G2" }, "ANMARSCH");
    expect(zugwarnungen(alleUnterwegs.falte())).toEqual([]);
  });

  it("zählt die Köpfe tieferer Ebenen nur einmal", () => {
    const zustand = lage("ANMARSCH").einheit("T", staerke(0, 0, 3)).zuordnen("T", "G1").falte();
    expect(zugwarnungen(zustand)[0]?.koepfe).toBe(15);
  });

  it("steht am Zug und an jeder Teileinheit vor Ort, sonst nirgends", () => {
    const zustand = lage("ANMARSCH").einheit("F").feld("StatusGesetzt", { einheitId: "G2" }, "ANMARSCH").falte();
    const mit = einheitentabelle(zustand).zeilen.filter((z) => z.zugwarnung !== undefined).map((z) => z.einheitId);
    expect(mit).toEqual(["Z", "G1"]);
  });

  it("sagt im Klartext, was fehlt und warum", () => {
    const warnung = zugwarnungen(lage("ANMARSCH").falte())[0];
    expect(warnung === undefined ? "" : zugwarnungText(warnung)).toBe(
      "15 Köpfe fehlen in der Ist-Stärke: „Einheit G1“, „Einheit G2“ sind vor Ort, gezählt wird aber beim Zug „Einheit Z“, und der steht auf Status „Anmarsch“.",
    );
  });
});

describe("Teileinheiten unter ihrem Zug", () => {
  const reihe = (l: Zuglage, optionen = {}) => einheitentabelle(l.falte(), optionen).zeilen.map((z) => `${"·".repeat(z.zugTiefe ?? 0)}${z.einheitId}`);

  it("rückt sie im selben Abschnitt ein, auch wenn andere Einheiten dazwischen lagen", () => {
    const l = new Zuglage().grundlage().einheit("G1").einheit("F").einheit("Z").einheit("T").zuordnen("G1", "Z").zuordnen("T", "G1");
    expect(reihe(l)).toEqual(["F", "Z", "·G1", "··T"]);
    expect(reihe(l, { gliederung: true, ohneLeereBereiche: true })).toEqual(["F", "Z", "·G1", "··T"]);
  });

  it("lässt sie in ihrem Abschnitt, wenn der Zug woanders steht oder nicht in der Liste ist", () => {
    const l = new Zuglage().grundlage().einheit("G1").einheit("Z", undefined, { abschnittId: "B" }).zuordnen("G1", "Z");
    expect(reihe(l)).toEqual(["G1", "Z"]);
    expect(reihe(l, { abschnittId: "A" })).toEqual(["G1"]);
  });
});
