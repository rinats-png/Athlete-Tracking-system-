# KYDON ATMOSPHERE · Bestand und Abnahme

## Prüfgrundlage

Der Ausgangsstand ist `a8cbe2a`. Die ATMOSPHERE-Umsetzung liegt im separaten Entwicklungsbranch `design/kydon-atmosphere`. Im Prüfpaket sind Routen, Funktionsbereiche, Eingänge, bekannte Rollen- und Parameterzustände, Maschinenprotokolle und Bildquellen verzeichnet. Der Routencheck und der vollständige Bedienablauf haben jeweils eigene Nachweise.

Die Prüfbuilds wurden aus Quellbaumschnappschüssen gebaut. Sie verwenden eine lokale Loopback-Adresse, synthetische Daten und für Serveraufrufe gesperrte Prüfendpunkte. Prüfkontexte öffnen keine echten Konten. Für den Offlineversuch verbietet der Browser den Netzwerkzugriff erst nach Aktivierung des lokalen Service Workers. WebKit-UI-Prüfungen beantworten Aufrufe des synthetischen Datenservers lokal, damit ein abgebrochener Preflight beim Navigieren das Ergebnis nicht beeinflusst. Serverberechtigungen werden daraus nicht abgeleitet.

## A0 · Bestandsaufnahme

| Nachweis | Ergebnis |
| --- | --- |
| Ausgangsbau | TypeScript und Vite erfolgreich, erzeugter Service Worker mit 436 vorgeladenen Dateien. |
| Originalansichten | 186 verifizierte TERRA-Aufnahmen aus 31 Ansichten bei drei Geräteabmessungen in Hell und Dunkel. Die vorhandenen Originalbilder samt dokumentierter Buildquelle dienen der Vorher-Seite. |
| Produktbereiche | 43 Featureordner und 95 Zuordnungen in der zentralen Routerdatei, darunter dynamische Adressen und die Fallbackroute. Die Worktree-Shell und rollenabhängige Anmeldeseiten kommen ergänzend hinzu. |
| Routen im Browser | 92 direkte Aufrufe. Zusätzlich erwartete Umleitung aus dem unberechtigten Adminzugang, fehlender Testtag als sichtbarer Parameterzustand und erwarteter Router-Fallback. Kein Laufzeitfehler. |
| Chromium | 34 von 34 Prüfungen für acht Breiten und Orientierungen, Hell und Dunkel, acht Sprachen, Pixelemulation, Zoom-Näherung, Tastatur, Uhr und Satz, Laden, Fehler, leerer Verlauf und echten Offline-Reload. |
| WebKit 26.5 | 26 von 27 im ersten Durchlauf. Einer meldete einen vorgelagerten Fetch zum künstlichen Admin-RPC, dessen Antwort in der Browserfixture präzisiert wurde. |
| Vorhandene Prüfsuite | 112 von 112 in 11 vorhandenen Dateien. Abdeckung unter anderem für Tastatur, Kontrast, Testprozesse, Trainingsstart, Plan, Workout und Sprache. |
| Locale | Acht von acht über den vorhandenen statischen Sprachcheck. Browserprüfungen prüfen zusätzlich sichtbare Kernansichten. |

## A10 · Verifikation der integrierten Fassung

Die Galerie verwendet je Geräte-/Theme-Kombination denselben synthetischen Ausgangszustand. Browserfälle verwenden dieselben Routen und rollenbasierten Fixtures wie der Ausgangsbau. Neue Funktionsfälle prüfen Workout-Blöcke und Wiederaufnahme, kontrollierten Textimport, Benchmark und Protokollbedingungen, Gerätewechsel in Ergebnis und Coach, lokale Videofehler und die übernommene Fuel-Trainingsdauer. Ergebnisse werden im Prüfpaket nach tatsächlich eingesetztem Build, Browser-Engine und Ergebnis aufgeschlüsselt.

Der integrierte Produktionsbuild `index-CnrGHLH2.js` registrierte 99 Routen in 45 Funktionsordnern. Alle 95 Ausgangspfade sind weiterhin deklariert. Neu sind Workout-Import, Benchmark-Workouts, Wettkampfprofil und Entwicklungsblöcke. Der Chromium-Routenlauf öffnete 96 Ziele direkt und bestätigte dieselben drei Ausnahmen wie die Ausgangsfassung. Alle zehn neuen Bedienfälle bestanden einschließlich der gezielten Wiederholung des zunächst eingeklappten optionalen HYROX-Kontextfeldes. Der integrierte Build bestätigte stabile Speicherung des gemischten Kraft-/Uhr-Trainings, konsistente Anzeige beim Gerätewechsel und nachvollziehbare Benchmark-Vergleiche unter gleichen Bedingungen.

| Nachweis | Ergebnis im integrierten Build |
| --- | --- |
| Chromium | 38 von 38. Beide Themen, sieben Hochformatbreiten von 360 bis 1440 Pixel, 844 × 390 im Querformat, acht Sprachen, Pixelemulation, Zoom, Tastatur und Fokus, reduzierte Bewegung, Uhr/Wiederaufnahme, leere Daten, Laden, Fehler und echter Offline-Reload über den installierten lokalen Service Worker. |
| WebKit 26.5 | 29 von 29. Dieselben Breiten und Themen, acht Sprachen, emulierter iPhone-13-Viewport, Zoom-Näherung, Tastatur und die verwendeten Farbrollen auf Heute und der aktiven Uhr. |
| Bestehende Prüfsuite | 111 von 112 ursprünglichen Prüfungen in diesem Build. Die einzige Abweichung betraf ein Messpaar ohne Protokollnachweis. Mit dokumentiert vergleichbarer Messmethode bestand die korrigierte Fachlogik-Fixture im gezielten Wiederlauf. |
| Vorher/Nachher | 186 verifizierte Paare und 24 zusätzliche Aufnahmen in den vier neuen Familien. Jedes Bild dokumentiert Bildschirmgröße, Thema, Adresse, Quellbuild und Dateihash. |

Der gezielte Abschlussbuild `index-nHgtt2Sl.js` bestand drei unabhängige Chromium-Prüfungen zur Planübernahme und zur EMOM-Uhr. Der vollständige Bibliotheksplan enthielt 24 Einheiten in acht Wochen. Die Terminänderung einer Einheit in Woche acht blieb nach Neuladen gespeichert. Ein simulierter lokaler Speicherfehler ließ den laufenden Plan bestehen. Die EMOM-Uhr stellte nach Neuladen die pausierte Zeit, die aktuelle Aufgabe und ihre korrigierte Markierung wieder her. Zwölf Plan- und Intervallaufnahmen in der Galerie dokumentieren den Abschlussbuild gesondert.

Für den Paketbuild `index-BJYXrvd8.js` wurden die Fortschrittsanzeigen für Onboarding, Testen und Training überprüft. Je sechs tatsächliche Pixelprüfungen in Chromium und WebKit bestätigten Bernsteinfüllung und neutralen Hintergrund in beiden Themes. Die 18 betroffenen Galerieaufnahmen stammen aus dem Paketbuild. Die 180 übrigen Aufnahmen dokumentieren den integrierten Build. Nach Normalisierung der von Vite abgeleiteten Dateihashes waren 292 von 295 JavaScript-Chunks zwischen Abschluss- und Paketbuild bytegleich. Die drei Unterschiede betreffen die Darstellung der Fortschrittsbalken.

Die zugehörigen Prüfprogramme befinden sich unter `KYDON-ATMOSPHERE/qa` im gemeinsamen Downloadordner. `Routeninventar.md` und `routeninventar.json` geben die direkte Zuordnung, `vergleich.html` zeigt die Bildpaare mit Geräte- und Themensuche, und `PRUEFUNGEN.md` verlinkt auf die ausgeführten Browser-, Zustands-, Funktions- und Fachdatenprüfungen.

## Grenzen der Abnahme

Browseremulation ersetzt das Verhalten auf physischen Geräten, aktive System-Sperrbildschirme, VoiceOver und TalkBack, Sensorvalidierung und die dokumentierte Akzeptanzprobe mit fünf Personen nicht. Lokale Fixtures prüfen keine produktive Serverfreigabe, echten Anbieterbetrieb, Zahlungen oder Live-Synchronisation zwischen realen Konten. Die Nachweise unterscheiden implementierte Bedienwege, ungeprüfte fachliche Inhalte und tatsächlich beobachtete Testergebnisse.
