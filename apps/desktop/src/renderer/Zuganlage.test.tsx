/** Einen Zug aus der Zugvorlage anlegen, gemessen an den abgeschickten Entwürfen (S1-Ausbau §3). */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EinheitAnlegen } from "./EinheitAnlegen.js";
import { useLaden } from "./laden.js";
import { baueAttrappe, type Attrappe } from "./pruefhilfen/attrappe.js";
import { BAUM, st } from "./pruefhilfen/zugzeilen.js";

afterEach(cleanup);

let attrappe: Attrappe;
const aufSchliessen = vi.fn();

beforeEach(() => {
  attrappe = baueAttrappe();
  attrappe.antwortet("bedienen", { art: "geschrieben", ereignisId: "haupt" });
  aufSchliessen.mockClear();
  useLaden.setState({ akteId: "akte-1", baum: BAUM as never, tabelle: undefined, fehler: undefined, hinweise: [] });
  render(<EinheitAnlegen abschnittId="EA1" aufSchliessen={aufSchliessen} />);
});

interface Anlage {
  readonly einheitId: string;
  readonly bezeichnung: string;
  readonly staerke: ReturnType<typeof st>;
  readonly uebergeordneteEinheitId?: string;
  readonly folgeVon?: string;
}

const schnell = (text: string): void => void fireEvent.change(screen.getByLabelText("Funkrufname oder Kurzbezeichnung"), { target: { value: text } });
const anlagen = () => attrappe.rufeDerArt("bedienen").map((ruf) => ruf.entwurf.nutzlast as unknown as Anlage);
const lege = (name: string): void => void fireEvent.click(within(screen.getByLabelText("Einheit anlegen")).getByRole("button", { name }));

describe("Zug anlegen", () => {
  it("legt aus der Schnellanlage den Zug und seine Teileinheiten an, Herkunft und Abschnitt einmal", async () => {
    schnell("TZ-R OV Musterstadt");
    fireEvent.click(screen.getByRole("button", { name: "TZ-R (C)" }));
    expect(screen.getByText("1/5/16 = 22")).toBeDefined();
    lege("Zug anlegen");
    await waitFor(() => expect(aufSchliessen).toHaveBeenCalledOnce());
    const [zug, ...teile] = anlagen();
    expect(zug).toMatchObject({ bezeichnung: "TZ-R (C) Musterstadt", staerkeQuelle: "TEILE", staerke: st(0, 0, 0), ebene: "ZUG" });
    expect(teile.map((t) => t.bezeichnung)).toEqual(["ZTr TZ Musterstadt", "B Musterstadt", "FGr R (C) Musterstadt"]);
    expect(teile.every((t) => t.uebergeordneteEinheitId === zug?.einheitId && t.folgeVon === "haupt")).toBe(true);
    expect(anlagen().every((a) => JSON.stringify(a).includes('"name":"OV Musterstadt"') && JSON.stringify(a).includes('"abschnittId":"EA1"'))).toBe(true);
    expect(new Set(anlagen().map((a) => a.einheitId)).size).toBe(4);
  });

  it("lässt den Stab abwählen und eine Stärke ändern", async () => {
    schnell("FZ FK (B) OV Musterstadt");
    fireEvent.click(screen.getByLabelText("Stab Musterstadt"));
    fireEvent.change(screen.getByLabelText("Mannschaft FGr F Musterstadt"), { target: { value: "6" } });
    expect(screen.getByText("1/8/17 = 26")).toBeDefined();
    lege("Zug anlegen");
    await waitFor(() => expect(aufSchliessen).toHaveBeenCalledOnce());
    expect(anlagen().map((a) => [a.bezeichnung, a.staerke.mannschaft])).toEqual([
      ["FZ FK (B) Musterstadt", 0], ["ZTr FZ FK Musterstadt", 2], ["FGr F Musterstadt", 6], ["FGr K (B) Musterstadt", 9],
    ]);
  });

  it("trägt auf Wunsch nur am Zug eine Stärke; die Teileinheiten bleiben bei 0/0/0", async () => {
    schnell("TZ OV Musterstadt");
    fireEvent.click(screen.getByRole("button", { name: "Stärke nur für den Zug" }));
    expect((screen.getByLabelText("Unterführer") as HTMLInputElement).value).toBe("3");
    fireEvent.change(screen.getByLabelText("Mannschaft"), { target: { value: "12" } });
    lege("Zug anlegen");
    await waitFor(() => expect(aufSchliessen).toHaveBeenCalledOnce());
    expect(anlagen()[0]).toMatchObject({ staerkeQuelle: "EIGEN", staerke: st(1, 3, 12) });
    expect(anlagen().slice(1).map((a) => a.staerke)).toEqual([st(0, 0, 0), st(0, 0, 0)]);
  });

  it("sperrt bei ungültiger Zahl", () => {
    schnell("TZ OV Musterstadt");
    fireEvent.change(screen.getByLabelText("Führer ZTr TZ Musterstadt"), { target: { value: "x" } });
    expect((screen.getByRole("button", { name: "Zug anlegen" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("nummeriert, was der Zug mehrfach führt, und nennt eine Einheit ohne Teile nicht Zug", () => {
    schnell("B OV Musterstadt");
    expect(screen.queryByText(/^Teileinheiten/)).toBeNull();
    schnell("");
    fireEvent.change(screen.getByLabelText("Vorlage suchen"), { target: { value: "wassertransport" } });
    fireEvent.keyDown(screen.getByLabelText("Vorlage suchen"), { key: "Enter" });
    expect(screen.getAllByRole("checkbox", { name: / [1-4]$/ }).length).toBeGreaterThanOrEqual(4);
  });

  it("legt nach einem Abbruch nur den Rest an, mit denselben Kennungen und gesperrten Feldern", async () => {
    schnell("TZ OV Musterstadt");
    const ruf = attrappe.ruf.bind(attrappe);
    let zaehler = 0;
    vi.spyOn(attrappe, "ruf").mockImplementation(async (anfrage) => {
      const antwort = await ruf(anfrage);
      return anfrage.art === "bedienen" && ++zaehler === 2 ? { ok: false, meldung: "Platte voll" } : antwort;
    });
    lege("Zug anlegen");
    expect(await screen.findByText(/1 von 3 Einheiten des Zuges sind angelegt/)).toBeDefined();
    expect(screen.getByLabelText("Herkunft").closest("fieldset")?.disabled).toBe(true);
    lege("Rest anlegen");
    await waitFor(() => expect(aufSchliessen).toHaveBeenCalledOnce());
    const kennungen = anlagen().map((a) => a.einheitId);
    expect(kennungen).toHaveLength(4);
    expect(kennungen[2]).toBe(kennungen[1]);
    expect(new Set(kennungen).size).toBe(3);
  });
});
