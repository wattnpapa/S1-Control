/**
 * Die Marken der Züge und der Statusdauer in der Einheitentabelle
 * (S1-Ausbau §2, §3).
 *
 *  * am Status: „seit 2 h 10 min“, läuft mit der gemeinsamen Minutenuhr;
 *  * an der Bezeichnung: der Zug, wenn die Zeile nicht unter ihm steht, und
 *    die Warnung, wenn Köpfe in der Ist-Stärke fehlen;
 *  * an der Stärke eines Zuges: die Summe der Teileinheiten, wo sie zählt oder
 *    abweicht.
 *
 * Warnung und Abweichung sind Knöpfe: Sie öffnen die Maske, die sie auflöst.
 * Die Maske hängt an der Marke, damit die Tabelle davon nichts wissen muss.
 */

import { useState, type ReactNode } from "react";

import { projektion, zeitpunktText, type Staerke, type Tabellenzeile } from "@s1/domaene";

import { dauerText, useMinutenuhr } from "./minutenuhr.js";
import { koepfe, staerkezahlen } from "./Staerkezelle.js";
import { Zugehoerigkeitsmaske } from "./Zugehoerigkeitsmaske.js";
import { Zugwarnmaske } from "./Zugwarnmaske.js";

/** „seit 2 h 10 min“ neben dem Status; der Zeitpunkt steht im Tooltip. */
export function Statusdauer({ zeile }: { readonly zeile: Tabellenzeile }): React.JSX.Element | null {
  const jetzt = useMinutenuhr();
  const dauer = zeile.entfernt || zeile.aufgegangen ? "" : dauerText(zeile.statusSeit, jetzt);
  if (dauer === "") return null;
  return (
    <span className="statusdauer" title={`Status seit ${zeitpunktText(zeile.statusSeit)}`}>
      {" "}seit {dauer}
    </span>
  );
}

interface MarkenknopfEigenschaften {
  readonly klasse: string;
  readonly titel: string;
  readonly text: string;
  readonly maske: (aufSchliessen: () => void) => ReactNode;
}

/** Eine Marke, die ihre Maske selbst öffnet; Klicks darin wählen nicht die Zeile darunter. */
function Markenknopf({ klasse, titel, text, maske }: MarkenknopfEigenschaften): React.JSX.Element {
  const [offen, setzeOffen] = useState(false);
  return (
    <span onClick={(e) => e.stopPropagation()} onDoubleClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
      {" "}
      <button type="button" className={`marke-zustand zugmarke ${klasse}`} title={titel} onClick={() => setzeOffen(true)}>
        {text}
      </button>
      {offen && maske(() => setzeOffen(false))}
    </span>
  );
}

export function Zugmarken({ zeile }: { readonly zeile: Tabellenzeile }): React.JSX.Element | null {
  const { zugwarnung, uebergeordnet } = zeile;
  const verweis = uebergeordnet !== undefined && zeile.zugTiefe === undefined ? uebergeordnet.name : undefined;
  if (zugwarnung === undefined && verweis === undefined) return null;
  return (
    <>
      {verweis !== undefined && <span className="zugverweis" title={`Gehört zu „${verweis}“`}> ↳ {verweis}</span>}
      {zugwarnung !== undefined && (
        <Markenknopf
          klasse="fehler"
          text={zugwarnung.koepfe === 1 ? "⚠ 1 Kopf fehlt" : `⚠ ${String(zugwarnung.koepfe)} Köpfe fehlen`}
          titel={projektion.zugwarnungText(zugwarnung)}
          maske={(aufSchliessen) => <Zugwarnmaske warnungen={[zugwarnung]} aufSchliessen={aufSchliessen} />}
        />
      )}
    </>
  );
}

function gleich(a: Staerke, b: Staerke): boolean {
  return a.fuehrer === b.fuehrer && a.unterfuehrer === b.unterfuehrer && a.mannschaft === b.mannschaft;
}

/** An einem Zug: „Σ 1/5/23“, wo die Summe zählt, „≠ Teile 0/3/15“, wo beide Zahlen da sind und abweichen. */
export function Staerkemarke({ zeile }: { readonly zeile: Tabellenzeile }): React.JSX.Element | null {
  const summe = zeile.teileinheitenSumme;
  if (summe === undefined) return null;
  const eigene = projektion.gemeldeteStaerkeDerZeile(zeile);
  const weichtAb = koepfe(eigene) > 0 && koepfe(summe) > 0 && !gleich(eigene, summe);
  if (!weichtAb) {
    return zeile.wirksameStaerkeQuelle === "TEILE" ? <span className="zugsumme" title="Summe der Teileinheiten; gezählt wird bei ihnen"> Σ {staerkezahlen(summe)}</span> : null;
  }
  const zaehlt = zeile.wirksameStaerkeQuelle === "TEILE" ? "die Summe der Teileinheiten" : "die Meldung des Zuges";
  return (
    <Markenknopf
      klasse="ruhe"
      text={`≠ Teile ${staerkezahlen(summe)}`}
      titel={`Der Zug meldet ${staerkezahlen(eigene)}, seine Teileinheiten zusammen ${staerkezahlen(summe)}. Es zählt ${zaehlt}. Klicken, um das zu ändern.`}
      maske={(aufSchliessen) => <Zugehoerigkeitsmaske gewaehlte={[zeile]} anfang="quelle" aufSchliessen={aufSchliessen} />}
    />
  );
}
