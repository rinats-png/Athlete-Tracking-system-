# Gegenprüfung des Abgleichs (Codeprüfung mit Nachstellungen)

Stand 22.12.2026, Commit `c53d72e`. Nur nachgestellter Server: keine Abnahme. Alle Befunde offen, bis die Korrekturzweige `cloud/p0-abmelden` und `cloud/p0-bestand` zusammengeführt und erneut geprüft sind.

Gegenprüfung Abgleich, Commit c53d72e (src bis d8e1d3a unverändert). Alles gegen den nachgestellten Server, keine echte Datenbank: das ist keine Abnahme. [App] = eigener Prüfbau im Browser, [Kern] = sync.ts gebündelt in Node. Im Repository nichts geändert.
BEKANNT, unabhängig bestätigt: F1 und F2 [App], F3/F4 [Kern]. Ergänzung zu F3/F4: auch «Aktivitäten löschen» (rein lokal, bis 20000) verdrängt fremde ungesendete Marken; gelöschtes Ergebnis und Training kehren ohne Rückfrage zurück (syncRecords.ts:219).
NEU, BELEGT:
1. KRITISCH, Kontodaten überschrieben [App+Kern]: «Alle Daten löschen», während ein Abgleich läuft. Erwartet: Konto bleibt. Tatsächlich: Name, Notizen, Grösse, Sportart im Konto leer, Lauf meldet ok. Ergebnisse und Trainings blieben. Ursache: der Lauf hält den gemeinsamen Stand im Speicher und liest den leeren Bestand als Änderung (sync.ts:360, 281; AppDataProvider.tsx:1610). Dasselbe im [Kern] beim Leeren des Geräts aus einem anderen Reiter.
2. HOCH, falsches Konto [App]: Zweitschrift ohne Besitzer, Gerätespeicher geräumt, anderes Konto meldet sich an. Erwartet: nicht übernehmen oder fragen. Tatsächlich: ganzer Bestand von A im Konto B (AppDataProvider.tsx:593, ohne ownership keine Prüfung). Eine Korrektur nur beim Abmelden (F1) deckt das nicht ab.
3. HOCH, Verlust und Beispieldaten im Konto [App]: Knopf «Demodaten laden» im eigenen Bestand (sichtbar, wenn der aktive Athlet keine Ergebnisse hat). Ersetzt ohne Rückfrage und Sicherung alles; ungesendetes Training weg, «demo-athlete» im Konto (ProfileScreen.tsx:472, AppDataProvider.tsx:1621).
4. HOCH, Gesundheitsangaben gelöscht [Kern]: Inhaber widerruft, Gerät 1 räumt; Trainer mit Einwilligung trägt danach Schlaf ein; ein zweites oder neues Gerät des Inhabers räumt erneut. Schlafwert auf Server und Trainergerät still weg (sensitiveData.ts:112, «geräumt» gilt je Gerät statt je Widerruf).
5. HOCH, falscher Bestand [Kern]: Beitritt mit «mitnehmen» scheitert, Wahl bleibt gespeichert; später Beitritt auf Gerät 2 mit «behalten». Gerät 1 lädt den Privatkunden ins Team (TeamPanel.tsx:190 schreibt die Wahl vor der Zusage).
6. MITTEL, Gerät nach dem Leeren wieder voll [App]: «Abmelden und Gerät leeren», im zweiten Reiter läuft ein Abgleich. Danach liegen die Athleten wieder auf dem geteilten Gerät (sync.ts, Schreiben ohne Prüfung, ob inzwischen geräumt wurde).
7. MITTEL, kommt nie zur Ruhe [App+Kern]: zwei Geräte löschen offline denselben Eintrag. Danach schreibt jedes Gerät bei jedem Lauf das Dokument neu (5 Runden je 2 Schreibvorgänge; kein Dauerfeuer, nur je Lauf). Ursache: bei gleichem Zähler behält jede Seite ihre Marke (syncRecords.ts:216). Mit Vergleich über «at» in meiner Kopie behoben.
8. MITTEL, Gesundheitsbezug ohne Einwilligung [Kern]: insightState geht ungefiltert hoch, z. B. ruleId «sleep_deviation» (ebenso hrv_/rhr_deviation) mit Zeitraum (syncMerge.ts:293, fehlt in athleteWithoutSensitive). Eintrag von Hand gesetzt; die App schreibt ihn beim Bestätigen oder Verwerfen.
9. MITTEL [Kern]: Athlet anderswo gelöscht; hier liegen Symptome oder zurückgehaltener Schlaf, die nie oben waren. Weg ohne Frage und Sicherung (sync.ts:650-663). Ob das gewollt ist, entscheidet das Produkt.
10. MITTEL [Kern]: Bestand nur mit Profil und Gewicht, Profil geändert, Ab-/Anmelden: Änderung weicht still der Kontofassung (sync.ts:633).
11. MITTEL [Kern, Speichergrenze simuliert]: passt der gemeinsame Stand nicht mehr in den Speicher (im Test 24 % des Bestands), scheitert jeder Lauf mit «unknown», ohne Hinweis (sync.ts:387, useAutoSync).
UNBELEGT: Kennungen ungestückelt in der Abfrage (sync.ts:450): 250 Athleten ergeben 10016 Zeichen URL. Ob der echte Dienst das ablehnt, ist nicht geprüft; bitte im Realstack messen.
IN ORDNUNG [Kern]: Teamwechsel (Beitritt mit/ohne Mitnahme, Entfernung, Wechsel mitten im Lauf) mit Fehler oder Abbruch an jeder Anfrage: 216 Läufe, 0 auffällig. Altdokument Fassung 50 ebenso: 51 Läufe, 0. 5500 Zeilen bei Kappung 1000: vollständig, danach 0 Schreibvorgänge.
Zufallsläufe (2-3 Geräte, offline/verlorene Antwort/Abbruch/500): Original 60 Läufe, 3 auffällig, alle «keine Ruhe» (einer als Nr. 7 bestätigt). Mit korrigierter Zeile 216: 330 Läufe, 0; mit Tagebuch, Körperwerten, Profil und Doppeln 270 Läufe, 1 auffällig (gelöschtes Ergebnis zurück, in dem Lauf gab es eine Rückfrage mit Zufallsantwort; nicht zu Ende verfolgt).
NICHT GEPRÜFT: Migrationen nur gelesen (kein Fehler aufgefallen), nicht ausgeführt; RLS; verschlüsselter Gesundheitsabgleich; zwei gleichzeitig schreibende Reiter nur im Fall 6; bestehende Prüffälle nicht erneut gelaufen.
Nachstellungen: werden mit den Korrekturen als Prüffälle übernommen.

## Nachtrag 22.12.: Stand der Korrekturen auf `cloud/p0-bestand`

Nur nachgestellter Server, keine Abnahme.

| Befund | Stand | Prüffall |
|---|---|---|
| 3 | Knopf entfernt; Beispieldaten werden nie abgeglichen | `tests/sync-bestand.spec.ts` |
| 4 | geräumt wird je Widerruf (`cleared_withdrawal`), nachgelesen und bestätigt | `tests/sync-bestand.spec.ts`, `tests/sync-adressen.spec.ts` |
| 7 | die Marke entscheidet auf beiden Seiten gleich (Zähler, endgültig, spätere Zeit) | `tests/sync-bestand.spec.ts`, `tests/sync-zufall.spec.ts` |
| 8 | Hinweise und Entscheidungen gefiltert; neue Felder fallen auf | `tests/abgleich-felder.spec.ts` |
| 9 | Aufbewahrung in der Sicherung des Ungesendeten, mit Meldung | `tests/sync-bestand.spec.ts` |
| 11 | Hinweis statt stillem Scheitern, nichts geht verloren | `tests/sync-bestand.spec.ts` |
| Adresslänge | am echten Stack bestätigt (200 Kennungen gehen, 250 nicht: 414); Kennungen gehen in Gruppen | `tests/sync-adressen.spec.ts` |

Der offene Zufallsfall («gelöschtes Ergebnis zurück», Saat 79) ist aufgeklärt und kein Fehler: das Gerät schickt ein Ergebnis, die Antwort geht verloren, es löscht es; inzwischen hat ein anderes Gerät das Dokument neu geschrieben. Die App fragt nach, und die Zufallsantwort «den anderen Stand behalten» holt das Ergebnis zurück. Beide Antworten stehen als Prüffall in `tests/sync-zufall.spec.ts`.
