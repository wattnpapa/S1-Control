/**
 * Filter und Gruppierung der Einheitentabelle als Zustand des Fensters
 * (KONZEPT-S1-AUSBAU.md §6).
 *
 * Beides gehört weder in die Akte noch an einen anderen Arbeitsplatz: Wer
 * nach Atemschutzgeräteträgern sucht, will niemandem die Tabelle leeren. Es
 * gilt deshalb auch nicht über das Schließen hinaus — ein Filter von gestern
 * wäre genau die Teilsumme, die jemand für die Ist-Stärke hält.
 */

import { useMemo, useState } from "react";

import type { Auswertungsfelder, Filterbedingungswahl, Gruppierungsangabe } from "../kontrakt/index.js";
import { umgeschaltet } from "./useSpaltenwahl.js";

export interface Auswertung {
  readonly filter: readonly Filterbedingungswahl[];
  readonly gruppierung: Gruppierungsangabe | undefined;
  /** Die Felder für den Ruf; dieselbe Referenz, solange sich nichts ändert. */
  readonly felder: Auswertungsfelder;
  /** Ersetzt die Bedingung zu diesem Merkmal; ohne Werte und Grenzen fällt sie weg. */
  setzeBedingung(bedingung: Filterbedingungswahl): void;
  loeseFilter(): void;
  /** `undefined` heißt: zurück zur Gliederung nach Bereich. */
  gruppiere(wahl: Gruppierungsangabe | undefined): void;
  schalteGruppe(schluessel: string): void;
  setzeZugeklappt(schluessel: readonly string[]): void;
  /** Das Filtermenü ist offen: Die Tabelle liefert seine Auswahl mit. */
  setzeMenueOffen(offen: boolean): void;
}

type Merkmalbezug = Pick<Filterbedingungswahl, "merkmal" | "spalteId">;

export function gleichesMerkmal(a: Merkmalbezug, b: Merkmalbezug): boolean {
  return a.merkmal === b.merkmal && a.spalteId === b.spalteId;
}

export function istLeer({ werte, mindestens, hoechstens }: Filterbedingungswahl): boolean {
  return werte.length === 0 && mindestens === undefined && hoechstens === undefined;
}

/** Bestehende Bedingungen behalten ihren Platz: Die Marken sollen beim Ankreuzen nicht springen. */
export function mitBedingung(filter: readonly Filterbedingungswahl[], neu: Filterbedingungswahl): readonly Filterbedingungswahl[] {
  if (istLeer(neu)) return filter.filter((b) => !gleichesMerkmal(b, neu));
  return filter.some((b) => gleichesMerkmal(b, neu)) ? filter.map((b) => (gleichesMerkmal(b, neu) ? neu : b)) : [...filter, neu];
}

export function useAuswertung(): Auswertung {
  const [filter, setzeFilter] = useState<readonly Filterbedingungswahl[]>([]);
  const [gruppierung, setzeGruppierung] = useState<Gruppierungsangabe | undefined>(undefined);
  const [zugeklappt, setzeZugeklappt] = useState<readonly string[]>([]);
  const [menueOffen, setzeMenueOffen] = useState(false);
  const felder = useMemo<Auswertungsfelder>(
    () => ({
      ...(filter.length === 0 ? {} : { filter: [...filter] }),
      ...(gruppierung === undefined ? {} : { gruppierung }),
      ...(gruppierung === undefined || zugeklappt.length === 0 ? {} : { zugeklappt: [...zugeklappt] }),
      ...(menueOffen ? { mitFilterauswahl: true } : {}),
    }),
    [filter, gruppierung, zugeklappt, menueOffen],
  );
  return {
    filter,
    gruppierung,
    felder,
    setzeBedingung: (bedingung) => {
      setzeFilter((bisher) => mitBedingung(bisher, bedingung));
    },
    loeseFilter: () => {
      setzeFilter([]);
    },
    gruppiere: (wahl) => {
      setzeGruppierung(wahl);
      setzeZugeklappt([]);
    },
    schalteGruppe: (schluessel) => {
      setzeZugeklappt((bisher) => umgeschaltet(bisher, schluessel));
    },
    setzeZugeklappt,
    setzeMenueOffen,
  };
}
