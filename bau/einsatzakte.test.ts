/**
 * Die Einsatzakte aus der Oberfläche besteht die Prüfung der Kommandozeile.
 *
 * **Warum das in `bau/` steht.** Die Aussage spannt zwei Ringe: Die Akte
 * entsteht im Worker der Schale (`apps/desktop`), geprüft wird sie mit
 * `s1 akte importiere` und `s1 akte pruefe` (`@s1/cli`). Keines der beiden
 * Pakete darf das andere importieren; ein Test, der beide braucht, gehört
 * deshalb hierher — wie der Gleichstand von Handbuch und Kurzanleitung.
 *
 * `importiere` ist die schärfere Prüfung: Es vergleicht jede Datei mit dem
 * Manifest, packt aus und faltet den ausgepackten Ordner mit demselben
 * Prüflauf wie `pruefe` — samt `zustandsHash` gegen den beim Packen.
 */

import * as fsp from "node:fs/promises";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { fuehreAus } from "@s1/cli";

import { einsatzBeendet } from "../apps/desktop/src/kontrakt/bedienschritte.js";
import {
  EINSATZ_ID,
  grundlage,
  raeumeAuf,
  werkstattMitEinemPlatz,
} from "../apps/desktop/src/worker/pruefhilfen/werkstatt.js";
import { aendere, einstellung, sicherungswerkstatt } from "../apps/desktop/src/worker/pruefhilfen/sicherungswerkstatt.js";

afterEach(raeumeAuf);

describe("Die Einsatzakte aus der Oberfläche", () => {
  it("wird von `s1 akte importiere` und `s1 akte pruefe` angenommen", async () => {
    const platz = await werkstattMitEinemPlatz();
    await grundlage(platz);
    await platz.dienst.bediene(einsatzBeendet(EINSATZ_ID, null, new Date(Date.now() - 60_000).toISOString()));
    await platz.dienst.archiviere(new Date().toISOString());
    const akte = await platz.dienst.erzeugeAkte();

    const ziel = path.join(platz.wurzel, "ausgepackt");
    const importiert = await fuehreAus(["akte", "importiere", akte.pfad, "--ziel", ziel]);
    expect(importiert.text).toContain("zustandsHash stimmt mit dem Export überein");
    expect(importiert.code).toBe(0);

    const geprueft = await fuehreAus(["akte", "pruefe", ziel]);
    expect(geprueft.text).toContain("Ergebnis: in Ordnung.");
    expect(geprueft.code).toBe(0);
  });
});

describe("Die automatische Sicherung (S1-Ausbau §7)", () => {
  it("besteht dieselbe Prüfung, auch wenn während des Laufs weiter erfasst wird", async () => {
    const w = await sicherungswerkstatt();
    const a = await w.platz(1);
    const b = await w.platz(2);
    await grundlage(a);
    a.dienst.sicherung.setze(einstellung(w.ziel));
    await a.dienst.takt();
    // Der Lauf ist angestoßen; beide Arbeitsplätze schreiben weiter auf den Share.
    for (let runde = 0; runde < 5; runde += 1) {
      await aendere(a, 40 + runde);
      await a.dienst.takt();
      await b.dienst.takt();
    }
    await a.dienst.sicherung.fertig();
    w.vor(30);
    await a.dienst.takt();
    await a.dienst.sicherung.fertig();

    const dateien = await fsp.readdir(w.ziel);
    expect(dateien).toHaveLength(2);
    for (const [nummer, datei] of dateien.entries()) {
      const ziel = path.join(w.wurzel, `ausgepackt-${String(nummer)}`);
      const importiert = await fuehreAus(["akte", "importiere", path.join(w.ziel, datei), "--ziel", ziel]);
      expect(importiert.text).toContain("zustandsHash stimmt mit dem Export überein");
      expect(importiert.code).toBe(0);
      const geprueft = await fuehreAus(["akte", "pruefe", ziel]);
      expect(geprueft.text).toContain("Ergebnis: in Ordnung.");
      expect(geprueft.code).toBe(0);
    }
  });
});
