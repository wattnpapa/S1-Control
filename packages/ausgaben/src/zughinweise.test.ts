/** Züge in den Ausgaben: was in Klammern steht, was die Summen dazu sagen, welche Köpfe fehlen (S1-Ausbau §3). */

import { describe, expect, it } from "vitest";

import { falteHinzu, leereFaltung, materialisiere, type EingehendesEreignis } from "../../domaene/src/fold.js";
import { feldEreignis, hlc } from "../../domaene/src/pruefhilfen/ereignisbau.js";
import { prueflageEreignisse } from "../../domaene/src/pruefhilfen/pruefage.js";
import type { EinheitZustand, Zustand } from "../../domaene/src/zustand.js";

import { druckAlsHtml, druckdaten } from "./druck.js";
import { einheitenlistendaten } from "./einheitenliste-daten.js";
import { einheitenlisteAlsHtml } from "./einheitenliste.js";
import { harke, harkeAlsHtml, type Harkenknoten } from "./fueorg.js";
import { statusAlsHtml, statusdaten } from "./status.js";
import { auswertungAlsXlsx } from "./xlsx.js";
import { zaehltIn, zughinweise } from "./zughinweise.js";

const KOPF = { datum: "2026-09-08", einsatzName: "Übung Weser-Ems", stand: "Stand: 08.09.2026, 08:00" };

function lage(...dazu: EingehendesEreignis[]): Zustand {
  return materialisiere(falteHinzu(leereFaltung(), [...prueflageEreignisse(), ...dazu]));
}

/** Zwei Einheiten desselben Bereichs, beide vor Ort, und eine dritte in einem anderen. */
function auswahl(): readonly [EinheitZustand, EinheitZustand, EinheitZustand] {
  const vorOrt = einheitenlistendaten(lage()).bereiche.map((b) => b.zeilen.filter((z) => z.klasse === "ist" && z.gesamt > 0));
  const gleich = vorOrt.find((z) => z.length >= 2);
  const anders = vorOrt.find((z) => z !== gleich && z.length > 0);
  const zustand = lage();
  const [a, b, c] = [gleich?.[0], gleich?.[1], anders?.[0]].map((z) => zustand.einheiten[z?.einheitId ?? ""]);
  if (a === undefined || b === undefined || c === undefined) throw new Error("Die Prüflage gibt keinen Zug her");
  return [a, b, c];
}

function zuordnen(teil: EinheitZustand, zug: EinheitZustand, nr: number): EingehendesEreignis {
  return feldEreignis(hlc(9_000_000 + nr, 0, "zz"), nr, "EinheitStammdatenGeaendert", { einheitId: teil.id, feld: "uebergeordneteEinheitId" }, null, zug.id);
}

const [ZUG, TEIL, FERN] = auswahl();
const mitZug = (): Zustand => lage(zuordnen(TEIL, ZUG, 1), zuordnen(FERN, ZUG, 2));
const unterwegs = (): Zustand =>
  lage(zuordnen(TEIL, ZUG, 1), feldEreignis(hlc(9_100_000, 0, "zz"), 2, "StatusGesetzt", { einheitId: ZUG.id }, ZUG.status.wert, "ANMARSCH"));
const name = (e: EinheitZustand): string => String(e.bezeichnung.wert);

describe("Züge in den Ausgaben", () => {
  it("Druck und Status sagen, was nicht noch einmal zählt; ohne Zug sagen sie nichts", () => {
    expect(zughinweise(lage())).toEqual([]);
    expect(zughinweise(mitZug())).toEqual([expect.stringContaining("Die Meldungen von 2 Einheiten zählen beim Zug")]);
    expect(druckAlsHtml(druckdaten(mitZug()), KOPF)).toContain("nicht noch einmal");
    expect(statusAlsHtml(statusdaten(mitZug()), KOPF)).toContain("nicht noch einmal");
  });

  it("ein Ausdruck, in dem Köpfe fehlen, sagt es selbst", () => {
    for (const html of [druckAlsHtml(druckdaten(unterwegs()), KOPF), statusAlsHtml(statusdaten(unterwegs()), KOPF)]) {
      expect(html).toMatch(/<strong>Achtung: .*in der Ist-Stärke/);
    }
  });

  it("die Einheitenliste rückt ein oder nennt den Zug, und schreibt „seit“ zum Status", () => {
    const daten = einheitenlistendaten(mitZug());
    const zeilen = daten.bereiche.flatMap((b) => b.zeilen);
    const stelle = zeilen.findIndex((z) => z.einheitId === ZUG.id);
    expect(zeilen[stelle + 1]).toMatchObject({ einheitId: TEIL.id, zugTiefe: 1 });
    expect(zeilen.find((z) => z.einheitId === FERN.id)).toMatchObject({ zugTiefe: 0, zug: name(ZUG) });
    const html = einheitenlisteAlsHtml(daten, KOPF);
    expect(html).toContain('class="name teil-1"');
    expect(html).toMatch(/<span class="neben">seit \d{2}\.\d{2}\.\d{4} \d{2}:\d{2}<\/span>/);
  });

  it("die Führungsharke zeigt den Zug mit seinen Teileinheiten, Fremdes mit Abschnitt", () => {
    const alle = (k: Harkenknoten): readonly Harkenknoten[] => [k, ...k.kinder.flatMap(alle)];
    const zuege = harke(mitZug()).knoten.flatMap(alle).flatMap((k) => k.zuege);
    expect(zuege).toHaveLength(1);
    expect(zuege[0]).toMatchObject({ name: name(ZUG), zaehlt: true });
    expect(zuege[0]?.teile.map((t) => [t.name, t.zaehlt, t.abschnitt !== undefined])).toEqual(
      expect.arrayContaining([[name(TEIL), false, false], [name(FERN), false, true]]),
    );
    expect(harkeAlsHtml(mitZug(), KOPF)).toContain('class="harke-zug"');
    expect(harke(lage()).knoten.flatMap(alle).flatMap((k) => k.zuege)).toEqual([]);
  });

  it("die Auswertung hängt „gemeldet“ und „Zählt in“ hinten an", () => {
    const zustand = mitZug();
    expect(zaehltIn(zustand, zustand.einheiten[TEIL.id] as EinheitZustand)).toBe(`Zug „${name(ZUG)}“`);
    expect(zaehltIn(zustand, zustand.einheiten[ZUG.id] as EinheitZustand)).toBe("");
    // Die Einträge der ZIP sind unkomprimiert; das Blatt lässt sich als Text lesen.
    const blatt = new TextDecoder().decode(auswertungAlsXlsx(zustand));
    const kopf = [...(/<row r="3">.*?<\/row>/s.exec(blatt)?.[0] ?? "").matchAll(/<t[^>]*>([^<]*)<\/t>/g)].map((m) => m[1]);
    expect(kopf[0]).toBe("Bereich");
    expect(kopf.slice(-6)).toEqual(["Fü gemeldet", "UFü gemeldet", "He gemeldet", "Gesamt gemeldet", "Gehört zu Zug", "Zählt in"]);
    expect(blatt).toContain(`Zug „${name(ZUG)}“`);
  });
});
