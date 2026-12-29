/**
 * Zyklen in einem Elternzeiger-Wald auflösen (§5.3.1, Auflage 10).
 *
 * Aus `fold.ts` herausgezogen, seit zwei Bäume dieselbe Regel brauchen: der
 * Abschnittsbaum (`abschnitt/…/parentId`) und die Zugzugehörigkeit
 * (`einheit/…/uebergeordneteEinheitId`, KONZEPT-S1-AUSBAU.md §3).
 */

import { vergleicheHlc } from "./hlc.js";
import { vergleicheNachCodepunkt } from "./kanonisch.js";
import type { Feld, Konflikthinweis } from "./zustand.js";

/** Die jüngste Kante eines Zyklus: größte HLC, bei Gleichstand größte Ereignis-Id. */
function juengsteKante(zyklus: readonly string[], kanten: ReadonlyMap<string, Feld<unknown>>): string {
  let juengste = zyklus[0] as string;
  for (const id of zyklus) {
    const a = kanten.get(id) as Feld<unknown>;
    const b = kanten.get(juengste) as Feld<unknown>;
    const nachHlc = vergleicheHlc(a.hlc, b.hlc);
    const groesser = nachHlc !== 0 ? nachHlc > 0 : vergleicheNachCodepunkt(a.durch ?? "", b.durch ?? "") > 0;
    if (groesser) juengste = id;
  }
  return juengste;
}

/**
 * Loest die Zyklen auf und liefert die Träger der gefallenen Kanten.
 *
 * **Die Regel wirkt auf das abgeleitete Feld, nicht auf die Beobachtung.**
 * Das gemeldete Feld behaelt seinen Gewinner samt HLC; hier faellt nur die
 * Kante mit der **groessten** HLC eines Zyklus aus, und ihr Träger haengt an
 * der Wurzel. Setzte die Regel das Feld selbst zurueck, gewaenne eine spaeter
 * eintreffende Umhaengung mit kleinerer HLC gegen ein leeres Feld, und ein
 * Client aus dem Schnappschuss kaeme zu einem anderen Baum als der volle Fold.
 *
 * Die groessere HLC weicht, weil sie die juengere Handlung ist und
 * deterministisch waehlbar. An die Wurzel, weil der gesehene Vorher-Wert dem
 * Feld einen Wert gaebe, den kein Ereignis dieser HLC gesetzt hat — die Wurzel
 * ist der einzige Wert, der immer existiert und keinen Zyklus schliessen kann.
 *
 * Terminierung: In einem Elternzeiger-Wald sind Zyklen knoten- und
 * kantendisjunkt; das Loesen einer Kante erzeugt keinen neuen.
 *
 * @param feldpfad Der Feldpfad der Kante eines Trägers, für den Hinweis.
 */
export function loeseZyklen(
  kanten: ReadonlyMap<string, Feld<unknown>>,
  feldpfad: (id: string) => string,
  hinweise: Konflikthinweis[],
): Set<string> {
  const gefallen = new Set<string>();
  const farbe = new Map<string, "laeuft" | "fertig">();

  const elternteil = (id: string): string | undefined => {
    const wert = kanten.get(id)?.wert;
    return !gefallen.has(id) && typeof wert === "string" && kanten.has(wert) ? wert : undefined;
  };

  for (const start of [...kanten.keys()].sort(vergleicheNachCodepunkt)) {
    const pfad: string[] = [];
    let laufend: string | undefined = start;
    while (laufend !== undefined && farbe.get(laufend) !== "fertig") {
      if (farbe.get(laufend) === "laeuft") {
        // Ein Zyklus: alles ab dem ersten Auftreten von `laufend`.
        const schwaechste = juengsteKante(pfad.slice(pfad.indexOf(laufend)), kanten);
        const kante = kanten.get(schwaechste) as Feld<unknown>;
        gefallen.add(schwaechste);
        hinweise.push({
          art: "zyklusAufgeloest",
          feldpfad: feldpfad(schwaechste),
          ereignis: kante.durch ?? "",
          gewuenschterParentId: kante.wert as string,
        });
        break;
      }
      farbe.set(laufend, "laeuft");
      pfad.push(laufend);
      laufend = elternteil(laufend);
    }
    for (const id of pfad) farbe.set(id, "fertig");
  }
  return gefallen;
}
