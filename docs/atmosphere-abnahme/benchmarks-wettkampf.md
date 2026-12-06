# Benchmarks und Wettkampfvorbereitung

## Anwendungswege

Unter `/plan/benchmarks` legt der Athlet einen wiederholbaren Standard an. Ablauf, Ausstattung, Bedingungen, Wertungsart, Zeitlimit und optional eine gespeicherte Routine werden als Protokollversion festgehalten. Ein neuer Standard eröffnet eine eigene Vergleichsgruppe. Ein umbenannter Benchmark behält die Vergleichsgruppe. Ergebnisse zeigen Variante, Bedingungen und Abschlussstatus. Der persönliche Bestwert verwendet nur abgeschlossene Versuche mit identischer Version, Variante und Bedingungen. Zeitwertungen vergleichen kleinere Werte zuerst, Runden zählen vor verbleibenden Wiederholungen.

Ein Benchmark kann auf eine bestehende protokollierte Kraft- oder Blockeinheit verweisen. Er erfasst damit eine Wertung zu einem bestehenden Training. Zeit, Runden, Wiederholungen, Distanz und ein erfasstes Zeitlimit aus der referenzierten Blockeinheit sind beim Eingeben sichtbar. Die Trainingsdaten bleiben am ursprünglichen Eintrag. Der Nutzer ordnet die Benchmarkwertung und ihre Bedingungen ausdrücklich zu.

Unter `/wettkampf` verbindet die App den vorhandenen Wettkampftermin mit Saison, Format, Wertungsklasse, eigener Zielzeit und dem hinterlegten Trainingsrahmen. Die Disziplin bringt ihre eigenen Messachsen und Kerntests mit. Die HYROX-Ansicht unterscheidet Wettkampf, Training, Schätzung, Ersatzmessung und fehlende Werte. Der Nutzer kann die Zeiten einer bestehenden Simulation übernehmen. Diese bleiben als Trainingsmessung gekennzeichnet. Die Summe eines tatsächlichen Rennens setzt alle acht Laufabschnitte, alle acht Stationen und Roxzone aus demselben Eintrag voraus.

Unter `/plan/pfade` verbindet der Athlet eine Ausgangsmessung, einen bereits übernommenen Trainingsplan und einen gewählten Kerntest. Abschluss und Retest haben getrennte Datumsfelder. Ein geplanter Retest erscheint im vorhandenen Trainingskalender. Ein erledigter Block ändert keine Messwerte und erzeugt keine Prognose.

## Datenvertrag und Freigabegrenzen

Gerätedaten verwenden Schema 49. Bestehende Datensätze erhalten dokumentierte leere Vorgaben. Die JSON-Sicherung enthält die gerätelokalen Benchmarks, Entwicklungsblöcke, Wettkampfprofile, Trainingskontexte, Routinen und Routinehistorie. Die Kontodokumente behalten Schema 48. Der Schreibpfad lässt gerätelokale Felder aus und setzt Dokumente einer unbekannten höheren Version aus. Die alten zeilenbasierten Zeitreihenverträge sind erhalten.

Die Bibliothek unterstützt eigene Workoutstandards. Ein kuratierter Katalog mit geklärten Protokollrechten und sportfachlicher Freigabe bleibt offen. Gleiches gilt für eine fachlich validierte Rennprognose, automatische Wettkampfpfade, offizielle versionierte Lastvorgaben pro Division und eine Synchronisierung der neuen Gerätedaten zwischen Kontogeräten. Die Entwicklungsfassung bietet dafür manuelle Protokolle und den bestehenden Planwahlpfad an.

## Prüfungen

- Vier gezielte Playwright-Domaintests prüfen Filter für Bestwert und Retest, Erhaltung alter Protokolle, Herkunft und Vollständigkeit von HYROX-Splits und die beiden Datenformate (lokal 49, Konto 48).
- Der Chromium-Ablauf im Smartphone-Viewport erfasste drei Ergebnisse, trennte die skalierte Variante, prüfte die Fortsetzung nach Neuladen und durchlief anschließend den Kalendereinstieg. Die Versuchserfassung lief bei getrennter Browserverbindung.
- Die unabhängige Chromium-Abnahme aus `../qa/workflows-chromium-4459-wettkampf-korrigiert.json` bestätigte die teilweise HYROX-Ausgangsmessung, sichtbar unvollständige Abdeckung und den Entwicklungsblock mit Retest-Termin im stabilen Build auf Port 4459.
- Die 34 reinen Verfahren aus `sync-series`, `athleteDeletion`, `persistence` und `storeSchema48` waren erfolgreich. Geprüft wurden unter anderem Zeitreihen-Zusammenführung, jüngere Einträge, Löschmarkierungen, Altbestände bis v1 und Wiederherstellung aus Sicherungen. Vier alte Browserfälle brauchten nach Unterbrechungen am laufend aktualisierten Entwicklungsserver einen erneuten Lauf. Alle vier waren danach im stabilen Chromium-Prüfbau auf Port 4459 erfolgreich. Damit waren alle 38 Prüfungen der vier Prüfsuiten erfolgreich.
- Der vollständige gezielte Lauf in `tests/workout-benchmarks.spec.ts` war gegen den stabilen Chromium-Prüfbau auf Port 4459 erfolgreich (7 von 7). Unter den drei Browserfällen ist ein ausdrücklich simulierter Abgleich. Der Browser holte ein v48-Dokument, behielt lokale Inhalte, sandte weiterhin v48 ohne neue Gerätedaten und überschrieb ein simuliertes v50-Dokument nicht. Der Test benutzte abgefangene `.supabase.co`-Anfragen und kein echtes Konto.
