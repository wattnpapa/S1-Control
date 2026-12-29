/** Eine kleine Lage für die Tests der Züge und eigenen Spalten — nicht exportiert, wie `ereignisbau.ts`. */

import { falteHinzu, leereFaltung, materialisiere, type EingehendesEreignis } from "../fold.js";
import type { Staerke } from "../werte.js";
import type { Zustand } from "../zustand.js";
import { abschnittAngelegt, einheitGemeldet, einsatzAngelegt, feldEreignis, hlc, staerke } from "./ereignisbau.js";

/** Sammelt Ereignisse eines Clients mit fortlaufender Uhr; `falte` liefert den Stand. */
export class Zuglage {
  readonly ereignisse: EingehendesEreignis[] = [];
  #n = 0;

  constructor(readonly client = "aa", beginn = 0) {
    this.#n = beginn;
  }

  /** Einsatz und zwei Abschnitte: „A" zählt, „B" zählt, „R" steht im Archiv. */
  grundlage(): this {
    this.nimm((h, n) => einsatzAngelegt(h, n, { einsatzId: "X", name: "Hochwasser", art: "EINSATZ", fuestName: "FüSt 1", beginn: "2026-09-08T08:00:00+02:00", schichtmodell: "ZWEI_SCHICHT" }));
    for (const [abschnittId, abschnittstyp] of [["A", "EINSATZORT"], ["B", "EINSATZORT"], ["R", "ARCHIV"]] as const) {
      this.nimm((h, n) => abschnittAngelegt(h, n, { abschnittId, name: `Abschnitt ${abschnittId}`, abschnittstyp, reihenfolge: n }));
    }
    return this;
  }

  nimm(baue: (h: ReturnType<typeof hlc>, laufnummer: number) => EingehendesEreignis): this {
    this.#n += 1;
    this.ereignisse.push(baue(hlc(this.#n * 1000, 0, this.client), this.#n));
    return this;
  }

  einheit(einheitId: string, s: Staerke = staerke(0, 1, 8), weiteres: Record<string, unknown> = {}): this {
    return this.nimm((h, n) =>
      einheitGemeldet(h, n, {
        einheitId, abschnittId: "A", bezeichnung: `Einheit ${einheitId}`, organisation: "THW", ebene: "GRUPPE",
        staerke: s, personalErfassung: "NUR_STAERKE", status: "IM_EINSATZ", ...weiteres,
      }),
    );
  }

  feld(typ: string, nutzlast: Record<string, unknown>, neu: unknown, vorher?: unknown): this {
    return this.nimm((h, n) => {
      const ereignis: EingehendesEreignis & { vorher?: unknown } = feldEreignis(h, n, typ, nutzlast, vorher, neu, "im Prüfstand");
      // Ohne `vorher` bleibt es weg, statt als `undefined` im Rahmen zu stehen.
      if (vorher === undefined) delete ereignis.vorher;
      return ereignis;
    });
  }

  zuordnen(einheitId: string, zug: string | null): this {
    return this.feld("EinheitStammdatenGeaendert", { einheitId, feld: "uebergeordneteEinheitId" }, zug);
  }

  quelle(einheitId: string, quelle: string | null): this {
    return this.feld("EinheitStammdatenGeaendert", { einheitId, feld: "staerkeQuelle" }, quelle);
  }

  falte(): Zustand {
    return materialisiere(falteHinzu(leereFaltung(), this.ereignisse));
  }
}
