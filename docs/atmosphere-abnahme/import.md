# A5 · Lokaler Trainingsimport

Training → Training importieren öffnet `/plan/importieren`. Der Routinenbaukasten verlinkt auf denselben Bildschirm. Der Import bereitet einen bearbeitbaren Entwurf für den vorhandenen Routinenbaukasten vor. Das Training startet oder erscheint im Trainingslog erst über den entsprechenden regulären Ablauf. Das Speichern der Routine als Vorlage erfolgt separat im Baukasten.

## Bedienablauf prüfen

1. Den Namen „QA Weißwand“ und den folgenden Text eingeben. „Vorschau prüfen“ wählen.

   ```text
   Kniebeuge | 3 x 5 | 100 lb
   EMOM 8 min
   5 Klimmzüge
   Notiz ungeklärt
   ```

2. Die erste Zeile ist mehrdeutig. Als Übung „Kniebeuge (Back Squat)“ wählen. Die Vorschau zeigt **45,36 kg** und drei Sätze mit fünf Wiederholungen. Die dritte Zeile nutzt den vorhandenen Katalogalias für „Klimmzüge“ und enthält keine Last.
3. Die vierte Zeile bleibt als Original sichtbar. Sie bearbeiten oder ausdrücklich weglassen. Der Entwurf lässt sich erst nach der Prüfung und Bestätigung öffnen.
4. Im Baukasten erscheinen Kraftblock und EMOM in dieser Reihenfolge. Die Last bleibt bearbeitbar. Der Timerblock hat acht Runden à 60 Sekunden. Eine erneute Vorschau oder ein Abbruch erzeugt keinen Trainingslog und keine zusätzliche Vorlage.
5. Als weitere Fälle enthält der automatisierte Test Kraft im Supersatz, explizite 0 kg, fehlendes Gewicht bei 45 Sekunden Satzpause, E2MOM/E3MOM, Tabata, Kampfsport-Runden, For-Time-Cap und einen Lauf mit Distanz und Zeit.

Prüfansicht auf dem Smartphone ([Prüfprotokolle](pruefprotokolle.md))

## Ausgeführte Prüfungen

Chromium mit 412 × 915 im Vorschau-Entwicklungsserver. Acht Tests bestanden, davon zwei im Browser. Der erste Browserfall unterbricht das Netz nach Laden des Katalogs, prüft die Zeilen offline und setzt für den anschließenden Routenwechsel die Verbindung wieder her. Der zweite öffnet ein PNG und dessen Tastaturvorschau, importiert lokalen PDF- und TXT-Text und prüft die Fallbacks bei unlesbarer und zu großer Datei. Playwright-Protokoll Chromium ([Prüfprotokolle](pruefprotokolle.md))

Im lokalen Produktionsformat bestanden acht von acht Fällen in Chromium und acht von acht in der isolierten WebKit-Wiederholung. Der fokussierte WebKit-Lauf sperrt den Service Worker und prüft das bereits geöffnete Dokument bei unterbrochenem Netz. Die Abnahme des Offline-Neuladens bleibt Teil der PWA-Prüfung. Ein erster WebKit-Lauf und eine spätere Wiederholung am parallel bearbeiteten Entwicklungsserver erreichten beim Laden einer Route das Zeitlimit. Chromium-Prüfbau und erster WebKit-Lauf ([Prüfprotokolle](pruefprotokolle.md)) · Isolierter WebKit-Lauf ([Prüfprotokolle](pruefprotokolle.md)) · Wiederholung am Entwicklungsserver ([Prüfprotokolle](pruefprotokolle.md))

Der Quellstand mit den abschließenden PDF-Grenzprüfungen bestand sechs Parser- und Dateitests. Parser- und Dateitests ([Prüfprotokolle](pruefprotokolle.md))

Weitere Prüfungen erfassen Quelle und Korrektur, Mehrdeutigkeit, kg/lb, Dezimalkomma, Blockgrenzen, ungültiges UTF-8, ungültige Bildgröße, nicht unterstützten Dateityp und unzulässige Eingaben. Alle acht Sprachdateien enthalten dieselben 46 Importschlüssel. Die Browserläufe verwenden synthetische Daten.

## Dateiumfang und offene Grenzen

- TXT wird lokal als UTF-8 gelesen. PNG und JPEG erhalten eine lokale, vergrößerbare Vorschau für die manuelle Übertragung. Die Datei wird nach dem Entfernen oder Verlassen des Bildschirms aus der Vorschau freigegeben.
- Der lokale PDF-Pfad unterstützt eine Seite mit einem direkt referenzierten Textstrom aus einfachen PDF-Textoperatoren. Unterstützt sind unkomprimierte Daten und Flate-Dekompression des Browsers. Für Scans, mehrere Seiten und nicht zuverlässig auswertbare PDFs bleibt die manuelle Übertragung.
- Die Dateigrenze liegt bei 4 MiB. Bilder sind auf 16 Millionen Pixel begrenzt. PDF-Inhaltsströme sind auf 128 KiB und zwei Sekunden Dekompressionszeit begrenzt. Die Vorschau zeigt bis zu 40 nicht leere Zeilen mit bis zu 16.384 Zeichen insgesamt.
- Die Verarbeitung verwendet keine externe Texterkennung und keine Modellaufrufe. Automatische OCR und eine weitere PDF-Formatabdeckung bleiben offen. Timeraufgaben werden über das vorhandene Textfeld des Timerblocks übernommen. Die strukturierte Katalogauswahl und die Originalzeilen bleiben bis zur Übergabe im Import sichtbar.
