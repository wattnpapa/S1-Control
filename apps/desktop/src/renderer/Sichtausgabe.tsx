/** Die Einträge „Diese Sicht als …“ eines Menüs. */

import { Menueeintrag, type Waehle } from "./Klappmenue.js";
import type { Sichtausgabe } from "./useSichtausgabe.js";

export function Sichteintraege({ ausgabe, waehle }: { readonly ausgabe: Sichtausgabe; readonly waehle: Waehle }): React.JSX.Element {
  const eintrag = (format: "pdf" | "html" | "xlsx", titel: string): React.JSX.Element => (
    <Menueeintrag text={`Diese Sicht als ${format.toUpperCase()}`} titel={titel} aufWahl={waehle(() => { ausgabe.erzeuge(format); })} />
  );
  return (
    <>
      {!ausgabe.imBrowser && eintrag("pdf", "Mit den Filterbedingungen im Kopf, quer")}
      {eintrag("html", "Mit den Filterbedingungen im Kopf, zum Drucken im Browser")}
      {eintrag("xlsx", "Eine Tabelle mit Autofilter; die Bedingungen stehen in der ersten Zeile")}
    </>
  );
}
