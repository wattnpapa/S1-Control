import { describe, expect, it } from "vitest";

import { KATALOG } from "@s1/domaene";

import { spalteAendern, spalteAnlegen, spalteAusblenden, spalteEinblenden, spaltenwertAus, spaltenwertSetzen } from "./spaltenschritte.js";

describe("Die Schrittbauer der eigenen Spalten", () => {
  it("liefern Entwürfe, die das Schema ihrer Art annimmt", () => {
    const schritte = [
      spalteAnlegen("S1", " Quartier ", "TEXT", 1),
      spalteAendern("S1", "name", { vorher: "Quartier", neu: "Unterkunft " }),
      spalteAusblenden("S1"),
      spalteEinblenden("S1"),
      spaltenwertSetzen("E1", "S1", { vorher: null, neu: "Halle" }),
    ];
    for (const s of schritte) expect(KATALOG.get(s.typ)?.schema.safeParse(s.nutzlast).success, s.typ).toBe(true);
    expect(schritte[0]?.nutzlast).toMatchObject({ name: "Quartier" });
    expect(schritte[1]?.neu).toBe("Unterkunft");
  });

  it("lesen eine Eingabe in den Wert der Art; leer ist null, Unpassendes undefined", () => {
    expect(spaltenwertAus("ZAHL", "1,5")).toBe(1.5);
    expect(spaltenwertAus("ZAHL", "1.5")).toBe(1.5);
    expect(spaltenwertAus("ZAHL", "-3")).toBe(-3);
    expect(spaltenwertAus("ZAHL", "1.200,5")).toBeUndefined();
    // Eintausendfünfhundert mit Tausenderpunkt darf nicht still zu 1,5 werden.
    expect(spaltenwertAus("ZAHL", "1.500")).toBeUndefined();
    expect(spaltenwertAus("ZAHL", "9".repeat(400))).toBeUndefined();
    expect(spaltenwertAus("ZAHL", "drei")).toBeUndefined();
    expect(spaltenwertAus("JANEIN", "Ja")).toBe(true);
    expect(spaltenwertAus("JANEIN", "n")).toBe(false);
    expect(spaltenwertAus("JANEIN", "vielleicht")).toBeUndefined();
    expect(spaltenwertAus("ZEITPUNKT", "2026-12-29T08:00:00.000Z")).toBe("2026-12-29T08:00:00.000Z");
    expect(spaltenwertAus("ZEITPUNKT", "08:00")).toBeUndefined();
    expect(spaltenwertAus("TEXT", "  ")).toBeNull();
  });
});
