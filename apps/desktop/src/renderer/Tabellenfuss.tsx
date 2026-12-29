import { kuerzel, kuerzelText } from "@s1/domaene";

/**
 * Unter der Tabelle: wie viele von wie vielen und, bis an diesem Gerät die
 * erste Zelle geschrieben ist, wie man eine Zelle bearbeitet (Entwurf
 * „Entlastung", 3.5). Danach steht es in der Hilfe.
 */
export function Tabellenfuss({ gezeigt, gesamtzahl, hinweis }: { readonly gezeigt: number; readonly gesamtzahl: number | undefined; readonly hinweis: boolean }): React.JSX.Element {
  return (
    <p className="tabellenfuss">
      <span>
        {gezeigt === gesamtzahl
          ? `${String(gezeigt)} Einheiten`
          : `${String(gezeigt)} von ${String(gesamtzahl ?? 0)} Einheiten`}
      </span>
      {hinweis && (
        <span className="hinweistext">
          Doppelklick bearbeitet die Zelle · Textzelle: Enter oder Wegklicken schreibt, Esc verwirft · Auswahl (Status u. a.): Tipp öffnet sie, Enter oder „Übernehmen“ schreibt, Esc oder Wegklicken verwirft ·{" "}
          {kuerzelText(kuerzel("jetzt") as never)} setzt „jetzt"
        </span>
      )}
    </p>
  );
}
