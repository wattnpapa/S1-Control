import { describe, expect, it } from "vitest";

import { Zuglage } from "./pruefhilfen/zuglage.js";
import { ovAbwesenheit, statusSeit } from "./statuszeit.js";

const JETZT = Date.parse("2026-09-08T20:00:00+02:00");
const zeit = (l: Zuglage, feld: string, neu: string): Zuglage => l.feld("ZeitpunktGesetzt", { einheitId: "E1", feld }, neu, null);

function e1(l: Zuglage) {
  const einheit = l.falte().einheiten["E1"];
  if (einheit === undefined) throw new Error("E1 fehlt");
  return einheit;
}

describe("Status seit", () => {
  it("ist die gemeldete Zeit, sonst die des Eintragens", () => {
    const l = new Zuglage().grundlage().einheit("E1").feld("StatusGesetzt", { einheitId: "E1" }, "RUHE", "IM_EINSATZ");
    expect(statusSeit(e1(l))).toBe(e1(l).status.wanduhr);
    l.feld("StatusGesetzt", { einheitId: "E1", ereignisZeit: "2026-09-08T07:10:00+02:00" }, "IM_EINSATZ", "RUHE");
    // Die ältere Meldezeit datiert den Wechsel, sie macht ihn nicht unwirksam.
    expect(e1(l).status.wert).toBe("IM_EINSATZ");
    expect(statusSeit(e1(l))).toBe("2026-09-08T07:10:00+02:00");
  });
});

describe("Abwesenheit vom Standort", () => {
  it("fehlt ohne „OV verlassen“ und wird nicht aus dem Eintreffen geraten", () => {
    const l = zeit(new Zuglage().grundlage().einheit("E1"), "eingetroffenAm", "2026-09-08T08:00:00+02:00");
    expect(ovAbwesenheit(e1(l), JETZT)).toBeUndefined();
  });

  it("läuft bis jetzt und endet mit der Rückführung, nicht mit einer geplanten", () => {
    const l = zeit(new Zuglage().grundlage().einheit("E1"), "ovVerlassenAm", "2026-09-08T06:00:00+02:00");
    expect(ovAbwesenheit(e1(l), JETZT)).toEqual({ von: "2026-09-08T06:00:00+02:00", dauerMs: 14 * 3_600_000 });
    zeit(l, "rueckfuehrungAm", "2026-09-08T22:00:00+02:00");
    expect(ovAbwesenheit(e1(l), JETZT)?.bis).toBeUndefined();
    expect(ovAbwesenheit(e1(l), JETZT + 3 * 3_600_000)).toMatchObject({ bis: "2026-09-08T22:00:00+02:00", dauerMs: 16 * 3_600_000 });
  });

  it("zeigt keine negative Dauer", () => {
    const l = zeit(new Zuglage().grundlage().einheit("E1"), "ovVerlassenAm", "2026-09-08T21:00:00+02:00");
    expect(ovAbwesenheit(e1(l), JETZT)).toBeUndefined();
  });

  it("nimmt eine Abfahrt am Vortag ohne Hinweis an", () => {
    const l = zeit(new Zuglage().grundlage().einheit("E1"), "ovVerlassenAm", "2026-09-06T18:00:00+02:00");
    expect(l.falte().hinweise).toEqual([]);
  });
});
