/**
 * „Eigene Spalten …" im Menü „Spalten ▾" (KONZEPT-S1-AUSBAU.md §5).
 *
 * Eine Verwaltung und kein Formular mit einem Ausgang: Oben die Liste, deren
 * Knöpfe sofort wirken, unten das Anlegen. Nach dem Anlegen bleibt die Maske
 * offen — wer eine Spalte braucht, braucht oft zwei. Zwei Sätze stehen vorher
 * da, weil man sie hinterher nicht mehr ändern kann: Spalten gelten für alle
 * Arbeitsplätze, und die Art ist nach dem Anlegen fest.
 */

import { useState } from "react";

import { SPALTENARTEN, SPALTENART_WORT, projektion, type EigeneSpalte, type Spaltenart } from "@s1/domaene";

import { spalteAendern, spalteAnlegen, spalteAusblenden, spalteEinblenden } from "../kontrakt/spaltenschritte.js";
import { useAnlegeversuch, type Anlegeversuch } from "./Anlegeversuch.js";
import { mitVorwertpruefung } from "./Editorbasis.js";
import { neueId } from "./kennungen.js";
import { useLaden } from "./laden.js";
import { Maske } from "./Maske.js";
import { Spaltenliste, type Spaltenhandlungen } from "./Spaltenliste.js";
import { useSpaltenansicht } from "./useSpaltenansicht.js";

/** Wozu eine Art gut ist — der Unterschied, den das Wort allein nicht nennt. */
const ARTHINWEIS: Readonly<Record<Spaltenart, string>> = {
  TEXT: "freier Text",
  ZAHL: "wird je Bereich und gesamt summiert",
  JANEIN: "ein Tastendruck je Einheit: J oder N",
  ZEITPUNKT: "Datum und Uhrzeit; Strg+D setzt „jetzt“",
};

function gleicherName(a: string, b: string): boolean {
  return a.trim().toLocaleLowerCase("de-DE") === b.trim().toLocaleLowerCase("de-DE");
}

/** Warnt vor einem Namen, den schon eine eigene oder feste Spalte trägt; anlegen lässt er sich trotzdem. */
export function namenswarnung(spalten: readonly EigeneSpalte[], name: string, ausser?: string): string | undefined {
  if (name.trim() === "") return undefined;
  const doppelt = spalten.find((s) => s.spalteId !== ausser && gleicherName(s.name, name));
  if (doppelt?.entfernt === true) return `„${doppelt.name}“ gibt es schon, sie ist nur ausgeblendet. Einblenden bringt auch ihre Werte zurück.`;
  if (doppelt !== undefined) return `„${doppelt.name}“ gibt es schon. Zwei gleiche Namen sind in Tabelle und Ausdruck nicht zu unterscheiden.`;
  const fest = projektion.SPALTEN.find((s) => gleicherName(s.kopf, name));
  return fest === undefined ? undefined : `„${fest.kopf}“ ist schon eine feste Spalte der Tabelle.`;
}

/** Die neue Ordnung nach einem Schritt; geschrieben wird nur, was sich ändert. */
export function verschoben(spalten: readonly EigeneSpalte[], spalteId: string, richtung: -1 | 1): readonly { readonly spalte: EigeneSpalte; readonly neu: number }[] {
  const reihe = spalten.filter((s) => !s.entfernt);
  const von = reihe.findIndex((s) => s.spalteId === spalteId);
  const nach = von + richtung;
  const [hier, dort] = [reihe[von], reihe[nach]];
  if (hier === undefined || dort === undefined) return [];
  reihe[von] = dort;
  reihe[nach] = hier;
  return reihe.map((spalte, i) => ({ spalte, neu: i + 1 })).filter(({ spalte, neu }) => spalte.reihenfolge !== neu);
}

/** Die Knöpfe der Liste als Schreibschritte; einer nach dem anderen, nie zwei zugleich. */
function useSpaltenhandlungen(spalten: readonly EigeneSpalte[], versuch: Anlegeversuch, holeNeu: () => void): { readonly handlungen: Spaltenhandlungen; readonly laeuft: boolean } {
  const [laeuft, setzeLaeuft] = useState(false);
  async function schreibe(schritte: readonly Parameters<Anlegeversuch["schreibe"]>[0][]): Promise<boolean> {
    setzeLaeuft(true);
    try {
      for (const schritt of schritte) {
        if ((await versuch.schreibe(schritt))?.art !== "geschrieben") return false;
      }
      return true;
    } finally {
      setzeLaeuft(false);
      holeNeu();
    }
  }
  return {
    laeuft,
    handlungen: {
      benenne: (spalte, gesehen, neu) => schreibe([mitVorwertpruefung(spalteAendern(spalte.spalteId, "name", { vorher: gesehen, neu }))]),
      schiebe: (spalte, richtung) => {
        void schreibe(verschoben(spalten, spalte.spalteId, richtung).map(({ spalte: s, neu }) => mitVorwertpruefung(spalteAendern(s.spalteId, "reihenfolge", { vorher: s.reihenfolge, neu }))));
      },
      blende: (spalte, aus) => void schreibe([aus ? spalteAusblenden(spalte.spalteId) : spalteEinblenden(spalte.spalteId)]),
      warnung: (name, ausser) => namenswarnung(spalten, name, ausser),
    },
  };
}

export function EigeneSpaltenMaske({ aufAngelegt, aufSchliessen }: { readonly aufAngelegt: () => void; readonly aufSchliessen: () => void }): React.JSX.Element {
  const versuch = useAnlegeversuch();
  const { spalten = [], fehler, holeNeu } = useSpaltenansicht();
  const { handlungen, laeuft } = useSpaltenhandlungen(spalten, versuch, holeNeu);
  const nurLesen = useLaden((zustand) => (zustand.lagebild?.einsatzStatus ?? "AKTIV") !== "AKTIV");
  const [name, setzeName] = useState("");
  const [art, setzeArt] = useState<Spaltenart>("TEXT");
  const warnung = namenswarnung(spalten, name);

  async function lege(): Promise<void> {
    const spalteId = versuch.kennung(() => neueId("SP"));
    const reihenfolge = Math.max(0, ...spalten.map((s) => s.reihenfolge)) + 1;
    const ergebnis = await versuch.schreibe(spalteAnlegen(spalteId, name, art, reihenfolge));
    if (ergebnis?.art !== "geschrieben") return;
    versuch.verwerfe();
    setzeName("");
    holeNeu();
    aufAngelegt();
  }

  return (
    <Maske
      titel="Eigene Spalten"
      bestaetigungstext="Spalte anlegen"
      abbrechentext="Schließen"
      bereit={!versuch.gesperrt && !laeuft && name.trim() !== ""}
      bereitGrund={versuch.sperre ?? "Name eintragen"}
      geaendert={name.trim() !== ""}
      aufBestaetigen={lege}
      aufAbbrechen={aufSchliessen}
    >
      <p className="hinweistext">
        Eigene Spalten gelten für diesen Einsatz und <strong>an allen Arbeitsplätzen</strong>. Ausblenden nimmt eine Spalte überall aus Tabelle und Ausgaben, löscht aber keine Werte: Nach dem Einblenden sind sie wieder da.
      </p>
      {fehler !== undefined && <p className="fehler" role="alert">{fehler}</p>}
      {versuch.anzeige}
      <Spaltenliste spalten={spalten} handlungen={handlungen} gesperrt={laeuft || versuch.gesperrt || nurLesen} />
      <h4>Neue Spalte</h4>
      <label>
        Name
        <input data-startfokus value={name} placeholder="z. B. Sandsäcke verbaut" onChange={(e) => { setzeName(e.target.value); }} />
      </label>
      {warnung !== undefined && <p className="warnung" role="alert">{warnung}</p>}
      <label>
        Art
        <select value={art} onChange={(e) => { setzeArt(e.target.value as Spaltenart); }}>
          {SPALTENARTEN.map((wert) => (
            <option key={wert} value={wert}>{`${SPALTENART_WORT[wert]} – ${ARTHINWEIS[wert]}`}</option>
          ))}
        </select>
      </label>
      <p className="hinweistext">Die Art lässt sich nach dem Anlegen nicht mehr ändern.</p>
    </Maske>
  );
}
