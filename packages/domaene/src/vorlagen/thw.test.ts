/**
 * Die THW-Vorlagen gegen das geteilte Vokabular (KONZEPT-S1-AUSBAU.md §4).
 *
 * Die Sollstaerken stehen hier noch einmal als Zahlen — so, wie die StAN sie
 * notiert (Fuehrer/Unterfuehrer/Mannschaft). Verglichen nur mit der Tabelle,
 * aus der sie gerechnet sind, bliebe ein Fehler der Rechnung unbemerkt.
 */

import { THW_EINHEITSTYPEN, THW_FAHRZEUGTYPEN, THW_STAN_PERSONAL, TEILEINHEIT_KENNZAHL_JE_EINHEITSTYP } from "@bos/vokabulare";
import { describe, expect, it } from "vitest";

import { THW_STAN } from "../stan/daten.js";
import { istZugvorlage, teilvorlagen, vorlage, vorlagen, vorlagenAus } from "./index.js";
import type { EinheitVorlage } from "./katalog.js";
import { summiereStaerken } from "./staerkesumme.js";
import { sucheVorlagen } from "./suche.js";

const staerke = (eintrag: EinheitVorlage | undefined): string => {
  const soll = eintrag?.sollStaerke;
  return soll === undefined ? "-" : `${String(soll.fuehrer)}/${String(soll.unterfuehrer)}/${String(soll.mannschaft)}`;
};

/** Kennung → Sollstaerke. Die Kennungen stehen in Akten: Hier verschwindet keine und aendert sich keine. */
const SOLL: Readonly<Record<string, string>> = {
  "thw-tz": "1/3/9",
  "thw-tz-n": "1/5/16",
  "thw-tz-r-a": "1/5/16",
  "thw-tz-r-b": "1/5/16",
  "thw-tz-r-c": "1/5/16",
  "thw-tz-sb-a": "1/6/18",
  "thw-tz-sb-b": "1/6/18",
  "thw-fz-fk-a": "7/7/12",
  "thw-fz-fk-b": "7/8/15",
  "thw-fz-log": "1/9/26",
  "thw-mt": "0/2/7",
  "thw-vost": "1/13/32",
  "thw-ztr-tz": "1/1/2",
  "thw-b": "0/2/7",
  "thw-b-ash": "0/2/10",
  "thw-fgr-r-a": "0/2/7",
  "thw-fgr-r-b": "0/2/7",
  "thw-fgr-r-c": "0/2/7",
  "thw-fgr-w-a": "0/3/9",
  "thw-fgr-w-b": "0/3/9",
  "thw-fgr-brb": "0/4/14",
  "thw-fgr-o-a": "0/2/7",
  "thw-fgr-o-b": "0/2/7",
  "thw-fgr-o-c": "0/2/4",
  "thw-fgr-sp": "0/2/4",
  "thw-fgr-n": "0/2/7",
  "thw-seeba": "-",
  "thw-fgr-sb-a": "0/3/9",
  "thw-fgr-sb-b": "0/3/9",
  "thw-tr-ess": "0/1/3",
  "thw-tr-mhp": "0/1/3",
  "thw-tr-ul": "0/1/3",
  "thw-fgr-bt": "0/2/7",
  "thw-fgr-i": "0/3/9",
  "thw-fgr-e": "0/2/7",
  "thw-fgr-tw": "0/3/15",
  "thw-fgr-wp-a": "0/3/9",
  "thw-fgr-wp-b": "0/3/9",
  "thw-fgr-wp-c": "0/3/9",
  "thw-fgr-ol-a": "0/4/14",
  "thw-fgr-ol-b": "0/4/14",
  "thw-fgr-ol-c": "0/4/14",
  "thw-seewa": "-",
  "thw-ent": "0/3/11",
  "thw-seelift": "-",
  "thw-ztr-fz-log": "1/1/2",
  "thw-fgr-log-mw": "0/4/12",
  "thw-fgr-log-v": "0/3/9",
  "thw-tr-log-ts": "0/1/3",
  "thw-sys-br500": "-",
  "thw-ztr-fz-fk": "1/1/2",
  "thw-fgr-f": "0/3/4",
  "thw-fgr-k-a": "0/3/6",
  "thw-fgr-k-b": "0/4/9",
  "thw-stab": "6/0/0",
  "thw-ov-stab": "2/1/7",
  "thw-tr-log-m": "0/1/4",
  "thw-tr-log-vg": "0/1/5",
  "thw-tr-log-tl": "0/1/3",
};

/** Alle Kennungen der abgeloesten PDF-Auslese und die Bezeichnung, auf die sie heute aufloesen. */
const FRUEHERE_KENNUNGEN: Readonly<Record<string, string>> = {
  "thw-lastkraftwagen-1-5-t-nutzlast-mit-ladekran-780-knm": "LKW Lkr",
  "thw-erganzungsausstattung": "OV-Stab",
  "thw-mt": "MT",
  "thw-vost": "VOST",
  "thw-tz": "TZ",
  "thw-ztr-tz": "ZTr TZ",
  "thw-b": "B",
  "thw-fgr-r-a": "FGr R (A)",
  "thw-fgr-r-b": "FGr R (B)",
  "thw-fgr-r-c": "FGr R (C)",
  "thw-fgr-w-a": "FGr W (A)",
  "thw-fgr-w-b": "FGr W (B)",
  "thw-fgr-brb": "FGr BrB",
  "thw-fgr-o-a": "FGr O (A)",
  "thw-fgr-o-b": "FGr O (B)",
  "thw-fgr-o-c": "FGr O (C)",
  "thw-fgr-sp": "FGr Sp",
  "thw-fgr-n": "FGr N",
  "thw-seeba": "SEEBA",
  "thw-fgr-sb-a": "FGr SB (A)",
  "thw-fgr-sb-b": "FGr SB (B)",
  "thw-tr-ess": "Tr ESS",
  "thw-tr-mhp": "Tr MHP",
  "thw-tr-ul": "Tr UL",
  "thw-fgr-bt": "FGr BT",
  "thw-fgr-i": "FGr I",
  "thw-fgr-e": "FGr E",
  "thw-fgr-tw": "FGr TW",
  "thw-fgr-wp-a": "FGr WP (A)",
  "thw-fgr-wp-b": "FGr WP (B)",
  "thw-fgr-wp-c": "FGr WP (C)",
  "thw-fgr-ol-a": "FGr Öl (A)",
  "thw-fgr-ol-b": "FGr Öl (B)",
  "thw-fgr-ol-c": "FGr Öl (C)",
  "thw-die-seewa-ist-gebietsma-ig-bundesweit-in-3-module-mit-jeweils-einer-fachgruppe-als": "SEEWA",
  "thw-ent": "ENT",
  "thw-3-1-seelift": "SEElift",
  "thw-ztr-fz-log": "ZTr FZ Log",
  "thw-fgr-log-mw": "FGr Log-MW",
  "thw-fgr-log-v": "FGr Log-V",
  "thw-tr-ts": "Tr Log-TS",
  "thw-sys-br500": "Sys BR500",
  "thw-ztr-fz-fk": "ZTr FZ FK",
  "thw-fgr-f": "FGr F",
  "thw-fgr-k-a": "FGr K (A)",
  "thw-fgr-k-b": "FGr K (B)",
  "thw-stab": "Stab",
};

describe("THW-Vorlagen aus dem Vokabular", () => {
  it("führt jede Kennung mit der Sollstärke der StAN", () => {
    expect(Object.fromEntries(vorlagenAus("THW_STAN").map((eintrag) => [eintrag.id, staerke(eintrag)]))).toEqual(SOLL);
  });

  it("hat zu jedem Einheitstyp des Vokabulars genau eine Vorlage mit der Zahl seiner Sollplätze", () => {
    for (const typ of THW_EINHEITSTYPEN) {
      const treffer = vorlagenAus("THW_STAN").filter((eintrag) => eintrag.einheitstyp === typ.code);
      expect(treffer, typ.kurz).toHaveLength(1);
      expect(treffer[0]).toMatchObject({ bezeichnung: typ.kurz, lang: typ.name });
      const soll = treffer[0]?.sollStaerke;
      const plaetze = THW_STAN_PERSONAL[typ.code]?.reduce((summe, platz) => summe + platz.anzahl, 0);
      expect(soll === undefined ? undefined : soll.fuehrer + soll.unterfuehrer + soll.mannschaft, typ.kurz).toBe(plaetze);
    }
  });

  it("nennt Fahrzeuge in der Kurzform des Vokabulars und trägt keine Textreste mehr", () => {
    const freitexte = ["Anh FGr O", "Anh FGr Sp", "Anhänger", "Anh FGr I", "Fahrzeuge/Anhänger Richtfunk", "Anh OV"];
    const erlaubt = new Set([...THW_FAHRZEUGTYPEN.map((typ) => typ.kurz), ...freitexte]);
    for (const eintrag of vorlagenAus("THW_STAN")) {
      for (const fahrzeug of eintrag.fahrzeuge) {
        expect(erlaubt.has(fahrzeug.typ), `${eintrag.id}: ${fahrzeug.typ}`).toBe(true);
        if (fahrzeug.kennzahlen !== undefined) expect(fahrzeug.kennzahlen).toHaveLength(fahrzeug.anzahl);
      }
      expect(`${eintrag.bezeichnung} ${eintrag.lang ?? ""}`).not.toMatch(/StAN|gebietsmäßig|Zusatz-funktion/);
    }
    expect(vorlage("thw-b")?.fahrzeuge).toEqual([{ typ: "GKW", anzahl: 1, kennzahlen: [51] }, { typ: "Anh Plane/Spriegel", anzahl: 1 }]);
  });

  it("löst jede Kennung der früheren Auslese auf", () => {
    expect(Object.keys(FRUEHERE_KENNUNGEN)).toHaveLength(47);
    for (const [kennung, bezeichnung] of Object.entries(FRUEHERE_KENNUNGEN)) {
      expect(vorlage(kennung)?.bezeichnung, kennung).toBe(bezeichnung);
    }
  });

  it("bietet abgelöste Vorlagen nicht mehr an und fällt nicht auf Objektnamen herein", () => {
    expect(vorlagen().some((eintrag) => eintrag.bezeichnung === "LKW Lkr")).toBe(false);
    expect(sucheVorlagen({ text: "Ladekran" })).toHaveLength(0);
    expect(vorlage("constructor")).toBeUndefined();
  });

  it("speist den StAN-Vorschlag aus denselben Zahlen", () => {
    expect(THW_STAN.find((eintrag) => eintrag.id === "b")?.sollStaerke).toEqual({ fuehrer: 0, unterfuehrer: 2, mannschaft: 7 });
    expect(THW_STAN).toHaveLength(THW_EINHEITSTYPEN.length + 1);
  });

  it("führt zu jeder Teileinheit-Kennzahl des Vokabulars eine Vorlage", () => {
    for (const code of Object.keys(TEILEINHEIT_KENNZAHL_JE_EINHEITSTYP)) {
      expect(vorlagenAus("THW_STAN").some((eintrag) => eintrag.einheitstyp === Number(code)), code).toBe(true);
    }
  });
});

describe("Zugvorlagen", () => {
  const teile = (id: string): string[] => teilvorlagen(id).map((teil) => teil.bezeichnung);

  it("nennt die Teile der THW-Züge in der Reihenfolge der Gliederung", () => {
    expect(teile("thw-tz")).toEqual(["ZTr TZ", "B"]);
    expect(teile("thw-tz-n")).toEqual(["ZTr TZ", "B", "FGr N"]);
    expect(teile("thw-tz-r-c")).toEqual(["ZTr TZ", "B", "FGr R (C)"]);
    expect(teile("thw-tz-sb-a")).toEqual(["ZTr TZ", "B", "FGr SB (A)"]);
    expect(teile("thw-fz-fk-b")).toEqual(["ZTr FZ FK", "FGr F", "FGr K (B)", "Stab"]);
    expect(teile("thw-fz-log")).toEqual(["ZTr FZ Log", "FGr Log-MW", "FGr Log-V", "Tr Log-TS"]);
  });

  it("nennt die Teile der KatS-Züge, mehrfache auch mehrfach", () => {
    expect(teile("kats-fz-bs")).toEqual(["ZTr", "Tr Log Schlauch", "LG", "LG"]);
    expect(teile("kats-fz-th")).toEqual(["ZTr", "Tr TH", "LG", "LG"]);
    expect(teile("kats-z-sb")).toEqual(["ZTr", "Gr San", "Gr BT"]);
    expect(teile("kats-fz-wt")).toHaveLength(6);
    // Der Löschzug nennt seine Teile nur über `teilVon`.
    expect(teile("fw-loeschzug")).toEqual(["ZTr", "LGr", "LSt", "LTr"]);
  });

  it("hat als Sollstärke die Summe der Teile", () => {
    const zuege = vorlagen().filter((eintrag) => istZugvorlage(eintrag.id) && eintrag.sollStaerke !== undefined);
    expect(zuege).toHaveLength(15);
    for (const zug of zuege) {
      expect(zug.sollStaerke, zug.id).toEqual(summiereStaerken(teilvorlagen(zug.id).map((teil) => teil.sollStaerke)));
    }
  });

  it("verweist nur auf vorhandene Vorlagen und führt jedes `teilVon` auch als Teil", () => {
    for (const eintrag of vorlagen()) {
      for (const teil of eintrag.teile ?? []) expect(vorlage(teil)?.id, eintrag.id).toBe(teil);
      if (eintrag.teilVon !== undefined) expect(teilvorlagen(eintrag.teilVon).map((teil) => teil.id), eintrag.id).toContain(eintrag.id);
      if (eintrag.ebene === "ZUG") expect(istZugvorlage(eintrag.id), eintrag.id).toBe(true);
    }
  });

  it("ist bei Einheiten ohne Teile und unbekannten Kennungen leer", () => {
    expect(teilvorlagen("thw-b")).toEqual([]);
    expect(teilvorlagen("gibt-es-nicht")).toEqual([]);
    expect(istZugvorlage("thw-b")).toBe(false);
  });
});
