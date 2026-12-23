# Rechenwege: Nachtrag zur Mathematikprüfung

Stand 23.12.2026. Die [Mathematikprüfung](MATHEMATIK-PRUEFUNG.md) vom 22.12. führt 342 Rechenwege am Stand `2df30430`. Hier stehen die Wege aus Dateien, die seither in `src/domain` und `src/data` neu sind. Die Zuordnungsmatrix liest beide Listen.

Nicht aufgeführt sind Rechnungen, die nur umgezogen sind: Brick-Tempo (B-23b), Prüfung der Schwimmzeiten (B-25), Monotonie (C-04, C-28). Ob in älteren Dateien Rechnungen dazugekommen sind, ist **nicht** geprüft; die Summe heisst deshalb nicht «alle Rechnungen der App».

| Nr. | Rechenweg | Datei | Ergebnis |
|---|---|---|---|
| F-01 | Hinweis zum Sprungprofil: Zusatzlast unter 25 % des Körpergewichts | `domain/entryHints.ts` | geprüft (23.12.), 2 Grenzfälle |
| F-02 | Hinweis: Puls nach einer Minute höher als am Ende | `domain/entryHints.ts` | geprüft (23.12.), 2 Grenzfälle |
| F-03 | Fliegende 20 m aus zwei Zwischenzeiten | `domain/flyingSplits.ts` | geprüft (23.12.), 2000 Zufallspaare |
| F-04 | Stufen der Gruppengrösse (30, 50, 120, 200, 400) | `domain/groupSize.ts` | geprüft (23.12.), alle Grenzen |
| F-05 | Viertel der Gruppe | `domain/groupSize.ts` | geprüft (23.12.), alle Grenzen |
| F-06 | 95-%-Bereich eines Rangs (Wilson) | `domain/rankDisplay.ts` | geprüft (23.12.), 500 Fälle gegen die quadratische Gleichung |
| F-07 | Rang nur auf Marken der Quelle, sonst Spanne | `domain/rankDisplay.ts` | offen: Regel gelesen, nicht gerechnet |
| F-08 | Seitenunterschied beim 505 gegen die eigene Schwankung | `domain/sideDifference.ts` | geprüft (23.12.), Fehlalarm 4,1 % in 6000 Reihen |
| F-09 | Termin der nächsten Messung am Ergebnis | `domain/outlook.ts` | offen: abweichend (S-5) |
| F-10 | Abstand zum Ziel gegen die Schwankung | `domain/evaluation.ts` | offen: noch nicht unabhängig gerechnet |
| F-11 | Grenzen berechneter Werte beim Import | `domain/derivedLimits.ts` | offen: noch nicht unabhängig gerechnet |
| F-12 | Vorbehalt «nicht ausbelastet» unter RPE 8 | `domain/testEffort.ts` | offen: Regel gelesen, nicht gerechnet |
| F-13 | Tragetest: Last und Strecke passen zur Durchführung | `domain/variantCheck.ts` | geprüft (23.12.), 5 Fälle |
| F-14 | Mehrfachsprung: Index passt zu Höhe und Kontaktzeit | `domain/variantCheck.ts` | geprüft (23.12.), Höhen 5 bis 60 cm |
| F-15 | Bosco: mittlere Flugzeit ab 1 s ist ein Eingabefehler | `domain/resultCaveats.ts` | offen: Regel gelesen, nicht gerechnet |
| F-16 | Gespeicherte Werte nach heutiger Regel, Toleranz 0,002 | `domain/storedRules.ts` | offen: im Ablauf angesehen, Toleranz nicht gerechnet |
| F-17 | Gewichtsklassen im Kraftdreikampf, unter 120 Personen nur der Median | `data/referenceBase/openpowerlifting.ts` | geprüft (23.12.), 5 Klassengrenzen; Median-Regel nur gelesen |
