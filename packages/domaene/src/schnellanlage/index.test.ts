import { TEILEINHEIT_KENNZAHL_JE_EINHEITSTYP, THW_FAHRZEUG_KENNZAHLEN, THW_TEILEINHEIT_KENNZAHLEN } from "@bos/vokabulare";
import { describe, expect, it } from "vitest";

import { funkrufnameText } from "../funkrufname.js";
import { vorlage, vorlagenAus } from "../vorlagen/index.js";
import { schnellvorschlag, type Schnellvorschlag } from "./index.js";

function lies(text: string): Schnellvorschlag {
  const vorschlag = schnellvorschlag(text);
  if (vorschlag === undefined) throw new Error(`Kein Vorschlag zu „${text}“`);
  return vorschlag;
}

const arten = (text: string): string[] => lies(text).hinweise.map((hinweis) => hinweis.art);
const hinweistext = (text: string): string => lies(text).hinweise.map((hinweis) => hinweis.text).join(" ");

describe("Schnellanlage aus dem Funkrufnamen", () => {
  it("liest Teileinheit, Fahrzeug, Ort und Funkrufname", () => {
    expect(lies("Heros Musterstadt 22/51")).toMatchObject({
      art: "FUNKRUFNAME",
      organisation: "THW",
      vorlageId: "thw-b",
      bezeichnung: "B Musterstadt",
      herkunft: "OV Musterstadt",
      ort: { name: "Musterstadt" },
      funkrufname: { kennwort: "Heros", eigenerStandort: true, ort: "Musterstadt", teile: [22, 51] },
      ziel: { art: "FAHRZEUG", kennzahl: 51, kurz: "GKW" },
    });
    expect(funkrufnameText(lies("Heros Musterstadt 22/51").funkrufname)).toBe("Heros Musterstadt 22/51");
  });

  it("versteht dieselbe Angabe ohne Kennwort, in jeder Schreibung und mit Leerzeichen um den Schrägstrich", () => {
    const erwartet = lies("Heros Musterstadt 21/10");
    expect(erwartet.vorlageId).toBe("thw-ztr-tz");
    for (const text of ["Musterstadt 21/10", "heros musterstadt 21/10", "HEROS MUSTERSTADT 21 / 10", "  Musterstadt   21/ 10 ", "THW Heros OV Musterstadt 21/10"]) {
      expect(lies(text), text).toEqual(erwartet);
    }
  });

  it("behält mehrteilige Orte", () => {
    expect(lies("Bad Zwischenahn 22/51").funkrufname?.ort).toBe("Bad Zwischenahn");
    expect(lies("heros bad zwischenahn 22/51").herkunft).toBe("OV Bad Zwischenahn");
    expect(lies("neustadt an der weinstraße 37/46").ort?.name).toBe("Neustadt an der Weinstraße");
    expect(lies("Heiligenhaus/Wülfrath 32/43").ort).toMatchObject({ name: "Heiligenhaus/Wülfrath", amtlich: "Heiligenhaus/Wülfrath" });
    expect(lies("Ulm 22/51".normalize("NFD")).ort?.name).toBe("Ulm");
    expect(lies("Übach-Palenberg 22/51".normalize("NFD")).ort?.amtlich).toBe("Übach-Palenberg");
  });

  it("bestätigt einen bekannten Ortsverband und nimmt einen unbekannten ohne Hinweis", () => {
    expect(lies("Aachen 24/55").ort).toEqual({ name: "Aachen", amtlich: "Aachen", landesverband: "Nordrhein-Westfalen" });
    expect(lies("Oldenburg 24/55").ort?.amtlich).toBe("Oldenburg (NI)");
    expect(lies("Musterstadt 24/55").ort).toEqual({ name: "Musterstadt" });
    expect(arten("Musterstadt 24/55")).toEqual([]);
    expect(lies("Halle 24/55").ort).toEqual({ name: "Halle" });
    expect(hinweistext("Halle 24/55")).toContain("Halle (Saale)");
  });

  it("nennt weitere Deutungen, statt eine zu verschweigen", () => {
    expect(lies("Musterstadt 22/51").alternativen).toEqual(["thw-b-ash"]);
    expect(lies("Musterstadt 63/63")).toMatchObject({ vorlageId: "thw-fgr-log-mw", alternativen: ["thw-tr-log-m", "thw-tr-log-vg", "thw-tr-log-tl"] });
    expect(lies("Musterstadt 16/11").alternativen).toEqual(["thw-fz-fk-a", "thw-fz-fk-b"]);
    expect(lies("Musterstadt 61/10").alternativen).toEqual(["thw-fz-log"]);
    expect(lies("Musterstadt 21/10").alternativen[0]).toBe("thw-tz");
  });

  it("kennt den zweiten Technischen Zug und die zweite Bergungsgruppe", () => {
    const zweiter = (text: string) => [lies(text).vorlageId, lies(text).bezeichnung];
    expect(zweiter("Musterstadt 26/10")).toEqual(["thw-ztr-tz", "ZTr 2. TZ Musterstadt"]);
    expect(zweiter("Musterstadt 27/51")).toEqual(["thw-b", "B 2. TZ Musterstadt"]);
    expect(zweiter("Musterstadt 28/55")).toEqual(["thw-fgr-n", "FGr N 2. TZ Musterstadt"]);
    expect(zweiter("Musterstadt 23/51")).toEqual(["thw-b", "2. B Musterstadt"]);
  });

  it("nimmt den Fahrzeugtyp der StAN, wo er genauer ist, und nennt den Widerspruch, wo er abweicht", () => {
    expect(lies("Musterstadt 42/42").ziel?.kurz).toBe("LKW Kipper");
    expect(arten("Musterstadt 42/42")).toEqual([]);
    expect(lies("Musterstadt 21/10").ziel?.kurz).toBe("MTW");
    expect(hinweistext("Musterstadt 21/10")).toContain("die StAN führt bei ZTr TZ hier „FüKW“");
    expect(hinweistext("Musterstadt 24/12")).toContain("nur der Fachzug Führung/Kommunikation");
  });

  it("unterscheidet Fahrzeug und Funktion", () => {
    expect(lies("Musterstadt 24/91").ziel).toEqual({ art: "PERSON", kennzahl: 91, kurz: "Führungskraft", name: "Führungskraft" });
  });

  it("versteht die nicht gesprochene 00 als die Teileinheit selbst", () => {
    for (const text of ["Musterstadt 24/00", "Heros Musterstadt 24"]) {
      expect(lies(text)).toMatchObject({ vorlageId: "thw-fgr-n", funkrufname: { teile: [24] } });
      expect(lies(text).ziel).toBeUndefined();
    }
  });

  it("sagt bei einer Kennzahl, die es nicht gibt, was nicht stimmt, und rät nicht", () => {
    const erste = lies("Musterstadt 29/51");
    expect(erste.vorlageId).toBeUndefined();
    expect(erste.funkrufname).toBeUndefined();
    expect(erste.hinweise).toEqual([{ art: "UNGUELTIG", text: expect.stringContaining("erste Kennzahl 29") as string }]);
    const zweite = lies("Musterstadt 22/50");
    expect(zweite.vorlageId).toBe("thw-b");
    expect(zweite.funkrufname).toBeUndefined();
    expect(arten("Musterstadt 22/50")).toContain("UNGUELTIG");
  });

  it("weist drei Kennzahlen, fehlende Kennzahlen und fremde Kennwörter mit Grund ab", () => {
    for (const text of ["Heros Musterstadt 21/10/1", "Heros Musterstadt", "Florian Musterstadt 1/44/1", "Rotkreuz Musterstadt 22/51"]) {
      expect(lies(text).vorlageId, text).toBeUndefined();
      expect(arten(text), text).toEqual(["NICHT_ERKANNT"]);
    }
    expect(hinweistext("Florian Musterstadt 1/44/1")).toContain("Feuerwehr");
  });

  it("nennt den fehlenden Ort und schlägt dann keinen Funkrufnamen vor", () => {
    expect(lies("Heros 22/51")).toMatchObject({ vorlageId: "thw-b", bezeichnung: "B" });
    expect(lies("22/51").funkrufname).toBeUndefined();
    expect(hinweistext("22/51")).toContain("Kein Ortsverband");
  });

  it("nennt eine Dienststelle ohne Vorlage beim Namen", () => {
    const rst = lies("Musterstadt 85/21");
    expect(rst.vorlageId).toBeUndefined();
    expect(rst).toMatchObject({ bezeichnung: "RSt Musterstadt", herkunft: "RSt Musterstadt", ziel: { kurz: "PKW" } });
    expect(hinweistext("Musterstadt 85/21")).toContain("Regionalstelle");
    expect(lies("Musterstadt 86/25").vorlageId).toBe("thw-ov-stab");
    expect(lies("Musterstadt 12/21").bezeichnung).toBe("THW-FüSt Musterstadt");
  });

  it("kommt mit jeder Paarung der Taschenkarte zurecht", () => {
    const mitVorlage = new Set([...Object.values(TEILEINHEIT_KENNZAHL_JE_EINHEITSTYP), 23, 26, 27, 28]);
    for (const { kennzahl: erste } of THW_TEILEINHEIT_KENNZAHLEN) {
      for (const { kennzahl: zweite } of THW_FAHRZEUG_KENNZAHLEN) {
        const vorschlag = lies(`Musterstadt ${String(erste)}/${String(zweite)}`);
        expect(vorschlag.funkrufname?.teile).toEqual([erste, zweite]);
        expect(vorschlag.vorlageId !== undefined, String(erste)).toBe(mitVorlage.has(erste));
      }
    }
  });
});

describe("Schnellanlage aus der Kurzbezeichnung", () => {
  it("liest Einheit und Ortsverband", () => {
    expect(lies("ZTr TZ OV Musterstadt")).toEqual({
      art: "KURZBEZEICHNUNG",
      organisation: "THW",
      vorlageId: "thw-ztr-tz",
      bezeichnung: "ZTr TZ Musterstadt",
      alternativen: [],
      ort: { name: "Musterstadt" },
      herkunft: "OV Musterstadt",
      hinweise: [],
    });
    expect(lies("THW FGr N Musterstadt")).toMatchObject({ vorlageId: "thw-fgr-n", herkunft: "OV Musterstadt" });
    expect(lies("FGr WP (A) OV Bad Zwischenahn")).toMatchObject({ vorlageId: "thw-fgr-wp-a", herkunft: "OV Bad Zwischenahn" });
  });

  it("ist bei Schreibweisen großzügig", () => {
    const kennung = (text: string) => lies(text).vorlageId;
    expect(kennung("fgr wp a ov musterstadt")).toBe("thw-fgr-wp-a");
    expect(kennung("FGr WP(A) Musterstadt")).toBe("thw-fgr-wp-a");
    expect(kennung("FGr Oel C Musterstadt")).toBe("thw-fgr-ol-c");
    expect(kennung("Fachgruppe Räumen (B) Musterstadt")).toBe("thw-fgr-r-b");
    expect(kennung("OV Musterstadt FGr N")).toBe("thw-fgr-n");
    expect(lies("OV Bad Zwischenahn FGr Log-MW").ort?.name).toBe("Bad Zwischenahn");
    expect(kennung("TZ-R (C) Musterstadt")).toBe("thw-tz-r-c");
    expect(kennung("TZ Musterstadt")).toBe("thw-tz");
    expect(kennung("B Berlin-Mitte")).toBe("thw-b");
    expect(kennung("ZTr FK aus Musterstadt")).toBe("thw-ztr-fz-fk");
    expect(lies("OV-Stab Musterstadt").herkunft).toBe("OV Musterstadt");
  });

  it("findet jede THW-Vorlage unter ihrer Kurzform und ihrem Langnamen", () => {
    for (const eintrag of vorlagenAus("THW_STAN")) {
      expect(lies(`${eintrag.bezeichnung} OV Musterstadt`), eintrag.id).toMatchObject({ vorlageId: eintrag.id, ort: { name: "Musterstadt" } });
      if (eintrag.einheitstyp !== undefined) expect(lies(`${eintrag.lang ?? ""} OV Musterstadt`).vorlageId, eintrag.lang).toBe(eintrag.id);
    }
  });

  it("verwechselt den Ortsnamen nicht mit dem Typ", () => {
    const vorschlag = lies("FGr W Aachen");
    expect(vorschlag.ort?.name).toBe("Aachen");
    expect(vorschlag.vorlageId).toBeUndefined();
    expect(vorschlag.alternativen).toEqual(["thw-fgr-w-a", "thw-fgr-w-b"]);
  });

  it("lässt bei mehreren Vorlagen den Bediener wählen", () => {
    const vorschlag = lies("FGr WP Musterstadt");
    expect(vorschlag.vorlageId).toBeUndefined();
    expect(vorschlag.alternativen.map((id) => vorlage(id)?.bezeichnung)).toEqual(["FGr WP (A)", "FGr WP (B)", "FGr WP (C)"]);
    expect(vorschlag.herkunft).toBe("OV Musterstadt");
    expect(arten("ZTr Musterstadt")).toEqual(["MEHRDEUTIG"]);
    expect(lies("TZ-SB Musterstadt").alternativen).toEqual(["thw-tz-sb-a", "thw-tz-sb-b"]);
  });

  it("nennt Zusätze, die es bei der Einheit nicht gibt", () => {
    for (const [text, zusatz] of [["FGr N (A) Musterstadt", "(A)"], ["TZ-W Musterstadt", "-W"], ["B 2 Musterstadt", "2"]] as const) {
      expect(hinweistext(text), text).toContain(`„${zusatz}“`);
      expect(lies(text).ort?.name, text).toBe("Musterstadt");
    }
  });

  it("nennt den Teil, den es nicht erkennt, und behält den Ort", () => {
    const vorschlag = lies("Suppenküche OV Musterstadt");
    expect(vorschlag).toMatchObject({ art: "NICHT_ERKANNT", herkunft: "OV Musterstadt" });
    expect(vorschlag.vorlageId).toBeUndefined();
    expect(vorschlag.hinweise[0]?.text).toContain("„Suppenküche“");
    expect(arten("THW")).toEqual(["NICHT_ERKANNT"]);
    expect(arten("%&/")).toEqual(["NICHT_ERKANNT"]);
  });

  it("macht aus leerer Eingabe nichts", () => {
    expect(schnellvorschlag("   ")).toBeUndefined();
  });
});
