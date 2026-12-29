/**
 * Die Masken der Züge (S1-Ausbau §3): Teileinheiten mitnehmen, Zugehörigkeit,
 * Stärkequelle und die Auflösung fehlender Köpfe. Gemessen wird, was an den
 * Dienst geht.
 */

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { Zugwarnung } from "@s1/domaene";

import type { Entwurf } from "../kontrakt/index.js";
import { Entfernmaske } from "./Entfernmaske.js";
import { useLaden } from "./laden.js";
import { baueAttrappe, type Attrappe } from "./pruefhilfen/attrappe.js";
import { BAUM, st, zugansicht, zugeinheit, zugzeile } from "./pruefhilfen/zugzeilen.js";
import { Statusmaske } from "./Statusmaske.js";
import { Verschiebemaske } from "./Verschiebemaske.js";
import { Zugehoerigkeitsmaske } from "./Zugehoerigkeitsmaske.js";
import { Zugwarnmaske } from "./Zugwarnmaske.js";

afterEach(cleanup);

let attrappe: Attrappe;
beforeEach(() => {
  attrappe = baueAttrappe();
  attrappe.antwortet("bedienen", { art: "geschrieben", ereignisId: "haupt" });
  useLaden.setState({ akteId: "akte-1", baum: BAUM as never, tabelle: undefined, fehler: undefined, hinweise: [] });
});

const ZUG = zugzeile("Z", { gemeldeteStaerke: st(1, 3, 20), teileinheitIds: ["G1", "G2"], teileinheitenSumme: st(0, 3, 15), wirksameStaerkeQuelle: "EIGEN" });
const TEILE = [
  { einheitId: "G1", name: "Gruppe 1", abschnittId: "EA1", status: "IM_EINSATZ" },
  { einheitId: "G2", name: "Gruppe 2", abschnittId: "EA2", status: "RUHE" },
];
const mitTeilen = (): void => attrappe.antwortet("zugAnfordern", zugansicht([zugeinheit("Z", { gemeldeteStaerke: st(1, 3, 20), teileinheitenSumme: st(0, 3, 15) })], { Z: TEILE }));

function entwuerfe(): readonly Entwurf[] {
  return attrappe.rufeDerArt("bedienen").map((r) => r.entwurf);
}

const kurz = (e: Entwurf): string => `${(e.nutzlast as { einheitId: string }).einheitId}:${e.typ}`;
const folgeVon = (e: Entwurf): unknown => (e.nutzlast as { folgeVon?: string }).folgeVon;
const druecke = (name: string): void => void fireEvent.click(screen.getByRole("button", { name }));
const bereit = async (name: string): Promise<void> => waitFor(() => expect((screen.getByRole("button", { name }) as HTMLButtonElement).disabled).toBe(false));

describe("Teileinheiten mitnehmen", () => {
  it("setzt den Status an Zug und Teileinheiten, als einen Schritt", async () => {
    mitTeilen();
    render(<Statusmaske gewaehlte={[ZUG]} aufSchliessen={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "RUHE" } });
    fireEvent.click(screen.getByLabelText(/Eintreffzeit/));
    await bereit("Übernehmen");
    expect(screen.getByText(/Gruppe 2 \(.*EA 2 Klärwerk\)/)).toBeDefined();
    druecke("Übernehmen");
    // G2 ruht schon: kein Schritt.
    await waitFor(() => expect(entwuerfe().map(kurz)).toEqual(["Z:StatusGesetzt", "G1:StatusGesetzt"]));
    expect(entwuerfe().map(folgeVon)).toEqual([undefined, "haupt"]);
  });

  it("verschiebt nur den Zug, wenn der Schalter aus ist", async () => {
    mitTeilen();
    render(<Verschiebemaske gewaehlte={[ZUG]} aufSchliessen={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Nach Abschnitt"), { target: { value: "EA2" } });
    fireEvent.click(await screen.findByLabelText("Teileinheiten mitnehmen (2)"));
    druecke("Verschieben");
    await waitFor(() => expect(entwuerfe().map(kurz)).toEqual(["Z:EinheitVerschoben"]));
  });

  it("verschiebt vorbelegt alle, die nicht schon am Ziel stehen", async () => {
    mitTeilen();
    render(<Verschiebemaske gewaehlte={[ZUG]} aufSchliessen={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Nach Abschnitt"), { target: { value: "EA2" } });
    await bereit("Verschieben");
    druecke("Verschieben");
    await waitFor(() => expect(entwuerfe().map(kurz)).toEqual(["Z:EinheitVerschoben", "G1:EinheitVerschoben"]));
  });

  it("lässt beim Entfernen die Teileinheiten vorbelegt stehen und sagt, was danach zählt", async () => {
    mitTeilen();
    render(<Entfernmaske zeile={ZUG} aufSchliessen={vi.fn()} />);
    const schalter = (await screen.findByLabelText("Teileinheiten mitnehmen (2)")) as HTMLInputElement;
    expect(schalter.checked).toBe(false);
    expect(screen.getByText(/zählen danach wieder selbst, zusammen 0\/3\/15 statt der Meldung des Zuges/)).toBeDefined();
    fireEvent.change(screen.getByLabelText("Grund (Pflicht)"), { target: { value: "aufgelöst" } });
    druecke("Entfernen");
    await waitFor(() => expect(entwuerfe().map(kurz)).toEqual(["Z:EinheitEntfernt"]));
  });

  it("fragt an einer Einheit ohne Teileinheiten nichts", () => {
    render(<Verschiebemaske gewaehlte={[zugzeile("U1")]} aufSchliessen={vi.fn()} />);
    expect(screen.queryByLabelText(/Teileinheiten mitnehmen/)).toBeNull();
    expect(attrappe.rufeDerArt("zugAnfordern")).toHaveLength(0);
  });

  it("setzt nach einem Abbruch dort fort, wo er war, und schreibt nichts doppelt", async () => {
    mitTeilen();
    render(<Verschiebemaske gewaehlte={[ZUG]} aufSchliessen={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Nach Abschnitt"), { target: { value: "EA2" } });
    await bereit("Verschieben");
    const ruf = attrappe.ruf.bind(attrappe);
    let gescheitert = false;
    vi.spyOn(attrappe, "ruf").mockImplementation(async (anfrage) => {
      const antwort = await ruf(anfrage);
      if (anfrage.art !== "bedienen" || gescheitert || (anfrage.entwurf.nutzlast as { einheitId: string }).einheitId !== "G1") return antwort;
      gescheitert = true;
      return { ok: false, meldung: "Platte voll" };
    });
    druecke("Verschieben");
    await screen.findByText(/Platte voll/);
    await bereit("Verschieben");
    druecke("Verschieben");
    await waitFor(() => expect(entwuerfe().map(kurz)).toEqual(["Z:EinheitVerschoben", "G1:EinheitVerschoben", "G1:EinheitVerschoben"]));
    expect(folgeVon(entwuerfe()[2] as Entwurf)).toBe("haupt");
  });
});

describe("Zugehörigkeit", () => {
  const zuege = [{ id: "Z", name: "Technischer Zug", teileinheiten: 2, staerkeQuelle: "EIGEN" as const, gemeldeteStaerke: st(1, 3, 20) }];

  it("ordnet mit dem gesehenen Verweis zu und sagt vorher, dass nichts doppelt zählt", async () => {
    attrappe.antwortet("zugAnfordern", zugansicht([zugeinheit("U1"), zugeinheit("U2", { zugId: "alt" })], {}, zuege));
    render(<Zugehoerigkeitsmaske gewaehlte={[zugzeile("U1"), zugzeile("U2")]} aufSchliessen={vi.fn()} />);
    fireEvent.change(screen.getByLabelText("Zug"), { target: { value: (await screen.findByRole("option", { name: /Technischer Zug/ })).getAttribute("value") } });
    expect(screen.getByText(/eigenen Meldung \(1\/3\/20 = 24\).*zählen nicht noch einmal/)).toBeDefined();
    druecke("Übernehmen");
    await waitFor(() => expect(entwuerfe()).toHaveLength(2));
    expect(entwuerfe().map((e) => [e.vorher, e.neu])).toEqual([[null, "Z"], ["alt", "Z"]]);
  });

  it("bildet aus der Auswahl einen Zug ohne eigene Stärke und ordnet sie zu", async () => {
    attrappe.antwortet("zugAnfordern", zugansicht([zugeinheit("U1"), zugeinheit("U2")]));
    render(<Zugehoerigkeitsmaske gewaehlte={[zugzeile("U1"), zugzeile("U2")]} aufSchliessen={vi.fn()} />);
    fireEvent.click(screen.getByLabelText("Neuen Zug aus der Auswahl bilden"));
    fireEvent.change(screen.getByLabelText("Bezeichnung des Zuges"), { target: { value: "Fachzug Pumpen" } });
    await bereit("Übernehmen");
    druecke("Übernehmen");
    await waitFor(() => expect(entwuerfe()).toHaveLength(4));
    const [anlage, status, erste] = entwuerfe();
    expect(anlage?.nutzlast).toMatchObject({ bezeichnung: "Fachzug Pumpen", abschnittId: "EA1", staerke: st(0, 0, 0), staerkeQuelle: "TEILE", ebene: "ZUG" });
    expect(status).toMatchObject({ typ: "StatusGesetzt", neu: "IM_EINSATZ" });
    expect(erste?.neu).toBe((anlage?.nutzlast as { einheitId: string }).einheitId);
    expect(entwuerfe().slice(1).every((e) => folgeVon(e) === "haupt")).toBe(true);
  });

  it("löst nur, wer einen Zug hat", async () => {
    attrappe.antwortet("zugAnfordern", zugansicht([zugeinheit("U1", { zugId: "Z" })]));
    render(<Zugehoerigkeitsmaske gewaehlte={[zugzeile("U1", { uebergeordnet: { id: "Z", name: "Technischer Zug" } })]} aufSchliessen={vi.fn()} />);
    fireEvent.click(screen.getByLabelText("Aus dem Zug lösen"));
    await bereit("Übernehmen");
    druecke("Übernehmen");
    await waitFor(() => expect(entwuerfe()).toMatchObject([{ vorher: "Z", neu: null }]));
  });

  it("zeigt am Zug beide Zahlen und wechselt mit dem gesetzten Wert als Vorher", async () => {
    mitTeilen();
    render(<Zugehoerigkeitsmaske gewaehlte={[ZUG]} anfang="quelle" aufSchliessen={vi.fn()} />);
    expect(await screen.findByText("1/3/20 = 24")).toBeDefined();
    expect(screen.getByText("0/3/15 = 18")).toBeDefined();
    expect(screen.getByText(/zählt jede Teileinheit selbst/)).toBeDefined();
    druecke("Übernehmen");
    await waitFor(() => expect(entwuerfe()).toMatchObject([{ nutzlast: { einheitId: "Z", feld: "staerkeQuelle" }, vorher: null, neu: "TEILE" }]));
  });
});

describe("Köpfe fehlen in der Ist-Stärke", () => {
  const warnung: Zugwarnung = { zugId: "Z", zug: "Einheit Z", stand: "Status „Anmarsch“", imAbschnitt: false, teile: [{ id: "G1", name: "Gruppe 1" }], koepfe: 9 };

  it("wählt nichts vor und löst auf dem Weg der Teileinheiten", async () => {
    mitTeilen();
    render(<Zugwarnmaske warnungen={[warnung]} aufSchliessen={vi.fn()} />);
    expect(await screen.findByText("Wählen, was stimmt")).toBeDefined();
    fireEvent.click(screen.getByLabelText("Die Teileinheiten sollen einzeln zählen"));
    druecke("Übernehmen");
    await waitFor(() => expect(entwuerfe()).toMatchObject([{ neu: "TEILE" }]));
  });

  it("setzt den Zug vor Ort; steht er in einem Abschnitt, der nicht zählt, gehört der dazu", async () => {
    attrappe.antwortet("zugAnfordern", zugansicht([zugeinheit("Z", { status: "ANMARSCH", abschnittId: "ANF" })]));
    render(<Zugwarnmaske warnungen={[{ ...warnung, imAbschnitt: true }]} aufSchliessen={vi.fn()} />);
    fireEvent.click(screen.getByLabelText("Der Zug „Einheit Z“ ist auch vor Ort"));
    expect(await screen.findByText("Abschnitt des Zuges wählen")).toBeDefined();
    fireEvent.change(screen.getByLabelText("Abschnitt des Zuges"), { target: { value: "EA1" } });
    druecke("Übernehmen");
    await waitFor(() => expect(entwuerfe().map((e) => e.typ)).toEqual(["EinheitVerschoben", "StatusGesetzt", "ZeitpunktGesetzt"]));
  });
});
