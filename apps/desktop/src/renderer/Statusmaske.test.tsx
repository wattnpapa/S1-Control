/**
 * „Status und Einbuchen …“ (Stab-Review FüGeh S1 FA-FG-1, FA-FG-2): mehrere
 * Einheiten in einem Zug; je Einheit nur, was sich ändert.
 */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { datumZeitGruppe, type Tabellenzeile } from "@s1/domaene";

import { einbuchungsschritte } from "../kontrakt/einbuchungsschritte.js";
import { useLaden } from "./laden.js";
import { baueAttrappe, type Attrappe } from "./pruefhilfen/attrappe.js";
import { Statusmaske } from "./Statusmaske.js";
import { TEXT_ZEIT_ZUKUNFT } from "./statuszeitpunkt.js";

afterEach(cleanup);

function zeile(id: string, status: string, eingetroffen?: string): Tabellenzeile {
  return {
    einheitId: id, abschnittId: "ANF", abschnittName: "Angefordert", anzeige: `Einheit ${id}`,
    zellen: {
      status: { wert: status },
      schicht: { wert: "TAG" },
      ...(eingetroffen === undefined ? {} : { eingetroffenAm: { wert: eingetroffen } }),
    },
  } as unknown as Tabellenzeile;
}

let attrappe: Attrappe;
beforeEach(() => {
  attrappe = baueAttrappe();
  attrappe.antwortet("bedienen", { art: "geschrieben", ereignisId: "a-1" });
  useLaden.setState({
    akteId: "akte-1",
    baum: { lageZeiger: 1, baum: [{ id: "EA1", name: "EA 1 Deich", typ: "EINSATZORT", tiefe: 0, kinder: [] }] } as never,
    fehler: undefined,
    hinweise: [],
  });
});

describe("Status und Einbuchen", () => {
  it("bucht zwei Einheiten in einem Zug ein: Abschnitt, Status, Schicht, Eintreffzeit wo sie fehlt", async () => {
    render(<Statusmaske gewaehlte={[zeile("U1", "ANMARSCH"), zeile("U2", "EINSATZBEREIT", "2026-11-22T06:00:00.000Z")]} aufSchliessen={vi.fn()} />);
    const maske = screen.getByRole("form", { name: /Status und Einbuchen · 2 Einheiten/ });
    fireEvent.change(within(maske).getByLabelText("Abschnitt"), { target: { value: "EA1" } });
    fireEvent.change(within(maske).getByLabelText("Schicht"), { target: { value: "NACHT" } });
    fireEvent.click(within(maske).getByRole("button", { name: "Übernehmen" }));
    await waitFor(() => {
      expect(attrappe.rufeDerArt("bedienen")).toHaveLength(6);
    });
    const typen = attrappe.rufeDerArt("bedienen").map((r) => `${String((r.entwurf.nutzlast as { einheitId: string }).einheitId)}:${r.entwurf.typ}`);
    // U2 ist schon einsatzbereit und eingetroffen: kein Status, keine Zeit.
    expect(typen).toEqual([
      "U1:EinheitVerschoben",
      "U1:StatusGesetzt",
      "U1:SchichtGesetzt",
      "U1:ZeitpunktGesetzt",
      "U2:EinheitVerschoben",
      "U2:SchichtGesetzt",
    ]);
  });
});

describe("Der Zeitpunkt", () => {
  const bedient = () => attrappe.rufeDerArt("bedienen").map((r) => r.entwurf);
  const uebernimm = () => fireEvent.click(screen.getByRole("button", { name: "Übernehmen" }));

  it("schickt unverändert keine Zeit mit", async () => {
    render(<Statusmaske gewaehlte={[zeile("U1", "ANMARSCH")]} aufSchliessen={vi.fn()} />);
    expect((screen.getByLabelText("Zeitpunkt") as HTMLInputElement).value).toMatch(/^\d{6}[a-z]{3}\d{2}$/i);
    uebernimm();
    await waitFor(() => expect(bedient()).toHaveLength(2));
    expect(bedient()[0]?.nutzlast).not.toHaveProperty("ereignisZeit");
  });

  it("gilt eingetragen für Status und Eintreffzeit; „OV verlassen“ kommt dazu", async () => {
    const vorEinerStunde = new Date(Math.floor((Date.now() - 3_600_000) / 60_000) * 60_000);
    const abfahrt = new Date(vorEinerStunde.getTime() - 3_600_000);
    render(<Statusmaske gewaehlte={[zeile("U1", "ANMARSCH")]} aufSchliessen={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Zeitpunkt"), { target: { value: datumZeitGruppe(vorEinerStunde) } });
    fireEvent.change(screen.getByLabelText("OV verlassen (freiwillig)"), { target: { value: datumZeitGruppe(abfahrt) } });
    uebernimm();
    await waitFor(() => expect(bedient()).toHaveLength(3));
    expect(bedient()).toMatchObject([
      { typ: "StatusGesetzt", nutzlast: { ereignisZeit: vorEinerStunde.toISOString() } },
      { typ: "ZeitpunktGesetzt", nutzlast: { feld: "eingetroffenAm" }, neu: vorEinerStunde.toISOString() },
      { typ: "ZeitpunktGesetzt", nutzlast: { feld: "ovVerlassenAm" }, neu: abfahrt.toISOString() },
    ]);
  });

  it.each(["Zeitpunkt", "OV verlassen (freiwillig)"])("weist unter „%s“ eine Zeit in der Zukunft mit Klartext ab", (feld) => {
    render(<Statusmaske gewaehlte={[zeile("U1", "ANMARSCH")]} aufSchliessen={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(feld), { target: { value: datumZeitGruppe(new Date(Date.now() + 7_200_000)) } });
    expect(screen.getByText(TEXT_ZEIT_ZUKUNFT, { selector: "p" })).toBeDefined();
    expect((screen.getByRole("button", { name: "Übernehmen" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe("Der Schrittbauer", () => {
  it("schreibt nichts, was schon so ist", () => {
    expect(einbuchungsschritte({ einheitId: "U1", abschnittId: "EA1", status: "RUHE", schicht: "TAG" }, { status: "RUHE", abschnittId: "EA1", schicht: "" })).toEqual([]);
  });

  it("trägt bei Rückmarsch keine Eintreffzeit ein, wenn sie nicht gewählt ist", () => {
    const schritte = einbuchungsschritte({ einheitId: "U1", status: "IM_EINSATZ" }, { status: "RUECKMARSCH" });
    expect(schritte.map((s) => s.typ)).toEqual(["StatusGesetzt"]);
  });
});
