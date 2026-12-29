/**
 * Filter, Gruppierung und Detailansicht der Einheitentabelle
 * (KONZEPT-S1-AUSBAU.md §6). Die Attrappe rechnet mit der echten Projektion:
 * Geprüft wird, was jemand am Bildschirm liest, nachdem er filtert.
 */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { projektion, type Zustand } from "@s1/domaene";

import { anlageEreignis, staerke } from "../../../../packages/domaene/src/pruefhilfen/ereignisbau.js";
import { Zuglage } from "../../../../packages/domaene/src/pruefhilfen/zuglage.js";
import type { Ruf } from "../kontrakt/index.js";
import { einheitszeichen } from "./einheitszeichen.js";
import { sucheInAuswahl } from "./Filtermenue.js";
import { Lage } from "./Lage.js";
import { useLaden } from "./laden.js";
import { baueAttrappe, type Attrappe } from "./pruefhilfen/attrappe.js";
import { DETAILANSICHT } from "./useDetailansicht.js";

const person = (id: string, einheitId: string, funktion: string) => (h: never, n: number) =>
  anlageEreignis(h, n, "PersonHinzugefuegt", {
    personId: id, einheitId, nachname: id, vorname: "Kim", rolle: "MANNSCHAFT", funktionen: [funktion], fahrerlaubnisse: ["CE"],
    geschlecht: "WEIBLICH", ernaehrung: "FLEISCH", kontakte: [], zusatzqualifikationen: [],
  });

function lage(): Zustand {
  return new Zuglage()
    .grundlage()
    .einheit("Z", staerke(1, 3, 20), { bezeichnung: "Technischer Zug" })
    .einheit("B", staerke(0, 2, 7), { bezeichnung: "Bergungsgruppe Varel" })
    .zuordnen("B", "Z")
    .einheit("F", staerke(0, 1, 5), { bezeichnung: "Löschstaffel", organisation: "FEUERWEHR", abschnittId: "B" })
    .nimm(person("p1", "B", "AGT") as never)
    .nimm(person("p2", "F", "AGT") as never)
    .nimm(person("p3", "F", "Koch") as never)
    .nimm((h, n) => anlageEreignis(h, n, "SpalteAngelegt", { spalteId: "S", name: "Pumpen", art: "ZAHL", reihenfolge: 1 }))
    .feld("SpaltenwertGesetzt", { einheitId: "F", spalteId: "S" }, 4)
    .falte();
}

let attrappe: Attrappe;
const aufBlatt = vi.fn();

beforeEach(async () => {
  localStorage.clear();
  aufBlatt.mockClear();
  attrappe = baueAttrappe();
  const zustand = lage();
  attrappe.antwortetMit("tabelleAnfordern", ({ art, akteId, ...optionen }: Extract<Ruf, { art: "tabelleAnfordern" }>) => {
    void art;
    void akteId;
    return { lageZeiger: 1, ...projektion.einheitentabelle(zustand, optionen as projektion.Tabellenoptionen) };
  });
  attrappe.antwortetMit("untertabelleAnfordern", ({ einheitId }) => ({ lageZeiger: 1, einheitId, ...projektion.untertabelle(zustand, einheitId) }));
  attrappe.antwortet("tagebuchAnfordern", {
    lageZeiger: 1, gesamtzahl: 7, von: 0,
    zeilen: [{ ereignisId: "e1", typ: "StatusGesetzt", hlcText: "1", wanduhr: "2026-09-08T08:00:00Z", akteur: "S1", rechner: "r", clientId: "c", satz: "Status: Einsatz" }],
  });
  attrappe.antwortet("ausgabeErzeugen", { pfad: "/x/auswahl_1.html" });
  useLaden.setState({ akteId: "akte-1", lagebild: undefined, baum: undefined, tabelle: undefined, tagebuch: undefined, untertabelle: undefined, tabellenfilter: {}, fehler: undefined, hinweise: [] });
  render(<Lage blatt="lage" aufBlatt={aufBlatt} />);
  await screen.findByText("Technischer Zug");
});

afterEach(cleanup);

async function filtere(suche: string, wert: RegExp): Promise<void> {
  fireEvent.click(screen.getByRole("button", { name: /^Filter/u }));
  fireEvent.change(await screen.findByLabelText("Merkmal oder Wert suchen"), { target: { value: suche } });
  fireEvent.click(await screen.findByRole("checkbox", { name: wert }));
  fireEvent.click(screen.getByRole("button", { name: "Fertig" }));
}

function gruppiere(name: RegExp): void {
  fireEvent.click(screen.getByRole("button", { name: "Gruppieren" }));
  fireEvent.click(screen.getByRole("menuitemcheckbox", { name }));
}

const zeigt = (name: string): boolean => screen.queryAllByRole("cell", { name }).length > 0;

describe("Der Filter", () => {
  it("zeigt die Treffer mit Zählung und sagt, dass es eine Teilmenge ist", async () => {
    await filtere("agt", /Atemschutzgeräteträger/u);
    const band = await screen.findByRole("region", { name: "Filter aktiv" });
    await waitFor(() => {
      expect(band.textContent).toContain("2 Personen vor Ort");
    });
    expect(band.textContent).toContain(projektion.TEILMENGE_TEXT);
    expect(band.textContent).toContain("Stärke 0/1/5 // 6");
    expect(band.textContent).toContain("dazu 9 Köpfe, gezählt beim Zug");
    expect(zeigt("Technischer Zug")).toBe(false);
    // Oben in der Gliederung und unten in der Summenzeile.
    expect(screen.getAllByText("Auswahl: Ist-Stärke")).toHaveLength(2);
  });

  it("holt die Auswahl nur, solange das Blatt offen ist", async () => {
    await filtere("agt", /Atemschutzgeräteträger/u);
    expect(attrappe.rufeDerArt("tabelleAnfordern").some((r) => r.mitFilterauswahl === true)).toBe(true);
    await waitFor(() => {
      expect(attrappe.letzterRuf("tabelleAnfordern")?.mitFilterauswahl).toBeUndefined();
    });
  });

  it("löst Bedingungen einzeln und gemeinsam, auch Suche und Status", async () => {
    await filtere("agt", /Atemschutzgeräteträger/u);
    fireEvent.change(screen.getByLabelText("Suche"), { target: { value: "Varel" } });
    fireEvent.click(await screen.findByRole("button", { name: /^Qualifikation: Atemschutzgeräteträger.*Filter lösen/u }));
    await waitFor(() => {
      expect(attrappe.letzterRuf("tabelleAnfordern")).toMatchObject({ suche: "Varel" });
      expect(attrappe.letzterRuf("tabelleAnfordern")?.filter).toBeUndefined();
    });
    fireEvent.click(screen.getByRole("button", { name: "Alle Filter lösen" }));
    expect(screen.queryByRole("region", { name: "Filter aktiv" })).toBeNull();
    await screen.findByText("Technischer Zug");
  });

  it("begrenzt eine eigene Zahlenspalte", async () => {
    fireEvent.click(screen.getByRole("button", { name: /^Filter/u }));
    fireEvent.click(await screen.findByRole("button", { name: "Pumpen" }));
    fireEvent.change(screen.getByLabelText("mindestens"), { target: { value: "2,5" } });
    await waitFor(() => {
      expect(attrappe.letzterRuf("tabelleAnfordern")?.filter).toEqual([{ merkmal: "spalte", spalteId: "S", werte: [], mindestens: 2.5 }]);
    });
  });

  it("schließt mit Esc und gibt den Fokus zurück", async () => {
    const knopf = screen.getByRole("button", { name: /^Filter/u });
    fireEvent.click(knopf);
    fireEvent.keyDown(await screen.findByLabelText("Merkmal oder Wert suchen"), { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: "Einheiten filtern" })).toBeNull();
    expect(document.activeElement).toBe(knopf);
  });

  it("findet kurze Wörter nur am Wortanfang", () => {
    const wert = (titel: string) => ({ wert: titel, titel, einheiten: 1 });
    const auswahl = [{ merkmal: "qualifikation" as const, titel: "Qualifikation", werte: [wert("Beauftragter"), wert("Atemschutz (AGT)")] }];
    expect(sucheInAuswahl(auswahl, "agt")[0]?.werte.map((w) => w.titel)).toEqual(["Atemschutz (AGT)"]);
  });
});

describe("Die Gruppierung", () => {
  it("setzt Kopfzeilen mit Zwischensumme und klappt sie zu", async () => {
    gruppiere(/^Organisation/u);
    const knopf = await screen.findByRole("button", { name: "THW" });
    const kopf = knopf.closest("tr") as HTMLElement;
    expect(within(kopf).getByText("1/3/20")).toBeDefined();
    fireEvent.click(knopf);
    await waitFor(() => {
      expect(zeigt("Technischer Zug")).toBe(false);
    });
    expect(screen.getByRole("button", { name: "THW" }).getAttribute("aria-expanded")).toBe("false");
    expect(within(screen.getByRole("button", { name: "THW" }).closest("tr") as HTMLElement).getByText("1/3/20")).toBeDefined();
    expect(zeigt("Löschstaffel")).toBe(true);
  });

  it("trägt je Gruppe die Summe eigener Zahlspalten; ohne Meldung bleibt sie leer", async () => {
    gruppiere(/^Organisation/u);
    const summe = async (name: string): Promise<string | null | undefined> => (await screen.findByRole("button", { name })).closest("tr")?.lastElementChild?.textContent;
    expect(screen.getAllByRole("columnheader").some((k) => k.textContent === "Pumpen")).toBe(true);
    expect(await summe("Feuerwehr")).toBe("4");
    expect(await summe("THW")).toBe("");
  });

  it("gruppiert nach einer eigenen Spalte und kehrt zum Bereich zurück", async () => {
    gruppiere(/^Pumpen/u);
    await waitFor(() => {
      expect(attrappe.letzterRuf("tabelleAnfordern")?.gruppierung).toEqual({ nach: "spalte", spalteId: "S" });
    });
    gruppiere(/^Bereich/u);
    await waitFor(() => {
      expect(attrappe.letzterRuf("tabelleAnfordern")).toMatchObject({ gliederung: true });
      expect(attrappe.letzterRuf("tabelleAnfordern")?.gruppierung).toBeUndefined();
    });
  });

  it("gibt genau die gezeigte Sicht aus", async () => {
    await filtere("agt", /Atemschutzgeräteträger/u);
    gruppiere(/^Status/u);
    fireEvent.click(screen.getByRole("button", { name: "Gruppieren" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Diese Sicht als XLSX" }));
    await waitFor(() => {
      expect(attrappe.letzterRuf("ausgabeErzeugen")).toMatchObject({
        ausgabe: "auswahl", format: "xlsx", sicht: { filter: [{ merkmal: "qualifikation", werte: ["q:AGT"] }], gruppierung: { nach: "status" } },
      });
    });
  });
});

describe("Die Detailansicht", () => {
  const ansicht = () => screen.getByRole("complementary", { name: "Einzelheiten der Einheit" });
  async function oeffne(name: string): Promise<void> {
    fireEvent.click(screen.getByRole("button", { name: "Details" }));
    fireEvent.click(screen.getByRole("cell", { name }));
    await within(ansicht()).findByRole("heading", { name });
  }

  it("folgt der Zeile, zeigt Zug, Personen mit Qualifikation und Tagebuch, und folgt dem Zug", async () => {
    await oeffne("Bergungsgruppe Varel");
    expect(ansicht().textContent).toContain("zählt beim Zug");
    await within(ansicht()).findByText("AGT · Fahrerlaubnis CE");
    expect(ansicht().textContent).toContain("Status: Einsatz");
    fireEvent.click(within(ansicht()).getByRole("button", { name: /^Technischer Zug/u }));
    await within(ansicht()).findByRole("heading", { name: "Technischer Zug" });
    expect(within(ansicht()).getByRole("button", { name: /^Bergungsgruppe Varel/u })).toBeDefined();
    fireEvent.click(within(ansicht()).getByRole("button", { name: "Im Tagebuch zeigen (7)" }));
    expect(aufBlatt).toHaveBeenCalledWith("tagebuch");
  });

  it("bleibt stehen, wenn ein Filter die gewählte Einheit ausblendet", async () => {
    await oeffne("Technischer Zug");
    await filtere("agt", /Atemschutzgeräteträger/u);
    await waitFor(() => {
      expect(zeigt("Technischer Zug")).toBe(false);
    });
    expect(within(ansicht()).getByRole("heading", { name: "Technischer Zug" })).toBeDefined();
  });

  it("merkt sich das Gerät und ersetzt die Untertabellen unter der Tabelle", async () => {
    await oeffne("Löschstaffel");
    expect(screen.getAllByRole("region", { name: "Untertabellen" })).toHaveLength(1);
    expect(localStorage.getItem(DETAILANSICHT)).toBe("1");
    fireEvent.click(screen.getByRole("button", { name: "Einzelheiten schließen" }));
    expect(screen.queryByRole("complementary", { name: "Einzelheiten der Einheit" })).toBeNull();
    expect(localStorage.getItem(DETAILANSICHT)).toBeNull();
  });
});

describe("Das Zeichen zur Einheit", () => {
  it("liest die Bezeichnung und fällt auf die Ebene zurück, ohne zu raten", () => {
    expect(einheitszeichen("FGr Räumen (A) Oldenburg (NI)", "THW", "GRUPPE")?.kennung).toBe("THW_Einheiten/FGr_Räumen_A");
    expect(einheitszeichen("Löschstaffel Hude", "FEUERWEHR", "STAFFEL")?.kennung).toBe("Feuerwehr_Einheiten/Löschstaffel");
    expect(einheitszeichen("Bagger-Kolonne", "THW", "TRUPP")?.kennung).toBe("THW_Einheiten/Trupp");
    expect(einheitszeichen("Fachberater", "ZIVIL", "PERSON")).toBeUndefined();
  });
});
