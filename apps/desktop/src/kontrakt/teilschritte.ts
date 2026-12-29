/**
 * Mehrere Ereignisse, ein Bedienschritt (KONZEPT-S1-AUSBAU.md §3).
 *
 * „Status …“ an einem Zug mit Teileinheiten, „Verschieben“ mehrerer Einheiten
 * oder das Anlegen eines Zuges schreiben je Einheit eigene Ereignisse. Der
 * erste geschriebene Schritt ist der Hauptschritt; jeder weitere trägt dessen
 * Kennung in `folgeVon`. „Rückgängig“ nimmt sie damit als einen Schritt
 * zurück (`undogruppe.ts` der Domäne).
 */

import { FOLGE_VON } from "@s1/domaene";

import type { Entwurf } from "./index.js";

/** Der Entwurf als Teil des Hauptschritts; ohne Hauptschritt ist er selbst der erste. */
export function alsTeilschritt(entwurf: Entwurf, hauptId: string | undefined): Entwurf {
  if (hauptId === undefined) return entwurf;
  const nutzlast = typeof entwurf.nutzlast === "object" && entwurf.nutzlast !== null ? (entwurf.nutzlast as Record<string, unknown>) : {};
  return { ...entwurf, nutzlast: { ...nutzlast, [FOLGE_VON]: hauptId } };
}
