/** Die Summen der eigenen Zahlspalten je Bereich und gesamt (KONZEPT-S1-AUSBAU.md §5). */

import { describe, expect, it } from "vitest";

import { abschnittAngelegt, anlageEreignis } from "../pruefhilfen/ereignisbau.js";
import { Zuglage } from "../pruefhilfen/zuglage.js";
import { einheitentabelle } from "./tabelle.js";

function lage(): Zuglage {
  const l = new Zuglage().grundlage();
  l.nimm((h, n) => abschnittAngelegt(h, n, { abschnittId: "A1", name: "Unterabschnitt", abschnittstyp: "EINSATZORT", reihenfolge: 1, parentId: "A" }));
  l.einheit("E1").einheit("E2", undefined, { abschnittId: "A1" }).einheit("E3", undefined, { abschnittId: "B" }).einheit("E4");
  l.nimm((h, n) => anlageEreignis(h, n, "SpalteAngelegt", { spalteId: "S", name: "Säcke", art: "ZAHL", reihenfolge: 1 }));
  l.nimm((h, n) => anlageEreignis(h, n, "SpalteAngelegt", { spalteId: "T", name: "Ort", art: "TEXT", reihenfolge: 2 }));
  for (const [einheitId, neu] of [["E1", 0.1], ["E2", 0.2], ["E3", 5], ["E4", 100]] as const) l.feld("SpaltenwertGesetzt", { einheitId, spalteId: "S" }, neu, null);
  return l.feld("EinheitEntfernt", { einheitId: "E4" }, true);
}

describe("Die Summen der eigenen Zahlspalten", () => {
  it("zählen Unterabschnitte mit, entfernte Einheiten nicht, und runden Kommazahlen", () => {
    const ausschnitt = einheitentabelle(lage().falte(), { gliederung: true, mitStillgelegten: true });
    expect(ausschnitt.zeilen).toHaveLength(4);
    expect(ausschnitt.spaltensummen?.gesamt).toEqual({ S: 5.3 });
    expect(ausschnitt.spaltensummen?.jeBereich).toMatchObject({ A: { S: 0.3 }, A1: { S: 0.2 }, B: { S: 5 } });
    // Niemand hat dort etwas gemeldet: keine Null, sondern keine Angabe.
    expect(ausschnitt.spaltensummen?.jeBereich?.["R"]).toEqual({});
  });

  it("rechnen über alle Treffer und nicht über den übertragenen Ausschnitt", () => {
    const ausschnitt = einheitentabelle(lage().falte(), { gliederung: true, anzahl: 1 });
    expect(ausschnitt.zeilen).toHaveLength(1);
    expect(ausschnitt.spaltensummen).toMatchObject({ gesamt: { S: 5.3 }, jeBereich: { B: { S: 5 } } });
  });

  it("folgen dem Filter und fehlen ohne eigene Spalten", () => {
    expect(einheitentabelle(lage().falte(), { abschnittId: "B" }).spaltensummen).toEqual({ gesamt: { S: 5 } });
    expect(einheitentabelle(new Zuglage().grundlage().einheit("E1").falte(), {})).not.toHaveProperty("spaltensummen");
  });
});
