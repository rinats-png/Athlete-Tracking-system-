# Rechenwege: Nachtrag zur Mathematikprüfung

Stand 23.12.2026. Die [Mathematikprüfung](MATHEMATIK-PRUEFUNG.md) vom 22.12. führt 342 Rechenwege am Stand `2df30430`. Hier stehen die Wege, die seither neu sind. Die Zuordnungsmatrix liest beide Listen.

**So wurde gezählt.** Verglichen wurden alle Funktionen und Konstanten auf oberster Ebene in `src/domain`, `src/lib/metrics`, `src/lib/scoring.ts` und `src/data` zwischen `2df30430` und diesem Zweig, dazu neue Kennzahlen in den Testdefinitionen. Aufgenommen ist, was rechnet, schwellt, rundet oder zählt; was zusammen eine Regel bildet, zählt einmal. Nicht aufgenommen sind reine Auswahl- und Ja/Nein-Funktionen.

- F-01 bis F-17: neue Dateien
- F-18 bis F-35: ältere Dateien
- F-36, F-37: Testdefinitionen

Nicht gezählt sind Rechnungen, die nur umgezogen sind (Brick-Tempo B-23b, Schwimmzeiten B-25, Monotonie C-04 und C-28, CS im Sportmodul B-35 und B-36), und Regeln, die unter alter Nummer strenger wurden, zum Beispiel C-05: Das Belastungsverhältnis verlangt heute 28 bekannte Tage. **Grenze der Zählung:** Eine neue Rechnung mitten in einer schon vorhandenen Funktion fällt so nicht auf. Rechnungen in Bildschirmen, Bausteinen und `src/lib` zählen nicht mit; sie stehen in [RECHNEN-AUSSERHALB-DOMAIN.md](RECHNEN-AUSSERHALB-DOMAIN.md).

| Nr. | Rechenweg | Datei | Ergebnis |
|---|---|---|---|
| F-01 | Hinweis zum Sprungprofil: Zusatzlast unter 25 % des Körpergewichts | `domain/entryHints.ts` | geprüft (23.12.), 2 Grenzfälle |
| F-02 | Hinweis: Puls nach einer Minute höher als am Ende | `domain/entryHints.ts` | geprüft (23.12.), 2 Grenzfälle |
| F-03 | Fliegende 20 m aus zwei Zwischenzeiten | `domain/flyingSplits.ts` | geprüft (23.12.), 2000 Zufallspaare |
| F-04 | Stufen der Gruppengrösse (30, 50, 120, 200, 400) | `domain/groupSize.ts` | geprüft (23.12.), alle Grenzen |
| F-05 | Viertel der Gruppe | `domain/groupSize.ts` | geprüft (23.12.), alle Grenzen |
| F-06 | 95-%-Bereich eines Rangs (Wilson) | `domain/rankDisplay.ts` | geprüft (23.12.), 500 Fälle gegen die quadratische Gleichung |
| F-07 | Rang nur auf Marken der Quelle, sonst Spanne | `domain/rankDisplay.ts` | geprüft (23.12.), Ränge 10 bis 90 gegen fünf Marken |
| F-08 | Seitenunterschied beim 505 gegen die eigene Schwankung | `domain/sideDifference.ts` | geprüft (23.12.), Fehlalarm 4,1 % in 6000 Reihen |
| F-09 | Termin der nächsten Messung am Ergebnis | `domain/outlook.ts` | offen: abweichend (S-5) |
| F-10 | Abstand zum Ziel gegen die Schwankung | `domain/evaluation.ts` | geprüft (23.12.), Fehlalarm 4,5 % in 2000 Reihen |
| F-11 | Grenzen berechneter Werte beim Import | `domain/derivedLimits.ts` | geprüft (23.12.), 39 Tests, 51 682 zufällige gültige Eingaben |
| F-12 | Vorbehalt «nicht ausbelastet» unter RPE 8 | `domain/testEffort.ts` | geprüft (23.12.), RPE 7, 7,9 und 8 |
| F-13 | Tragetest: Last und Strecke passen zur Durchführung | `domain/variantCheck.ts` | geprüft (23.12.), 5 Fälle |
| F-14 | Mehrfachsprung: Index passt zu Höhe und Kontaktzeit | `domain/variantCheck.ts` | geprüft (23.12.), Höhen 5 bis 60 cm |
| F-15 | Bosco: mittlere Flugzeit ab 1 s ist ein Eingabefehler | `domain/resultCaveats.ts` | geprüft (23.12.), 0,99, 1,00 und 1,01 s |
| F-16 | Gespeicherte Werte nach heutiger Regel, Toleranz 0,002 | `domain/storedRules.ts` | geprüft (23.12.), Abweichung 0, 0,0019 und 0,0021 |
| F-17 | Gewichtsklassen im Kraftdreikampf, unter 120 Personen nur der Median | `data/referenceBase/openpowerlifting.ts` | geprüft (23.12.), 5 Klassengrenzen; Median-Regel nur gelesen |
| F-18 | Bekannte und unbekannte Tageslast, letzter abgeschlossener Tag, Wochenlast | `domain/diary.ts` | geprüft (23.12.), 600 Zufallstagebücher |
| F-19 | Fehlende Tage im Lastvergleich | `domain/diary.ts` | geprüft (23.12.), 600 Zufallstagebücher |
| F-20 | CS verworfen unter 70 % des Tempos im längsten Lauf | `domain/fieldPhysiology.ts` | geprüft (23.12.), 2000 Laufpaare |
| F-21 | Punkte des Sprungprofils, Mindestabstand 0,5 cm | `domain/fieldPhysiology.ts` | geprüft (23.12.), 4 Grenzfälle |
| F-22 | Lauf über VDOT 90 gilt als Messfehler | `domain/runMetrics.ts` | geprüft (23.12.), 5 km knapp darüber und darunter |
| F-23 | SJFT-Index unter 6,9 gilt als Eingabefehler | `domain/referenceSelection.ts` | geprüft (23.12.), Herleitung ergibt 6,91 |
| F-24 | Ersatz falsch gelesener Strecken (Faktor 1000) | `domain/activityImport.ts` | geprüft (23.12.), 2 Fälle |
| F-25 | Eingabefehler über 1 s Flugzeit je Sprung | `domain/validation.ts` | geprüft (23.12.), 0,99, 1,00 und 1,01 s |
| F-26 | Gemessene Achsen ohne Einstufung verhindern den Gesamtwert | `domain/performanceScore.ts` | geprüft (23.12.), 3 Fälle |
| F-27 | Heatmap: gemessene Achsen ohne Einstufung | `domain/groupHeatmap.ts` | geprüft (23.12.), 2 Fälle |
| F-28 | Messungen in anderer Ausführung neben dem Ziel | `domain/testGoal.ts` | geprüft (23.12.), 1 Fall |
| F-29 | Zahl der erfassten Kampfrunden | `domain/protocolMatch.ts` | geprüft (23.12.), 1 Fall |
| F-30 | Untergrenze der Kohlenhydrate über 150 min als eigene Setzung | `domain/fueling.ts` | geprüft (23.12.), 150 und 151 min |
| F-31 | Dezimalzeichen einer Datei erkennen | `domain/activityImport.ts` | geprüft (23.12.), 8 Schreibweisen; Erkennung über mehrere Werte nur gelesen |
| F-32 | Bildabstand bei Bildausfall | `domain/gaitTimebase.ts` | geprüft (23.12.), 3 Zeitreihen |
| F-33 | Rauschen für das Fehlerband beim Gang, Obergrenze 25 px | `domain/gaitSynthetic.ts` | offen: Regel gelesen, nicht gerechnet |
| F-34 | Ableseschritt beim Leistungserhalt | `domain/durability.ts` | offen: Regel gelesen, nicht gerechnet |
| F-35 | Form erst ab 28 Tagen Verlauf | `domain/runMetrics.ts` | offen: Regel gelesen, nicht gerechnet |
| F-36 | Langsamere Seite beim 505 | `data/testCatalog*.ts` | offen: Formel gelesen, nicht gerechnet |
| F-37 | Griffkraft als Mittel beider Hände | `data/testCatalog*.ts` | offen: Formel gelesen, nicht gerechnet |
