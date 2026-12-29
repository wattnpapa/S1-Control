import { describe, expect, it } from "vitest";

import { projektion } from "@s1/domaene";

import { FILTERMERKMALE_LISTE, GRUPPENMERKMALE_LISTE, zRuf } from "./index.js";

describe("Filter und Gruppierung im Kontrakt", () => {
  it("führt dieselben Merkmale wie die Projektion", () => {
    expect(FILTERMERKMALE_LISTE).toEqual(projektion.FILTERMERKMALE);
    expect(GRUPPENMERKMALE_LISTE).toEqual(projektion.GRUPPENMERKMALE);
  });

  it("nimmt den Ruf mit und ohne die neuen Felder an und weist ein unbekanntes Merkmal ab", () => {
    const ruf = { art: "tabelleAnfordern", akteId: "akte-1", von: 0, anzahl: 100 };
    expect(zRuf.safeParse(ruf).success).toBe(true);
    expect(zRuf.safeParse({ ...ruf, filter: [{ merkmal: "qualifikation", werte: ["q:AGT"] }], gruppierung: { nach: "herkunft" }, zugeklappt: [""] }).success).toBe(true);
    expect(zRuf.safeParse({ ...ruf, filter: [{ merkmal: "schuhgroesse", werte: [] }] }).success).toBe(false);
  });
});
