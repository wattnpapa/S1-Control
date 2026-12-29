/**
 * Funktionalität: Züge und eigene Spalten über die echte Strecke
 * Entwurf → Aktendienst → Fold (KONZEPT-S1-AUSBAU.md §3, §5).
 */

import { afterEach, describe, expect, it } from "vitest";

import { kennzahlen } from "@s1/domaene";

import { aufteilung, zusammenfuehrung } from "../kontrakt/bedienschritte.js";
import { einheitsanlage } from "../kontrakt/einheitsanlage.js";
import type { Entwurf } from "../kontrakt/index.js";
import { spalteAnlegen, spalteAusblenden, spaltenwertSetzen } from "../kontrakt/spaltenschritte.js";
import { loesung, staerkeQuelleSetzen, zuordnung } from "../kontrakt/zugschritte.js";
import { grundlage, raeumeAuf, werkstattMitEinemPlatz, type Platz } from "./pruefhilfen/werkstatt.js";

afterEach(raeumeAuf);

/** U1 (0/1/8) aus der Grundlage, dazu ein Zug „Z" und eine Einheit „F" im selben Abschnitt. */
async function zuglage(): Promise<Platz> {
  const platz = await werkstattMitEinemPlatz();
  await grundlage(platz);
  for (const [einheitId, mannschaft] of [["Z", 20], ["F", 4]] as const) {
    await gelingt(platz, einheitsanlage({ einheitId, abschnittId: "EO", bezeichnung: `Einheit ${einheitId}`, organisation: "THW", ebene: "ZUG", staerke: { fuehrer: 0, unterfuehrer: 0, mannschaft }, reihenfolge: 5 }));
    await gelingt(platz, { typ: "StatusGesetzt", nutzlast: { einheitId }, vorher: "ANGEFORDERT", neu: "IM_EINSATZ" });
  }
  return platz;
}

async function gelingt(platz: Platz, ...entwuerfe: readonly Entwurf[]): Promise<void> {
  for (const entwurf of entwuerfe) expect(await platz.dienst.bediene(entwurf)).toMatchObject({ art: "geschrieben" });
}

function koepfe(platz: Platz): number {
  const { fuehrer, unterfuehrer, mannschaft } = kennzahlen.zaehlstand(platz.dienst.zustand).ist;
  return fuehrer + unterfuehrer + mannschaft;
}

function zeile(platz: Platz, id: string) {
  const treffer = platz.dienst.tabelle({ art: "tabelleAnfordern", akteId: "akte-1" }).zeilen.find((z) => z.einheitId === id);
  if (treffer === undefined) throw new Error(`Zeile ${id} fehlt`);
  return treffer;
}

describe("Funktionalität: Züge", () => {
  it("Szenario: zuordnen, Quelle wechseln, lösen — jeder Kopf zählt einmal", async () => {
    const platz = await zuglage();
    expect(koepfe(platz)).toBe(33);
    await gelingt(platz, ...zuordnung([{ einheitId: "U1" }], "Z"));
    expect(koepfe(platz)).toBe(24);
    await gelingt(platz, staerkeQuelleSetzen("Z", null, "TEILE"));
    expect(koepfe(platz)).toBe(13);
    await gelingt(platz, ...loesung([{ einheitId: "U1", zugId: "Z" }]));
    expect(koepfe(platz)).toBe(33);
    expect(platz.dienst.zustand.hinweise).toEqual([]);
  });

  it("Szenario: eine nicht zählende Teileinheit aufteilen lässt die Summe stehen und erzeugt keinen Hinweis", async () => {
    const platz = await zuglage();
    await gelingt(platz, ...zuordnung([{ einheitId: "U1" }, { einheitId: "F" }], "Z"));
    await gelingt(platz, aufteilung({ quelle: zeile(platz, "U1"), neueEinheitId: "T", bezeichnung: "Trupp", abgeteilteStaerke: { fuehrer: 0, unterfuehrer: 0, mannschaft: 3 }, abschnittId: "EO", reihenfolge: 9, organisation: "THW", ebene: "TRUPP" }));
    expect(koepfe(platz)).toBe(20);
    expect(zeile(platz, "U1").gemeldeteStaerke).toEqual({ fuehrer: 0, unterfuehrer: 1, mannschaft: 5 });
    await gelingt(platz, zusammenfuehrung("F", [zeile(platz, "T")]));
    expect(koepfe(platz)).toBe(20);
    expect(platz.dienst.zustand.hinweise).toEqual([]);
  });

  it("Szenario: was Köpfe verdoppelte oder verlöre, wird mit Klartext abgewiesen", async () => {
    const platz = await zuglage();
    await gelingt(platz, ...zuordnung([{ einheitId: "U1" }], "Z"));
    expect(await platz.dienst.bediene(zusammenfuehrung("F", [zeile(platz, "U1")]))).toMatchObject({ art: "abgewiesen", code: "ZUG" });
    expect(await platz.dienst.bediene(zusammenfuehrung("U1", [zeile(platz, "F")]))).toMatchObject({ art: "abgewiesen", code: "ZUG" });
    await gelingt(platz, staerkeQuelleSetzen("Z", null, "TEILE"));
    const vomZug = aufteilung({ quelle: zeile(platz, "Z"), neueEinheitId: "T", bezeichnung: "Trupp", abgeteilteStaerke: { fuehrer: 0, unterfuehrer: 0, mannschaft: 3 }, abschnittId: "EO", reihenfolge: 9, organisation: "THW", ebene: "TRUPP" });
    expect(await platz.dienst.bediene(vomZug)).toMatchObject({ art: "abgewiesen", code: "ZUG" });
  });

  it("Szenario: ein Kreis wird abgewiesen, die Auswahl bietet ihn gar nicht an", async () => {
    const platz = await zuglage();
    await gelingt(platz, ...zuordnung([{ einheitId: "U1" }], "Z"));
    for (const kreis of [...zuordnung([{ einheitId: "Z" }], "U1")]) expect(await platz.dienst.bediene(kreis)).toMatchObject({ art: "abgewiesen", code: "ZUG" });
    const ansicht = platz.dienst.zug({ art: "zugAnfordern", akteId: "akte-1", einheitIds: ["Z"] });
    expect(ansicht.zuege.map((z) => z.id)).toEqual(["F"]);
    expect(ansicht.teileinheiten["Z"]).toMatchObject([{ einheitId: "U1", abschnittId: "EO", status: "IM_EINSATZ" }]);
  });

  it("Szenario: die Rücknahme eines Statuswechsels bringt die alte Statuszeit zurück", async () => {
    const platz = await zuglage();
    const vorher = zeile(platz, "F").statusSeit;
    await gelingt(platz, { typ: "StatusGesetzt", nutzlast: { einheitId: "F", ereignisZeit: new Date(Date.now() - 3_600_000).toISOString() }, vorher: "IM_EINSATZ", neu: "RUHE" });
    expect(zeile(platz, "F").statusSeit).not.toBe(vorher);
    expect((await platz.dienst.zurueck()).art).toBe("geschrieben");
    expect(zeile(platz, "F").statusSeit).toBe(vorher);
  });
});

describe("Funktionalität: eigene Spalten", () => {
  it("Szenario: anlegen, füllen, ausblenden — die Tabelle zeigt nur sichtbare, die Verwaltung alle", async () => {
    const platz = await zuglage();
    await gelingt(platz, spalteAnlegen("S1", "Pumpen", "ZAHL", 1), spaltenwertSetzen("F", "S1", { vorher: null, neu: 2 }));
    expect(platz.dienst.tabelle({ art: "tabelleAnfordern", akteId: "akte-1" }).eigeneSpalten?.map((s) => s.name)).toEqual(["Pumpen"]);
    expect(zeile(platz, "F").eigeneWerte?.["S1"]).toMatchObject({ text: "2", wert: 2 });
    await gelingt(platz, spalteAusblenden("S1"));
    expect(platz.dienst.tabelle({ art: "tabelleAnfordern", akteId: "akte-1" }).eigeneSpalten).toEqual([]);
    expect(platz.dienst.spalten().spalten).toMatchObject([{ spalteId: "S1", entfernt: true }]);
  });
});
