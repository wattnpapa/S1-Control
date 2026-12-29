/** Die Schnellanlage in der Anlegemaske, gemessen an den abgeschickten Entwürfen. */

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { EinheitAnlegen } from "./EinheitAnlegen.js";
import { useLaden } from "./laden.js";
import { baueAttrappe, type Attrappe } from "./pruefhilfen/attrappe.js";

afterEach(cleanup);

let attrappe: Attrappe;
let geschlossen = 0;

beforeEach(() => {
  attrappe = baueAttrappe();
  attrappe.antwortet("bedienen", { art: "geschrieben", ereignisId: "a-0000000001" });
  geschlossen = 0;
  useLaden.setState({
    akteId: "akte-1",
    baum: { lageZeiger: 5, baum: [{ id: "EO", name: "Deich Nord", typ: "EINSATZORT", tiefe: 0, kinder: [] }] } as never,
    tabelle: undefined,
    fehler: undefined,
    hinweise: [],
  });
  render(
    <EinheitAnlegen
      abschnittId="EO"
      aufSchliessen={() => {
        geschlossen += 1;
      }}
    />,
  );
});

const feld = (name: string): HTMLInputElement => screen.getByLabelText(name);
const tippe = (name: string, value: string): void => void fireEvent.change(feld(name), { target: { value } });
const schnell = (text: string): void => {
  tippe("Funkrufname oder Kurzbezeichnung", text);
};
const knopf = (): HTMLButtonElement => within(screen.getByLabelText("Einheit anlegen")).getByRole("button", { name: "Einheit anlegen" });
const entwuerfe = () => attrappe.rufeDerArt("bedienen").map((ruf) => ruf.entwurf);

describe("Schnellanlage in der Maske", () => {
  it("füllt aus dem Funkrufnamen alles vor und schreibt erst mit „Einheit anlegen“", async () => {
    schnell("Heros Musterstadt 22/51");
    expect(feld("Bezeichnung").value).toBe("B Musterstadt");
    expect(feld("Herkunft").value).toBe("OV Musterstadt");
    expect(feld("Funkrufname").value).toBe("Heros Musterstadt 22/51");
    expect(screen.getByText(/Soll 0\/2\/7/)).toBeDefined();
    expect(entwuerfe()).toHaveLength(0);

    fireEvent.click(knopf());
    await waitFor(() => {
      expect(geschlossen).toBe(1);
    });
    const [einheit, fahrzeug] = entwuerfe();
    expect(einheit).toMatchObject({
      typ: "EinheitGemeldet",
      nutzlast: {
        abschnittId: "EO",
        bezeichnung: "B Musterstadt",
        organisation: "THW",
        vorlageId: "thw-b",
        staerke: { fuehrer: 0, unterfuehrer: 2, mannschaft: 7 },
        hierarchie: [{ art: "HERKUNFT", name: "OV Musterstadt" }],
      },
    });
    expect(fahrzeug).toMatchObject({
      typ: "FahrzeugAngelegt",
      nutzlast: { einheitId: (einheit?.nutzlast as { einheitId: string }).einheitId, typ: "GKW", funkrufname: { ort: "Musterstadt", teile: [22, 51] } },
    });
  });

  it("schreibt ohne Funkrufnamen nur die Einheit", async () => {
    schnell("FGr N OV Musterstadt");
    fireEvent.click(knopf());
    await waitFor(() => {
      expect(geschlossen).toBe(1);
    });
    expect(entwuerfe().map((entwurf) => entwurf.typ)).toEqual(["EinheitGemeldet"]);
  });

  it("überschreibt von Hand Eingetragenes nicht und bietet den Vorschlag an", () => {
    tippe("Herkunft", "OV Beispielheim");
    schnell("Musterstadt 24/55");
    tippe("Bezeichnung", "FGr N Nacht");
    schnell("Musterhausen 24/55");
    expect(feld("Herkunft").value).toBe("OV Beispielheim");
    expect(feld("Bezeichnung").value).toBe("FGr N Nacht");
    expect(feld("Funkrufname").value).toBe("Heros Musterhausen 24/55");
    fireEvent.click(screen.getByRole("button", { name: "Herkunft: Vorschlag übernehmen" }));
    expect(feld("Herkunft").value).toBe("OV Musterhausen");
    expect(screen.queryByRole("button", { name: "Herkunft: Vorschlag übernehmen" })).toBeNull();
    // Auch ein von Hand geleertes Feld bleibt leer.
    tippe("Funkrufname", "");
    schnell("Musterstadt 24/55");
    expect(feld("Funkrufname").value).toBe("");
  });

  it("lässt bei mehreren Deutungen wählen und sperrt bis dahin", () => {
    schnell("FGr WP Musterstadt");
    expect(knopf().disabled).toBe(true);
    fireEvent.click(within(screen.getByRole("group", { name: "Gemeint ist" })).getByRole("button", { name: "FGr WP (B)" }));
    expect(feld("Bezeichnung").value).toBe("FGr WP (B) Musterstadt");
    expect(knopf().disabled).toBe(false);
    // Die Wahl galt diesem Text: Ein anderer beginnt neu.
    schnell("FGr W Musterstadt");
    expect(knopf().disabled).toBe(true);
  });

  it("nennt eine ungültige Kennzahl und füllt nichts vor", () => {
    schnell("Musterstadt 29/51");
    expect(screen.getByText(/erste Kennzahl 29/)).toBeDefined();
    expect(feld("Funkrufname").value).toBe("");
    expect(knopf().disabled).toBe(true);
  });

  it("führt eine Dienststelle ohne Vorlage auf den freien Weg", () => {
    schnell("Musterstadt 85/21");
    fireEvent.click(screen.getByRole("button", { name: /ohne Vorlage anlegen/ }));
    expect(feld("Bezeichnung").value).toBe("RSt Musterstadt");
    expect(feld("Herkunft").value).toBe("RSt Musterstadt");
    expect(feld("Funkrufname").value).toBe("Heros Musterstadt 85/21");
  });

  it("verbraucht das erste Enter und lässt das zweite zum Formular", () => {
    schnell("Musterstadt 24/55");
    const eingabe = feld("Funkrufname oder Kurzbezeichnung");
    expect(fireEvent.keyDown(eingabe, { key: "Enter" })).toBe(false);
    expect(fireEvent.keyDown(eingabe, { key: "Enter" })).toBe(true);
    schnell("Musterstadt 24/51");
    expect(fireEvent.keyDown(eingabe, { key: "Enter" })).toBe(false);
  });

  it("legt die Einheit nicht doppelt an, wenn nur der Funkrufname scheitert", async () => {
    const ruf = attrappe.ruf.bind(attrappe);
    let scheitern = true;
    attrappe.ruf = (async (anfrage: Parameters<typeof ruf>[0]) => {
      const antwort = await ruf(anfrage);
      const fahrzeug = anfrage.art === "bedienen" && anfrage.entwurf.typ === "FahrzeugAngelegt";
      return fahrzeug && scheitern ? { ok: false, meldung: "Share nicht erreichbar" } : antwort;
    }) as typeof attrappe.ruf;

    schnell("Musterstadt 22/51");
    fireEvent.click(knopf());
    await screen.findByText(/nur der Funkrufname fehlt noch/);
    expect(geschlossen).toBe(0);
    scheitern = false;
    await waitFor(() => {
      expect(knopf().disabled).toBe(false);
    });
    fireEvent.click(knopf());
    await waitFor(() => {
      expect(geschlossen).toBe(1);
    });
    expect(entwuerfe().map((entwurf) => entwurf.typ)).toEqual(["EinheitGemeldet", "FahrzeugAngelegt", "FahrzeugAngelegt"]);
  });
});
