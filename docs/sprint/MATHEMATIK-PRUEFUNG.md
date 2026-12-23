# Mathematische Gesamtprüfung

Stand 22.12.2026, Prüfstand `cloud/integration` `2df30430`: alle 326 Prüffälle wie erwartet, Teil D zusätzlich auf `71ced1e3` (Teile A bis D zuerst auf `4f2df7c3` nachgerechnet, Teil E auf `eebf016d`, danach wiederholt; C-35, C-48, C-52, C-76, B-78 und D-18 nach den neuen Schutz- und Schwellenregeln neu hergeleitet). Prüfer: KI-Sitzung «Unabhängige Abnahme»,
hat nichts davon gebaut.
Nachtrag 23.12.2026: die 16 zuletzt offenen Wege auf `80a82696` nachgerechnet, Prüfer: KI-Sitzung «Bewertung», hat an diesen 16 nicht mitgebaut. Die übrigen Wege sind dabei nicht erneut gelaufen.
**Keine menschliche Fachprüfung.** Am Produktcode wurde nichts geändert.

## Ergebnis

**Alle 342 Rechenwege unabhängig nachgerechnet: 299 stimmen, 43 weichen ab.** Bei neun Wegen der Bild- und Kameraauswertung gilt das nur für die
Rechnung: Wie gut die Erkennung echte Aufnahmen trifft, ist ohne Referenzaufnahmen nicht prüfbar (siehe «Nachtrag: die letzten 16»).

| Teil | Bereich | Wege | geprüft | abweichend | offen | Prüffälle |
|---|---|---|---|---|---|---|
| A | Bewertung und Statistik | 77 | 71 | 6 | 0 | `tests/mathematik-a.spec.ts` |
| B | Kennzahlen aus Testeingaben | 100 | 92 | 8 | 0 | `tests/mathematik-b.spec.ts`, `-f` |
| C | Belastung, Erholung, Lauf, Ernährung, Training | 80 | 64 | 16 | 0 | `tests/mathematik-c.spec.ts`, `-f` |
| D | Import, Uhr, Übersicht, Geometrie | 61 | 50 | 11 | 0 | `tests/mathematik-d.spec.ts`, `-f`, `-f-oberflaeche` |
| E | Satzformen, neue Uhrformen, Kampfrunde, Wiedereinstieg | 24 | 22 | 2 | 0 | `tests/mathematik-e.spec.ts`, `-f-oberflaeche` |
| | **Summe** | **342** | **299** | **43** | **0** | |

**Was das heisst und was nicht:**

- «Geprüft»: Eine eigene Rechnung, neu geschrieben aus der Quelle, dem Lehrbuch oder der dokumentierten Regel, liefert dasselbe wie die App, auch an den genannten Grenzen. Der Sollwert kommt nie aus einer Funktion der App. Ausnahme: Ausgangswerte wie Messfehler (SEM) und Koeffizienten der Näherungen sind teils dem Code entnommen und hier nicht erneut an der Primärquelle gelesen.
- Bei «Regel der App» ist nur belegt, dass der Code die beschriebene Regel richtig rechnet, nicht dass die Regel fachlich richtig ist. Ob die Formeln der Literatur entsprechen, steht in [formeln.md](../forschung/formeln/formeln.md); dort als Abweichung Geführtes gilt weiter, auch wenn der Weg hier «geprüft» heisst (Beispiel: Laufbelastung Nr. 18).
- Ein abweichender Grenzfall ist als eigener Weg gezählt, damit er nicht im geprüften Hauptweg verschwindet.
- Mehrfach erfasste Wege zählen einmal (31 Einträge aus Teil B entfallen, sie stehen in A, C oder D). Bilderkennung ist je Bereich ein Eintrag, keine Zahl einzelner Formeln.
- Wirksamkeit: In jedem Teil wurden Sollwerte absichtlich verfälscht (z. B. n statt n−1, Epley 31 statt 30, 1,96 statt t); die zugehörigen Fälle wurden rot. Verfälscht wurde die Nachrechnung, nicht der Produktcode.
- Abweichungen stehen als `test.fail(true, 'Mangel M-…')` und werden von selbst rot, sobald sie behoben sind.

## Nachtrag 23.12.2026: Stand der Korrekturen

Die Tabellen unten beschreiben den Prüfstand. Auf `cloud/s-korrektur-3` sind behoben: M-A01–A03, B25, B49, C03–C05, C14, C15, D03, D05–D07, E01, E02 (M-B11 im Registerzweig). Als Mangel markiert bleiben die Fälle, die in `tests/mathematik-*.spec.ts` noch `test.fail` tragen. Die ersten 15 sind gegengeprüft (Bericht auf dem Zweig der Prüfsitzung); M-C14 und die Nachbesserungen R1, R3–R6 sind in zwei weiteren Runden gegengeprüft (`cloud/s-k3-pruefung`); offen blieben Darstellungsreste, keine Rechenfehler.

## Abweichungen

Alle am Code nachgeprüft. «Bekannt» heisst: steht schon in formeln.md und ist nicht behoben.

### Schwer

Keine offen. **M-D02** (Laufimport mit Dezimalkomma) ist behoben und auf `71ced1e3` nachgeprüft: In 4000 Zufallsdateien stimmt jede Strecke, oder die App fragt nach (`abnahme-laufimport`, am alten Code rot).

### Mittel

| Mangel | Was passiert | App · richtig | Fundstelle |
|---|---|---|---|
| M-A04 | Wiederholungstests gelten als «1RM aus vielen Wiederholungen geschätzt» und «mit Vorbehalt»; im Browser belegt | 25 Klimmzüge: Vorbehalt · keiner | `dataQuality.ts:72` |
| M-C12 | Reserve über 5 wird im Trainingslog verworfen, ein lockerer Satz ergibt ein 1RM und kann Bestwert werden | 100 kg × 5, Reserve 7: 116,7 kg · keine Schätzung | `setLog.ts:103` |
| M-D04 | «AMRAP−2» (so viele wie möglich minus 2) aus mitgelieferten Plänen wird mit 2 Wiederholungen vorbelegt; wer nur bestätigt, protokolliert falsch | 2 · leer | `library.ts:530` |
| M-C13 | Eigene Einheiten: zugesagt sind höchstens ±30 % | 2 Sätze, +20 %: 3 Sätze (+50 %) · höchstens 2,6 | `ownAdaptation.ts:108` |
| M-D01 | GPX mit ausgeschaltetem Gerät: Der Sprung zwischen zwei Abschnitten zählt als gelaufen | 20 237 m · 222 m | `activityFiles.ts:452` |
| M-C02 | Akut/chronisch: Tage vor Beginn des Tagebuchs zählen als Ruhe (bekannt, Nr. 30) | 14 gleiche Tage: 2,0 · 1,0 | `diary.ts:147` |
| M-C06 | HRV: Ist der erste Schlag ein Ausreisser, verwirft die Regel alle folgenden (bekannt, Nr. 36) | 1 von 91 gültig · 90 | `hrv.ts:114` |
| M-C14 | Laufprognose nennt nur den stärksten Lauf; eine Grenze der Spanne stammt aus einem anderen, bis 365 Tage alten Lauf | 2550 s aus altem Lauf · 2502 s | `runMetrics.ts:142` |
| M-A06 | Vergleich mit dem eigenen Durchschnitt erscheint zu früh (LEISTUNGSBEWERTUNG.md Nr. 4: ab der fünften Messung) | ab der dritten · ab der fünften | `performanceAssessment.ts:223, 239` |
| M-E02 | Supersatz aus drei Übungen, die mittlere wieder gelöst: Vor der letzten Runde schickt die App ohne Pause zur gelösten Übung | dritter Satz von Übung 1, dann Übung 2 · dann Übung 3 | `superset.ts` `nextPart` |
| M-A05 | Grösster Hebel: gezählt werden verschiedene Tests, genannt werden Messungen; die Belegstufe hängt daran | 5 Cooper-Tests: 1, «schwach» · 5 | `requirementGap.ts:95` |
| M-D05, M-D06, M-D07, M-C15 | Unsicherheitsbänder der Videoanalyse rechnen bei wenigen Wiederholungen mit 1,96 statt mit der t-Verteilung; Unterschiede gelten zu früh als echt. `gaitProfile.ts` macht es richtig | n = 3: ±4,5° · ±9,9°; Abdeckung des Streuungsanteils 83 % · 95 % | `motionRecord.ts:241, 275, 464`, `gait.ts:1016, 1035` |
| M-B39 | Tippfehler: erste 30 s grösser als die Gesamtzahl | Ermüdungsindex 100 % · keine Zahl | `testDeriveShared.ts:31` |
| M-B25 | Schwimmschwelle schneller als das eigene 200-m-Tempo | 75 s/100 m · keine Zahl | `testCatalogExtended.ts:38` |
| M-B11 | Sayers-Leistung auch für den Sprung mit Anlauf (bekannt, Nr. 2) | 5818 W · keine Zahl | `derive.ts:75` |
| M-B35 | Critical Speed im Sportmodul ausserhalb von 2 bis 15 Minuten (bekannt, Nr. 37) | 2,82 m/s · keine Zahl | `sportModule.ts:117` |
| M-C10 | Schweissrate ohne eingetragene Trinkmenge (bekannt, Nr. 24) | 0,5 l/h · nicht bestimmbar | `fueling.ts:140` |
| M-C11 | Sprung der Kohlenhydratspanne bei 150 Minuten (bekannt, Nr. 23) | 151 min, 48 g/h: «unter der Spanne» · bei 150 min «in der Spanne» | `fueling.ts:116` |

### Gering

| Mangel | Was passiert | Fundstelle |
|---|---|---|
| M-A01 | 18-Monate-Fenster des Netzdiagramms endet an Monatsenden bis zu 3 Tage zu früh | `scoring.ts:133` |
| M-A02 | Median im Gruppenbericht bei gerader Personenzahl auf ganze Punkte gerundet (50 und 51: 51 statt 50,5) | `groupCompare.ts:244` |
| M-A03 | Gruppenmuster schon ab 49,5 % statt 50 % (erst ab 101 Personen) | `groupHeatmap.ts:108` |
| M-B05 | Sinclair Frauen: b aus dem Zyklus 2017–2020 statt 2021–2024 (bekannt, Nr. 26), rund 0,1 Punkte bei 100 kg | `strength.ts:68` |
| M-B49 | Schlagzähler: oberer Mittelwert statt Median bei gerader Zahl (Vorschaufunktion) | `punchCounter.ts:40` |
| M-B58 | «-0,0 s» bei sehr kleinen negativen Zeiten, derzeit ohne Aufrufer | `format.ts:145` |
| M-C01, M-C04, M-C05 | Runden vor dem Vergleich: Lastsprung bei 30,03 %, Befinden bei 0,96 Punkten, HRV bei 59,6 s und 5,03 % falsch eingeordnet | `load.ts:153`, `checkin.ts:76`, `hrv.ts:136` |
| M-C03 | HRV-Messung zählt zum UTC-Tag: in Mitteleuropa zwischen 0 und 2 Uhr zum Vortag, weiter östlich auch morgens | `readinessContext.ts:147` |
| M-C07 | Abgelehnte HRV-Messung zeigt trotzdem einen Ruhepuls; gespeichert wird er nicht (bekannt, Nr. 36) | `hrv.ts:136` |
| M-C08 | «Monotonie 0», wenn sie nicht berechenbar ist (bekannt, Nr. 29) | `runFinding.ts:119` |
| M-C09 | Pulszonen über 365 Tage, Text sagt 12 Wochen (bekannt, Nr. 21) | `runMetrics.ts:492` |
| M-E01 | Übung mit der davor verbinden, obwohl sie schon mit der danach verbunden ist: Die untere fällt ohne Hinweis aus dem Supersatz. In den Unterlagen steht dazu keine Regel; Erwartung ist unsere Auslegung | `superset.ts` `toggleSupersetWithPrevious` |
| M-D03 | RPE 9,5 aus einem Import wird Reserve 1 statt 0 | `workoutImport.ts:204, 245` |

| M-B53b | Referenzwiederholungen: «Median der übrigen Versuche» enthält den geprüften Versuch selbst. 70°, 90°, 100°: keiner fällt weg, richtig fiele 70° weg (25° Abstand zu 95°, Grenze 23,75°). «Übrige» lässt sich auch als «nach dem Aussortieren noch übrig» lesen; dann ist nur der Kommentar zu klären | `referenceReps.ts:111`, `referenceRecord.ts:29` |
| M-C78 | Bildwiederholrate: erste passende statt nächste übliche Rate; 50 Hz wird 48, 75 Hz wird 72. Betrifft die Anzeige und die Gerätekennung, nicht die Reaktionszeit | `reactionTime.ts` `refreshHz` |
| M-D54 | Zwischenwert genau auf dem ersten Bild ist leer (NaN), auf dem letzten Bild steht der Wert | `gaitSignals.ts` `valueAt` |
| M-D73 | Wochenrückblick und Montagsbericht zählen Messungen nach dem UTC-Tag, das Fenster ist nach dem Ortstag gebildet: New York 20:00 Uhr fehlt heute (App 0, richtig 1) | `weekReview.ts:46` |
| M-D75 | Unruhe der Rumpfpunkte: oberer mittlerer Wert statt Median bei gerader Zahl (0,020 statt 0,0175); geht in die Wahl des Kameramodells ein | `lib/camera/adaptive.ts` `torsoJitter` |
| M-D86 | Zeiteingabe zeigt 119,999 s als «1:60» | `DurationField.tsx` |
| M-D86b | Zeiteingabe: −1 Minute, dann 70 Sekunden ergibt 10 s statt keinen Wert | `DurationField.tsx` `push` |
| M-D87 | Spannen mit zwei Dezimalkommas: «72,5–77,5 % 1RM» wird 5 bis 5 statt 72,5 bis 77,5. In den mitgelieferten Plänen kommt das nicht vor | `library.ts` `parsePct1rm`, `parseAmount` |
| M-D87b | «2,5 min» wird im Player 120 s statt 150 s. In den mitgelieferten Plänen kommt das nicht vor | `library.ts` `plannedDose` |

## Nachtrag: die letzten 16

Stand 23.12., Zweig cloud/b-formelrest: M-B53b, M-C78, M-D54, M-D73, M-D75, M-D86, M-D86b, M-D87, M-D87b und M-C03 sind behoben, die Markierungen entfernt (nicht abgenommen).

Prüffälle: `tests/mathematik-f.spec.ts` (54, ohne Browser) und `tests/mathematik-f-oberflaeche.spec.ts` (7, Chromium im Telefonformat, ein Arbeiter).
Alle 61 wie erwartet, darunter 9 als bekannte Abweichung. Hat ein Weg eine Abweichung, zählt hier der ganze Weg als abweichend; alles andere an ihm stimmt.

- **Wirksamkeit, anders als in den Teilen A bis E:** In einer Kopie wurde der Produktcode an 28 Stellengruppen verfälscht (z. B. 1,96 zu 2,06, 5 % zu 6 %, n−1 zu n); jedes Mal wurde mindestens ein Fall des Wegs rot. Bei den drei Bildschirmwegen wurde je ein Sollwert verfälscht. Ohne Markierung scheitern alle neun Abweichungen an der genannten Zahl, keine an einem Absturz.
- **Quellen:** Grundlage waren Lehrbuchformeln und die im Code oder in den Unterlagen beschriebene Regel. Einzelne Literaturstellen nennt der Code (Reaktionstest: Deary, Liewald & Nissan 2011; Hantelneigung und Haltepunkt: Hartley & Zisserman, Elliott u. a. 1989; Bewegungsmodelle: Drillis & Contini 1966; Biomechanik: `biomech/sources.ts`). Sie wurden hier **nicht an der Primärquelle gelesen**; beim Reaktionstest verlangt der Code das selbst noch.
- **Für gewählte Grenzen keine Quelle im Code gefunden,** zum Beispiel 35° Mindestumfang, 60 % Sichtbarkeit, 8 s zwischen Hinweisen, ±25 % und ±50 % bei Referenzwiederholungen. Belegt ist nur, dass der Code diese Regeln rechnet.
- **Nicht belegt, weil Referenzaufnahmen fehlen:** wie genau die Erkennung an echten Aufnahmen ist. Das gilt für B-17f, C-72, C-73, D-53, D-54, D-55, D-61, D-74 und D-75. Gerechnet wurde mit künstlichen Bewegungen, deren Wahrheit bekannt ist.
- **Nicht einzeln nachgerechnet:** Suche und Verfolgung der Hantelscheibe im Bild (C-72), Erkennung der Bodenkontakte beim Lauf (C-73), die Grenzwerte jeder einzelnen Übung (D-55).

## Hinweise ohne Mangelstatus

- `studentT975At` liegt bei gebrochenen Freiheitsgraden bis 1,6 % (Kommentar: 1,5 %) über dem genauen Wert, also auf der vorsichtigen Seite.
- Ein Wert genau bei −1 Standardabweichung (15,87 %) gilt als «schwach», weil die Schwelle 15,9 ist.
- CSV-Import: Die Einheit der Distanz gilt für die ganze Spalte; Schwimmzeilen in Metern neben Läufen in Kilometern wären um den Faktor 1000 falsch. Aus dem Code gelesen, nicht nachgestellt.
- «Tempo bei gleichem Puls» bleibt leer, wenn alle Läufe ab 4,9 km gleich schnell sind, weil dann alle als Rennen gelten. Beobachtet, nicht als Mangel gewertet.

- EMOM ohne einen einzigen Haken zählt alle abgelaufenen Minuten als Runden; der Kopfkommentar von `workoutClock.ts` sagt, sie zählten nur angetippt.
- `SetLogger.tsx` zählt erledigte Aufwärmsätze beim Wechsel im Supersatz mit; hat nur eine Übung welche, kann die Reihenfolge verrutschen. Nur gelesen, nicht nachgestellt.
- «Wiedereinstieg» ist nur als Rechenlogik geprüft, es gibt keine Oberfläche.

## Alle Rechenwege

### Teil A: Bewertung und Statistik

| Nr. | Rechenweg | Datei | Formel | Quelle | Nachrechnung · Grenzfälle | Ergebnis |
|---|---|---|---|---|---|---|
| A-01 | t-Quantil 97,5 %, Tabelle df 1–30 | `domain/studentT.ts:8` | Tabellenwerte | Lehrbuch (t-Verteilung), keine Quelle im Code | Dichte mit Simpson integriert und halbiert, 30 Werte · df 0, negativ, <1, NaN | geprüft |
| A-02 | t-Quantil über df 30 | `domain/studentT.ts:14` | Cornish-Fisher um z=1,959964 | Lehrbuchnäherung, keine Quelle im Code | gegen eigene Integration, 230 Werte · Übergang bei 31 | geprüft |
| A-03 | t-Quantil bei gebrochenem df | `domain/studentT.ts:27` | linear in 1/df | Regel der App | 207 df-Werte der App (n 4–210) und 200 Zwischenwerte · df<1 | geprüft |
| A-04 | Streuung aus Folgedifferenzen und Satterthwaite-df | `domain/change.ts:152` | s²=Σd²/(2(n−1)); df=2(n−1)²/(3n−4) | von-Neumann-Schätzer / Satterthwaite, keine Quelle im Code; formeln.md Nr. 28 (Festlegung der App) | eigene Summe; df aus der Kovarianzmatrix der Differenzen; 300 Reihen; Fehlalarm-Simulation 6×40000 · n<4, NaN/Infinity, gleiche Werte, Reihenfolge | geprüft |
| A-05 | Nachweisgrenze (kleinste nachweisbare Veränderung) | `domain/change.ts:168` | max(t·s·√(1/m+1/k), Ableseschritt) | Vorhersageintervall (Lehrbuch), keine Quelle im Code | eigenes t, 300 Werte · s=0, k=0, m=0, fehlende Streuung | geprüft |
| A-06 | Urteil besser/schlechter/im Messfehler | `domain/change.ts:194` | \|d\|>Grenze·(1+1e−9); Richtung je Test | Regel der App | >800 Zufallsfälle · Gleichheit mit der Grenze (2,11−2,10), kleiner ist besser, ohne Streuung | geprüft |
| A-07 | Urteil mit veröffentlichtem Messfehler | `domain/change.ts:194` | max(1,96·SEM·√(1+1/k), Schritt) | SEM-Werte je Eintrag in src/data/measurementError.ts | 300 Werte, knapp über/unter der Grenze · SEM 0, negativ, null; eigene Streuung geht vor | geprüft |
| A-08 | Reihenurteil und Prozentwerte | `domain/change.ts:213` | Änderung %, Grenze %, typischer Fehler % | Regel der App | 300 Reihen · 1 Wert, Basis 0, negativer Wert | geprüft |
| A-09 | gerichtete Prozentänderung | `domain/change.ts:259` | (b−a)/a·100, Vorzeichen gedreht bei kleiner-ist-besser | Regel der App | 600 Vergleiche · Start 0/negativ/NaN, Einheiten ohne Nullpunkt, Ziel 0 | geprüft |
| A-10 | Ableseschritt | `domain/change.ts:266` | Feldschritt, sonst 1 bei Ganzzahl/Zeitdauer | Regel der App | Katalogfälle von Hand · kein Schritt, unbekannter Test | geprüft |
| A-11 | typischer Fehler in % des Mittels | `domain/change.ts:277` | s/Mittel·100 | formeln.md Nr. 28 (Festlegung der App) | 200 Reihen · n<4, Mittel 0, Einheit Level | geprüft |
| A-12 | vergleichbare Messungen (Zeitfolge, Gerät, Protokoll, Tagesabstand) | `domain/change.ts:316` | Filter und Sortierung; Tage gerundet | Regel der App | Einzelfälle von Hand · fehlender Wert, Gross/Klein beim Gerät, Haltungswahl, ungeordnet | geprüft |
| A-14 | Vergleichsfenster: letzte vier Tage, je Tag die letzte Messung | `domain/change.ts:374` | Mittel der letzten 4 Tageswerte | Regel der App | Einzelfall und 600 Reihen · vier Versuche am selben Tag, spätere Messung | geprüft |
| A-15 | Urteil gegen Vergleichswert | `domain/change.ts:393` | wie A-05/06 mit Basis aus A-14 | Regel der App | >250 Urteile · same_day, too_few | geprüft |
| A-16 | Veränderungsbericht | `domain/change.ts:432` | Differenz, %, zum Vorwert, Punkte, Tage | Regel der App | 600 Reihen ungeordnet · erste Messung, fehlender Wert | geprüft |
| A-17 | passender veröffentlichter Messfehler | `domain/performanceAssessment.ts:112` | Test, Alter, Geschlecht, Niveau, Disziplin, Eingewöhnung | doi 10.3389/fphys.2025.1668250 (IFT); doi 10.3390/ijerph19105928 (Burpee) | IFT-Eintrag: 126 Kombinationen · Zweitdisziplin zählt nicht | geprüft |
| A-18 | Stufe, persönliche Beste, Ausreisser (Dixon), langer Abstand | `domain/performanceAssessment.ts:139` | Q=Lücke/Spannweite>0,829 (n=4) | Dixon Q-Test; keine Quelle im Code | 500 Reihen; 0,829 per Monte-Carlo (300000) · Spannweite 0, Lücke ≤ Schritt, Stufen 1–5 | geprüft |
| A-21 | Trend: Gerade, Änderung, %, Urteil | `domain/analytics.ts:109` | OLS; Grenze t(n−2)·s·Spanne/√Sxx | Lehrbuch Regression, keine Quelle im Code | Normalgleichungen, 500 Reihen · <3, gleicher Tag, Gerätewechsel, n<5, beide Richtungen | geprüft |
| A-22 | vorläufige Richtung | `domain/analytics.ts:171` | Vorzeichen bleibt ohne jede einzelne Messung | Regel der App | 500 Reihen · mixed bei Vorzeichenwechsel oder Steigung 0 | geprüft |
| A-23 | erste gegen letzte Messung; Terminvergleich | `domain/analytics.ts:207` | (letzte−erste)/erste | Regel der App | 200 Reihen und fester Terminfall · ungeordnet, nur in einem Termin | geprüft |
| A-24 | Datenlage: benannte Lücken je Test (ersetzt «Belastbarkeit» N/100) | `domain/testGaps.ts` | Zählung je Lücke; Tor ab zwei Ortstagen, jüngere ≤ 120 Tage | KYDON-Regel ohne Quelle | Alle Sportarten: beanstandet, einmalig, stundengleich; 120/121 Tage | ersetzt am 23.12.; neue Zählung nicht unabhängig nachgeprüft |
| A-24b | Qualitätsurteil «1RM aus vielen Wiederholungen» | `domain/dataQuality.ts:73` | reps>10 → questionable (gilt für jeden Test) | Regel der App | Klimmzüge 25 Wdh. und Burpees 60: Belastbarkeit App 33 bzw. 29, erwartet 58 bzw. 54 · 21 Tests mit Wiederholungen als Messwert | **abweichend** M-A04 |
| A-25 | Balance über die Achsen | `domain/analytics.ts:428` | 100−(max−min) in der grössten Vergleichsgruppe | Regel der App | 600 Zufallsprofile · <2 Achsen, gemessen ohne Wert | geprüft |
| A-26 | Formvorhersage: Gerade | `domain/formProjection.ts:149` | OLS auf den Zieltag | Lehrbuch Regression, keine Quelle im Code | 500 Reihen ungeordnet · n<4, gleicher Tag | geprüft |
| A-27 | Vorhersageband | `domain/formProjection.ts:149` | t·√(max(s²,Schritt²/12)·(1+1/n+(x−x̄)²/Sxx)) | Lehrbuch Vorhersageintervall, keine Quelle im Code | 500 Reihen; Überdeckung rund 95 % (2×4000 Simulationen) · gleiche Werte, Untergrenze 0 | geprüft |
| A-28 | Aussenrundung und Zielaussicht | `domain/formProjection.ts:106` | floor/ceil; reaches/unclear/misses | Regel der App | 300 Rundungen, Ziel an den Bandrändern, beide Richtungen · 0,29/0,57, Ziel NaN | geprüft |
| A-29 | Bestimmtheitsmass | `domain/formProjection.ts:149` | 1−SSE/SST | Lehrbuch | 500 Reihen · alle Werte gleich → 1 (Konvention) | geprüft |
| A-30 | Grenzen der Vorhersage | `domain/formProjection.ts:77` | Horizont ≤ min(2×Spanne, 365) | Regel der App | Grenztage ±1 · 0–3 Werte, Vergangenheit | geprüft |
| A-31 | Nachkommastellen aus dem Werteraster | `domain/formProjection.ts:94` | Stellen aus Schritt bzw. Werten | Regel der App | eigene Rasterregel, 400 Reihen mit gleichen Werten: Stellen und Band über projectForm · Werte neben dem Raster, Test ohne Ableseschritt, 3 Nachkommastellen | geprüft |
| A-32 | Lage auf dem Balken | `domain/formProjection.ts:116` | lineare Abbildung mit 10 % Rand | Regel der App | 300 Werte, negativer Fall · Breite 0 | geprüft |
| A-33 | Reihenfolge vorhersagbarer Tests | `domain/formProjection.ts:251` | Punkte, Spanne, Jüngste | Regel der App | fester Fall · Gleichstand bei Punkten | geprüft |
| A-34 | Taper-Vorschau | `domain/runMetrics.ts:298` | CTL/ATL mit 42/7 Tagen, 55 % Restlast ab −14 Tage | Bosquet 2007, doi 10.1249/mss.0b013e31806010e0; formeln.md Nr. 32 | geschlossene Form, 250 Reihen · kurze Horizonte unter 14 Tagen | geprüft |
| A-40 | Gesamtwert, Abdeckung, fehlende Achsen | `domain/performanceScore.ts:60` | Mittel der grössten Gruppe, ab 3 Achsen | Regel der App | 600 Profile · zu wenige Achsen → null, vorläufig | geprüft |
| A-41 | Bündelung nach Vergleichsgrundlage | `domain/comparisonBasis.ts:30` | Gruppen nach Grösse | Regel der App | 600 Profile · Gleichstand, ohne Wert | geprüft |
| A-42 | Netzdiagramm eigene Bestleistung | `lib/scoring.ts:118` | jüngste/beste je Test, Achsenmittel | Regel der App | 300 Bestände · nur eine Messung → kein Wert, kleiner ist besser | geprüft |
| A-42b | Fenster 18 Monate des Netzdiagramms | `lib/scoring.ts:133` | Stichtag − 18 Monate | Regel der App | Stichtag 2026-08-31, Messungen 2025-03-01/02: App kein Wert, erwartet 80; Gegenprobe 04./05.03. ergibt 80 · Monatsende | **abweichend** M-A01 |
| A-43 | Netzdiagramm Perzentilmodus | `lib/scoring.ts:255` | Mittel nur innerhalb einer Grundlage | Regel der App | 200 Werte mit Testreferenzen · zwei Grundlagen | geprüft |
| A-44 | Abdeckung je Fähigkeit, persönliche Bestleistung | `domain/benchmark.ts:52` | Treffer/Katalogtests; ≥ bzw. ≤ aller anderen | Regel der App | 100 + 300 Fälle · Gleichstand | geprüft |
| A-45 | Zielfortschritt | `domain/testGoal.ts:38` | (aktuell−Start)/(Ziel−Start), 0–100 | Regel der App | 600 Fälle · erreicht, Ziel=Start, Ziel 0, fehlend, NaN | geprüft |
| A-46 | vertauschte Zielrichtung | `domain/testGoal.ts:79` | Ziel auf der schlechteren Seite | Regel der App | 600 Fälle · beide Richtungen | geprüft |
| A-47 | Vertrauen und Güte abgeleiteter Kennzahlen | `domain/metricContract.ts:92` | min(1,n/Ziel)·Vollständigkeit | Regel der App | 300 Werte · Ziel 0, n unter Minimum, Stufengrenzen 0,7/0,4 | geprüft |
| A-48 | Auswahl der führenden Achsengrundlage (eigene Disziplin, veröffentlicht vor Modell) | `lib/scoring.ts:255` | Rang 4/2 +1, dann neueste | Regel der App (Kopfkommentar); in docs/ nicht beschrieben | eigene Auswahlregel über 432 Kombinationen (eigene/Zweit-/keine Sportart, publiziert/Modell, jüngste) · Zweitsportart, Bevölkerung, gleiche Güte | geprüft |
| A-50 | Stationsauswertung: Median, Quartile, Bestes | `domain/groupStats.ts:39` | Quantil Typ 7, Quartile ab 4 | Lehrbuch (PERCENTILE.INC) | 400 Gruppen · 0, 1, 2 Werte, fehlende Person | geprüft |
| A-51 | Rang, Anteil am Besten, Zeitspanne | `domain/groupCompare.ts:111` | Wettkampfrang 1,1,3; v/best bzw. best/v | Regel der App | 300 Gruppen · Gleichstände, >180 Tage, niemand gemessen | geprüft |
| A-52 | Median/Min/Max je Achse, ungerade Zahl | `domain/groupCompare.ts:229` | Median | Lehrbuch | 200 Gruppen · ungemessene Person im Nenner | geprüft |
| A-52b | Median je Achse, gerade Zahl | `domain/groupCompare.ts:244` | Mittel der beiden mittleren | Lehrbuch | Achswerte 50 und 51: App 51, erwartet 50,5 · gerade Anzahl | **abweichend** M-A02 |
| A-53 | Gruppen-Heatmap: Anteil offen und Muster | `domain/groupHeatmap.ts:71` | offen/abgedeckt ≥50 % und ≥4 | Regel der App | 60 Gruppen · unter 4 Personen | geprüft |
| A-53b | Muster-Schwelle 50 % | `domain/groupHeatmap.ts:108` | Schwelle auf den ungerundeten Anteil | Regel der App | 50 von 101 = 49,5 %: App Muster, erwartet keines · Gruppen ab 101 | **abweichend** M-A03 |
| A-54 | Anforderungslücke (Hebel) | `domain/requirementGap.ts:82` | Anforderung·(100−Perzentil) | Regel der App; Gewichte aus src/data/sportProfiles.ts | 300 Profile · fehlender Wert | geprüft |
| A-54b | Evidenzstufe der Anforderung | `domain/requirementGap.ts:76` | ≥3 stark, 2 mittel, sonst schwach | Regel der App | testCount 0–200 · 0, 1, 2, 3 | geprüft |
| A-54c | Zahl hinter «aus N Messungen» bei der Anforderungslücke | `domain/requirementGap.ts:95` | measurements = axis.testCount (verschiedene Tests im Fenster) | Oberflächentext lever.evidence (src/features/overview/LeverPanel.tsx:140) | 5 Ausdauermessungen desselben Tests: App 1, erwartet 5 (Belegstufe damit «schwach» statt «stark») · mehrere Messungen eines Tests | **abweichend** M-A05 |
| A-55 | Community-Perzentil zwischen Stützpunkten | `domain/communityCohort.ts:162` | lineare Zwischenschaltung; 100−p bei kleiner ist besser | Regel der App | 500 Verteilungen · ausserhalb, zu kleine Stichprobe, andere Kohorte, Mindestzahl ungültig | geprüft |
| A-55b | Ausschlussgründe und Kohortenschlüssel | `domain/communityCohort.ts:85` | Reihenfolge der Gründe | Regel der App | eigene Reihenfolge über alle Kombinationen der 9 Gründe (384), Schlüssel aus 6 Feldern · kein Grund → Datensatz; Jahr und Wert nicht im Schlüssel | geprüft |
| A-56 | Wirksamkeitsnachweis: Zähler, Nenner, Median — Median der Verbesserungen entfernt (23.12.) | `domain/coachProof.ts:136` | erste gegen letzte im 365-Tage-Fenster | Regel der App | >100 Teams · leer, Messungen vor dem Fenster | geprüft |
| A-57 | Rückmeldung an den Trainer: Deckel und Gruppierung | `domain/assignmentReport.ts:38` | 160 Sätze, 400 Verschiebungen, Namen 120 | Regel der App | Grenzfälle · null, NaN/Infinity, Rotation | geprüft |
| A-60 | Perzentil aus Stützstellen | `data/references.ts:441` | lineare Zwischenschaltung; aussen Bereich | Regel der App; Quellen je Eintrag | alle Einträge der Methode, >1800 Werte, dazu Monotonie; Richtung aus eigener Liste · ausserhalb, Gleichstand, gesperrte Stützstelle, nur Orientierung | geprüft |
| A-60b | Richtung je Kennzahl | `data/metricDirection.ts:30` | kleiner/grösser ist besser | Regel der App | eigene Liste für alle 10 Kennzahlen des Referenzbestands · SJFT: Index kleiner, Würfe grösser besser | geprüft |
| A-61 | Perzentil aus Mittelwert und SD | `data/references.ts:283` | Φ(z), 1–99 | Abramowitz/Stegun 7.1.26 (im Code) | Simpson, 500 Werte · SD 0, Wert null/NaN | geprüft |
| A-62 | Abstand zu Median/Mittel/Bezugswert | `data/references.ts:375` | Prozentabweichung | Regel der App | 300×3 · Bezugswert 0 | geprüft |
| A-63 | Rundung auf das Quellraster | `data/references.ts:424` | kaufmännisch auf Schritt | Regel der App | 300 Werte und alle Bandgrenzen ±0,004/0,006 · Halbschritt 15,925, ohne Raster | geprüft |
| A-64 | Band und Stufe daraus | `domain/referenceSelection.ts:45` | Rang vom besten Band auf 5 Stufen | Regel der App | alle Band-Einträge, >200 Werte je Eintrag · Grenzwert zählt zum unteren Band | geprüft |
| A-65 | Stufe aus Perzentil und Kurzform | `domain/referenceSelection.ts:25` | 97,7/84,1/50/15,9 | Normalverteilung ±SD, keine Quelle im Code | 1001 Werte · null, NaN | geprüft |
| A-66 | Ausschlussregeln (Alter, Geschlecht, Disziplin, Methode) | `domain/referenceSelection.ts:351` | Grenzen einschliesslich | Regel der App | >130 Einträge an den Altersgrenzen · Geschlecht unbekannt, ohne Disziplin | geprüft |
| A-67 | Auswahlreihenfolge der Referenzen | `domain/referenceSelection.ts:277` | Disziplin, Güte, Stufe, Metrik, Auflagen, Lizenz, Geschlecht, Alter, n, Kennung | Regel der App (Kopfkommentar) | eigener Vergleicher, 1200 Auswahlen, Dateiliste umgedreht · keine passende, nur Orientierung | geprüft |
| A-68 | Lückengründe, gesperrte Normen, Varianten | `domain/referenceSelection.ts:493` | Gründe ohne Stufe | Regel der App | Stichproben · no_value, no_reference, implausible_value | geprüft |
| A-69 | Wert der nächsten Stufe | `domain/targetValue.ts:120` | Φ⁻¹ (Acklam) bzw. Zwischenschaltung | Acklam-Näherung (Koeffizienten im Code) | 400 mean_sd und alle Perzentil-Einträge · elite, Median-Eintrag, Abstand ≤0, gesperrte Stützstelle | geprüft |
| A-70 | Alter am Messdatum | `domain/age.ts:41` | vollendete Jahre | Regel der App | 2000 Paare durch Geburtstage zählen · 29. Februar, Zeitzonen, ungültig, 0–120 | geprüft |
| A-71 | Altersklasse | `domain/ageClass.ts:11` | Dekaden | Regel der App | 121 Werte · null, NaN, 19,9 | geprüft |
| A-72 | Kennzahlen beim Messalter (IFT, Beep) | `domain/measurementAge.ts:36` | Buchheit- bzw. Léger-Formel | formeln.md Nr. 41 und Nr. 1; Léger 1988, doi 10.1080/02640418808729800 | 300 Werte · ohne Geburtsdatum, gespeicherter Stand bleibt | geprüft |
| A-73 | Höchstalter einer Messung | `domain/testMaxAge.ts:41` | 14–730 Tage, Vorrang Test/Produkt/Standard | Regel der App | 300 Werte · leer, NaN, Infinity | geprüft |
| A-80 | Vergleichsliste: eigene Messungen (letzte, Ausgangswert, Schnitt, Bestleistung, Verlauf) | `domain/performanceAssessment.ts:211` | je Vergleich eigener Vergleichswert, ohne die beurteilte Messung | docs/entscheidungen/LEISTUNGSBEWERTUNG.md Nr. 1–6 | eigene Regel, 500 Reihen (1–9 Messungen): Vergleichswert, Differenz, %, Urteil, Verlauf · 1. und 2. Messung, beide Richtungen, Bestleistung ohne Urteil | geprüft |
| A-80c | eigener Durchschnitt: ab welcher Messung | `domain/performanceAssessment.ts:211` | Mittel der vier vorherigen, ab der fünften Messung | docs/entscheidungen/LEISTUNGSBEWERTUNG.md Nr. 4 | Reihen mit 3, 4 und 5 Messungen · 3 und 4 Messungen: App zeigt ihn schon | **abweichend** M-A06 |
| A-80b | Vergleichsliste: Referenzgruppe, Sportart, Organisation | `domain/performanceAssessment.ts:229` | Gruppe nach eigener Disziplin / Kategorie T / Rest | docs/entscheidungen/LEISTUNGSBEWERTUNG.md Nr. 6 | 200 Fälle mit drei künstlichen Gruppen, Perzentil selbst integriert · keine Gruppe, keine Sportart | geprüft |
| A-81 | Urteil bei Gerätewechsel (stark gerätegebunden) | `domain/change.ts:393` | anderes Gerät im Vergleichswert → kein Urteil; Bericht fällt auf die letzte Messung zurück | docs/entscheidungen/LEISTUNGSBEWERTUNG.md Nr. 4 (Messbedingungen); Regel der App | 300 Reihen · Schreibweise des Geräts, Wechsel nur im Mittel | geprüft |
| A-81b | gerätekritische Tests: nur dasselbe Gerät | `domain/change.ts:316` | Reihe und Streuung nur vom Gerät der jüngsten Messung | Regel der App | 200 Reihen mit zweitem Gerät · fremdes Gerät mit grosser Streuung | geprüft |
| A-81c | veröffentlichter Messfehler im Bericht | `domain/change.ts:194` | eigene Streuung ab 4 früheren, sonst 1,96·SEM·√(1+1/k) | doi 10.3389/fphys.2025.1668250; doi 10.3390/ijerph19105928; docs/entscheidungen/LEISTUNGSBEWERTUNG.md Nr. 5 | 600 Reihen IFT und Burpee, 1–6 frühere Messungen · Burpee erst ab 2 früheren | geprüft |
| A-82 | jüngstes vergleichbares Paar, Perzentil je Ergebnis | `domain/analytics.ts:304` | zwei jüngste abgeschlossene Termine [älter, neuer]; Perzentil der gewählten Referenz | Regel der App | 300 Terminlisten, 200 Perzentile · <2 abgeschlossen, fremde Sportart → null | geprüft |

### Teil B: Kennzahlen aus Testeingaben

| Nr. | Rechenweg | Datei | Formel | Quelle | Nachrechnung · Grenzfälle | Ergebnis |
|---|---|---|---|---|---|---|
| B-01 | 1RM Epley | `lib/metrics/strength.ts:23` | w·(1+r/30); r=1: w | DOI 10.1371/journal.pone.0320437, 10.1519/R-15304.1, 10.1007/s40279-023-01937-7 | w + w·r/30, 300 Zufallswerte, Toleranz 0,0005 · r=1, r=15, Last/Wdh 0 und negativ, NaN | geprüft |
| B-02a | 1RM Brzycki (ohne Aufrufer) | `lib/metrics/strength.ts:8` | w·36/(37−r); ab r=37 Epley | keine Quelle im Code | w/(37/36 − r/36), 300 Werte · r=37 | geprüft |
| B-02b | 1RM Lombardi (ohne Aufrufer) | `lib/metrics/strength.ts:8` | w·r^0,10 | keine Quelle im Code | exp(ln w + 0,1·ln r), 300 Werte · r ab 2 | geprüft |
| B-03 | Relativkraft (auch Bear Complex) | `lib/metrics/strength.ts:45` | 1RM bzw. Last / Körpergewicht | Regel der App | 300 Werte · Gewicht null/0 | geprüft |
| B-04 | Sinclair Männer | `lib/metrics/strength.ts:65` | Total·10^(a·log10(bw/b)²), a=0,722762521 b=193,609 | Regel der App (formeln.json ohne DOI) | Basis-10-Logarithmus selbst, 300 Werte · bw=b, Geschlecht fehlt, Test ohne Sinclair | geprüft |
| B-05 | Sinclair Frauen | `lib/metrics/strength.ts:68` | a=0,787004341, b im Code 153,655 | Regel der App (formeln.json ohne DOI) | dieselbe Gleichung mit b=153,757, 6 Körpergewichte · 40–87 kg | **abweichend** M-B05 |
| B-06 | Zusatzlast-Klimmzug: Gesamtlast 1RM und je kg | `data/testCatalogAdditions.ts:353` | Epley(bw+Zusatz, r); /bw | keine Quelle im Code | 300 Werte · r=1, Gewicht fehlt | geprüft |
| B-07 | Summen 3RM/5RM/10RM | `data/testCatalogProgram.ts:26` | Summe der Einzelwerte | keine Quelle im Code | 100 Werte je Summe · fehlender Teilwert | geprüft |
| B-08a | Last je Körpergewicht (Carry) | `lib/metrics/derive.ts:69` | loadKg / bw | keine Quelle im Code | 300 Werte · Gewicht vorhanden | geprüft |
| B-08b | Griffkraft relativ und Seitenunterschied | `data/testCatalogSportSpecific.ts:117` | g/bw; (max−min)/max·100 | keine Quelle im Code | 300 Werte · linke Seite fehlt | geprüft |
| B-10a | Sayers Spitzenleistung | `lib/metrics/index.ts:28` | 60,7·h + 45,3·m − 2055 | DOI 10.1097/00005768-199904000-00013, 10.1249/01.MSS.0000139802.96395.AC, 10.2478/hukin-2013-0040 | 300 Werte · h<15, >90, 0, negativ, NaN, Infinity, Ergebnis ≤0 | geprüft |
| B-10b | Sayers je kg | `lib/metrics/derive.ts:76` | Spitzenleistung / bw | Regel der App | 300 Werte · wie B-10a | geprüft |
| B-11 | Sayers beim Anlaufsprung | `lib/metrics/derive.ts:75` | Standsprung-Gleichung auch bei takeOff=2 | DOI 10.1097/00005768-199904000-00013, 10.1249/01.MSS.0000139802.96395.AC, 10.2478/hukin-2013-0040 | Sollwert: keine Zahl · takeOff=2, 70 cm, 80 kg | **abweichend** M-B11 |
| B-12 | mittlere Sprunghöhe der Serie | `data/testCatalogAdditions.ts:232` | Summe/Anzahl | keine Quelle im Code | 100 Werte · Anzahl 0 | geprüft |
| B-13a | Sprunghöhe aus Flugzeit | `domain/fieldPhysiology.ts:203` | g·t²/8 | DOI 10.1123/ijspp.2014-0265, 10.1007/BF00422166 | freier Fall über t/2, 300 Werte · 0, negativ, >1,5 s | geprüft |
| B-13b | RSI Drop Jump | `domain/fieldPhysiology.ts:213` | h[m]/Kontakt[s] | DOI 10.1123/ijspp.2014-0265, 10.1007/BF00422166 | 300 Werte, auch aus Rebound-Höhe · Kontakt 0 | geprüft |
| B-14 | Bosco-Leistung | `domain/fieldPhysiology.ts:235` | g²·Tf·Tt/(4n(Tt−Tf)) | DOI 10.4025/reveducfis.v23i2.15018, 10.1007/BF00422166, 10.3390/jfmk10040397 | 300 Werte · n=0, Tf=0, Tf=Tt | geprüft |
| B-15 | Treppensprint Margaria-Kalamen | `domain/fieldPhysiology.ts:245` | m·g·h/t und je kg | DOI 10.1007/s00421-007-0401-3, 10.1080/00140138908966857, 10.3390/ijerph192215253, 10.1152/jappl.1966.21.5.1662 | 300 Werte · t=0, Gewicht fehlt | geprüft |
| B-16 | Kraft-Geschwindigkeits-Profil (F0, v0, Pmax) | `domain/fieldPhysiology.ts:268` | F=m·g·(h/hpo+1), v=√(g·h/2), Gerade, Pmax=F0·v0/4 | DOI 10.3389/fphys.2020.576725, 10.1016/j.jbiomech.2008.07.028, 10.1371/journal.pone.0245791 | eigene Normalgleichungen, >120 gültige Profile · steigende Gerade | geprüft |
| B-17a | Videosprung: Höhe mit Messband aus Handmarken | `domain/jump.ts:1099` | g·T²/8, Band bei T∓2 Bilder | DOI 10.1123/ijspp.2014-0265, 10.1007/BF00422166 | 60 Zufallsclips bei 240 Bildern/s · Bandgrenzen; Omission-Gründe implausible/band nicht einzeln geprüft | geprüft |
| B-17b | Videosprung: Kontaktzeit und RSI mit Band | `domain/jump.ts:1099` | tc; RSI lo=h_lo/tc_hi, hi=h_hi/tc_lo | Regel der App | wie B-17a · Bandgrenzen | geprüft |
| B-17c | Zeitbasis des Clips (Bildrate) | `domain/jump.ts:283` | 1/Median-Schritt·Zeitlupenfaktor | Regel der App | 240 Bilder/s bei Faktor 1 · seek, <10 Bilder, <100 fps nicht geprüft | geprüft |
| B-17d | Speichern mit Rundung nach aussen | `domain/jump.ts:1274` | Wert gerundet, Band nach aussen | Regel der App | Höhe auf 2 Stellen, Band umschliesst · Gleitkomma an der Grenze | geprüft |
| B-17e | Seitendifferenz und Referenzabgleich | `domain/jump.ts:844` | Differenz; Überlappung der Bänder | Regel der App | je Beispiele · NaN | geprüft |
| B-17f | Standweite aus Bildgeometrie | `domain/jump.ts:1048` | \|Zehe→Ferse längs Boden\|/Massstab; Band 1,96·√2·σ + Tippfehler | Regel der App; Abbildung über Massstab (Lehrbuch) | beide Richtungen, geneigter Boden, Band auf 1e−6 cm · 0,2 m, 4 m, Massstab 0, Band über 10 %, ohne Kalibrierung | geprüft (nur Rechnung) |
| B-18a | CMJ/SJ-Verhältnis | `domain/combinedMetrics.ts:79` | CMJ/SJ, gleicher Tag | DOI 10.1519/r-19165.1, 10.3390/ijerph182211754, 10.1519/JSC.0b013e318242a311 | 100 Werte · anderer Tag | geprüft |
| B-18b | Speed Reserve ASR/SRR | `domain/combinedMetrics.ts:58` | MSS−MAS; MSS/MAS | DOI 10.1123/ijspp.2018-0163, 10.1007/s40279-021-01523-9 | 100 Paare aus 20 m fliegend und 5-min-MAS · >30 Tage auseinander | geprüft |
| B-19 | VO2max Cooper | `lib/metrics/endurance.ts:20` | (m−504,9)/44,73 | DOI 10.1001/jama.1968.03140030033008, 10.20463/pan.2025.0005, 10.1080/02640418808729800 | 300 Werte · 0, negativ, ≤504,9, NaN, Infinity | geprüft |
| B-20 | VO2max Léger 20 m | `lib/metrics/endurance.ts:65` | 31,025+3,238v−3,248a+0,1536va | DOI 10.1001/jama.1968.03140030033008, 10.20463/pan.2025.0005, 10.1080/02640418808729800 | Raster Stufe 1–21 × Alter 8–60 · Stufe 0, Alter 7/fehlend, NaN | geprüft |
| B-21a | Rudern Tempo je 500 m | `lib/metrics/endurance.ts:74` | t/(d/500) | keine Quelle im Code | 500/1000/2000 m je 100 Werte, Ski-Erg · t=0 | geprüft |
| B-21b | Rudern Watt und W/kg | `lib/metrics/endurance.ts:89` | 2,8/(t/d)³ | Regel der App (formeln.json ohne DOI) | je 100 Werte, Herstellerbeispiel 2:05 = 179,2 W · t=0 | geprüft |
| B-22a | Laufpace s/km (auch 2 Meilen) | `lib/metrics/index.ts:57` | t/(d/1000) | Regel der App | 3×100 + 100 Werte · 2 Meilen mit 3218,688 m (App 3,21869 km, vernachlässigbar) | geprüft |
| B-22b | Sprintgeschwindigkeit | `lib/metrics/index.ts:46` | d/t | keine Quelle im Code | 4 Distanzen je 100 Werte · t=0; 40 yd als 36,58 statt 36,576 m | geprüft |
| B-23a | 30-min-Schwellenlauf Pace | `data/testCatalogSportSpecific.ts:444` | 1800/(m/1000) | keine Quelle im Code | 300 Werte · – | geprüft |
| B-23b | Brick-Pace | `data/testCatalogSportSpecific.ts:679` | (Gesamtzeit−Rad)/km | keine Quelle im Code | 300 Werte · Rad ≥ Gesamtzeit | geprüft |
| B-23c | Höhenmeter je Stunde und Steigung | `data/testCatalogDocument.ts:371` | Gewinn/h; Gewinn/Strecke·100 | keine Quelle im Code | 300 Werte · – | geprüft |
| B-23d | Gefälle | `data/testCatalogDocument.ts:409` | Verlust/Strecke·100 | keine Quelle im Code | 300 Werte · – | geprüft |
| B-23e | Sekunden je Station | `data/testCatalogDocument.ts:333` | t/Stationen | keine Quelle im Code | 300 Werte · – | geprüft |
| B-23f | Herzfrequenzdrift | `lib/metrics/index.ts:178` | (HF2−HF1)/HF1·100 | keine Quelle im Code | 300 Werte, auch negativ · – | geprüft |
| B-23g | Effizienz Watt/Schlag und W/kg | `data/testCatalogDocument.ts:484` | W/HF; W/bw | keine Quelle im Code | 300 Werte · – | geprüft |
| B-24a | Critical Swim Speed | `data/testCatalogExtended.ts:38` | 200/(t400−t200); Pace (t400−t200)/2 | keine Quelle im Code | 300 Werte · t400=t200 | geprüft |
| B-24b | Schwimm-Technikwert | `lib/metrics/index.ts:143` | clamp((Zug·Speed−0,8)/2,4·100) | DOI 10.1055/s-2008-1025849, 10.3389/fphys.2023.1221567 | 300 Werte · Klemmen 0/100 | geprüft |
| B-24c | Züge je 100 m | `data/testDeriveShared.ts:48` | = gezählte Züge | Regel der App | 1 Wert · – | geprüft |
| B-25 | CSS bei t400 < 2·t200 | `data/testCatalogExtended.ts:38` | keine Plausibilitätsprüfung | keine Quelle im Code | Sollwert: keine Zahl · 200 m 200 s, 400 m 350 s | **abweichend** M-B25 |
| B-26a | FTP aus 20 min | `lib/metrics/index.ts:165` | 0,95·P20 | DOI 10.1055/s-0044-101546, 10.3389/fphys.2020.613151 | 300 Werte · 0 | geprüft |
| B-26b | FTP je kg und Radschwellenwert | `lib/metrics/index.ts:120` | FTP/bw; clamp((x−1,5)/4,5·100) | Regel der App (formeln.json ohne DOI) | 300 Werte · Gewicht fehlt | geprüft |
| B-27 | W/kg bei Rampe, 5-s-Spitze, Wingate | `lib/metrics/derive.ts:62` | P/bw (Wingate: Mittelwert) | keine Quelle im Code | 100 Werte · – | geprüft |
| B-28a | Critical Speed aus Läufen | `domain/fieldPhysiology.ts:80` | Regression Strecke gegen Zeit, 2–15 min | DOI 10.1123/ijspp.2013-0507, 10.1007/s00421-021-04780-8, 10.1055/s-0031-1299749, 10.3389/fspor.2025.1520914, 10.1080/001401365089… | eigene Summenformeln, 300 Zufallssätze · Lauf ausserhalb, gleiche Zeiten | geprüft |
| B-28b | D′ | `domain/fieldPhysiology.ts:80` | Achsenabschnitt | DOI 10.1123/ijspp.2013-0507, 10.1123/ijspp.2023-0518, 10.1055/s-0031-1299749, 10.1055/s-0032-1304648, 10.1080/00140136508930810 | wie B-28a · – | geprüft |
| B-28c | Standardfehler der Schätzung | `domain/fieldPhysiology.ts:80` | √(SSR/(n−2)) | DOI 10.1123/ijspp.2013-0507 | n=3, 300 Sätze · n=2: keine Zahl | geprüft |
| B-29 | 3-Minuten-All-out | `domain/fieldPhysiology.ts:109` | CS=(S−S150)/30; D′=S−180·CS | DOI 10.1123/ijspp.2013-0507, 10.1123/ijspp.2023-0518, 10.1055/s-0031-1299749, 10.1055/s-0032-1304648, 10.1080/00140136508930810 | 300 Werte · S150>S, D′<0 | geprüft |
| B-30a | MAS 5-min-Lauf | `domain/fieldPhysiology.ts:155` | m/300·3,6 | DOI 10.1007/s00421-002-0617-1, 10.1007/s004210050153 | 300 Werte · – | geprüft |
| B-30b | VO2max aus 30-15 IFT | `domain/fieldPhysiology.ts:172` | 28,3−2,15G−0,741A−0,0357M+0,0586AV+1,03V | DOI 10.3389/fphys.2025.1668250, 10.1519/JSC.0b013e3181635b2e, 10.1038/s41598-022-20315-3, 10.1186/s13102-026-01616-w | 300 Werte, beide Geschlechter · Geschlecht/Alter fehlt | geprüft |
| B-31a | Ruffier-Index | `domain/fieldPhysiology.ts:309` | (P0+P1+P2−200)/10 | DOI 10.3390/jfmk8020036, 10.1371/journal.pone.0168154 | 300 Werte · P0=0 | geprüft |
| B-31b | Dickson-Index | `domain/fieldPhysiology.ts:309` | (P1−70+2(P2−P0))/10 | DOI 10.1371/journal.pone.0168154, 10.3390/jfmk8020036 | 300 Werte · P0=0 | geprüft |
| B-31c | Pulsabfall 60 s | `data/testCatalogProgram.ts:144` | Ende − nach 60 s | keine Quelle im Code | 300 Werte · Anstieg: keine Zahl | geprüft |
| B-32 | HYROX-Summen und Laufabfall | `data/testCatalogRaceSim.ts:43` | Summen; (Lauf7,8/Lauf1,2−1)·100 | keine Quelle im Code | 100 Zufallssätze · unvollständig | geprüft |
| B-33 | Leistung bei 4 mmol/l (ohne Aufrufer) | `lib/metrics/endurance.ts:118` | lineare Interpolation beim ersten Anstieg | DOI 10.1055/s-2008-1025824, 10.3389/fphys.2022.899670, 10.1186/s13102-020-00219-3 | 300 Kurven + Fall mit Abfall · keine Kreuzung, ein Punkt | geprüft |
| B-34a | Trainingszonen aus Schwellenpuls (ohne Aufrufer) | `lib/metrics/endurance.ts:155` | 0/81/89/96/102/120 % | keine Quelle im Code | HF 120–200, exakt · – | geprüft |
| B-34b | CS-Intensitätsbereiche | `domain/fieldPhysiology.ts:135` | 0,823·CS; CS | DOI 10.1123/ijspp.2024-0101, 10.1249/MSS.0000000000000939 | 81 Werte · CS=0 | geprüft |
| B-34c | Zeit aus CS und D′ | `domain/fieldPhysiology.ts:146` | (d−D′)/CS, 2–15 min | DOI 10.1123/ijspp.2013-0507, 10.1007/s00421-021-04780-8, 10.1055/s-0031-1299749, 10.3389/fspor.2025.1520914, 10.1080/001401365089… | 81 Werte · ausserhalb Fenster | geprüft |
| B-35 | Sportmodul: CS ohne Zeitfenster | `domain/sportModule.ts:117` | Paar aus Läufen ohne 2–15-min-Filter | DOI 10.1123/ijspp.2013-0507, 10.1007/s00421-021-04780-8, 10.1055/s-0031-1299749, 10.3389/fspor.2025.1520914, 10.1080/001401365089… | Sollwert: keine Zahl · Cooper 2800 m + 5 km 25:00 | **abweichend** M-B35 |
| B-36 | Sportmodul: Gerade durch zwei Läufe | `domain/sportModule.ts:117` | (d2−d1)/(t2−t1) | DOI 10.1123/ijspp.2013-0507, 10.1007/s00421-021-04780-8, 10.1055/s-0031-1299749, 10.3389/fspor.2025.1520914, 10.1080/001401365089… | 100 Paare · D′<0 | geprüft |
| B-37 | SJFT- und SWFT-Index | `lib/metrics/index.ts:76` | (HF_Ende+HF_1min)/Würfe | DOI 10.3390/sports7080194 | 300 Werte je Test · 0 Würfe | geprüft |
| B-38a | Ermüdungsindex Schlag-/Tritttest 60 s | `data/testDeriveShared.ts:22` | (erste30−Rest)/erste30·100 | DOI 10.1519/JSC.0b013e318181ab80, 10.1519/1533-4287(2004)18<459:TRAVOF>2.0.CO;2 | 300 Werte · Steigerung, erste30=0 | geprüft |
| B-38b | Ermüdungsindex und Rate bei langen Wiederholungstests | `data/testDeriveShared.ts:31` | Rest je 30 s; Wdh/min | DOI 10.1519/JSC.0b013e318181ab80, 10.1519/1533-4287(2004)18<459:TRAVOF>2.0.CO;2 | 300 Werte × 3 Tests · – | geprüft |
| B-39 | erste 30 s grösser als Gesamtzahl | `data/testDeriveShared.ts:31` | negativer Rest wird 0 | keine Quelle im Code | Sollwert: keine Zahl · reps=40, erste30=50 | **abweichend** M-B39 |
| B-40a | Ermüdungsindex Wingate | `lib/metrics/index.ts:95` | (Spitze−Tief)/Spitze·100 | DOI 10.1519/JSC.0b013e318181ab80, 10.1519/1533-4287(2004)18<459:TRAVOF>2.0.CO;2 | 300 Werte · Tief>Spitze | geprüft |
| B-40b | Ermüdungsindex 30-s-Rudern | `data/testCatalogLibrary.ts:613` | wie B-40a, 1 Stelle | DOI 10.1519/JSC.0b013e318181ab80, 10.1519/1533-4287(2004)18<459:TRAVOF>2.0.CO;2 | 300 Werte · – | geprüft |
| B-40c | Ermüdungsindex Radsprint-Wiederholungen | `data/testCatalogDocument.ts:521` | (Spitze−letzter)/Spitze·100 | DOI 10.1519/JSC.0b013e318181ab80, 10.1519/1533-4287(2004)18<459:TRAVOF>2.0.CO;2 | 300 Werte · – | geprüft |
| B-41 | 4×30-s-Zirkel: Summe, Index | `data/testCatalogDocument.ts:175` | Summe; (max−min)/max | DOI 10.1519/JSC.0b013e318181ab80, 10.1519/1533-4287(2004)18<459:TRAVOF>2.0.CO;2 | 300 Werte · – | geprüft |
| B-42 | Sprintwiederholungen: Mittel und Abfall | `data/testCatalogLibrary.ts:675` | Mittel; (Σt/(n·min)−1)·100 | Glaister 2008 (im Test genannt, DOI nicht im Code) | 300 Werte · Zeit 0 | geprüft |
| B-43a | Cindy gesamt und je Minute | `data/testCatalog.ts:341` | Runden·30+Rest; /20 | keine Quelle im Code | 200 Zufallswerte bzw. Beispiel · – | geprüft |
| B-43b | Grappling-Zirkel | `data/testCatalogDocument.ts:145` | Runden·3+Rest | keine Quelle im Code | 200 Zufallswerte bzw. Beispiel · – | geprüft |
| B-43c | Assault Bike cal/min | `data/testCatalog.ts:373` | cal/10 | keine Quelle im Code | 200 Zufallswerte bzw. Beispiel · – | geprüft |
| B-43d | Seilspringen/min | `data/testCatalogDocument.ts:244` | n/3 | keine Quelle im Code | 200 Zufallswerte bzw. Beispiel · – | geprüft |
| B-43e | Seilklettern Höhenmeter | `data/testCatalogDocument.ts:212` | n·h | keine Quelle im Code | 200 Zufallswerte bzw. Beispiel · – | geprüft |
| B-43f | Kampfrunden Summe und Abfall | `data/testCatalogRaceSim.ts:87` | Summe; (r1−letzte)/r1 | keine Quelle im Code | 200 Zufallswerte bzw. Beispiel · unter 3 Runden | geprüft |
| B-44a | beidseitig: schwächere Seite und Asymmetrie (Pistol, Brücke, Copenhagen) | `data/testCatalogFieldV2.ts:63` | min; \|l−r\|/max·100 | keine Quelle im Code | 100 Paare · 0/0, eine Seite fehlt | geprüft |
| B-44b | Seitstütz und Adduktorenkraft | `data/testCatalogLibrary.ts:98` | min; Asymmetrie | keine Quelle im Code | 100 Paare · – | geprüft |
| B-44c | Einbeinsprung LSI | `data/testCatalogLibrary.ts:565` | min/max·100 | keine Quelle im Code | 100 Paare · – | geprüft |
| B-45 | Griffwert | `domain/sportScores.ts:88` | Mittel zweier skalierter Werte | Regel der App (formeln.json ohne DOI) | 300 Werte · ein Teil fehlt | geprüft |
| B-46 | Kampfausdauerwert | `domain/sportScores.ts:117` | min(SJFT,SWFT) und min. Abfall skaliert | DOI 10.3390/sports7080194 | 300 Werte · ein Teil fehlt | geprüft |
| B-47 | Laufökonomie-Näherung | `domain/sportScores.ts:152` | Pacequotient skaliert 1,15…0,92 | Regel der App (formeln.json ohne DOI) | 300 Werte · 5-km-Zweig nicht geprüft | geprüft |
| B-48a | Schlagzähler: Schwelle (ungerade Zahl) | `domain/punchCounter.ts:40` | max(0,6·Median, 3·Rauschen, 0,02) | Regel der App | 200 Sätze · <5 Spitzen | geprüft |
| B-48b | Schlagzähler: Zählen der Anschläge | `domain/punchCounter.ts:28` | Schwelle, Ruhe 0,12 s, neu scharf < halb | Regel der App | eine Folge mit 2 Schlägen · NaN-Pegel | geprüft |
| B-49 | Schwelle bei gerader Zahl Probeschläge | `domain/punchCounter.ts:40` | oberer Mittelwert statt Median | Regel der App | Median 0,55 → 0,33 · Spitzen 0,1…1,0 | **abweichend** M-B49 |
| B-50a | Körperfettmasse, fettfreie Masse, BMI | `domain/bodyComposition.ts:27` | w·KFA; Rest; w/h² | keine Quelle im Code | 300 Werte · Grösse 0 | geprüft |
| B-50b | Veränderung zwischen zwei Terminen | `domain/bodyComposition.ts:73` | Differenzen, Tage | keine Quelle im Code | 1 Beispiel · Rückfall auf ältesten Eintrag nicht geprüft | geprüft |
| B-51 | Hantelbeladung | `domain/plates.ts:33` | greedy je Seite | keine Quelle im Code | dynamische Programmierung, 3 Stangen bis 500 kg in 0,5-kg-Schritten · Ziel unter Stange | geprüft |
| B-52 | Referenzwiederholungen: Ausreisser | `domain/referenceReps.ts:89` | Median ±25 % Umfang, ±50 % Dauer, max 5 | Regel der App | 1 konstruierter Satz · mehr als 5 | geprüft |
| B-53 | Vergleich gegen Referenz (Umfang, Tempo) | `domain/referenceReps.ts:231` | Differenz gegen Summe der Unsicherheiten | Regel der App | 300 Zufallssätze · an der Grenze «within» | geprüft |
| B-53b | Referenz aufbauen (Mittel und Unsicherheit) | `domain/referenceReps.ts:135` | max(Einzelfehler, halbe Spanne) | Regel der App | Reihenfolge der Gründe, Mittel, Unsicherheit, Vergleich · genau ±25 % und ±50 %, 2 Versuche, mehr als 5, ohne Rauschen | **abweichend** M-B53b |
| B-54a | Versuche: bester/schlechtester/Mittel/Median | `domain/assessment.ts:119` | je Richtung | Regel der App | 300 Zufallslisten × 2 Richtungen · nur NaN | geprüft |
| B-56 | Zeitformat h:mm:ss | `lib/format.ts:23` | erst runden, dann zerlegen | Regel der App | 2000 Zufallswerte, mit/ohne Zehntel · 59,95; 3599,6; negativ; NaN | geprüft |
| B-57a | Messwertformat: Sekunden und Differenzen | `lib/format.ts:145` | <60 s Hundertstel, sonst m:ss | Regel der App | feste Werte · −75,4 s; 3599,6 s | geprüft |
| B-57b | Einheitenumrechnung lb/in/mi/km und m→cm | `lib/format.ts:4` | ÷0,45359237, ÷2,54, ÷1609,344 | Regel der App | 300 Werte je Einheit · NaN | geprüft |
| B-57c | Differenzanzeige | `lib/resultView.ts:84` | Betrag mit Vorzeichen | Regel der App | 2 Beispiele · near ≥10 m bleibt metrisch (nicht geprüft) | geprüft |
| B-57d | Zahl lesen (Komma/Punkt) | `lib/format.ts:83` | Dezimaltrenner nach Sprache | Regel der App | 2 Beispiele · Tausenderpunkt | geprüft |
| B-58 | auf null gerundete negative Zeit | `lib/format.ts:145` | −0,001 s → «-0,0» | Regel der App | Sollwert «0,0» · −0,001 | **abweichend** M-B58 |

### Teil C: Belastung, Erholung, Lauf, Ernährung, Training

| Nr. | Rechenweg | Datei | Formel | Quelle | Nachrechnung · Grenzfälle | Ergebnis |
|---|---|---|---|---|---|---|
| C-01 | Einheitenlast, 7/28/90-Tage-Last, Wochensummen | `domain/diary.ts:31; load.ts:69` | Dauer×RPE, ohne RPE 0; Summen über rollende Fenster; 12 Wochen | session-RPE, Foster 2001, doi:10.1519/00124278-200102000-00019 (formeln #11) | 40 Zufallstagebücher à 100 Tage, eigene Tageszählung; Konfidenz mitgeprüft · leer, eine Einheit, RPE fehlt | geprüft |
| C-02 | Veränderung zur Vorwoche % | `domain/load.ts:47` | (Woche−Vorwoche)/Vorwoche, ab 3 Eintragstagen | Regel der App | 60 Zufallspaare · Vorwoche 0, zu wenige Tage | geprüft |
| C-03 | Typische Woche und Lastsprung >30 % | `domain/load.ts:153` | Mittel der 4 früheren Wochen; Sprung wenn >30 % | Foster 2001, doi:10.1519/00124278-200102000-00019 (formeln #11); Schwelle ohne Quelle (App) | 80 Zufallswochen, Grenze 1300/1301 · eine Vorwoche, halbzahliges Mittel | **abweichend** M-C01 |
| C-04 | Monotonie und Strain | `domain/load.ts:51` | Mittel/SD (Population) der erfassten Tage; Strain=Last×gerundete Monotonie | Foster 1998, doi:10.1097/00005768-199807000-00023 (formeln #29) | 100 Zufallswochen · <5 Tage, Streuung 0 | geprüft |
| C-05 | Akut/chronisch im Tagebuch | `domain/diary.ts:147` | (Summe7/7)/(Summe28/28), ab 14 Eintragstagen | Regel der App; Kritik Lolli 2019, doi:10.1136/bjsports-2017-098110 | 80 Zufallsfenster · leer, 13 Tage, Last 0 | **abweichend** M-C02 |
| C-06 | Wochengrenzen, Sommerzeit, Ortstag | `domain/diary.ts:80` | Kalendertage; localDay je Zeitzone | Regel der App | 3 Zeitzonen × 6 Stichtage × 21 Verschiebungen · DST März/Oktober, Jahreswechsel, Schalttag | geprüft |
| C-07 | Bereitschaftswert und Einstufung — Prozentzahl nicht mehr angezeigt (23.12.), Einstufung intern | `domain/readiness.ts:40` | Mittel der normierten Angaben ×100; (v−1)/9, umgekehrt bei Belastung; Schlaf min(1,min/480) | keine Quelle im Code | 400 Zufallseingaben · leer, 0 min, NaN/Infinity | geprüft |
| C-08 | Schlafdauer lesen/schreiben | `domain/readiness.ts:77` | h:mm und Dezimalstunden | Regel der App | ca. 170 Werte · negativ, 7:60, Infinity | geprüft |
| C-09 | Median, MAD×1,4826, z gegen Grundlinie | `domain/readinessContext.ts:120/224` | z=(x−Median)/max(1,4826·MAD, Mindestbreite), Schwelle 1 | Plews 2012, doi:10.1007/s00421-012-2354-4 (formeln #34, Methode abweichend) | 150 Listen + 150 Schlafreihen · leer, 6 Werte | geprüft |
| C-10 | Wochenlast/HRV-Vergleich, Tage ausserhalb, Beobachtungstag | `domain/readinessContext.ts:147/224` | gleitende 7-Tage-Summen; je Tag späteste Beobachtung | Regel der App | 41-Tage-Reihe, HRV-Reihe · östliche Zeitzone | **abweichend** M-C03 |
| C-11 | Check-in: jüngste 3 gegen 28 Tage | `domain/checkin.ts:76` | Differenz der Mittel, ab 1 Punkt | Regel der App | 300 Zufallsreihen · zu wenige Werte, leer | **abweichend** M-C04 |
| C-12 | Team-Check-in, Wochenbeginn | `domain/checkin.ts:126` | Montag; Tage der Woche; Sortierung nach Abstand | Regel der App | 400 Stichtage + 3 Personen · ohne Check-in, Sonntag/Montag | geprüft |
| C-13 | Bluetooth-Herzfrequenzpaket | `domain/hrv.ts:70; liveHr.ts` | Flags; RR in 1/1024 s | Bluetooth-Standard Heart Rate Measurement (nicht im Code zitiert) | 100 selbst gebaute Pakete · zu kurzes Paket | geprüft |
| C-14 | RMSSD, Analysefenster, gültige Schläge | `domain/hrv.ts:128/136` | Wurzel des Mittels der quadrierten Nachbardifferenzen; ab 30 s | Shaffer & Ginsberg 2017, doi:10.3389/fpubh.2017.00258 (formeln #25) | 60 RR-Reihen · leer, 1 Schlag, Schläge vor 30 s, erster Schlag Ausreisser | **abweichend** M-C06 |
| C-14b | Mittelpuls (Ruhepuls) der HRV-Messung | `domain/hrv.ts:128/136` | 60000 / Mittel der gültigen RR | Shaffer & Ginsberg 2017, doi:10.3389/fpubh.2017.00258 (formeln #25) | 60 RR-Reihen (mit C-14); Fall abgelehnte Messung · leer, abgelehnte Messung | **abweichend** M-C07 |
| C-15 | Artefaktregel und Ablehnungsgrenzen | `domain/hrv.ts:114/136` | 300–2000 ms, Sprung >20 %; >5 % Artefakte; <60 s | Regel der App (formeln #36) | Grenzfälle 5/100, 6/100, 59, 60 Schläge · genau 5 % | **abweichend** M-C05 |
| C-16 | Live-Puls Zielzone, Zusammenfassung | `domain/liveHr.ts:30` | bpm/HFmax; Mittel/Max plausibler Werte | Regel der App | 67 Pulswerte · HFmax 0/null, NaN, <3 Werte | geprüft |
| C-17 | Zyklusstabilität | `domain/cycleStability.ts:75` | Weg, Umkehrungen ab 6°, Effizienz 2·ROM/Weg<0,8 | keine Quelle im Code | 100 Zufallsverläufe · Quellensprung, null | geprüft |
| C-18 | Durability: Erhalt je Testart | `domain/durability.ts:118` | ermüdet/frisch ×100 | Maunder 2021, doi:10.1007/s40279-021-01459-0 (formeln #12) | 40 × 5 Testarten; Brick 56/57 Tage · Nenner 0 | geprüft |
| C-19 | Durability-Urteil | `domain/durability.ts:188` | Median der früheren; Schwelle max(3, t·s·√(1+1/n)); beide jüngsten | Hopkins 2000, doi:10.2165/00007256-200030010-00001 (s aus Nachbardifferenzen: App) | 60 Reihen, t selbst integriert, alle 3 Urteile · keine Punkte | geprüft |
| C-20 | Distanz auf der Kugel | `domain/runTrack.ts:34` | Haversine, R=6 371 000 m | keine Quelle im Code | 300 Punktpaare gegen atan2-Vektorwinkel · gleicher Punkt, Datumsgrenze | geprüft |
| C-21 | Punktannahme, Splits, Pausen, Runden | `domain/runTrack.ts:105` | Genauigkeit ≤30 m, ≤12 m/s; interpolierter Split | Regel der App | simulierter Lauf 4 m/s, 2×400 m · Grenzen 30/31 m, 119/121 m, Handabschluss | geprüft |
| C-22 | Tempo je km und Anzeige | `domain/runTrack.ts:151` | s/(m/1000) | Definition | 200 Zufallspaare · <50 m, <10 s, null, Infinity, 359,6 | geprüft |
| C-23 | Riegel mit Gruppenexponenten | `domain/riegel.ts:23` | t2=t1·(d2/d1)^k | formeln #16 (doi:10.1101/2022.08.31.506028) | 4 Gruppen × 5 Distanzen; Rechenprobe 11319 s · Alter 40, Geschlecht fehlt | geprüft |
| C-24 | VDOT, Zeit zum VDOT, Tempo zum VO2-Anteil | `domain/runMetrics.ts:61` | Daniels/Gilbert | Daniels & Gilbert 1979 nach formeln #15 (doi:10.1101/2022.08.31.506028) | 95 Paare, Bisektion eigen, Probe 49,81 · — | geprüft |
| C-25 | Aktueller VDOT, Prognose, Spanne, lockeres Tempo | `domain/runMetrics.ts:142` | bester VDOT 150 Tage; Riegel aus längstem Rennen 365 Tage; 70/62 % | Daniels & Gilbert 1979 nach formeln #15 (doi:10.1101/2022.08.31.506028) | Testbestand, 4 Distanzen · alt/kurz/leer | **abweichend** M-C14 |
| C-26 | Maximalpuls, Schwellenpuls, Zonen | `domain/runMetrics.ts:183` | HFmax bestätigt ±3; Schwelle Mittelpuls (×0,98 <15 km); 85/90/95/100 % | McGehee 2005, doi:10.1519/15444.1 (formeln #19, abweichend) | 81 Schwellen · Einzelwert, >215 | geprüft |
| C-27 | Trainingslast Lauf | `domain/runMetrics.ts:213` | 100·h·((HF−Ruhe)/(Schwelle−Ruhe))² bzw. 100·h·Faktor² | Regel der App (formeln #18: weicht von Banister-TRIMP ab) | 7 Sportarten × 4 Dauern × 6 Pulse · Schwelle=Ruhe, Dauer fehlt | geprüft |
| C-28 | Fitness/Ermüdung/Form, Rampe, akut/chronisch, Monotonie | `domain/runMetrics.ts:233` | EWMA 42/7; 7 Tage gegen Mittel der 4 Vorwochen | Banister-Modell, Hellard 2006, doi:10.1080/02640410500244697 (formeln #17) | 8 Längen, geschlossene Form · leer, 1 Tag, <35 | geprüft |
| C-29 | Taper-Projektion | `domain/runMetrics.ts:298` | ab Tag −14 55 % der mittleren Last | Bosquet 2007, doi:10.1249/mss.0b013e31806010e0 (formeln #32) | 5 Renntage · Renntag vergangen | geprüft |
| C-30 | Wochenumfang, Sprung, Wochenziel, Serien | `domain/runMetrics.ts:325` | Mo–So; Sprung >1,3× Mittel 4 Wochen ab 30 km | Nielsen 2014, doi:10.2519/jospt.2014.5164 (formeln #31) | 30 Zufallsbestände, 60 Wochentage · Sonntag/Montag, 39/39,5 km, leer | geprüft |
| C-31 | Tempo bei gleichem Puls | `domain/runMetrics.ts:420` | 5er-Pulsband, Monatsmedian, erstes/letztes Quartal | Vesterinen 2014, doi:10.1519/JSC.0000000000000349 (formeln #20, abweichend) | konstruierte Reihe mit Sollwerten 340→320 · leer | geprüft |
| C-32 | Intensität, Startzeiten, Summen, Schuhe, Bestzeiten | `domain/runMetrics.ts:492` | Minuten je Zone; Summen 12 Monate; Bestzeiten skaliert | Regel der App (formeln #21) | Handrechnung an festen Läufen · 365 Tage, leer | **abweichend** M-C09 |
| C-33 | Befund-Schwellen und Kennzahlen | `domain/runFinding.ts:111` | Schwellen der App | Regel der App | Grenzwerte je Befund · null-Kennzahlen | **abweichend** M-C08 |
| C-34 | Zieleingaben, Tempo aus Test, Abschnittszeit | `domain/targetPace.ts:147` | m:ss; Riegel aus Test; Tempo×Strecke | Regel der App | 33 Zeiten, 4×4 Abschnitte, 4 Ziele · Grenzen 1:59/2:00, veralteter Test | geprüft |
| C-35 | HYROX-Aufschlüsselung, Kampfrunden-Abfall | `domain/raceSim.ts:85/146` | Anteil, Abweichung vom Median, Laufabfall (7+8 gegen 1+2); eigener Limiter erst ab sechs Simulationen mit Bestätigung | Regel der App | 25 Zufallssimulationen, alle 3 Urteile · keine Historie, <3 Runden, Runde 1 = 0 | geprüft |
| C-36 | Wetterfenster, Windumrechnung, Antwort | `domain/raceWeather.ts:89` | m/s×3,6; 0–15 Tage | Definition | 24 Tage, 5 Werte · null, ungültige Koordinate | geprüft |
| C-37 | Schnell-Timer | `domain/quickTimer.ts:29` | verstrichen = aktive Zeit; Grenzen 5–3600 s | Regel der App | 100 Zufallsabläufe mit 4 Pausen · 0, Infinity, Uhr rückwärts | geprüft |
| C-38 | Reaktionszeit-Auswertung, Bildrate | `domain/reactionTime.ts:89` | Ausschluss <100/>2000; Ausreisser 3·1,4826·MAD (min. 50); Median, SD(n−1) | keine Quelle im Code | 150 Zufallsserien · leer, alles ausgeschlossen | geprüft |
| C-39 | Tagesbedarf je Disziplin | `domain/fuel.ts:36` | g/kg×Gewicht; Protein 1,6–2,2 | Thomas/Erdman/Burke 2016, doi:10.1249/MSS.0000000000000852; Morton 2018 (formeln #14) | alle Regeln × 4 Gewichte · Gewicht 0/null | geprüft |
| C-40 | Belastungsstufe und Tagesbedarf | `domain/fueling.ts:85` | Minuten/Eintragstag → Spanne g/kg | Thomas/Erdman/Burke 2016, doi:10.1249/MSS.0000000000000852 (formeln #13, #22) | 321 Minutenwerte, 100 Wochen · keine Einträge, Gewicht 0 | geprüft |
| C-41 | g/h, Schweissrate, Masseverlust | `domain/fueling.ts:140` | (Δkg+Trinken)/h; Δ/Start | Sawka 2007, doi:10.1249/mss.0b013e31802ca597 (formeln #24) | 200 Zufallseinheiten · alles fehlend | **abweichend** M-C10 |
| C-42 | Kohlenhydrat-Spanne während der Einheit | `domain/fueling.ts:116` | <45 keine, <75 klein, ≤150 30–60, sonst 60–90 | Thomas/Erdman/Burke 2016, doi:10.1249/MSS.0000000000000852 (formeln #23) | 150 Dauern + 151 · 44/45/74/75/150/151 | **abweichend** M-C11 |
| C-43 | Plan vor/während/nach | `domain/fuelPlan.ts:74` | 1–4 g/kg, 5–10 ml/kg, 10–12 g/kg, 1,0–1,2 g/kg/h, 0,3 g/kg, 1,25–1,5 l/kg | Thomas/Erdman/Burke 2016, doi:10.1249/MSS.0000000000000852 | Fest- und Zufallsgewichte, Grenzfälle · Gewicht 0, negativer Verlust, Magen-Kappung | geprüft |
| C-44 | Schweiss-, Verträglichkeits-, Befindensprofil | `domain/fuelPlan.ts:130` | Median/Min/Max; Gruppenmittel | Regel der App | 100 Zufallsbestände · leer, negative Raten | geprüft |
| C-45 | Turniertag | `domain/fuelPlan.ts:205` | 30–60 g/h je Pause ab 10 min | Regel der App nach Thomas/Erdman/Burke 2016, doi:10.1249/MSS.0000000000000852 | 8×19 Raster · 0 Kämpfe, NaN | geprüft |
| C-46 | Protokoll 28 Tage, Gewichtsrate | `domain/fueling.ts:157/177` | Mittel 7 T gegen Mittel 7 T davor | Regel der App | 100 Gewichtsreihen · <2 Werte, Grenzen des Bands | geprüft |
| C-47 | Energie und Makros | `domain/nutrition.ts:59` | 4/4/9 kcal/g; g/100×Wert | Atwater (im Code ohne Zitat) | 100 Portionen · leer | geprüft |
| C-48 | Grund-/Gesamtumsatz | `domain/nutrition.ts:90` | Mifflin-St Jeor; ×PAL; unter 18 oder ohne belegtes Alter keine Zahl | Mifflin 1990 (Name im Code) | 11×6×5 Raster × 5 PAL · 18. Geburtstag und Tag davor, Geschlecht other, fehlende Werte | geprüft |
| C-49 | Beobachteter Verbrauch | `domain/nutrition.ts:110` | Zufuhr − Δkg·7700/21 | Regel der App | 40 Zufallsmonate · <14 Tage, leer | geprüft |
| C-50 | e1RM und Volumen | `domain/training.ts:57` | Epley kg·(1+(Wdh+RIR)/30), verlässlich ≤10; Summe kg·Wdh ohne Aufwärmsätze | Epley 1985 (formeln #0, nur sekundär) | 17×12×6 Raster · kein Gewicht, Aufwärm-/Zeitsatz, NaN/negativ abgewiesen | geprüft |
| C-51 | Bestwerte, Verlauf, Sätze je Muskel | `domain/training.ts:129` | Maximum je Tag; 7-Tage-Zählung | Regel der App | 12 Zufallseinheiten · Tag 7 und Zukunft ausgeschlossen | geprüft |
| C-52 | Blockvergleich | `domain/training.ts:190` | Mittel 28 gegen 28 Tage; «unverändert» innerhalb der Nachweisgrenze aus der eigenen Streuung, mindestens 1/30 | Regel der App (formeln #35) | 600 Zufallsblöcke · 1 Wert, leer | geprüft |
| C-53 | Sitzungszusammenfassung | `domain/workoutSummary.ts:79` | Volumen, Bestwert, Veränderung % | Regel der App | 60 Zufallssitzungen · ohne Gewicht, leer | geprüft |
| C-54 | Trainingslog aus Sätzen | `domain/setLog.ts:90` | Übernahme Gewicht/Wdh/RIR | Regel der App | RIR 0–5 und 7 · RIR>5, leer | **abweichend** M-C12 |
| C-55 | WOD-Ergebnis | `domain/workoutResult.ts:63` | Runden×Wdh+Rest; Grenzen; fertige Runden | Regel der App | 100 Zufallswerte · null, Überlauf, negativ | geprüft |
| C-56 | Steigerungsvorschlag und Sperren | `domain/progression.ts:38` | 2 Einheiten ≥Ziel+2; 14-Tage-Sperren | Regel der App | Grenzfälle · 14/15 Tage | geprüft |
| C-57 | Rückmeldungen auswerten | `domain/adaptation.ts:40` | Mittel 14 Tage; ≤2 → +10, ≥4 → −10 | Regel der App | 200 Zufallsblöcke · Schmerz, zu früh | geprüft |
| C-58 | Anpassung Bibliothekseinheit | `domain/adaptation.ts:85` | RPE±1, Sätze, Dauer·(1±%) in Regelgrenzen | Regel der App | ±10/20/30 % · Grenze, Sperre | geprüft |
| C-59 | Anpassung eigene Einheit, Kappung | `domain/ownAdaptation.ts:108/149` | Stufen; ±30 % um Ursprung | Regel der App (Text ownAdapt.mark) | Stufen und Dauern · 1 und 20 Sätze | **abweichend** M-C13 |
| C-60 | Wochenrückblick | `domain/weekReview.ts:32` | 7-Tage-Last, Vorwochenmittel Σ28/4 ab 21 Tagen | Regel der App | 40 Zufallsmonate · lückenhaft | geprüft |
| C-61 | Jahresrückblick | `domain/yearReview.ts:68` | Erst→letzt, Richtung, Bestwerte, aktive Monate | Regel der App | konstruiertes Jahr mit Handwerten · leer, Jahreswechsel Ortszeit | geprüft |
| C-62 | Blockwoche, Erledigt je Woche | `domain/trainingBlock.ts:367` | floor(Tage/7)+1 | Regel der App | Handwerte · vor/nach Block | geprüft |
| C-63 | Wochenleiste | `domain/weekStrip.ts:43` | Mo–So, Zählung, Minuten | Regel der App | 420 Tage · Sommerzeittag, leer | geprüft |
| C-64 | Schwerpunkte | `domain/trainingFocus.ts:40` | max. 3 aktiv; Wiedervorlage ≤ heute | Regel der App | Handfälle · 60 Einträge | geprüft |
| C-65 | Wiederholungstempo | `domain/repTempo.ts:190` | Referenz 2 Wdh; Band aus Unsicherheit+Streuung | Regel der App | 200 Zufallssätze · 0 Wdh, ohne Band | geprüft |
| C-66 | Entzerrung, Geschwindigkeitsfehler, Lastvergleich | `domain/barPath.ts:1332` | acos(Achsverhältnis); 0,02+1,96·√(…) | Regel der App (simulationsbasiert) | Matrixeigenschaften, 36 Fehlerbänder · Verhältnis ≥0,97, leer | geprüft |
| C-67 | Hantelbahn: Weg, Geschwindigkeit, seitlich, Verlust | `domain/barPath.ts:1494` | Weg/Dauer, Maximum vy, Spannweite | Definition | synthetische Bahn mit 3 Wiederholungen (Toleranz 2–4 % wegen Phasengrenzen) · nur ideale Bahn, ohne Rauschen | geprüft |
| C-68 | Gang: Winkel aus Punkten | `domain/gaitKinematics.ts:64` | atan2-Winkel | Definition | 35 Segmente, 56 Kniewinkel · zwei gleiche Punkte | geprüft |
| C-69 | Gang: periodischer Umfang | `domain/gaitKinematics.ts:179` | Fourier-Ausgleich K=4 mit linearem Anteil | Methode der App | 30 synthetische Signale · zu wenige Punkte | geprüft |
| C-70 | Gang: Schrittzeiten, Asymmetrie, Streuung | `domain/gaitKinematics.ts:442` | 100·(L−R)/Mittel; SD(n−1); CV | Definition | 50 Schrittfolgen · leer, streuungsfrei | geprüft |
| C-71 | Gang: Bänder und Vergleiche | `domain/gaitProfile.ts:190` | √(Kette²+(t·SD/√n)²); 1,96·SE; hypot | Regel der App | t selbst integriert, 40 Vergleiche · n=1, fehlende Kette | geprüft |
| C-72 | Bildverfolgung Hantelscheibe (Kandidaten, Spur, Phasen, Massstab) | `domain/barPath.ts` | v = Weg/Dauer; 2 % + 1,96·√(Massstab²+Zeit²+Ort²) | Regel der App (docs/hantelweg-app.md); Ellipse und Fehlerfortpflanzung: Lehrbuch | Kosinusbewegung bekannter Grösse, Schrägsicht, Ellipse aus 40 Punktreihen, Lastvergleich · unter 15 cm, Massstab fehlt, 0 kg, 1000 kg | geprüft (nur Rechnung) |
| C-73 | Gang: Bild-/Posenerkennung, Kontakterkennung, Filter | `domain/gaitKinematics.ts, gaitProfile.ts` | Winkel, Schwingungsspanne, Schrittzeiten, Band t·s/√n | Lehrbuch (Winkel, t-Verteilung, Schwingungsanpassung); Grenzen: Regel der App | eigene Drehung, bekannte Schwingung mit Drift, eigene Rasteranpassung · Länge 0, zu wenige Punkte, fehlender Schritt | geprüft (nur Rechnung) |
| C-74 | Gang: Flugzeit, Schrittlänge, Kontaktzeit-/Aufsatzwinkelband, Perspektiv- und Bildratengrenzen | `domain/gaitProfile.ts:190; domain/gait.ts:983` | Flug=60000/Kadenz−Kontakt (Bänder fortgepflanzt, min. 1 Bild); Länge=v/(Kadenz/60); 1/cos33°−1; schräg >0,25 | keine Quelle im Code | gebautes Profil: 120 Zufallssätze; Grenzen 0,25/0,2501, 99,9/100 und 59,9/60 B/s · keine Geschwindigkeit, <3 Kontakte, Kadenz NaN, von vorn | geprüft |
| C-75 | Hantelbahn: Verlustzeile, schnellste Wiederholung, Lastsatz, gespeicherte Werte, Freigabe, Übungseignung | `domain/barPath.ts:1669` | Zeile aus Verlust/Rauschen; Maximum der mittleren Geschwindigkeit; Rundung 1 bzw. 2 Stellen | Regel der App | 100 Zufallssätze, 42 Freigabekombinationen · kein Verlust, Last 0/1000/NaN, Wiederholung ohne Geschwindigkeit | geprüft |
| C-76 | Hinweisregeln an ihren Grenzen (Versorgung, Magen, Gewichtsrate, Durability, Wettkampfsimulation, Lastsprung,… | `domain/insightEngine.ts; fueling.ts; durability.ts:255; raceSim.ts` | Schwellen der jeweiligen Regel | Regel der App | über runInsights: je Regel Fall knapp darunter und knapp darüber; Abschaltung und Ruhezeit · 13/14 Tage, genau 3 %, genau −1,0 %/Woche, 30 % Sprung, Funktion gesperrt | geprüft |
| C-77 | Bester Fortschritt, überfällige Tests, Wochenbericht (Zahlen, Empfängerfilter), Schwerpunkt-Ergebnis | `domain/weekReview.ts:32; weeklyReport.ts; trainingFocus.ts` | Fortschritt = grösste Verbesserung jenseits t·s·√(1+1/4); überfällig ab Tag des Intervalls; Vorwochenmittel Σ28/4 | Regel der App | konstruierte Messreihen mit eigener Schwelle; 35 Tage Tagebuch; 3 Empfänger · 27/28 Tage, Erinnerungen aus, Änderung im Rauschen, ohne Dimension | geprüft |
| C-78 | Reaktionstest: Reizplan und Gerätevergleich | `domain/reactionTime.ts` | Gültigkeit, Median, Streuung, Reizfolge | Ablauf: doi 10.3758/s13428-010-0024-1 laut Code, nicht nachgelesen; Grenzen: Regel der App | gemischte Durchgänge, 8 Reizfolgen, 12 Bildraten · 99/100 ms, 2000/2001 ms, 50/51 ms, Hälfte gültig, leer | **abweichend** M-C78 |
| C-74b | Gang: Streuungsanteil im Band von Kontaktzeit und Aufsatzwinkel | `domain/gait.ts:1016` | 1,96·s/√n | Lehrbuch: t-Verteilung mit n−1 Freiheitsgraden (so auch gaitProfile.ts:190) | 4000 simulierte Läufe mit 3 Kontakten · n = 3 | **abweichend** M-C15 |

### Teil D: Import, Uhr, Übersicht, Geometrie

| Nr. | Rechenweg | Datei | Formel | Quelle | Nachrechnung · Grenzfälle | Ergebnis |
|---|---|---|---|---|---|---|
| D-01 | Abstand zweier GPS-Punkte | `domain/activityFiles.ts:406` | Haversine, R = 6371 km | keine Quelle im Code | Winkel über Einheitsvektoren, 2001 Werte · 1 m bis Tausende km | geprüft |
| D-02 | GPX: Distanz, Dauer, Puls, Schrittfrequenz, Tag/Stunde | `domain/activityFiles.ts:417` | Summe der Punktabstände; letzte − erste Zeit; Mittel; Laufkadenz < 120 verdoppelt | Regel der App | 40 künstliche Dateien · 3–60 Punkte, Zeitzone | geprüft |
| D-03 | GPX: mehrere Abschnitte (trkseg) | `domain/activityFiles.ts:452` | Abschnitte werden nicht verbunden | GPX 1.1, Schema-Beschreibung von trkseg (im Code nicht genannt) | 1 Datei: 2×111 m, 20 km Lücke · Empfangslücke | **abweichend** M-D01 |
| D-04 | TCX: Rundensummen und zeitgewichteter Puls | `domain/activityFiles.ts:509` | Summe; Σ(HF·s)/Σs | Regel der App | 60 Dateien, 1–8 Runden · Trackpunkt-Distanz zählt nicht | geprüft |
| D-05 | FIT: Session-Felder, Skalierung, CRC | `domain/activityFiles.ts:189` | Distanz/100, Zeiten/1000, Epoche 31.12.1989, CRC-16/ARC | FIT-Protokoll (im Code ohne Verweis) | 200 selbst gebaute Dateien, eigene CRC, beide Byte-Reihenfolgen · 0xFF-Werte, veränderte Datei | geprüft |
| D-06 | Zeitgrenzen und Sammelbericht | `domain/activityFiles.ts:610` | ab 2000, höchstens 24 h in der Zukunft; Dubletten über Kennung | Regel der App | 4 Ergebnisse · vor 2000, Zukunft, Dublette | geprüft |
| D-07 | CSV: Zahlen, Dauern, Zeitangaben | `domain/activityImport.ts:99` | h·3600+m·60+s; Komma/Punkt | Regel der App | 12 Zahlformen, 1000 Dauern · leer, --, AM/PM | geprüft |
| D-08 | CSV: Dezimalzeichen im Laufimport | `domain/activityImport.ts:84` | Dezimalzeichen aus der ganzen Datei; sonst Nachfrage | Definition Tausendertrennung | 4000 Zufallsdateien · führende Null, drei Nachkommastellen, Meter mit Tausendertrennung | geprüft |
| D-09 | Ortszeit ↔ UTC mit Sommerzeit | `domain/activityImport.ts:154` | Versatz nach EU- und US-Regel | EU/US-Sommerzeitregel | rund 880 Augenblicke, 2 Zonen · Umstellungen, doppelte Stunde | geprüft |
| D-10 | CSV-Abgleich: Distanzeinheit, Kadenz, Pulsgrenzen, Dubletten | `domain/activityImport.ts:212` | km→m, Meterspalte bei zwei Spalten | Regel der App | 2 Exporte, 7 Sportarten · ungültiges Datum, Dublette | geprüft |
| D-11 | Strong/Hevy: lb→kg, Meilen, Zählung | `domain/workoutImport.ts:154` | 1 lb = 0,45359237 kg; 1 mi = 1609,344 m | Internationale Einheitendefinition | 23 Sätze · 0 Wdh., >1000 kg, 29. Februar | geprüft |
| D-12 | RPE → RIR, ganze Stufen | `domain/workoutImport.ts:204` | RIR = 10 − RPE, 5 ≤ RPE ≤ 10 | Zourdos et al. 2016, J Strength Cond Res 30:267–275 (im Code genannt) | 10 Eingaben · <5, >10, leer | geprüft |
| D-13 | RPE 9,5 → RIR | `domain/workoutImport.ts:204` | 9,5 = keine weitere Wiederholung → 0 | Zourdos et al. 2016 (im Code genannt) | 1 Fall · halbe Stufe | **abweichend** M-D03 |
| D-14 | Intervalluhr: Phasen, Gesamtzeit, Zustand | `domain/workoutClock.ts:117` | prep + n·Arbeit + (n−1)·Pause | Regel der App | 150 Vorgaben, jede Sekunde · NaN, ∞, Pause 0 | geprüft |
| D-15 | Uhranzeige und Signale | `domain/workoutClock.ts:168` | aufgerundete Sekunden | Regel der App | 1000 Zeiten, 4 Signale · negativ, Stundenwechsel | geprüft |
| D-16 | Laufende Einheit: Dauer, Pausen, vergessen | `domain/activeWorkout.ts:130` | Summe aktiver Abschnitte; 1–600 min; 3 h | Regel der App | 200 Verläufe · Doppelpause, lange geplante Einheit | geprüft |
| D-17 | Freie Einheit: Sätze, Wiederholungen, Pause | `domain/freeSession.ts:29` | 1–20 Sätze, 1–100 Wdh., 0–1200 s | Regel der App | 4 Positionen · 0,4 und 99 Sätze, 101 Wdh. | geprüft |
| D-18 | Cockpit-Signale 7 gegen 28 Tage, Datenlücken | `domain/cockpit.ts:100` | (Ø7−Ø28)/Ø28; 15/15/25 % | Regel der App | 180 Tagebücher, 3 Zeitzonen · zu wenige Tage | geprüft |
| D-19 | Übersicht, Wirkungsbericht, Entscheidungsfenster | `domain/cockpit.ts:208` | Mittelvergleich gegen t·s·√2; Fenster 28 Tage | Regel der App (im Kommentar bewusst konservativ) | 200 Reihen · n zu klein, Mittel 0, Zeitumstellung | geprüft |
| D-20 | Montagsbericht: Countdown, nächste Messung, leer | `domain/mondayBrief.ts:31` | Tage bis; Tage über Intervall | Regel der App | 7 Berichte · vergangener Wettkampf | geprüft |
| D-21 | Wochenziel: vier Fenster und Abweichung | `domain/weeklyPlan.ts:35` | 7-Tage-Summen; Σ Dauer·RPE | Regel der App | 10 Stichtage, 2 Zeitzonen · Zeitumstellung, Jahreswechsel | geprüft |
| D-22 | Verfügbarkeit und Neuzugänge — vergleicht seit 23.12. nur Bögen mit denselben beantworteten Fragen | `domain/availability.ts:73` | Median der früheren Werte; Abfall ≥ 15 | Regel der App | 80 Athleten, eigene Formwert-Rechnung · < 3 Bögen, 45/46 Tage | geprüft |
| D-23 | Abdeckung, Dimensionszeilen, Veränderungen, Stufen | `domain/performanceView.ts:61` | Fenster 548 Tage, frisch 90; Stufen 70/40 | Regel der App | feste Fälle · 90/92/550 Tage | geprüft |
| D-24 | Tempo je 100 m/km und Perzentil «von 100» | `domain/meaning.ts:89` | Sekunden·100/Strecke; auf 1–99 begrenzt | Regel der App | 400 Tempi, 5 Perzentile · 0, fehlend | geprüft |
| D-25 | Begrenzer, Stärken, nächster Termin, Empfehlungen | `domain/insights.ts:88` | Wert − Mittel der übrigen; ±10; Datum + Intervall | Regel der App | 200 Profile, 300 Termine · < 3 Achsen, Termin heute | geprüft |
| D-26 | Fälligkeit, Überfälligkeit, Intervallvorschlag | `domain/reminders.ts:39` | letzte Messung + Intervall; Median der Abstände 14–180 | Regel der App | 400 Verläufe · aus, < 3 Werte, 1–730 | geprüft |
| D-27 | Mengenangaben, Dosisgrenzen, Entlastungswoche, Montag | `domain/library.ts:40` | Anteil der Sätze am Mittel; Toleranz 0,05 | Regel der App | 7 Angaben, 4 Wochen, 40 Tage · Bandränder | geprüft |
| D-28 | Vorbelegte Wiederholungen bei «AMRAP−2» | `domain/library.ts:530` | erste Zahl im Text | Wortlaut der mitgelieferten Pläne | 1 Fall (PLN_COMBAT_GRAPPLING_BASE_8W, PLN_HYP_GK_8W) · Text ohne Zielzahl | **abweichend** M-D04 |
| D-29 | Ersatzübungen und Passung | `domain/library.ts:464` | 10·gemeinsam − 4·Stufe − neue Hinweise; Gewicht ≥ 0,7 | Regel der App | 5 Kandidaten · Gleichstand an der Grenze | geprüft |
| D-30 | Planvorlagen: Fassungen und Grenzen | `domain/planLibrary.ts:24` | 5 Fassungen, 20 Vorlagen | Regel der App | 28 Speicherungen · Name leer/gleich | geprüft |
| D-31 | Muskelstufen | `domain/muscleMap.ts:13` | ⌈3n/max⌉ | Regel der App | 300 Verteilungen · 0 | geprüft |
| D-32 | Kiosk: bester gültiger Versuch je Test | `domain/kiosk.ts:66` | Minimum bei Zeiten, sonst Maximum | Bedeutung der Messgrösse | alle unterstützten Tests × 20 · leer, ungültig, keiner | geprüft |
| D-33 | Open Food Facts: kcal, mg, Abrufrate | `lib/openFoodFacts.ts:104` | kcal = kJ/4,184; g·1000; 4/4/9 | 4,184 kJ je kcal (EU 1169/2011); im Code keine Quelle | 1500 Produkte · fehlende Werte, Text | geprüft |
| D-34 | Jahreskarte: Balken und Radar | `lib/performanceCard.ts:88` | \|%\|/max(10, max)·248; Polarkoordinaten | Regel der App | 40 Karten auf Ersatz-Canvas · Prozent fehlt, Lücke im Radar | geprüft |
| D-35 | Zeitzonen und VTIMEZONE | `lib/export/timeZone.ts:62` | Versatz nach EU/US-Regel; RFC 5545 §3.3.5 | RFC 5545 | 800 Augenblicke, 2 Zonen · fehlende und doppelte Stunde | geprüft |
| D-36 | Kalenderdatei | `lib/export/ics.ts:161` | DTEND exklusiv; ≤ 75 Oktette je Zeile | RFC 5545 | 200 Termine + Sonderfälle · Sommerzeit, Jahreswechsel, Emoji | geprüft |
| D-37 | Winkel in Ebene und Raum | `domain/skeleton/geometry.ts:72` | acos/atan2, Projektion | Vektorgeometrie | 2000 Lagen · Nullvektor | geprüft |
| D-38 | Quantil, MAD, Mittel, RMS | `domain/skeleton/stats.ts:7` | Hyndman & Fan Typ 7 | Definition | 300 Reihen · leer | geprüft |
| D-39 | Lokales Polynom, Lücken, Ausreisser | `domain/smoothing.ts:94` | kleinste Quadrate; Hampel | Regel der App | 60 Reihen, eigene Gram-Schmidt-Lösung · zu wenige Punkte, Ränder | geprüft |
| D-40 | Rauschen, Savitzky–Golay, Maximumschwelle, Blickwinkel | `domain/biomech/measure.ts:119` | 1,4826·MAD(Δ²)/√6; Φ⁻¹(0,95^(1/m)); asin/acos | Savitzky–Golay, Normalverteilung | 100 Reihen, 40000 Rauschwerte · kurz, leer | geprüft |
| D-41 | Scheitelwert einer Kurve | `domain/biomech/measure.ts:177` | Parabel: Scheitel exakt | Regel der App | 100 störungsfreie Parabeln · zu kurz | geprüft |
| D-42 | Einmessung aus künstlichen Punkten | `domain/biomech/calibration.ts:122` | Länge/Rumpf; Winkel; Güteformel; Grenzen | Regel der App | 40 Haltungen · Grenzwerte genau/knapp daneben | geprüft |
| D-43 | Frontalansicht: Frequenz, Beckenbewegung | `domain/gaitFrontal.ts:61` | 120/Schrittzyklus; Spitze-Spitze | Regel der App | 4 künstliche Läufer · zu wenige Bilder | geprüft |
| D-44 | Kameraansicht und Beinfrequenz | `domain/gaitView.ts:65` | Breite/Rumpf; Wanderung in Beinlängen | Regel der App | 5 Ansichten, 4 Frequenzen · keine Bilder | geprüft |
| D-45 | Satz verdichten: Mittel, SD, VK, Spannweite | `domain/motionRecord.ts:256` | Stichproben-SD; VK | Definition | 200 Sätze · 1–45 Wiederholungen | geprüft |
| D-46 | Band «Wert ± x» im Bewegungsverlauf | `domain/motionRecord.ts:464` | t(n−1)·s/√n | 95-%-Vertrauensbereich eines Mittels | 1 Fall n = 3 · kleines n | **abweichend** M-D05 |
| D-47 | Änderung des Bewegungsumfangs im Satz | `domain/motionRecord.ts:275` | Welch: t(4)·√(s²/k+s²/k) | Welch | 1 Fall k = 3 · kleines k | **abweichend** M-D06 |
| D-48 | Seitenunterschied: Differenz | `domain/motionRecord.ts:237` | R − L | Regel der App | 3 Fälle · eine Seite, n = 1 | geprüft |
| D-49 | Seitenunterschied: Band bei n = 2 | `domain/motionRecord.ts:241` | Welch df 2: 4,303·√2 = 6,09 | Welch | 1 Fall · n = 2 | **abweichend** M-D07 |
| D-50 | Verlauf und Phasenvergleich gegen eigene Streuung | `domain/motionRecord.ts:579` | t·s·√(1/a+1/b), s aus aufeinanderfolgenden Differenzen | Regel der App | 120 Reihen · leer | geprüft |
| D-51 | Speichergrenzen und Zählungen | `domain/motionRecord.ts:366` | 20 ausführlich, 200 Einträge, 3 je Ansicht | Regel der App | 25 Sätze, 201 Einträge, 6 Einmessungen · Budget | geprüft |
| D-52 | Hantelbahn-/Gangwerte beim Speichern | `domain/motionRecord.ts:775` | runden und klemmen | Regel der App | je 1 Datensatz · ausserhalb der Grenzen | geprüft |
| D-73 | Montagsbericht: Formstand und Befund; athleteToday; Bedeutungszeilen ausser Perzentil | `domain/mondayBrief.ts` | Wochenlast, Mittel aus 4 Wochen, grösste Verbesserung | Regel der App | 35 Tage Tagebuch, Zeit und Weite gemischt, Bedeutungszeilen · leer, 20/21 Tage, Zeitzone, Tempo 0/negativ | **abweichend** M-D73 |
| D-86 | Eingabe Minuten:Sekunden | `components/ui/DurationField.tsx` | 60·min + s | Umrechnung | im Browser gespeichert und gelesen · leer, 0:00, 75 s, 999:59, negativ, 119,999 s | **abweichend** M-D86, M-D86b |
| D-87 | library.ts: materializePlan, auditPlan, Übungsfilter, Satzfelder | `domain/library.ts` | Filter, Zuordnung, Mengenangaben, Plan gegen Regelkette | Regel der App | eigener kleiner Katalog und Plan · leer, unbekannte Übung, über 600 min, mehr als 12 Blöcke, zwei Dezimalkommas | **abweichend** M-D87, M-D87b |
| D-53 | Wiederholungszählung | `domain/repCounter.ts` | Umfang, Zeiten, Winkelgeschwindigkeit, Verlust, Tempo | Regel der App; Winkel: Kosinussatz | Kosinuswege bekannter Grösse, 300 Winkel in Ebene und Raum · 34°/35°, Lücke 0,18/0,3 s, leer, 0 | geprüft (nur Rechnung) |
| D-54 | Gangsignale (Ereigniserkennung) | `domain/gaitSignals.ts` | Polynom, Quantile, Glättung, Lücken, Hauptfrequenz | Lehrbuch (Ausgleichsrechnung, Hampel-Filter, Spektrum); docs/laufanalyse-app.md | Normalgleichungen, exakte Parabel, vier bekannte Frequenzen · leer, zu wenige Punkte, NaN, Rand | **abweichend** M-D54 |
| D-55 | Bewegungsmodelle | `domain/motionModels/` | Winkel und Längen in Rumpflängen; Urteil nach fester Reihenfolge | Regel der App | Figur bekannter Masse, Ansicht 25°/65°, Urteile von Hand · Wert genau auf der Grenze, 5,0°/5,1° verfehlt, verdeckt, 3 Bilder | geprüft (nur Rechnung) |
| D-61 | Ausführungshinweise | `domain/feedback/` | Abweichung gegen Summe der Unsicherheiten; Planung der Hinweise | Regel der App | Umfang, Tempo, Seiten, Verlauf, Reihenfolge der Ablehnungsgründe · genau auf der Grenze, 7,9/8 s, dritter Hinweis, leer | geprüft (nur Rechnung) |
| D-74 | Merkmale der Biomechanik | `domain/biomech/compute.ts` | Gelenkwinkel, Neigung, Tiefe, Wege in Rumpflängen, 1/cos | Lehrbuch (ebene Geometrie) | Figur bekannter Masse von der Seite und von vorn, Vorzeichen links/rechts · ohne Massstab, verdeckter Punkt, unbewegt | geprüft (nur Rechnung) |
| D-75 | Kamera, Bildqualität, Verzögerung | `lib/camera/` | Verzögerung, Rauschen, Bildqualität, Takt, Akku, Bildraten | Wurfparabel, Quantil Typ 7: Lehrbuch; Grenzen: Regel der App | 50 ms Verschiebung wiedergefunden, eigenes Rauschen, Takt bei 10/50/500 ms · leer, 9 Differenzen, Restfenster | **abweichend** M-D75 |

### Teil E: Satzformen, neue Uhrformen, Kampfrunde, Wiedereinstieg

| Nr. | Rechenweg | Datei | Formel | Quelle | Nachrechnung · Grenzfälle | Ergebnis |
|---|---|---|---|---|---|---|
| E-01 | Last des Reduktionssatzes | `domain/setFormats.ts:44` | größte 2,5-kg-Stufe ≤ Anteil·Last, min 2,5, max Last | Regel der App | ganzzahlig, 3202 Werte · 0, unter 2,5 kg | geprüft |
| E-02 | Satzformen: Wiederholungen, Pausen, Anteile | `data/setFormats.ts:23` | 10×10, 5×10, 3×(3×2), 80/60 %, 12-10-8 | docs/training/QUELLENPRUEFUNG-METHODEN.md (Schemata und Pausen sind laut data/setFormats.ts eigene Wahl) | 7 Formen, Summen · — | geprüft |
| E-03 | Satzform anwenden | `domain/setFormats.ts:68` | erledigte bleiben; Rest ab (erledigt mod Schritte); ≤ 20 | Regel der App | 600 Stände · volle Durchgänge, Deckel 20 | geprüft |
| E-04 | Satzform lösen und Last weitergeben | `domain/setFormats.ts:113` | nur Last wandert; Anteil von voller Last | Regel der App | 300 Lasten · Reduktionssatz | geprüft |
| E-05 | Summe «x von y Wiederholungen» | `domain/setFormats.ts:131` | Σ erledigte; Σ Ziele oder leer | Regel der App | 1000 Stände · leer, Aufwärmen, offenes Ziel | geprüft |
| E-06 | Supersatz: Reihenfolge und Pause (zusammenstehende Gruppen) | `domain/superset.ts:73` | Runde für Runde, Pause nach der Runde | docs/trainingsbibliothek.md «Supersatz» | 1500 Einheiten, eigener Rundenlauf · ungleiche Satzzahl | geprüft |
| E-07 | Supersatz verbinden und lösen | `domain/superset.ts:38` | Gruppen ab zwei Übungen | Regel der App | 7 Fälle · erste Übung, unbekannte Einheit | geprüft |
| E-08 | Verbinden nach oben bei bestehendem Paar | `domain/superset.ts:54` | drei verbundene Übungen | Regel der App: «mit vorheriger verbinden» | 1 Fall · Paar darunter | **abweichend** M-E01 |
| E-09 | Freies Training: Paare und Entfernen | `domain/freeSession.ts:32` | zusammenhängende Ketten | Regel der App | alle Muster bis 8 Übungen (>3000) · erste Übung, Kettenkopf | geprüft |
| E-10 | Kampfrunde: Seite, Aktionen, Masse, Notiz | `domain/fightLog.ts:59` | ungerade links; Summe; Runden bis 12 | Regel der App | 500 Zählverläufe · Grenzen 5/250 kg, Runde 0 | geprüft |
| E-11 | Freigabestand je Aufgabe | `domain/returnToTraining.ts:59` | sechs Regeln | docs/training/ENTWURF-WIEDEREINSTIEG.md | 5000 Zufallspläne · gleicher Tag, leere Funktion | geprüft |
| E-12 | Reaktion eintragen | `domain/returnToTraining.ts:71` | nur anhalten, spätester Tag | docs/training/ENTWURF-WIEDEREINSTIEG.md | 16 Fälle · früheres Datum | geprüft |
| E-13 | Uhr mit Blöcken, Blockpause, Auslaufen | `domain/workoutClock.ts:155` | Phasenfolge je Sekunde | Regel der App | 150 Vorgaben, jede Sekunde · Blockpause 0, ohne Auslaufen | geprüft |
| E-14 | Grenzen der neuen Felder, Stufen lesen | `domain/workoutClock.ts:128` | CLOCK_LIMITS | Regel der App | 3 Vorgaben, 3 Eingaben · NaN, 0, über Maximum | geprüft |
| E-15 | Angetippte Schritte und Abschluss-Wiederholungen | `domain/workoutClock.ts:196` | Stationen nacheinander; je Seite ×2 | Regel der App | 3000 Verläufe, Tipp für Tipp · ohne Stufen, fertig | geprüft |
| E-16 | Geschaffte Runden, offene Minuten, Strecke | `domain/clockResult.ts:29` | fertige Arbeitsphasen − übersprungene; Haken; Runden·Meter | Regel der App | 1500 Stände auf eigener Zeitachse · Vorlauf, fertig, ohne Uhrstand | geprüft |
| E-17 | Uhrformate: Zahlen und Gesamtzeit | `data/clockFormats.ts:39` | Vorlauf + Arbeit + Pausen | docs/training/QUELLENPRUEFUNG-METHODEN.md, ABGLEICH-METHODEN.md | 18 Formate, Zeiten von Hand · Blöcke | geprüft |
| E-18 | Beweglichkeit: Einteilung und Hinweise | `data/mobility.ts:46` | Zuordnung nach Muster und Disziplin | src/data/library/exerciseRegistry.json | 10 Übungen, 7 Abfragen · ohne Muster/Sportart | geprüft |
| E-19 | Athlet der Einheit, Plan-Notiz, Fehlzuordnung | `domain/activeWorkout.ts:226` | Kennung plan:<id> · Notiz | Regel der App | feste Fälle · 200 Zeichen, s1 gegen s10 | geprüft |
| E-20 | Nachholen nach Blockende; neuer Block | `domain/trainingBlock.ts:245` | Blockende + 14 Tage | Regel der App | 46 Tage · Tag 27/28 | geprüft |
| E-21 | Widerruf-Listen, Testtag-Grenze, Satzfelder | `domain/healthLists.ts:17` | 6 Kategorien; 250 Personen; Satzform behält Ziel | Regel der App | feste Fälle · Grenze 250 | geprüft |
| E-22 | Supersatz nach Lösen der mittleren Übung | `domain/superset.ts:74` | Paar wechselt ab, Pause nach der Runde | docs/trainingsbibliothek.md «Supersatz» | 1 Fall (3 × 3 Sätze) · nicht benachbartes Paar | **abweichend** M-E02 |
| E-23 | Uhr: trainierte Zeit, Tagebuchminuten, Zeit-Notiz «auf Zeit» | `features/workout/ClockScreen.tsx:110` | min(Uhr, Gesamtzeit) − übersprungen | Regel der App | im Browser gestartet, gespeichert, gelesen · 4000 s liegen gelassen, sofort beendet, Vorlauf übersprungen, nicht fertig | geprüft |
| E-24 | Vergessene Einheit bei Trainer mit mehreren Athleten | `features/workout/saveForgotten.ts:17` | Start bis letzte Aktivität − Pausen, 1 bis 600 min | Regel der App | im Browser: zwei Athleten getrennt, ruhende Plan-Einheit · 54 s ohne Satz, 6 s mit Satz, 800 min | geprüft |

### Registertexte

51 Texte in `src/domain/formulaRegistry.ts` gegen den Code gelesen: 42 passend, 9 falsch oder unvollständig (alle schon in formeln.md).

| Nr. in formeln.md | Kennzahl | Befund |
|---|---|---|
| 0 | one_rm_kg | M-B61: Sonderfall r=1 (und Wdh+RIR) nicht genannt. Prüffall B-61. |
| 6 | fight_endurance_score | M-B62: nur SJFT genannt, Code nimmt min(SJFT, SWFT). Prüffall B-62. |
| 10 | fatigue_index_percent | M-B63: Text «bester−schlechtester» beschreibt Radsprint (letzter) und Schlagtests (erste 30 s gegen Rest) nicht. Prüffall B-63. |
| 11 | load_spike | M-B71: Mindestdaten (Wochen ≥3 Einträge, ≥2) nicht genannt. Prüffall B-71. |
| 12 | durability_retention_pct | M-B64: HYROX und Kampfrunden fehlen. Prüffall B-64. |
| 14 | fuel_sport_carbs_g_per_kg | M-B67: Kampf, Fechten, Mannschaft fehlen. Prüffall B-67. |
| 30 | acute_chronic_ratio | M-B74: Mindestdaten nicht genannt. Prüffall B-74. |
| 34 | readiness_band | M-B77: Mindeststreuung, Höchstalter, Lastfenster nicht genannt. Prüffall B-77. |
| 37 | critical_speed_m_s | Sportmodul ignoriert das Zeitfenster. Prüffall B-35. |
