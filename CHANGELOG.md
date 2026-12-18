# Changelog

## 1.1.0

- **Externe Konten:** Kalender und Aufgabenlisten von Microsoft (Outlook.com, OneDrive, Microsoft 365, Microsoft To Do), Google (Gmail, Google Kalender, Google Tasks), Apple iCloud (Kalender, Erinnerungen), beliebigen CalDAV-Servern (Nextcloud, Fastmail, mailbox.org, Posteo, Synology …) sowie abonnierte Internetkalender (iCal-URL, nur lesen). Änderungen werden in beide Richtungen synchronisiert (beim Start, alle 15 Minuten, per Menü/F5). Zugangsdaten werden über den Schlüsselbund des Betriebssystems verschlüsselt; Microsoft und Google melden sich per OAuth im Browser an.
- **Update-Prüfung:** TaskSpace prüft beim Start (abschaltbar) und auf Wunsch über Menü bzw. Einstellungen, ob auf GitHub eine neuere Version veröffentlicht ist, und bietet den passenden Download an.
- **Eigenes Einstellungssymbol** (Zahnrad), das sich klar vom Sonnensymbol für „Mein Tag" unterscheidet; neue Symbole für Konten, Synchronisation, Updates und schreibgeschützte Kalender
- iCalendar: UID, DTSTAMP, Prioritäten und Zeilenumbruch nach RFC 5545

## 1.0.2

- **Mehrere Kalender:** beliebig viele Kalender mit eigenem Namen und eigener Farbe, per Klick in der Seitenleiste ein-/ausblendbar; Termine erhalten im Dialog einen Kalender; iCalendar-Import in einen bestehenden oder neuen Kalender (Name aus `X-WR-CALNAME`), Export aller oder eines einzelnen Kalenders. Vorhandene Daten werden automatisch in „Mein Kalender“ übernommen.
- **Eigenes Symbolset:** alle Emoji-/Unicode-Zeichen der Oberfläche durch einheitliche SVG-Symbole im Stil des Logos ersetzt (`src/icons.js`); App-Icons in allen Größen (16–1024 px), Windows-`.ico` und macOS-`.icns`
- **Übersetzte Menüs:** Anwendungsmenü (Datei, Bearbeiten, Ansicht, Fenster, Hilfe; unter macOS zusätzlich das App-Menü) und Kontextmenü in Textfeldern erscheinen in der in TaskSpace gewählten Sprache und wechseln sofort mit; Menübefehle für neue Aufgabe/Termin/Kalender, Import/Export und Ansichten
- Versionsanzeige unter „Über TaskSpace“ aus `package.json`

## 1.0.1

- Release-Workflow: Build und Upload getrennt; Upload per GitHub CLI mit automatischen Wiederholungen (behebt „408 Request Timeout“ beim Windows-Upload)
- Windows: Installer (`-setup.exe`) und portable Version (`-portable.exe`) haben jetzt unterschiedliche Dateinamen (vorher identisch, was den Upload kollidieren ließ)
- Aktualisiert: Electron 45, electron-builder 26, GitHub Actions checkout/setup-node/upload-artifact v7, download-artifact v8, Node.js aktuelle LTS
- Dependabot hält Actions und npm-Pakete künftig automatisch aktuell
- Quellcode ausführlich auf Englisch kommentiert

## 1.0.0

Erste Version von TaskSpace.

- **Aufgaben:** Mein Tag, Wichtig, Geplant, Alle, Erledigt, eigene Listen, Schritte, Fälligkeit, Erinnerung, Wiederholung, Priorität, Kategorien
- **Kalender:** Tag-, Arbeitswochen-, Wochen-, Monats- und Listenansicht, wiederkehrende Termine, Erinnerungen, Drag & Drop
- **Planer:** Pläne, Buckets, Karten mit Status, Priorität, Zuweisung, Bezeichnungen und Checkliste, Diagramme
- **Projekte:** Vorgangstabelle mit Gliederung, Vorgänger, automatische Terminberechnung, Meilensteine, Gantt-Diagramm, kritischer Pfad
- Import/Export als JSON und iCalendar (.ics)
- Sprachen: Deutsch, Englisch, Französisch, Niederländisch
- Helles und dunkles Design im Farbschema des Logos
