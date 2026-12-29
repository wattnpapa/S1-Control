/**
 * Der Weg der Sicherungseinstellung im Main (KONZEPT-S1-AUSBAU.md §7).
 *
 * Auf dem Desktop steht sie in den Einstellungen des Arbeitsplatzes. In der
 * Web-Schale gibt der Dienst sie vor: Ein Browser, der Ordner auf dem Server
 * wählen dürfte, könnte den Dienst an beliebige Stellen schreiben lassen.
 */

import { sicherungGeputzt, type Einstellungen, type Sicherungseinstellung } from "../kontrakt/index.js";
import type { Auftragsentwurf } from "../worker/akte-worker.js";

/** Was der Dienst vorgibt; `einstellung` fehlt, wenn er keine Sicherung vorsieht. */
export interface Sicherungsvorgabe {
  readonly einstellung?: Sicherungseinstellung;
}

/**
 * Alle Browser schreiben **eine** Reihe. Jeder Browser ist ein Arbeitsplatz
 * mit eigener Kennung; je Kennung eine Reihe hieße, dass jeder einmal
 * benutzte Browser seine Sicherungen für immer liegen lässt.
 */
export const WEBREIHE = "web";

/** Die geltende Einstellung: die Vorgabe des Dienstes, sonst die des Arbeitsplatzes. */
export function geltendeSicherung(e: Einstellungen, vorgabe: Sicherungsvorgabe | undefined): Sicherungseinstellung | undefined {
  const roh = vorgabe === undefined ? e.sicherung : vorgabe.einstellung;
  return roh === undefined ? undefined : sicherungGeputzt(roh);
}

/** Der Auftrag an den Worker; ohne Zielordner trägt er keine Einstellung, und die Sicherung ist aus. */
export function sicherungsauftrag(e: Einstellungen, vorgabe: Sicherungsvorgabe | undefined): Auftragsentwurf {
  const einstellung = geltendeSicherung(e, vorgabe);
  return {
    art: "sicherungSetzen",
    ...(einstellung === undefined || einstellung.ziel === "" ? {} : { einstellung }),
    ...(vorgabe === undefined ? {} : { reihe: WEBREIHE }),
  };
}

/** Die Einstellungen, wie der Renderer sie sieht und der Arbeitsplatz sie merkt. */
export function mitGeltenderSicherung(e: Einstellungen, vorgabe: Sicherungsvorgabe | undefined): Einstellungen {
  const ohne = { ...e };
  delete ohne.sicherung;
  const einstellung = geltendeSicherung(e, vorgabe);
  return einstellung === undefined ? ohne : { ...ohne, sicherung: einstellung };
}
