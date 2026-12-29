/**
 * Was die Anlegemaske zu einer Zugvorlage weiß: welche Teileinheiten, mit
 * welcher Stärke, und welche Zahl zählt (S1-Ausbau §3). Rein, damit Vorgaben
 * und Summen ohne Maske prüfbar sind.
 *
 * Gehalten wird nur, was der Bediener geändert hat; die Vorgabe folgt aus der
 * Vorlage. Wählt er eine andere Vorlage, gilt deren Vorgabe.
 */

import { summiereStaerken, teilvorlagen, vorlage as vorlageNach, type Organisation, type Staerke, type StaerkeQuelle } from "@s1/domaene";

import { istStaerkeEingabe } from "../kontrakt/bedienschritte.js";
import type { Entwurf } from "../kontrakt/index.js";
import { teilbezeichnungen, zuganlage } from "../kontrakt/zuganlage.js";
import { zahl, type Staerkeeingabe } from "./Maskenfelder.js";
import type { Anlagekennung } from "./useEinheitsanlage.js";

interface Teilaenderung {
  readonly an?: boolean;
  readonly staerke?: Staerkeeingabe;
}

export interface Zugaenderungen {
  readonly vorlageId: string;
  readonly quelle: StaerkeQuelle;
  readonly teile: { readonly [index: number]: Teilaenderung };
  /** Von Hand gesetzte Stärke des Zuges; sonst die Summe der gewählten Teileinheiten. */
  readonly zugstaerke?: Staerkeeingabe;
}

export interface Teilzeile {
  readonly index: number;
  readonly bezeichnung: string;
  readonly lang: string | undefined;
  readonly an: boolean;
  readonly staerke: Staerkeeingabe;
}

export interface Zugwerte {
  readonly quelle: StaerkeQuelle;
  readonly teile: readonly Teilzeile[];
  readonly zugstaerke: Staerkeeingabe;
  /** Die Zahl, die nach dem Anlegen für den Zug zählt; `undefined` bei ungültiger Eingabe. */
  readonly summe: Staerke | undefined;
}

const NULL: Staerke = { fuehrer: 0, unterfuehrer: 0, mannschaft: 0 };

/** Beginnt mit „je Teileinheit“: So stehen die Soll-Zahlen in der Vorlage. */
export function zugaenderungen(vorlageId: string): Zugaenderungen {
  return { vorlageId, quelle: "TEILE", teile: {} };
}

function alsEingabe(s: Staerke): Staerkeeingabe {
  return { fuehrer: String(s.fuehrer), unterfuehrer: String(s.unterfuehrer), mannschaft: String(s.mannschaft) };
}

function gelesen(s: Staerkeeingabe): Staerke | undefined {
  if (![s.fuehrer, s.unterfuehrer, s.mannschaft].every(istStaerkeEingabe)) return undefined;
  return { fuehrer: zahl(s.fuehrer), unterfuehrer: zahl(s.unterfuehrer), mannschaft: zahl(s.mannschaft) };
}

function summeAus(zeilen: readonly Teilzeile[]): Staerke | undefined {
  const zahlen = zeilen.filter((teil) => teil.an).map((teil) => gelesen(teil.staerke));
  return zahlen.every((s) => s !== undefined) ? summiereStaerken(zahlen) : undefined;
}

export function zugwerte(aenderungen: Zugaenderungen, bezeichnung: string, herkunft: string): Zugwerte {
  const zug = vorlageNach(aenderungen.vorlageId);
  const namen = zug === undefined ? [] : teilbezeichnungen(zug, bezeichnung, herkunft);
  const teile = teilvorlagen(aenderungen.vorlageId).map((teil, index): Teilzeile => {
    const eigene = aenderungen.teile[index];
    return { index, bezeichnung: namen[index] ?? teil.bezeichnung, lang: teil.lang, an: eigene?.an ?? true, staerke: eigene?.staerke ?? alsEingabe(teil.sollStaerke ?? NULL) };
  });
  // Ohne eine einzige Teileinheit bleibt nur die Zahl des Zuges.
  const quelle = teile.some((teil) => teil.an) ? aenderungen.quelle : "EIGEN";
  const vorgabe = summeAus(teile.some((teil) => teil.an) ? teile : teile.map((teil) => ({ ...teil, an: true })));
  const zugstaerke = aenderungen.zugstaerke ?? alsEingabe(vorgabe ?? NULL);
  return { quelle, teile, zugstaerke, summe: quelle === "EIGEN" ? gelesen(zugstaerke) : vorgabe };
}

export function mitTeil(aenderungen: Zugaenderungen, index: number, teil: Teilaenderung): Zugaenderungen {
  return { ...aenderungen, teile: { ...aenderungen.teile, [index]: { ...aenderungen.teile[index], ...teil } } };
}

export interface Zugangaben {
  readonly bezeichnung: string;
  readonly organisation: Organisation | "";
  readonly herkunft: string;
  readonly ziel: string;
}

/** Die Entwürfe des Zuges; `undefined`, solange etwas fehlt. */
export function zugentwuerfe(aenderungen: Zugaenderungen, angaben: Zugangaben, kennung: Anlagekennung): readonly Entwurf[] | undefined {
  const zug = vorlageNach(aenderungen.vorlageId);
  const werte = zugwerte(aenderungen, angaben.bezeichnung, angaben.herkunft);
  if (zug === undefined || werte.summe === undefined || angaben.ziel === "") return undefined;
  const vorlagen = teilvorlagen(zug.id);
  return zuganlage({
    einheitId: kennung.einheitId,
    abschnittId: angaben.ziel,
    vorlage: zug,
    bezeichnung: angaben.bezeichnung.trim() === "" ? zug.bezeichnung : angaben.bezeichnung,
    organisation: angaben.organisation === "" ? zug.organisation : angaben.organisation,
    herkunft: angaben.herkunft,
    reihenfolge: kennung.reihenfolge,
    staerkeQuelle: werte.quelle,
    staerke: gelesen(werte.zugstaerke) ?? NULL,
    teile: werte.teile.flatMap((teil) => {
      const vorlage = vorlagen[teil.index];
      return !teil.an || vorlage === undefined
        ? []
        : [{ einheitId: kennung.teilId(teil.index), vorlage, bezeichnung: teil.bezeichnung, staerke: gelesen(teil.staerke) ?? NULL }];
    }),
  });
}
