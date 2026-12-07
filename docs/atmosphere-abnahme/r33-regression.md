# R33 · Unabhängige Regressionsprüfung am 7. Dezember 2026

## Ausgangsstand und Verfahren

Der Vergleich begann mit einem isolierten `git archive` von `f1d034f`. Der Produktionsbuild für die lokale Vorschau mit Node 24.22.3 und npm 11.19.1 erzeugte `index-DY_zvVkv.js` und 420 Vorab-Cache-Einträge. Chromium 156 lief mit 412 × 915 und 1440 × 900 Pixeln. Ein absichtlich unbelegter Proxy blockierte Browseranfragen außerhalb des Loopbacks. Supabase-Antworten, Sitzungen und Messdaten kamen aus synthetischen Test-Fixtures. Die beiden Browserprofile sind Emulationen.

Die Auswahl umfasste 18 vorhandene Playwright-Dateien mit Einstieg, Messung, Zielsignalen, Trainingsplänen, App-Synchronisierung, Rollen, Navigation sowie Workout-, Benchmark- und Importpfaden. Das Soll für alle Funktionen, Zustände und Rollen verbleibt in [R33](offene-arbeit.md) und im [Routeninventar](routeninventar.md).

## Beobachtete Ergebnisse

| Prüfung | Beobachtung |
| --- | --- |
| Ausgangsstand, Chromium Phone und Desktop | 300 Fälle, davon 293 bestanden, 4 fehlgeschlagen und 3 für die Desktopbreite erwartungsgemäß übersprungen. Die vier Fehlschläge betrafen zwei Desktop-Navigationsprüfungen und den Offline-Reload in beiden Profilen. |
| Sammlung aller Desktop-/Phone-Tests | Ursprünglich brach der Loader beim Rohimport eines redaktionellen WebP ab. Nach der URL-Auflösung sammelte der unveränderte Aufruf `playwright test --project=desktop --project=phone --list` 4.224 Fälle in 198 Dateien. Sammlung und Ausführung sind getrennte Nachweise. |
| Redaktionelle Medien im gebauten Paket | Der separate Build `index-DgK8_LDn.js` enthielt weiterhin alle vier gehashten 640-Pixel-Dateien. Der Domänentest für neutrale Bilder bestand in beiden Profilen. Ein kompletter Desktop-Kraftablauf zeigte das Bild und dekodierte es. Bei weiteren Läufen fehlte das automatisch erwartete Startblatt auf Phone und einmal auch auf Desktop. Diese Fälle erreichten die Bildprüfung nicht. |
| Navigation | Ursprünglich erfasste der Prüfhaken auf Desktop die ebenfalls fixierte Seitenschiene als untere Leiste. Die Prüfung kontrolliert nun die tatsächliche Achse und prüft auf Desktop Klickzielgrößen, aktive Route, Reduced Motion und Abstand zum Inhalt. Die Route mit Reduced Motion und die Suchansicht bestanden in beiden Profilen. Der vollständige Klickpfad bestand auf Phone und im einzeln ausgeführten Desktop-Wiederlauf nach einem Timeout unter paralleler Last. |
| Erstinstallation und Offline | Der unabhängige Cache-Beobachter fand bei Sekunde 27 bereits 392 Einträge und bei Sekunde 29 einen aktiven Controller mit 414 unterschiedlichen URLs. Die ursprüngliche Zeitschranke von 15 Sekunden schloss damit einen später erfolgreichen Aufbau aus. Der Test wartet jetzt auf den Controller und setzt anschließend weiterhin den echten Offlinezustand mit Reload. Desktop bestand im ersten fokussierten Wiederlauf. Phone bestand im einzeln ausgeführten Wiederlauf nach einem Timeout unter paralleler Last. Die gemessene Cache-Dauer ist Teil von R36. |
| Sync-Serienlogik im Entwicklungsstand | `sync-series.spec.ts` bestand unabhängig mit 12 Fällen. Die parallel angeforderten neuen Mehrgeräte-Browserfälle wurden in diesem Lauf wegen eines fehlenden verwalteten Chromium-Pfads vor der Testausführung abgebrochen. Der Lauf zählt daher nur als Nachweis der Serienlogik. |
| Integrierter Prüfstand `index-TVPpnA0_.js`, Chromium Phone | Der vorbereitete Kraftstart erreichte das Startblatt und den Player mit dekodiertem redaktionellem Bild. Die Übungsauswahl behielt die Auswahl beim Filterwechsel und erlaubte das Umordnen. Das Wochenblatt behielt den Tastaturfokus und öffnete nach unterbrochenem Austritt erneut. Alle drei Fälle bestanden. Im ersten Mehrgerätefall traf der frühere Suchausdruck sowohl das Gewichtsfeld als auch das Diagramm. Die Startübertragung war bis dahin geprüft. |

## Belege und Reichweite

- Lokale Reproduktion der fokussierten Fälle siehe [Prüfprotokolle](pruefprotokolle.md). Relevante Suite-Dateien sind [Designsystem](../../tests/design-system.spec.ts), [Trainingsstart](../../tests/trainingStartFlow.spec.ts) und [Workout und Offline](../../tests/universalWorkout.spec.ts).
- Gegenprüfung der Sync-Änderungen führte zu einer zusätzlichen vollständigen Übernahme historischer Serien beim erstmaligen Empfang eines Athletendokuments. Damit bleibt der Fall abgedeckt, in dem das andere Gerät neue Serien nach der Dokumentabfrage schreibt. [Kompatibilität und Seitenwechsel](../../src/lib/supabase/sync.ts) · [synthetische Mehrgeräteprüfungen](../../tests/sync-multidevice.spec.ts)
- Die Prüfung lief ohne echte Supabase-Konten, kontobezogene Freigaben, externe Modelle oder physische Endgeräte. Die vollständige Aktions- und Rollenabnahme bleibt offen. Der Status des GitHub-Gates ist separat in den [Prüfprotokollen](pruefprotokolle.md) festgehalten.
