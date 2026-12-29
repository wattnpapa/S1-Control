/**
 * Suche, Filter und Gruppierung bei 5.000 Einheiten mit 45.000 Personen und
 * 10.000 Fahrzeugen (KONZEPT-S1-AUSBAU.md §6).
 *
 * Eine Uhr gibt es in Ring 2 nicht, deshalb steht die Messung hier (siehe
 * `leistung-projektion.test.ts`). Festgehalten wird, dass jede Taste in der
 * Suche schnell bleibt: Personen und Fahrzeuge sind einmal nach Einheit
 * sortiert, nicht je Einheit gesucht. Mit der naiven Fassung läge schon ein
 * Lauf bei 5.000 × 45.000 Vergleichen.
 */

import { describe, expect, it } from "vitest";

import { SCHEMA_VERSION, ereignisId, falteHinzu, leereFaltung, materialisiere, projektion, type EingehendesEreignis, type Zustand } from "@s1/domaene";

const CLIENT = "leistung0000000000000000000000";
const EINHEITEN = 5_000;
const PERSONEN_JE_EINHEIT = 9;
const FAHRZEUGE_JE_EINHEIT = 2;
/** Großzügig wie nebenan: Der Läufer ist ausgelastet, gemessen wird die Größenordnung. */
const ERSTER_LAUF_MS = 3_000;
const JE_TASTE_MS = 200;

const FUNKTIONEN = [["GrFü"], ["TrFü", "AGT"], ["He", "Spr"], ["He"], ["Sprechfunker/-in"], ["Bed. Ladekran"], ["He", "AGT"], ["SanHe"], ["He"]];

function baueLage(): Zustand {
  const ereignisse: EingehendesEreignis[] = [];
  const nimm = (typ: string, nutzlast: Record<string, unknown>): void => {
    const n = ereignisse.length + 1;
    ereignisse.push({
      id: ereignisId(CLIENT, n),
      hlc: { millisekunden: n, zaehler: 0, clientId: CLIENT },
      schemaVersion: SCHEMA_VERSION,
      akteur: { benutzer: "Messung", host: "messrechner", clientId: CLIENT },
      wanduhr: new Date(Date.parse("2026-09-10T08:00:00+02:00") + n).toISOString(),
      typ,
      nutzlast,
    });
  };
  nimm("EinsatzAngelegt", { einsatzId: "E1", name: "Großschadenslage", art: "EINSATZ", fuestName: "FüSt 1", beginn: "2026-09-10T08:00:00+02:00", schichtmodell: "ZWEI_SCHICHT", kosten: { psaKostenProSatz: 180, vdaProTag: 150, ukVerpflegungProTag: 20, geplanteEinsatztage: 5 } });
  nimm("AbschnittAngelegt", { abschnittId: "EO", name: "Einsatzort", typ: "EINSATZORT", reihenfolge: 1 });
  for (let i = 0; i < EINHEITEN; i += 1) {
    const einheitId = `E-${String(i).padStart(5, "0")}`;
    const ort = `Ort ${String(i % 300)}`;
    nimm("EinheitGemeldet", { einheitId, abschnittId: "EO", bezeichnung: `Bergungsgruppe ${ort}`, organisation: "THW", hierarchie: [{ art: "Ortsverband", name: ort }], ebene: "GRUPPE", staerke: { fuehrer: 0, unterfuehrer: 1, mannschaft: 8 }, personalErfassung: "VOLLSTAENDIG", status: i % 2 === 0 ? "IM_EINSATZ" : "ANMARSCH", reihenfolge: i, istFuehrungDesAbschnitts: false });
    for (let p = 0; p < PERSONEN_JE_EINHEIT; p += 1) {
      nimm("PersonHinzugefuegt", { personId: `${einheitId}-P${String(p)}`, einheitId, nachname: `N${String(p)}`, vorname: "V", rolle: "MANNSCHAFT", funktionen: FUNKTIONEN[p] ?? [], fahrerlaubnisse: [p % 3 === 0 ? "CE" : "B"], geschlecht: "WEIBLICH", ernaehrung: "FLEISCH", kontakte: [], zusatzqualifikationen: [] });
    }
    for (let f = 0; f < FAHRZEUGE_JE_EINHEIT; f += 1) {
      nimm("FahrzeugAngelegt", { fahrzeugId: `${einheitId}-F${String(f)}`, einheitId, typ: f === 0 ? "GKW" : "Anh DLE", kennzeichen: `THW-${String(80_000 + i)}`, status: "EINSATZBEREIT" });
    }
  }
  return materialisiere(falteHinzu(leereFaltung(), ereignisse));
}

function dauer(tue: () => void): number {
  const beginn = performance.now();
  tue();
  return performance.now() - beginn;
}

function mittel(laeufe: number, tue: () => void): number {
  return dauer(() => { for (let i = 0; i < laeufe; i += 1) tue(); }) / laeufe;
}

describe("Suche, Filter und Gruppierung bei 5.000 Einheiten", () => {
  it("bleiben je Tastendruck weit unter einer halben Sekunde", () => {
    const zustand = baueLage();
    const seite = { von: 0, anzahl: 100, gliederung: true } as const;
    const agt = [{ merkmal: "qualifikation", werte: ["q:AGT"] }] as const;
    // Der erste Lauf baut Index und Suchtexte, jeder weitere am selben Stand benutzt sie.
    const messung = {
      ohneSuche: mittel(5, () => projektion.einheitentabelle(zustand, seite)),
      sucheErsterLauf: dauer(() => projektion.einheitentabelle(zustand, { ...seite, suche: "81234" })),
      sucheWeitere: mittel(10, () => projektion.einheitentabelle(zustand, { ...seite, suche: "ladekran" })),
      filter: mittel(5, () => projektion.einheitentabelle(zustand, { ...seite, filter: agt })),
      gruppiert: mittel(5, () => projektion.einheitentabelle(zustand, { ...seite, gruppierung: { nach: "herkunft" } })),
      filtermenue: mittel(3, () => projektion.einheitentabelle(zustand, { ...seite, filter: agt, mitFilterauswahl: true })),
    };
    if (process.env.S1_MESSUNG === "1") console.log(JSON.stringify(messung));
    expect(projektion.einheitentabelle(zustand, { ...seite, suche: "81234" }).gesamtzahl).toBe(1);
    expect(messung.sucheErsterLauf).toBeLessThan(ERSTER_LAUF_MS);
    expect(messung.sucheWeitere).toBeLessThan(JE_TASTE_MS);
  }, 60_000);
});
