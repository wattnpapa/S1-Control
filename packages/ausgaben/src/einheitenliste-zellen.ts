/**
 * Die beiden Zellen der Einheitenliste mit einer zweiten Zeile: der Name mit
 * seinem Zug und der Status mit seinem Beginn (KONZEPT-S1-AUSBAU.md §2, §3).
 *
 * Eigene Datei, weil Hauptliste und Anhang der eigenen Spalten denselben Namen
 * setzen: Eine Teileinheit steht in beiden eingerückt.
 */

import { htmlMaskieren } from "./index.js";
import type { Einheitenlistenzeile } from "./einheitenliste-daten.js";

function mehrzeilig(text: string): string {
  return htmlMaskieren(text).replace(/\n/g, "<br />");
}

/** Teileinheiten rücken unter ihren Zug; steht er in einem anderen Bereich, nennt die Zeile ihn. */
export function namenszelle(zeile: Einheitenlistenzeile): string {
  const zug = zeile.zug === undefined ? "" : `<br /><span class="neben">Zug: ${htmlMaskieren(zeile.zug)}</span>`;
  const klasse = zeile.zugTiefe === 0 ? "name" : `name teil-${String(Math.min(zeile.zugTiefe, 2))}`;
  return `<td class="${klasse}">${mehrzeilig(zeile.einheit)}${zug}</td>`;
}

/** Der Status mit dem Zeitpunkt, seit dem er gilt — auf Papier keine Dauer, die mit dem Druck veraltet. */
export function statuszelle(zeile: Einheitenlistenzeile): string {
  const status = zeile.klasse === "erwartet" ? `${zeile.status} (erwartet)` : zeile.status;
  const seit = zeile.statusSeit === "" ? "" : `<br /><span class="neben">seit ${htmlMaskieren(zeile.statusSeit)}</span>`;
  return `<td>${mehrzeilig(status)}${seit}</td>`;
}
