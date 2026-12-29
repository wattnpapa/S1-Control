/** Die Maske „Eigene Spalten …" (KONZEPT-S1-AUSBAU.md §5): anlegen, umbenennen, ordnen, aus- und einblenden. */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { EigeneSpalte } from "@s1/domaene";

import { EigeneSpaltenMaske, namenswarnung, verschoben } from "./EigeneSpaltenMaske.js";
import { useLaden } from "./laden.js";
import { baueAttrappe, type Attrappe } from "./pruefhilfen/attrappe.js";

afterEach(cleanup);

function spalte(spalteId: string, name: string, reihenfolge: number, entfernt = false): EigeneSpalte {
  return { spalteId, name, art: "TEXT", artWort: "Text", reihenfolge, entfernt };
}

const SPALTEN = [spalte("A", "Quartier", 1), spalte("B", "Säcke", 5), spalte("C", "Belehrung", 9, true)];

let attrappe: Attrappe;
const angelegt = vi.fn();
const geschlossen = vi.fn();

beforeEach(() => {
  angelegt.mockReset();
  geschlossen.mockReset();
  attrappe = baueAttrappe();
  attrappe.antwortet("spaltenAnfordern", { lageZeiger: 5, spalten: SPALTEN });
  attrappe.antwortet("bedienen", { art: "geschrieben", ereignisId: "a-1" });
  useLaden.setState({ akteId: "akte-1", lagebild: undefined, fehler: undefined, hinweise: [] });
});

async function zeige(): Promise<void> {
  render(<EigeneSpaltenMaske aufAngelegt={angelegt} aufSchliessen={geschlossen} />);
  await screen.findByDisplayValue("Quartier");
}

function entwuerfe(): unknown[] {
  return attrappe.rufeDerArt("bedienen").map((ruf) => ruf.entwurf);
}

describe("Die Maske der eigenen Spalten", () => {
  it("sagt vorher, dass Spalten für alle gelten, die Art fest ist und Ausblenden nichts löscht", async () => {
    await zeige();
    const text = screen.getByRole("form", { name: "Eigene Spalten" }).textContent;
    for (const satz of ["an allen Arbeitsplätzen", "löscht aber keine Werte", "Die Art lässt sich nach dem Anlegen nicht mehr ändern."]) expect(text).toContain(satz);
  });

  it("legt eine Spalte hinter allen anderen an und bleibt für die nächste offen", async () => {
    await zeige();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: " Pumpen " } });
    fireEvent.change(screen.getByLabelText("Art"), { target: { value: "ZAHL" } });
    fireEvent.click(screen.getByRole("button", { name: "Spalte anlegen" }));
    await waitFor(() => { expect(angelegt).toHaveBeenCalledOnce(); });
    expect(entwuerfe()).toMatchObject([{ typ: "SpalteAngelegt", nutzlast: { name: "Pumpen", art: "ZAHL", reihenfolge: 10 } }]);
    expect(screen.getByLabelText<HTMLInputElement>("Name").value).toBe("");
    expect(geschlossen).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Zweite" } });
    await waitFor(() => { expect(screen.getByRole<HTMLButtonElement>("button", { name: "Spalte anlegen" }).disabled).toBe(false); });
    fireEvent.click(screen.getByRole("button", { name: "Spalte anlegen" }));
    await waitFor(() => { expect(entwuerfe()).toHaveLength(2); });
    const ids = attrappe.rufeDerArt("bedienen").map((r) => (r.entwurf.nutzlast as { spalteId: string }).spalteId);
    expect(new Set(ids).size).toBe(2);
  });

  it("warnt bei doppeltem Namen und verweist bei einer ausgeblendeten aufs Einblenden", async () => {
    await zeige();
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "säcke " } });
    expect(screen.getByRole("alert").textContent).toContain("„Säcke“ gibt es schon");
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Spalte anlegen" }).disabled).toBe(false);
    expect(namenswarnung(SPALTEN, "Belehrung")).toContain("nur ausgeblendet");
    expect(namenswarnung(SPALTEN, "Organisation")).toContain("feste Spalte");
    expect(namenswarnung(SPALTEN, "Säcke", "B")).toBeUndefined();
  });

  it("benennt mit Enter um, ohne eine Spalte anzulegen", async () => {
    await zeige();
    const feld = screen.getByDisplayValue("Quartier");
    fireEvent.change(feld, { target: { value: "Unterkunft" } });
    fireEvent.keyDown(feld, { key: "Enter" });
    await waitFor(() => { expect(entwuerfe()).toMatchObject([{ typ: "SpalteGeaendert", nutzlast: { spalteId: "A", feld: "name" }, vorher: "Quartier", neu: "Unterkunft", vorwertPruefen: true }]); });
  });

  it("ordnet um und schreibt nur, was sich ändert", async () => {
    await zeige();
    fireEvent.click(screen.getByRole("button", { name: "Säcke weiter nach links" }));
    await waitFor(() => { expect(entwuerfe()).toHaveLength(2); });
    expect(entwuerfe()).toMatchObject([{ nutzlast: { spalteId: "B", feld: "reihenfolge" }, vorher: 5, neu: 1 }, { nutzlast: { spalteId: "A" }, vorher: 1, neu: 2 }]);
    expect(verschoben(SPALTEN, "A", -1)).toEqual([]);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Quartier weiter nach links" }).disabled).toBe(true);
  });

  it("blendet für alle aus und wieder ein", async () => {
    await zeige();
    fireEvent.click(screen.getByRole("button", { name: "Säcke für alle ausblenden" }));
    await waitFor(() => { expect(entwuerfe()).toMatchObject([{ typ: "SpalteEntfernt", nutzlast: { spalteId: "B" } }]); });
    await waitFor(() => { expect(screen.getByRole<HTMLButtonElement>("button", { name: "Belehrung für alle einblenden" }).disabled).toBe(false); });
    fireEvent.click(screen.getByRole("button", { name: "Belehrung für alle einblenden" }));
    await waitFor(() => { expect(entwuerfe()[1]).toMatchObject({ typ: "SpalteWiederhergestellt", nutzlast: { spalteId: "C" } }); });
  });

  it("sperrt alles, wenn der Einsatz beendet wird, während sie offen ist", async () => {
    useLaden.setState({ lagebild: { einsatzStatus: "BEENDET" } as never });
    await zeige();
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Säcke für alle ausblenden" }).disabled).toBe(true);
    expect(screen.getByRole<HTMLButtonElement>("button", { name: "Spalte anlegen" }).disabled).toBe(true);
  });
});
