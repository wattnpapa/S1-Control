/**
 * Die Nutzlasten der eigenen Spalten (KONZEPT-S1-AUSBAU.md §5) — additiv zum
 * Katalog. Eine Spalte gilt für den Einsatz und damit für alle Arbeitsplätze.
 */

import { z } from "zod";

import { zId, zPflichttext } from "./bausteine.js";

/**
 * Die Art steht nur in der Anlage: Wer aus einer Zahlenspalte eine Textspalte
 * machen will, legt eine neue an. `art` ist ein offener Bereich (§3.7) — eine
 * Art, die dieser Client nicht kennt, hält die Faltung nicht an.
 */
export const SpalteAngelegt = z.object({
  spalteId: zId,
  name: zPflichttext,
  art: zPflichttext,
  reihenfolge: z.number().int(),
});

/** Ein Feld je Ereignis, der Wert steht in `neu` (LWW je Feld). */
export const SpalteGeaendert = z.object({ spalteId: zId, feld: z.enum(["name", "reihenfolge"]) });

/** Blendet aus und löscht keine Werte. */
export const SpalteEntfernt = z.object({ spalteId: zId });
export const SpalteWiederhergestellt = z.object({ spalteId: zId });

/**
 * Der Wert einer Einheit in einer eigenen Spalte (Form a), an
 * `spaltenwerte/<spalteId>`. Ob `neu` zur Art der Spalte passt, prüft nicht
 * das Schema: Es kennt die Spalte nicht. Der Fold meldet es als Hinweis.
 */
export const SpaltenwertGesetzt = z.object({ einheitId: zId, spalteId: zId });
