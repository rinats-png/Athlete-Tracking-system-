# Gegenprüfung 1: Formelkorrekturen

Geprüft: Stand `7a86b89c` (Zweig `cloud/s-korrektur-formeln`) gegen `origin/cloud/integration`, am 22.12.2026.
Nummern wie in [formeln.md](formeln.md) (0-basiert). Am Produktcode wurde nichts geändert.
Diese Prüfung ist keine Abnahme.

## Ergebnis

**Nicht freigabereif.** Vier Punkte müssen vorher behoben werden:

1. **Nr. 30:** Die neue Sperre des Belastungsverhältnisses lässt sich mit einem einzigen alten Eintrag umgehen; der Ausgangsfehler (2,00 bei gleicher Last) ist weiter auslösbar.
2. **Nr. 10:** Gespeicherte Zirkelwerte nach alter Rechnung stehen im Verlauf neben neuen; daraus entsteht eine Scheinverbesserung.
3. **Nr. 37:** Das Sportmodul rechnet weiterhin mit einer zweiten, schwächeren Fassung und gibt auch unmögliche Werte als «Kritische Geschwindigkeit» samt Trainingsbereichen aus.
4. **Registertexte:** Nutzer sehen sie in Profil, Bericht und Sportmodul, aber nur auf Deutsch.

| Nr. | Kennzahl | Urteil | Kurz |
|---|---|---|---|
| 0 | `one_rm_kg` | Mangel leicht | Rechnung und Registertext stimmen; Kommentar übertreibt den Beleg |
| 6 | `fight_endurance_score` | Mangel mittel | Text stimmt; Wert übernimmt alte Zirkelwerte und bleibt laut formeln.json für Judo und BJJ leer |
| 10 | `fatigue_index_percent` | **Mangel schwer** | neue Rechnung richtig, Altwerte nicht getrennt |
| 11 | `load_spike` | Mangel mittel | Text stimmt; Einheiten ohne RPE erzeugen falsche Hinweise |
| 12 | `durability_retention_pct` | Mangel leicht | Rechnung und Registertext stimmen; Bildschirmtext nennt vier von sechs Quellen |
| 14 | `fuel_sport_carbs_g_per_kg` | Mangel leicht | Einstufung jetzt schlüssig; Regelversion nicht erhöht |
| 29 | `load_monotony` | Mangel mittel | «Monotonie 0» ist weg; Strain auf gemischter Grundlage, fast gleiche Tage sprengen den Wert |
| 30 | `acute_chronic_ratio` | **Mangel schwer** | Sperre umgehbar, Lücken zählen als 0 |
| 34 | `readiness_band` | Mangel mittel | Text stimmt; Lastvergleich wertet Lücken als 0 |
| 37 | `critical_speed_m_s` | **Mangel schwer** | Test richtig, Sportmodul nicht |

Für die deutschen Registertexte gilt zusätzlich bei allen Nummern Mangel M4 (unten).

## Rechenfälle

«Soll» stammt aus einem eigenen Python-Skript oder Handrechnung ohne App-Code, «Ist» aus dem gebündelten App-Code.

| Nr. | Fall | Soll | Ist |
|---|---|---|---|
| 0 | 100 kg × 5 / × 10 / × 1 | 116,67 / 133,33 / 100 | gleich |
| 0 | Trainingslog 100 × 5, RIR 2 | 100 · (1 + 7/30) = 123,33 | 123,33 |
| 6 | SJFT 12, Abfall 20 % | Mittel aus 50 und 57,14 = 53,57 | 53,57 |
| 6 | SJFT 12; Zirkel 30/28/26/29, alt 13,3 und neu 3,3 gespeichert | einheitlich, nach neuer Rechnung 75 | vor der neuen Messung 63,1, danach 75,0, bei gleicher Leistung |
| 10 | 30/28/26/24 | 20 % | 20 % |
| 10 | 28/30/26/24 | 14,29 % | 14,286 % |
| 10 | 20/24/26/28 | kein Abfall | kein Wert |
| 10 | 24/30/20/24 | 0 % (erster gegen letzter) | 0 %, trotz Einbruch auf 20 |
| 10 | Schlag 60 s, 100 gesamt, 60 in den ersten 30 s | 33,33 % | 33,333 % |
| 10 | Schlag 60 s, 50 gesamt, 60 in den ersten 30 s (Tippfehler) | kein Wert | **100 %** (bekannt als M-B39) |
| 11 | Vorwochen 700, laufende 910 / 917 | 30 % nein / 31 % ja | gleich |
| 11 | jede Woche 7 × 100, in den Vorwochen 3 von 7 ohne RPE | kein Sprung | **Sprung 75 %** |
| 12 | Zirkel 30 → 24; Rad 1000 → 800 | 80 / 80 | 80 / 80 |
| 12 | SJFT A 6, C 10; HYROX 280, 300 → 330, 340 | 83,3 / 86,6 | gleich |
| 12 | Kampf 20/18/15; Brick 240 → 260 s/km | 75 / 92,3 | gleich |
| 14 | Schwimmen, 70 kg, 5–8 g/kg | 350–560 g | 350–560 g |
| 34 | Schlaf 6,7,8,7,6,8,7; heute 5,4 | z = −1,08, unter dem Band | −1,1, `below` |
| 34 | dasselbe, heute 5,52 | z = −0,998, im Band | −1,0, `within` |
| 34 | 14 Tage Tagebuch, täglich 300 | keine Abweichung | **`above`** (2100 gegen Median 1200) |
| 34 | 35 Tage je 300, laufende Woche ohne RPE | unbekannt | **`below`, z = −70** |

### Nr. 29: fünf Trainingstage, zwei weitere Tage

Tageslasten 300, 300, 400, 200, 500 (Summe 1700).

| Was die zwei übrigen Tage sind | Soll-Monotonie | Ist | Strain Ist |
|---|---|---|---|
| dokumentierte Ruhetage (Last 0) | 1,379 | 1,38 | 2346 |
| kein Eintrag | aus fünf Tagen 3,334 | 3,33 | 5661 |
| Einheit ohne RPE | unbekannt; aus fünf Tagen 3,334 | 3,33 | 5661 |
| ein Ruhetag, eine Einheit ohne RPE | aus sechs Tagen 1,802 | 1,80 | 3060 |
| alle sieben Tage 300 | nicht definiert (Streuung 0) | kein Wert | kein Wert |
| fünf Tage je 300, zwei ohne Eintrag | nicht definiert | kein Wert | kein Wert |
| fünf Tage je 300, zwei Ruhetage | 1,581 | 1,58 | 2370 |
| sechs Tage 300, ein Tag 301 | 857,7 | **857,73** | **1 802 091** |

Der Strain wird mit der gerundeten Monotonie gebildet (2346 statt 2344); das ist belanglos.
Mit Streuung durch n − 1 wäre der erste Fall 1,28 statt 1,38.

Verzerrung:

- **Fehlender Tag, der in Wahrheit Ruhetag war:** Monotonie und Strain deutlich zu hoch (3,33 statt 1,38).
- **Einheit ohne RPE als 0 gezählt (alte Fassung):** zu niedrig. Wären es zwei Tage mit 300 gewesen, wäre der wahre Wert 3,73; die alte Fassung gab 1,38, die neue gibt 3,33. Die Korrektur geht also in die richtige Richtung.
- **Strain:** Die Wochenlast enthält unbekannte Tage als 0 und bekannte Teillasten ausgeschlossener Tage, die Monotonie nicht. Im selben Beispiel wäre der wahre Strain rund 8580 statt 5661.

Foster 1998: Das Abstract definiert Monotonie als Tagesmittel durch Standardabweichung und sagt **nichts** zu trainingsfreien Tagen; der Volltext ist kostenpflichtig und blieb ungelesen. Haddad 2017 (Volltext) definiert ebenso über die Tageslasten einer Woche, ohne Ruhetage zu regeln. Eine offene Studie (PMC13808219, 2026, Methodenteil gelesen) nimmt alle sieben Tage und setzt Ruhetage auf 0. Das stützt die Behandlung dokumentierter Ruhetage als 0; für fehlende Einträge belegt es nichts.

### Nr. 30: Tagebuch, letzte 7 gegen letzte 28 Tage

| Fall, jede Einheit 300 | Soll | Ist |
|---|---|---|
| lückenlos 13, 14, 27 Tage | kein Wert | kein Wert |
| lückenlos 28, 35 Tage | 1,00 | 1,00 |
| **ein Eintrag vor 200 Tagen, dann 14 Tage täglich** | kein Wert | **2,00** |
| Wochen 2–4 nur 11 von 21 Tagen erfasst, letzte Woche voll | kein Wert oder Vorbehalt | 1,56 |
| 28 Tage erfasst, ältere 21 ohne RPE | kein Wert | **4,00** |
| 28 Tage erfasst, letzte 7 ohne RPE | kein Wert | **0** |
| Läufe, 34 / 35 Tage gleich | kein Wert / 1,00 | gleich |

### Nr. 37: Strecke (m) / Zeit (s)

| Fall | Soll (m/s; m; Schätzfehler m) | Ist |
|---|---|---|
| Test: 1160/240, 2280/520, 3480/820 | 4,000; 200; 0 | gleich |
| Test: 1200/240, 2400/520, 3600/820 | 4,136; 221,6; 33,8 | gleich |
| Test, zwei Läufe: 1200/240, 3600/820 | 4,138; 206,9; keiner | gleich |
| Grenze 120 und 900 s | gezählt: 3,846; 238,5 | gleich |
| 119 oder 901 s dabei | zählt nicht, kein Wert | kein Wert |
| gleiche Zeit; gleiche Strecke | kein Wert | kein Wert |
| negatives D′ (1000/300, 2400/600) | kein Wert | kein Wert |
| Test: 2400/520, 2500/600 | unplausibel: 1,25; 1750 | **wird ausgegeben** |
| Modul: 1,5 Meilen in 600 s, Cooper 2500 m | unplausibel: 0,717; 1984 | **wird ausgegeben** |
| Modul: 1,5 Meilen in 800 s bei RPE 3, Cooper 2400 m bei RPE 3 | nicht maximal, kein Wert | **0,175; 2274** |
| Modul mit drei Läufen: 2414/600, 3219/840, 2850/720 | Ausgleichsgerade 3,354; 412,7; 27,4 | 3,354; **401,5**; kein Fehler (dritter Lauf unbenutzt) |

Modell ist Strecke = CS · Zeit + D′, kleinste Quadrate der Strecke auf die Zeit, Meter und Sekunden, D′ als Achsenabschnitt, Schätzfehler mit n − 2 erst ab drei Läufen.
So rechnen auch Galbraith 2011 (Volltext, drei Läufe) und Figueiredo 2021 (Volltext, zwei oder drei Läufe).
Patoz 2021 (Volltext) nennt die Strecke-auf-Zeit-Fassung bei Läufen mit konstantem Tempo statistisch nicht passend, aber verbreitet. Mit Geschwindigkeit gegen 1/Zeit ergäbe das Beispiel 4,186 statt 4,136 m/s; bei zwei Läufen sind beide gleich.
Das Fenster 2–15 min ist mit Poole 2016 (Volltext) vereinbar.

## Mängel

### Schwer

**S1, Nr. 30, `src/domain/diary.ts:147-160`.** Geprüft wird nur, ob irgendein Eintrag alt genug ist (`entries.some(e => e.day <= covered)`), nicht ob das Fenster erfasst ist. Der Registertext «erst wenn das Tagebuch 28 Tage abdeckt» stimmt deshalb nicht. Fehltage und Einheiten ohne RPE zählen als 0. Betroffen: Tagebuch, Cockpit, Wochenrückblick.
Empfehlung: Sperre an Einträgen innerhalb des Fensters festmachen, beide Teilfenster auf Mindestabdeckung prüfen, bei Einheiten ohne RPE keinen Wert ausgeben.

**S2, Nr. 10, `src/data/testCatalogDocument.ts:188-196`.** Alte Ergebnisse behalten (Maximum − Minimum), neue rechnen erster gegen letzter Satz. Gleiche Sätze 30/28/26/29 ergeben 13,3 alt und 3,3 neu; das Sportmodul zeigt −10,0 Punkte bei «kleiner ist besser». Das verletzt harte Regel 7. `REVISED_PROTOCOLS` (`src/data/protocolV1.ts:312`) enthält den Zirkel nicht, eine Migration fehlt. Auch `sportScores.ts` und die Profilachsen nehmen den Wert.
Empfehlung: aus den gespeicherten vier Sätzen neu rechnen (verlustfrei möglich). Eine Migration braucht Schemaversion +1.

**S3, Nr. 37, `src/domain/sportModule.ts:119-157`.** Zweite Implementierung neben `src/domain/fieldPhysiology.ts:80-103` (gegen §16). Sie nimmt nur zwei Läufe, bis zu 90 Tage auseinander und ab 61 s Zeitunterschied, und prüft weder Anstrengung noch Plausibilität. Bei 61 s Abstand verschieben 50 m Streckenfehler das Ergebnis um 0,82 m/s. Bildschirm und Trainingsbereiche nennen die Zahl «Kritische Geschwindigkeit» ohne Hinweis auf eine Näherung; das Fenster fehlt in `sportModule.*` und in der Bedingungsliste des Kommentars.
Empfehlung: nur noch `criticalSpeedFromRuns` verwenden, Plausibilitätsgrenze mit Quelle festlegen, Anzeige als Schätzung kennzeichnen, bei nicht maximalen Läufen keinen Wert.

### Mittel

**M4, alle Nummern, `src/features/profile/ProfileScreen.tsx:341-345`, `src/features/report/ReportScreen.tsx:686-693`, `SportModuleScreen.tsx` (Zeile mit `CRITICAL_SPEED_FORMULA`).** Registertexte sind nur deutsch, für Nutzer aber sichtbar. Verletzt harte Regel 10 und den Prüfpunkt «Übersetzungen». Der Mangel bestand vorher, der Zweig verlängert die Texte. Freigabehindernd, obwohl die Zahlen selbst nicht betroffen sind.

**M5, Nr. 29, `src/domain/load.ts:104-137`.** Strain mischt zwei Grundgesamtheiten (siehe oben). Eine sehr kleine, aber nicht verschwindende Streuung ergibt 857,73 und 1,8 Mio. Der Bildschirmtext sagt nicht, dass Ruhetage einzutragen sind und Tage ohne RPE wegfallen.
Empfehlung: Strain nur bei vollständig bekannter Woche; Ruhetag ausdrücklich erfassbar machen oder darauf hinweisen; eine Obergrenze oder Mindeststreuung als Festlegung der App kennzeichnen.

**M6, Nr. 11, `src/domain/load.ts:100-101,151-159`.** Einheiten ohne RPE zählen in Vor- und laufender Woche als 0: falsche und übersehene Hinweise. Fehltage in den Vorwochen wirken ebenso (3 von 7 Tagen erfasst ergibt +133 %).

**M7, Nr. 34, `src/domain/readinessContext.ts:35-71,153-230`.** Wochensummen behandeln Fehltage und Einheiten ohne RPE als 0. Ein neues Tagebuch meldet bei gleicher Last «über dem Band», eine Woche ohne RPE «unter dem Band».

**M8, Nr. 6, `src/domain/sportScores.ts:113-141`.** Der kleinste Abfall gewinnt über alle Messungen; durch S2 springt der Wert ohne Leistungsänderung. Dass die Achse für Judo und BJJ immer leer bleibt, übernehme ich aus formeln.json und habe es nicht selbst nachgestellt.

**M9, Nr. 37, `src/data/testCatalogFieldV2.ts:75-100`.** Die Eingabe erlaubt 30–1800 s, das Fenster 120–900 s. Fällt ein Lauf heraus, erfährt der Nutzer weder das noch, dass deshalb der Schätzfehler fehlt.

**M10, Nr. 10.** Glaister 2004 (Abstract) fand erster gegen letzter Sprint als einzige der vier Rechnungen ohne brauchbare Wiederholbarkeit; Glaister 2004 und 2008 empfehlen das prozentuale Dekrement. Der Registertext nennt nur «in der Sprintliteratur üblich». Die Wahl ist vertretbar, denn das Dekrement meldet bei 20/24/26/28 12,5 % «Abfall», die Schwäche gehört aber in den Hinweis.

### Leicht

- **Nr. 10:** Bei Steigerung steht kein Wert und keine Erklärung. Der Kommentar in `src/lib/metrics/index.ts` nennt noch bester gegen schlechtester. Tippfehler ergeben 100 % (M-B39, bekannt).
- **Nr. 0:** Der Kommentar in `src/lib/metrics/strength.ts:22-39` nennt 1–10 Wiederholungen «gut belegt». Reynolds 2006 (Abstract) empfiehlt höchstens zehn, nur für Bein- und Brustpresse. Zweite Rechnung mit RIR in `src/domain/training.ts:57-65`. Die Registerangabe «höchstens zehn» stimmt für alle sieben betroffenen Tests.
- **Nr. 11:** Die typische Woche wird vor dem Vergleich gerundet (M-C01, bekannt).
- **Nr. 12:** `durability.method` nennt in allen acht Sprachen weder HYROX noch Kampfrunden; Kommentar «vier Quellen» in `src/domain/durability.ts`.
- **Nr. 14:** `ruleVersion` und Prüfdatum blieben trotz geänderter Evidenzstufe unverändert. Sportbezogene Spannen tragen «Konsensuspapier», obwohl Thomas 2016 nach Belastung staffelt und nicht nach Sportart (3–5, 5–7, 6–10, 8–12 g/kg).
- **Nr. 29:** Der Registertext sagt «Tage ohne Lauf»; gezählt wird die Last aller Aktivitäten (`src/domain/runMetrics.ts:279-285`).
- **Nr. 34:** Der Hinweis «belegte Fassung» ist stärker als der Beleg.

## Die vier eingeräumten Punkte

| Punkt | Urteil | Hindert die Freigabe? |
|---|---|---|
| (a) Fehltage uneinheitlich | Drei Regeln für dieselbe Lücke. Empfehlung: im Tagebuch gilt überall «unbekannt», nur dokumentierte Ruhetage sind 0. Bei Läufen ist 0 vertretbar, solange die Aufzeichnung vollständig ist; das gehört an die Anzeige. | **Ja für Nr. 30** (S1). Für 11, 29, 34 nachziehen oder offenlegen. |
| (b) alte Zirkelwerte | neu rechnen, siehe S2 | **Ja** |
| (c) Originalquellen | Für die Formeln 29 und 37 durch diese Prüfung weitgehend geschlossen. Foster 1998 im Volltext, Epley 1985 sowie Monod & Scherrer 1965 bleiben ungelesen. | Nein, sofern das Register nichts daraus behauptet, was nicht gelesen wurde |
| (d) nur deutsch | acht Sprachen oder Texte aus der Anzeige nehmen | **Ja** (Regel 10) |

## Quellen und Lesart

| Quelle | Gelesen | Wofür |
|---|---|---|
| Foster 1998, [10.1097/00005768-199807000-00023](https://doi.org/10.1097/00005768-199807000-00023) | Abstract; Volltext kostenpflichtig | 29 |
| Foster et al. 2001 (PMID 11708692) | Abstract | 11, 29 |
| Haddad et al. 2017, [10.3389/fnins.2017.00612](https://doi.org/10.3389/fnins.2017.00612) | Volltext | 29 |
| Offene Studie 2026, [PMC13808219](https://pmc.ncbi.nlm.nih.gov/articles/PMC13808219/) | Methodenteil | 29, 30: Ruhetage als 0 |
| Lolli et al. 2019, [10.1136/bjsports-2017-098110](https://doi.org/10.1136/bjsports-2017-098110) | nur Titel | 30; Aussage im Register damit ungeprüft |
| Impellizzeri et al. 2020, [10.1123/ijspp.2019-0864](https://doi.org/10.1123/ijspp.2019-0864) | Abstract | 30 |
| Nielsen et al. 2014, [10.2519/jospt.2014.5164](https://doi.org/10.2519/jospt.2014.5164) | Abstract | 11: kein signifikanter Unterschied insgesamt |
| Frandsen et al. 2025, [10.1136/bjsports-2024-109380](https://doi.org/10.1136/bjsports-2024-109380) | Abstract | 11: Hinweis bezieht sich dort auf einzelne Läufe |
| Glaister et al. 2004, [DOI](https://doi.org/10.1519/1533-4287(2004)18%3C459:TRAVOF%3E2.0.CO;2) | Abstract | 10 |
| Glaister et al. 2008, [10.1519/JSC.0b013e318181ab80](https://doi.org/10.1519/JSC.0b013e318181ab80) | Abstract | 10 |
| Maunder et al. 2021, [10.1007/s40279-021-01459-0](https://doi.org/10.1007/s40279-021-01459-0) | Abstract | 12: Begriff, nicht der Quotient der App |
| Thomas et al. 2016, [10.1249/MSS.0000000000000852](https://doi.org/10.1249/MSS.0000000000000852) | Abstract; Kohlenhydrattabelle in der öffentlichen Fassung | 14 |
| Shaw et al. 2014, [10.1123/ijsnem.2014-0015](https://doi.org/10.1123/ijsnem.2014-0015) | Abstract | 14: Schwimmen 3–10 g/kg |
| Plews et al. 2012, [10.1007/s00421-012-2354-4](https://doi.org/10.1007/s00421-012-2354-4), und 2013, [10.1007/s40279-013-0071-8](https://doi.org/10.1007/s40279-013-0071-8) | Abstracts | 34: stützen Mittelung, nicht Median/MAD oder die Grenze 1 |
| Reynolds et al. 2006, [10.1519/R-15304.1](https://doi.org/10.1519/R-15304.1) | Abstract | 0 |
| Galbraith et al. 2011, [10.4172/2161-0673.1000101](https://doi.org/10.4172/2161-0673.1000101) | Abstract und Methoden, Autorenfassung | 37 |
| Galbraith et al. 2014, [10.1123/ijspp.2013-0507](https://doi.org/10.1123/ijspp.2013-0507) | Abstract | 37 |
| Hughson et al. 1984, [10.1055/s-2008-1025875](https://doi.org/10.1055/s-2008-1025875) | Abstract | 37: dort Geschwindigkeit gegen 1/Zeit, nicht die Gerade der App |
| Pettitt et al. 2012, [10.1055/s-0031-1299749](https://doi.org/10.1055/s-0031-1299749) | Abstract | 37 |
| Poole et al. 2016, [10.1249/MSS.0000000000000939](https://doi.org/10.1249/MSS.0000000000000939) | Volltext, einschlägige Stellen | 37 |
| Patoz et al. 2021, [10.1007/s00421-021-04675-8](https://doi.org/10.1007/s00421-021-04675-8) | Volltext, einschlägige Stellen | 37 |
| Figueiredo et al. 2021, [10.3389/fphys.2021.680790](https://doi.org/10.3389/fphys.2021.680790) | Volltext, einschlägige Stellen | 37 |
| Anderson et al. 2026, [10.1007/s40279-026-02410-x](https://doi.org/10.1007/s40279-026-02410-x) | Abstract, Übersichtstabellen | 37: zwei Läufe kommen in Studien vor, kein Konsens |
| Nixon et al. 2021, [10.1007/s00421-021-04780-8](https://doi.org/10.1007/s00421-021-04780-8) | Abstract | 37: 16,4 gegen 15,2 km/h, also rund 8 % über MLSS |

## Prüfläufe

- Prüfbau vollständig; `npm run lint` ohne Fehler; `checkLocale` für sieben Sprachen gegen Deutsch ohne Befund.
- 394 Prüffälle bestanden (314 und 80, Projekt `phone`), keiner fehlgeschlagen. Darin sind bewusst als Fehlschlag markierte Fälle bekannter Mängel enthalten.
- Kein vorhandener Prüffall deckt S1, S2, den Strain oder unplausible Werte im Sportmodul ab. Der grüne Lauf widerlegt die Mängel deshalb nicht.

## Ungeprüft

- Volltexte von Foster 1998 und 2001, Lolli 2019, Hughson 1984, Galbraith 2014; Epley 1985 und Monod & Scherrer 1965 gar nicht.
- Quellen zu den Skalenenden von SJFT und SWFT (Nr. 6).
- Die Mängel S1 bis S3 wurden an den Rechenfunktionen nachgewiesen und die Anzeigewege im Code verfolgt, nicht mit Bildschirmaufnahmen belegt.
- Synchronisation alter Ergebnisse zwischen Geräten; ganze Prüfsammlung und andere Bildschirmgrössen; übrige Einträge des Registers.

---

# Nachprüfung

Geprüft: Stand `b9b29c4f` am 22.12.2026, mit den alten Rechenfällen, neuen Fällen und Aufnahmen aus einem Prüfbau mit gesäten Daten. Am Produktcode wurde nichts geändert.

## Gesamturteil

**Noch nicht freigabereif.** Die drei ursprünglichen Rechenfehler sind nicht mehr auslösbar. Vier Punkte hindern:

1. **N1 (neu):** Nicht eingetragene Ruhetage lösen einen falschen Lasthinweis aus.
2. **N2 (neu):** Ein älterer, schwächerer Lauf lässt eine gültige kritische Geschwindigkeit verschwinden oder verschiebt sie.
3. **S2, Rest:** Für alte Zirkel steht im Sportmodul «Noch nicht gemessen», in der Auswertung der alte Wert ohne Hinweis.
4. **M4:** Registertexte weiterhin nur deutsch.

## Urteil je Mangel

| Mangel | Urteil | Nachweis |
|---|---|---|
| S1 Belastungsverhältnis | **behoben** | Alteintrag vor 200 Tagen: kein Wert (vorher 2,00); 21 Tage ohne RPE: kein Wert (4,00); letzte Woche ohne RPE: kein Wert (0). Am Bildschirm bestätigt. Nebenwirkung siehe N1 |
| S2 alte Zirkelwerte | **teilweise** | alt 13,3 und neu 3,3: Sportmodul zeigt 3,3 ohne Veränderung (vorher −10). Erklärung für den Nutzer fehlt |
| S3 kritische Geschwindigkeit | **teilweise** | nur noch eine Rechnung; 0,72 m/s und 0,175 m/s werden nicht mehr ausgegeben. Neu: N2 |
| M4 Übersetzungen | **offen** | eingeräumt; `CRITICAL_SPEED_FORMULA` sagt zudem weiter «aus zwei maximalen Läufen» |
| M5 Strain | **teilweise** | Strain nur bei sieben bekannten Tagen. Monotonie 857,73 bei 6 × 300 und 1 × 301 bleibt; der Registertext nennt es, der Bildschirm nicht |
| M6 Lastsprung | **teilweise** | alte Fälle (75 %, 133 %) weg; dafür N1 |
| M7 Erholungsband | **teilweise** | neues Tagebuch und Woche ohne RPE: kein Urteil mehr; dafür N1 |
| M8 Kampfausdauer | **behoben** | alter Zirkelwert zählt nicht: ohne neue Messung kein Wert, mit neuer 75,0 |
| M9 ausgeschlossene Läufe | **teilweise** | Hinweis im Sportmodul, aber nur neben einem Wert; der Critical-Speed-Test selbst meldet nichts |
| M10 Glaister im Register | **behoben** | Hinweis vorhanden |
| Leichte Punkte 0, 10, 12, 14, 29 | **behoben** | Kommentare, HYROX und Kampfrunden, Regelversion 1.0.1, «ohne Aktivität» |
| M-C01, M-B39 | offen | weiter als bekannte Mängel markiert |

## Neue Mängel

### N1 (schwer): fehlende Ruhetage werden zu Trainingstagen

`src/domain/diary.ts`, `weekLoad` und `acuteChronic`. Fünf bekannte Tage werden auf sieben hochgerechnet. Wer Ruhetage nicht einträgt, bekommt die Last der Trainingstage auch für sie.

Jede Woche fünfmal 300, Vorwochen mit eingetragenen Ruhetagen:

| Laufende Woche | Verhältnis (wahr 1,00) | Sprung (wahr 0 %) | Belastung 7 Tage |
|---|---|---|---|
| Ruhetage eingetragen | 1,00 | 0 % | im Band |
| nur heute noch nicht eingetragen | 1,13 | +17 % | **darüber** |
| beide Ruhetage fehlen | **1,30** | **+40 %, Hinweis** | **darüber** |

Am Bildschirm steht dann gleichzeitig «7 Tage 1.500 AU», «Übliche Woche 1.500 AU», «Zur Vorwoche 0 %» und «Diese Woche liegt 40 % über deiner üblichen Woche». Das Tagebuch zeigt «üblich 1.500 AU, 2.100 AU, darüber».
Der mittlere Fall tritt jeden Tag bis zum abendlichen Eintrag auf, wenn heute ein Ruhetag ist.

`korrektur-zehn.md` nennt nur die Gegenrichtung (Hinweise werden seltener).
Meine Empfehlung «unbekannt statt 0» meinte: bei zu vielen unbekannten Tagen kein Vergleich, nicht Hochrechnen.
Empfehlung: Sprung und Band nur aus vollständig bekannten Wochen, den laufenden Tag ohne Eintrag auslassen und das Fenster gestern enden lassen, und am Bildschirm sagen, dass ein Ruhetag ein Eintrag ohne Einheit ist.

### N2 (mittel, freigabehindernd): alte Läufe verfälschen die Gerade

`src/domain/sportModule.ts:123-149`. Statt des jüngsten Paars gehen jetzt alle Läufe aus 90 Tagen ein, auch mehrere derselben Strecke.

| Läufe | Soll aus eigener Rechnung | Ist |
|---|---|---|
| 1,5 Meilen 540 s, Cooper 3000 m, beide aktuell | 3,256 m/s; 656 m | gleich |
| dazu Cooper 2800 m vor 78 Tagen | Gerade 2,700; 956 | **kein Wert** |
| dazu Cooper 2600 m vor 78 Tagen | Gerade 2,144; 1256 | **kein Wert** |
| dazu 1,5 Meilen in 620 s vor 79 Tagen | Gerade 3,362; 502 | 3,362; 502 |

Wer sich verbessert, verliert also seinen Wert ohne Hinweis (am Bildschirm bestätigt) oder bekommt eine Mischung aus zwei Formständen. Der eigene Kommentar der Funktion warnt genau davor.
Empfehlung: je Strecke nur den jüngsten Lauf verwenden.

## S2: wer den Ermüdungsindex liest

| Stelle | Alter Wert | Sieht der Nutzer, warum? |
|---|---|---|
| Sportmodul `sportModule.ts:49` | ausgeschlossen | **nein**: «Noch nicht gemessen», «0 von 4 gemessen» |
| Profilradar, auch im Bericht, `scoring.ts:91,105` | ausgeschlossen | **nein**: Achse ohne Wert |
| Kampfausdauer `sportScores.ts:54` | ausgeschlossen | nein |
| Auswertung `ResultScreen.tsx:139-155` | **angezeigt, 13,33** | **nein**, kein Hinweis auf die frühere Rechnung |
| Bericht, «Herkunft der Rechenwerte» | Zahl nicht gezeigt | nennt die neue Formel auch für das alte Ergebnis |
| Verlauf, Vergleich, Ziele, Trainersicht | lesen die Wiederholungssumme, nicht den Index | entfällt |
| CSV | enthält den Index nicht | entfällt |
| JSON-Sicherung | enthalten, mit `deriveVersion` | technisch erkennbar |
| KYDON-Fragen, Coach Copilot, Kohortenvergleich, Radarfunktion der Datenbank | kein Lesezugriff auf den Index gefunden; die Datenbankfunktion ruft der Client nicht auf | entfällt |
| Ermüdungsresistenz `durability.ts` | rechnet aus den Sätzen, nicht betroffen | entfällt |

Der Ausschluss statt einer Neuberechnung ist fachlich zulässig. «Noch nicht gemessen» ist aber eine falsche Aussage über eine vorhandene Messung.
Empfehlung: eigener Text («nach früherer Rechnung, nicht vergleichbar») im Sportmodul, im Radar und an der Zahl in der Auswertung, in acht Sprachen.
Wird ein altes Ergebnis bearbeitet, rechnet die App es ohne Ansage neu und stempelt es als neu.

## S3: die Grenze von 70 %

Es gibt nur noch `criticalSpeedFromRuns`. Die Grenze ist im Code und im Register als vorläufige Setzung von KYDON gekennzeichnet; **eine Quelle fehlt**, und `korrektur-zehn.md` erwähnt sie nicht.

Aus dem Modell folgt: Anteil = CS / (CS + D′/T), mit T = Dauer des längsten Laufs. Verworfen wird, wenn D′ grösser ist als 0,43 · CS · T. Die Profile sind angenommene, fehlerfreie Werte, keine Messdaten.

| Profil (CS in m/s, D′ in m) | 2 + 4 min | 3 + 5 min | 3 + 7 + 12 min | 2 + 15 min |
|---|---|---|---|---|
| Anfänger 2,4; 120 | 83 % | 86 % | 94 % | 95 % |
| Anfänger 2,4; 250 | **70 %, verworfen** | 74 % | 87 % | 90 % |
| Freizeit 3,2; 180 | 81 % | 84 % | 93 % | 94 % |
| Mannschaftssport 3,5; 300 | 74 % | 78 % | 89 % | 91 % |
| Mannschaftssport 3,3; 400 | **66 %, verworfen** | 71 % | 86 % | 88 % |
| Gut trainiert 4,5; 150 | 88 % | 90 % | 96 % | 96 % |
| Spitze Mittelstrecke 5,6; 300 | 82 % | 85 % | 93 % | 94 % |
| Spitze Langstrecke 5,9; 120 | 92 % | 94 % | 97 % | 98 % |
| Sprinttyp 3,2; 450 | **63 %, verworfen** | **68 %, verworfen** | 84 % | 86 % |

Ergebnis: Mit einem langen Lauf ab etwa 7 min verwirft die Grenze keines dieser Profile. Echte Ergebnisse gehen nur verloren, wenn alle Läufe kurz sind und die Reserve gross ist. Dann ist die Schätzung ohnehin unsicher.
Umgekehrt ist sie durchlässig: 1200 m in 240 s und 2700 m in 720 s ergeben 3,125 m/s mit D′ 450 m, obwohl der lange Lauf schwach sein kann. Bei 720 s lässt sie D′ bis 30 % der Strecke zu.
Als Schutz gegen Unmögliches vertretbar, kein Gütenachweis. Beim Verwerfen erfährt der Nutzer den Grund nicht: Im Sportmodul fehlt der Abschnitt, im Critical-Speed-Test steht nur «Kein auswertbarer Wert».

## Eingemischte Zweige

`git diff 7a86b89c b9b29c4f -- src/domain src/data` durchgesehen:

- **Nr. 12:** Schwelle aus der eigenen Streuung, mindestens ein Ableseschritt; Brick nur über 5 km; gleiche Rundenzahl. Alle sechs Quellen rechnen wie zuvor (80; 80; 83,3; 86,6; 75; 92,3). Der Bildschirmtext passt.
- **Nr. 0:** «mehr als 5 in Reserve» ohne Zahl zählt nicht für die Schätzung. 100 × 5 bei RIR 2 bleibt 123,33.
- **Nr. 14:** Tagesspannen unverändert. Geändert ist die Zufuhr während der Einheit (über 150 min 30–90 statt 60–90 g/h), das ist nicht Nr. 14.
- **Nr. 6, 10, 30, 34:** keine Änderung ausser den oben genannten.

Neue Rechenfehler durch das Einmischen habe ich in den zehn Formeln nicht gefunden. N1 und N2 stammen aus der Korrektur selbst.

## `korrektur-zehn.md`

Die Angaben zur Lesetiefe von Foster, Haddad, Reynolds, Maunder, Impellizzeri, Lolli, Plews und Galbraith passen zu dem, was öffentlich lesbar ist; ob die Sitzung sie gelesen hat, kann ich nicht nachweisen. Die genannten Prüffälle B und C gibt es. Falsch oder veraltet:

- **Nr. 30, «Fehlende Tage zählen weiter 0»:** widerspricht dem Code und dem eigenen Abschnitt darunter.
- **Nr. 11 und 34, «unverändert, Text ergänzt»:** Die Rechnung ist geändert (Hochrechnung ab fünf Tagen).
- **Nr. 37:** Die 70-%-Grenze und die Ausgleichsgerade über alle Läufe fehlen. Poole 2016 steht als Beleg für das Zeitfenster im Code, aber nicht in der Tabelle.
- **Nr. 29:** Die Bedingung für den Strain fehlt.
- **Nr. 10:** Der Registertext beruft sich auf Glaister 2004; die Tabelle nennt nur 2008 als «heute nein».
- **Nr. 11, «keine nennt die 30 % als Grenze»:** Nielsen 2014 verwendet «mehr als 30 %» als Gruppe. Richtig ist: kein belegter Grenzwert.
- **Referenzrechnungen:** C-19 heisst noch «mind. 3 Punkte». C-03 prüft nur voll erfasste Wochen, B-28 nur einwandfreie Läufe; N1 und N2 fallen dort nicht auf.

## Prüfläufe und Aufnahmen

- Prüfbau vollständig, `npm run lint` und `checkLocale` für sieben Sprachen ohne Befund.
- 349 Prüffälle bestanden (`phone`), keiner fehlgeschlagen, einschliesslich der als Fehlschlag markierten bekannten Mängel.
- Zwölf Bildschirme mit gesäten Daten aufgenommen und als Text ausgelesen (S1, S2, S3, N1, N2). Die Bilder liegen nur im Arbeitsverzeichnis der Prüfung, nicht im Repository.
- Nebenbefund: In der Auswertung des Zirkels steht der rohe Schlüssel `metrics.reps`, im Sportmodul stehen `run_1_5_mile` und `cooper_12min` statt der Testnamen.

## Ungeprüft

- Trainersicht und Abgleich zwischen Geräten nur im Code verfolgt, nicht am Bildschirm.
- Andere Sprachen und Bildschirmgrössen, die ganze Prüfsammlung, übrige Registereinträge.
- Die im ersten Teil genannten ungelesenen Quellen.

---

# Zweite Nachprüfung

Geprüft: Stand `22803a34` am 22./23.12.2026 (Korrekturen in `31d60a0f`, Übersetzungen in `f0d01a29`). Die Rechenfälle liefen auf `7c66e79e` und `22803a34` mit gleichem Ergebnis. Am Produktcode wurde nichts geändert.

## Gesamturteil

**Noch nicht freigabereif.** Fünf der zehn Nummern (0, 6, 10, 12, 14) sind rechnerisch ohne offenen Mangel. Es hindern:

1. **N3 (neu gefunden, Nr. 34):** Das Erholungsband rechnet einen offenen Tag nach einem Check-in als Ruhetag und zeigt «darunter».
2. **N4 (Nr. 11, 29, 30, 34):** Ein vergessenes Training wird bei einem Check-in ohne Einheit still zum Ruhetag, mit deutlich falschen Zahlen.
3. **N5 (Nr. 11, 29):** Die Seite «Belastung» nennt die alten Regeln und bei fast gleicher Last einen falschen Grund. Die 5-%-Regel steht nirgends am Bildschirm.
4. **M4, Rest (Nr. 0):** Im Bericht bleibt in jeder Sprache das deutsche Wort «Gültigkeitsgrenze:» stehen.
5. **N6 (Nr. 37):** Der angezeigte Text nennt die Regel «je Strecke der jüngste Lauf, 90 Tage» nicht mehr.

3 bis 5 sind Textkorrekturen, 1 ist eine Zeile Rechnung mit Prüffall.

## Urteil je Mangel

| Mangel | Urteil | Nachweis |
|---|---|---|
| N1 fehlende Ruhetage | **behoben** für Verhältnis, Sprung, Vorwoche, Monotonie und Strain; **Rest im Band**, siehe N3 | heute offen: 1,00 und 0 %; zwei Ruhetage fehlen: kein Wert statt 1,30 und +40 % |
| N2 alte Läufe | **behoben** | mit altem Cooper 2800 oder 2600 und alter 1,5-Meilen-Zeit immer 3,256 m/s; 656 m |
| S1, S3, M8, M10 | **behoben** | alte Fälle unverändert richtig |
| S2 alte Zirkelwerte | **behoben** | Hinweis in Sportmodul, Auswertung, Leistungsprofil und Bericht in de, en, fr, es gesehen |
| M5 Monotonie | **Rechnung behoben**, Erklärung fehlt (N5) | 6 × 300 und 301: kein Wert statt 857,73 |
| M6 Lastsprung, M7 Band | **behoben** bis auf N3 und N4 | Wochen mit Lücke oder ohne RPE zählen nicht |
| M9 ausgeschlossene Läufe | **behoben** | Grund auch ohne Wert, im Sportmodul und im Critical-Speed-Test |
| M4 Übersetzungen, zehn Nummern | **teilweise** | Formel und Hinweis übersetzt; Rest siehe unten |
| Rohe Schlüssel, Testnamen | **behoben** | keine mehr in den vier Sprachen |

## Randfälle

Fünfmal 300 je Woche, 42 Tage. Wahr sind 1,00, 0 % und Monotonie 1,58.

| Fall | Verhältnis | Sprung | Monotonie | Band, 7 Tage |
|---|---|---|---|---|
| alles eingetragen | 1,00 | 0 % | 1,58 | 1500, im Band |
| heute kein Eintrag | 1,00 | 0 % | 1,58 | kein aktueller Wert |
| heute nur Schlaf oder Gewicht, Training folgt | 1,00 | 0 % | 1,58 | **1200, darunter** |
| gestern kein Eintrag | – | – | – | kein aktueller Wert |
| heute und gestern kein Eintrag | – | – | – | kein aktueller Wert |
| gestern nur Check-in, war Training | **0,84** | **−20 %** | **1,15** | **1200, darunter** |
| Tag mit zwei Einheiten, eine ohne RPE, laufende Woche | – | – | – | kein aktueller Wert |
| dasselbe vor 30 Tagen | 1,00 | 0 % | 1,58 | im Band |
| Lücke vor 27 Tagen | – | 0 % | 1,58 | im Band |

- **Wochenwechsel:** alle sieben Lagen des Wochenmusters abends geprüft: immer 1,00, 0 % und im Band.
- **Zeitumstellung** (Europe/Zurich, 25./26.10. und 29.3. um 00:30 und 23:30, dazu Neujahr 00:10): 42 verschiedene Tage, immer 1,00.

## N3 (mittel, freigabehindernd): das Band kennt den offenen Tag nicht

`src/domain/readinessContext.ts`, `loadComponent`, ruft `weekLoad(diary, today)` auf, nicht `closedEnd`. Nach dem Check-in am Morgen zählt heute als 0.

- An **fünf von sieben Morgen** (jedem Trainingstag im Beispiel) steht «Belastung 7 Tage, üblich 1.500 AU, 1.200 AU, darunter». Auf derselben Seite steht «Belastungsverhältnis 1,00». Am Bildschirm bestätigt.
- Ohne Check-in fehlt der Wert bis zur ersten Einheit ganz.
- `korrektur-zehn.md` («Hat der laufende Tag keine Einheit, gilt er als offen und das Fenster endet gestern») trifft für Nr. 34 nicht zu. Der Registertext schweigt dazu und sagt auch nicht, dass nur ganz bekannte Wochen zählen.
- Der Prüffall zu N1 verlangt nur «nicht darüber» und lässt den Fehler durch.
- Die Meldung zählt nicht als auffällige Angabe (`concern: 'none'`), daher mittel statt schwer.

Lösung: Fensterende und Bezugswochen vom `closedEnd` aus rechnen; Prüffall «heute nur Check-in → im Band».

## N4 (mittel, freigabehindernd): vergessenes Training wird zum Ruhetag

**Kann das passieren?** Ja. Wer trainiert, aber nur Schlaf, Gewicht oder Check-in einträgt, bekommt ab dem Folgetag eine Last von 0 für diesen Tag.

| Fall (wahr 1,00 / 0 %) | Verhältnis | Sprung | Monotonie | Strain (wahr 2370) |
|---|---|---|---|---|
| 1 von 5 Trainings diese Woche vergessen | 0,84 | −20 % | 1,15 | 1380 |
| 2 vergessen | 0,67 | −40 % | 0,87 | 783 |
| 3 vergessen | 0,47 | −60 % | 0,63 | 378 |
| je Vorwoche 1 vergessen, diese Woche vollständig | 1,18 | +25 % | 1,58 | 2370 |
| je Vorwoche 2 vergessen, diese Woche vollständig | **1,43** | **+67 %, Hinweis** | 1,58 | 2370 |
| vorher nur Schlaf eingetragen, Trainings seit 21 Tagen | 1,33 | **+100 %, Hinweis** | 1,58 | 2370 |
| dasselbe seit 14 Tagen | 2,00 | **+300 %, Hinweis** | 1,58 | 2370 |
| dasselbe seit 7 Tagen | **4,00** | – | 1,58 | 2370 |

Die letzten drei Zeilen treffen jeden, der zuerst nur Schlaf oder Gewicht führt und später Trainings erfasst, bei gleichbleibendem Training. Das ist derselbe Scheinanstieg wie S1.

**Erfährt er es?** Nein. Bei einem falschen Wert steht «aus 7 Werten · Datenmenge: hoch». Der Satz zum Ruhetag erscheint nur, wenn ein Wert fehlt.

**Weiss die App es besser?** Teilweise. Importierte Aktivitäten (`importActivities`) und importierte Trainings (`importWorkouts`) legen keine Tagebuch-Einheit an. Hat der Tag einen Check-in, zählt er als Ruhetag, obwohl die App das Training kennt (aus dem Code, nicht am Bildschirm geprüft).

**Hindert es die Freigabe?** So, wie es ist, ja: Die Zahl ist falsch und sieht gut belegt aus. Als offengelegte Annahme wäre es vertretbar.

**Kleinste saubere Lösung ohne Schemaänderung:**

1. Tage vor der ersten Einheit im Tagebuch sind unbekannt. Das beseitigt 4,00, 2,00 und 1,33.
2. Ein Tag ohne Einheit, für den es eine Aktivität oder ein Training gibt, ist unbekannt.
3. Neben jedem Wert steht die Annahme, etwa: «6 Tage ohne Einheit zählen als Ruhetage: 3.12., 5.12. … War es ein Training? Einheit nachtragen.» In acht Sprachen, auf «Belastung» und am Verhältnis im Tagebuch.

Punkt 3 macht den Rest sichtbar, beseitigt ihn aber nicht. Eindeutig wird es nur mit einem ausdrücklichen Feld «Ruhetag». Das braucht eine Migration und eine eigene Entscheidung. Eine Einheit mit 0 Minuten lässt das Schema nicht zu; ein Kennwort im Notizfeld rate ich nicht an.

## Wie oft entsteht noch ein Wert?

Simulation mit 400 zufälligen Tagebüchern je Zeile, 70 Tage, fünf Trainingstage je Woche, Last 200–400. Die Quoten sind angenommen, keine Nutzungsdaten.

| Eingetragene Tage | Verhältnis | Sprung | Zur Vorwoche | Monotonie | Band |
|---|---|---|---|---|---|
| alle | 100 % | 100 % | 100 % | 100 % | 100 % |
| Training alle, Ruhetage 95 % | 65 % | 92 % | 83 % | 93 % | 91 % |
| 98 % | 59 % | 91 % | 79 % | 93 % | 92 % |
| 95 % | 21 % | 62 % | 45 % | 69 % | 64 % |
| 90 % | 5 % | 30 % | 20 % | 52 % | 38 % |
| 80 % | 0 % | 4 % | 5 % | 26 % | 8 % |
| nur Trainingstage | 0 % | 0 % | 0 % | 0 % | 0 % |

- Das Verhältnis sehen praktisch nur Nutzer, die täglich eintragen. Eine Lücke sperrt es 28 Tage lang, ausser der Tag wird nachgetragen. Fachlich ist das richtig, das Verhältnis ist ohnehin umstritten.
- Wer Ruhetage nicht einträgt, sieht keine der fünf Zahlen. Das ist ehrlich, hebt aber die Bedeutung des Hinweises.

**Ist der Hinweis verständlich?** Nur halb. «Ein Ruhetag ist ein Eintrag ohne Einheit» sagt, was es ist, nicht wie es geht:

- Eine Taste «Ruhetag» gibt es nicht. Ein Eintrag entsteht erst mit mindestens einer Angabe (`isEmptyEntry` verwirft leere). Das steht nirgends.
- Es fehlt, **welcher** Tag fehlt und dass Nachtragen möglich ist.

Vorschlag: «Es fehlen: 12.12., 13.12. Für einen Ruhetag genügt eine Angabe, zum Beispiel Schlaf. Nachtragen ist möglich.»

## Monotonie: die 5-%-Grenze

| Woche | Streuung | Monotonie | Strain |
|---|---|---|---|
| 6 × 300, 343 | 4,91 % | kein Wert | kein Wert |
| 6 × 300, 344 | 5,03 % | 19,89 | 42 644 |
| 6 × 300, 360 | 6,80 % | 14,70 | 31 752 |
| 60 min, fünfmal RPE 6, zweimal RPE 7 | 7,2 % | 13,91 | 36 722 |
| 420 und 315 im Wechsel | 13,9 % | 7,22 | 18 953 |

- **Wirkung:** Die Grenze kappt die Monotonie bei 20. Eine Last von 344 statt 343 am siebten Tag lässt den Wert von nichts auf 19,89 springen. Die Grenze verhindert Unsinn, aber keine auffällig grossen Werte. Als vorläufige Setzung vertretbar.
- **Kennzeichnung:** im Code und Registertext richtig («KYDON-Regel, nicht wissenschaftlich geprüft»).
- **N5, Verständlichkeit:** Der Registertext zu Nr. 29 und 30 erscheint an **keiner** Stelle der App: Das Profil zeigt nur vorläufige Einträge, der Bericht nur Kennzahlen aus Testergebnissen.
  Bei voll erfasster, fast gleicher Woche steht stattdessen «eine nötige Angabe fehlt» und «Vergleiche brauchen vollständig erfasste Wochen». Beides ist dort falsch.
- Auf derselben Seite stehen in allen acht Sprachen noch die alten Regeln: Monotonie «ab 5 erfassten Tagen» (`load.detail.method`) und «mindestens zwei der vier Vorwochen mit je drei Einträgen» (`load.weeks.noTypical`). Richtig sind sieben Tage und vollständige Wochen.

Lösung: beide Sätze berichtigen und einen eigenen Hinweis setzen, etwa «Alle Tage fast gleich: keine Monotonie (KYDON-Regel, nicht wissenschaftlich geprüft)».

## M4: Registertexte in acht Sprachen

**Anzeigestellen**

| Feld | Profil | Bericht | Sportmodul | Auswertung |
|---|---|---|---|---|
| Name | übersetzt | übersetzt | übersetzt | übersetzt |
| Formel | übersetzt | übersetzt | übersetzt (Nr. 37) | nicht angezeigt |
| Einschränkung | übersetzt, nur vorläufige Einträge | nicht angezeigt | nicht angezeigt | nicht angezeigt |
| Quelle | nicht angezeigt | **Nr. 0: «Gültigkeitsgrenze:» deutsch** | nur Namen und Jahre | nicht angezeigt |
| Prüfstand | Überschrift übersetzt | übersetzt | bei Nr. 37 nicht angezeigt | «vorläufig» übersetzt |

- Die Einschränkungen zu **Nr. 0, 29, 30 und 37** sind übersetzt, werden aber nirgends angezeigt. Bei Nr. 37 betrifft das die 70-%-Grenze als Setzung von KYDON; sie erscheint nur, wenn kein Wert entsteht.
- «Kritik:» (Nr. 30) steht weiter deutsch im Register, erscheint aber nirgends.
- **Rückfall:** Profil und Bericht fallen bei fehlendem Schlüssel auf Deutsch zurück. Bei den zehn tritt das nicht auf. Die übrigen Einträge derselben Liste im Profil (Griffkraft, Laufökonomie, Lauflast und weitere) stehen in jeder Sprache deutsch zwischen den übersetzten. Das liegt ausserhalb der zehn, fällt aber sofort auf.
- **N6:** `CRITICAL_SPEED_FORMULA` mit «je Strecke der jüngste» ist entfernt. Der neue Text nennt weder diese Regel noch das Fenster von 90 Tagen.

**Sinn.** Englisch und Französisch ganz gelesen, die übrigen fünf ebenfalls durchgesehen. Verneinungen, Vorbehalte, Einheiten, Spannen und Dezimalzeichen stimmen (Englisch mit Punkt, sonst mit Komma). Leichte Punkte:

- Nr. 37, alle Sprachen, auch Deutsch: «Näherung ohne Schätzfehler» liest sich wie «fehlerfrei». Gemeint ist, dass sich aus zwei Läufen kein Schätzfehler angeben lässt.
- Schwedisch, Nr. 30 und 37: «Lopp» heisst eher Wettkampf; gemeint sind Läufe («löpningar», «löppass»).
- Französisch, Nr. 0: «développé à la presse» ist unüblich für die Brustpresse.
- Niederländisch, Dänisch, Norwegisch, Schwedisch, Nr. 37: «Schnittpunkt derselben Linie» ohne die Achse.

Eine muttersprachliche Prüfung ersetzt das nicht.

**Text gegen Rechnung.** Nr. 0, 6, 10, 11, 12, 14, 29 und 30 entsprechen dem Code. Bei Nr. 34 fehlt die Bedingung der ganz bekannten Wochen, bei Nr. 37 die Auswahl der Läufe (N3, N6). Bei Nr. 29 fehlt, dass bei offenem Tag die Woche gestern endet.

**Hält der Prüffall?** In einer Kopie ausprobiert:

| Eingriff | Prüffall M4 | checkLocale |
|---|---|---|
| ein Feld fehlt (fr) | schlägt fehl | schlägt an |
| ein Eintrag fehlt (sv) | schlägt fehl | schlägt an |
| ganzer Block fehlt (da) | schlägt fehl | schlägt an |
| deutscher Text eingesetzt (nl) | schlägt fehl | bemerkt nichts |
| deutscher Text geändert | schlägt fehl | – |
| «it is not a limit» → «it is a limit» (en) | **besteht** | bemerkt nichts |
| «below 70 %» → «above 70 %» (en) | **besteht** | bemerkt nichts |
| «g per kg» → «g per lb» (en) | **besteht** | bemerkt nichts |
| «5–12» → «12–5» (es) | **besteht** | bemerkt nichts |
| «1,4826» → «1.4826» (fr) | **besteht** | bemerkt nichts |

Fehlendes fällt auf, Sinnfehler nicht. Kein Freigabehindernis; Einheiten, Reihenfolge der Zahlen und Dezimalzeichen liessen sich leicht mitprüfen.

**Startgrösse:** Hauptpaket 1375 KB bei einer Grenze von 1500 KB (vorher 1388 KB). `loading.spec.ts` besteht.

## Bildschirm, 320 px Breite

Deutsch, Englisch, Französisch und Spanisch, je Sprache Auswertung, Sportmodul, Bericht, Leistungsprofil, Analyse, Belastung, Tagebuch und Profil. Kein seitliches Überlaufen der Seite, alle neuen Hinweise lesbar und umbrochen.
Der Hinweis steht mit warnender Farbe neben dem alten Wert 13,33.
Nebenbefund, nicht aus dieser Korrektur: Der grosse Messwert «113 Wdh.» ist in der Auswertung rechts abgeschnitten, und die Einheit «Wdh.» bleibt in jeder Sprache deutsch.

## Neue Fehler durch `31d60a0f`

- Neu entstanden sind die veralteten Sätze und der falsche Grund auf «Belastung» (N5): Die Rechnung wurde geändert, der Text nicht.
- N3 bestand schon vorher, wurde aber als behoben beschrieben. N4 war als offen gemeldet.
- N6 stammt aus `f0d01a29`.
- Weitere Rechenfehler habe ich nicht gefunden.

## Prüfläufe

- `7c66e79e`: 407 Prüffälle bestanden. `22803a34`: 449 bestanden, einschliesslich Startgrösse. Keiner fehlgeschlagen (`phone`); als bekannt markierte Mängel sind enthalten.
- Beide Prüfbauten vollständig, `npm run lint` und `checkLocale` für sieben Sprachen ohne Befund.

## Ungeprüft

- Die ganze Prüfsammlung, Trainersicht und Abgleich zwischen Geräten.
- 320 px in den vier übrigen Sprachen.
- Import von Aktivitäten und Trainings am Bildschirm (N4).
- 70 % und 5 % bleiben ohne Quelle; die im ersten Teil genannten Quellen bleiben ungelesen.

---

# Dritte Nachprüfung

Geprüft: Stand `8335b14b` am 23.12.2026, mit allen alten und je einem neuen Rechenfall und am Bildschirm. Am Produktcode wurde nichts geändert.

## Schlussurteil je Nummer

| Nr. | Rechnerisch freigabereif | Textlich freigabereif | Hindernis |
|---|---|---|---|
| 0 1RM | ja | ja | – |
| 6 Kampfausdauer | ja | ja | – |
| 10 Ermüdungsindex | ja | ja | – |
| 11 Lastsprung | ja | **nein** | H1 |
| 12 Ermüdungsresistenz | ja | ja | – |
| 14 Disziplinspannen | ja | ja | – |
| 29 Monotonie | ja | **nein** | H1 |
| 30 Belastungsverhältnis | ja | **nein** | H1 |
| 34 Erholungsband | ja | **nein** | H1 |
| 37 Kritische Geschwindigkeit | ja | **nein** | H2 |

«Rechnerisch ja» heisst: Die App rechnet, was sie als Regel festlegt. Es ist kein wissenschaftlicher Nachweis der Setzungen (30 %, 5 %, 70 %) und keine Abnahme.

## Echte Hindernisse

### H1 (Nr. 11, 29, 30, 34): die Ruhetage neben dem Wert sind die falschen fünf

Die Koordination lässt den Rest von N4 zu, wenn der Nutzer sieht, **welche** Tage als Ruhetag zählen. Das ist nicht erfüllt.

- `restDays` (`diary.ts`) liefert die Tage vom ältesten zum jüngsten. `dayList` (`loadGapText.ts`) zeigt davon die ersten fünf und heisst im Kommentar «die jüngsten fünf Tage». Bei den fehlenden Tagen stimmt das, bei den Ruhetagen steht es verkehrt herum.
- Bei zwei Ruhetagen je Woche sind es acht Tage in vier Wochen. Zu sehen sind die fünf ältesten; die jüngsten drei verschwinden hinter «…».
- **Gesehen am 18.12.:** Training vom 17.12. vergessen, nur Schlaf eingetragen. «Belastung» zeigt −20 % und Monotonie 1,15, dazu «Als Ruhetag gezählt: 22. Nov., 25. Nov., 29. Nov., 02. Dez., 06. Dez., …». Der 17.12. steht nicht da. Für Monotonie und Strain wird sogar kein einziger der verwendeten Tage gezeigt.
- Tagebuch und Bereitschaft nennen nur die Anzahl («Ruhetage eingerechnet: 8»). Die Liste gibt es nur auf «Belastung», und diese Seite gehört zu einer kostenpflichtigen Stufe; das Tagebuch nicht.
- Der Prüffall fragt nur, ob ein Tag in der Funktion `restDays` enthalten ist, nicht, ob er angezeigt wird.

Kleinste Lösung: jüngste zuerst und **alle** Tage nennen (höchstens 27), ohne Jahr geschrieben; dieselbe Liste im Tagebuch, etwa aufklappbar an der Anzahl. Prüffall am Bildschirm: gestern nur Schlaf → das Datum von gestern steht da.

### H2 (Nr. 37): «höchstens 90 Tage alt» stimmt nicht

Der neue Text sagt in allen acht Sprachen, ein Lauf sei höchstens 90 Tage alt. Der Code verlangt höchstens 90 Tage Abstand **zum jüngsten Lauf** (`fitRuns`, `MAX_DAYS_APART`), nicht zu heute.

Zwei Läufe vor 400 und 410 Tagen ergeben 3,26 m/s, am Bildschirm direkt über dem Satz «höchstens 90 Tage alt». Ein Datum der Läufe steht nicht dabei.

Kleinste Lösung: «höchstens 90 Tage vor dem jüngsten Lauf». Die Rechnung kann bleiben. Ob ein so alter Wert überhaupt erscheinen soll, ist eine Produktfrage; das Datum des jüngsten Laufs daneben wäre hilfreich.

## Gemeldete Punkte

| Punkt | Urteil | Nachweis |
|---|---|---|
| N3 Bereitschaft | **behoben** | sieben Wochentage mit Check-in um 07:00: immer 1500 gegen 1500, «im Rahmen», gerechnet und am Bildschirm. Ohne Eintrag heute jetzt ebenfalls 1500 |
| N4 vor der ersten Einheit | **behoben** | Trainings seit 7, 14, 21 Tagen nach reinem Schlaftagebuch: kein Verhältnis und kein Sprung (vorher 4,00; 2,00 mit +300 %; 1,33 mit +100 %) |
| N4 importierte Aktivität | **behoben** | Lauf gestern importiert, nur Schlaf im Tagebuch: kein Wert, «zuletzt 17. Dez. 2026». Aktivität vor 20 Tagen sperrt nur das Verhältnis; Aktivität heute lässt den Tag offen, 1,00 |
| N4 Sichtbarkeit | **nicht erfüllt** | H1 |
| N5 alte Regeln | **behoben** | sieben Tage, vollständige Vorwochen, 5 % in acht Sprachen |
| N5 Grund bei gleicher Last | **behoben** | eigener Satz; Rest siehe W1 |
| N6 | **teilweise** | jüngster Lauf je Strecke steht da; 90 Tage falsch beschrieben, H2 |
| Quellenzeilen Nr. 0 und 30 | **behoben** | en, fr, sv im Bericht bzw. in den Sprachdateien, übrige im Text geprüft |
| Hinweis mit fehlenden Tagen | **behoben** | nennt Tage, mindestens eine Angabe und Nachtragen |
| Schätzfehler Nr. 37 | **behoben** | acht Sprachen |
| schwedisch «löppass» | **teilweise** | zwei Stellen geändert, «maximala lopp» und «det längsta loppet» stehen noch |
| Einschränkungen sichtbar | **behoben** | Nr. 0 im Bericht, 29 und 30 auf «Belastung» aufklappbar, 37 im Sportmodul |

Die übrigen alten Rechenfälle ergeben dieselben Zahlen wie auf `22803a34`.

Bekannte Grenze: Die Regel «nach der ersten Einheit» gilt für die erste Einheit überhaupt. Eine einzelne Einheit vor 200 Tagen, danach nur Schlaf und seit 14 Tagen wieder Einträge ergibt weiter 2,00 und +300 %. Das gehört zum zugelassenen Rest, braucht aber gerade deshalb die vollständige Liste (18 gezählte Tage, fünf gezeigt).

## Neue Texte in Englisch, Französisch und Schwedisch

Sinn, Verneinungen, Zahlen und Dezimalzeichen stimmen. 320 px: kein seitliches Überlaufen auf Belastung, Tagebuch, Cockpit, Bericht und Sportmodul in de, en, fr, sv.

## Wünsche, keine Hindernisse

- **W1:** Unter Monotonie und Strain steht bei gleicher Last weiter «eine nötige Angabe fehlt». Das ist falsch, der richtige Grund steht aber direkt darunter.
- **W2:** «1 Tage», «1 days», «1 dagar» bei genau einem fehlenden Tag.
- **W3:** Der Hinweis unterscheidet die Gründe nicht. Für einen Tag mit importierter Aktivität rät er zuerst zum Ruhetag; das ändert dort nichts, nötig ist eine Einheit. Auch ein importierter Spaziergang am Ruhetag sperrt den Tag, und nur eine Einheit hebt das auf.
- **W4:** Der Sprung nutzt bis zu 35 Tage, das Band bis zu 41. Ruhetage und Lücken werden nur für 28 Tage genannt, und so ist es auch beschriftet.
- **W5:** Der Registertext zu Nr. 34 sagt weiter nicht, dass nur ganz bekannte Wochen zählen und ein offener Tag ausgelassen wird. Die Texte zu Nr. 11, 29 und 30 nennen die neuen Ausnahmen nicht (erste Einheit, Aktivität). Beides steht im Hinweis, nicht im Register.
- **W6:** Ein Tag mit Einheit **und** einer weiteren, nicht eingetragenen Aktivität gilt als vollständig bekannt.
- **W7:** Schwedisch «lopp» an den übrigen Stellen; französisch «développé à la presse».
- **W8:** Der M4-Prüffall erkennt vertauschte Verneinungen, Einheiten und Spannen nicht.
- Eine Quelle für 5 % und 70 % und eine muttersprachliche Prüfung fehlen weiter.

## Neue Fehler seit `22803a34`

H1 und H2 sind neu, ebenso W2 und W3. Weitere habe ich in `git diff 22803a34 8335b14b -- src` nicht gefunden. Alle Aufrufer von Verhältnis, Sprung und Band geben Aktivitäten und Trainings weiter.

## Prüfläufe

- Bau erfolgreich, `npm run lint` ohne Befund, `checkLocale` für sieben Sprachen ohne Befund.
- 25 betroffene Prüfdateien, Projekt `phone`, zwei Worker: **459 bestanden**, keiner gescheitert. Ein erster Lauf wurde vom Neustart der Umgebung abgebrochen und ganz wiederholt.
- 28 eigene Bildschirmfälle bei 320 px bestanden (vorübergehende Prüfdatei, wieder gelöscht).

## Ungeprüft

- Trainersicht, Geräteabgleich, ganze Prüfsammlung.
- 320 px in da, es, nb, nl für die neuen Texte; dort nur die Sprachdateien gelesen.
- Aktivitäten wurden in den Bestand gesetzt, nicht aus einer Datei importiert.

---

# Schlussprüfung

Geprüft: Stand `dd06ba6b` am 23.12.2026. Am Produktcode wurde nichts geändert.

## Schlussurteil je Nummer

| Nr. | Freigabereif | Hindernis |
|---|---|---|
| 0, 6, 10, 12, 14 | **ja** | – |
| 11 Lastsprung | **nein** (Text und Anzeige; die Rechnung stimmt) | H3 |
| 29 Monotonie | **ja** | – |
| 30 Belastungsverhältnis | **ja** | – |
| 34 Erholungsband | **ja** | – |
| 37 Kritische Geschwindigkeit | **ja** | – |

«Ja» heisst: Rechnung und Text stimmen mit der festgelegten Regel überein. Es ist keine Abnahme und kein Nachweis der Setzungen 30 %, 5 % und 70 %.

## Hindernis H3 (Nr. 11): «mindestens» gilt nur, wenn in den Vorwochen nichts vergessen wurde

Die laufende Woche ist eine echte Untergrenze, der Vergleichswert nicht. Eine in den Vorwochen vergessene Einheit zählt als Ruhetag mit 0, das Mittel wird zu klein und die Prozentzahl zu gross. Der Text sagt trotzdem «mindestens … %».

**Gesehen am 18.12.:** Der 17.12. hat keinen Eintrag; vier Einheiten zu 480 AU sind eingetragen, üblich sind fünf zu 300. In der ältesten Vorwoche sind drei Einheiten vergessen (16., 17. und 19.11., nur Schlaf eingetragen).

- Anzeige: «mindestens 50 % über deiner üblichen Woche», «üblich sind etwa 1.275 AU».
- Mit diesen Einheiten: 1920 gegen 1500, also 28 %, und keine Meldung.
- Die Ruhetagliste umfasst 28 Tage und endet am 22.11. Der Sprung rechnet mit 35. Die drei Tage sind nirgends zu sehen.
- Die Hinweiskarte nennt weder Ruhetage noch diese Einschränkung.

**Wie stark:** Simulation mit gleichbleibendem Training (fünf Einheiten je Woche, 200 bis 400 AU, 4000 Läufe je Zeile):

| Vergessene Einheiten in den Vorwochen | Falsche Meldung |
|---|---|
| 0 % | 0 % |
| 5 % | 4 % |
| 10 % | 12 % |
| 20 % | 41 % |
| 30 % | 73 % |

Die alte Regel bei voller Woche hat dieselben Anteile; der Fehler liegt im Vergleichswert. Neu ist die Zusage «mindestens». Den Unterschied von 28 zu 35 Tagen hatte ich vorher als Wunsch W4 geführt. Mit dieser Zusage reicht das nicht mehr.

**Kleinste Lösung:**

1. Auf «Belastung» die Ruhetage für alle 35 Tage nennen, die der Sprung benutzt.
2. Bei der Meldung und auf der Hinweiskarte einen Satz ergänzen, in acht Sprachen: «Gilt, wenn in den Vorwochen keine Einheit fehlt.»
3. Prüffall: vergessene Einheit vor 30 Tagen, ihr Datum steht in der Liste.

## Sprung trotz Lücken: die Logik

| Frage | Ergebnis |
|---|---|
| Kann ein Nachtrag in der laufenden Woche die Meldung falsch machen? | Nein. 3972 zufällige Meldungen mit Lücken: nach vollständigem Nachtrag galt jede weiter, nie mit kleinerem Wert |
| Kann ein Nachtrag in den Vorwochen das? | Ja, siehe H3 |
| Randwerte bei Lücke | 1948 gegen 1500 (29,87 %): nichts. 1950 (genau 30 %): nichts. 1952 (30,13 %): «mindestens 30 %» |
| Rundung | abgerundet: 33,97 % wird «mindestens 33 %». 599 Fälle mit genau 30 % lösen nicht fälschlich aus |
| Wochenmitte | kein Problem: Es sind die letzten sieben Tage, keine Kalenderwoche. Ist heute offen, enden sie gestern |
| Einheit ohne RPE, laufende Woche | zählt mit 0, die Untergrenze bleibt richtig |
| Einheit ohne RPE oder Aktivität ohne Einheit, Vorwoche | bei Lücke in der laufenden Woche keine Meldung, richtig |
| Laufende Woche voll | alte Regel unverändert, zwei volle Vorwochen genügen |
| Keine Entwarnung | bestätigt: kein Prozentwert, dafür der Satz, dass eine hohe Woche nicht ausgeschlossen ist |
| Text | acht Sprachen auf «Belastung» und Hinweiskarte gesehen, überall «mindestens». Kein Risiko und keine Verletzungsvorhersage behauptet. Die Fassung zusammen mit Erholungsmarkern nur in den Sprachdateien gelesen |
| 30 % | eigene Setzung ohne Quelle, richtig gekennzeichnet: im Register als vorläufig, auf «Belastung» als «Festlegung von KYDON, kein Grenzwert aus der Literatur» |

## Gemeldete Punkte

| Punkt | Urteil | Nachweis |
|---|---|---|
| H1 | **behoben** | Fall 18.12.: Der 17. Dez. steht zuerst, danach alle übrigen der 28 Tage, auf «Belastung», im Tagebuch und in der Bereitschaft (Tagebuch und Übersicht). 320 px ohne Überlaufen |
| H2 | **behoben** | acht Sprachen im Sportmodul gesehen, Register geändert |
| Einzahl | **behoben** | «fehlende Tage: 1» |
| Schwedisch | **teilweise** | «maximala löppass» und «löppasset» stimmen; «det senaste loppet» und «Lopp under 2 min» stehen noch |
| Grund bei gleicher Last | **teilweise** | bei Monotonie behoben, bei Strain steht in allen acht Sprachen weiter «eine nötige Angabe fehlt» |
| Hinweis bei Aktivität | **behoben** | rät jetzt, die Einheit einzutragen |
| Registertexte | **teilweise** | erste Einheit und Aktivität stehen bei 11, 29, 30 und 34. Bei Nr. 34 fehlt weiter, dass nur ganz bekannte Wochen zählen und ein offener Tag ausgelassen wird |

## Wünsche, keine Hindernisse

- Strain bei gleicher Last: denselben falschen Grund entfernen wie bei der Monotonie.
- Nr. 34 im Register um die zwei genannten Regeln ergänzen.
- «Ob die Woche hoch war, lässt sich deshalb nicht ausschliessen» ist kein richtiger Satz. Besser: «Eine hohe Woche ist deshalb nicht ausgeschlossen.» Die anderen Sprachen stimmen.
- Im Tagebuch steht dieselbe Ruhetagliste zweimal. Das Jahr in jedem Datum macht sie bei 320 px lang.
- Das Band nutzt bis zu 41 Tage, die Liste nennt 28. Der Median fängt einzelne vergessene Einheiten weitgehend ab.
- Schwedisch «lopp», französisch «développé à la presse», muttersprachliche Prüfung.

## Neue Fehler seit `8335b14b`

H3 und der deutsche Satz. Weitere habe ich in `git diff 8335b14b dd06ba6b -- src` nicht gefunden. Die alten Rechenfälle ergeben dieselben Zahlen.

## Prüfläufe

- Bau erfolgreich, `npm run lint` und `checkLocale` für sieben Sprachen ohne Befund.
- 25 betroffene Prüfdateien, Projekt `phone`: **466 bestanden**, keiner gescheitert.
- 51 eigene Bildschirmfälle bei 320 px in acht Sprachen durchgelaufen, ausgewertet und wieder gelöscht.

## Ungeprüft

- Trainersicht, Geräteabgleich, ganze Prüfsammlung.
- Aktivitäten wurden in den Bestand gesetzt, nicht aus einer Datei importiert.

---

# Letzte Prüfung der zehn Nummern

Geprüft: Stand `f3a9d2cc` am 23.12.2026. Am Produktcode wurde nichts geändert.

## Schlussurteil

**Alle zehn Nummern (0, 6, 10, 11, 12, 14, 29, 30, 34, 37) sind rechnerisch und textlich freigabereif.** Kein Hindernis offen.

Das heisst: Rechnung und Text stimmen mit der festgelegten Regel überein. Es ist keine Abnahme und kein Nachweis der Setzungen 30 %, 5 % und 70 %. Eine muttersprachliche Prüfung fehlt weiter.

## H3: behoben

Fall vom 18.12. mit den vergessenen Einheiten vom 16., 17. und 19.11., bei 320 px in acht Sprachen:

- «Belastung» nennt jetzt alle 35 Tage; 19., 17. und 16. Nov. stehen in der Liste.
- Die Meldung zeigt weiter «mindestens 50 %» (mit den Einheiten wären es 28 %), sagt aber dazu: «Gilt, wenn in den Vorwochen keine Einheit fehlt.»
- Beide Hinweiskarten tragen den Satz, auch die Karte mit Erholungsmarkern (diesmal am Bildschirm ausgelöst).

| Andere Stelle | Ergebnis |
|---|---|
| Heute (Übersicht) | zeigt die Hinweiskarte mit dem Satz |
| Tagebuch, Cockpit, Leistungsbericht | keine Sprungmeldung |
| Fragen an KYDON | keine Sprungmeldung (Code gelesen) |
| Trainersicht, Wochenbericht, Montagsbrief, Wochenrückblick | keine Sprungmeldung, aber ein Lastvergleich mit einem anderen Mangel, siehe unten (Code gelesen) |

## Kleinigkeiten

| Punkt | Urteil |
|---|---|
| Strain bei gleicher Last | behoben, acht Sprachen |
| Register Nr. 34 | behoben, acht Sprachen |
| Deutscher Satz | behoben |
| Doppelte Liste im Tagebuch | behoben, die Liste steht einmal |
| Schwedisch | fast behoben; einmal steht noch «heller lopp som bedöms» |

## Fund ausserhalb der zehn Nummern

**Wochenrückblick und Montagsbrief zählen fehlende Tage im Vergleichswert als 0.** `weekReview` (`src/domain/weekReview.ts`) teilt die Summe der vier Vorwochen durch vier, sobald 21 der 28 Tage einen Eintrag haben.

Rechenfall: gleiches Training jede Woche, in den Vorwochen fehlen sieben Trainingstage ganz. Rückblick und Brief schreiben 1500 AU gegen «im Mittel der vier Wochen davor 975 AU». Richtig sind 1500 gegen 1500. Nichts weist auf die Lücken hin, und derselbe Fakt fliesst in den Wochenbericht für Trainer. «Belastung» macht im selben Fall keine Aussage.

Das ist derselbe Fehler wie N1. Er bestand schon vorher und ist kein Registereintrag, deshalb hält er die zehn Nummern nicht auf. Er sollte aber behoben werden: den Vergleich nur bei vier ganz bekannten Vorwochen zeigen. Der Mittelwert «Ø 28 Tage» im Cockpit hat dieselbe Schwäche; dort steht wenigstens «In 1 von 4 Wochen fehlen Angaben» darunter.

## Neue Fehler seit `dd06ba6b`

Keine gefunden (`git diff dd06ba6b f3a9d2cc -- src`).

## Prüfläufe

- Bau erfolgreich, `npm run lint` und `checkLocale` für sieben Sprachen ohne Befund.
- Elf betroffene Prüfdateien, Projekt `phone`, ein Worker: **243 bestanden**, keiner gescheitert. Die übrigen 14 Dateien der letzten Runde liefen wegen der Auslastung nicht noch einmal.
- 32 eigene Bildschirmfälle, 88 Seiten bei 320 px, kein Überlaufen; danach gelöscht.

## Ungeprüft

- Trainersicht und Wochenbericht am Bildschirm, Geräteabgleich, ganze Prüfsammlung.
