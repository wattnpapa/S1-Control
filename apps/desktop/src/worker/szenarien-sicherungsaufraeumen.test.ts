/**
 * Das Aufräumen der Sicherungen (S1-Ausbau §7): Gelöscht wird nur, was
 * vollständig dem eigenen Namensmuster entspricht, und erst nach einer
 * gelungenen neuen Sicherung.
 */

import * as fsp from "node:fs/promises";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { aendere, einstellung, sicherungswerkstatt, stand, takte } from "./pruefhilfen/sicherungswerkstatt.js";
import { EINSATZ_ID, grundlage, raeumeAuf } from "./pruefhilfen/werkstatt.js";

afterEach(raeumeAuf);

describe("Aufräumen", () => {
  it("behält die jüngsten und löscht nichts Fremdes", async () => {
    const w = await sicherungswerkstatt();
    const a = await w.platz(1);
    await grundlage(a);
    const rest = "2020-01-01_120000_0123abcd";
    const eigene = `${EINSATZ_ID}_sicherung_10000000_${rest}.zip`;
    const fremde = [
      `${EINSATZ_ID}_akte_2020-01-01_1200.zip`,
      // Ein anderer Einsatz, dessen Kennung mit dieser beginnt oder auf sie endet.
      `${EINSATZ_ID}-2_sicherung_10000000_${rest}.zip`,
      `${EINSATZ_ID}_sicherung_10000000_sicherung_10000000_${rest}.zip`,
      `x${EINSATZ_ID}_sicherung_10000000_${rest}.zip`,
      // Ein anderer Arbeitsplatz.
      `${EINSATZ_ID}_sicherung_20000000_${rest}.zip`,
      // Von Hand umbenannt oder kopiert.
      `${eigene}.bak`,
      `Kopie von ${eigene}`,
      `${EINSATZ_ID}_sicherung_10000000_${rest} (2).zip`,
      `${EINSATZ_ID}_sicherung_10000000_2020-01-01_120000.zip`,
      `${EINSATZ_ID}_sicherung_10000000_2020-13-01_120000_0123abcd.zip`,
      `${EINSATZ_ID}_einheitenliste_10000000_${rest}.xlsx`,
      `${EINSATZ_ID}_sicherung_20000000_2099-01-01_120000_0123abcd.zip.20000000.teil`,
      "Urlaub.jpg",
    ];
    for (const name of [...fremde, eigene]) await fsp.writeFile(path.join(w.ziel, name), "fremd");
    const verwaist = `${EINSATZ_ID}_sicherung_10000000_${rest}.zip.10000000.teil`;
    await fsp.writeFile(path.join(w.ziel, verwaist), "halb");
    // Ein Ordner, der genau wie eine eigene Sicherung heißt.
    const ordner = `${EINSATZ_ID}_sicherung_10000000_2019-01-01_120000_0123abcd.zip`;
    await fsp.mkdir(path.join(w.ziel, ordner));
    await fsp.writeFile(path.join(w.ziel, ordner, eigene), "im Ordner");
    // Ein gewöhnlicher Unterordner mit einer Datei, die auf das Muster passt.
    await fsp.mkdir(path.join(w.ziel, "alt"));
    await fsp.writeFile(path.join(w.ziel, "alt", eigene), "im Unterordner");

    a.dienst.sicherung.setze(einstellung(w.ziel, { aufbewahren: 2, taktMinuten: 5 }));
    for (let lauf = 0; lauf < 4; lauf += 1) {
      await aendere(a, 20 + lauf);
      await takte(a);
      w.vor(5);
    }
    const danach = await w.dateien();
    for (const name of [...fremde, ordner, "alt"]) expect(danach, name).toContain(name);
    expect(danach).not.toContain(eigene);
    expect(danach).not.toContain(verwaist);
    expect(await fsp.readdir(path.join(w.ziel, ordner))).toEqual([eigene]);
    expect(await fsp.readdir(path.join(w.ziel, "alt"))).toEqual([eigene]);
    expect(danach).toHaveLength(fremde.length + 2 + 2);
    expect(stand(a).fehler).toBe("");
  });

  it("zwei Arbeitsplätze mit demselben Ziel führen getrennte Reihen", async () => {
    const w = await sicherungswerkstatt();
    const a = await w.platz(1);
    const b = await w.platz(2);
    await grundlage(a);
    for (const platz of [a, b]) platz.dienst.sicherung.setze(einstellung(w.ziel, { aufbewahren: 2, taktMinuten: 5, excel: true }));
    for (let lauf = 0; lauf < 4; lauf += 1) {
      await aendere(a, 30 + lauf);
      await a.dienst.takt();
      await b.dienst.takt();
      await Promise.all([a.dienst.sicherung.fertig(), b.dienst.sicherung.fertig()]);
      w.vor(5);
    }
    const namen = await w.dateien();
    for (const reihe of ["10000000", "20000000"]) {
      expect(namen.filter((n) => n.includes(`_sicherung_${reihe}_`))).toHaveLength(2);
      expect(namen.filter((n) => n.includes(`_einheitenliste_${reihe}_`))).toHaveLength(2);
    }
    expect(namen).toHaveLength(8);
    expect([stand(a).fehler, stand(b).fehler]).toEqual(["", ""]);
  });

  it("mehrere Browser schreiben eine gemeinsame Reihe und sichern denselben Stand einmal", async () => {
    const w = await sicherungswerkstatt();
    const a = await w.platz(1);
    const b = await w.platz(2);
    await grundlage(a);
    await a.dienst.takt();
    await b.dienst.takt();
    for (const platz of [a, b]) platz.dienst.sicherung.setze(einstellung(w.ziel), "web");
    await takte(a);
    await takte(b);
    const namen = await w.dateien();
    expect(namen).toHaveLength(1);
    expect(namen[0]).toContain("_sicherung_web_");
    expect(stand(b).letzte).not.toBe("");
  });
});
