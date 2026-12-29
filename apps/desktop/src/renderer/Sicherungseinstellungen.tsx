/**
 * Die automatische Sicherung in „Dieser Arbeitsplatz“ (KONZEPT-S1-AUSBAU.md §7).
 *
 * Ab Werk aus. Der Zielordner bleibt gemerkt, wenn die Automatik wieder aus
 * ist; „Jetzt sichern“ in der Diagnose benutzt ihn dann weiter. In der
 * Web-Schale gibt der Dienst Ziel und Takt vor, und die Maske zeigt sie nur.
 */

import {
  SICHERUNG_ANZAHL_MAX,
  SICHERUNG_ANZAHL_VORGABE,
  SICHERUNG_TAKT_MAX,
  SICHERUNG_TAKT_MIN,
  SICHERUNG_TAKT_VORGABE,
  sicherungGeputzt,
  type Einstellungen,
  type Sicherungseinstellung,
} from "../kontrakt/index.js";
import { rufe } from "./bruecke.js";
import { useLaden } from "./laden.js";

/** Die Felder der Maske; die Zahlen als Text, damit sich ein Feld leeren und neu tippen lässt. */
export interface Sicherungswerte {
  readonly an: boolean;
  readonly ziel: string;
  readonly takt: string;
  readonly anzahl: string;
  readonly excel: boolean;
}

export function sicherungswerteAus(e: Einstellungen): Sicherungswerte {
  const s = e.sicherung;
  return {
    an: s?.an ?? false,
    ziel: s?.ziel ?? "",
    takt: String(s?.taktMinuten ?? SICHERUNG_TAKT_VORGABE),
    anzahl: String(s?.aufbewahren ?? SICHERUNG_ANZAHL_VORGABE),
    excel: s?.excel ?? false,
  };
}

function zahl(text: string, vorgabe: number): number {
  const wert = Number(text);
  return text.trim() === "" || !Number.isFinite(wert) ? vorgabe : wert;
}

/** Die Einstellung aus den Feldern; wer nichts angefasst hat, bekommt keine geschrieben. */
export function sicherungseinstellungAus(w: Sicherungswerte, bisher: Einstellungen): Pick<Einstellungen, "sicherung"> {
  if (bisher.sicherung === undefined && !w.an && w.ziel.trim() === "") return {};
  const roh: Sicherungseinstellung = {
    an: w.an,
    ziel: w.ziel,
    taktMinuten: zahl(w.takt, SICHERUNG_TAKT_VORGABE),
    aufbewahren: zahl(w.anzahl, SICHERUNG_ANZAHL_VORGABE),
    excel: w.excel,
  };
  return { sicherung: sicherungGeputzt(roh) };
}

/** Die Zeile der Web-Schale: was der Dienst vorgibt. */
export function sicherungsvorgabeText(s: Sicherungseinstellung | undefined): string {
  if (s === undefined || !s.an) return "Aus. Der Dienst gibt kein Ziel vor (S1_SICHERUNG_ZIEL).";
  const excel = s.excel ? ", dazu die Einheitenliste als Excel-Datei" : "";
  return `Alle ${String(s.taktMinuten)} Minuten nach ${s.ziel}, die jüngsten ${String(s.aufbewahren)} bleiben${excel} (vom Dienst vorgegeben).`;
}

interface Feldeigenschaften {
  readonly werte: Sicherungswerte;
  readonly setze: (teil: Partial<Sicherungswerte>) => void;
}

function Zielfeld({ werte, setze }: Feldeigenschaften): React.JSX.Element {
  const waehlbar = useLaden((z) => z.umgebung?.ordnerWaehlen === true);
  const waehle = (): void => {
    rufe({ art: "ordnerWaehlen", titel: "Zielordner für die Sicherung" })
      .then((ordner) => ordner !== null && setze({ ziel: ordner }))
      .catch((fehler: unknown) => useLaden.getState().melde("warnung", fehler instanceof Error ? fehler.message : String(fehler)));
  };
  return (
    <label>
      Zielordner
      <span className="feldmitknopf">
        <input value={werte.ziel} onChange={(e) => setze({ ziel: e.target.value })} />
        {waehlbar && (
          <button type="button" onClick={waehle}>
            Wählen …
          </button>
        )}
      </span>
    </label>
  );
}

function Taktfelder({ werte, setze }: Feldeigenschaften): React.JSX.Element {
  return (
    <>
      <label>
        Alle … Minuten
        <input type="number" min={SICHERUNG_TAKT_MIN} max={SICHERUNG_TAKT_MAX} value={werte.takt} onChange={(e) => setze({ takt: e.target.value })} />
      </label>
      <label>
        Sicherungen aufbewahren
        <input type="number" min={1} max={SICHERUNG_ANZAHL_MAX} value={werte.anzahl} onChange={(e) => setze({ anzahl: e.target.value })} />
      </label>
      <label className="kaestchen">
        <input type="checkbox" checked={werte.excel} onChange={(e) => setze({ excel: e.target.checked })} />
        Einheitenliste als Excel dazu
      </label>
    </>
  );
}

export interface SicherungseinstellungenEigenschaften {
  readonly werte: Sicherungswerte;
  readonly aufAenderung: (werte: Sicherungswerte) => void;
}

export function Sicherungseinstellungen({ werte, aufAenderung }: SicherungseinstellungenEigenschaften): React.JSX.Element {
  const vorgegeben = useLaden((z) => z.umgebung?.sicherungVorgegeben === true);
  const gespeichert = useLaden((z) => z.einstellungen.sicherung);
  const setze = (teil: Partial<Sicherungswerte>): void => aufAenderung({ ...werte, ...teil });
  return (
    <fieldset className="druckeinstellungen" aria-label="Automatische Sicherung">
      <legend>Automatische Sicherung</legend>
      {vorgegeben ? (
        <output className="hinweistext">{sicherungsvorgabeText(gespeichert)}</output>
      ) : (
        <>
          <label className="kaestchen">
            <input type="checkbox" checked={werte.an} onChange={(e) => setze({ an: e.target.checked })} />
            Einsatzakte automatisch sichern
          </label>
          {(werte.an || werte.ziel !== "") && <Zielfeld werte={werte} setze={setze} />}
          {werte.an && <Taktfelder werte={werte} setze={setze} />}
          {werte.an && werte.ziel.trim() === "" && <p className="hinweistext warn">Ohne Zielordner bleibt die Sicherung aus.</p>}
        </>
      )}
      <p className="hinweistext">
        Schreibt die Einsatzakte als ZIP-Datei in den Ordner, solange der Einsatz hier offen ist und wenn sich etwas geändert hat. Der Ordner gehört auf einen anderen Datenträger als der Share, etwa einen USB-Stick. „Jetzt sichern“ und die letzte
        Sicherung stehen in der Diagnose.
      </p>
    </fieldset>
  );
}
