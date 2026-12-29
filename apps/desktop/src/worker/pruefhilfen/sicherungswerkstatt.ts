/**
 * Die Werkstatt der Sicherungstests: echter Aktendienst und echtes
 * Dateisystem, aber eine gestellte Uhr — anders als `werkstatt.ts`.
 */

import * as fsp from "node:fs/promises";
import path from "node:path";

import { Einsatzablage, knotenDateisystem, type Dateisystem } from "@s1/speicher";

import type { Mitteilung, Sicherungseinstellung, Sicherungsstand } from "../../kontrakt/index.js";
import { Aktendienst } from "../aktendienst.js";
import type { Sicherungsplatz } from "../sicherungsplatz.js";
import { EINSATZ_ID, baueWerkstatt, legeEinsatzordnerAn, type Platz } from "./werkstatt.js";

export const MINUTE = 60_000;

export interface Sicherungswerkstatt {
  readonly ziel: string;
  readonly share: string;
  readonly wurzel: string;
  /** Stellt die Uhr vor. */
  vor(minuten: number): void;
  platz(nummer: number, zusatz?: { dateisystem?: Dateisystem; sicherungsplatz?: Sicherungsplatz }): Promise<Platz>;
  /** Die Dateien im Ziel, sortiert. */
  dateien(): Promise<string[]>;
}

export async function sicherungswerkstatt(): Promise<Sicherungswerkstatt> {
  const { wurzel, share } = baueWerkstatt();
  await legeEinsatzordnerAn(wurzel, share);
  const ziel = path.join(wurzel, "stick");
  await fsp.mkdir(ziel);
  let jetzt = Date.now();
  return {
    ziel,
    share,
    wurzel,
    vor: (minuten) => {
      jetzt += minuten * MINUTE;
    },
    dateien: async () => (await fsp.readdir(ziel)).sort(),
    platz: async (nummer, zusatz = {}) => {
      const clientId = `${String(nummer)}${"0".repeat(31)}`;
      const mitteilungen: Mitteilung[] = [];
      const dienst = new Aktendienst({
        akteId: `akte-${String(nummer)}`,
        dateisystem: zusatz.dateisystem ?? knotenDateisystem(),
        zeit: () => jetzt,
        ablage: new Einsatzablage(share, path.join(wurzel, `lokal-${String(nummer)}`, EINSATZ_ID)),
        clientId,
        einsatzId: EINSATZ_ID,
        akteur: { benutzer: `Bediener ${String(nummer)}`, host: "rechner", clientId },
        anzeigename: `Platz ${String(nummer)}`,
        rechnername: "rechner",
        programmversion: "0.0.0-test",
        neueKennung: () => `${String(nummer + 7)}${"f".repeat(31)}`,
        sende: (m) => mitteilungen.push(m),
        takte: { spiegelungMs: 0, taktAMs: 0, taktBMs: 0, praesenzMs: 0, monitorMs: 0 },
        ...(zusatz.sicherungsplatz === undefined ? {} : { sicherungsplatz: zusatz.sicherungsplatz }),
      });
      await dienst.oeffne();
      return { dienst, mitteilungen, share, wurzel, nummer };
    },
  };
}

export function einstellung(ziel: string, teil: Partial<Sicherungseinstellung> = {}): Sicherungseinstellung {
  return { an: true, ziel, taktMinuten: 30, aufbewahren: 24, excel: false, ...teil };
}

export async function takte(platz: Platz): Promise<void> {
  await platz.dienst.takt();
  await platz.dienst.sicherung.fertig();
}

/** Eine Änderung an der Lage. */
export async function aendere(platz: Platz, mannschaft: number): Promise<void> {
  const vorher = platz.dienst.zustand.einheiten["U1"]?.staerke.wert;
  const ergebnis = await platz.dienst.bediene({
    typ: "StaerkeGeaendert",
    nutzlast: { einheitId: "U1" },
    vorher,
    neu: { fuehrer: 0, unterfuehrer: 1, mannschaft },
  });
  if (ergebnis.art !== "geschrieben") throw new Error(`Änderung nicht geschrieben: ${ergebnis.art}`);
}

export function stand(platz: Platz): Sicherungsstand {
  const s = platz.dienst.sicherung.stand();
  if (s === undefined) throw new Error("Keine Sicherung eingestellt.");
  return s;
}

/** Ein Dateisystem, dessen Schreiben ins Ziel der Test steuert. */
export function mitZiel(vorSchreiben: (pfad: string) => Promise<void>): Dateisystem {
  const echt = knotenDateisystem();
  return {
    ...echt,
    async schreibeNeuAnlegen(pfad, bytes) {
      if (pfad.endsWith(".teil")) await vorSchreiben(pfad);
      return echt.schreibeNeuAnlegen(pfad, bytes);
    },
  };
}
