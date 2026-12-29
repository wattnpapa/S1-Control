import { describe, expect, it } from "vitest";

import { anlageEreignis, staerke } from "../pruefhilfen/ereignisbau.js";
import { Zuglage } from "../pruefhilfen/zuglage.js";
import { einheitentabelle, eigeneSpalten, hintereFunkrufnummer, untertabelle, type Filterbedingung, type Tabellenoptionen } from "./index.js";

const ov = (name: string, art = "Ortsverband") => ({ hierarchie: [{ art, name }] });

/** Zuglage mit Personen und Fahrzeugen. */
class Lage extends Zuglage {
  person(personId: string, einheitId: string, felder: Record<string, unknown> = {}): this {
    return this.nimm((h, n) => anlageEreignis(h, n, "PersonHinzugefuegt", { personId, einheitId, nachname: personId, vorname: "Kim", rolle: "MANNSCHAFT", funktionen: [], fahrerlaubnisse: [], geschlecht: "WEIBLICH", ernaehrung: "FLEISCH", kontakte: [], zusatzqualifikationen: [], ...felder }));
  }
  fahrzeug(fahrzeugId: string, einheitId: string, felder: Record<string, unknown> = {}): this {
    return this.nimm((h, n) => anlageEreignis(h, n, "FahrzeugAngelegt", { fahrzeugId, einheitId, typ: "GKW", status: "EINSATZBEREIT", ...felder }));
  }
}

const lage = () =>
  new Lage()
    .grundlage()
    .einheit("B1", staerke(0, 2, 7), { bezeichnung: "Bergungsgruppe Oldenburg (NI)", ...ov("Oldenburg (NI)") })
    .einheit("B2", staerke(0, 2, 7), { bezeichnung: "Bergungsgruppe", abschnittId: "B", ...ov("OV Oldenburg") })
    .einheit("R", staerke(0, 2, 7), { bezeichnung: "FGr R (A) Varel", status: "ANMARSCH", ...ov("Varel") })
    .einheit("F", staerke(0, 1, 5), { bezeichnung: "Löschstaffel Oldenburg", organisation: "FEUERWEHR", ...ov("Oldenburg", "Feuerwehr") })
    .einheit("O", staerke(0, 0, 3), { bezeichnung: "Trupp ohne Bogen" })
    .person("p1", "B1", { funktionen: ["AGT", "He"], fahrerlaubnisse: ["CE"] })
    .person("p2", "B1", { funktionen: ["He"], zusatzqualifikationen: ["Atemschutzgeräteträger"] })
    .person("p3", "R", { funktionen: ["AGT"], fahrerlaubnisse: ["C"] })
    .person("p4", "F", { funktionen: ["Sprechfunker/-in"] })
    .person("p5", "B2", { funktionen: ["Beauftragter für alles"] })
    .fahrzeug("f1", "B1", { kennzeichen: "THW-81234", funkrufname: { kennwort: "Heros", eigenerStandort: true, ort: "Oldenburg", teile: [22, 51] } })
    .fahrzeug("f2", "R", { typ: "Bagger" })
    .fahrzeug("f3", "R", { typ: "Baumaschine Bagger" });

const agt: Filterbedingung = { merkmal: "qualifikation", werte: ["q:AGT"] };
const tabelle = (l: Zuglage, o: Tabellenoptionen) => einheitentabelle(l.falte(), o);
const ids = (l: Zuglage, o: Tabellenoptionen) => tabelle(l, o).zeilen.map((z) => z.einheitId);

describe("Der Filter", () => {
  it("beantwortet „Wie viele Atemschutzgeräteträger habe ich vor Ort und wo?“", () => {
    const t = tabelle(lage(), { filter: [agt] });
    expect(t.zeilen.map((z) => z.einheitId)).toEqual(["B1", "R"]);
    expect(t.auswahl?.zahlen).toEqual([{ art: "personen", merkmal: "qualifikation", titel: "Atemschutzgeräteträger/in (AGT)", ist: 2, erwartet: 1, beendet: 0 }]);
    expect(t.auswahl?.ohnePersonen).toEqual({ einheiten: 1, ist: 3, erwartet: 0 });
    expect(t.auswahl?.bedingungen[0]?.text).toBe("Qualifikation: Atemschutzgeräteträger/in (AGT)");
  });

  it("findet Einheiten mit Bagger, gleich ob Kürzel oder Langname", () => {
    const t = tabelle(lage(), { filter: [{ merkmal: "fahrzeugtyp", werte: ["v:Bagger"] }] });
    expect(t.zeilen.map((z) => z.einheitId)).toEqual(["R"]);
    expect(t.auswahl?.zahlen[0]).toMatchObject({ art: "fahrzeuge", ist: 0, erwartet: 2 });
    expect(t.auswahl?.ohnePersonen).toBeUndefined();
  });

  it("findet alle Einheiten eines OV aus Bogen und Handeingabe, nicht aber die Feuerwehr desselben Ortes", () => {
    expect(ids(lage(), { filter: [{ merkmal: "herkunft", werte: ["ov:oldenburg ni"] }] })).toEqual(["B1", "B2"]);
  });

  it("verbindet Werte mit oder, Bedingungen mit und", () => {
    expect(ids(lage(), { filter: [{ merkmal: "qualifikation", werte: ["q:AGT", "q:Spr"] }] })).toEqual(["B1", "F", "R"]);
    expect(ids(lage(), { filter: [agt, { merkmal: "abschnitt", werte: ["A"] }, { merkmal: "fahrerlaubnis", werte: ["CE"] }] })).toEqual(["B1"]);
    expect(ids(lage(), { filter: [{ merkmal: "organisation", werte: [] }] })).toHaveLength(5);
  });

  it("nennt „ohne Angabe“ bei Personen die nicht erfassten, nicht die ohne diese Qualifikation", () => {
    expect(ids(lage(), { filter: [{ merkmal: "qualifikation", werte: [""] }] })).toEqual(["O"]);
    expect(ids(lage(), { filter: [{ merkmal: "herkunft", werte: [""] }] })).toEqual(["O"]);
  });

  it("zählt Personen entfernter Einheiten und entfernte Personen nicht", () => {
    const l = lage().feld("EinheitEntfernt", { einheitId: "B1", grund: "doppelt" }, true).feld("PersonEntfernt", { personId: "p3", grund: "abgereist" }, true);
    expect(tabelle(l, { filter: [agt], mitStillgelegten: true }).auswahl?.zahlen[0]).toMatchObject({ ist: 0, erwartet: 0 });
  });

  it("filtert vor der Zählung je Status und lässt ohne Filter alles, wie es war", () => {
    expect(tabelle(lage(), { filter: [agt] }).jeStatus).toMatchObject({ IM_EINSATZ: { anzahl: 1 }, ANMARSCH: { anzahl: 1 } });
    const ohne = tabelle(lage(), {});
    expect(ohne.auswahl).toBeUndefined();
    expect(ohne.filterauswahl).toBeUndefined();
    expect(ohne.gruppierung).toBeUndefined();
  });

  it("filtert eine eigene Zahlenspalte nach Grenzen", () => {
    const l = lage().nimm((h, n) => anlageEreignis(h, n, "SpalteAngelegt", { spalteId: "S", name: "Pumpen", art: "ZAHL", reihenfolge: 1 }));
    for (const [einheitId, neu] of [["B1", 2], ["B2", 5]] as const) l.feld("SpaltenwertGesetzt", { einheitId, spalteId: "S" }, neu);
    expect(eigeneSpalten(l.falte())).toHaveLength(1);
    const t = tabelle(l, { filter: [{ merkmal: "spalte", spalteId: "S", werte: [], mindestens: 3 }] });
    expect(t.zeilen.map((z) => z.einheitId)).toEqual(["B2"]);
    expect(t.auswahl?.bedingungen[0]?.text).toBe("Pumpen: mindestens 3");
  });
});

describe("Köpfe, die in der Teilsumme nicht zählen", () => {
  const zug = () =>
    new Lage().grundlage().einheit("Z", staerke(1, 3, 20)).einheit("G1", staerke(0, 2, 7)).einheit("G2").zuordnen("G1", "Z").zuordnen("G2", "Z").person("p", "G1", { funktionen: ["AGT"] });

  it("nennt sie getrennt, wenn nur die Teileinheit im Treffer ist", () => {
    const { auswahl } = tabelle(zug(), { filter: [agt] });
    expect(auswahl?.stand.ist).toEqual(staerke(0, 0, 0));
    expect(auswahl?.nichtGezaehlt.beimZug).toEqual({ einheiten: 1, ist: 9, erwartet: 0 });
    // Der Zug meldet die Köpfe; die Teileinheit fehlt also nicht in der Personenerfassung.
    expect(auswahl?.ohnePersonen?.einheiten).toBe(0);
  });

  it("nennt sie nicht noch einmal, wenn der Zug mit im Treffer ist", () => {
    const { auswahl } = tabelle(zug(), { filter: [{ merkmal: "zug", werte: ["Z"] }] });
    expect(auswahl?.stand.ist).toEqual(staerke(1, 3, 20));
    expect(auswahl?.nichtGezaehlt.beimZug.einheiten).toBe(0);
  });

  it("nennt beim Zug aus Teilen die Teileinheiten, die der Filter nicht trifft", () => {
    const { auswahl } = tabelle(zug().quelle("Z", "TEILE"), { suche: "einheit z", filter: [{ merkmal: "zug", werte: ["Z"] }, { merkmal: "ebene", werte: ["GRUPPE"] }], status: ["IM_EINSATZ"] });
    expect(auswahl?.nichtGezaehlt.beiTeileinheiten.einheiten).toBe(0);
    const nurZug = tabelle(zug().quelle("Z", "TEILE").feld("StatusGesetzt", { einheitId: "Z" }, "RUHE"), { status: ["RUHE"] });
    expect(nurZug.auswahl?.stand.ist).toEqual(staerke(0, 0, 0));
    expect(nurZug.auswahl?.nichtGezaehlt.beiTeileinheiten).toEqual({ einheiten: 2, ist: 18, erwartet: 0 });
  });
});

describe("Die Auswahl im Filtermenü", () => {
  const auswahl = (o: Tabellenoptionen) => tabelle(lage(), { ...o, mitFilterauswahl: true }).filterauswahl ?? [];
  const von = (o: Tabellenoptionen, merkmal: string) => auswahl(o).find((a) => a.merkmal === merkmal);

  it("nennt nur, was vorkommt, mit Einheiten und Stückzahl vor Ort", () => {
    expect(von({}, "qualifikation")?.werte.find((w) => w.wert === "q:AGT")).toEqual({ wert: "q:AGT", titel: "Atemschutzgeräteträger/in (AGT)", einheiten: 2, vorOrt: 2 });
    expect(von({}, "qualifikation")?.werte.at(-1)).toMatchObject({ wert: "", titel: "Personen nicht erfasst", einheiten: 1 });
    expect(von({}, "fahrerlaubnis")?.werte.map((w) => [w.wert, w.einheiten])).toEqual([["C", 2], ["CE", 1], ["", 1]]);
    expect(von({}, "zug")).toBeUndefined();
  });

  it("zählt unter den übrigen Bedingungen und behält den gewählten Wert", () => {
    const filter: Filterbedingung[] = [{ merkmal: "herkunft", werte: ["ov:varel"] }, { merkmal: "qualifikation", werte: ["q:Spr"] }];
    expect(von({ filter }, "qualifikation")?.werte.map((w) => [w.titel, w.einheiten])).toEqual([["Atemschutzgeräteträger/in (AGT)", 1], ["Sprechfunker/in (Spr)", 0]]);
  });
});

describe("Die Gruppierung", () => {
  it("bildet Gruppen mit Zwischensummen; zugeklappte behalten die Kopfzeile", () => {
    const t = tabelle(lage(), { gruppierung: { nach: "herkunft" }, zugeklappt: ["ov:oldenburg ni"], gliederung: true });
    expect(t.gliederung).toBeUndefined();
    expect(t.gruppierung?.gruppen.map((g) => [g.titel, g.von, g.zeilen, g.einheiten, g.erwartet])).toEqual([
      ["Feuerwehr Oldenburg", 0, 1, 1, 0],
      ["OV Oldenburg (NI)", 1, 2, 2, 0],
      ["OV Varel", 1, 1, 0, 9],
      ["ohne Angabe", 2, 1, 1, 0],
    ]);
    expect(t.zeilen.map((z) => z.einheitId)).toEqual(["F", "R", "O"]);
    expect(t.gesamtzahl).toBe(5);
    expect(t.gruppierung?.sichtbareZeilen).toBe(3);
  });

  it("fasst denselben Einheitstyp zusammen, gleich wie er geschrieben ist", () => {
    const gruppen = tabelle(lage(), { gruppierung: { nach: "einheitstyp" } }).gruppierung?.gruppen;
    expect(gruppen?.map((g) => [g.titel, g.zeilen])).toEqual([["Bergungsgruppe", 2], ["Fachgruppe Räumen (A)", 1], ["Löschstaffel", 1], ["Trupp ohne Bogen", 1]]);
  });

  it("ordnet Status nach dem Ablauf und nennt die gesuchten Personen je Gruppe", () => {
    const gruppen = tabelle(lage(), { gruppierung: { nach: "status" }, filter: [agt] }).gruppierung?.gruppen;
    expect(gruppen?.map((g) => [g.schluessel, g.zahlen[0]?.ist, g.zahlen[0]?.erwartet])).toEqual([["ANMARSCH", 0, 1], ["IM_EINSATZ", 2, 0]]);
  });

  it("stellt den Zug vor seine Teileinheiten und zählt jeden Kopf einmal", () => {
    const l = new Lage().grundlage().einheit("G1", staerke(0, 2, 7)).einheit("T", staerke(0, 1, 2)).einheit("Z", staerke(1, 3, 20)).einheit("F").zuordnen("G1", "Z").zuordnen("T", "G1");
    const t = tabelle(l, { gruppierung: { nach: "zug" } });
    expect(t.zeilen.map((z) => z.einheitId)).toEqual(["Z", "G1", "T", "F"]);
    expect(t.gruppierung?.gruppen.map((g) => [g.titel, g.staerke])).toEqual([["Einheit Z", staerke(1, 3, 20)], ["ohne Zug", staerke(0, 1, 8)]]);
  });

  it("rückt Teileinheiten in jeder Gruppierung unter ihren Zug, auch über Abschnitte hinweg", () => {
    const l = new Lage().grundlage().einheit("T", staerke(0, 1, 2), { abschnittId: "B" }).einheit("F").einheit("Z", staerke(1, 3, 20)).zuordnen("T", "Z");
    const reihe = (optionen: Tabellenoptionen) => tabelle(l, optionen).zeilen.map((z) => [z.einheitId, z.zugTiefe ?? 0]);
    expect(reihe({ gruppierung: { nach: "status" } })).toEqual([["F", 0], ["Z", 0], ["T", 1]]);
    // Fehlt der Zug unter den Treffern, steht die Teileinheit für sich und nennt ihn.
    expect(reihe({ suche: "einheit t", gruppierung: { nach: "status" } })).toEqual([["T", 0]]);
    // Nach Bereich steht sie, wo sie ist.
    expect(reihe({ gliederung: true })).toEqual([["F", 0], ["Z", 0], ["T", 0]]);
  });

  it("warnt auch gefiltert und gruppiert, wenn Köpfe in der Ist-Stärke fehlen", () => {
    const l = new Lage().grundlage().einheit("Z", staerke(1, 3, 20), { status: "ANMARSCH" }).einheit("T", staerke(0, 1, 8)).einheit("F").zuordnen("T", "Z");
    const nurTeil = tabelle(l, { suche: "einheit t", gruppierung: { nach: "status" } });
    expect(nurTeil.zeilen.map((z) => z.einheitId)).toEqual(["T"]);
    expect(nurTeil.auswahl?.zugwarnungen.map((w) => [w.zugId, w.koepfe])).toEqual([["Z", 9]]);
    expect(nurTeil.gruppierung?.gruppen[0]?.zugwarnungen).toHaveLength(1);
    expect(tabelle(l, { suche: "einheit f" }).auswahl?.zugwarnungen).toEqual([]);
  });

  it("liest die hintere Funkrufnummer", () => {
    expect(["Heros Oldenburg 22/51", "Florian Ammerland 15/17/1", "Heros Oldenburg", "Leer 1"].map(hintereFunkrufnummer)).toEqual(["51", "17", undefined, undefined]);
    expect(tabelle(lage(), { gruppierung: { nach: "funkrufnummer" } }).gruppierung?.gruppen.map((g) => [g.titel, g.zeilen])).toEqual([["…/51", 1], ["ohne Funkrufnummer", 4]]);
  });
});

describe("Die Suche", () => {
  it.each([
    ["22/51", ["B1"]],
    ["THW 81234", ["B1"]],
    ["thw81234", ["B1"]],
    ["Gerätekraftwagen", ["B1"]],
    ["bagger", ["R"]],
    ["Atemschutz", ["B1", "R"]],
    ["agt", ["B1", "R"]],
    ["Ortsverband Varel", ["R"]],
  ])("findet %s", (suche, erwartet) => {
    expect(ids(lage(), { suche })).toEqual(erwartet);
  });

  it("findet Zug, Einheitsführer und Bemerkung", () => {
    const l = new Lage().grundlage().einheit("Z", staerke(1, 3, 20), { bezeichnung: "Technischer Zug" }).einheit("G", staerke(0, 1, 8), { bemerkung: "Pumpe defekt", fuehrungskraft: { name: "Muster, Kim", kontakte: [] } }).zuordnen("G", "Z");
    expect(ids(l, { suche: "technischer" })).toEqual(["Z", "G"]);
    expect(ids(l, { suche: "muster" })).toEqual(["G"]);
    expect(ids(l, { suche: "pumpe" })).toEqual(["G"]);
  });
});

it("Die Untertabelle nennt die Qualifikationen der Personen", () => {
  expect(untertabelle(lage().falte(), "B1").personen[0]).toMatchObject({ funktionen: ["AGT", "He"], fahrerlaubnisse: ["CE"] });
});
