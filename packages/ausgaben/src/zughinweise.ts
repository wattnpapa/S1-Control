/**
 * Was die Ausgaben zu Zügen sagen (KONZEPT-S1-AUSBAU.md §3).
 *
 * Druck und Status-Matrix nennen Summen, keine Einheiten. Wer daneben die
 * Einheitenliste liest, soll wissen, warum dort mehr Zahlen stehen als hier
 * zählen — und ein Ausdruck, dessen Ist-Stärke zu klein ist, muss das selbst
 * sagen: An der Lagekarte hängt keine Marke, die man anklicken könnte.
 */

import { projektion, staerkeSumme, type EinheitZustand, type Zustand } from "@s1/domaene";

import { htmlMaskieren } from "./index.js";

/** Wo die Köpfe einer Einheit zählen; leer, wenn sie selbst zählt. */
export function zaehltIn(zustand: Zustand, einheit: EinheitZustand): string {
  if (einheit.staerkeZaehlt) return "";
  const vorfahr = projektion.zaehlenderVorfahr(zustand, einheit);
  if (vorfahr === undefined) return "Teileinheiten";
  const name = zustand.einheiten[vorfahr]?.bezeichnung.wert;
  return `Zug „${typeof name === "string" && name !== "" ? name : vorfahr}“`;
}

/** Die Sätze unter einer Summe: was nicht noch einmal zählt, und was fehlt. */
export function zughinweise(zustand: Zustand): readonly string[] {
  const enthalten = Object.values(zustand.einheiten).filter(
    (e) => e.entfernt?.wert !== true && !e.wirksamAufgegangen && !e.staerkeZaehlt && staerkeSumme(e.gemeldeteStaerke) > 0,
  ).length;
  return [
    ...(enthalten === 0
      ? []
      : [
          enthalten === 1
            ? "Die Meldung einer Einheit zählt beim Zug oder bei den Teileinheiten und nicht noch einmal."
            : `Die Meldungen von ${String(enthalten)} Einheiten zählen beim Zug oder bei den Teileinheiten und nicht noch einmal.`,
        ]),
    ...projektion.zugwarnungen(zustand).map((warnung) => `Achtung: ${projektion.zugwarnungText(warnung)}`),
  ];
}

export function zughinweiseAlsHtml(hinweise: readonly string[] | undefined): string[] {
  return (hinweise ?? []).map((satz) => `  <p class="fussnote">${satz.startsWith("Achtung") ? `<strong>${htmlMaskieren(satz)}</strong>` : htmlMaskieren(satz)}</p>`);
}
