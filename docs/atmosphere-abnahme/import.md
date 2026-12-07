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

Weitere Prüfungen erfassen Quelle und Korrektur, Mehrdeutigkeit, kg/lb, Dezimalkomma, Blockgrenzen, ungültiges UTF-8, ungültige Bildgröße, nicht unterstützten Dateityp und unzulässige Eingaben. Alle acht Sprachdateien enthalten dieselben 55 Importschlüssel. Die Browserläufe verwenden synthetische Daten.

## Fotoerkennung und Datenfluss

Auf Browsern mit `TextDetector` lässt sich ein validiertes PNG oder JPEG nach Auswahl ausdrücklich lokal erkennen. KYDON übergibt das bereits dekodierte Vorschaubild an die Browserfunktion. Das Ergebnis wird getrennt angezeigt. „Ins Textfeld übernehmen“ kopiert es erst auf Wunsch in den bearbeitbaren Ursprungstext. Anschließend gilt die reguläre Zeilenprüfung für Mengen, Einheiten, Zuordnung und Reihenfolge. Das Parsen oder Öffnen des Baukastens speichert weder Foto, Dateiname noch Ursprungstext.

Beim Entfernen einer Datei werden ihr Vorschautext, zugehörige Zeilen und die Bestätigung verworfen. Unabhängig eingegebener Text bleibt les- und änderbar. Wenn eine neue TXT- oder PDF-Datei einen manuellen Entwurf ersetzen würde, erscheint zunächst ein Vorschlag. Bei Abbruch, Dateiaustausch und Navigation verliert eine laufende Erkennung ihre Zuordnung zur Oberfläche. Nach acht Sekunden Wartezeit zeigt KYDON den manuellen Weg wieder an. Die Dauer der geräteinternen Erkennungsarbeit hängt vom Browser ab.

Chromium 156.0.8078.79 und WebKit 26.5 stellten auf einer sicheren Loopback-Origin keinen `TextDetector` bereit. Der sichtbare Fallback ist dort die lokale Bildvorschau mit manueller Eingabe. Ein separat ausgeführter Tesseract-5.5.0-Kommandozeilenversuch las aus einem synthetischen Schriftbild mit drei Grad Drehung alle drei Zeilen (`AMRAP 6 min`, `10 Push-ups`, `Run 400 m`) korrekt. Der Versuch verwendete `-l eng --psm 6`. Er sagt etwas über dieses Druckschriftbild aus. Handschrift, Fotos echter Whiteboards und Sprachen außer Englisch wurden damit noch nicht bewertet. Tesseract unter Linux steht der PWA auf Endgeräten nicht als Laufzeit zur Verfügung.

Playwright simuliert die Rückgabe des Browserdetektors für die Interaktionsprüfung. In Chromium wird dabei der Browserkontext offline gesetzt. Im WPE-WebKit-Prüflauf wird HTTP(S) blockiert. Ein unabhängiger Minimalversuch bestätigte, dass `setOffline(true)` in dieser WPE-Umgebung auch vollständig lokale `File`-Objekte über `Blob.arrayBuffer` und `FileReader` mit `NotReadableError` ablehnt. Der normale Textimport bleibt getrennt im Offline-Browserkontext geprüft.

Am 7. Dezember 2026 bestanden im Produktionsformat bei 412 × 915 alle zehn Importfälle in Chromium. WPE-WebKit bestand neun der zehn Fälle beim ersten gemeinsamen Lauf. Der ausstehende Fall scheiterte am nachgestellten Offline-Lesefehler im Browserkontext. Die gezielte Wiederholung prüfte Bildvorschau, PDF und manuelle Eingabe, die getrennte Übernahme und Löschung von OCR-Text sowie die verspätete Antwort nach Dateiaustausch. Alle drei Fälle bestanden jeweils in Chromium und WPE-WebKit. Der OCR-Fall wiederholte die Prüfung ohne externe Anfragen und ohne Änderung am gespeicherten Athletenbestand.

### Abgrenzung eines lokalen OCR-Piloten

- Tesseract.js ist ein Kandidat für einen optionalen Browser-Worker, PDF.js ein separater Kandidat zum begrenzten lokalen Rendern von Scanseiten. Vor dem Einbau Paket-, WASM-, Modell- und Sprachdateien mit konkreten Versionen und Lizenzhinweisen prüfen. Dokumente, Bilder und Rohtext bleiben im Browser. Worker, WASM und Sprache nur von derselben Origin ausliefern und Downloads bei Start und Offline-Neuladen gesondert messen.
- Für den Pilotbetrieb ist der praktische Umfang ein zugeschnittener Bildausschnitt oder eine ausdrücklich gewählte Seite. Browser- und Gerätebudget für Dateigröße, Arbeitsspeicher, Abbruch, Auflösung und Dauer auf schwächeren Geräten messen. App-Start und allgemeiner Offline-Cache laden keine OCR-Modelle vorab. Das bereits geladene Sprachpaket muss im Offlinefall nutzbar bleiben, andernfalls führt die App zur manuellen Eingabe.
- Testmaterial enthält synthetische gedrehte, abgeschnittene, handschriftliche und mehrsprachige Zeilen mit Zahlen, Dezimaltrennzeichen, Lasten, Wiederholungen und Zeitkappen. Jedes Ergebnis bleibt korrigierbar. Fehlendes Modell, erschöpftes Ressourcenlimit oder fehlgeschlagene Erkennung lassen den manuellen Entwurf vollständig erhalten. Ein optionaler Pilotpfad kann entfernt werden, weil er weder Versionen noch Datenpersistenz des Routinenbaukastens verändert.

## Dateiumfang und offene Grenzen

- TXT wird lokal als UTF-8 gelesen. PNG und JPEG erhalten eine lokale, vergrößerbare Vorschau. Die Datei wird nach dem Entfernen oder Verlassen des Bildschirms aus der Vorschau freigegeben.
- Der lokale PDF-Pfad unterstützt eine Seite mit einem direkt referenzierten Textstrom aus einfachen PDF-Textoperatoren. Unterstützt sind unkomprimierte Daten und Flate-Dekompression des Browsers. Für Scans, mehrere Seiten und nicht zuverlässig auswertbare PDFs bleibt die manuelle Übertragung.
- Die Dateigrenze liegt bei 4 MiB. Bilder sind auf 16 Millionen Pixel begrenzt. PDF-Inhaltsströme sind auf 128 KiB und zwei Sekunden Dekompressionszeit begrenzt. Die Vorschau zeigt bis zu 40 nicht leere Zeilen mit bis zu 16.384 Zeichen insgesamt.
- Die Verarbeitung verwendet keine externen OCR- oder Modellaufrufe. Browserübergreifende OCR, Zuschnitt, mehrseitige PDF-Extraktion und Scan-PDFs bleiben offen. Timeraufgaben werden über das vorhandene Textfeld des Timerblocks übernommen. Die strukturierte Katalogauswahl und die Originalzeilen bleiben bis zur Übergabe im Import sichtbar.
