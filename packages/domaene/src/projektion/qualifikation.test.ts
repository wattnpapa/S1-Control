import { describe, expect, it } from "vitest";

import type { PersonZustand } from "../zustand.js";
import { fahrerlaubnisseDer, qualifikationenAus } from "./qualifikation.js";

const werte = (text: string, art: "funktion" | "zusatz" = "zusatz") => qualifikationenAus(text, art).map((w) => w.wert);

const person = (felder: Record<string, readonly string[]>) =>
  Object.fromEntries(Object.entries(felder).map(([feld, wert]) => [feld, { wert }])) as unknown as PersonZustand;

describe("Schreibweisen derselben Qualifikation", () => {
  it.each([
    ["AGT", ["agt", "Atemschutzgeräteträger", "Atemschutzgeräteträgerin", "Atemschutzgeräteträger/in", "Atemschutzgeräteträger/-in"]],
    ["Spr", ["Sprechfunker", "Sprechfunker/-in", "Sprechfunker:in"]],
    ["SanHe", ["Sanitätshelfer", "Sanitätshelfer*in", "Sanitaetshelfer"]],
    ["BoFü", ["Bootsführer/-in", "Bootsführerin"]],
    ["Koch", ["Koch/Köchin", "Köchin"]],
    ["Bed. Ladekran", ["Bediener/in Ladekran", "Bediener Ladekran"]],
  ])("%s", (kurz, formen) => {
    expect(formen.map((f) => werte(f))).toEqual(formen.map(() => [`q:${kurz}`]));
  });

  it("zeigt Langname und Kürzel", () => {
    expect(qualifikationenAus("AGT", "funktion")[0]?.titel).toBe("Atemschutzgeräteträger/in (AGT)");
  });

  it("legt nur zusammen, was das Vokabular belegt", () => {
    expect(werte("Bootsführerschein")).not.toEqual(werte("BoFü"));
    expect(werte("Maschinist")).not.toEqual(werte("Masch. NEA"));
    expect(werte("he", "funktion")).not.toEqual(werte("He", "funktion"));
  });

  it("liest das Fahrzeug hinter einer Funktion nicht als Teil der Qualifikation", () => {
    expect(werte("Truppführer/-in (HLF 10)", "funktion")).toEqual(["q:TrFü"]);
    expect(werte("Einheitsführer/-in (MTW)", "funktion")).toEqual(werte("Einheitsführer/-in (Kombi)", "funktion"));
  });

  it("erkennt ein Kürzel in der Klammer und behält den Eintrag", () => {
    expect(werte("Feuerwehr-Doppelmitglied (AGT)")).toEqual(["t:feuerwehr doppelmitglied agt", "q:AGT"]);
    expect(qualifikationenAus("Chemielaborant (Beruf)", "zusatz")[0]?.titel).toBe("Chemielaborant (Beruf)");
  });
});

describe("Fahrerlaubnis", () => {
  const klassen = (p: PersonZustand) => fahrerlaubnisseDer(p).map((w) => w.wert);

  it("schließt die kleineren Klassen ein, aber keine größeren", () => {
    expect(klassen(person({ fahrerlaubnisse: ["CE"] }))).toEqual(expect.arrayContaining(["CE", "C", "C1", "BE", "B"]));
    expect(klassen(person({ fahrerlaubnisse: ["C"] }))).not.toContain("CE");
    expect(klassen(person({ fahrerlaubnisse: ["C"] }))).not.toContain("BE");
  });

  it("liest die Klasse aus „Kraftfahrer/in CE“", () => {
    expect(klassen(person({ funktionen: ["Kraftfahrer/in CE"] }))).toContain("CE");
    expect(klassen(person({ zusatzqualifikationen: ["Berufskraftfahrer (Beruf)"] }))).toEqual([]);
  });

  it("übersteht beschädigte Felder", () => {
    expect(klassen({ fahrerlaubnisse: { wert: "CE" }, funktionen: { wert: [3, null] } } as unknown as PersonZustand)).toEqual([]);
  });
});
