# Prüfbögen Formeln mit eingeschränkter Evidenz (Klassen B und C)

Stand 2026-12-20, R12.15. Grundlage ist die Einstufung in
[docs/r11/sportwissenschaft.md](../../r11/sportwissenschaft.md) (A belegt,
B belegt mit Übertragung oder Konvention, C Festlegung ohne Quelle). Formeln
der Klasse A stehen hier nur, wenn ein Teil davon B oder C ist.

Je Bogen: Rechnung und Ort im Code, Quelle, Gültigkeitsbereich, typischer
Fehler bzw. SEE, unabhängige Nachrechnung (Prüffall), Befund, offene Frage.
«Unabhängig nachgerechnet» heisst: in `tests/sportwissenschaft-r12.spec.ts`
in geschlossener Form oder aus den Zahlen der Originalarbeit gerechnet, nicht
durch erneuten Aufruf derselben Schleife.

Quellen sind an PubMed geprüft (PMID, DOI) und auf Abstract-Ebene gelesen.
Die Ankreuzfelder sind absichtlich leer.

Übersicht nach Priorität:

| Priorität | Bögen |
|---|---|
| P1 – Aussage für Nutzer hängt an einer Festlegung ohne Quelle | [K5](#k5), [E11](#e11), [D5](#d5), [U1](#u1), [U1b](#u1b), [U2](#u2), [U3](#u3), [U6](#u6) |
| P2 – Übertragung oder Konvention, Rechnung richtig | [K2](#k2), [E4](#e4), [E8](#e8), [E10](#e10), [E12](#e12), [E14](#e14), [E16](#e16), [D3](#d3), [D6](#d6), [U4](#u4) |
| P3 – Bestätigung | [K3](#k3), [K6](#k6), [E5](#e5), [E9](#e9), [E13](#e13), [E15](#e15), [D1](#d1), [D4](#d4), [U5](#u5) |

---

## K2

**e1RM mit RIR im Trainingslog (B)** · P2

- **Rechnung:** kg · (1 + (Wdh + RIR)/30), nur aus Sätzen mit Wdh + RIR ≤ 10 (`src/domain/training.ts:53`, `e1rmReliable`).
- **Quelle:** Epley-Form; RIR-Skala Zourdos et al. 2016, J Strength Cond Res 30(1):267–275, PMID 26049792.
- **Gültigkeit:** bis 10 Wiederholungen bis zum Versagen (Grenze aus R11, `tests/sportwissenschaft.spec.ts:150`).
- **Typischer Fehler:** für Wdh + RIR als «Wiederholungen bis zum Versagen» nicht untersucht; die RIR-Schätzung ist fehlerbehaftet, bei Einsteigern stärker.
- **Nachrechnung:** `tests/training.spec.ts:34` (Trainingslog!J5 = 108).
- **Befund:** Rechnung richtig; die Gleichsetzung Wdh + RIR = Wdh bis Versagen ist eine Übertragung.
- **Offene Frage:** RIR-Zuschlag bei Einsteigern begrenzen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## K3

**Arbeitssätze je Primärmuskel (B)** · P3

- **Rechnung:** Zählt Arbeitssätze nur für den Primärmuskel; Sekundärmuskeln zählen nicht.
- **Quelle:** Festlegung aus Coaching-System v4; die Dosis-Wirkungs-Arbeiten (Schoenfeld et al. 2017, J Sports Sci 35(11):1073–1082, PMID 27433992) zählen Sätze je Muskel, aber nicht einheitlich.
- **Befund:** Konvention, nachvollziehbar.
- **Offene Frage:** Sekundärmuskeln anteilig zählen? (Dafür ist hier keine Quelle geprüft.)

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## K5

**Blockvergleich / Plateau (C)** · P1

- **Rechnung:** Mittel der besten e1RM je Einheit, 28 gegen 28 Tage; |Δ| < 1 % = «unverändert», löst `strength_plateau` aus (`src/domain/insightEngine.ts:455`, `src/domain/cockpit.ts`).
- **Quelle:** keine für 1 %.
- **Typischer Fehler:** Grgic et al. 2020 (Sports Med Open 6:31, PMID 32681399): 1RM-Test-Retest median CV 4,2 % (0,5–12,1 %). Ein e1RM aus Trainingssätzen streut eher mehr. 1 % liegt deutlich unter dieser Streuung.
- **Befund:** «auf/ab» ab 1 % widerspricht dem Sinn von Regel 7 (besser/schlechter nur gegen den Messfehler). Vorschlag V2 aus R11 bleibt: gegen die eigene e1RM-Streuung wie in `change.ts`.
- **Offene Frage:** V2 umsetzen? Ändert sichtbare Hinweise, deshalb Abnahme nötig.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## K6

**Klimmzug mit Zusatzlast (B)** · P3

- **Rechnung:** Epley auf Körpermasse + Zusatzlast, 1–5 Wdh. (`src/data/testCatalogAdditions.ts`).
- **Quelle:** Epley; für Klimmzüge nicht untersucht.
- **Befund:** Übertragung; im Bereich 1–5 Wdh. unkritisch.
- **Offene Frage:** keine.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

---

## E4

**FTP = 0,95 × 20-min-Leistung (B)** · P2

- **Rechnung:** `FTP_FACTOR_20MIN = 0.95` (`src/lib/metrics/index.ts:163`; Test `tests/sportwissenschaft.spec.ts:100`).
- **Quelle der Formel:** Allen & Coggan (Buch). **Prüfung:** Borszcz et al. 2018, Int J Sports Med 39(10):737–742, PMID 29801189, DOI 10.1055/s-0044-101546.
- **Population:** 23 trainierte Radfahrer (männlich).
- **Gültigkeit/Fehler:** Im Mittel kein Unterschied zur individuellen anaeroben Schwelle (Bias −1 bis −5 W), aber Übereinstimmungsgrenzen bis etwa −62 bis +60 W. Zeit bis zur Erschöpfung bei FTP20: 50,9 ± 15,7 min (nicht 60 min).
- **Befund:** Rechnung richtig; als Einzelwert nicht austauschbar mit einer Laborschwelle.
- **Offene Frage:** In der Oberfläche «Schätzung, Einzelabweichung bis etwa ±60 W» nennen? (Text in 8 Sprachen.)

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## E5

**Laktat 4 mmol/l — Stufenfolge (A, Fehler behoben)** · P3

- **Rechnung:** `powerAtLactateThreshold` (`src/lib/metrics/endurance.ts:118`): Stufen nach Belastung sortiert, erster Anstieg über 4 mmol/l, lineare Interpolation, keine Extrapolation. Vorher nach Laktat sortiert (R11 V6).
- **Quelle:** Heck et al. 1985, Int J Sports Med 6(3):117–130, PMID 4030186.
- **Nachrechnung:** `tests/sportwissenschaft-r12.spec.ts:123`: Stufen 150 W/4,2 · 200/2,0 · 250/3,0 · 300/3,9 · 350/6,0 → 300 + 0,1/2,1 · 50 = 302,381 W (vorher 250 W).
- **Befund:** Fehler (niedrig) behoben. Die Funktion speist derzeit keinen gespeicherten Wert (der Stufentest nimmt die eingegebene Schwellengeschwindigkeit), deshalb kein `DERIVE_VERSION`-Wechsel.
- **Offene Frage:** keine.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## E8

**Fitness/Ermüdung/Form (B; Wortgrenzen C)** · P2

- **Rechnung:** EWMA mit 1/42 und 1/7, Form = Fitness − Ermüdung (`src/domain/runMetrics.ts:233`); Wörter ab −25/−10/+5/+15 (`runMetrics.ts:262`).
- **Quelle:** Banister-Modell (1975) in fester Praxisparametrisierung. Hellard et al. 2006, J Sports Sci 24(5):509–520, PMID 16608765: selbst angepasste Parameter streuen stark (τa 38 Tage, 95-%-Bereich 17–59; τf 19, 6–32) und sind teils hoch korreliert.
- **Nachrechnung:** `tests/sportwissenschaft-r12.spec.ts:176`: 28 Tage konstant L = 56,25, dann 14 Ruhetage → Fitness L·(41/42)¹⁴, Ermüdung L·(6/7)¹⁴, Form 33,64 («sehr frisch»). Wortgrenzen festgehalten (`:192`).
- **Befund:** Rechnung richtig. Die Zeitkonstanten sind nicht individuell; die Wortgrenzen haben keine Quelle.
- **Offene Frage:** Wortgrenzen als Produktfestlegung akzeptieren und so kennzeichnen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## E9

**Taper-Projektion (B)** · P3

- **Rechnung:** ab 14 Tage vor dem Rennen 55 % der mittleren Last (`runMetrics.ts:298`).
- **Quelle:** Bosquet et al. 2007, Med Sci Sports Exerc 39(8):1358–1365, PMID 17762369: 2 Wochen, Umfang −41 bis −60 % (Restanteil 0,40–0,59), Intensität und Häufigkeit halten.
- **Nachrechnung:** `tests/sportwissenschaft-r12.spec.ts:196`: 0,55 liegt im Band; Form am Renntag 0,45·L·((41/42)¹⁴ − (6/7)¹⁴) = 15,14.
- **Befund:** Vereinfachung: Last statt Umfang, Stufe statt exponentieller Absenkung — im Code benannt.
- **Offene Frage:** keine.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## E10

**Wochenumfang-Sprung > 30 % (B)** · P2

- **Rechnung:** jüngste abgeschlossene Woche > 30 % über dem Vier-Wochen-Schnitt, ab 30 km (`runMetrics.ts`; Tests `tests/sportwissenschaft.spec.ts:128`, `tests/runMetrics.spec.ts:181`).
- **Quelle:** Nielsen et al. 2014, J Orthop Sports Phys Ther 44(10):739–747, PMID 25155475: explorative Kohorte, 874 Laufanfänger. Über alle Verletzungen KEIN signifikanter Unterschied zwischen < 10 %, 10–30 % und > 30 %; erhöhte Rate nur für «distanzbezogene» Verletzungen bei > 30 %. Die «10-%-Regel» ist nicht belegt (Buist et al. 2008, Am J Sports Med 36(1):33–39, PMID 17940147; RCT ohne Effekt).
- **Gültigkeit:** Laufanfänger; die Quelle misst den Sprung über zwei Wochen.
- **Befund:** Darf nur als Beschreibung («deutlich mehr als zuletzt») erscheinen, nicht als Risikoaussage (Doktrin: keine Aussagen über Verletzungsrisiken). Sichtbarer Text heute (`runs.finding.volume_jump`, `src/i18n/de.extra.json:2610`, 8 Sprachen): «Die letzte Woche war {pct} Prozent über dem Schnitt davor: {km} km. Größere Sprünge fallen vielen Läufern auf, bevor der Körper nachkommt.» Der zweite Satz ist keine ausdrückliche Risikoaussage, behauptet aber etwas über «viele Läufer» ohne Quelle und deutet eine Überlastung an. Nicht geändert (Wortlaut in 8 Sprachen, Produktentscheidung).
- **Offene Frage:** zweiten Satz streichen oder durch eine reine Beschreibung ersetzen (z. B. «Das ist deutlich mehr als in den Wochen davor.»)?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## E11

**Last aus Puls und Ohne-Puls-Faktoren (C)** · P1

- **Rechnung:** Stunden · Pulsanteil² · 100 mit Pulsanteil = (HF − Ruhe)/(Schwelle − Ruhe); ohne Puls Faktoren je Sportart (Kraft 0,55, Rad 0,65, Wandern 0,6, Lauf 0,75, Trail 0,8, Schwimmen 0,6, Sonstiges 0,6) (`runMetrics.ts:205`).
- **Quelle:** an TRIMP angelehnt (Banister); Form und Faktoren gesetzt.
- **Nachrechnung:** `tests/sportwissenschaft-r12.spec.ts:167`: 1 h Lauf ohne Puls = 56,25; 1 h bei 150/Ruhe 50/Schwelle 170 = (100/120)²·100 = 69,44. Faktoren festgehalten.
- **Befund:** Alle Lastwerte (E8, E9, U3 für Läufe) erben diese Festlegung. Im Register als vorläufig geführt.
- **Offene Frage:** Faktoren belegen (z. B. über sRPE-Vergleich) oder als grobe Schätzung kennzeichnen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## E12

**Schwellenpuls, Zonen, Maximalpuls (C / B / C)** · P2

- **Rechnung:** Schwellenpuls = Durchschnittspuls des stärksten Laufs über 9,5–21,5 km, unter 15 km · 0,98 (C). Zonen 85/90/95/100 % davon (`runMetrics.ts:196`, B: Lauf-Zonierung nach Friel, Buch, nicht gegengelesen). Maximalpuls ≤ 215, durch zweiten Lauf ± 3 Schläge bestätigt (C).
- **Nachrechnung:** `tests/sportwissenschaft-r12.spec.ts:282`: zoneBounds(170) = [145, 153, 162, 170].
- **Befund:** `TRAINING_ZONES` in `src/lib/metrics/endurance.ts:147` (0,81/0,89/0,96/1,02) ist unbelegt und unbenutzt (R11 V7, nicht entfernt — fremde Datei, keine Wirkung).
- **Offene Frage:** V7 umsetzen? Friel-Zonen am Buch gegenlesen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## E13

**Lockeres Tempo 62–70 % VDOT (B)** · P3

- **Quelle:** Daniels’ E-Bereich (Buch), verbreitet 59–74 % VO2max; die App nimmt einen engeren Ausschnitt.
- **Befund:** konservativ; nicht gegengelesen.
- **Offene Frage:** keine.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## E14

**Regeln nach Einheitennamen, Tempo bei gleichem Puls (C)** · P2

- **Rechnung:** Wortlisten, 6-Schläge-Band, 12 Hm/km, ± 25 % vom Median.
- **Befund:** Festlegungen, im Register als vorläufig geführt; Wetter und Tagesform nicht herausgerechnet.
- **Offene Frage:** Als Produktfestlegung akzeptieren?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## E15

**Herzfrequenzdrift (B)** · P3

- **Rechnung:** (2. Hälfte − 1. Hälfte)/1. Hälfte · 100. Definition; aussagekräftig nur bei gleichem Tempo (steht in der Anleitung).
- **Offene Frage:** keine.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## E16

**Ermüdungsresistenz, Wettkampfsimulation (B / C / A)** · P2

- **Rechnung:** Quotient ermüdet/frisch (B); Untergrenze 3 Prozentpunkte (C); Veränderung gegen die eigene Streuung wie in `change.ts` (A).
- **Offene Frage:** Untergrenze 3 Prozentpunkte belegen oder an den typischen Fehler koppeln?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

---

## D1

**Sayers — Spanne 15–90 cm (Formel A, Spanne C)** · P3

- **Rechnung:** 60,7·h(cm) + 45,3·m(kg) − 2055 (`tests/sportwissenschaft.spec.ts:205`: 40 cm/80 kg = 3997 W).
- **Quelle:** Sayers et al. 1999, Med Sci Sports Exerc 31(4):572–577, PMID 10211854: 108 College-Athleten und Nichtathleten, aus Squat-Jump-Daten, SEE 355 W; mit CMJ-Daten weniger genau (Technikstreuung).
- **Befund:** Spanne ist Plausibilitätsgrenze der App (C), unkritisch.
- **Offene Frage:** Hinweis «aus Squat-Jump-Daten» beim CMJ zeigen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## D3

**Ermüdungsindex (B)** · P2

- **Rechnung:** (bester − schlechtester)/bester · 100 (`tests/sportwissenschaft.spec.ts:216`).
- **Befund:** Definition; wann ein Wert «auffällig» ist, hat keine Quelle (vorläufig geführt). Zur Zuverlässigkeit des Index wurde in R12.15 keine Quelle geprüft.
- **Offene Frage:** Statt Schwelle nur Verlauf gegen die eigene Streuung zeigen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## D4

**Seitenunterschied (A/B)** · P3

- **Rechnung:** |L − R| / stärkere Seite · 100. Keine Schwelle «auffällig» (richtig so, keine Risikoaussage).
- **Befund:** 0/0 ergibt 0 % statt «kein Wert» (R11 V8); über die Eingabegrenzen nicht erreichbar, nicht geändert.
- **Offene Frage:** keine.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## D5

**Vorläufige Werte 0–100 (C)** · P1

- **Rechnung:** Griff-, Kampfausdauer-, Laufökonomie-, Rad-Schwellen- und Schwimmtechnik-Wert: Skalierungen ohne Referenzkollektiv.
- **Befund:** Im Register und in der Oberfläche als vorläufig markiert. Ohne Referenzkollektiv ist 0–100 keine Einordnung.
- **Offene Frage:** Behalten (als eigene Verlaufszahl) oder durch Rohwerte ersetzen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## D6

**Einordnung «schwach … Elite» (B)** · P2

- **Rechnung:** Perzentilgrenzen 15,9/50/84,1/97,7 aus Mittelwert ± SD unter Normalverteilungsannahme (`src/domain/rating.ts:48`).
- **Nachrechnung:** `tests/sportwissenschaft-r12.spec.ts:240`: die Grenzen sind 100·Φ(−1), Φ(0), Φ(1), Φ(2) (Abweichung < 0,05 Prozentpunkte; Φ unabhängig nach Abramowitz & Stegun 7.1.26).
- **Befund:** Konvention richtig umgesetzt. Die 68 Referenzwerte sind nicht am Volltext abgeglichen (R11 V9).
- **Offene Frage:** V9 (Volltextabgleich) beauftragen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

---

## U1

**Messfehler: Mindestzahl und Schwelle (A; Mindestzahl C)** · P1

- **Rechnung bis 22.12.2026:** TE = SD der prozentualen Differenzen / √2, nachweisbar ab 1,96·√2·TE, ab 4 Messungen.
- **Rechnung seither:** Unterschied zum Mittel der vier Messungen davor > max(t(0,975; df)·s·√(1 + 1/4), ein Ableseschritt); s aus den Folgedifferenzen aller früheren Messungen, ab der 5. Messung (`judgeDifference` in `src/domain/change.ts`; Zahlen `docs/sprint/OFFEN-AENDERUNGSREGEL.md`, Teil A).
- **Quelle:** Hopkins 2000, Sports Med 30(1):1–15, PMID 10907753.
- **Befund (aus R11, bestätigt):** Die zu bewertende Änderung geht selbst in die Streuung ein; bei genau 4 Messungen kann ein einzelner Sprung nie als nachweisbar gelten (Schwelle 1,96·D/√3 > D). Vorsichtig im Sinne von Regel 7, für Nutzer aber nicht offensichtlich (R11 V10).
- **Offene Frage:** V10 ist mit der neuen Regel beantwortet (der beurteilte Wert bleibt draussen). Offen: Freigabe der neuen Regel und der Literaturwerte in `src/data/measurementError.ts`.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## U1b

**Trendwort ±0,5 % je 30 Tage (C)** · P1

- **Rechnung:** `testTrend` (`src/domain/analytics.ts:89`): «verbessert/verschlechtert» ab Steigung ±0,5 %/30 Tage, ab 3 Messungen.
- **Befund:** ohne Quelle und ohne Bezug zur Streuung — gleicher Regel-7-Konflikt wie früher U1a (R11 V11).
- **Offene Frage:** V11 umsetzen (Wort nur, wenn die Änderung über die Spanne die eigene Streuung übersteigt)?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## U2

**Formvorhersage-Band (B, Befund mittel)** · P1

- **Rechnung:** Gerade durch die Messungen; Band bis 22.12.2026 ±1,96·TE, seither Vorhersageintervall der Regression, t(0,975; n−2)·s·√(1 + 1/n + (x−x̄)²/Sxx) (`src/domain/formProjection.ts`).
- **Befund:** Das Band enthält nur den Messfehler, nicht die Unsicherheit der Geraden; bei 3 Messungen ist «erreicht das Ziel» zu sicher (R11 V1).
- **Nachrechnung:** Abdeckung bei 4 Messungen vorher 44–74 %, jetzt 95 % (`scripts/aenderungsregelSim.ts`, `docs/sprint/OFFEN-AENDERUNGSREGEL.md`).
- **Offene Frage:** V1 ist umgesetzt — freigeben?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## U3

**A:C, Monotonie, Strain, Lastsprung** · P1

Ausführlich in [messgenauigkeit-belastung.md](messgenauigkeit-belastung.md#m4).

- **Rechnung:** sRPE = Dauer × RPE (Foster et al. 2001, PMID 11708692); Monotonie = Mittel/SD, Strain = Wochenlast × Monotonie (Foster 1998, PMID 9662690); A:C beschreibend ohne Ampel; Lastsprung > 30 % gegen vier Wochen (C).
- **Nachrechnung:** `tests/sportwissenschaft-r12.spec.ts:210`: dieselben Lasten (28 Tage je 10, 7 Tage je 20) ergeben entkoppelt (Läufe, `runMetrics.ts:270`) 2,0 und gekoppelt (Tagebuch, `diary.ts:147`) 1,6. `:220`: Monotonie mit SD durch n; mit n − 1 wäre sie um den Faktor √(6/7) kleiner.
- **Befund:** zwei verschiedene Zahlen unter demselben Namen; SD-Wahl ist eine Festlegung.
- **Offene Frage:** eine Definition für beide Stellen (Vorschlag: entkoppelt, weil die gekoppelte Form den Quotienten künstlich Richtung 1 zieht; Lolli 2019)?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## U4

**Bereitschaft und Tageskontext (C, ausdrücklich)** · P2

- **Rechnung:** Selbstauskunft gleich gewichtet (`readiness.ts`); Tageskontext gegen Median ± MAD·1,4826 über 28 Tage, |z| > 1 (`readinessContext.ts:113`).
- **Nachrechnung:** `tests/sportwissenschaft-r12.spec.ts:248`: Φ(1/1,4826) = 0,75 (MAD·1,4826 schätzt die SD bei Normalverteilung); robustScale([1, 2, 3, 4, 100]) = 1,4826 (Ausreisser zählt nicht).
- **Befund:** Statistik richtig; Gewichtung, Fenster und |z| > 1 sind gesetzt. HRV-Steuerung in der Literatur über ln RMSSD und 7-Tage-Mittel (Plews et al. 2012, PMID 22367011; 2013, PMID 23852425; R11 V3).
- **Offene Frage:** V3 umsetzen?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## U5

**HRV-Messung: Artefaktgrenzen (A / C)** · P3

- **Rechnung:** RMSSD ab 60 s; Artefakte ausserhalb 300–2000 ms oder > 20 % Sprung; > 5 % Artefakte → ungültig (`tests/hrv.spec.ts:44`).
- **Quelle:** Esco & Flatt 2014, J Sports Sci Med 13(3):535–541, PMID 25177179: 60 s ln RMSSD gegen 5 min bei 23 College-Athleten, ICC 0,98, TE 0,11 (Ruhe). Das ist Übereinstimmung mit der 5-min-Messung, keine Test-Retest-Zuverlässigkeit.
- **Befund:** Grenzen gesetzt (C), plausibel.
- **Offene Frage:** keine.

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________

## U6

**Ernährung: 7700 kcal/kg, PAL, beobachteter Umsatz, Schweiss-Stufe (A / B / C)** · P1

- **Grundumsatz (A):** Mifflin et al. 1990, Am J Clin Nutr 51(2):241–247, PMID 2305711: 498 Gesunde, 19–78 J., normal- und übergewichtig, R² = 0,71. Die App nutzt die vereinfachte Geschlechtsform; `tests/sportwissenschaft-r12.spec.ts:256` zeigt < 1 % Abweichung von der vollen Gleichung (9,99·kg + 6,25·cm − 4,92·J + 166·m − 161). Für Athleten mit viel fettfreier Masse nicht aufgestellt.
- **7700 kcal/kg (B):** statische Näherung; die tatsächliche Energiedichte der Gewichtsänderung hängt von deren Zusammensetzung ab.
- **PAL-Stufen 1,2–1,9 (B):** verbreitete Konvention.
- **Beobachteter Umsatz — Fehler behoben (mittel):** `observedTdee` (`src/domain/nutrition.ts:110`) teilte die Differenz zweier Wochenmittel (Tag 1–7 gegen Tag 22–28, Abstand 21 Tage) durch 28. Das Defizit bzw. der Überschuss wurde um ein Viertel unterschätzt (Beispiel: −0,1 kg/Tag → 577,5 statt 770 kcal/Tag). Jetzt `OBSERVED_WEIGHT_SPAN_DAYS = 21` (`nutrition.ts:41`), `algorithmVersion` 1.0.0 → 1.1.0. Regression `tests/sportwissenschaft-r12.spec.ts:267`. Kein gespeicherter Wert betroffen (Anzeige wird jedes Mal neu gerechnet), deshalb kein `DERIVE_VERSION`-Wechsel. Der Oberflächentext «über 28 Tage» bleibt richtig (das Fenster ist 28 Tage).
- **Schweiss-Stufe aus Minuten (C):** Sawka et al. 2007 (PMID 17277604) belegt die Schweissrate, nicht die Stufen.
- **Offene Frage:** Hinweis «für sehr muskulöse Personen ungenauer» bei Mifflin? Alternative mit fettfreier Masse (Mifflin: REE = 19,7·FFM + 413) anbieten, wenn eine Körperzusammensetzung vorliegt?

**Entscheidung:** ☐ freigegeben ☐ abgelehnt ☐ ändern  
Prüfer/in: ______________ Datum: __________
