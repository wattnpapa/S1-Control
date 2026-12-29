/**
 * Eigene Spalten in der Einheitentabelle (KONZEPT-S1-AUSBAU.md §5): Gruppe,
 * Zellbearbeitung je Art, Summen, Hinweise und die Sperre im beendeten
 * Einsatz. Gemessen wird am abgeschickten Entwurf und an dem, was da steht.
 */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { EigeneSpalte, Spaltenart, Spaltenzelle, Tabellenzeile } from "@s1/domaene";

import { CODE_VORWERT } from "../kontrakt/index.js";
import { Einheitentabelle } from "./Einheitentabelle.js";
import { useLaden } from "./laden.js";
import { baueAttrappe, type Attrappe } from "./pruefhilfen/attrappe.js";

afterEach(cleanup);

function spalte(spalteId: string, name: string, art: Spaltenart, reihenfolge: number): EigeneSpalte {
  return { spalteId, name, art, artWort: art, reihenfolge, entfernt: false };
}

const SPALTEN = [spalte("Z", "Säcke", "ZAHL", 1), spalte("J", "Belehrt", "JANEIN", 2), spalte("T", "Quartier", "TEXT", 3), spalte("U", "Rückruf", "ZEITPUNKT", 4)];

function wert(text: string, roh: Spaltenzelle["wert"], teil: Partial<Spaltenzelle> = {}): Spaltenzelle {
  return { text, wert: roh, passt: true, umstritten: false, ...teil };
}

function zeile(eigeneWerte: Record<string, Spaltenzelle>): Tabellenzeile {
  const zelle = (text: string) => ({ text, wert: text, umstritten: false });
  return {
    einheitId: "U1", abschnittId: "EO", abschnittName: "Deich", reihenfolge: 1, anzeige: "Bergung 1",
    staerke: { fuehrer: 0, unterfuehrer: 1, mannschaft: 8 }, gesamt: 9, entfernt: false, zaehlklasse: "ist", aufgegangen: false, hinweise: [],
    zellen: { bezeichnung: zelle("Bergung 1"), status: zelle("IM_EINSATZ") },
    eigeneWerte,
  };
}

let attrappe: Attrappe;

function liefere(werte: Record<string, Spaltenzelle>, spalten: readonly EigeneSpalte[] = SPALTEN): void {
  const leer = Object.fromEntries(spalten.map((s) => [s.spalteId, wert("", null)]));
  attrappe.antwortet("tabelleAnfordern", {
    lageZeiger: 5, zeilen: [zeile({ ...leer, ...werte })], gesamtzahl: 1, von: 0, jeStatus: {},
    eigeneSpalten: spalten, spaltensummen: { gesamt: { Z: 1200.5 } },
  });
}

beforeEach(() => {
  attrappe = baueAttrappe();
  attrappe.antwortet("bedienen", { art: "geschrieben", ereignisId: "a-1" });
  attrappe.antwortet("sperre", null);
  useLaden.setState({ akteId: "akte-1", lagebild: undefined, tabelle: undefined, tabellenfilter: {}, fehler: undefined, hinweise: [] });
});

async function zeige(werte: Record<string, Spaltenzelle> = {}, spalten?: readonly EigeneSpalte[]): Promise<void> {
  liefere(werte, spalten);
  render(<Einheitentabelle abschnittId="EO" einheitId={undefined} aufEinheit={() => undefined} />);
  await screen.findByText("Bergung 1");
}

/** Die Zelle der Einheit unter einem Spaltenkopf. */
function zelleUnter(kopf: string): HTMLElement {
  const stelle = screen.getAllByRole("columnheader").findIndex((th) => th.textContent === kopf);
  const zellen = screen.getByText("Bergung 1").closest("tr")?.children ?? [];
  return zellen[stelle] as HTMLElement;
}

function entwurf(): unknown {
  return attrappe.letzterRuf("bedienen")?.entwurf;
}

describe("Eigene Spalten in der Tabelle", () => {
  it("stehen ohne Zutun rechts, mit Summe, und lassen sich als Gruppe ausblenden", async () => {
    await zeige({ Z: wert("1200,5", 1200.5) });
    const koepfe = screen.getAllByRole("columnheader").map((th) => th.textContent);
    expect(koepfe.slice(-4)).toEqual(["Säcke", "Belehrt", "Quartier", "Rückruf"]);
    const summe = screen.getByText("Summe eigene Spalten").closest("tr") as HTMLElement;
    expect(within(summe).getByText("1200,5")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /^Spalten/ }));
    fireEvent.click(screen.getByRole("menuitemcheckbox", { name: "Eigene Spalten" }));
    expect(screen.queryByRole("columnheader", { name: "Säcke" })).toBeNull();
    expect(screen.queryByText("Summe eigene Spalten")).toBeNull();
  });

  it("kommen im Menü nicht vor, solange es keine gibt", async () => {
    await zeige({}, []);
    fireEvent.click(screen.getByRole("button", { name: /^Spalten/ }));
    expect(screen.queryByRole("menuitemcheckbox", { name: "Eigene Spalten" })).toBeNull();
    expect(screen.getByRole("menuitem", { name: "Eigene Spalten …" })).toBeDefined();
  });

  it("nimmt eine Zahl mit Komma und schickt den gesehenen Wert mit", async () => {
    await zeige({ Z: wert("900", 900) });
    fireEvent.doubleClick(zelleUnter("Säcke"));
    const feld = screen.getByRole("textbox", { name: "Säcke" });
    fireEvent.change(feld, { target: { value: "1500,5" } });
    fireEvent.keyDown(feld, { key: "Enter" });
    await waitFor(() => { expect(entwurf()).toMatchObject({ typ: "SpaltenwertGesetzt", nutzlast: { einheitId: "U1", spalteId: "Z" }, vorher: 900, neu: 1500.5, vorwertPruefen: true }); });
  });

  it("nennt die Regel, statt „1.500“ als anderthalb zu lesen", async () => {
    await zeige();
    fireEvent.doubleClick(zelleUnter("Säcke"));
    const feld = screen.getByRole("textbox", { name: "Säcke" });
    fireEvent.change(feld, { target: { value: "1.500" } });
    fireEvent.keyDown(feld, { key: "Enter" });
    expect(await screen.findByText(/Zahl ohne Tausenderpunkt/)).toBeDefined();
    expect(attrappe.rufeDerArt("bedienen")).toHaveLength(0);
  });

  it("schreibt beim Leeren null und bei unveränderter Eingabe nichts", async () => {
    await zeige({ T: wert("Halle 2", "Halle 2") });
    fireEvent.doubleClick(zelleUnter("Quartier"));
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Quartier" }), { key: "Enter" });
    await waitFor(() => { expect(screen.queryByRole("textbox", { name: "Quartier" })).toBeNull(); });
    expect(attrappe.rufeDerArt("bedienen")).toHaveLength(0);
    fireEvent.doubleClick(zelleUnter("Quartier"));
    const feld = screen.getByRole("textbox", { name: "Quartier" });
    fireEvent.change(feld, { target: { value: "  " } });
    fireEvent.keyDown(feld, { key: "Enter" });
    await waitFor(() => { expect(entwurf()).toMatchObject({ vorher: "Halle 2", neu: null }); });
  });

  it("setzt mit Strg+D jetzt in eine Zeitspalte", async () => {
    await zeige();
    fireEvent.doubleClick(zelleUnter("Rückruf"));
    const feld = screen.getByRole("textbox", { name: "Rückruf" });
    fireEvent.keyDown(feld, { key: "d", ctrlKey: true });
    fireEvent.keyDown(feld, { key: "Enter" });
    await waitFor(() => { expect(entwurf()).toMatchObject({ neu: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00\.000Z$/) as unknown }); });
  });

  it("markiert einen Wert, der nicht zur Art passt, und sagt, was zu tun ist", async () => {
    await zeige({ Z: wert("drei", "drei", { passt: false, umstritten: true }) });
    expect(zelleUnter("Säcke").className).toContain("umstritten");
    expect(zelleUnter("Säcke").title).toContain("passt nicht zur Art „Zahl“");
  });
});

describe("Ja/Nein in einer eigenen Spalte", () => {
  const oeffne = (): HTMLElement => {
    fireEvent.click(screen.getByRole("button", { name: /^Belehrt ändern/ }));
    return screen.getByRole("group", { name: /^Belehrt/ });
  };

  it.each([["j", true], ["N", false]])("schreibt mit der Taste %s sofort", async (key, neu) => {
    await zeige();
    fireEvent.keyDown(oeffne(), { key });
    await waitFor(() => { expect(entwurf()).toMatchObject({ typ: "SpaltenwertGesetzt", nutzlast: { spalteId: "J" }, vorher: null, neu }); });
    await waitFor(() => { expect(screen.queryByRole("group", { name: /^Belehrt/ })).toBeNull(); });
  });

  it("leert mit Entf, verwirft mit Esc, und Enter allein schreibt nichts", async () => {
    await zeige({ J: wert("ja", true) });
    const gruppe = oeffne();
    expect(document.activeElement).toBe(gruppe);
    fireEvent.keyDown(gruppe, { key: "Enter" });
    fireEvent.keyDown(gruppe, { key: "Escape" });
    expect(attrappe.rufeDerArt("bedienen")).toHaveLength(0);
    fireEvent.keyDown(oeffne(), { key: "Delete" });
    await waitFor(() => { expect(entwurf()).toMatchObject({ vorher: true, neu: null }); });
  });

  it("zeigt die Änderung eines Kollegen, während die Zelle offen ist, und überschreibt sie nicht still", async () => {
    await zeige();
    const gruppe = oeffne();
    liefere({ J: wert("nein", false) });
    await useLaden.getState().holeTabelle();
    expect(await screen.findByText(/Inzwischen geändert \(neu: nein\)/)).toBeDefined();
    attrappe.antwortet("bedienen", { art: "abgewiesen", code: CODE_VORWERT, meldung: "Wurde inzwischen von S2 geändert (neu: nein). Neu laden?", dauerhafterHinweis: false });
    fireEvent.keyDown(gruppe, { key: "j" });
    expect(await screen.findByText(/Noch einmal J oder N übernimmt/)).toBeDefined();
    expect(entwurf()).toMatchObject({ vorher: null, neu: true });
    // Der zweite Druck gilt dem neuen Wert.
    attrappe.antwortet("bedienen", { art: "geschrieben", ereignisId: "a-2" });
    fireEvent.keyDown(gruppe, { key: "j" });
    await waitFor(() => { expect(entwurf()).toMatchObject({ vorher: false, neu: true }); });
  });

  it("ist im beendeten Einsatz gesperrt wie jede Zelle", async () => {
    useLaden.setState({ lagebild: { einsatzStatus: "BEENDET" } as never });
    await zeige({ J: wert("ja", true) });
    expect(screen.getByRole<HTMLButtonElement>("button", { name: /^Belehrt: ja/ }).disabled).toBe(true);
    fireEvent.doubleClick(zelleUnter("Quartier"));
    expect(screen.queryByRole("textbox", { name: "Quartier" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Spalten/ }));
    expect(screen.getByRole("menuitem", { name: "Eigene Spalten …" }).getAttribute("aria-disabled")).toBe("true");
  });
});
