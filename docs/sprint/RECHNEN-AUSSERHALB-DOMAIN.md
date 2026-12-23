# Rechnungen ausserhalb von `src/domain`

Stand 23.12. auf `cloud/b-formeltexte`. Nach Regel 9 gehört Fachlogik nur nach `src/domain`. Diese Liste nennt Stellen in `src/features`, `src/components` und `src/lib`, die ein Ergebnis, ein Urteil oder eine Umrechnung selbst rechnen. Am Code ist nichts geändert, und nichts ist abgenommen.

**So wurde gesucht.** Textsuche nach Rechenzeichen, Summen, Rundungen, Umrechnungszahlen, Tagesrechnungen und Vergleichen mit Schwellen; die auffälligen Stellen sind im Code gelesen. Weggelassen sind Layout, Diagrammachsen, Uhren und reine Zahlenformate. `src/lib/metrics` und `src/lib/scoring.ts` stehen schon in der Mathematikprüfung. Eine Rechnung ohne solche Merkmale kann fehlen.

**Prüftiefe.** «gerechnet» heisst: mit Beispielen nachgerechnet, bei Rechnungen im Bildschirm mit einer Abschrift der Zeile. «gelesen» heisst: Formel gelesen und mit der in `src/domain` verglichen. Im laufenden Bildschirm ist nichts davon geprüft.

## Abweichungen

**S-7, Tempo in der Zusammenfassung nach dem Lauf (mittel; `WorkoutSummaryScreen.tsx:58`).** Das Tempo wird aus der auf ganze Minuten gerundeten Dauer gerechnet. Die gespeicherte Aktivität hat die Sekunden, dort stimmt das Tempo.

| Lauf | Zusammenfassung zeigt | richtig |
|---|---|---|
| 800 m in 2:30 | 3:45 /km | 3:08 /km |
| 1 km in 4:30 | 5:00 /km | 4:30 /km |
| 3 km in 14:30 | 5:00 /km | 4:50 /km |
| 10 km in 49:30 | 5:00 /km | 4:57 /km |

Ab 10 Minuten Dauer sind es höchstens 4,8 %. Vorschlag: die Sekunden aus `RunScreen` mitgeben.

**S-8, Tage bis zum Retest (leicht; `WorkoutSummaryScreen.tsx:52`, `PlanHubScreen.tsx:66`).** Die Planseite zählt bis zum letzten Blocktag (`blockEndDay`), die Zusammenfassung bis zum Tag danach. Ein Block über 6 Wochen ab 5. Januar endet am 15. Februar; die Zusammenfassung rechnet mit dem 16. Beide schreiben «in N Tagen», um einen Tag verschieden.

**S-9, Zahlen mit englischem Tausenderzeichen im CSV-Import (leicht; `lib/csvImport.ts:106`).** «1,234.5» wird 1,2345 und «1,234» wird 1,234. Der Import von Aktivitäten liest dieselben Zellen als 1234,5 und 1234 (`readNumber` in `domain/activityImport.ts`). In den Beispielen (5 km, Kniebeuge) lag der falsche Wert ausserhalb der Grenzen und wurde in der Vorschau aussortiert, nicht still gespeichert. Vorschlag: `readNumber` mitbenutzen, samt Erkennung des Dezimalzeichens über die ganze Datei.

**S-10, Zufuhr für die Energieverfügbarkeit (leicht; `EnergyPanel.tsx:43`).** Das Mittel zählt jeden Tag mit einem Eintrag, auch einen mit 0 kcal (nur Wasser) und den angefangenen heutigen Tag. Die Ernährungsseite und `observedTdee` lassen Tage mit 0 kcal weg; den heutigen Tag zählen auch sie mit, dort aber unter 28 Tagen statt 7. Beispiel: 6 Tage zu 2500 kcal, 500 kcal Training, 60 kg fettfreie Masse ergeben 33 kcal/kg. Mit einem Wassertag werden es 27, mit 400 kcal bis heute Mittag 28. Vorschlag: ein gemeinsames Mittel in `domain/nutrition.ts`, für die Energieverfügbarkeit ohne den laufenden Tag.

**S-11, «gemessen» in der Testbatterie (leicht; `BatteryScreen.tsx:51`).** Die Batterie zählt einen Test fest 42 Tage lang als erledigt, Testkarte und Erinnerungen nach dem selbst gewählten Abstand (`intervalFor`). Bei 90 Tagen Abstand ist ein 60 Tage alter Test auf der Karte «gemessen», in der Batterie offen. Die 42 Tage stehen dort dabei. Vorschlag: `intervalFor` benutzen.

## Doppelt gerechnet, heute gleich

Hier gibt es zwei Stellen für dieselbe Regel. Ändert sich eine, laufen sie auseinander.

| Fundstelle | Rechnung | In `src/domain` | Prüfung |
|---|---|---|---|
| `TestCard.tsx:59`, `PlanRetest.tsx:29` | Alter der Messung in 24-Stunden-Tagen, überfällig ja/nein | `reminders.ts`, `dueTests` | gelesen, gleich. **Vor S-5 beachten:** Wird dort auf Kalendertage umgestellt, müssen beide mit. |
| `TrendChart.tsx:90` | Ausgleichsgerade | `analytics.ts`, `testTrend` | gelesen, gleiche Formel. Auch S-1 (mehrere Messungen je Tag) betrifft beide. |
| `NutritionScreen.tsx:66` | mittlere Zufuhr über 28 Tage | `nutrition.ts`, `observedTdee` | gelesen, gleich |
| `MacroBar.tsx:23`, `openFoodFacts.ts:120` | Energie aus Makros, 4/4/9 | `nutrition.ts`, `kcalFromMacros` | gerechnet (Open Food Facts), gleich |
| `ClockScreen.tsx:205` | Dauer in ganzen Minuten, 1 bis 600 | `activeWorkout.ts`, `measuredMinutes` | gelesen, gleiche Rundung |
| `RunAnalysisScreen.tsx:249` | Warnung ab 5 % fehlender Bilder, Ansicht von vorn | `gait.ts:995`, Ansicht von der Seite | gelesen, gleiche Schwelle |
| `CameraFeedback.tsx:39` | Helligkeit unter 45 ist zu dunkel | nein; `lib/camera/quality.ts:42` | gelesen, gleiche Schwelle |
| `RunsDashboard.tsx:20` | Tempo und Zeit als Text | `runTrack.ts`, `formatPace`; `lib/format.ts` | gerechnet: 299,6 s würde «4:60». Die Eingaben sind heute ganze Sekunden, deshalb ohne Folge. |
| `DiaryScreen`, `NutritionScreen`, `FuelingPanels`, `DecisionForm` | Tag verschieben | `diary.ts`, `shiftDay` | gelesen, gleich |

## Nur ausserhalb von `src/domain`

| Fundstelle | Rechnung | Prüfung |
|---|---|---|
| `TrainingScreen.tsx:95` | Trainingsvolumen der letzten 7 Tage | gelesen, richtig; gleiches Fenster wie `setsPerMuscle` |
| `CoveragePanel.tsx:15` | Abdeckung über alle Achsen als einfaches Mittel | gelesen, richtig |
| `LatestTrend.tsx:56` | Differenz zur Vormessung; das Urteil kommt aus `src/domain` | gelesen, richtig |
| `SportAnalysisScreen.tsx:89` | HYROX-Anteile von Läufen und Stationen | gelesen, richtig |
| `RunsDashboard.tsx:604`, `:213` | Anteile der Pulszonen, stärkster Lauftag | gelesen. Der stärkste Tag und die Jahressumme zählen auch Läufe mit unmöglichem Tempo, die Wochen und Bestzeiten nicht. |
| `FuelingPanels.tsx:182` | Hinweis ab 2 % Masseverlust | gelesen; eine Schwelle im Bildschirm |
| `PersonalBests.tsx:99` | Bestleistung älter als 365 Tage | gelesen; eine Schwelle im Bildschirm |
| `TrendChart.tsx:102` | Messlücke ab dem 1,8-Fachen des mittleren Abstands | gelesen. Bei gerader Zahl von Abständen gilt der grössere der beiden mittleren. |
| `JumpResult.tsx:197` | Zeitunterschied der Füsse gegen den Fehler | gelesen, richtig |
| `RunAnalysisScreen.tsx:73`, `:236` | Schwankung der Bildabstände, km/h in m/s | gelesen, richtig |
| `SportModuleScreen.tsx:161` | m/s in km/h | gelesen, richtig |
| `PunchCounter.tsx:61` | Lautstärke, Grundrauschen, Schlag ab dem 3-Fachen beim Einstellen | gelesen; nicht mit Ton geprüft |
| `CameraCounter.tsx:403` | Telefon steht still | gelesen; nicht mit Kamera geprüft |
| `openFoodFacts.ts:108` | kJ in kcal (4,184), g in mg | gerechnet: 1000 kJ ergeben 239 kcal |
| `lib/format.ts:147` | Pfund, Meilen, Zoll | gerechnet: 100 kg = 220,5 lb, 10 km = 6,21 mi, 100 cm = 39,4 in |
| `lib/format.ts:132` | «vor N Tagen» | gerechnet: vor 13 Stunden heisst immer «gestern». Die Funktion hat keinen Aufrufer. |
| `lib/camera` (`quality`, `noise`, `lag`, `telemetry`, `adaptive`, `energy`) | Bildqualität, Rauschen, Verzögerung, Bildrate, Akku | nachgerechnet, fünf leichte Befunde: [KAMERA-RECHENWEGE.md](KAMERA-RECHENWEGE.md) |

## Empfehlung

Zuerst S-7, weil dort eine falsche Zahl steht. S-5 und S-1 nicht beheben, ohne Testkarte, Wiederholungsplaner und Diagramm mitzuziehen. Danach die Schwellen und Mittelwerte nach `src/domain` holen, sobald die Dateien ohnehin angefasst werden.
