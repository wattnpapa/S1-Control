# Konzept S1-Ausbau: Züge, Statuszeit, Funkrufname, Auswertung, eigene Spalten, Sicherung

Stand: 2026-12-29 · Anlass: Anforderungsliste einer anderen THW-Führungsstelle,
abgeglichen mit v2. Verbindlich für die Umsetzung sind `AGENTS.md`,
`KONZEPT-EREIGNISSE.md` und dieses Dokument.

## 1. Umfang

| Paket | Inhalt |
|---|---|
| G | Fundament in `@s1/domaene`: Ereignisse, Zustand, Fold, Zählregel für alles Weitere |
| A | Zeitpunkt des Statuswechsels, „Status seit“, OV-Abwesenheit |
| B | Züge mit Teileinheiten in der Oberfläche, Zugvorlagen aus der StAN |
| C | Einheit aus dem Funkrufnamen oder einer Kurzbezeichnung anlegen |
| D | Filter und Gruppierung nach beliebigen Merkmalen, Detailansicht |
| E | Eigene Spalten im laufenden Einsatz |
| F | Automatische Sicherung und automatische Excel-Ausgabe |

Nicht enthalten: der QR-Scan per Kamera (offene Entscheidung D4 der
Abnahmeliste, braucht eine neue Abhängigkeit) und die S2-Übersicht mit
Schadenskonten (auch in der Anforderungsliste erst für später vorgesehen).

## 2. Statuszeit und Abwesenheit (A)

- `StatusGesetzt.ereignisZeit` gibt es seit dem Funkplan F3. Sie wird jetzt in
  der Oberfläche erfasst: vorbelegt mit jetzt, änderbar, als Eingabe auch die
  taktische Zeit (`Dtgfeld`). Unverändert „jetzt“ schreibt kein `ereignisZeit`.
- „Status seit“ ist abgeleitet: `status.fachlicheZeit ?? status.wanduhr`. Kein
  eigenes Feld. Die Reihenfolge der Statuswechsel bestimmt weiter die HLC; eine
  nachgetragene ältere Zeit macht einen Wechsel nicht unwirksam.
- `ZeitpunktGesetzt.feld` bekommt **`ovVerlassenAm`**: wann die Einheit ihren
  Standort verlassen hat. Die Dauer der Abwesenheit läuft von dort bis jetzt
  oder bis `rueckfuehrungAm`. Fehlt der Wert, steht ein Strich; geraten wird
  nicht aus `eingetroffenAm`.

## 3. Züge mit Teileinheiten (G, B)

Eine Einheit kann einer anderen angehören. Die Zugehörigkeit ist von der
Unterstellung unabhängig: Teileinheiten dürfen in anderen Abschnitten stehen
und einen anderen Status haben als ihr Zug.

**Felder** (beide über `EinheitStammdatenGeaendert`, beide auch in
`zEinheitAnlage` optional):

- `uebergeordneteEinheitId`: Id oder `null`.
- `staerkeQuelle`: `EIGEN` oder `TEILE`, oder `null` für die Vorgabe.

**Abgeleitet im Fold:**

- `wirksameUebergeordneteId`: fehlt, wenn die übergeordnete Einheit unbekannt,
  entfernt oder aufgegangen ist, oder wenn die Kette einen Zyklus bildet. Der
  Zyklus wird deterministisch und reihenfolgeunabhängig aufgelöst wie beim
  Abschnittsbaum (die Kante mit der größten HLC fällt) und als Hinweis gemeldet.
- `teileinheitIds`: die wirksamen direkten Kinder, entfernte und aufgegangene
  zählen nicht, deterministisch sortiert.
- `gemeldeteStaerke`: die geklemmte Stärke der Einheit selbst, also der
  bisherige Wert von `wirksameStaerke`.
- `wirksameStaerkeQuelle`: der gesetzte Wert; ohne gesetzten Wert `EIGEN`, wenn
  `gemeldeteStaerke` zusammen größer null ist, sonst `TEILE`. Nur bei Einheiten
  mit Teileinheiten von Bedeutung.
- `staerkeZaehlt`: siehe Zählregel.

**Zählregel: Jeder Kopf zählt genau einmal.**

- Eine Einheit ohne Teileinheiten zählt mit ihrer Stärke.
- Bei `TEILE` zählen die Teileinheiten, der Zug selbst mit null.
- Bei `EIGEN` zählt der Zug, alle Nachfahren mit null.
- Bei mehreren Ebenen gilt: Eine Einheit zählt, wenn kein Vorfahr `EIGEN` ist
  und sie selbst keine Teileinheiten hat oder `EIGEN` ist.

`wirksameStaerke` ist für nicht zählende Einheiten null je Rolle. Damit bleiben
alle vorhandenen Summen ohne Sonderfall richtig. `wirksameStaerkeRechnerisch`
(Bilanzgröße P4) ändert sich nicht. Wer die gemeldete Zahl einer Einheit
**anzeigt** oder beim Aufteilen und Zusammenführen als gesehenen Wert
schreibt, nimmt `gemeldeteStaerke`. Logistikzahlen, Übernachtung, Kosten und
Verpflegung einer nicht zählenden Einheit sind null, sonst äßen dieselben Köpfe
zweimal. Fahrzeuge und Geräte zählen immer, sie hängen an genau einer Einheit.
Die **Anzahl** der Einheiten zählt weiter jede Einheit.

Zählt ein Zug mit `EIGEN`, zählt er dort und in dem Status, wo er selbst
steht. Weicht die Summe der Teileinheiten von der Zugstärke ab, zeigt die
Oberfläche beide Zahlen und bietet den Wechsel an; sie wechselt nicht von
selbst.

**Anzeige:** Nicht zählende Stärken stehen in Klammern, mit Tooltip. In der
gegliederten Tabelle stehen Teileinheiten eingerückt unter ihrem Zug, wenn
beide im selben Abschnitt stehen; sonst stehen sie in ihrem Abschnitt und
nennen den Zug.

**Bedienung:** „Zugehörigkeit …“ für markierte Einheiten (Zug wählen, neuen Zug
bilden, lösen). Verschieben und „Status …“ bieten an einem Zug „Teileinheiten
mitnehmen“ an, vorbelegt mit ja. Zugvorlagen (TZ-N, TZ-R, TZ-SB, FZ FK (A/B),
FZ Log und die KatS-Züge) legen Zug und Teileinheiten in einem Zug an; die
Teileinheiten sind einzeln abwählbar, die Herkunft wird einmal eingegeben.

## 4. Vorlagen und Funkrufname (B, C)

Quelle ist allein `vendor/bos-vokabulare` (StAN-Personal und -Fahrzeuge
01.07.2026, Funkrufnamenregelung). Fremde Datensätze werden nicht übernommen.
Die alte PDF-Extraktion in `vorlagen/thw.ts` ist nachweislich falsch, etwa
bei der B (0/2/10 ist die B (ASH), richtig ist 0/2/7) und beim Log-MW, und trägt
Textreste. Sie wird durch aus dem Vokabular erzeugte Vorlagen ersetzt.
Vorhandene `vorlageId` in Akten müssen auflösbar bleiben.

Ein Eingabefeld „Schnellanlage“ versteht:

- Funkrufnamen: `Heros Musterstadt 21/10`, `Musterstadt 21/10`. Die erste Zahl
  liefert die Teileinheit, die zweite Fahrzeug oder Funktion.
- Kurzbezeichnungen: `ZTr TZ OV Musterstadt`, `THW FGr N Musterstadt`.

Das Ergebnis ist ein **Vorschlag** in der Anlegemaske (Vorlage, Herkunft,
Funkrufname), nie eine Anlage ohne Bestätigung. Nicht erkannte Teile werden
genannt. Mehrdeutiges (LKW 41/42, zweiter TZ) bleibt änderbar.

## 5. Eigene Spalten (G, E)

Neue Entität `spalte`, gültig für den Einsatz und damit für alle Arbeitsplätze.

| Ereignis | Form | Nutzlast |
|---|---|---|
| `SpalteAngelegt` | b | `spalteId`, `name`, `art` (`TEXT`, `ZAHL`, `JANEIN`, `ZEITPUNKT`), `reihenfolge` |
| `SpalteGeaendert` | a | `spalteId`, `feld` (`name`, `reihenfolge`) |
| `SpalteEntfernt` / `SpalteWiederhergestellt` | a | `spalteId`; Entfernen blendet aus und löscht keine Werte |
| `SpaltenwertGesetzt` | a | `einheitId`, `spalteId`; `neu` ist der Wert oder `null` |

Die Art ist nach der Anlage fest. Werte stehen an der Einheit unter
`spaltenwerte/<spalteId>`, LWW je Spalte. Ein Wert, dessen Typ nicht zur Art
passt, wird mit Hinweis gezeigt und hält den Fold nicht an. Eigene Spalten
erscheinen als eigene Spaltengruppe, sind filterbar und gruppierbar, Zahlen
werden summiert, und Einheitenliste und Auswertung geben sie mit aus.

## 6. Filter, Gruppierung, Detailansicht (D)

Alles Projektion, kein neues Ereignis. Filter und Gruppierung sind Sache des
Fensters und nicht der Akte.

- **Filter** als Liste von Bedingungen, alle müssen zutreffen: Abschnitt,
  Organisation, Herkunft (OV), Einheitstyp, Ebene, Status, Schicht,
  Qualifikation oder Funktion oder Fahrerlaubnis, Fahrzeugtyp, Zug, eigene
  Spalten.
- **Treffer** nennen Einheiten, Ist-Stärke und bei Qualifikation und Fahrzeug
  die Zahl der passenden Personen oder Fahrzeuge („3 AGT in 2 Einheiten“).
  Personen in Einheiten, die nicht vor Ort sind, stehen getrennt.
- Qualifikationen gibt es nur, wo Personen erfasst sind. Die Ansicht nennt
  deshalb, wie viele Einheiten keine Personen führen und in der Zahl fehlen.
- **Gruppierung** nach Bereich (wie bisher), Herkunft, Einheitstyp, Status,
  Organisation, Zug, hinterer Funkrufnummer oder eigener Spalte, mit
  Zwischensumme nach derselben Zählregel.
- **Detailansicht**: seitlich einblendbar, folgt der gewählten Zeile, mit
  Stammdaten, Zug und Teileinheiten, Fahrzeugen, Personen, Aufträgen, Zeiten,
  eigenen Spalten und den letzten Tagebuchzeilen der Einheit.

## 7. Sicherung und Excel (F)

Einstellung des Arbeitsplatzes, nicht des Einsatzes; Vorgabe aus.

- **Sicherung:** alle N Minuten (5 bis 240), Ziel ein frei gewählter Ordner.
  Inhalt ist die Einsatzakte, die „Einsatzakte erzeugen“ schreibt. Geschrieben
  wird nur nach Änderungen, erst unter vorläufigem Namen, dann umbenannt.
  Aufbewahrt werden die jüngsten K (Vorgabe 24); gelöscht werden nur eigene
  Dateien dieses Einsatzes, erkannt am vollständigen Namensmuster.
- **Excel:** auf Wunsch im selben Takt die Einheitenliste als XLSX.
- Ein Fehler (Ziel voll, Stick gezogen) steht in Statuszeile und Diagnose, er
  hält weder Eingaben noch den Abgleich an.
- In der Web-Schale gibt der Dienst Ziel und Takt über Umgebungsvariablen vor.

## 8. Fold-Fassung und Verträglichkeit

Alle Zustandsänderungen kommen mit dem Fundament in **einer** neuen
`FOLD_VERSION`. Neue Felder sind additiv: Eine alte Akte faltet zu denselben
Zahlen wie vorher, das hält ein Test fest. Ältere Programmfassungen am selben
Einsatz kennen Züge nicht und zählen sie doppelt; deshalb gehören alle
Arbeitsplätze einer Führungsstelle vor dem Einsatz auf denselben Stand
(`BETRIEB.md`).
