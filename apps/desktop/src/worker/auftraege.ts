/**
 * Die Zuordnung Auftrag → Methode des Aktendienstes — **eine** Stelle.
 *
 * **Warum sie ein eigenes Modul ist.** Sie stand bis M5.3 im Worker-Einstieg,
 * und die Werkstatt der Vermittlungstests hatte daneben eine zweite,
 * handgeschriebene Fassung mit sechs Auftragsarten. Damit war jeder
 * Ansichtsruf, der nach M2 dazukam, im Test nicht abgedeckt — und genau so ist
 * `kostenAnfordern` aus M5.2 durch die Vermittlung gefallen, ohne dass ein
 * Test es bemerkt haette: Der Aktendienst konnte die Ansicht, die Naht dorthin
 * war nicht verdrahtet.
 *
 * Zwei Verteiler ueber derselben Menge sind eine Verdopplung, bei der die
 * zweite Fassung immer die aeltere ist. Jetzt gibt es eine, und der Test
 * benutzt dieselbe wie der Betrieb.
 *
 * `schliesse` fehlt hier mit Absicht: Es raeumt neben dem Dienst auch den
 * Zeitgeber des Workers ab, und der gehoert dem Worker-Einstieg.
 */

import type { Aktendienst } from "./aktendienst.js";
import type { Auftrag } from "./akte-worker.js";
import { spieleDemoEin } from "./demo/demoeinsatz.js";
import type { Stelluhr } from "./demo/stelluhr.js";

/**
 * `stelluhr` ist die gestellte Uhr eines Demo-Arbeiters (`demo/stelluhr.ts`);
 * ohne sie gibt es kein `demoEinspielen` — ein gewöhnlicher Arbeiter schreibt
 * keine rückdatierten Ereignisse.
 */
export async function bearbeiteAuftrag(dienst: Aktendienst, auftrag: Auftrag, stelluhr?: Stelluhr): Promise<unknown> {
  switch (auftrag.art) {
    case "demoEinspielen":
      if (stelluhr === undefined) throw new Error("Dieser Arbeiter ist kein Demo-Arbeiter.");
      return spieleDemoEin(dienst, stelluhr, dienst.einsatzId);
    case "oeffne":
      return { befund: (await dienst.oeffne()).befund.art };
    case "bediene":
      return dienst.bediene(auftrag.entwurf);
    case "zurueck":
      return dienst.zurueck(auftrag.grund);
    case "undoStapel":
      return dienst.undoStapel();
    case "standAnfordern":
      dienst.sendeVollenStand();
      return null;
    case "sperre":
      dienst.sperre(auftrag.entitaetId, auftrag.frei);
      return null;
    case "kostenAnfordern":
      return dienst.kosten();
    case "versorgungAnfordern":
      return dienst.versorgung(auftrag.ruf);
    case "funkplanAnfordern":
      return dienst.funkplan(auftrag.ruf);
    case "staerketafelAnfordern":
      return dienst.staerketafel();
    case "stabsuebersichtAnfordern":
      return dienst.stabsuebersicht();
    case "fachlageAnfordern":
      return dienst.fachlage();
    case "zugAnfordern":
      return dienst.zug(auftrag.ruf);
    case "spaltenAnfordern":
      return dienst.spalten();
    case "anforderungenAnfordern":
      return dienst.anforderungen(auftrag.ruf);
    case "fuestAnfordern":
      return dienst.fuest(auftrag.ruf);
    case "eingangskorbAnfordern":
      return dienst.eingangskorb(auftrag.ruf);
    case "fassungsvergleichAnfordern":
      return dienst.fassungsvergleich(auftrag.ruf);
    case "buendelEinlesen":
      return dienst.buendelEinlesen(auftrag.ruf.text, auftrag.ruf.abschnittId);
    case "buendelSchreiben":
      return dienst.buendelSchreiben();
    case "erfassungsboegenSchreiben":
      return dienst.erfassungsboegenSchreiben(auftrag.ruf.einheitIds);
    case "vokabelnKorrigieren":
      return dienst.vokabelnKorrigieren();
    case "baumAnfordern":
      return dienst.baum(auftrag.ruf);
    case "tabelleAnfordern":
      return dienst.tabelle(auftrag.ruf);
    case "untertabelleAnfordern":
      return dienst.untertabelle(auftrag.ruf);
    case "ausgabeHtml":
      return dienst.ausgabeHtml(auftrag.ausgabe, auftrag.organisation, auftrag.zeitraum);
    case "auswahlHtml":
      return dienst.auswahlHtml(auftrag.sicht);
    case "auswahlXlsx":
      return dienst.auswahlXlsx(auftrag.sicht);
    case "auswertungXlsx":
      return dienst.auswertungXlsx();
    case "oldenburgXlsx":
      return dienst.oldenburgXlsx();
    case "logFreiXlsx":
      return dienst.logFreiXlsx();
    case "htmlMonitorSchalten":
      return dienst.monitorSchalten(auftrag.ruf.an, {
        ...(auftrag.ruf.mitStatus === undefined ? {} : { mitStatus: auftrag.ruf.mitStatus }),
        ...(auftrag.ruf.organisation === undefined ? {} : { organisation: auftrag.ruf.organisation }),
      });
    case "ausgabeSchreiben":
      return { pfad: await dienst.ausgabeSchreiben(auftrag.dateiname, auftrag.bytes) };
    case "eebScan":
      return dienst.eebScan(auftrag.ruf.text);
    case "eebDatei":
      return dienst.eebDatei(auftrag.ruf.texte);
    case "eebUeberspringen":
      return dienst.eebUeberspringen();
    case "eebZuruecksetzen":
      return dienst.eebZuruecksetzen();
    case "eebUebernehmen":
      return dienst.eebUebernehmen(auftrag.ruf.abschnittId);
    case "eebAlleUebernehmen":
      return dienst.eebAlleUebernehmen(auftrag.ruf.abschnittId);
    case "eebAbbrechen":
      return dienst.eebAbbrechen();
    case "tagebuchAnfordern":
      return dienst.tagebuch(auftrag.ruf);
    case "nachrichtenAnfordern":
      return dienst.nachrichten(auftrag.ruf);
    case "nachrichtAnfordern":
      return dienst.nachricht(auftrag.ruf.nachrichtId);
    case "stellenSetzen":
      dienst.stellenSetzen(auftrag.stellen, auftrag.handzeichen);
      return null;
    case "nachrichtVordruckErzeugen":
      return dienst.nachrichtVordruck(auftrag.ruf.nachrichtId, auftrag.ruf.blatt);
    case "automatikdruckSetzen":
      dienst.automatikdruckSetzen(auftrag.einstellung);
      return null;
    case "sicherungSetzen":
      dienst.sicherung.setze(auftrag.einstellung, auftrag.reihe);
      return null;
    case "sicherungJetzt":
      return dienst.sicherung.jetzt();
    case "einsatzArchivieren":
      return dienst.archiviere(auftrag.zeitpunkt);
    case "akteErzeugen":
      return dienst.erzeugeAkte();
    case "stelleAbgeben":
      await dienst.stelleAbgeben();
      return null;
    case "schliesse":
      // Hier bewusst nicht behandelt: Der Worker-Einstieg faengt ihn ab, weil
      // er neben dem Dienst seinen Zeitgeber abraeumen muss.
      return null;
  }
}
