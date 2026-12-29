/**
 * Die Zelle einer eigenen Ja/Nein-Spalte (KONZEPT-S1-AUSBAU.md §5).
 *
 * Wer eine Liste durchgeht („belehrt? ja, ja, nein"), will je Einheit eine
 * Taste drücken und nicht „ja" tippen und bestätigen. Offen schreibt J oder N
 * sofort, Entf leert, Esc verwirft; für die Maus und das Touchgerät stehen
 * dieselben Wege als Knöpfe da. Wegklicken verwirft wie bei jeder Auswahl.
 */

import { useEffect, useRef } from "react";

import type { ZelleEigenschaften } from "./Einheitenzelle.js";
import { TEXT_NUR_LESEN } from "./Maske.js";
import { useEinmalig } from "./useEinmalig.js";

const TASTEN: Readonly<Record<string, string>> = { j: "ja", n: "nein", delete: "", backspace: "" };

const WEGE = [
  { wert: "ja", titel: "Ja", taste: "J" },
  { wert: "nein", titel: "Nein", taste: "N" },
  { wert: "", titel: "Leeren", taste: "Entf" },
] as const;

/** Die Anzeige: ein Knopf wie der Statuschip, damit ein Tipp genügt. */
export function JaNeinKnopf({ text, kopf, gesperrt, aufBearbeiten }: { readonly text: string; readonly kopf: string; readonly gesperrt: boolean; readonly aufBearbeiten: () => void }): React.JSX.Element {
  const stand = text === "" ? "offen" : text;
  return (
    <button
      type="button"
      className={`janein${text === "" ? " offen" : ""}`}
      disabled={gesperrt}
      title={gesperrt ? TEXT_NUR_LESEN : `${kopf} ändern`}
      aria-label={gesperrt ? `${kopf}: ${stand} – ${TEXT_NUR_LESEN}` : `${kopf} ändern, aktuell ${stand}`}
      onClick={(ereignis) => {
        ereignis.stopPropagation();
        aufBearbeiten();
      }}
    >
      {text === "" ? "–" : text}
    </button>
  );
}

export function JaNeinZelle({ zeile, spalte, fehler, sperre, aufFertig, aufAbbrechen }: ZelleEigenschaften): React.JSX.Element {
  const zelle = zeile.zellen[spalte.schluessel];
  const text = zelle?.text ?? "";
  const { laeuft, fertig } = useEinmalig(aufFertig);
  const huelle = useRef<HTMLSpanElement>(null);
  // Ein Kollege setzt den Wert, während die Zelle offen ist (wie in der Auswahlzelle).
  const ursprung = useRef(text);
  // Der Fokus steht auf der Gruppe und auf keinem Knopf: Ein zweites Enter soll nichts schreiben.
  useEffect(() => {
    huelle.current?.focus();
    // Die offene Zelle ist breiter als der Knopf; am rechten Rand stünde „Leeren" sonst außerhalb. jsdom kennt den Ruf nicht.
    (huelle.current?.parentElement as Partial<HTMLElement> | null | undefined)?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  }, []);

  function taste(ereignis: React.KeyboardEvent): void {
    if (ereignis.key === "Escape") {
      ereignis.preventDefault();
      ereignis.stopPropagation();
      aufAbbrechen();
      return;
    }
    const wert = ereignis.ctrlKey || ereignis.metaKey || ereignis.altKey ? undefined : TASTEN[ereignis.key.toLowerCase()];
    if (wert === undefined) return;
    ereignis.preventDefault();
    fertig(wert);
  }

  return (
    <td
      className="bearbeitet auswahlzelle"
      onBlur={(ereignis) => {
        if (!laeuft && !ereignis.currentTarget.contains(ereignis.relatedTarget as Node | null)) aufAbbrechen();
      }}
    >
      <span ref={huelle} className="auswahlknoepfe janeinwahl" role="group" tabIndex={-1} aria-label={`${spalte.kopf}: J für ja, N für nein, Entf leert, Esc verwirft`} onKeyDown={taste}>
        {WEGE.map((weg) => (
          <button
            key={weg.titel}
            type="button"
            aria-pressed={weg.wert === text}
            aria-keyshortcuts={weg.taste === "Entf" ? "Delete" : weg.taste}
            title={sperre ?? `${weg.titel} (${weg.taste})`}
            disabled={sperre !== undefined || laeuft}
            onMouseDown={(ereignis) => {
              // Der Fokus bleibt in der Zelle, sonst verwürfe der Tipp als Wegklicken.
              ereignis.preventDefault();
            }}
            onClick={(ereignis) => {
              ereignis.stopPropagation();
              fertig(weg.wert);
            }}
          >
            {weg.titel}
          </button>
        ))}
      </span>
      {text !== ursprung.current && (
        <span className="warnung" role="status">
          ⚠ Inzwischen geändert (neu: {text === "" ? "leer" : text})
        </span>
      )}
      {(fehler ?? sperre) !== undefined && <span className="feldfehler">{fehler ?? sperre}</span>}
    </td>
  );
}
