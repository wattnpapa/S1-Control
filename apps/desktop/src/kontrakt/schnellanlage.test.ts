import { describe, expect, it } from "vitest";

import { funkrufnameDerAnlage, funkrufwirkung } from "./schnellanlage.js";

describe("Funkrufname der Anlage", () => {
  it("legt zu einer Fahrzeugkennzahl das Fahrzeug mit strukturiertem Funkrufnamen an", () => {
    expect(funkrufnameDerAnlage("E-1", "F-1", "musterstadt 22 / 51")).toEqual({
      typ: "FahrzeugAngelegt",
      nutzlast: {
        fahrzeugId: "F-1",
        einheitId: "E-1",
        typ: "GKW",
        funkrufname: { kennwort: "Heros", eigenerStandort: true, ort: "Musterstadt", teile: [22, 51] },
        status: "EINSATZBEREIT",
      },
    });
  });

  it("trägt Funktionen, Teileinheiten und fremde Rufnamen an der Einheit ein", () => {
    expect(funkrufnameDerAnlage("E-1", "F-1", "Heros Musterstadt 24/91")).toMatchObject({
      typ: "EinheitStammdatenGeaendert",
      nutzlast: { einheitId: "E-1", feld: "funkrufnameOverride" },
      neu: "Heros Musterstadt 24/91",
    });
    expect(funkrufwirkung("Heros Musterstadt 24/00")).toEqual({ art: "EINHEIT", text: "Heros Musterstadt 24" });
    expect(funkrufwirkung("  Florian  Musterstadt 1/44/1 ")).toEqual({ art: "EINHEIT", text: "Florian Musterstadt 1/44/1" });
  });

  it("macht aus einem leeren Feld keinen Schritt", () => {
    expect(funkrufnameDerAnlage("E-1", "F-1", "  ")).toBeUndefined();
  });
});
