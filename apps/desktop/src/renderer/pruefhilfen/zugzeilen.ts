/** Tabellenzeilen und Zugansicht für die Tests der Züge — ausschließlich für Tests. */

import type { Staerke, Tabellenzeile } from "@s1/domaene";

import type { Zugansicht, Zugeinheit, Zugteil } from "../../kontrakt/index.js";

export const st = (fuehrer: number, unterfuehrer: number, mannschaft: number): Staerke => ({ fuehrer, unterfuehrer, mannschaft });

export function zugzeile(id: string, teil: Partial<Tabellenzeile> = {}, status = "IM_EINSATZ"): Tabellenzeile {
  const staerke = teil.gemeldeteStaerke ?? st(0, 1, 8);
  const text = `${String(staerke.fuehrer)}/${String(staerke.unterfuehrer)}/${String(staerke.mannschaft)}`;
  return {
    einheitId: id, abschnittId: "EA1", abschnittName: "EA 1 Deich", anzeige: `Einheit ${id}`, reihenfolge: 1,
    staerke, gemeldeteStaerke: staerke, gesamt: 0, zaehlklasse: "ist", entfernt: false, aufgegangen: false, hinweise: [], teileinheitIds: [], staerkeZaehlt: true,
    zellen: {
      bezeichnung: { text: `Einheit ${id}`, wert: `Einheit ${id}`, umstritten: false },
      organisation: { text: "THW", wert: "THW", umstritten: false },
      status: { text: status, wert: status, umstritten: false },
      staerke: { text, wert: staerke, umstritten: false },
    },
    ...teil,
  };
}

export function zugeinheit(einheitId: string, teil: Partial<Zugeinheit> = {}): Zugeinheit {
  return { einheitId, name: `Einheit ${einheitId}`, abschnittId: "EA1", status: "IM_EINSATZ", staerkeQuelle: null, wirksameStaerkeQuelle: "EIGEN", gemeldeteStaerke: st(0, 1, 8), ...teil };
}

export function zugansicht(einheiten: readonly Zugeinheit[], teileinheiten: { readonly [id: string]: readonly Zugteil[] } = {}, zuege: Zugansicht["zuege"] = []): Zugansicht {
  return { lageZeiger: 1, zuege, teileinheiten, einheiten: Object.fromEntries(einheiten.map((e) => [e.einheitId, e])) } as unknown as Zugansicht;
}

export const BAUM = {
  lageZeiger: 1,
  baum: [
    { id: "EA1", name: "EA 1 Deich", typ: "EINSATZORT", tiefe: 0, kinder: [] },
    { id: "EA2", name: "EA 2 Klärwerk", typ: "EINSATZORT", tiefe: 0, kinder: [] },
  ],
};
