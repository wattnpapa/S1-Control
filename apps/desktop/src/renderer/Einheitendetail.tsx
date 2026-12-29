/**
 * Die Detailansicht einer Einheit, seitlich neben der Tabelle
 * (KONZEPT-S1-AUSBAU.md §6).
 *
 * Sie folgt der gewählten Zeile und zeigt zusammen, was sonst über vier
 * Spaltengruppen, die Untertabellen und das Tagebuch verteilt steht. Auf
 * schmalem Bildschirm liegt sie als Blatt darüber (`index.html`). Bearbeitet
 * werden hier Fahrzeuge, Personen und Aufträge, mit denselben Masken wie
 * unter der Tabelle; alles andere bleibt in der Zelle.
 */

import type { ReactNode } from "react";

import { organisationTitel, ovAbwesenheit, projektion, zeitpunktText, type EinheitZustand, type Staerke, type Tabellenzeile } from "@s1/domaene";

import { dauerText } from "./Einsatzzeitentabelle.js";
import { einheitszeichen } from "./einheitszeichen.js";
import { useMinutenuhr } from "./Ressourcenmarken.js";
import { staerkeText } from "./Tabellengliederung.js";
import { uhrzeit } from "./Tagebuch.js";
import { Untertabellen } from "./Untertabellen.js";
import { useEinheitendetail, type Einheitendetail as Detail } from "./useEinheitendetail.js";
import { Zeichen } from "./zeichen.js";

export interface EinheitendetailEigenschaften {
  readonly einheitId: string | undefined;
  readonly aufEinheit: (einheitId: string) => void;
  readonly aufTagebuch: ((einheitId: string) => void) | undefined;
  readonly aufSchliessen: () => void;
}

export function Einheitendetail({ einheitId, aufEinheit, aufTagebuch, aufSchliessen }: EinheitendetailEigenschaften): React.JSX.Element {
  return (
    <aside
      aria-label="Einzelheiten der Einheit"
      className={einheitId === undefined ? "einheitendetail leer" : "einheitendetail"}
      onKeyDown={(ereignis) => {
        // Esc in einer Maske gehört der Maske; sie hat es dann schon verbraucht.
        if (ereignis.key !== "Escape" || ereignis.defaultPrevented) return;
        if (ereignis.target instanceof Element && ereignis.target.closest("[role='dialog'], form") !== null) return;
        ereignis.stopPropagation();
        aufSchliessen();
      }}
    >
      <button type="button" className="symbolknopf detailschliessen" aria-label="Einzelheiten schließen" title="Einzelheiten schließen" onClick={aufSchliessen}>
        ✕
      </button>
      {einheitId === undefined ? (
        <p className="hinweistext">Eine Zeile der Tabelle wählen; hier stehen dann ihre Einzelheiten.</p>
      ) : (
        <Inhalt einheitId={einheitId} aufEinheit={aufEinheit} aufTagebuch={aufTagebuch} />
      )}
    </aside>
  );
}

type InhaltEigenschaften = Pick<EinheitendetailEigenschaften, "aufEinheit" | "aufTagebuch"> & { readonly einheitId: string };

function Inhalt({ einheitId, aufEinheit, aufTagebuch }: InhaltEigenschaften): React.JSX.Element {
  const detail = useEinheitendetail(einheitId);
  if (detail === undefined) return <p className="hinweistext">Wird geladen …</p>;
  return (
    <>
      <Kopf zeile={detail.zeile} />
      <Stammdaten zeile={detail.zeile} />
      <Zug detail={detail} aufEinheit={aufEinheit} />
      <Zeiten zeile={detail.zeile} />
      <EigeneWerte detail={detail} />
      <Untertabellen einheitId={einheitId} />
      <Tagebuchauszug detail={detail} aufTagebuch={aufTagebuch} />
    </>
  );
}

function wertText(zeile: Tabellenzeile, schluessel: string): string {
  const wert = zeile.zellen[schluessel]?.wert;
  return typeof wert === "string" ? wert : "";
}

/** Zählen die Teileinheiten, ist die Stärke des Zuges ihre Summe und nicht seine eigene Meldung. */
function gezeigteStaerke(zeile: Tabellenzeile): Staerke {
  const ausTeilen = zeile.wirksameStaerkeQuelle === "TEILE" ? zeile.teileinheitenSumme : undefined;
  return ausTeilen ?? projektion.gemeldeteStaerkeDerZeile(zeile);
}

/** „1/2/6 // 9“, in Klammern mit Grund, wenn die Köpfe woanders zählen. */
export function staerkeDesDetails(zeile: Tabellenzeile): string {
  const s = gezeigteStaerke(zeile);
  const zahl = `${staerkeText(s)} // ${String(s.fuehrer + s.unterfuehrer + s.mannschaft)}`;
  if (zeile.staerkeZaehlt !== false) return zahl;
  return `(${zahl}) – zählt ${zeile.wirksameStaerkeQuelle === "TEILE" ? "bei den Teileinheiten" : "beim Zug"}`;
}

function Kopf({ zeile }: { readonly zeile: Tabellenzeile }): React.JSX.Element {
  const zeichen = einheitszeichen(zeile.anzeige, wertText(zeile, "organisation"), wertText(zeile, "ebene"));
  return (
    <header>
      {zeichen !== undefined && <Zeichen kennung={zeichen.kennung} bedeutung={`Taktisches Zeichen: ${zeichen.titel}`} breite={64} />}
      <div>
        <h2>{zeile.anzeige}</h2>
        <p>
          {zeile.zellen["status"]?.text ?? ""} · {staerkeDesDetails(zeile)}
          {zeile.entfernt && " · entfernt"}
          {zeile.aufgegangen && " · zusammengeführt"}
        </p>
      </div>
    </header>
  );
}

const STAMMDATEN = ["organisation", "herkunft", "ebene", "schicht", "funkrufname", "rufgruppe", "erreichbarkeit", "personalErfassung", "einheitSchluessel", "bemerkung"] as const;

function Stammdaten({ zeile }: { readonly zeile: Tabellenzeile }): React.JSX.Element {
  return (
    <Angaben
      titel="Stammdaten"
      paare={[
        ["Bereich", zeile.abschnittName],
        ...STAMMDATEN.map((s): Paar => [
          projektion.spalte(s)?.kopf ?? s,
          s === "organisation" ? organisationTitel(wertText(zeile, s)) || (zeile.zellen[s]?.text ?? "") : (zeile.zellen[s]?.text ?? ""),
        ]),
      ]}
    />
  );
}

function Einheitenknopf({ zeile, aufEinheit }: { readonly zeile: Tabellenzeile; readonly aufEinheit: (id: string) => void }): React.JSX.Element {
  return (
    <button type="button" className="alsLink" onClick={() => { aufEinheit(zeile.einheitId); }}>
      {zeile.anzeige} · {staerkeText(gezeigteStaerke(zeile))} · {zeile.zellen["status"]?.text ?? ""}
    </button>
  );
}

function Zug({ detail, aufEinheit }: { readonly detail: Detail; readonly aufEinheit: (id: string) => void }): React.JSX.Element | null {
  const { zug, teileinheiten } = detail;
  if (zug === undefined && teileinheiten.length === 0) return null;
  return (
    <section>
      {zug !== undefined && (
        <>
          <h3>Gehört zum Zug</h3>
          <Einheitenknopf zeile={zug} aufEinheit={aufEinheit} />
        </>
      )}
      {teileinheiten.length > 0 && (
        <>
          <h3>Teileinheiten</h3>
          <ul>
            {teileinheiten.map((t) => (
              <li key={t.einheitId}>
                <Einheitenknopf zeile={t} aufEinheit={aufEinheit} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

function abwesenheitText(zeile: Tabellenzeile, jetzt: string): string {
  const feld = (wert: string | undefined): object => (wert === undefined ? {} : { wert });
  const einheit = { ovVerlassenAm: feld(zeile.ovVerlassenAm), rueckfuehrungAm: feld(zeile.rueckfuehrungAm) } as unknown as Pick<EinheitZustand, "ovVerlassenAm" | "rueckfuehrungAm">;
  const abwesend = ovAbwesenheit(einheit, Date.parse(jetzt));
  if (abwesend === undefined) return "";
  return `${dauerText(abwesend.von, abwesend.bis ?? jetzt)}${abwesend.bis === undefined ? "" : ", zurück"}`;
}

const ZEITEN = ["ovVerlassenAm", "eingetroffenAm", "verfuegbarBis", "einsatzendeAm", "rueckfuehrungAm"] as const;

function Zeiten({ zeile }: { readonly zeile: Tabellenzeile }): React.JSX.Element {
  const jetzt = useMinutenuhr();
  const seit = zeile.statusSeit;
  const dauer = dauerText(seit, jetzt);
  return (
    <Angaben
      titel="Zeiten"
      paare={[
        ["Status seit", seit === undefined ? "" : `${zeitpunktText(seit)}${dauer === "" ? "" : ` (${dauer})`}`],
        ...ZEITEN.map((s): Paar => [projektion.spalte(s)?.kopf ?? s, zeile.zellen[s]?.text ?? ""]),
        ["Abwesend vom OV", abwesenheitText(zeile, jetzt)],
      ]}
    />
  );
}

function EigeneWerte({ detail }: { readonly detail: Detail }): React.JSX.Element | null {
  const { eigeneSpalten, zeile } = detail;
  if (eigeneSpalten.length === 0) return null;
  // Auch die leere Zelle steht da: Hier sieht S1, was noch einzutragen ist.
  return <Angaben titel="Eigene Spalten" paare={eigeneSpalten.map(({ spalteId, name }): Paar => [name, zeile.eigeneWerte?.[spalteId]?.text || "–"])} />;
}

type Paar = readonly [titel: string, text: string];

/** Titel und Wert untereinander; was leer ist, fehlt. */
function Angaben({ titel, paare }: { readonly titel: string; readonly paare: readonly Paar[] }): React.JSX.Element | null {
  const gefuellt = paare.filter(([, text]) => text !== "");
  if (gefuellt.length === 0) return null;
  return (
    <section>
      <h3>{titel}</h3>
      <dl>
        {gefuellt.map(([name, text]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd>{text as ReactNode}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Tagebuchauszug({ detail, aufTagebuch }: { readonly detail: Detail; readonly aufTagebuch: ((id: string) => void) | undefined }): React.JSX.Element {
  const { tagebuch, tagebuchzahl, einheitId } = detail;
  return (
    <section>
      <h3>Tagebuch</h3>
      {tagebuch.length === 0 ? (
        <p className="hinweistext">Noch kein Eintrag zu dieser Einheit.</p>
      ) : (
        <ul className="tagebuchauszug">
          {tagebuch.map((z) => (
            <li key={z.ereignisId}>
              <time dateTime={z.zeitpunkt ?? z.wanduhr}>{uhrzeit(z.zeitpunkt ?? z.wanduhr)}</time> {z.satz}
            </li>
          ))}
        </ul>
      )}
      {aufTagebuch !== undefined && (
        <button type="button" onClick={() => { aufTagebuch(einheitId); }}>
          Im Tagebuch zeigen{tagebuchzahl > tagebuch.length && ` (${String(tagebuchzahl)})`}
        </button>
      )}
    </section>
  );
}
