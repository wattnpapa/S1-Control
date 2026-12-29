/** Marken der Züge, Klammern und Statusdauer in der Tabelle, Warnung an der Ist-Stärke (S1-Ausbau §2, §3). */

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { projektion, type Zugwarnung } from "@s1/domaene";

import type { Lagebild } from "../kontrakt/index.js";
import { useLaden } from "./laden.js";
import { minutenText } from "./minutenuhr.js";
import { baueAttrappe } from "./pruefhilfen/attrappe.js";
import { st, zugzeile } from "./pruefhilfen/zugzeilen.js";
import { zelltext, zelltitel } from "./Staerkezelle.js";
import { Staerkekennzahl } from "./Staerkekennzahl.js";
import { Staerkemarke, Statusdauer, Zugmarken } from "./Zugmarken.js";

afterEach(cleanup);
beforeEach(() => {
  baueAttrappe();
  useLaden.setState({ akteId: "akte-1", fehler: undefined, hinweise: [] });
});

const spalte = (schluessel: string) => projektion.SPALTEN.find((s) => s.schluessel === schluessel) as projektion.Spalte;
const WARNUNG: Zugwarnung = { zugId: "Z", zug: "Fachzug", stand: "Status „Anmarsch“", imAbschnitt: false, teile: [{ id: "G1", name: "Gruppe 1" }], koepfe: 9 };

describe("Nicht zählende Stärke", () => {
  it("steht in Klammern, mit dem Grund; die gemeldete Zahl bleibt lesbar", () => {
    const zeile = zugzeile("G1", { staerkeZaehlt: false, uebergeordnet: { id: "Z", name: "Fachzug" } });
    expect(zelltext(zeile, spalte("staerke"), "0/1/8")).toBe("(0/1/8)");
    expect(zelltext(zeile, spalte("gesamt"), "0")).toBe("(9)");
    expect(zelltitel(zeile, spalte("staerke"))).toContain("„Fachzug“");
    expect(zelltext(zeile, spalte("status"), "Einsatz")).toBe("Einsatz");
    expect(zelltext(zugzeile("U"), spalte("staerke"), "0/1/8")).toBe("0/1/8");
  });
});

describe("Marken am Zug", () => {
  it("bietet bei abweichenden Zahlen den Wechsel an, bei gleichen nicht", () => {
    const zug = { teileinheitIds: ["G1"], gemeldeteStaerke: st(1, 3, 20), wirksameStaerkeQuelle: "EIGEN" as const };
    const { rerender, container } = render(<Staerkemarke zeile={zugzeile("Z", { ...zug, teileinheitenSumme: st(0, 3, 15) })} />);
    expect(screen.getByRole("button", { name: "≠ Teile 0/3/15" })).toBeDefined();
    rerender(<Staerkemarke zeile={zugzeile("Z", { ...zug, teileinheitenSumme: st(1, 3, 20) })} />);
    expect(container.textContent).toBe("");
    rerender(<Staerkemarke zeile={zugzeile("Z", { ...zug, gemeldeteStaerke: st(0, 0, 0), wirksameStaerkeQuelle: "TEILE", teileinheitenSumme: st(0, 3, 15) })} />);
    expect(container.textContent).toContain("Σ 0/3/15");
  });

  it("nennt den Zug nur, wenn die Zeile nicht unter ihm steht", () => {
    const uebergeordnet = { id: "Z", name: "Fachzug" };
    const { rerender, container } = render(<Zugmarken zeile={zugzeile("G1", { uebergeordnet })} />);
    expect(container.textContent).toContain("↳ Fachzug");
    rerender(<Zugmarken zeile={zugzeile("G1", { uebergeordnet, zugTiefe: 1 })} />);
    expect(container.textContent).toBe("");
  });

  it("warnt an der Zeile und an der Ist-Stärke, solange Köpfe fehlen", () => {
    render(<Zugmarken zeile={zugzeile("G1", { zugwarnung: WARNUNG, zugTiefe: 1 })} />);
    expect(screen.getByRole("button", { name: "⚠ 9 Köpfe fehlen" }).title).toContain("„Gruppe 1“ ist vor Ort");
    cleanup();
    const lagebild = { gesamtstaerke: st(0, 0, 0), zugwarnungen: [WARNUNG] } as unknown as Lagebild;
    const { rerender } = render(<Staerkekennzahl lagebild={lagebild} />);
    expect(screen.getByRole("button", { name: "⚠ 9 Köpfe fehlen" })).toBeDefined();
    rerender(<Staerkekennzahl lagebild={{ ...lagebild, zugwarnungen: undefined }} />);
    expect(screen.queryByRole("button", { name: /Köpfe fehlen/ })).toBeNull();
  });
});

describe("Status seit", () => {
  it("zeigt die Dauer, nicht aber an entfernten Einheiten", () => {
    const vorZwei = new Date(Date.now() - 130 * 60_000).toISOString();
    const { rerender, container } = render(<Statusdauer zeile={zugzeile("U", { statusSeit: vorZwei })} />);
    expect(container.textContent).toMatch(/seit 2 h (9|10) min/);
    rerender(<Statusdauer zeile={zugzeile("U", { statusSeit: vorZwei, entfernt: true })} />);
    expect(container.textContent).toBe("");
    expect(minutenText(-1)).toBe("");
  });
});
