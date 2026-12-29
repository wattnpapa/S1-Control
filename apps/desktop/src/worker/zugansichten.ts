/** Die Ansichten zu Zügen und eigenen Spalten (S1-Ausbau §3, §5) — neben `aktendienst.ts`, das längst zu groß ist. */

import { projektion, type EinheitZustand, type Zustand } from "@s1/domaene";

import type { Lagebild, Spaltenansicht, Zugansicht, Zugeinheit, Zugteil } from "../kontrakt/index.js";

type Lagezeiger = Zugansicht["lageZeiger"];

function text(wert: unknown): string | undefined {
  return typeof wert === "string" && wert !== "" ? wert : undefined;
}

function zugteil(einheit: EinheitZustand): Zugteil {
  const stand = {
    abschnittId: text(einheit.wirksamerAbschnittId),
    status: text(einheit.status.wert),
    schicht: text(einheit.schicht?.wert),
    eingetroffenAm: text(einheit.eingetroffenAm?.wert),
    ovVerlassenAm: text(einheit.ovVerlassenAm?.wert),
  };
  const gesetzt = Object.fromEntries(Object.entries(stand).filter(([, wert]) => wert !== undefined));
  return { einheitId: einheit.id, name: text(einheit.bezeichnung.wert) ?? einheit.id, ...gesetzt };
}

function zugeinheit(zustand: Zustand, einheit: EinheitZustand): Zugeinheit {
  const zugId = text(einheit.uebergeordneteEinheitId?.wert);
  const quelle = einheit.staerkeQuelle?.wert;
  const { gemeldeteStaerke, wirksameStaerkeQuelle, teileinheitenSumme } = projektion.zugangaben(zustand, einheit);
  return {
    ...zugteil(einheit),
    ...(zugId === undefined ? {} : { zugId }),
    staerkeQuelle: quelle === "EIGEN" || quelle === "TEILE" ? quelle : null,
    wirksameStaerkeQuelle,
    gemeldeteStaerke,
    ...(teileinheitenSumme === undefined ? {} : { teileinheitenSumme }),
  };
}

export function zugansicht(zustand: Zustand, lageZeiger: Lagezeiger, einheitIds: readonly string[]): Zugansicht {
  const teileinheiten = Object.fromEntries(einheitIds.map((id) => [id, projektion.alleTeileinheiten(zustand, id).map(zugteil)]));
  const einheiten = Object.fromEntries(
    einheitIds.flatMap((id) => {
      const einheit = zustand.einheiten[id];
      return einheit === undefined ? [] : [[id, zugeinheit(zustand, einheit)] as const];
    }),
  );
  return { lageZeiger, zuege: projektion.moeglicheZuege(zustand, einheitIds), teileinheiten, einheiten };
}

/** Das Feld des Lagebilds zu fehlenden Köpfen; leer bleibt es weg. */
export function zugwarnungenTeil(zustand: Zustand): Pick<Lagebild, "zugwarnungen"> {
  const zugwarnungen = projektion.zugwarnungen(zustand);
  return zugwarnungen.length === 0 ? {} : { zugwarnungen };
}

export function spaltenansicht(zustand: Zustand, lageZeiger: Lagezeiger): Spaltenansicht {
  return { lageZeiger, spalten: projektion.eigeneSpalten(zustand, { mitEntfernten: true }) };
}
