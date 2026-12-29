/** Die Schrittbauer der Züge und die Zeiten der Einbuchung liefern Entwürfe, die ihr Schema annimmt. */

import { describe, expect, it } from "vitest";

import { KATALOG } from "@s1/domaene";

import { aufteilung, zusammenfuehrung } from "./bedienschritte.js";
import { einbuchungsschritte } from "./einbuchungsschritte.js";
import { einheitsanlage } from "./einheitsanlage.js";
import type { Entwurf } from "./index.js";
import { loesung, staerkeQuelleSetzen, zugEinbuchung, zuordnung } from "./zugschritte.js";

const ZEIT = "2026-12-29T08:00:00.000Z";

function gueltig(entwuerfe: readonly Entwurf[]): boolean {
  return entwuerfe.every((e) => KATALOG.get(e.typ)?.schema.safeParse(e.nutzlast).success === true);
}

describe("Zuordnen und Lösen", () => {
  it("schreibt je Einheit den gesehenen Zug und lässt aus, wer schon dort ist, und den Zug selbst", () => {
    const schritte = zuordnung([{ einheitId: "G1" }, { einheitId: "G2", zugId: "ALT" }, { einheitId: "G3", zugId: "Z" }, { einheitId: "Z" }], "Z");
    expect(schritte.map((s) => [(s.nutzlast as { einheitId: string }).einheitId, s.vorher, s.neu])).toEqual([["G1", null, "Z"], ["G2", "ALT", "Z"]]);
    expect(gueltig(schritte)).toBe(true);
  });

  it("löst nur, wer einen Zug hat", () => {
    const schritte = loesung([{ einheitId: "G1", zugId: "Z" }, { einheitId: "G2" }]);
    expect(schritte).toEqual([{ typ: "EinheitStammdatenGeaendert", nutzlast: { einheitId: "G1", feld: "uebergeordneteEinheitId" }, vorher: "Z", neu: null }]);
  });

  it("setzt die Stärkequelle und nimmt sie zurück", () => {
    const schritte = [staerkeQuelleSetzen("Z", null, "TEILE"), staerkeQuelleSetzen("Z", "TEILE", null)];
    expect(schritte.map((s) => s.neu)).toEqual(["TEILE", null]);
    expect(gueltig(schritte)).toBe(true);
  });

  it("legt eine Teileinheit gleich in ihrem Zug an", () => {
    const anlage = einheitsanlage({ einheitId: "G1", abschnittId: "A", bezeichnung: "Gruppe", organisation: "THW", ebene: "GRUPPE", staerke: { fuehrer: 0, unterfuehrer: 1, mannschaft: 8 }, reihenfolge: 0, uebergeordneteEinheitId: "Z" });
    expect(anlage.nutzlast).toMatchObject({ uebergeordneteEinheitId: "Z" });
    expect(gueltig([anlage])).toBe(true);
  });
});

describe("Teileinheiten mitnehmen", () => {
  it("schreibt je Einheit nur, was sich ändert, mit ihrem eigenen Vorher-Wert", () => {
    const schritte = zugEinbuchung(
      { einheitId: "Z", abschnittId: "A", status: "IM_EINSATZ" },
      [{ einheitId: "G1", abschnittId: "B", status: "IM_EINSATZ" }, { einheitId: "G2", abschnittId: "C", status: "RUHE" }],
      { abschnittId: "C", status: "RUHE", statusZeit: ZEIT },
    );
    expect(schritte.map((s) => [s.typ, (s.nutzlast as { einheitId: string }).einheitId, s.vorher])).toEqual([
      ["EinheitVerschoben", "Z", "A"], ["StatusGesetzt", "Z", "IM_EINSATZ"], ["EinheitVerschoben", "G1", "B"], ["StatusGesetzt", "G1", "IM_EINSATZ"],
    ]);
    expect(gueltig(schritte)).toBe(true);
  });
});

describe("Statuszeit und „OV verlassen“", () => {
  it("datiert nur den Statuswechsel und schreibt ohne Angabe kein ereignisZeit", () => {
    const [mit] = einbuchungsschritte({ einheitId: "E", status: "RUHE" }, { status: "IM_EINSATZ", statusZeit: ZEIT });
    expect(mit).toMatchObject({ typ: "StatusGesetzt", nutzlast: { einheitId: "E", ereignisZeit: ZEIT } });
    const [ohne] = einbuchungsschritte({ einheitId: "E", status: "RUHE" }, { status: "IM_EINSATZ" });
    expect(ohne?.nutzlast).toEqual({ einheitId: "E" });
    expect(einbuchungsschritte({ einheitId: "E", status: "RUHE" }, { status: "RUHE", statusZeit: ZEIT })).toEqual([]);
  });

  it("setzt und berichtigt „OV verlassen“ mit dem gesehenen Wert", () => {
    const [neu] = einbuchungsschritte({ einheitId: "E" }, { ovVerlassenAm: ZEIT });
    expect(neu).toEqual({ typ: "ZeitpunktGesetzt", nutzlast: { einheitId: "E", feld: "ovVerlassenAm" }, vorher: null, neu: ZEIT });
    const [anders] = einbuchungsschritte({ einheitId: "E", ovVerlassenAm: "2026-12-29T07:00:00.000Z" }, { ovVerlassenAm: ZEIT });
    expect(anders?.vorher).toBe("2026-12-29T07:00:00.000Z");
    expect(einbuchungsschritte({ einheitId: "E", ovVerlassenAm: ZEIT }, { ovVerlassenAm: ZEIT })).toEqual([]);
  });
});

describe("Aufteilen und Zusammenführen einer nicht zählenden Teileinheit", () => {
  const teil = { einheitId: "G1", staerke: { fuehrer: 0, unterfuehrer: 0, mannschaft: 0 }, gemeldeteStaerke: { fuehrer: 0, unterfuehrer: 1, mannschaft: 8 }, uebergeordnet: { id: "Z", name: "Zug" } } as never;

  it("schreibt die gemeldete Stärke als gesehenen Wert, nicht die Null, und bleibt im Zug", () => {
    const geteilt = aufteilung({ quelle: teil, neueEinheitId: "T", bezeichnung: "Trupp", abgeteilteStaerke: { fuehrer: 0, unterfuehrer: 0, mannschaft: 3 }, abschnittId: "A", reihenfolge: 1, organisation: "THW", ebene: "TRUPP" });
    expect(geteilt.nutzlast).toMatchObject({ gesehen: { unterfuehrer: 1, mannschaft: 8 }, neueEinheit: { uebergeordneteEinheitId: "Z" } });
    expect(zusammenfuehrung("G2", [teil]).nutzlast).toMatchObject({ quellen: [{ einheitId: "G1", gesehen: { unterfuehrer: 1, mannschaft: 8 } }] });
    expect(gueltig([geteilt])).toBe(true);
  });
});
