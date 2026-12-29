# Betrieb von S1-Control

Wer diese Seite braucht, richtet einen Share ein, verteilt ein Programmpaket
oder steht vor einem NAS, das nicht mehr antwortet. Sie beschreibt, was M7
gebaut hat, und sie sagt bei jedem Schritt, worauf er sich stützt.

Die Anwendung ist für Windows gebaut (Entscheidung 24). macOS läuft für die
Entwicklung, Linux nur in der CI; die Pfade unten sind deshalb Windows-Pfade.

## Der Share

### Was er ist

Eine gewöhnliche SMB-Freigabe. Kein Dienst, keine Datenbank, kein Serverdienst
auf dem NAS. Die Anwendung schreibt in Dateien und liest Dateien — das ist die
gesamte Kopplung zwischen zwei Arbeitsplätzen.

Der Grund steht in KONZEPT-SPEICHER.md §1.3: **Ein Schreiber je Datei.** Kein
Arbeitsplatz verändert je eine Datei, die ein anderer geschrieben hat. Damit
trifft keine der bekannten SMB-Schwächen den Schreibpfad — Byte-Range-Locks,
Oplock-Breaks, die Metadaten-Caches des Windows-Redirectors treffen
ausschließlich Modelle, in denen mehrere Rechner dieselbe Datei schreiben.

### Einrichten

1. Auf dem NAS eine Freigabe anlegen, etwa `\\nas\einsatz`.
2. Darin **keinen** Ordner von Hand anlegen. Die Anwendung legt beim ersten
   Einsatz `S1-Control\einsaetze\` selbst an.
3. In der Anwendung auf der Einsatzauswahl unter „Dieser Arbeitsplatz“ den
   Pfad der Freigabe eintragen und einen Anzeigenamen setzen. Beim ersten
   Start sind diese Einstellungen offen; danach stehen sie als eine Zeile
   unter der Liste der Einsätze und gehen mit „Ändern“ auf. Unter jedem Feld
   steht ein Satz, was es bewirkt. Der Anzeigename steht später in der
   Statuszeile der anderen Arbeitsplätze; „Zugtrupp“ ist nützlicher als „PC-3“.
   Je Arbeitsplatz ein **Profil** wählen: Führungsstelle (S1, Vorgabe),
   Fernmeldezentrale, Versorgung (S4) oder Alle Blätter. Es bestimmt nur,
   welche Reiter im Kopfband stehen; die übrigen Blätter stehen unter „Mehr“.
   Profil, Betriebsart und Erscheinungsbild liegen in der
   Einstellungsdatei des Geräts (in der Web-Schale je Browser), nicht in der
   Akte.
4. Den ersten Einsatz legt **ein** Arbeitsplatz mit „Neuer Einsatz …“ an. Die
   Maske nimmt Name, Datum und die Stammdaten (Führungsstelle, übergeordnete
   Führungsstelle, Ort, Beginn, Art, Schichtmodell) in einem Schritt; die
   beiden freien Felder (übergeordnete Führungsstelle, Ort) schreibt sie
   gleich nach der Anlage als Stammdatenänderung. Alle anderen öffnen den
   Einsatz danach aus der Liste.

Der Ordner unter der Freigabe sieht danach so aus (KONZEPT-SPEICHER.md §1.4):

```
<share>\S1-Control\
  einsaetze\<datum>_<name>_<kurzid>\
    einsatz.json          unveränderlich, der Anker des Einsatzes
    ereignisse\           je Arbeitsplatz eine Datei je Segment
    schnappschuesse\      Beschleuniger, jederzeit verwerfbar
    praesenz\             wer gerade da ist
    anhaenge\
    ausgaben\             erzeugte Ausdrucke, HTML-Monitor
  programm\               Update-Ablage
  stammdaten\
```

### Ordnerrechte

Jeder Arbeitsplatz braucht auf `S1-Control\` **Lesen und Schreiben**, und zwar
rekursiv. Weniger geht nicht, mehr ist nicht nötig:

* **Lesen** überall, weil jeder Arbeitsplatz die Dateien aller anderen liest.
  Das ist das Verfahren und keine Bequemlichkeit: Der Zustand entsteht bei
  jedem aus der Summe aller Ereignisse (§1.3, Satz 3).
* **Schreiben und Anlegen** überall, weil ein Arbeitsplatz neue Segmente und
  Präsenzdateien anlegt und an seine eigenen anhängt.
* **Löschen** braucht niemand. Es schadet nicht, wenn das Recht besteht; wer
  es entzieht, verhindert genau den einen Griff, der Daten kostet.

Ein Konto je Arbeitsplatz ist gut, ein gemeinsames Konto genügt. Die Anwendung
unterscheidet Arbeitsplätze an ihrer eigenen Kennung (§4.1) und nicht am
Windows-Konto.

**Was nicht funktioniert:** Ein Share, der nur einem Rechner Schreibrecht gibt
und den anderen Lesen. Die anderen könnten dann nichts erfassen — sie sind
keine Betrachter, sondern gleichberechtigte Schreiber.

**Offline-Dateien abschalten.** Die Windows-Funktion „Immer offline verfügbar“
legt eine zweite Kopie an, die zeitversetzt zurückgeschrieben wird. Das
verletzt „ein Schreiber je Datei“ von außen.

## Ein Programmpaket verteilen

Der Verteilweg ist der Share (Entscheidung 7; ein LAN-Peer-Update ist
gestrichen). Ein Paket wird angeboten, nie eingespielt: Die Anwendung zeigt,
dass etwas bereitliegt und wo. Auslösen tut ein Mensch.

### Der Weg über den Knopf

Der bequeme Weg, und der vorgesehene: An **einem** Rechner der
Führungsstelle steht unter dem Lagebild der Knopf **„Neues Paket für die
Führungsstelle holen“**. Er lädt Manifest und Paket aus der Veröffentlichung,
prüft Schlüssel, Signatur, Plattform, Fassung und Hash — und legt beides in
`programm\`. Die anderen Arbeitsplätze bekommen es danach angeboten, ohne
selbst etwas aus dem Netz zu holen.

Zwei Dinge dazu, beide wichtig:

* **Nicht während einer laufenden Lage.** Der Download geht über dieselbe
  Leitung wie der Share, dauert bei neunzig Megabyte mehrere Minuten und kann
  die Übertragung der Einträge verzögern. Ist ein Einsatz geöffnet, warnt die
  Anwendung und verlangt eine zweite Bestätigung. Der richtige Zeitpunkt ist
  vor dem Einsatz.
* **Es wird geholt, nicht installiert.** Auch nach dem Knopfdruck ersetzt sich
  nichts von selbst. Danach liegt eine Datei auf dem Share, und ein Mensch
  startet sie.

Kommt eine der Prüfungen nicht durch, wird **nichts** geschrieben, und die
Anwendung nennt den Grund. Ein Paket, das erst auf dem Share auffiele, hätte
man den anderen Arbeitsplätzen bereits hingelegt.

Der Knopf ist der einzige Ruf, den diese Anwendung nach draußen tut, und er
geschieht nur auf Druck. Es gibt keinen Auto-Updater, keine Hintergrundabfrage
und keine Telemetrie.

### Einmalig: das Schlüsselpaar

Bevor überhaupt etwas verteilt werden kann, braucht die Führungsstelle **ein**
Schlüsselpaar. Es wird einmal erzeugt und danach nie wieder: Ein zweites
erklärt jedes bereits veröffentlichte Manifest für ungültig, weil die
Arbeitsplätze mit der alten Fassung es als fremden Schlüssel ablehnen.

```
s1 paket schluessel
```

Das Kommando legt den privaten Teil in `verteilschluessel.privat` — mit
Rechten für den Eigentümer allein — und schreibt auf den Bildschirm nur den
öffentlichen, als fertige Zeile für den Quelltext:

```
export const VERTRAUTER_SCHLUESSEL = "…64 Hexzeichen…";
```

Diese Zeile ersetzt die gleichnamige in
`apps/desktop/src/main/verteilschluessel.ts`. Danach neu bauen und
ausliefern: **Erst eine Fassung, die diesen Schlüssel kennt, nimmt damit
signierte Pakete an.** Solange dort nichts steht, wird nichts angeboten und
nichts geholt, und die Anwendung sagt warum.

Der private Teil gehört in den Tresor der Führungsstelle und in kein
Repository. Wer ihn verliert, kann keine Pakete mehr veröffentlichen; wer ihn
findet, kann es. Unter Windows setzt das Kommando keine Dateirechte — dort
schützt die Datei, wer sie wohin legt.

### Ein Paket signieren

```
s1 paket signiere S1-Control-2.1.0-win-x64.exe \
   --schluessel verteilschluessel.privat \
   --version 2.1.0 \
   --hinweis "Was sich geändert hat"
```

Das Kommando bildet Größe und SHA-256, setzt die Plattform aus der Endung
(überschreibbar mit `--plattform`) und schreibt `manifest.json` neben das
Paket. Die Fassung wird **nicht** geraten: An ihr hängt der Vergleich, der
entscheidet, ob ein Update angeboten wird.

Paket und Manifest gehören ab jetzt zusammen. Die Datei allein wird abgelehnt.

### Der Weg von Hand

Wenn die Führungsstelle kein Internet hat oder das Paket aus einer anderen
Quelle kommt:

1. Das Paket bauen (`npm run build:paket`) oder aus den CI-Artefakten holen.
2. Ein Manifest signieren, mit `s1 paket signiere` wie oben.
3. Datei **und** Manifest zusammen in `<share>\S1-Control\programm\` legen.
   Nie die Datei allein: Die Prüfung vergleicht den Hash und lehnt sonst ab.

### Was eine Veröffentlichung tragen muss

Damit der Knopf sie benutzen kann, braucht eine Veröffentlichung zwei Anhänge:

* `manifest.json` — signiert, wie oben.
* die Paketdatei, **genau unter dem Namen**, den das Manifest in `datei`
  nennt.

Entwürfe und Vorabfassungen werden übergangen: Wer eine Vorabfassung an eine
Führungsstelle geben will, gibt sie ausdrücklich und nicht dadurch, dass
jemand auf einen Knopf drückt.

Solange kein Schlüssel hinterlegt ist, wird nichts angeboten und nichts
geholt, und die Anwendung sagt warum. Das ist die sichere Vorbelegung — ein
Platzhalter, der alles annähme, sähe aus wie eine Prüfung und wäre keine.

### Alle Arbeitsplätze auf denselben Stand

Vor dem Einsatz gehören alle Arbeitsplätze einer Führungsstelle auf dieselbe
Programmfassung. Eine ältere Fassung öffnet die Akte weiter, kennt aber keine
Züge mit Teileinheiten: Sie zählt den Zug **und** seine Teileinheiten und
zeigt eine zu hohe Stärke, ohne dass dort etwas falsch aussieht. Eigene
Spalten und „OV verlassen“ zeigt sie nicht an; verloren geht nichts.

## Die Web-Schale im Container

Für Rechner, auf denen sich S1-Control nicht starten lässt (fremde Geräte,
AppLocker, Konten ohne Ausführungsrecht), läuft dieselbe Anwendung im Browser
(ADR-005). Ein Container auf einem Rechner der Führungsstelle oder auf dem NAS
hängt den Share ein und liefert die Oberfläche unter `http://<rechner>:8080`
aus. Der Desktop-Betrieb bleibt daneben unverändert: **Jeder Browser ist ein
weiterer Arbeitsplatz** mit eigener Kennung, eigenem Spiegel und eigenem
Undo — auf dem Share nicht von einem Windows-Rechner zu unterscheiden.

Einrichten, auf einem Rechner mit Docker:

```
git clone … S1-Control && cd S1-Control
git submodule update --init --recursive
docker compose up -d --build
```

Die `docker-compose.yml` erwartet den Share als Bind-Mount (`/mnt/s1-share`
auf dem Host, per fstab oder systemd eingehängt) oder — auskommentiert — als
cifs-Volume mit den Zugangsdaten aus `.env` (Vorlage `.env.beispiel`). Der
Container läuft als Benutzer `node` (uid 1000); `uid=`/`gid=` des Mounts
müssen dazu passen, sonst meldet die Statuszeile „kein Schreibrecht“ (§8.4).
Profile, Spiegel und Protokoll der Web-Arbeitsplätze liegen im Volume
`s1-daten`; es zu löschen kostet nur die Kennungen, nicht die Akte.

Was der Bediener wissen muss:

* **Der Anzeigename ist der Akteur.** Ein Browser hat kein Benutzerkonto; was
  in den Einstellungen als Anzeigename steht, steht im Einsatztagebuch.
* **Der Arbeitsplatz hängt am Browser.** Cookies löschen oder ein anderer
  Browser heißt: ein neuer Arbeitsplatz mit neuer Kennung. Der alte bleibt
  auf dem Share als das, was er war.
* **Der Lagemonitor** (früher „Stärke-Monitor“) ist dieselbe Adresse mit
  `#monitor`. Das Bildschirm-Symbol im Kopfband links neben „⋯“ öffnet sie
  in einem neuen Fenster, das sich auf das Anzeigegerät ziehen lässt; auf einem Fernseher
  mit Browser wird die Adresse direkt eingegeben. Blockiert der Browser das
  Fenster, Pop-ups für die Seite erlauben.
* **PDF-Ausgaben** entstehen auf dem Server mit Chromium ohne Fenster, aus
  derselben Seite wie in der Desktop-App. Das Bild aus dem `Dockerfile`
  bringt Chromium mit (`S1_CHROMIUM=/usr/bin/chromium`). Läuft der Dienst
  ohne Container, sucht er `chromium`, `chromium-browser` oder
  `google-chrome` im `PATH`, oder `S1_CHROMIUM` nennt den Pfad. Findet er
  keins, steht beim Start im Protokoll „Kein Chromium gefunden“, und PDF
  geht nur als HTML mit „Drucken“.
* **Die automatische Sicherung** stellt der Dienst ein, nicht der Browser:
  `S1_SICHERUNG_ZIEL` und die Variablen daneben, siehe „Die automatische
  Sicherung“. In „Dieser Arbeitsplatz“ steht sie nur zum Lesen.
* **Was fehlt:** die Kamera, und das Programmpaket wird nicht über den
  Share eingespielt — ein Container wird durch ein neues Bild aktualisiert.
* **Keine Anmeldung im Netz der Führungsstelle.** Wer den Dienst dort
  erreicht, arbeitet mit — wie auf dem Share jeder schreibt, der das
  Verzeichnis sieht. In dieser Form gehört der Dienst in das Netz der
  Führungsstelle und nirgendwo sonst hin; für das Internet siehe
  „Bereitstellung im Internet mit Anmeldung“.

Beim Stoppen (`docker compose stop`) schließt der Dienst alle Arbeitsplätze
geordnet; der Upload-Stand wird fortgeschrieben, die Präsenz bleibt liegen und
altert sichtbar (§6.4).

## Verbindungsausfall in der Web-Schale

Fällt die Verbindung zwischen Browser und Dienst aus, **gibt es kein
Offline-Schreiben** (ADR-007): keine Warteschlange, keine Entwürfe für später.
Das ist Absicht — nachträglich geschriebene Eingaben träfen auf einen Stand, den
andere Arbeitsplätze inzwischen geändert haben, und Datenintegrität geht vor
Funktionsumfang. Stattdessen:

- Statuszeile und ein fester Hinweis zeigen nach 10 s „Keine Verbindung zum
  Dienst seit …" (gelb, ab 1 min rot) und nennen die Folge: Anzeige veraltet,
  Eingaben werden nicht gespeichert.
- Schreibaktionen sind gesperrt; Eingaben in offenen Formularen bleiben stehen.
- Bleibt nur die Antwort aus, steht „Unklar, ob gespeichert – bitte Liste
  prüfen." Eine Wiederholung derselben Eingabe legt nichts doppelt an (der Dienst
  erkennt sie an der Anfrage-ID).
- Nach der Wiederverbindung werden Stand und Ansichten automatisch neu geladen,
  die Fehlermeldungen verschwinden.
- Das Neuladen ohne Dienst zeigt eine Seite „Dienst nicht erreichbar – es wird
  neu verbunden" und lädt selbst nach. Das gelingt nur über https oder
  `localhost` (Service Worker); im reinen http-Netz zeigt der Browser seine
  eigene Fehlerseite.
- Ohne Dienst arbeiten: Meldeblock (Papier) oder die Desktop-Schale am Share.

## Bereitstellung im Internet mit Anmeldung

Dieselbe Web-Schale kann zentral auf einem Server im Internet laufen (ADR-006).
Dann steht vor der Anwendung **ein gemeinsamer Zugang** (Anmeldename und
Passwort für alle), und vor dem Dienst ein Reverse-Proxy (Caddy), der das
TLS-Zertifikat selbst holt. Auf dem Server gibt es kein NAS: Ein Docker-Volume
ist der Share. Desktop-Arbeitsplätze nehmen an diesem Betrieb nicht teil.

Voraussetzungen: ein Server mit Docker, ein DNS-Name, der auf ihn zeigt, und
die Ports 80 und 443 offen. Einrichten:

```
git clone … S1-Control && cd S1-Control
git submodule update --init --recursive
cp .env.beispiel .env
#   S1_DOMAIN=s1.beispiel.de
#   S1_WEB_ANMELDENAME=fuest
#   S1_WEB_PASSWORT=<mindestens 12 Zeichen; mit `$` in '…' setzen>
#   S1_WEB_SITZUNG_H=12
docker compose -f docker-compose.internet.yml up -d --build
docker compose -f docker-compose.internet.yml logs s1-web   # „Zugang mit Anmeldung“
```

Danach ist die Anwendung unter `https://<S1_DOMAIN>` erreichbar. Fehlt der
Anmeldename, ist das Passwort kürzer als 12 Zeichen oder steht in
`S1_WEB_ZUGANG` etwas anderes als `offen` oder `anmeldung`, startet der Dienst
nicht und sagt im Protokoll, warum. Das Passwort steht nie im Protokoll.

**Zugang ändern** (etwa wenn jemand ausscheidet): `S1_WEB_PASSWORT` in `.env`
ändern und `docker compose -f docker-compose.internet.yml up -d` — der Dienst
startet mit dem neuen Passwort. Wer schon angemeldet ist, bleibt es bis zum
Ablauf seiner Sitzung. Sofort hinaus sind alle, wenn bei angehaltenem Dienst
`sitzungen.json` im Daten-Volume gelöscht wird:

```
docker compose -f docker-compose.internet.yml stop s1-web
docker compose -f docker-compose.internet.yml run --rm --no-deps s1-web rm -f /daten/sitzungen.json
docker compose -f docker-compose.internet.yml up -d
```

Was der Bediener sieht:

* **Beim ersten Öffnen die Anmeldeseite** — „Anmeldename“, „Passwort“,
  „Anmelden“. Sie funktioniert ohne JavaScript. Bei falscher Angabe steht dort
  nur „Anmeldename oder Passwort falsch“, ohne zu sagen, was falsch war.
* **Nach fünf Fehlversuchen in 15 Minuten** von derselben Adresse wird die
  Anmeldung für den Rest der 15 Minuten abgewiesen, auch mit richtigem
  Passwort; die Seite nennt die Wartezeit. Fehlversuche stehen mit Anmeldename
  und IP-Adresse im Protokoll.
* **Danach die gewohnte Anwendung**, im Fenstermenü „⋯“ zusätzlich „Abmelden“. Der
  Anzeigename in den Einstellungen bleibt der Akteur im Einsatztagebuch — der
  gemeinsame Anmeldename sagt nichts über die Person und steht in keinem
  Ereignis. Jeder Browser bleibt ein eigener Arbeitsplatz wie im Netz der
  Führungsstelle.
* **Sitzungen** gelten `S1_WEB_SITZUNG_H` Stunden (Vorgabe 12) ab der letzten
  Nutzung und überleben einen Neustart des Dienstes. Läuft eine ab, springt das
  Fenster beim nächsten Ruf auf die Anmeldeseite; nach dem Anmelden geht es mit
  demselben Arbeitsplatz weiter.

Was die Anmeldung **nicht** schützt:

* **Die Volumes.** Wer auf dem Server das Share-Volume (`s1-share`) oder das
  Daten-Volume (`s1-daten`) lesen kann, liest alles — Einsätze, Spiegel,
  Protokoll. Sicherungen dieser Volumes sind wie die Einsatzakte selbst zu
  behandeln.
* **Die Personen.** Alle teilen ein Passwort; es gibt keine Rollen und keine
  Rechte (Entscheidung 9). Wer angemeldet ist, kann alles, was jeder
  Arbeitsplatz kann.
* **Den Server selbst.** Updates des Betriebssystems und von Docker, eine
  Firewall, die nur 80/443 (und SSH) öffnet, und die Sicherung der Volumes
  liegen beim Betreiber des Servers.

Technisches: Der Dienst `s1-web` lauscht nur im Compose-Netz;
`S1_WEB_HINTER_PROXY=1` lässt ihn Absender und HTTPS aus den
`X-Forwarded-*`-Köpfen von Caddy lesen, dann trägt das Sitzungscookie
`Secure`. Ohne dieses Kennzeichen (oder `S1_WEB_SICHER=1`) warnt der Dienst
beim Start, dass Passwort und Sitzung unverschlüsselt reisen. Der Healthcheck
(`/gesundheit`) braucht keine Anmeldung.

### Plesk-Server

Auf einem Server mit Plesk belegt dessen nginx die Ports 80 und 443; Caddy
hat dort keinen Platz. Dafür gibt es `docker-compose.plesk.yml`: derselbe
Dienst mit Anmeldung, aber ohne Caddy, lauschend nur auf
`127.0.0.1:<S1_PLESK_PORT>` (Vorgabe 8085). Das Zertifikat holt Plesk, und
die Domain leitet an den Dienst weiter.

Auf dem Server als `root`, das Skript erledigt Holen, `.env`, Bauen, Starten
und die Prüfung von `/gesundheit`:

```
curl -fsSL https://raw.githubusercontent.com/wattnpapa/S1-Control/main/deploy/plesk/deploy.sh -o deploy.sh
bash deploy.sh            # legt /opt/s1-control/.env an und hält an
vi /opt/s1-control/.env   # S1_WEB_ANMELDENAME, S1_WEB_PASSWORT
bash deploy.sh            # baut und startet
```

`S1_ZIEL` (Vorgabe `/opt/s1-control`) und `S1_ZWEIG` (Vorgabe `main`)
lassen sich als Umgebungsvariablen vorgeben. Ein erneuter
Lauf aktualisiert Quelle und Bild.

Danach einmalig in Plesk, Websites & Domains:

1. Die Domain (z. B. `s1control.thw-fk-oldenburg.de`) anlegen; der DNS-Name
   muss auf den Server zeigen. Unter „SSL/TLS-Zertifikate“ mit SSL It! ein
   Let's-Encrypt-Zertifikat holen und „Permanente SEO-sichere 301-Umleitung
   von HTTP zu HTTPS“ einschalten.
2. „Apache & nginx Settings“: „Proxy mode“ bleibt an, „Smart static files
   processing“ aus; in „Additional nginx directives“ den Inhalt von
   `deploy/plesk/nginx-direktiven.conf` eintragen (Port wie `S1_PLESK_PORT`).
   Die Direktiven schalten für `/mitteilungen` die Pufferung ab — ohne das
   kämen die Server-Sent Events erst mit Verzögerung an.
3. `https://<Domain>` öffnen; die Anmeldeseite erscheint.

Aktualisieren: `bash deploy.sh` erneut; Zugang ändern und Sitzungen beenden
wie oben, nur mit `-f docker-compose.plesk.yml`. Das Protokoll des Dienstes:
`docker compose -f /opt/s1-control/docker-compose.plesk.yml logs -f s1-web`.

#### Automatisch bei Push auf `main`

Der Workflow `.github/workflows/deploy-plesk.yml` startet nach jedem Push auf
`main` (und von Hand über „Run workflow“) per SSH `deploy/plesk/deploy.sh` auf
dem Server. Voraussetzung ist der einmalige manuelle Lauf von oben, denn die
`.env` kann GitHub nicht ausfüllen. Einrichtung:

1. Schlüsselpaar nur für diesen Zweck erzeugen, auf dem eigenen Rechner:
   `ssh-keygen -t ed25519 -N "" -C "github-actions s1-control" -f s1-deploy`.
2. Den öffentlichen Schlüssel auf dem Server in `/root/.ssh/authorized_keys`
   eintragen, am besten gebunden an ein erzwungenes Kommando. So kann der
   Schlüssel nichts anderes als das Deploy-Skript starten; der Workflow
   funktioniert aber auch ohne `command=`, er schickt den Aufruf selbst mit:

   ```
   command="S1_ZWEIG=main bash /opt/s1-control/deploy/plesk/deploy.sh",no-port-forwarding,no-agent-forwarding,no-X11-forwarding,no-pty ssh-ed25519 AAAA… github-actions s1-control
   ```

   `PermitRootLogin` in `/etc/ssh/sshd_config` muss `yes` oder
   `prohibit-password` sein. Statt `root` geht auch ein Benutzer in der
   Gruppe `docker` mit Schreibrecht auf `/opt/s1-control`.
3. Host-Schlüssel des Servers holen: `ssh-keyscan -p 22 <Host>`.
4. In GitHub unter Settings → Secrets and variables → Actions die
   Repository-Secrets eintragen: `PLESK_HOST`, `PLESK_USER`,
   `PLESK_SSH_KEY` (Inhalt der privaten Datei `s1-deploy`),
   `PLESK_KNOWN_HOSTS` (Ausgabe von `ssh-keyscan`), optional
   `PLESK_SSH_PORT`.

GitHub-Runner kommen von wechselnden IP-Adressen; die Plesk-Firewall und
fail2ban müssen SSH per Schlüssel von außen zulassen. Der Workflow läuft
unabhängig von `build-main.yml`, also auch wenn dessen Tests rot sind.
Zwei Deploys laufen nie gleichzeitig, der zweite wartet. Schlägt das Skript
fehl (etwa `/gesundheit` antwortet nicht), ist der Lauf rot und das Protokoll
des Skripts steht im Actions-Log.

## Notverfahren bei NAS-Ausfall

**Der Ausfall ist der Normalpfad, nicht der Fehlerpfad** (§1.3, Satz 2). Jedes
Ereignis wird zuerst lokal geschrieben und mit `fsync` dauerhaft gemacht; die
Spiegelung auf den Share ist ein wiederholbarer Append ab einem gemerkten
Offset. Es gibt deshalb keinen Handgriff, der beim Ausfall nötig wäre.

**Kurzer Ausfall (Minuten).** Weiterarbeiten. Die Statuszeile zeigt „Share
nicht erreichbar“ und die Zahl der noch nicht übertragenen Bytes. Kommt die
Freigabe zurück, gleicht sich alles selbst ab.

**Langer Ausfall (Stunden).** Weiterarbeiten, aber auf **einem** Rechner. Die
anderen erfassen sonst Dinge, die erst beim Zusammenführen sichtbar werden;
fachlich ist das kein Datenverlust — der Fold führt sie zusammen —, aber
niemand hat währenddessen ein vollständiges Bild. Wer eine Ausgabe braucht,
erzeugt sie auf dem führenden Rechner.

**NAS kommt nicht wieder.** Einen zweiten Share einrichten (auch ein
freigegebener Ordner auf einem der Arbeitsplätze genügt) und auf der
Einsatzauswahl unter „Dieser Arbeitsplatz“ → „Ändern“ eintragen. Die lokalen Spiegel werden auf den neuen Share
hochgespielt; die Einsatzakte ist danach dort vollständig.

**Was in keinem dieser Fälle geschieht:** Dateien im Einsatzordner löschen
oder von Hand bearbeiten. Der lokale Spiegel im Benutzerprofil darf gelöscht
werden — er wird neu aufgebaut. Der Share nicht.

## Die Einsatzakte auf USB übergeben

Zum Nachbereiten, zur Übergabe an die nächste Schicht oder als Sicherung
außerhalb des NAS. Das Archiv enthält Ereignisse, Schnappschüsse, Anhänge und
Ausgaben; die Präsenzdateien bleiben draußen, weil sie nur beschreiben, wer
gerade da war (§6.4).

Aus der Oberfläche: Blatt **Ausgaben**, „Einsatz abschließen“ → „Einsatzakte
erzeugen“. Das ZIP liegt dann im Einsatzordner auf dem Share
(`<einsatzId>_akte_<JJJJ-MM-TT_HHMM>.zip`, neben `einsatz.json` und nicht in
`ausgaben\`, damit keine Akte die vorige mitnimmt). Es entsteht mit demselben
Kern wie bei der Kommandozeile und lässt sich genauso prüfen:

```
s1 akte exportiere <einsatzordner> --ziel E:\uebergabe\einsatz.zip
s1 akte importiere E:\uebergabe\einsatz.zip --ziel D:\einsatz-kopie
s1 akte pruefe D:\einsatz-kopie --vergleiche <einsatzordner>
```

Der dritte Aufruf ist der wichtige: Er prüft beide Seiten und vergleicht den
`zustandsHash` (§7.6). Stimmen die Hashes überein, tragen beide Ordner
dieselbe Lage — nicht dieselben Bytes, sondern denselben gefalteten Zustand.
Das ist die Zusage, die eine Übergabe braucht.

Das Archiv ist ein gewöhnliches ZIP mit gespeicherten (nicht komprimierten)
Einträgen und CRC-32 je Eintrag; jeder Packer kann es öffnen. Wer es von Hand
auspackt, verliert nichts, prüft aber auch nichts.

## Die automatische Sicherung

Ab Werk aus. Eingeschaltet schreibt sie die Einsatzakte des geöffneten
Einsatzes im gewählten Takt (5 bis 240 Minuten) in einen Zielordner, auf
Wunsch mit der Einheitenliste als Excel-Datei. Das Ziel gehört auf einen
**anderen Datenträger als der Share**, sonst fällt beides zusammen aus.

```
<einsatzId>_sicherung_<reihe>_<JJJJ-MM-TT_HHMMSS>_<marke>.zip
<einsatzId>_einheitenliste_<reihe>_<JJJJ-MM-TT_HHMMSS>_<marke>.xlsx
```

`reihe` steht für den Arbeitsplatz: Mehrere dürfen dasselbe Ziel haben, jeder
zählt und löscht nur seine eigenen Dateien. `marke` steht für den gesicherten
Stand; hat sich seit der jüngsten Sicherung nichts geändert, wird nichts
geschrieben. Eine Datei mit der Endung `.teil` ist ein abgebrochener Lauf und
wird beim nächsten gelungenen entfernt.

* **Gelöscht wird** erst nach einer gelungenen neuen Sicherung und nur, was
  vollständig auf den eigenen Namen passt. Umbenannte Dateien bleiben liegen:
  Wer eine Sicherung behalten will, benennt sie um oder verschiebt sie.
  Bekommt ein Arbeitsplatz eine neue Kennung, bleibt seine alte Reihe liegen.
* **Prüfen und zurückspielen** wie jede Einsatzakte: `s1 akte importiere`,
  dann `s1 akte pruefe` (siehe oben).
* **Tagebuch, Nachweisung und Vordrucke** legt nur „Einsatzakte erzeugen“ neu
  in die Akte. Die Sicherung nimmt mit, was davon schon in `ausgaben\` liegt;
  aus den Ereignissen lässt sich alles neu ausgeben.
* **Gesichert wird nur ein geöffneter Einsatz.** Ist er an keinem
  Arbeitsplatz mit eingeschalteter Sicherung offen, geschieht nichts.
* **Fehlt das Ziel, ist es voll oder hängt es,** steht „Sicherung gestört“ in
  der Statuszeile und der Grund in der Diagnose. Eingaben und Abgleich laufen
  weiter; nach höchstens fünf Minuten folgt der nächste Versuch. Hängt das
  Ziel, wartet der Lauf, und kein zweiter beginnt.

In der Web-Schale kommen Ziel und Takt aus der Umgebung des Dienstes; ein
Browser zeigt sie an und kann sie nicht ändern:

| Variable | Bedeutung | Vorgabe |
|---|---|---|
| `S1_SICHERUNG_ZIEL` | vorhandener Ordner, im Container ein eigener Einhängepunkt; leer = aus | — |
| `S1_SICHERUNG_TAKT_MIN` | Takt in Minuten, 5 bis 240 | `30` |
| `S1_SICHERUNG_ANZAHL` | wie viele Sicherungen je Einsatz bleiben | `24` |
| `S1_SICHERUNG_EXCEL` | `1`: die Einheitenliste dazu | — |

Ein ungültiger Wert verhindert den Start und steht in der Meldung. Alle
Browser schreiben eine gemeinsame Reihe (`web`). Gesichert wird, solange
mindestens ein Browser den Einsatz offen hat. Der Ordner muss für uid 1000
beschreibbar sein; ein Beispiel steht auskommentiert in `docker-compose.yml`,
in die beiden anderen Compose-Dateien gehört es ebenso.

## Was der Betrieb nicht kann

* **Keine automatische Installation.** Siehe oben: geholt und angeboten, nicht
  eingespielt. Es gibt keinen Auto-Updater.
* **Keine Telemetrie.** Was auf dem Rechner der Führungsstelle geschieht,
  bleibt dort. Das Protokoll liegt im Benutzerprofil und geht nirgendwohin.
* **Kein Sperren.** Zwei Bediener können dasselbe Feld ändern. Das Programm
  entscheidet dann nach fester Regel und merkt sich, was es verdrängt hat
  (§2.2a, §3.8) — es verhindert den Fall nicht, es macht ihn sichtbar.

## Wenn etwas klemmt

Im Programm: **Nebenblätter → Diagnose.** Die acht Störfälle stehen in
[KURZANLEITUNG.md](KURZANLEITUNG.md) zum Ausdrucken.
