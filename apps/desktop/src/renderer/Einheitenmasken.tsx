/**
 * Die fünf Masken der Einheitentabelle (M3.2), dazu die Weichen zu Ablösung
 * und „Funk und Erreichbarkeit".
 *
 * Anlegen (aus Vorlage oder ohne, in `EinheitAnlegen.tsx`; „Zeile kopieren“
 * ist dieselbe Maske mit Vorbelegung aus `einheitKopie.ts`), verschieben
 * (auch mehrere), aufteilen, zusammenführen, entfernen. Jede baut ihren Entwurf über die reinen
 * Funktionen aus `bedienschritte.ts` — hier steht die Eingabe, dort die
 * Regel. Die Trennung ist der Grund, aus dem sich die Regeln aus §5.4 ohne
 * DOM prüfen lassen.
 *
 * Verschieben, Entfernen, „Status …“ und „Zugehörigkeit …“ haben eigene
 * Dateien, weil sie an einem Zug auch die Teileinheiten kennen
 * (S1-Ausbau §3); hier stehen Aufteilen und Zusammenführen.
 *
 * **Zusammenführen** warnt im Text, und nicht aus Höflichkeit: Es ist nicht
 * umkehrbar. Der Rückweg teilt aus dem Ziel eine Einheit mit **neuer** Id ab;
 * alles, was auf die alte zeigte, zeigt weiter dorthin.
 */

import { useEffect, useState } from "react";

import { aufteilungPruefen, projektion, type Tabellenzeile } from "@s1/domaene";

import { AbloesungAnfordern } from "./AbloesungAnfordern.js";
import { EinheitAnlegen } from "./EinheitAnlegen.js";
import { Erfassungsboegen } from "./Erfassungsboegen.js";
import { FunkUndErreichbarkeitAusLage } from "./FunkUndErreichbarkeit.js";
import { kopieVorbelegung } from "./einheitKopie.js";
import { Maske } from "./Maske.js";
import { Entfernmaske } from "./Entfernmaske.js";
import { Statusmaske } from "./Statusmaske.js";
import { Verschiebemaske } from "./Verschiebemaske.js";
import { Zugehoerigkeitsmaske } from "./Zugehoerigkeitsmaske.js";
import { Abschnittswahl, Staerkefelder, zahl, type Staerkeeingabe } from "./Maskenfelder.js";
import type { Einheitenmaske } from "./Einheitentabelle.js";
import { aufteilung, istStaerkeEingabe, zusammenfuehrung } from "../kontrakt/bedienschritte.js";
import { useAnlegeversuch } from "./Anlegeversuch.js";
import { neueId } from "./kennungen.js";
import { useLaden } from "./laden.js";

export interface EinheitenmaskenEigenschaften {
  readonly maske: Einheitenmaske;
  readonly gewaehlte: readonly Tabellenzeile[];
  /** Alle markierten Kennungen, auch außerhalb des Ausschnitts — für den Sammel-Download. */
  readonly markiert?: readonly string[];
  /** Der gewählte Abschnitt — Ziel der Anlage und Vorbelegung der Verschiebung. */
  readonly abschnittId: string | undefined;
  readonly aufSchliessen: () => void;
  /** Nach einem bestätigten Schreiben: Die Auswahl der Tabelle gehört zur Maske und ist danach veraltet. */
  readonly aufGeschrieben?: () => void;
}

export function Einheitenmasken({
  maske,
  gewaehlte,
  markiert,
  abschnittId,
  aufSchliessen,
  aufGeschrieben,
}: EinheitenmaskenEigenschaften): React.JSX.Element | null {
  const laden = useLaden();
  const [ziel, setzeZiel] = useState(abschnittId ?? "");
  const [bezeichnung, setzeBezeichnung] = useState("");
  const [staerke, setzeStaerke] = useState<Staerkeeingabe>({ fuehrer: "0", unterfuehrer: "0", mannschaft: "0" });

  useEffect(() => {
    setzeZiel(abschnittId ?? "");
  }, [abschnittId, maske]);

  const versuch = useAnlegeversuch();
  const verwerfeVersuch = versuch.verwerfe;
  // Kennungen und Hinweis gelten für **eine** Maske: Wer sie schließt und eine
  // andere öffnet, beginnt neu.
  useEffect(() => {
    verwerfeVersuch();
  }, [maske, verwerfeVersuch]);

  const erste = gewaehlte[0];
  const abschnitte = laden.baum?.baum ?? [];

  async function schreibe(entwurf: Parameters<typeof laden.bediene>[0]): Promise<void> {
    const ergebnis = await versuch.schreibe(entwurf);
    if (ergebnis?.art !== "geschrieben") return;
    aufSchliessen();
    aufGeschrieben?.();
    await laden.holeTabelle();
    await laden.holeBaum();
  }

  if (maske === undefined) return null;

  // Die Ablösung hat ihre eigene Maske (M5.3); hier steht nur die Weiche.
  if (maske === "abloesung" && erste !== undefined) {
    return <AbloesungAnfordern zeile={erste} aufSchliessen={aufSchliessen} />;
  }

  // Funk und Erreichbarkeit (Funkplan F2) ebenso: eigene Maske, hier die Weiche.
  if (maske === "funk" && erste !== undefined) {
    return <FunkUndErreichbarkeitAusLage key={erste.einheitId} einheitId={erste.einheitId} aufSchliessen={aufSchliessen} />;
  }

  // Status und Einbuchen, auch für mehrere Einheiten (Stab-Review FüGeh S1).
  if (maske === "status") {
    return gewaehlte.length === 0 ? null : <Statusmaske gewaehlte={gewaehlte} aufSchliessen={aufSchliessen} aufGeschrieben={aufGeschrieben} />;
  }

  // Der Sammel-Download der Erfassungsbögen liest nur; auch er hat seine eigene Maske.
  if (maske === "erfassungsboegen") {
    const ids = markiert ?? gewaehlte.map((zeile) => zeile.einheitId);
    return ids.length === 0 ? null : <Erfassungsboegen einheitIds={ids} aufSchliessen={aufSchliessen} />;
  }

  // Der Schlüssel trennt Anlegen und Kopieren: Wer aus der offenen Kopie mit
  // Strg+N in die leere Anlage wechselt, soll keine Werte der Quelle erben.
  if (maske === "anlegen" || maske === "anlegenFrei") {
    return (
      <EinheitAnlegen
        key={maske}
        abschnittId={abschnittId}
        aufSchliessen={aufSchliessen}
        anfangsweg={maske === "anlegen" ? "vorlage" : "frei"}
      />
    );
  }

  if (maske === "kopieren" && erste !== undefined) {
    const vorhandene = (laden.tabelle?.zeilen ?? []).map((zeile) => text(zeile.zellen["bezeichnung"]?.wert) ?? zeile.anzeige);
    return (
      <EinheitAnlegen
        key={`kopie-${erste.einheitId}`}
        abschnittId={abschnittId}
        vorbelegung={kopieVorbelegung(erste, vorhandene)}
        aufSchliessen={aufSchliessen}
      />
    );
  }

  // Ohne Auswahl gibt es nichts zu verschieben (die Auswahl war veraltet): kein Dialog „0 Einheit(en)“.
  if (maske === "verschieben" && gewaehlte.length === 0) return null;

  if (maske === "verschieben") {
    return <Verschiebemaske gewaehlte={gewaehlte} aufSchliessen={aufSchliessen} aufGeschrieben={aufGeschrieben} />;
  }

  // Zug zuordnen, bilden, lösen, Stärkequelle (S1-Ausbau §3).
  if (maske === "zugehoerigkeit") {
    return gewaehlte.length === 0 ? null : <Zugehoerigkeitsmaske gewaehlte={gewaehlte} aufSchliessen={aufSchliessen} aufGeschrieben={aufGeschrieben} />;
  }

  if (maske === "aufteilen" && erste !== undefined) {
    const abgeteilt = {
      fuehrer: zahl(staerke.fuehrer),
      unterfuehrer: zahl(staerke.unterfuehrer),
      mannschaft: zahl(staerke.mannschaft),
    };
    const summe = abgeteilt.fuehrer + abgeteilt.unterfuehrer + abgeteilt.mannschaft;
    const staerkeGueltig = Object.values(staerke).every(istStaerkeEingabe);
    // Dieselbe Regel und derselbe Wortlaut wie im Worker (`aufteilungPruefen`):
    // Mehr Abzug als vorhanden sperrt schon hier, statt erst beim Übernehmen abzuweisen.
    const befund = staerkeGueltig && summe > 0 ? aufteilungPruefen(projektion.gemeldeteStaerkeDerZeile(erste), abgeteilt) : undefined;
    const zuViel = befund !== undefined && !befund.ok ? befund.meldung : undefined;
    const aufteilGrund =
      bezeichnung.trim().length === 0
        ? "Bezeichnung der neuen Einheit eintragen"
        : !staerkeGueltig
          ? "Stärke prüfen"
          : (zuViel ?? (summe > 0 ? undefined : "Stärke der neuen Einheit eintragen"));
    return (
      <Maske
        titel={`„${erste.anzeige}“ aufteilen`}
        bestaetigungstext="Aufteilen"
        bereit={!versuch.gesperrt && aufteilGrund === undefined}
        bereitGrund={aufteilGrund}
        aufAbbrechen={aufSchliessen}
        aufBestaetigen={() => {
          return schreibe(
            aufteilung({
              quelle: erste,
              neueEinheitId: versuch.kennung(() => neueId("E")),
              bezeichnung: bezeichnung.trim(),
              abgeteilteStaerke: abgeteilt,
              abschnittId: ziel === "" ? erste.abschnittId : ziel,
              reihenfolge: erste.reihenfolge + 1,
              organisation: text(erste.zellen["organisation"]?.wert) ?? "THW",
              ebene: text(erste.zellen["ebene"]?.wert) ?? "TRUPP",
            }),
          );
        }}
      >
        <label>
          Bezeichnung der neuen Einheit
          <input
            value={bezeichnung}
            onChange={(e) => {
              setzeBezeichnung(e.target.value);
            }}
          />
        </label>
        <Staerkefelder wert={staerke} aufWert={setzeStaerke} />
        <label>
          Abschnitt
          <Abschnittswahl wert={ziel === "" ? erste.abschnittId : ziel} abschnitte={abschnitte} aufWahl={setzeZiel} />
        </label>
        {zuViel !== undefined && (
          <p className="feldfehler" role="alert">
            {zuViel}
          </p>
        )}
        <p className="hinweistext">
          Abgezogen werden {summe} von {String(gemeldeteKoepfe(erste))}. Die Wirkung ist relativ: Der
          Abzug steht an der neuen Einheit, nicht als neue Gesamtzahl an der Quelle — zwei
          gleichzeitige Aufteilungen derselben Einheit gehen so beide auf.
        </p>
        {versuch.anzeige}
      </Maske>
    );
  }

  if (maske === "zusammenfuehren" && erste !== undefined) {
    const quellen = gewaehlte.filter((zeile) => zeile.einheitId !== ziel);
    return (
      <Maske
        titel="Einheiten zusammenführen"
        bestaetigungstext="Zusammenführen"
        bereit={!versuch.gesperrt && ziel !== "" && quellen.length > 0}
        bereitGrund={ziel === "" ? "Ziel wählen – die Einheit, die bestehen bleibt" : "Mindestens zwei Einheiten markieren"}
        aufAbbrechen={aufSchliessen}
        aufBestaetigen={() => {
          return schreibe(zusammenfuehrung(ziel, quellen));
        }}
      >
        <label>
          Ziel — die Einheit, die bestehen bleibt
          <select
            value={ziel}
            onChange={(e) => {
              setzeZiel(e.target.value);
            }}
          >
            <option value="">— bitte wählen —</option>
            {gewaehlte.map((zeile) => (
              <option key={zeile.einheitId} value={zeile.einheitId}>
                {zeile.anzeige} ({String(gemeldeteKoepfe(zeile))})
              </option>
            ))}
          </select>
        </label>
        <p className="warnung">
          Das ist nicht umkehrbar: Der Rückweg teilt aus dem Ziel eine Einheit mit
          <strong> neuer </strong>
          Kennung ab. Alles, was auf die aufgegangenen Einheiten zeigt — Aufträge, Anforderungen —,
          zeigt danach weiterhin dorthin.
        </p>
        <ul className="hinweistext">
          {quellen.map((zeile) => (
            <li key={zeile.einheitId}>
              geht auf: {zeile.anzeige} ({String(gemeldeteKoepfe(zeile))})
            </li>
          ))}
        </ul>
        {versuch.anzeige}
      </Maske>
    );
  }

  if (maske === "entfernen" && erste !== undefined) {
    return <Entfernmaske key={erste.einheitId} zeile={erste} aufSchliessen={aufSchliessen} aufGeschrieben={aufGeschrieben} />;
  }

  return null;
}

/** Die gemeldete Stärke der Zeile: Die wirksame ist null, wenn die Köpfe beim Zug zählen (S1-Ausbau §3). */
function gemeldeteKoepfe(zeile: Tabellenzeile): number {
  const s = projektion.gemeldeteStaerkeDerZeile(zeile);
  return s.fuehrer + s.unterfuehrer + s.mannschaft;
}

function text(wert: unknown): string | undefined {
  return typeof wert === "string" && wert !== "" ? wert : undefined;
}
