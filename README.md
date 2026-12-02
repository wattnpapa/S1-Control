# S1-Control (MVP)

[![codecov](https://codecov.io/gh/wattnpapa/S1-Control/branch/main/graph/badge.svg)](https://codecov.io/gh/wattnpapa/S1-Control)
[![Buy Me a Coffee](https://img.shields.io/badge/Buy%20Me%20a%20Coffee-wattnpapa-FFDD00?logo=buymeacoffee&logoColor=black)](https://buymeacoffee.com/wattnpapa)

> **Hinweis auf dem Branch `v2-architektur`:** Der hier beschriebene v1-Code liegt
> seit dem Umbau vollständig unter `legacy-v1/`. Alle Befehle dieses Dokuments sind
> dort auszuführen (`cd legacy-v1`). Der neue v2-Baum (npm-Workspaces, Ringgrenzen,
> Electron-Schale) ist in `README-v2.md` beschrieben. Auf `main` ist v1 unverändert
> in der Wurzel.

Offline-first Desktop-App für die THW-Führungsstelle (S1) zur Kräfteverwaltung im Einsatz.

## Für Anwender

### Was die Software macht

S1-Control unterstützt dich bei der Lageführung im Einsatz:

- Einsätze anlegen und bestehende Einsatzdateien öffnen
- Abschnitte hierarchisch verwalten
- Einheiten und Fahrzeuge erfassen, verschieben und nachträglich bearbeiten
- Taktische Stärken automatisch zusammenfassen
- Führungsstruktur-Ansicht und Gesamtübersichten für Kräfte/Fahrzeuge
- Live-Anzeige der Gesamtstärke und NATO-Zeit im separaten Vollbildfenster (Monitoransicht)
- Funkplan für die Fernmeldezentrale: Rufgruppen, Zuordnung der Einheiten, Funkproben und letzter Kontakt, als Ausdruck und als Monitoransicht
- Monitoransichten für das Sachgebiet 1: Ist-Stärke (Fü / UFü / He = Gesamt, Erwartete und Beendete darunter), Status je Organisation (im Einsatz, einsatzbereit, Ruhe, nicht einsatzbereit; Zwischensumme Sanitätsdienst), je Abschnitt, je Organisation, Kreuztabelle Abschnitt × Organisation und „Kommen und Gehen“ (Anforderungen, Zusagen, Anmarsch, ablaufende Verfügbarkeit)
- Monitoransichten für Führung (Offene Punkte), S2 (Lageticker aus dem Einsatztagebuch), S3 (Einsatzmittel je Abschnitt nach Status, laufende Aufträge je Abschnitt), S4 (zusätzlich offener Sofortbedarf), S6 (IuK-Lage: Share, Arbeitsplätze, Programmfassungen, Rückstau) und FmZ (Funkplan, Nachrichtenweg, Warteschlange ohne Inhalte, „Funk still“)
- Monitoransichten nach Stab gruppiert (Führung, S1, S2, S3, S4, S6, FmZ); Tasten 1–9 und 0 für die ersten zehn, Pfeil links/rechts blättert durch alle; der automatische Wechsel läuft durch alle Ansichten oder nur durch ein Sachgebiet mit mehreren Ansichten
- Besucheransicht am Monitor (Taste B): nur Kräftezahlen, keine Funk-, Nachrichten-, Tagebuch- oder Personenlisten

### Offline- und Fileshare-Betrieb

- Kein Cloud-Zwang, kein externer Server
- Jeder Einsatz liegt in einer eigenen SQLite-Datei (`.s1control`)
- Legacy-Dateien mit Endung `.sqlite` können weiterhin geöffnet werden
- Mehrere Clients können dieselbe Einsatzdatei auf einem Share nutzen (WAL-Modus)
- Automatische Backups alle 5 Minuten nach `<einsatz-verzeichnis>/backup`
- Nur ein Client erstellt Backups (Lock-Mechanismus), um Konflikte zu vermeiden

### Startbildschirm / Letzte Einsätze

- Die letzten Einsätze werden auf dem Startbildschirm angezeigt
- Sortierung: absteigend nach Zeitpunkt der letzten Nutzung (zuletzt geöffnet zuerst)
- Die App merkt sich den zuletzt geöffneten Einsatz lokal in den Einstellungen

### Dateiverknüpfung (`.s1control`)

- Build-Pakete registrieren die Endung `.s1control` für S1-Control
- Doppelklick auf eine `.s1control`-Datei öffnet die App und lädt den Einsatz direkt
- Wird die App bereits ausgeführt, wird der Einsatz in der laufenden Instanz geöffnet

### Startmenü / Launcher

- **Windows**: Der NSIS-Installer legt einen Startmenü-Eintrag unter `Sonstige` und einen Desktop-Shortcut an.
- **Linux**: Installierte Pakete (`.deb`, `.pacman`) legen einen Anwendungsstarter (`.desktop`) im Systemmenü an.
- **Portable Builds** (z.B. Windows Portable EXE) haben keinen festen Startmenü-Eintrag ohne Installation.

### Updates

- Beim Start prüft die App auf neue Releases
- Verfügbares Update wird als Banner angezeigt
- Download mit Fortschrittsanzeige, anschließend Neustart zur Installation
- Falls In-App-Download nicht möglich ist, kann direkt die Release-Seite geöffnet werden

---

## Technische Details

### Stack

- Electron (Main + Preload)
- React + TypeScript (Renderer)
- Vite (Renderer bundling)
- SQLite (WAL + busy timeout)
- Drizzle ORM + better-sqlite3
- IPC via `contextBridge`

### Setup

```bash
npm install
```

### Entwicklung

```bash
npm run dev
```

Aktuell erfolgt die Anmeldung intern automatisch mit dem lokalen Standard-User (`admin`).

### Performance-/Diagnose-Flags

- `S1_PERF_SAFE_MODE=1`:
  - deaktiviert bewusst Hintergrundlast (Client-Heartbeat, UDP-Sync, LAN-Update-Peer, zyklische Refresh-Flows),
  - sinnvoll zur Engpass-Isolation bei trägem UI-Verhalten.
- `S1_STRENGTH_DIAGNOSTIC_STATIC=1`:
  - öffnet den Stärke-Monitor ohne normalen Renderer-/Datenpfad,
  - nur für gezielte Diagnose (nicht für regulären Betrieb).
- `S1_UPDATER_IN_APP_TIMEOUT_MS`, `S1_UPDATER_GITHUB_TIMEOUT_MS`, `S1_UPDATER_CHECKING_TIMEOUT_MS`:
  - optionale Timeout-Overrides für reproduzierbare Update-Diagnose/Tests.

### Wichtige Skripte

- `npm run dev`: Vite + Electron mit Live-Reload
- `npm run test`: Vitest (DB/Command)
- `npm run test:coverage`: Tests mit Coverage-Report (text, html, lcov, json-summary)
- `npm run test:e2e:slo:devtools`: E2E-SLO-Check für DevTools (p95 < 500ms, via Debug-Metriken)
- `npm run test:e2e:slo:einsatz-open`: E2E-SLO-Check für Einsatz öffnen (p95 < 1.5s)
- `npm run test:e2e:slo:strength-monitor`: E2E-SLO-Check für Stärke-Monitor öffnen (p95 < 1s)
- `npm run stan:extract -- /pfad/zu/stan_gesamt_2025.zip`: erzeugt STAN-Entwurf aus PDF-Dateien unter `src/main/services/stan/thw-stan-2025.generated.json`
- `npm run build`: Lint + Typecheck + Build + Electron distributable (`--dir`)
- `npm run build:win`: Windows Build (`win-unpacked`, x64)
- `npm run build:win:zip`: Windows ZIP-Paket (x64)
- `npm run build:win:exe`: Windows Installer als `.exe` (NSIS, x64)
- `npm run build:win:portable`: Portable `.exe` ohne Installation (x64)
- `npm run build:linux:deb`: Linux `.deb` Paket (x64)
  - Hinweis: Mit `better-sqlite3` funktioniert das zuverlässig auf einem Windows-Host (oder via GitHub Actions `build-main.yml`), nicht als nativer Cross-Build von macOS.

### CI/CD

- Bei jedem Commit auf `main` baut GitHub Actions automatisch macOS-, Windows- und Linux-Artefakte.
- Die Release-Tag/Versionskennung wird in UTC erzeugt: `YYYY.MM.DD.HH.MM`, z.B. `2026.02.27.14.30`.
- Zusätzlich wird für den Auto-Updater eine SemVer-kompatible Build-Version (`YYYY.M.D-H.M`) verwendet.
- Workflow: `.github/workflows/build-main.yml`
- macOS-Artefakte werden mit **Developer ID Application** signiert und notarisiert.
- Benötigte GitHub Secrets für macOS-Signing/Notarisierung:
  - `CSC_LINK` (Base64 der `.p12` Developer-ID-Zertifikatsdatei)
  - `CSC_KEY_PASSWORD` (Passwort der `.p12`)
  - `APPLE_API_KEY_ID` (App Store Connect API Key ID)
  - `APPLE_API_ISSUER` (App Store Connect Issuer ID)
  - `APPLE_API_KEY_BASE64` (Base64-Inhalt der `AuthKey_*.p8`)

### Datenhaltung / DB

- DB-Pfad ist als Einsatz-Verzeichnis konfigurierbar (Settings) oder per ENV:
  - `S1_DB_PATH=/pfad/zum/einsatz-verzeichnis`
- Jeder Einsatz wird als eigene SQLite-Datei angelegt (atomar pro Einsatz, Endung `.s1control`)
- Systemdatenbank im Einsatz-Verzeichnis: `_system.s1control`
- Beim DB-Open werden gesetzt:
  - `PRAGMA journal_mode=WAL`
  - `PRAGMA synchronous=NORMAL`
  - `PRAGMA foreign_keys=ON`
  - `PRAGMA busy_timeout=5000`

### Architekturregeln

- Kein DB-Zugriff im Renderer
- Alle Writes laufen im Main-Prozess, jeweils in Transaktionen
- Archivierte Einsätze (`status=ARCHIVIERT`) sind schreibgeschützt (Main enforced)
- Undo für `MOVE_EINHEIT` und `MOVE_FAHRZEUG` via `einsatz_command_log`

### Teststrategie

- Neue Features müssen mit Tests ausgeliefert werden.
- Mindestabdeckung: 75% (Lines/Functions/Branches/Statements).
- Coverage-Reports liegen in `coverage/`:
  - `coverage/index.html`
  - `coverage/lcov.info`
  - `coverage/coverage-summary.json`

### Export (MVP)

`Einsatzakte exportieren` erzeugt ZIP mit:

- DB-Kopie (`einsatz.s1control`)
- `report.html`
- `einheiten.csv`
- `bewegungen.csv`

Struktur ist vorbereitet, um später PDF-Erzeugung (z.B. Puppeteer) zu ergänzen.
