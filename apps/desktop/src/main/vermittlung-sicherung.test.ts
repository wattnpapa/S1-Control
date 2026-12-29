/**
 * Die Sicherungseinstellung über die Vermittlung (S1-Ausbau §7): von „Dieser
 * Arbeitsplatz“ und über einen Neustart bis in den Worker, „Jetzt sichern“
 * und die Vorgabe der Web-Schale, die ein Browser nicht ändern kann.
 */

import { mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { knotenDateisystem } from "@s1/speicher";

import type { Einstellungen, Ruf, Sicherungseinstellung, Umgebung } from "../kontrakt/index.js";
import type { Aktendienst } from "../worker/aktendienst.js";
import { Arbeiterhof } from "./arbeiterhof.js";
import { baueDirektenArbeiter } from "./pruefhilfen/direkterArbeiter.js";
import type { Sicherungsvorgabe } from "./sicherungsweg.js";
import { Vermittlung } from "./vermittlung.js";

const wegwerf: string[] = [];
afterEach(() => {
  for (const ordner of wegwerf.splice(0)) rmSync(ordner, { recursive: true, force: true });
});

interface Aufbau {
  readonly wurzel: string;
  readonly stick: string;
  readonly dienste: Map<string, Aktendienst>;
  readonly vermittlung: Vermittlung;
}

function neueWurzel(): string {
  const wurzel = mkdtempSync(path.join(os.tmpdir(), "s1-sicherung-vermittlung-"));
  wegwerf.push(wurzel);
  mkdirSync(path.join(wurzel, "stick"));
  return wurzel;
}

function baue(wurzel: string, vorgabe?: Sicherungsvorgabe): Aufbau {
  const dienste = new Map<string, Aktendienst>();
  const vermittlung = new Vermittlung({
    hof: new Arbeiterhof({ fabrik: (start) => baueDirektenArbeiter(start, dienste), sende: () => undefined }),
    ...(vorgabe === undefined ? {} : { sicherungsvorgabe: vorgabe }),
    dateisystem: knotenDateisystem(),
    einstellungsdatei: path.join(wurzel, "profil", "einstellungen.json"),
    spiegelwurzel: path.join(wurzel, "profil", "spiegel"),
    plattform: vorgabe === undefined ? "linux" : "web",
    electron: "43.0.0",
    programmversion: "0.0.0-test",
    rechnername: "pruefrechner",
    benutzer: "pruefer",
    protokolliere: () => undefined,
  });
  return { wurzel, stick: path.join(wurzel, "stick"), dienste, vermittlung };
}

async function ruf<T>(a: Aufbau, anfrage: Ruf): Promise<T> {
  const antwort = await a.vermittlung.beantworte(anfrage);
  if (!antwort.ok) throw new Error(antwort.meldung);
  return antwort.wert as T;
}

function setze(a: Aufbau, mehr: Partial<Einstellungen> = {}): Promise<Einstellungen> {
  return ruf(a, { art: "einstellungenSetzen", einstellungen: { sharePfad: path.join(a.wurzel, "share"), anzeigename: "S1", ...mehr } });
}

async function anlegen(a: Aufbau): Promise<string> {
  const { akteId } = await ruf<{ akteId: string }>(a, {
    art: "einsatzAnlegen",
    name: "Hochwasser Weser-Ems",
    datum: "2026-09-10",
    einsatzArt: "UEBUNG",
    fuestName: "FüSt Oldenburg",
    beginn: new Date(Date.now() - 3_600_000).toISOString(),
    schichtmodell: "ZWEI_SCHICHT",
  });
  return akteId;
}

function sicherung(ziel: string, teil: Partial<Sicherungseinstellung> = {}): Sicherungseinstellung {
  return { an: true, ziel, taktMinuten: 30, aufbewahren: 24, excel: false, ...teil };
}

async function sichere(a: Aufbau, akteId: string): Promise<string[]> {
  const dienst = a.dienste.get(akteId);
  await dienst?.takt();
  await dienst?.sicherung.fertig();
  return readdirSync(a.stick);
}

describe("Die Sicherung als Einstellung des Arbeitsplatzes", () => {
  it("erreicht einen offenen Einsatz, geputzt, und schaltet sich wieder aus", async () => {
    const a = baue(neueWurzel());
    await setze(a);
    const akteId = await anlegen(a);
    expect(await sichere(a, akteId)).toEqual([]);
    const gemerkt = await setze(a, { sicherung: sicherung(` ${a.stick} `, { taktMinuten: 1 }) });
    expect(gemerkt.sicherung).toEqual(sicherung(a.stick, { taktMinuten: 5 }));
    expect(await sichere(a, akteId)).toHaveLength(1);
    await setze(a, { sicherung: sicherung("") });
    expect(a.dienste.get(akteId)?.sicherung.stand()).toBeUndefined();
  });

  it("gilt nach einem Neustart weiter", async () => {
    const wurzel = neueWurzel();
    const vorher = baue(wurzel);
    await setze(vorher, { sicherung: sicherung(vorher.stick, { excel: true }) });
    const a = baue(wurzel);
    expect((await ruf<Einstellungen>(a, { art: "einstellungenLesen" })).sicherung).toEqual(sicherung(a.stick, { excel: true }));
    expect(await sichere(a, await anlegen(a))).toHaveLength(2);
  });

  it("„Jetzt sichern“ beginnt einen Lauf, ohne Zielordner sagt es warum nicht", async () => {
    const a = baue(neueWurzel());
    await setze(a);
    const akteId = await anlegen(a);
    await expect(ruf(a, { art: "sicherungJetzt", akteId })).rejects.toThrow("kein Zielordner");
    await setze(a, { sicherung: sicherung(a.stick, { an: false }) });
    expect(await ruf(a, { art: "sicherungJetzt", akteId })).toBe(true);
    await a.dienste.get(akteId)?.sicherung.fertig();
    expect(readdirSync(a.stick)).toHaveLength(1);
  });
});

describe("Die Vorgabe des Dienstes", () => {
  it("gilt für jeden Browser und lässt sich dort nicht ändern", async () => {
    const wurzel = neueWurzel();
    const vorgabe = sicherung(path.join(wurzel, "stick"));
    const a = baue(wurzel, { einstellung: vorgabe });
    expect((await ruf<Umgebung>(a, { art: "umgebung" })).sicherungVorgegeben).toBe(true);
    const gemerkt = await setze(a, { sicherung: sicherung(path.join(wurzel, "anderswo"), { aufbewahren: 1 }) });
    expect(gemerkt.sicherung).toEqual(vorgabe);
    const namen = await sichere(a, await anlegen(a));
    expect(namen).toHaveLength(1);
    expect(namen[0]).toContain("_sicherung_web_");
  });

  it("ohne Ziel bleibt die Sicherung aus, auch wenn ein Browser eines schickt", async () => {
    const a = baue(neueWurzel(), {});
    expect((await setze(a, { sicherung: sicherung(a.stick) })).sicherung).toBeUndefined();
    expect(await sichere(a, await anlegen(a))).toEqual([]);
  });
});
