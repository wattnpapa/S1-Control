/**
 * Die Tagebuchsätze der Züge und der eigenen Spalten (KONZEPT-S1-AUSBAU.md §3, §5).
 *
 * „Zug" und Spalte stehen mit Namen, die Stärkequelle als Wort — nie eine
 * Kennung oder ein Schlüssel. Gesucht wird der Name heute, wie im übrigen
 * Tagebuch.
 */

import type { EingehendesEreignis } from "../fold.js";
import { SPALTENART_WORT, STAERKE_QUELLE_WORT, type Spaltenart, type StaerkeQuelle } from "../zug-werte.js";
import type { Zustand } from "../zustand.js";
import { eigeneSpalten, spaltenwertText } from "./spalten.js";
import { einheitenname } from "./tagebuch-klartext.js";

function vorherAus(ereignis: EingehendesEreignis): unknown {
  return "vorher" in ereignis ? ereignis.vorher : undefined;
}

function feldAus(ereignis: EingehendesEreignis, schluessel: string): unknown {
  return (ereignis.nutzlast as Readonly<Record<string, unknown>> | null)?.[schluessel];
}

/** Der Name einer eigenen Spalte statt ihrer Kennung. */
export function spaltenname(zustand: Zustand, id: unknown): string {
  const name = typeof id === "string" ? zustand.spalten?.[id]?.name.wert : undefined;
  return typeof name === "string" ? name : "eine Spalte, die nicht mehr geführt wird";
}

function zugehoerigkeit(zustand: Zustand, ereignis: EingehendesEreignis, betreff: string): string {
  const wer = betreff.split(": ")[0] ?? betreff;
  const vorher = vorherAus(ereignis);
  if (typeof ereignis.neu !== "string") {
    return `${wer}: aus dem Zug gelöst${typeof vorher === "string" ? ` (war ${einheitenname(zustand, vorher)})` : ""}`;
  }
  const von = typeof vorher === "string" ? ` (vorher ${einheitenname(zustand, vorher)})` : "";
  return `${wer}: gehört zu ${einheitenname(zustand, ereignis.neu)}${von}`;
}

function quellenwort(wert: unknown): string {
  if (typeof wert !== "string") return "Vorgabe";
  return Object.hasOwn(STAERKE_QUELLE_WORT, wert) ? STAERKE_QUELLE_WORT[wert as StaerkeQuelle] : wert;
}

/** Zugzugehörigkeit und Stärkequelle; `undefined` für die übrigen Stammdaten. */
export function zugsatz(zustand: Zustand, ereignis: EingehendesEreignis, betreff: string): string | undefined {
  const feld = feldAus(ereignis, "feld");
  if (feld === "uebergeordneteEinheitId") return zugehoerigkeit(zustand, ereignis, betreff);
  if (feld === "staerkeQuelle") return `${betreff} (Stärke des Zuges): ${quellenwort(vorherAus(ereignis))} → ${quellenwort(ereignis.neu)}`;
  return undefined;
}

function wertsatz(zustand: Zustand, ereignis: EingehendesEreignis, betreff: string): string {
  const id = feldAus(ereignis, "spalteId");
  const art = eigeneSpalten(zustand, { mitEntfernten: true }).find((s) => s.spalteId === id)?.art ?? "TEXT";
  const wort = (wert: unknown): string => spaltenwertText(art, wert) || "(leer)";
  const wer = betreff.split(": ")[0] ?? betreff;
  return `${wer}: ${spaltenname(zustand, id)}: ${wort(vorherAus(ereignis))} → ${wort(ereignis.neu)}`;
}

/** Der Satz für die Arten der eigenen Spalten; `undefined`, wenn der allgemeine Zusammenbau gilt. */
export function spaltensatz(zustand: Zustand, ereignis: EingehendesEreignis, betreff: string): string | undefined {
  switch (ereignis.typ) {
    case "SpalteAngelegt": {
      const art = feldAus(ereignis, "art");
      const wort = typeof art === "string" && Object.hasOwn(SPALTENART_WORT, art) ? SPALTENART_WORT[art as Spaltenart] : String(art);
      return `${betreff} (${wort})`;
    }
    case "SpalteEntfernt":
    case "SpalteWiederhergestellt":
      return betreff;
    case "SpaltenwertGesetzt":
      return wertsatz(zustand, ereignis, betreff);
    default:
      return undefined;
  }
}
