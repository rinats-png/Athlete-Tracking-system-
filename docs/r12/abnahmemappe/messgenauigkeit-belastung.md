# Messgenauigkeit und Belastungssteuerung

Stand 2026-12-20, R12.15. Teil 1 sammelt, was die Literatur zum typischen
Messfehler der Feldtests sagt; Teil 2 die Belastungskennzahlen und die
Kritik an ihnen. Danach fünf Prüfbögen (M1–M5). Alle Quellen an PubMed
geprüft (PMID, DOI), auf Abstract-Ebene gelesen.

## 1 Wie KYDON den Messfehler verwendet

«Besser/schlechter» entscheidet `src/domain/change.ts` aus der **eigenen**
Streuung der Messungen: Standardabweichung der prozentualen Differenzen
aufeinanderfolgender Messungen durch √2 (das Verfahren für den typischen
Fehler aus Wiederholungsmessungen, Hopkins 2000, Sports Med 30(1):1–15,
PMID 10907753), Schwelle 1,96·√2·TE (`change.ts:43`), ab vier Messungen
(`change.ts:37`). Ein Literaturwert wird dafür nicht gebraucht und nicht
verwendet. Das ist der belastbarste Weg: Gerät, Untergrund und Tester des
Athleten stecken in seiner eigenen Streuung.

Einschränkung: Hopkins setzt Wiederholungen ohne echte Veränderung
voraus. Die Reihe in KYDON läuft über Wochen Training; echte Veränderungen
gehen mit in die Streuung ein. Die Schätzung ist dadurch eher zu gross,
das Urteil «im Bereich deiner Streuung» also vorsichtig — nicht falsch,
aber träge. Offene Frage für die Prüfung: genügt das, oder soll ein
Retest-Paar am selben Tag bzw. in derselben Woche bevorzugt werden?

Literaturwerte erscheinen nur als **Anzeige** im Plandetail (Retest, siehe
M1) und in einzelnen Testbeschreibungen (M2).

## 2 Typischer Fehler je Testart (Literatur)

| Testart | Kennwert | Quelle | Population, Hinweis |
|---|---|---|---|
| Sprint im Feld | CV ≈ 0,9 % | Hopkins et al. 2001, Sports Med 31(3):211–234, PMID 11286357 (Meta-Analyse, 101 Studien) | gesunde Erwachsene; bei Nichtathleten etwa 1,3-fach grösser |
| Sprint 10–20 m, Zeitnahme | Handzeit und einfache Lichtschranken vermeiden: grosse absolute Fehler | Haugen & Buchheit 2016, Sports Med 46(5):641–656, PMID 26660758 | im Katalog: fliegender 20-m-Sprint nur mit Lichtschranke; 10/20/30-m-Sprint auch mit Stoppuhr (M3) |
| Konstante Leistung 1 min – 3 h (Zeitfahren, Ergometer) | CV 0,9–2,0 % | Hopkins 2001 | Labor/Ergometer; Feldläufe mit Wetter nicht untersucht |
| Leistung an der Laktatschwelle | CV ≈ 1,5 % | Hopkins 2001 | |
| Sprunghöhe/-weite | CV ≈ 2,0 % | Hopkins 2001 | |
| Squat Jump, CMJ und andere Sprünge | CV 2,4–4,6 %, Cronbach α 0,97–0,98 (SJ, CMJ) | Markovic et al. 2004, J Strength Cond Res 18(3):551–555, PMID 15320660 | 93 Sportstudierende |
| 1RM | ICC Median 0,97 (0,64–0,99); CV Median 4,2 % (0,5–12,1 %) | Grgic et al. 2020, Sports Med Open 6:31, PMID 32681399 (32 Studien, n = 1595) | Vertrautheit und Trainingserfahrung beeinflussen die Werte |
| Yo-Yo IR1 | CV 4,9 % | Krustrup et al. 2003, Med Sci Sports Exerc 35(4):697–705, PMID 12673156 | 17 Männer (Retest) |
| 20-m-Shuttle-Run | Test-Retest r 0,89 (Kinder), 0,95 (Erwachsene) | Léger et al. 1988, J Sports Sci 6(2):93–101, PMID 3184250 | Korrelation, kein CV |
| ln RMSSD 60 s | gegen 5 min: ICC 0,98, TE 0,11 (Ruhe) | Esco & Flatt 2014, J Sports Sci Med 13(3):535–541, PMID 25177179 | 23 College-Athleten; Übereinstimmung, kein Retest |
| Session-RPE | gültig und zuverlässig über viele Sportarten | Haddad et al. 2017, Front Neurosci 11:612, PMID 29163016 (Übersicht) | |

Querschnitt aus Hopkins 2001: CV grösser bei Nichtathleten (× 1,3), bei
Frauen unter den Nichtathleten (× 1,4) und bei sehr kurzen oder sehr langen
Tests (bis × 1,6); ein Übungsversuch vor der ersten Wertung ist wichtig.
Für die eigene Streuung in KYDON heisst das: die ersten Messungen einer
Person enthalten Lerneffekte und machen die Schätzung eher zu gross.

## 3 Belastungskennzahlen und ihre Kritik

| Kennzahl | Im Produkt | Quelle | Stand der Literatur |
|---|---|---|---|
| Session-RPE-Last | Dauer × RPE (`src/domain/diary.ts:31`) | Foster et al. 2001, J Strength Cond Res 15(1):109–115, PMID 11708692 | breit validiert (Haddad 2017) |
| Monotonie, Strain | Mittel/SD der Tageslasten der laufenden Woche, Strain = Wochenlast × Monotonie (mit der ungerundeten Monotonie gerechnet) (`src/domain/load.ts:104`); Läufe `src/domain/runMetrics.ts:279` | Foster 1998, Med Sci Sports Exerc 30(7):1164–1168, PMID 9662690 | ursprünglich zur Überwachung von Erkrankungen bei Überschreiten individueller Schwellen; SD-Definition offen (M5) |
| A:C-Quotient | Tagebuch gekoppelt (`diary.ts:147`), Läufe entkoppelt (`runMetrics.ts:270`), beide beschreibend, ohne Ampel | Hulin et al. 2016, Br J Sports Med 50(4):231–236, PMID 26511006; Gabbett 2016, Br J Sports Med 50(5):273–280, PMID 26758673 | Kritik: Lolli et al. 2019, Br J Sports Med 53(15):921–922, PMID 29101104 (mathematische Kopplung erzeugt Scheinkorrelation); Impellizzeri et al. 2020, Int J Sports Physiol Perform 15(6):907–913, PMID 32502973 (keine Evidenz für den Einsatz zur Verletzungsvermeidung, das Verhältnis fügt Rauschen und Artefakte hinzu); Williams et al. 2017, Br J Sports Med 51(3):209–210, PMID 27650255 (EWMA statt gleitender Mittel) |
| Fitness/Ermüdung/Form | Banister in fester Parametrisierung | Hellard et al. 2006, PMID 16608765 | Parameter selbst angepasst sehr unsicher (siehe formeln.md E8) |
| Lastsprung | Wochenlast > 30 % über dem Mittel der vier Wochen davor (`src/domain/load.ts:151`, Hinweis «Belastung ansehen») | — | im Formelregister als vorläufige Festlegung der App geführt, ausdrücklich kein Risikogrenzwert; die Umfangsgrenze bei Läufen (formeln.md E10) stützt sich auf eine explorative Kohorte |

**Darstellung der Kritik:** Hulin 2016 fand in einer Kohorte von
Rugby-League-Profis bei sehr hohen Quotienten (etwa 1,5) mehr Verletzungen,
Gabbett 2016 machte daraus eine Praxisempfehlung. Die spätere Kritik ist
grundsätzlich: der gekoppelte Quotient korreliert schon rechnerisch mit
seinen Bestandteilen (Lolli 2019), der Quotient hat keine kausale
Begründung und keine stabile Beziehung zum Verletzungsrisiko (Impellizzeri
2020). KYDON zeigt den Quotienten nur beschreibend («diese Woche das
1,4-fache der letzten vier») und ohne Korridor — das entspricht diesem
Stand. Nicht vereinbar wären ein «sweet spot» 0,8–1,3, eine Ampel oder
eine Risikoaussage; nichts davon steht im Produkt (geprüft in den deutschen
Texten).

---

## M1

**Typischer Fehler der Seed-Tests: Hopkins 2000 als Sammelquelle** · P1

- **Ort:** `src/data/library/programIndex.json` → `tests[].typical_error`, sichtbar im Plandetail (`src/features/library/ProgramDetailScreen.tsx:165`) als «Typischer Messfehler (Literatur): {Wert}» mit Link auf Hopkins 2000 und dem Hinweis «ungeprüft».
- **Befund:** Alle 10 Seed-Tests nennen Hopkins 2000 als Quelle und sind als «Volltext geprüft» markiert. Hopkins 2000 ist eine Methodenarbeit (wie man Zuverlässigkeit misst); test­spezifische Werte stehen dort nicht. Die angezeigten Werte sind damit nicht durch die genannte Quelle gedeckt (Konflikt mit Regel 6).

| Test | Angezeigter Wert | Nächste geprüfte Quelle | Passt? |
|---|---|---|---|
| TEST_5K_TT, TEST_10K_TT | 1–2 % der Gesamtzeit | Hopkins 2001: 0,9–2,0 % bei konstanter Leistung am Ergometer | Grössenordnung ja, Feldlauf nicht untersucht |
| TEST_5RM_DIRECT | 2,5–5 kg je Lift | Grgic 2020: 1RM, Median-CV 4,2 % | nur als Prozent belegt, nicht in kg und nicht für 5RM |
| TEST_3RM_DIRECT | ~2,5 kg | Grgic 2020 (1RM) | wie oben |
| TEST_10RM_DIRECT | ~5 % der Last | — | keine Quelle geprüft |
| TEST_HYROX_HALF_SIM | 3–5 % (setup-abhängig) | — | keine |
| TEST_GPP_CIRCUIT | 3–5 % | — | keine |
| TEST_OPENER_SIM | qualitativ, RPE ±1 | — | keine |
| TEST_MAX_REPS_KLIMMZUG | ±1 Wiederholung | — | keine geprüft |
| TEST_HR_RECOVERY_60S | ±5 Schläge/min | — | keine geprüft |

- **Daneben:** `measurement_error_note` je Test (z. B. «Wetter, Wind und Pacing verzerren ~1–2 %») steht ohne eigene Quelle direkt darüber; gleiche Frage.
- **Wirkung:** nur Anzeige; die Bewertung von Veränderungen nutzt diese Werte nicht (sie läuft über die eigene Streuung).
- **Stand nach der Zusammenführung (Koordinator, Regel 6):** Bis zur Entscheidung sind alle 10 `typical_error` über die Seed-Korrekturen 28–37 (`content/library/kydon_program_seed_korrekturen.json`) auf `null` gesetzt; das Plandetail zeigt die Zeile nicht mehr. Die Rohquelle und die Übersetzungen bleiben unverändert. Wiederherstellen: die Korrektur löschen oder `to` mit geprüfter Quelle füllen. Die Zeile «Messfehler-Hinweis» (`measurement_error_note`) bleibt sichtbar und ist Teil dieses Bogens.
- **Kleinste regelkonforme Lösung (Vorschlag):** Zeitläufe auf Hopkins 2001 umstellen (Quelle ändern, Wert bleibt); RM-Tests auf Grgic 2020 mit «Median-CV 4,2 % (1RM)»; für die übrigen sechs `typical_error` auf `null` setzen, bis eine Quelle vorliegt (das Plandetail blendet die Zeile dann aus). `fulltext_checked` für alle auf `false`.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## M2

**Burpee-Test «Gut reproduzierbar (CV unter 3 %)»** · P2

- **Ort:** `src/data/testCatalogFieldV2.ts:702` (Kurzbeschreibung, 8 Sprachen).
- **Befund:** Im Code steht keine Quelle für den CV. Die im Projekt genannte Normquelle (Podstawski et al. 2019, J Hum Kinet 69:137–147, PMID 31666896; 3862 Frauen und 5971 Männer, 18–25 J.) liefert T-Werte, laut Abstract aber keine Zuverlässigkeit.
- **Vorschlag:** Quelle für «CV unter 3 %» suchen und eintragen oder den Satz streichen.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## M3

**Sprintzeit per Hand** · P2

- **Ort:** 10/20/30-m-Sprint (`src/data/testCatalogAdditions.ts:45`): «Stoppuhr oder Lichtschranke», gerätegebunden (`deviceBound: 'high'`), Vergleich nur innerhalb desselben Geräts.
- **Befund:** Haugen & Buchheit 2016 raten bei 10–20 m von Handzeit und einfachen Lichtschranken ab. Durch die Gerätebindung wird nichts Falsches verglichen; die eigene Streuung wird aber gross, Veränderungen werden erst spät erkennbar.
- **Offene Frage:** Bei Handzeit einen Hinweis zeigen («kleine Fortschritte sind so nicht messbar»)? Kamera-Zeitnahme (R12-Kamerapakete) als Alternative?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## M4

**Zwei A:C-Definitionen** · P1

- **Ort:** Tagebuch `src/domain/diary.ts:147` (gekoppelt: 7-Tage-Mittel durch 28-Tage-Mittel, die akute Woche steckt im chronischen Fenster; ab 14 Tagen mit Eintrag) und Läufe `src/domain/runMetrics.ts:270` (entkoppelt: letzte 7 Tage durch Wochenmittel der 28 Tage davor).
- **Nachrechnung:** `tests/sportwissenschaft-r12.spec.ts:210`: 28 Tage je 10, dann 7 Tage je 20 → entkoppelt 2,0, gekoppelt 1,6.
- **Befund:** zwei Zahlen unter demselben Namen. Die gekoppelte Form zieht den Quotienten rechnerisch Richtung 1 (Lolli 2019).
- **Vorschlag:** beide Stellen auf die entkoppelte Form; Name und Erklärung gleich. Ändert eine sichtbare Zahl im Tagebuch.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## M5

**Monotonie: Tage ohne Eintrag** · P2

- **Ort:** `src/domain/load.ts:104` (Tagebuch): nur Tage mit Eintrag zählen, mindestens 5 von 7; Tage ohne Eintrag gelten als «nicht erfasst», nicht als Ruhetag. Läufe (`runMetrics.ts:279`): alle 7 Tage, Tage ohne Lauf mit Last 0. SD jeweils durch n.
- **Befund:** Foster 1998 rechnet über alle Tage der Woche, Ruhetage mit 0. Wer Ruhetage nicht einträgt, bekommt im Tagebuch eine höhere Monotonie als nach Foster (weniger Nullen, kleinere SD). Die Entscheidung «nicht erfasst ≠ Ruhetag» ist bewusst (Datenehrlichkeit), verändert aber die Kennzahl. n gegen n − 1: Faktor √(6/7) bei 7 Tagen (`tests/sportwissenschaft-r12.spec.ts:220`).
- **Offene Frage:** Ruhetag ausdrücklich eintragbar machen (Last 0) und erst dann Monotonie zeigen? SD-Definition festschreiben?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________
