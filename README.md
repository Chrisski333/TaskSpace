# TaskSpace

Kalender, Termin- und Aufgabenverwaltung sowie Projektmanagement in einer Desktop-App – für **Linux, macOS und Windows**, gebaut mit **Electron, HTML, CSS und JavaScript**.
Verfügbar auf **Deutsch, Englisch, Französisch und Niederländisch** (Einstellungen → Sprache; beim ersten Start wird die Systemsprache übernommen).

## Funktionen

| Bereich | Vorbild | Funktionen |
|---|---|---|
| **Aufgaben** | Microsoft To Do, Outlook-/Thunderbird-Aufgaben | „Mein Tag", Wichtig, Geplant (gruppiert nach überfällig/heute/morgen/später), Alle, Erledigt, eigene Listen mit Farben, Schritte (Unteraufgaben), Fälligkeit, Erinnerung, Wiederholung, Priorität, Kategorie, Notizen, Sortierung, Drag & Drop |
| **Kalender** | Outlook, Thunderbird | Mehrere Kalender mit eigenen Farben (ein-/ausblendbar), Tag-, Arbeitswochen-, Wochen-, Monats- und Listenansicht, Mini-Monatskalender, Kalenderwochen, ganztägige und wiederkehrende Termine, Kategorien, Erinnerungen (Systembenachrichtigung), Termine per Drag & Drop verschieben, fällige Aufgaben im Kalender, Arbeitszeit-Hervorhebung |
| **Planer** | Microsoft Planner | Mehrere Pläne, Buckets, Karten mit Status, Priorität, Zuweisung, Bezeichnungen, Checkliste, Start/Fälligkeit; Gruppierung nach Bucket/Status/Priorität/Person; Diagramm-Ansicht |
| **Projekte** | Microsoft Project | Vorgangstabelle mit Gliederung (Sammelvorgänge), Dauer in Arbeitstagen, Vorgänger (Ende-Anfang), automatische Terminberechnung, Meilensteine, Ressourcen, % abgeschlossen, Gantt-Diagramm mit Verknüpfungslinien, kritischer Pfad, Zoom |
| **Konten** | Outlook, Thunderbird | Kalender und Aufgabenlisten von Microsoft (Outlook.com, OneDrive, Microsoft 365, To Do), Google (Gmail), Apple iCloud, CalDAV-Servern und iCal-Abos – mit Synchronisation in beide Richtungen |
| **Updates** | – | Prüfung auf neue Versionen auf GitHub beim Start und auf Wunsch, mit passendem Download |
| **Daten** | – | Lokale Speicherung (JSON im Benutzerverzeichnis), Export/Import als JSON, iCalendar-Export/-Import (.ics, kompatibel mit Outlook & Thunderbird), helles/dunkles Design |

Tastenkürzel: `Strg/⌘ + 1…5` wechselt die Bereiche, `Strg/⌘ + F` sucht, `Strg/⌘ + N` neue Aufgabe, `Strg/⌘ + Umschalt + N` neuer Termin.

Das Anwendungsmenü und das Kontextmenü in Textfeldern erscheinen immer in der in TaskSpace eingestellten Sprache.

## Konten verbinden

*Einstellungen → Konten → Konto hinzufügen* (oder *Datei → Konto hinzufügen*):

| Anbieter | Was wird synchronisiert | Anmeldung |
|---|---|---|
| Microsoft (Outlook.com, OneDrive, Microsoft 365) | Kalender, Microsoft-To-Do-Listen | im Browser (OAuth) |
| Google (Gmail) | Google Kalender, Google Tasks | im Browser (OAuth) |
| Apple iCloud | Kalender, Erinnerungslisten | Apple-ID + [app-spezifisches Passwort](https://support.apple.com/de-de/102654) |
| CalDAV (Nextcloud, Fastmail, mailbox.org, Posteo, Synology …) | Kalender, Aufgabenlisten | Server-Adresse, Benutzername, Passwort |
| Internetkalender (iCal-URL) | Termine, nur lesen | – |

Synchronisiert wird beim Start, alle 15 Minuten und mit *Datei → Jetzt synchronisieren* (`F5`); lokale Änderungen werden nach jedem Speichern sofort übertragen. Synchronisierte Kalender und Listen sind in der Seitenleiste mit einer Wolke, schreibgeschützte mit einem Schloss markiert. Wird ein Konto oder ein Kalender aus TaskSpace entfernt, bleiben die Daten beim Anbieter erhalten.

Zugangsdaten und Tokens liegen verschlüsselt (Schlüsselbund von macOS, DPAPI unter Windows, libsecret/KWallet unter Linux) in `accounts.json` im Benutzerdatenordner und werden nur an die Server des jeweiligen Kontos gesendet.

Synchronisiert werden Titel, Zeit, ganztägig, Ort, Notizen, einfache Wiederholungen und Erinnerung (Termine) bzw. Titel, Notizen, Fälligkeit, Erledigt, Priorität/Wichtig (Aufgaben). Schritte, „Mein Tag" und Kategorien bleiben lokal. Einzeln geänderte Vorkommen wiederkehrender Termine werden nicht übernommen.

### App-Registrierungen für Microsoft und Google

Microsoft und Google erlauben die Anmeldung nur für registrierte Anwendungen. Wer TaskSpace verteilt, trägt die Client-IDs einmalig in `package.json` unter `taskspace.oauth` ein; alternativ kann jede Person sie unter *Einstellungen → Konten → Eigene App-Registrierungen* eintragen.

**Microsoft** ([Entra Admin Center](https://entra.microsoft.com) → App-Registrierungen → Neue Registrierung)
1. Kontotypen: *Konten in einem beliebigen Organisationsverzeichnis und persönliche Microsoft-Konten*.
2. Umleitungs-URI: Plattform *Mobile Anwendungen und Desktopanwendungen*, `http://localhost`.
3. API-Berechtigungen (delegiert, Microsoft Graph): `User.Read`, `Calendars.ReadWrite`, `Tasks.ReadWrite`, `offline_access`.
4. Die *Anwendungs-ID (Client)* als `microsoftClientId` eintragen. Ein geheimer Clientschlüssel wird nicht benötigt (PKCE).

**Google** ([Google Cloud Console](https://console.cloud.google.com))
1. *Google Calendar API* und *Google Tasks API* aktivieren.
2. OAuth-Zustimmungsbildschirm einrichten (Bereiche `…/auth/calendar`, `…/auth/tasks`).
3. Anmeldedaten → OAuth-Client-ID → Anwendungstyp *Desktop-App*.
4. Client-ID als `googleClientId` und Clientschlüssel als `googleClientSecret` eintragen (bei Desktop-Apps gilt dieser laut Google nicht als geheim).

## Updates

TaskSpace fragt beim Start (abschaltbar unter *Einstellungen → Updates*) und über *Hilfe → Nach Updates suchen* die GitHub-Releases des in `package.json` eingetragenen Repositorys ab. Ist eine neuere Version verfügbar, erscheint ein Hinweis mit Download-Knopf, der direkt die passende Datei für das eigene System öffnet (AppImage/.deb, .dmg für Intel/Apple Silicon, Setup-.exe). Die Installation erfolgt bewusst nicht automatisch, da die Pakete nicht signiert sind.

## Symbole

Die Oberfläche verwendet ein eigenes SVG-Symbolset (`src/icons.js`, 24×24-Raster, 2 px runde Linien wie im Logo), das die jeweilige Textfarbe übernimmt und damit im hellen und dunklen Design funktioniert. Eine Übersicht zeigt *Einstellungen → Über TaskSpace*.

Die App-Icons liegen in `assets/`: `icons/` (PNG 16–1024 px, Linux), `icon.ico` (Windows), `icon.icns` (macOS), alle erzeugt aus `icon.svg` mit `npm run icons`.

## Farbschema

Abgeleitet aus dem Logo-Verlauf `#FF6600 → #FF9900` mit Weiß:

| Token | Farbe | Verwendung |
|---|---|---|
| brand-50 | `#FFF8F0` | Flächen, Hintergrund |
| brand-100 | `#FFEBD6` | Hover, Termine |
| brand-200 | `#FFD6AD` | Auswahl |
| brand-300 | `#FFB870` | Fokus, Gantt-Balken |
| brand-400 | `#FF9900` | Logo-Verlaufsende, Akzent |
| brand-500 | `#FF6600` | Primärfarbe (Logo) |
| brand-600 | `#E05A00` | Rahmen, Überschriften |
| brand-700 | `#B34700` | Meilensteine, Linien |
| brand-800 | `#7A3000` | Sammelvorgänge, Hinweise |

Primäre Schaltflächen und Kopfbereiche nutzen den Logo-Verlauf. Ein dunkles Design mit warmen Grautönen ist enthalten.

## Entwicklung

```bash
npm install
```

```bash
npm start
```

## Installationspakete bauen

```bash
npm run dist:linux   # AppImage + .deb
```

```bash
npm run dist:mac     # .dmg (auf macOS ausführen)
```

```bash
npm run dist:win     # NSIS-Installer
```

Die Icons (`assets/icon.png`, `assets/icon.ico`) werden aus `assets/icon.svg` erzeugt: `npm run icons` (benötigt Playwright).

## Struktur

```
main.js            Electron-Hauptprozess (Fenster, Speicherung, Datei-Dialoge)
preload.js         Sichere IPC-Brücke
src/index.html     Oberfläche
src/styles.css     Farbschema & Layout
lib/accounts.js    Konten: verschlüsselte Zugangsdaten, OAuth-Anmeldung, Anfragen
lib/updates.js     Update-Prüfung über GitHub-Releases
src/sync.js        Synchronisation: CalDAV, Google, Microsoft Graph, iCal-Abos
src/i18n.js        Übersetzungen (de, en, fr, nl), auch für die Menüs
src/icons.js       Eigenes SVG-Symbolset
src/core.js        Datenspeicher, Datum, Dialoge, iCalendar, Erinnerungen
src/views/         Aufgaben, Kalender, Planer, Projekte, Einstellungen
assets/            Logo (SVG) und App-Icons
```

## Release erstellen

1. Version in `package.json` erhöhen und `CHANGELOG.md` ergänzen.
2. Tag setzen und pushen:

```bash
git tag v1.1.0
```

```bash
git push origin v1.1.0
```

Der Workflow `.github/workflows/release.yml` baut dann auf GitHub (zuerst alle drei Plattformen; erst wenn alle erfolgreich sind, wird das Release mit Upload-Wiederholungen veröffentlicht) für Linux (AppImage, .deb), macOS (.dmg, .zip; Intel und Apple Silicon) und Windows (Installer `-setup.exe`, portable `-portable.exe`) und hängt alle Dateien an das Release an. Er lässt sich auch manuell unter *Actions → Release → Run workflow* starten (dann nur als Build-Artefakte, ohne Release).

Hinweis: Die macOS- und Windows-Pakete sind nicht signiert. macOS zeigt beim ersten Start eine Warnung (Rechtsklick → Öffnen), Windows SmartScreen ebenfalls.

Abhängigkeiten und GitHub Actions werden über Dependabot (`.github/dependabot.yml`) wöchentlich auf neue Versionen geprüft.
