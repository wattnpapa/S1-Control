/**
 * Einen Zug aus einer Zugvorlage anlegen: erst der Zug, dann seine
 * Teileinheiten (KONZEPT-S1-AUSBAU.md §3).
 *
 * **Jeder Kopf zählt einmal.** Entweder trägt der Zug die Zahl (`EIGEN`), dann
 * entstehen die Teileinheiten mit 0/0/0, oder jede Teileinheit trägt ihre
 * eigene (`TEILE`), dann steht am Zug 0/0/0. Beides einzutragen hieße, eine
 * Zahl zu erfinden, die niemand gemeldet hat.
 *
 * Alle Einheiten stehen im selben Abschnitt, mit derselben Herkunft und dem
 * Status „Angefordert“ wie jede Anlage (`einheitsanlage.ts`).
 */

import { teilvorlagen, type EinheitVorlage, type Organisation, type Staerke, type StaerkeQuelle } from "@s1/domaene";

import { einheitsanlage } from "./einheitsanlage.js";
import type { Entwurf } from "./index.js";

const NULL: Staerke = { fuehrer: 0, unterfuehrer: 0, mannschaft: 0 };

/** Eine gewählte Teileinheit mit ihrer Kennung und Stärke. */
export interface Teilanlage {
  readonly einheitId: string;
  readonly vorlage: EinheitVorlage;
  readonly bezeichnung: string;
  readonly staerke: Staerke;
}

export interface Zuganlage {
  readonly einheitId: string;
  readonly abschnittId: string;
  readonly vorlage: EinheitVorlage;
  readonly bezeichnung: string;
  readonly organisation: Organisation;
  readonly herkunft: string;
  readonly reihenfolge: number;
  readonly staerkeQuelle: StaerkeQuelle;
  /** Die Zahl des Zuges; gilt nur bei `EIGEN`. */
  readonly staerke: Staerke;
  readonly teile: readonly Teilanlage[];
}

/** Die Entwürfe in Schreibreihenfolge: der Zug zuerst, denn die Teileinheiten verweisen auf ihn. */
export function zuganlage(auftrag: Zuganlage): readonly Entwurf[] {
  const eigen = auftrag.staerkeQuelle === "EIGEN";
  const gemeinsam = { abschnittId: auftrag.abschnittId, organisation: auftrag.organisation, herkunft: auftrag.herkunft };
  return [
    einheitsanlage({
      ...gemeinsam,
      einheitId: auftrag.einheitId,
      bezeichnung: auftrag.bezeichnung,
      ebene: auftrag.vorlage.ebene,
      staerke: eigen ? auftrag.staerke : NULL,
      reihenfolge: auftrag.reihenfolge,
      vorlageId: auftrag.vorlage.id,
      staerkeQuelle: auftrag.staerkeQuelle,
    }),
    ...auftrag.teile.map((teil, i) =>
      einheitsanlage({
        ...gemeinsam,
        einheitId: teil.einheitId,
        bezeichnung: teil.bezeichnung,
        ebene: teil.vorlage.ebene,
        staerke: eigen ? NULL : teil.staerke,
        reihenfolge: auftrag.reihenfolge + 1 + i,
        vorlageId: teil.vorlage.id,
        uebergeordneteEinheitId: auftrag.einheitId,
      }),
    ),
  ];
}

/** Der Ort im Namen: der Rest hinter dem Namen der Vorlage („TZ Musterstadt“), sonst die Herkunft ohne „OV“. */
function zusatz(zug: EinheitVorlage, bezeichnung: string, herkunft: string): string {
  const name = bezeichnung.trim();
  if (name.startsWith(`${zug.bezeichnung} `)) return name.slice(zug.bezeichnung.length);
  const ort = herkunft.trim().replace(/^(THW\s+)?OV\s+/u, "");
  return ort === "" ? "" : ` ${ort}`;
}

/**
 * Die Namen der Teileinheiten in der Reihenfolge von `teilvorlagen`:
 * „B Musterstadt“; kommt eine Vorlage mehrfach vor, mit laufender Nummer.
 */
export function teilbezeichnungen(zug: EinheitVorlage, bezeichnung: string, herkunft: string): readonly string[] {
  const teile = teilvorlagen(zug.id);
  const ort = zusatz(zug, bezeichnung, herkunft);
  return teile.map((teil, i) => {
    const mehrfach = teile.filter((anderer) => anderer.id === teil.id).length > 1;
    const nummer = teile.slice(0, i + 1).filter((anderer) => anderer.id === teil.id).length;
    return `${teil.bezeichnung}${mehrfach ? ` ${String(nummer)}` : ""}${ort}`;
  });
}
