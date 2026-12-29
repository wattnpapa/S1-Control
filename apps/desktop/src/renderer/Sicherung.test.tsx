/**
 * Die automatische Sicherung im Renderer (S1-Ausbau §7): Einstellung in
 * „Dieser Arbeitsplatz“, Warnung in der Statuszeile, Stand und „Jetzt
 * sichern“ in der Diagnose.
 */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Einstellungen, Lagebild, Sicherungsstand, Umgebung } from "../kontrakt/index.js";
import { Arbeitsplatzzeile } from "./Arbeitsplatzeinstellungen.js";
import { Diagnose } from "./Diagnose.js";
import { useLaden } from "./laden.js";
import { baueAttrappe, type Attrappe } from "./pruefhilfen/attrappe.js";
import { NACHRICHTEN_LAGEBILD } from "./pruefhilfen/nachrichtenbeispiel.js";
import { Statuszeile } from "./Statuszeile.js";

const JETZT = Date.parse("2026-09-10T12:00:00.000Z");
const GRUND: Einstellungen = { sharePfad: "/share", anzeigename: "S1 Lage" };
const UMGEBUNG: Umgebung = { plattform: "linux", electron: "43", programmversion: "0", rechnername: "r", clientId: "c", ordnerWaehlen: true };
const STAND: Sicherungsstand = {
  an: true,
  ziel: "/stick",
  taktMinuten: 30,
  aufbewahren: 24,
  excel: true,
  laeuft: false,
  letzte: "2026-09-10T11:20:00.000Z",
  fehler: "",
};

let attrappe: Attrappe;

beforeEach(() => {
  attrappe = baueAttrappe();
  attrappe.antwortet("einstellungenSetzen", GRUND);
  attrappe.antwortet("verzeichnisPruefen", { vorhanden: true, beschreibbar: true });
  useLaden.setState({ akteId: "akte-1", einstellungen: GRUND, umgebung: UMGEBUNG, lagebild: NACHRICHTEN_LAGEBILD, hinweise: [], fehler: undefined, beschaeftigt: false });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function maske(): HTMLElement {
  render(<Arbeitsplatzzeile />);
  fireEvent.click(screen.getByRole("button", { name: "Ändern" }));
  return screen.getByRole("group", { name: "Automatische Sicherung" });
}

function uebernimm(): void {
  fireEvent.click(screen.getByRole("button", { name: "Übernehmen" }));
}

async function gespeichert(): Promise<Einstellungen | undefined> {
  await waitFor(() => expect(attrappe.rufeDerArt("einstellungenSetzen")).toHaveLength(1));
  return attrappe.letzterRuf("einstellungenSetzen")?.einstellungen;
}

describe("Die Einstellung", () => {
  it("ist ab Werk aus und schreibt dann nichts", async () => {
    const feld = maske();
    expect(within(feld).getByRole<HTMLInputElement>("checkbox").checked).toBe(false);
    uebernimm();
    expect(await gespeichert()).not.toHaveProperty("sicherung");
  });

  it("nimmt Ordner, Takt, Anzahl und Excel und zieht den Takt in die Grenzen", async () => {
    attrappe.antwortet("ordnerWaehlen", "/stick");
    const feld = maske();
    fireEvent.click(within(feld).getByRole("checkbox", { name: "Einsatzakte automatisch sichern" }));
    expect(within(feld).getByText(/Ohne Zielordner/)).toBeDefined();
    fireEvent.click(within(feld).getByRole("button", { name: "Wählen …" }));
    await waitFor(() => expect(within(feld).getByLabelText<HTMLInputElement>(/Zielordner/).value).toBe("/stick"));
    fireEvent.change(within(feld).getByLabelText("Alle … Minuten"), { target: { value: "2" } });
    fireEvent.change(within(feld).getByLabelText("Sicherungen aufbewahren"), { target: { value: "" } });
    fireEvent.click(within(feld).getByRole("checkbox", { name: "Einheitenliste als Excel dazu" }));
    uebernimm();
    expect((await gespeichert())?.sicherung).toEqual({ an: true, ziel: "/stick", taktMinuten: 5, aufbewahren: 24, excel: true });
  });

  it("fragt bei einem fehlenden Ordner und speichert bei Nein nichts", async () => {
    attrappe.antwortet("verzeichnisPruefen", { vorhanden: false });
    const frage = vi.spyOn(globalThis, "confirm").mockReturnValue(false);
    useLaden.setState({ einstellungen: { ...GRUND, sicherung: { an: true, ziel: "/fort", taktMinuten: 30, aufbewahren: 24, excel: false } } });
    maske();
    uebernimm();
    await waitFor(() => expect(frage).toHaveBeenCalledWith("Verzeichnis „/fort“ gibt es nicht, anlegen?"));
    expect(attrappe.rufeDerArt("einstellungenSetzen")).toHaveLength(0);
  });

  it("zeigt die Vorgabe des Dienstes nur an", () => {
    useLaden.setState({
      umgebung: { ...UMGEBUNG, plattform: "web", sicherungVorgegeben: true },
      einstellungen: { ...GRUND, sicherung: { an: true, ziel: "/sicherung", taktMinuten: 15, aufbewahren: 24, excel: false } },
    });
    const feld = maske();
    expect(within(feld).getByText(/Alle 15 Minuten nach \/sicherung.*vom Dienst vorgegeben/)).toBeDefined();
    expect(within(feld).queryByRole("checkbox")).toBeNull();
    expect(within(feld).queryByRole("textbox")).toBeNull();
  });
});

describe("Die Statuszeile", () => {
  function zeile(sicherung: Sicherungsstand | undefined): void {
    const lagebild: Lagebild = { ...NACHRICHTEN_LAGEBILD, ...(sicherung === undefined ? {} : { sicherung }) };
    render(<Statuszeile lagebild={lagebild} jetzt={JETZT} />);
  }

  it("schweigt, solange die Sicherung gelingt oder aus ist", () => {
    zeile(STAND);
    zeile({ ...STAND, an: false, fehler: "kein Platz" });
    zeile(undefined);
    expect(screen.queryByText(/Sicherung/)).toBeNull();
  });

  it("nennt die Störung mit der letzten gelungenen Zeit und erklärt sie", () => {
    zeile({ ...STAND, fehler: "Auf dem Ziel ist kein Platz mehr." });
    fireEvent.click(screen.getByRole("button", { name: /Sicherung gestört, letzte gelungene vor 40 min/ }));
    expect(screen.getByText(/Auf dem Ziel ist kein Platz mehr\..*Eingaben und Abgleich laufen weiter/)).toBeDefined();
  });

  it("sagt es, wenn noch nie eine gelang", () => {
    zeile({ ...STAND, letzte: "", fehler: "Den Zielordner gibt es nicht." });
    expect(screen.getByText(/noch keine gelungen/)).toBeDefined();
  });
});

describe("Die Diagnose", () => {
  function zeige(sicherung: Sicherungsstand | undefined): HTMLElement {
    useLaden.setState({ lagebild: { ...NACHRICHTEN_LAGEBILD, ...(sicherung === undefined ? {} : { sicherung }) } });
    render(<Diagnose jetzt={JETZT} />);
    return screen.getByRole("region", { name: "Sicherung" });
  }

  it("nennt Ziel, Takt und letzte Zeit und stößt „Jetzt sichern“ an", async () => {
    attrappe.antwortet("sicherungJetzt", false);
    const teil = zeige(STAND);
    expect(within(teil).getByText("10.09.2026, 13:20:00 (vor 40 min)")).toBeDefined();
    expect(within(teil).getByText("/stick")).toBeDefined();
    fireEvent.click(within(teil).getByRole("button", { name: "Jetzt sichern" }));
    await waitFor(() => expect(attrappe.letzterRuf("sicherungJetzt")).toEqual({ art: "sicherungJetzt", akteId: "akte-1" }));
    await waitFor(() => expect(useLaden.getState().hinweise.map((h) => h.text)).toContain("Es läuft schon eine Sicherung."));
  });

  it("führt den Fehler als Störfall und als Satz, und sperrt den Knopf während des Laufs", () => {
    const teil = zeige({ ...STAND, laeuft: true, fehler: "Der Zielordner antwortet nicht." });
    expect(within(teil).getByText(/Der Zielordner antwortet nicht/)).toBeDefined();
    expect(within(teil).getByRole<HTMLButtonElement>("button").disabled).toBe(true);
    expect(screen.getByText(/Weiterarbeiten: Eingaben und Abgleich laufen ohne die Sicherung/)).toBeDefined();
  });

  it("sagt ohne Einstellung, wo sie steht", () => {
    expect(within(zeige(undefined)).getByText(/„Dieser Arbeitsplatz“/)).toBeDefined();
  });
});
