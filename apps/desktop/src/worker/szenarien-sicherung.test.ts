/**
 * Die automatische Sicherung über den echten Aktendienst (S1-Ausbau §7).
 *
 * Die Uhr ist gestellt, das Dateisystem ist das echte; wo ein Ziel hängen
 * oder voll sein soll, steht eine dünne Schicht davor. Geprüft wird, was die
 * Zusage trägt: nur nach Änderungen, nie zwei Läufe, ein hängendes Ziel hält
 * weder Takt noch Eingabe auf, und gelöscht wird nur Eigenes.
 */

import * as fsp from "node:fs/promises";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { DateisystemFehler } from "@s1/speicher";
import { liesZip } from "@s1/ausgaben";

import { MINUTE, aendere, einstellung, mitZiel, sicherungswerkstatt, stand, takte } from "./pruefhilfen/sicherungswerkstatt.js";
import { EINSATZ_ID, grundlage, raeumeAuf } from "./pruefhilfen/werkstatt.js";
import { HAENGT_NACH_MS } from "./sicherung.js";
import { neuerSicherungsspeicher, sicherungsplatz } from "./sicherungsplatz.js";

afterEach(raeumeAuf);

describe("Die automatische Sicherung", () => {
  it("ist ohne Einstellung aus und steht nicht im Lagebild", async () => {
    const w = await sicherungswerkstatt();
    const a = await w.platz(1);
    await grundlage(a);
    await takte(a);
    expect(await w.dateien()).toEqual([]);
    expect(a.dienst.sicherung.stand()).toBeUndefined();
  });

  it("schreibt die Akte im Takt, aber nur nach Änderungen", async () => {
    const w = await sicherungswerkstatt();
    const a = await w.platz(1);
    await grundlage(a);
    a.dienst.sicherung.setze(einstellung(w.ziel));
    await takte(a);
    const erste = await w.dateien();
    expect(erste).toHaveLength(1);
    expect(erste[0]).toMatch(new RegExp(`^${EINSATZ_ID}_sicherung_10000000_\\d{4}-\\d{2}-\\d{2}_\\d{6}_[0-9a-f]{8}\\.zip$`));

    await aendere(a, 9);
    w.vor(29);
    await takte(a);
    expect(await w.dateien()).toEqual(erste);
    w.vor(1);
    await takte(a);
    expect(await w.dateien()).toHaveLength(2);

    w.vor(120);
    await takte(a);
    expect(await w.dateien()).toHaveLength(2);
    expect(stand(a)).toMatchObject({ laeuft: false, fehler: "" });
  });

  it("weiß nach einem Neustart, dass nichts geschah, und kennt die letzte Zeit", async () => {
    const w = await sicherungswerkstatt();
    const a = await w.platz(1);
    await grundlage(a);
    a.dienst.sicherung.setze(einstellung(w.ziel));
    await takte(a);
    const letzte = Date.parse(stand(a).letzte);
    a.dienst.schliesse();
    w.vor(60);
    const neu = await w.platz(1);
    neu.dienst.sicherung.setze(einstellung(w.ziel));
    await takte(neu);
    expect(await w.dateien()).toHaveLength(1);
    // Der Dateiname trägt Sekunden.
    expect(Math.abs(Date.parse(stand(neu).letzte) - letzte)).toBeLessThan(1000);
  });

  it("sichert auf einen frisch eingesteckten leeren Stick auch ohne Änderung", async () => {
    const w = await sicherungswerkstatt();
    const a = await w.platz(1);
    await grundlage(a);
    a.dienst.sicherung.setze(einstellung(w.ziel));
    await takte(a);
    await fsp.rm(w.ziel, { recursive: true });
    await fsp.mkdir(w.ziel);
    w.vor(30);
    await takte(a);
    expect(await w.dateien()).toHaveLength(1);
  });

  it("legt auf Wunsch die Einheitenliste daneben und trägt sie nach, wenn sie fehlt", async () => {
    const w = await sicherungswerkstatt();
    const a = await w.platz(1);
    await grundlage(a);
    a.dienst.sicherung.setze(einstellung(w.ziel, { excel: true }));
    await takte(a);
    const liste = (await w.dateien()).find((name) => name.endsWith(".xlsx"));
    expect(liste).toMatch(/_einheitenliste_10000000_/);
    const teile = liesZip(new Uint8Array(await fsp.readFile(path.join(w.ziel, liste as string))));
    const blatt = teile.find((t) => t.pfad === "xl/worksheets/sheet1.xml");
    expect(new TextDecoder().decode(blatt?.bytes)).toContain("Bergungsgruppe Oldenburg");

    await fsp.rm(path.join(w.ziel, liste as string));
    w.vor(30);
    await takte(a);
    expect((await w.dateien()).map((name) => path.extname(name)).sort()).toEqual([".xlsx", ".zip"]);
  });

  it("„Jetzt sichern“ schreibt auch ohne Änderung und mit ausgeschalteter Automatik", async () => {
    const w = await sicherungswerkstatt();
    const a = await w.platz(1);
    await grundlage(a);
    a.dienst.sicherung.setze(einstellung(w.ziel, { an: false }));
    await takte(a);
    expect(await w.dateien()).toEqual([]);
    expect(a.dienst.sicherung.jetzt()).toBe(true);
    await a.dienst.sicherung.fertig();
    w.vor(1);
    expect(a.dienst.sicherung.jetzt()).toBe(true);
    await a.dienst.sicherung.fertig();
    expect(await w.dateien()).toHaveLength(2);
  });
});

describe("Ein langsames oder gestörtes Ziel", () => {
  it("hält weder Takt noch Eingabe auf, und es läuft nie ein zweiter Lauf", async () => {
    const w = await sicherungswerkstatt();
    let laeufe = 0;
    let loese: () => void = () => undefined;
    const haengt = new Promise<void>((aufloesen) => {
      loese = aufloesen;
    });
    const a = await w.platz(1, {
      dateisystem: mitZiel(() => {
        laeufe += 1;
        return haengt;
      }),
    });
    const b = await w.platz(2);
    await grundlage(a);
    a.dienst.sicherung.setze(einstellung(w.ziel));
    await a.dienst.takt();
    await expect.poll(() => laeufe).toBe(1);

    // Eingabe, Spiegelung und Abgleich laufen weiter, auch über den nächsten Takt hinaus.
    await aendere(a, 11);
    w.vor(45);
    await a.dienst.takt();
    await b.dienst.takt();
    expect(b.dienst.zustand.einheiten["U1"]?.staerke.wert).toMatchObject({ mannschaft: 11 });
    expect(laeufe).toBe(1);
    expect(a.dienst.sicherung.jetzt()).toBe(false);
    expect(45 * MINUTE).toBeGreaterThan(HAENGT_NACH_MS);
    expect(stand(a)).toMatchObject({ laeuft: true, letzte: "" });
    expect(stand(a).fehler).toContain("antwortet nicht");

    loese();
    await a.dienst.sicherung.fertig();
    expect(stand(a)).toMatchObject({ laeuft: false, fehler: "" });
    expect(stand(a).letzte).not.toBe("");
    // Die Änderung während des Laufs kommt mit dem nächsten Takt.
    await takte(a);
    expect(await w.dateien()).toHaveLength(2);
  });

  it("nennt ein fehlendes Ziel, legt nichts an und versucht es wieder", async () => {
    const w = await sicherungswerkstatt();
    const a = await w.platz(1);
    await grundlage(a);
    const fort = path.join(w.wurzel, "abgezogen");
    a.dienst.sicherung.setze(einstellung(fort));
    await takte(a);
    expect(stand(a).fehler).toContain(`Den Zielordner „${fort}“ gibt es nicht`);
    await expect(fsp.access(fort)).rejects.toThrow();

    // Der Fehler steht im Lagebild, das an die Fenster geht.
    await a.dienst.takt();
    const gesendet = a.mitteilungen.flatMap((m) => (m.art === "stand" && m.geaendert?.sicherung !== undefined ? [m.geaendert.sicherung.fehler] : []));
    expect(gesendet.at(-1)).toContain("gibt es nicht");

    await fsp.mkdir(fort);
    w.vor(5);
    await takte(a);
    expect(stand(a).fehler).toBe("");
    expect(await fsp.readdir(fort)).toHaveLength(1);
  });

  it.each([
    ["ENOSPC", "kein Platz"],
    ["EACCES", "fehlen die Rechte"],
    ["EROFS", "schreibgeschützt"],
  ])("sagt bei %s, woran es liegt, behält die alten Sicherungen und die letzte Zeit", async (code, text) => {
    const w = await sicherungswerkstatt();
    let kaputt = false;
    const a = await w.platz(1, {
      dateisystem: mitZiel(async (pfad) => {
        if (!kaputt) return;
        await fsp.writeFile(pfad, "halb");
        throw new DateisystemFehler(code, pfad);
      }),
    });
    await grundlage(a);
    a.dienst.sicherung.setze(einstellung(w.ziel, { aufbewahren: 1 }));
    await takte(a);
    const vorher = await w.dateien();
    const letzte = stand(a).letzte;
    kaputt = true;
    await aendere(a, 12);
    w.vor(30);
    await takte(a);
    expect(stand(a).fehler).toContain(text);
    expect(stand(a).letzte).toBe(letzte);
    // Kein Bruchstück und keine gelöschte alte Sicherung.
    expect(await w.dateien()).toEqual(vorher);
  });

  it("weist ein Ziel im Einsatzordner ab", async () => {
    const w = await sicherungswerkstatt();
    const a = await w.platz(1);
    await grundlage(a);
    a.dienst.sicherung.setze(einstellung(path.join(w.share, "ausgaben")));
    await takte(a);
    expect(stand(a).fehler).toContain("im Ordner des Einsatzes");
    expect(await fsp.readdir(path.join(w.share, "ausgaben"))).not.toContainEqual(expect.stringContaining("sicherung"));
  });

  it("sichert nicht, wenn die Akte auf dem Share fehlt", async () => {
    const w = await sicherungswerkstatt();
    const a = await w.platz(1);
    await grundlage(a);
    a.dienst.sicherung.setze(einstellung(w.ziel, { an: false }));
    await fsp.rename(w.share, `${w.share}-fort`);
    a.dienst.sicherung.jetzt();
    await a.dienst.sicherung.fertig();
    expect(stand(a).fehler).toContain("nicht vollständig lesen");
    expect(await w.dateien()).toEqual([]);
  });

  it("lässt im selben Prozess nur einen Einsatz zugleich sichern", async () => {
    const w = await sicherungswerkstatt();
    const speicher = neuerSicherungsspeicher();
    let loese: () => void = () => undefined;
    const haengt = new Promise<void>((aufloesen) => {
      loese = aufloesen;
    });
    const a = await w.platz(1, { dateisystem: mitZiel(() => haengt), sicherungsplatz: sicherungsplatz(speicher, 1) });
    const b = await w.platz(2, { sicherungsplatz: sicherungsplatz(speicher, 2) });
    await grundlage(a);
    a.dienst.sicherung.setze(einstellung(w.ziel));
    b.dienst.sicherung.setze(einstellung(w.ziel));
    await a.dienst.takt();
    await b.dienst.takt();
    expect(stand(b)).toMatchObject({ laeuft: false, fehler: "" });
    w.vor(3);
    await b.dienst.takt();
    expect(stand(b).fehler).toContain("Eine andere Sicherung");
    loese();
    await a.dienst.sicherung.fertig();
    await takte(b);
    expect(stand(b).fehler).toBe("");
    expect(await w.dateien()).toHaveLength(2);
  });
});
