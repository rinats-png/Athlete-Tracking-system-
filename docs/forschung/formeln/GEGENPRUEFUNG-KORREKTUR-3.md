# Gegenprüfung `cloud/s-korrektur-3`, Stand `303239e7`

Stand 23.12.2026. Geprüft: `0732387e..303239e7`. Geprüft von einer KI-Sitzung, kein Produktcode geändert, keine fachliche Freigabe, keine Abnahme.

## Urteil

| Frage | Antwort | Bedingung |
|---|---|---|
| Umfangssprung und Wochenziel (M2, M3) in die Integration | **ja** | keine |
| Ganzer Zweig in die Integration | **noch nein** | K1 beheben: der Fehler ist neu und trifft auch fast lückenlose Bestände. K2 im selben Zug |
| Auslieferung | **nein** | K1 bis K4, dazu B1 und B2 |

Eilt M2, lässt sich der Teil ohne die Formänderung (`fill`, `formOld`) übernehmen.

## Hindernisse

**K1 · hoch, neu. Das Formwort verschwindet zu Unrecht.** `computeRunMetrics` vergleicht zwei verschiedene Tage: die Form am Tag der letzten Einheit (`series`) mit der Gegenrechnung bis gestern oder heute (`filled`, bis `end`). Liegen belegte Ruhetage dazwischen, unterscheidet sich das Wort schon deshalb.
Voraussetzung ist nur irgendein offener Tag im ganzen Verlauf. 1 500 Zufallsbestände je Zeile, ein offener Tag vor rund 195 Tagen, sonst alles belegt:

| Belegte Ruhetage seit der letzten Einheit | Wort fehlt | durch die Lücke begründet |
|---|---|---|
| 0 | 0,0 % | 0,0 % |
| 1 | 0,3 % | 0,3 % |
| 2 | 36,7 % | 0,2 % |
| 3 | 69,2 % | 0,1 % |
| 4 | 97,2 % | 0,1 % |

Am Bildschirm in de, fr und sv: vorher «Im Aufbau», jetzt kein Wort und als Grund «ältere Tage ohne Angabe», was dort nicht stimmt. Kleinste Lösung: beide Rechnungen am selben Tag vergleichen.

**K2 · hoch, M1 nur halb umgesetzt. Der Befund bleibt.** `findFinding` (`runFinding.ts`) prüft nur `form.value < -25`, nicht `formOld`. 40 Lauftage, 45 offene Tage, 35 gleiche Lauftage mit 20 km: Das Wort fehlt, darüber steht weiter «Du bist stark belastet», Form −32 (Bildschirm de, fr, sv). In 611 von 3 238 mehrdeutigen Zufallsbeständen. Vereinbart war: kein Wort und kein Befund. Kein Rückschritt, der alte Stand zeigt denselben Befund.

**K3 · mittel. Die weiter gezeigte Zahl ist irreführend.** Im selben Beispiel stammt −32 ganz aus der Lücke; bei gleichmässigem Training läge die Form nahe 0. Der Hinweis sagt nur, das Wort könne anders ausfallen. Fitness (80), Ermüdung (112) und Anstieg (+6) hängen ebenso an der Lücke und stehen ohne Vorbehalt da. Vorschlag: wie bei offenen Tagen in den letzten 35 keinen Wert zeigen, sonst mindestens den Hinweis auf alle Zahlen ausdehnen.

**K4 · mittel, neu. Texte zur Prognose stimmen nicht mehr.** Gerechnet wird jetzt mit dem jüngsten Rennen, an drei Stellen steht in allen acht Sprachen weiter «stärkster Lauf»: `runs.dash.pred.sub`, `runs.insight.progress.text`, `runs.insight.race.text` («aus deinen stärksten Läufen»). Beispiel: 10 km in 40:00 vor 40 Tagen (VDOT 51,9), 5 km in 20:00 vor 3 Tagen (49,8). Angezeigt: «Aus deinem stärksten Lauf: VDOT 49,8 (5,0 km …)». In 288 von 4 353 Zufallsbeständen ist die Grundlage nicht der stärkste Lauf, im Mittel 1,6 VDOT tiefer. Auch der Registertext `run_vdot` («bester Lauf ab 3 km») passt nicht zur angezeigten Zahl. Das Tempo für lockere Läufe hängt am selben Wert.

## 1. M2: Umfangssprung und Wochenziel — behoben

Eigene Rechnung mit eigenem Kalender: 20 000 Zufallsbestände (Läufe, Trail, Rad, Lücken, Ruhetage), 2 987 mit Sprung, 6 667 mit Ziel, **0 Abweichungen** bei Prozent, Zahl der Wochen und Ziel.

| Fall | Vorher | Jetzt |
|---|---|---|
| Beginn Samstag 6 km, dann 35 km | +483 % | – |
| Beginn Dienstag 20 km, dann 40 km (echt) | +100 % | – (Folge der Regel) |
| Beginn Montag 20 km, dann 40 km | +100 % | +100 %, 1 Woche |
| immer 40 km, drei Wochen nicht importiert | +300 %, Ziel 10 km | –, kein Ziel |
| dieselben drei Wochen als Ruhe belegt | +300 % | +300 %, 4 Wochen, Ziel 10 km |
| Ruhewoche mit 6 von 7 belegten Tagen | +33 % | – |
| 20 km, dann 40 km, sechs Wochen, keine Ruhetage eingetragen | +100 % | +100 %, 4 Wochen |
| Jahreswechsel, KW 53, Zeitumstellung März und Oktober | +100 % | +100 % |
| genau 30 % | – | – |
| dieselbe Datei zweimal importiert (Bildschirm) | 6 Läufe, +100 % | 6 Läufe, +100 % |

Quoten, je 6 000 Bestände, Wochenstreuung 15 % (Annahme), vier Läufe je Woche:

| Bestand | Warnung ohne Sprung, vorher → jetzt | Verdopplung erkannt, vorher → jetzt |
|---|---|---|
| vollständig | 4,8 → 4,8 % | 96 → 96 % |
| 20 % der Wochen offen | 43 → 4,8 % | 97 → 77 % |
| erst 1 bis 4 Wochen dabei | 35 → 6,1 % | 94 → 74 % |
| dasselbe, Beginn am Montag | 7,1 → 6,8 % | 96 → 87 % |
| 10 % der einzelnen Läufe fehlen | 19 → 19 % | 97 → 97 % |
| 20 % der einzelnen Läufe fehlen | 42 → 42 % | 98 → 97 % |

Die frühere Angabe (4 bis 6 % und 77 bis 98 %) ist im Wesentlichen bestätigt. Sie gilt nur, wenn ganze Wochen fehlen. Fehlen einzelne Läufe, bleibt die Fehlwarnung häufig; das ist nicht erkennbar und steht in `docs/offen.md`.
Kleiner Rest: Ein Lauf ohne Strecke lässt seine Woche mit 0 km zählen (immer 40 km, eine Woche nur mit solchem Lauf: +33 %).

Die Zahl der verglichenen Wochen steht im Befund, am Bildschirm mit 1 und 4 geprüft.

## 2. M3: Registertext — behoben

`run_volume_jump`, `findingNote` und der Befundtext nennen in allen acht Sprachen die gezählten unter den vier Wochen davor, die Bedingung für die direkte Vorwoche und die erste Woche. Sie passen zur Rechnung. Klein: «belegte Ruhe» im Befund ist enger als die Rechnung, die auch sieben Tage mit anderem Sport zählt; das Register sagt richtig «sieben belegte Tage».

## 3. M1: Formwort bei alter Lücke — nicht behoben (K1 bis K3)

- Lückenlose Bestände: 6 000 von 6 000 unverändert (Form, Fitness, Ermüdung, Zunahme, Verhältnis, Monotonie, Verlauf).
- Gegenbeispiel 45 offene Tage und 35 gleiche Lauftage: kein Wort, aber der Befund bleibt (K2).
- Folge der Regel, kein Fehler: Wer früher keine Ruhetage eintrug und jetzt damit beginnt, sieht lange kein Wort, weil der Schnitt der bekannten Tage dann nur aus Lauftagen besteht: nach 35 Tagen 81 %, nach 63 Tagen 37 %, nach 112 Tagen 12 % ohne Wort.
- Die neue Gegenrechnung steht nicht im Register (`run_form_banister`).

## 4. R3 bis R7 und M-C14

| Punkt | Stand | Eigene Rechnung |
|---|---|---|
| R3 Supersatz nach dem Löschen | behoben | 20 000 Folgen aus Hinzufügen, Löschen, Verbinden, Lösen: vorher 2 734 mit falscher Gruppe, jetzt 0 |
| R4 Seitenunterschied (M-D07) | behoben | Unterschied 8, Streuung 2, je 3 Wiederholungen: erkannt 44 → 88 %, Fehlalarm 0,4 → 3,5 %; der Messfehler bleibt Untergrenze |
| R5 `compareSections` | behoben | Fehlalarm bei 3 Werten 12,0 → 3,4 %, bei 6 7,8 → 4,3 %; Schwelle höchstens 1,6 % neben der eigenen t-Rechnung |
| R6 HRV an der Grenze | behoben | zu kurz: 84 → 0 von 5 370 mit «60 s»; Artefakte: 27 → 0 von 2 374 mit «5,0 %» |
| R7 Doku | teilweise | Nachtrag da und richtig; er verweist auf `GEGENPRUEFUNG-MATHE.md`, das auf diesem Zweig fehlt |
| M-C14 | Rechnung behoben, Texte offen (K4) | 4 353 Prognosen, 0 Abweichungen; Strecke und Datum des Laufs stehen daneben |

Messtag örtlich statt UTC: in `cockpit.ts` und `weekReview.ts` umgestellt. `performedAt.slice(0, 10)` steht noch in `insightEngine`, `journey`, `trainingBlock`, `historyQuery`, `targetPace`, `raceSim`, `groupStats`, `kiosk`, `testDay` und einigen Bildschirmen; nicht untersucht, ob es dort stört.

## 5. B1 bis B6 aus `GEGENPRUEFUNG-R1.md`: alle offen

Zwischen `0732387e` und `303239e7` ist keine der betroffenen Dateien geändert.

| Befund | Stand | Nachweis |
|---|---|---|
| B1 Verlauf verschweigt entfallene Ergebnisse | offen | `ExcludedNote` überspringt weiter Ergebnisse ohne Wert (gelesen) |
| B2 fehlende Pflichteingabe: alte Zahl zählt | offen | CSS 70 ohne 200-m-Zeit: Wert 70, Status `valid`, kein Hinweis (gerechnet) |
| B3 Sprungprofil ohne Gewicht | offen | gültiger Wert entfällt mit «frühere Regel» (gerechnet) |
| B4 Cooper und 0/0 nennen die Kennzahl nicht | offen | Status `valid`, nur der allgemeine Hinweis (gerechnet) |
| B5 CSS genau bei 3,5-facher Zeit | offen | 3 von 261 ganzen 200-m-Zeiten fälschlich entfernt (gerechnet) |
| B6 alte Ermüdung von 100 % | offen | die Tests stehen nicht in der Liste der nachgerechneten (gelesen) |

Auch das Sprungprofil mit 40 kg/34 cm gilt weiter als `valid` (241,5 W/kg).

## 6. Prüffälle

**Geänderte Sollwerte sind durch die vereinbarte Regel begründet**, keiner ist nur passend gemacht:

- `schutz-lauf`: Der Fall «echte leere Wochen» prüft dieselben Zahlen (167 %, 17,5 km) jetzt mit belegter Ruhe und zusätzlich, dass ohne Beleg nichts kommt. Die Läufe rücken von Dienstag auf Montag, weil sonst die erste Woche nicht zählt; der Beginn unter der Woche ist in `umfangssprung.spec.ts` eigens geprüft.
- `mathematik-c`, `gaitPro`: Sollwerte aus der neuen Regel (Vorwochen, Welch, gemeinsamer Lauf) gerechnet.
- `runsDashboard`: nur das neue Feld `weeks` ergänzt.
- `runMetrics`: vorher irgendein Wort, jetzt keines. In diesem Bestand richtig (alte Lücken, Stichtag gleich).

**Gegen den alten Code gemessen:** 21 rot, 199 grün. Drei der 21 öffnen eine Seite und zählen nicht, weil dieser Lauf ohne Server lief. Von den neuen Fällen sind alle 11 rot. Zwei davon («Beginn am Montag», «ohne eingetragene Ruhetage») sind es nur, weil das Feld `weeks` fehlte; das Ergebnis stimmte schon vorher.

**Lücken:** Kein Prüffall deckt K1 (Ruhetage nach der letzten Einheit), K2 (Befund bei fehlendem Wort) oder K4.

**Neuer Code:** 330 Prüffälle aus 16 Dateien grün, Typprüfung und `checkLocale` für sieben Sprachen ohne Befund. Bildschirm: sieben Bestände bei 320 px in de, fr und sv, dazu der doppelte Import in de.

## 7. Zusammenführen mit `cloud/integration` (`2521f1cc`)

Probe ohne Commit: Konflikte nur in `docs/offen.md` und `src/domain/protocolMatch.ts`. `runMetrics.ts` ergibt genau die Fassung dieses Zweigs. Das zusammengeführte Ergebnis wurde nicht gebaut und nicht geprüft.

## Nicht geprüft

- Volle Prüfsammlung, andere Browser, echte Bestände, echte Kamera- und Gurtmessungen.
- R3 bis R6 und B1 bis B6 am Bildschirm; dort nur gerechnet oder gelesen.
- Übersetzungen durch Muttersprachler; en, es, nl, da, nb nicht am Bildschirm.
- Import derselben Einheit aus zwei verschiedenen Quellen.
- Ein Nebenbefund: Mit einem ungültigen Tagebucheintrag im Speicher lief die Seite bei 320 px um 37 px über, mit gültigem nicht. Ursache nicht gesucht.

---

# Nachtrag: Runde 2, Stand `05131e5d` (23.12.2026)

Geprüft wurde der Unterschied zu `303239e7`, einschliesslich der eingemischten Integration (`bd2b5dfc`). Kein Produktcode geändert.

**Urteil Übernahme in die Integration: ja.** K1 bis K4 und die Rechenfehler B2 bis B6 sind behoben, B1 bis auf einen Rest. Kein neues fachliches Hindernis. **Das Urteil gilt für den geprüften Stand `05131e5d` auf Grundlage von `bd2b5dfc`.** Die Integration steht inzwischen auf `676b2643` (140 Dateien weiter). Eine Probe ohne Commit ergibt 35 Dateien mit Konflikten, darunter `formulaRegistry.ts`, `ReportScreen.tsx`, `DevelopmentBlock.tsx`, `TestRunScreen.tsx` und Textdateien in allen acht Sprachen. Das aufgelöste Ergebnis ist neu zu prüfen, mindestens mit den 22 Dateien aus Punkt 6 und mit B1/B2 am Bildschirm.
**Urteil Auslieferung: nein, noch nicht.** Vorher zu beheben: R2-1, und die Zusammenführung mit der heutigen Integration ist zu prüfen. Offen bleiben ausserdem die Freigaben des Betreibers, die volle Prüfsammlung und die Abnahme nach der Abnahmematrix.

## Offen, der Reihe nach

- **R2-1 · mittel (Rest von B1).** Hat ein Test *nur* entfallene Ergebnisse, verschweigt der Verlauf sie. Ist es das einzige Ergebnis der Person, steht unter `/verlauf` «Noch kein Verlauf. Sobald Ergebnisse da sind …», obwohl eines da ist. Neben anderen Tests steht «In diesem Zeitraum liegt keine Messung». `ExcludedNote` gibt nichts aus, sobald kein vergleichbares Ergebnis übrig ist. Unter «Meine Werte», am Ergebnis, im Bericht und in der CSV ist es mit Grund sichtbar.
- **R2-2 · klein (B2).** Fehlt eine Pflichteingabe, nennt der Verlauf den falschen Grund: «Nicht in der Kurve, weil anders gemessen (Methode, Ausführung, Protokoll oder Last)». In der Liste «Meine Werte» steht die Zahl ohne jeden Hinweis. Der richtige Grund steht am Ergebnis.
- **R2-3 · klein.** Zwei neue Prüffälle schützen nichts, sie sind auch gegen `303239e7` grün. B3 benutzt Feldnamen, die es im Test nicht gibt (`height1Cm` statt `sjHeight1Cm`, `pushOffCm` fehlt). B5 prüft sieben 200-m-Zeiten, von denen keine betroffen war; betroffen waren zwischen 60 und 600 s genau 105, 193, 210, 386, 387 und 420. Der Code ist in beiden Fällen richtig.
- **R2-4 · klein.** Bei unklarer Form nennt der Text den Grund, aber keinen Ausweg: keine Dauer und, anders als beim Hinweis zu den letzten 35 Tagen, kein Weg ins Tagebuch. Dabei hilft Nachtragen deutlich (unten).
- **R2-5 · klein.** `docs/sprint/MATHEMATIK-PRUEFUNG.md` nennt R1 und R3 bis R6 noch ungeprüft; `docs/offen.md` führt die alten Ergebnisse noch als «in Arbeit».
- **R2-6 · klein, alt.** Der Überlauf von 37 px, siehe Punkt 7.

## 1. K1 bis K3

| Prüfung | `303239e7` | `05131e5d` |
|---|---|---|
| K1: Form fehlt bei 0/1/2/3/4/7 belegten Ruhetagen nach der letzten Einheit (je 1500 Bestände) | 0,2/0,1/38/71/98/99,5 % | 0,2/0,1/0,2/0,1/0,2/0,1 % |
| K2/K3: mehrdeutige Bestände, die noch Zahl, Zunahme oder Überlastbefund zeigen (2805) | ja, siehe K2 oben | 0 |
| lückenlose Bestände, die abweichen (6000; Form, Zunahme, Kurve, Umfang, Prognose) | – | 0 |
| Umfangssprung und Wochenziel gegen eigene Rechnung (20 000) | 0 | 0 |

**Bleibt etwas leer?** Nein. Bei unklarer Form ersetzt ein Feld mit Titel und Grund die Zahlen, die Kurve und die Zeitraumwahl; in de, fr und sv bei 320 px gelesen.

**Die 37 % neu gemessen.** Bestand: 150 Tage nur Läufe (vier je Woche), danach werden auch die Ruhetage eingetragen; je 1000 lockere Bestände und rund 460 mit Überlast.

| Tage mit Ruhetagen | 35 | 49 | 63 | 84 | 112 | 140 | 180 |
|---|---|---|---|---|---|---|---|
| Form fehlt | 81 % | 54 % | **35 %** | 20 % | 11 % | 5 % | 1 % |
| Überlast (Form unter −25) ohne Befund | 12 % | 9 % | 6 % | 2 % | 2 % | 0 % | 0 % |

Sind davor 90 % der Ruhetage eingetragen, fehlt die Form nach 63 Tagen nur in 2 %, bei der Hälfte in 15 % (je 800 Bestände).

**Einstufung: vertretbar, kein Hindernis.** Der Anteil ist gleich geblieben, die Folge ist aber grösser: Vorher fehlte nur das Wort, jetzt fehlen auch Zahl und Kurve. Das ist richtig, weil die Einordnung in diesen Fällen wirklich von unbekannten Tagen abhängt. Der Preis: Wer die Ruhetage neu einträgt, sieht oft über Wochen keine Form, und in 6 % der Überlastfälle fehlt nach 63 Tagen die Warnung. Deshalb R2-4.

## 2. K4

Die drei Prognosetexte und der Registertext `run_vdot` nennen in allen acht Sprachen das jüngste Rennen der letzten 150 Tage, sonst den stärksten Lauf. Riegel und Form sind ebenfalls nachgeführt. `checkLocale` ist für sieben Sprachen ohne Befund.

## 3. B1 bis B6

Nachgebauter Altbestand mit zehn Ergebnissen (CSS zweimal gültig, einmal unmöglich, einmal ohne 200-m-Zeit; Critical Speed mit negativem D′; Cooper 400 m; Ermüdung 100 %; Sprungprofil ohne Gewicht; Koppeltest gültig und unmöglich), in de, fr und sv bei 320 px. Überlauf auf allen Seiten 0.

| Befund | Stand |
|---|---|
| B1 still verschwunden | behoben in «Meine Werte» (Liste mit Grund), am Ergebnis («Entfallen: …»), im Bericht und in der CSV (`quality_reasons`, `stored_value`); im Verlauf nur, wenn noch ein vergleichbares Ergebnis da ist: **R2-1** |
| B2 fehlende Pflichteingabe | behoben: 70 s/100 m bleibt sichtbar, «Unvollständig», nicht in Kurve, Vergleich oder Bestleistung; Grund im Verlauf falsch: **R2-2** |
| B3 Sprungprofil ohne Gewicht | behoben: 28,2 W/kg bleibt |
| B4 Cooper unter der Nullstelle | behoben: «Entfallen: VO2max» |
| B5 CSS bei 3,5-facher Zeit | behoben: keine von 541 ganzen Zeiten mehr gesperrt, 0,1 s darüber weiterhin gesperrt |
| B6 Ermüdung 100 % aus unmöglicher Eingabe | behoben bei allen fünf Tests; echte 100 % (alle Wiederholungen in den ersten 30 s) bleiben |

**Gespeicherte Ergebnisse:** Jedes ist nach dem Ansehen aller Seiten und nach einem weiteren Speichern Zeichen für Zeichen gleich. Verglichen wurde ab dem ersten Schreiben durch die App, nicht gegen den eingesetzten Rohbestand.

## 4. Lauf ohne Strecke, Register, R7

- Eine Vorwoche mit einem Lauf ohne Strecke zählt nicht mehr; der falsche Sprung von 33 % ist weg.
- Die Gegenrechnung steht in allen acht Sprachen im Register.
- Der R7-Verweis hat keinen toten Pfad mehr.

## 5. Nach dem Einmischen

- **Umfangssprung:** Die neuere Fassung ist erhalten: Zählung bis heute, unmögliche Läufe aussortiert. Die Fassung der Integration zählte nur bis zur letzten Einheit. Der Befundtext enthält in keiner der acht Sprachen den Rat, auf Beschwerden zu achten.
- **Schon Geprüftes:** `runFinding.ts` ist unverändert. In `runMetrics.ts`, `formulaRegistry.ts` und `storedRules.ts` finden sich nur die Änderungen zu K, B und dem Lauf ohne Strecke sowie die CSS-Formel aus dem Formelabgleich. `protocolMatch.ts` ist stark gewachsen; das kommt aus dem Formelabgleich und wurde hier nur gelesen.
- Kein Textschlüssel der Integration ist verloren.
- Das Sprungprofil mit 40 kg/34 cm gilt jetzt als «mit Vorbehalt» statt als belastbar.

## 6. Prüffälle

- **Geänderte Sollwerte sind begründet:** `runMetrics` und `umfangssprung` (keine Zahl statt kein Wort) folgen aus K3. Ergänzte Pflichtvorgaben in `durability`, `mathematik-b/c`, `messvarianten` und `testAufwand` folgen aus der Sperre bei fehlender Vorgabe.
- **Neue Fälle gegen den Code von `303239e7`:** 8 von 11 rot. Grün sind B3 und B5 (R2-3) sowie Critical Speed, das schon vorher richtig war. Zwei Funktionen fehlten dort und wurden für den Lauf durch leere ersetzt; B2 und B4 sind schon deshalb rot.
- **Gegen `05131e5d`:** 521 Fälle aus 22 Dateien wie erwartet, davon drei als bekannte Abweichung geführt. Typprüfung ohne Befund.

## 7. Überlauf von 37 px

**Alt, nicht aus diesem Zweig.** Gleich in `0732387e`, `303239e7` und `05131e5d`, in de, fr und sv, unter `/heute` und `/analyse/laeufe`. Stelle: `src/features/dashboard/DataLoadNotice.tsx`, Liste der nicht lesbaren Einträge. Sie zeigt die rohe englische Meldung der Datenprüfung («Invalid option: expected one of "strength"|"endurance"|…»), und diese Kette lässt sich nicht umbrechen. Zwei Mängel also: der fehlende Umbruch und ein unübersetzter Text. Mit gültigem Eintrag ist der Überlauf 0.

## Nicht geprüft in Runde 2

- Volle Prüfsammlung, andere Browser, Synchronisation und echte Bestände.
- Trainer- und Gruppenansichten mit entfallenen Ergebnissen; Einseiter und Druckbild.
- Der Formelabgleich, die Messfehlerregel, Video und Ladezeit aus der Integration.
- en, es, nl, da, nb am Bildschirm; Übersetzungen durch Muttersprachler.

---

# Nachtrag: Runde 3, `cloud/s-formelpaket @ e75a69f4` (23.12.2026)

Geprüft wurde nur der Unterschied `e626340d..e75a69f4`. Die Zusammenführung `e626340d` prüft eine andere Sitzung. Kein Produktcode geändert.

**Urteil Übernahme: ja.** Alles Geänderte ist besser als vorher, gerechnet wird nichts anders.
**Urteil Auslieferung aus Sicht dieser Punkte: nein.** Vorher zu beheben: R3-1 (Testtagbericht), R3-2 (Einseiter) und R3-3 (Rat, der oft nicht hilft).

## Offen, der Reihe nach

- **R3-1 · mittel, Trainer.** Der Testtagbericht verschweigt entfallene Ergebnisse, am Bildschirm und im Druck. Fünf Personen, davon zwei mit entfallenem CSS-Wert und eine ohne 200-m-Zeit: «Erfasst 5 von 5», Median 102,50 aus zwei Werten, dazu «Andere oder fehlende Messmethode, nicht eingerechnet: 1». Zwei Personen fehlen ohne ein Wort, und bei der dritten ist der Grund falsch. Dasselbe im Athletenvergleich: «3 von 5», erklärt wird nur eine. Zwei Folgen dort:
  - Wer nur ein entfallenes oder nicht nachprüfbares Ergebnis hat, steht bei den Achsen als «nicht gemessen».
  - Ist die jüngste Messung entfallen, steht im Rang ohne Hinweis die ältere (hier März statt Dezember).

  Ursache: `groupStats` und `compareOnTest` lassen Ergebnisse ohne Wert vor dem Zählen weg. In «Werte ansehen» am Testtag steht bei diesen Personen «—» mit dem Weg zum Ergebnis.
- **R3-2 · mittel, Einseiter.** Das Blatt ist zum Weitergeben gedacht.
  - Gibt es nur entfallene Ergebnisse, steht dort «Für diesen Athleten liegen noch keine Messwerte vor».
  - Neben anderen Tests fehlen sie ohne Hinweis.
  - Ist die jüngste Messung nicht nachprüfbar, verdrängt sie die gültige ältere (70 statt 96 s/100 m), mit Vermerk, aber mit dem falschen Satz «Erste Messung – eine Veränderung gibt es ab der zweiten».
- **R3-3 · mittel, neuer Text.** «Ruhetage, die du im Tagebuch nachträgst, helfen, das zu klären» stimmt nur, wenn im Tagebuch schon vor der Lücke eine Einheit steht. Importierte Läufe zählen dafür nicht (`loadDiary`). Gemessen am Bildschirm mit einer Lücke von 45 Tagen, alle nachgetragen:

  | Tagebuch | Form |
  |---|---|
  | keine Einheit, nur importierte Läufe | fehlt weiter, der Rat steht weiter da |
  | erste Einheit vor 10 Tagen | fehlt weiter, der Rat steht weiter da |
  | erste Einheit vor der Lücke | da |

  Gerade wer seine Läufe nur importiert, trägt also umsonst nach, und das Tagebuch lässt sich nur Tag für Tag zurückblättern. Der Text ist in allen acht Sprachen gleich. Entweder nennt er die Bedingung, oder die erste importierte Einheit zählt als Beginn; Letzteres wäre eine Regeländerung und ist zu entscheiden.
- **R3-4 · klein.** Zeitraumfilter im Verlauf: «In diesem Zeitraum liegt keine Messung» steht auch dann, wenn dort eine nicht vergleichbare liegt. Beispiel: 70 s/100 m vom 15. Dezember, Filter «1 Monat»; Wert und Grund stehen dann nirgends auf der Seite. Entfallene Ergebnisse stehen direkt unter demselben Satz und widersprechen ihm. Die Liste richtet sich weder nach dem Zeitraum noch nach dem gewählten Test.
- **R3-5 · klein.** Der Prüffall B3 schützt weiterhin nicht: Ihm fehlen die Pflichtfelder `sjHeight0Cm` und `load1Kg`, deshalb endet die Prüfung vorher. Er bleibt grün, wenn man die Behebung zurücknimmt. Mit `pushOffCm`, `sjHeight0Cm`, `load1Kg`, `sjHeight1Cm` wird er rot.
- **R3-6 · klein.** Bei nur entfallenen Ergebnissen steht auf der Testseite «Für diesen Test liegt noch keine Messung vor», in der Analyse «Hier fehlt noch jede Messung» und auf «Heute» «Nach der ersten Messung …». Der Bericht nennt «Gemessene Tests 0», aber «Achsen 1/6».
- **R3-7 · klein.** «Deine Entwicklung» im Verlauf erwähnt Messungen ohne Pflichtangabe nicht mehr («Nicht mitgezählt, weil anders gemessen: 2» bei drei nicht mitgezählten); der Grund steht nur in der Karte darüber.
- **Nicht aus diesem Unterschied:** `tests/umbau-d5.spec.ts:133` bricht mit einem Fehler ab (`profile` fehlt beim Aufruf von `answer`), auf `e626340d` genauso. Gehört zur Prüfung der Zusammenführung.

R3-1, R3-2, R3-4 und R3-6 sind nicht durch `e75a69f4` entstanden. Sie waren vorher nicht geprüft oder nicht gesehen.

## Zu den Punkten

1. **R2-1 behoben im Verlauf:** allein und neben anderen Tests, mit Grund und Weg zum Ergebnis, de, fr und sv, 320 px, Überlauf 0. Der Bericht nennt jedes entfallene Ergebnis mit Grund, auch in der Druckdarstellung in A4-Breite. Nicht verschwiegen, aber ohne Grund: «Werte ansehen» am Testtag. Verschwiegen: R3-1, R3-2.
2. **R2-2 behoben:** Fehlende Pflichtangabe, fehlende Radzeit, unmögliche Gesamtzeit und Sprungprofil nennen je ihren eigenen Grund. Abweichende Durchführung («mit Startsprung») heisst weiter «anders gemessen». Im gemischten Bestand stehen alle Gründe nebeneinander, und die Zahl bei «anders gemessen» stimmt. In «Meine Werte» steht der Vermerk «Mit Vorbehalt, kein Vergleich» am Wert und in der Löschliste.
3. **R2-3:** B5 schützt jetzt (rot ohne die Toleranz). B3 nicht: R3-5.
4. **R2-4:** Der Link führt ins Tagebuch, der Rat trägt oft nicht: R3-3. **R2-5** nachgeführt. **Lademeldung:** kein Überlauf mehr, auch mit langen Kennungen, kein englischer Rohtext, Art und Kennung bleiben. Grund und Rohdaten stehen in der Quarantänedatei (heruntergeladen und gelesen). Neue Texte braucht es dort nicht.
5. **Neuer Text `gapOldFix`:** in acht Sprachen gleichbedeutend, sprachlich in Ordnung, inhaltlich R3-3. `checkLocale` ohne Befund für sieben Sprachen, Typprüfung ohne Befund.

**Prüffälle:** Die fünf neuen in `verlauf-ohne-wert.spec.ts` sind gegen `e626340d` alle rot und jetzt grün. Aus 15 weiteren betroffenen Dateien sind 209 Fälle grün und zwei nicht: `umbau-d5:133` (siehe oben) und `umbau-d5:289`, der beim Ende der Laufzeit abbrach und einzeln zweimal grün war. Die fünf neuen Fälle kamen in diesem Lauf nicht mehr dran und liefen danach einzeln: alle grün. In einem weiteren Lauf von `umbau-d5` war `:180` einmal rot und in zwei Wiederholungen grün; die Maschine war stark belegt.

## Nicht geprüft in Runde 3

- Echter Ausdruck und PDF; geprüft ist die Druckdarstellung im Browser.
- en, es, nl, da und nb am Bildschirm; Übersetzungen durch Muttersprachler.
- Wochenbericht nur für eine Person ohne entfallenes Ergebnis; Wirksamkeitsnachweis und Heatmap nur mit kleinem Bestand.
- Volle Prüfsammlung und die Zusammenführung `e626340d`.

# Nachtrag: Runde 4, `cloud/b-entwicklung @ 2dc4e2d3` (23.12.2026)

Geprüft wurde nur die Behebung von R3-1 und R3-2, also was die Zusammenführung `2dc4e2d3` über ihre beiden Eltern hinaus
ändert. Die Zusammenführung selbst (Übungsgruppen, Ergebnisseite, Texte) ist nicht geprüft. Kein Produktcode geändert.

**Übernahme: ja.** Zählung und Median stimmen, nichts fällt neu heraus. **Auslieferung aus Sicht dieser Punkte: nein**, vorher R4-1 bis R4-3.

## Offen

- **R4-1 · mittel, Athletenvergleich.** Der alte Satz mit dem falschen Grund steht weiter unter dem neuen richtigen. Beispiel Runde 3:
  «1 nicht vergleichbar (Angabe fehlt oder nicht nachprüfbar)» und darunter «Nicht im Rang, weil mit anderer oder nicht angegebener
  Messmethode oder Ausführung gemessen: 1», dieselbe Person. Im gemischten Bestand (Schlitten): «2 nicht vergleichbar», «1 anders
  gemessen» und darunter noch einmal «… Messmethode …: 3». Ursache: `AthleteCompare` zeigt weiter `comparison.otherMethod`, das alle Gründe mitzählt.
- **R4-2 · mittel, Grund beim Sprungprofil.** «Nicht vergleichbar (Angabe fehlt oder nicht nachprüfbar)» steht auch bei vollständigen
  Sprungprofilen, im Testtagbericht, Vergleich und Einseiter. Dort fehlt nichts; es gibt nur keinen passenden Messfehler.
  Aus dem Code gilt dasselbe für den Koppeltest mit unmöglicher Gesamtzeit. `incomparableReason` kennt die Gründe, `Excluded` wirft sie zusammen.
- **R4-3 · mittel, Einseiter.** «Erste Messung — eine Veränderung gibt es ab der zweiten» steht weiter, wo es nicht stimmt: fünf
  CSS-Ergebnisse, davon drei gültige (die jüngste mit Startsprung), gezeigt wird 96 s/100 m als «Erste Messung». Missverständlich auch bei
  einer gültigen älteren neben einer jüngeren ohne 200-m-Zeit: Die zweite Messung gibt es schon. Richtig wäre «erste vergleichbare».
- **R4-4 · klein, Einseiter.** Nicht vergleichbare Ergebnisse stehen nur als Zahl da, ohne Test und Datum. Dass eine ältere statt der jüngsten
  Messung gezeigt wird, sagt das Blatt nicht; der Tabelle fehlt das Datum. Das Sprungprofil steht mit Wert in der Tabelle und zugleich
  unter «Nicht eingeflossen». Entfallene stehen mit Test, Datum und Grund da.
- **R4-5 · klein, nicht neu.** Fehlt der jüngsten Messung nur eine Angabe (Schlitten ohne Last), fällt die Person ganz aus dem Rang, obwohl eine
  gültige ältere da ist. Ist die jüngste ganz entfallen, rückt die ältere nach, jetzt mit Hinweis. Im Einseiter rückt sie in beiden Fällen nach.
  Eine Regel für alle wäre besser. Mit der Pflichtstrecke aus `cloud/b-texte-pflicht` wird der Fall häufiger.

## Erfüllt

- **Testtagbericht**, Bildschirm und Druckdarstellung: Beispiel Runde 3 jetzt «Erfasst 5 von 5», 102,50 «Aus 2 Werten», «2 ohne gültigen Wert»,
  «1 nicht vergleichbar». Nur entfallene: «—» mit beiden Gründen. Mehrere Gründe zugleich: Summe stimmt.
- **Vergleich:** Märzwert von Person E steht im Rang mit «1-mal zählt eine ältere Messung, die jüngste fliesst nicht ein». Achsen: «Gemessen,
  fliesst nicht ein» statt «nicht gemessen». Tests ohne eigenen Rang stehen unter «Nicht eingeflossen».
- **Einseiter:** nur entfallene Ergebnisse werden genannt; «liegen noch keine Messwerte vor» nur noch bei leerem Bestand; eine nicht
  nachprüfbare jüngste verdrängt die gültige ältere nicht mehr (100 statt 70 s/100 m).
- **Gruppentest:** «Werte ansehen» zeigt «—» oder «Mit Vorbehalt, kein Vergleich». Die neue Zeile nach dem Speichern ist nur gelesen.
- **Nichts fällt neu heraus:** 4000 zufällige Gruppen, 36 000 Auswertungen gegen den Stand ohne Behebung: nie weniger gezählte Werte, 306-mal mehr
  (ein gültiger Versuch am selben Tag geht jetzt vor), Rang immer gleich, Summe aus gezählten und genannten immer gleich der Zahl der Gemessenen.
- **Sprachen:** alle acht am Bildschirm bei 320 px, Überlauf 0, kein Rohtext, Sinn gleich. «1 ej jämförbara», «1 ikke sammenlignelige/sammenlignbare»: Mehrzahl bei eins.

## Läufe

- Bau, Typprüfung und Sprachprüfung (sieben Fremdsprachen) ohne Befund.
- `entfallene-auswertung.spec.ts` ohne die Behebung: alle 3 rot. Zurückgenommen sind die sechs Dateien der Behebung; für die dann fehlende
  `coverageOnTest` steht eine Attrappe. Mit Behebung alle 3 grün. Kein Fall deckt R4-1, R4-2 oder R4-3 ab.
- 20 Prüfdateien, ein Arbeiter: 190 wie erwartet, 1 übersprungen, 0 unerwartet rot. Zwei davon sind als bekannte Mängel hinterlegt (A13-2, A13-4)
- 28 eigene Bildschirmfälle, danach entfernt.

Nicht geprüft: R3-3, Wochenbericht, Heatmap, Wirksamkeitsnachweis (laut Auftrag nicht enthalten), echter Ausdruck, Muttersprachler, ganze Sammlung.

# Runde 5: cloud/b-entwicklung @ 994dcdb1

23.12.2026, **KI-Prüfung, keine fachliche Freigabe.** Geprüft: R4-1 bis R4-5, cea6cc82, 8a687d04, neue Texte. Eigene Rechnung und eigene Bildschirmfälle mit erfundenen Personen.

**Übernahme: ja, sobald die veraltete Erwartung in `abnahme-messverfahren` angepasst ist (R5-7).** **Auslieferung aus diesen Punkten: nein, bis R5-1 und R5-2 behoben sind.** Rang, Median und Zahlen stimmen; falsch oder unvollständig ist die Begründung in der Ergebnisansicht der Trainer.

## Offen

- **R5-1, falscher Grund in der Ergebnisansicht (Rest von R4-1).** «Vergleich in deiner Gruppe» (`src/features/diagnostics/MeaningPanel.tsx`, `comparison.otherMethod` und `gaps.method`) zählt weiter alle Ausgeschlossenen als «anders gemessen». Am Bildschirm, zwei Personen, der zweiten fehlt nur die Last: «Nicht im Rang, weil mit anderer oder nicht angegebener Messmethode oder Ausführung gemessen: 1.» Ebenso beim Koppeltest mit unmöglicher Gesamtzeit. Beim Schlitten mit einer Person ohne Last und einer mit 50 kg steht «2» statt einmal «Vorgabe fehlt» und einmal «anders gemessen». Erwartet: dieselben Gründe und Zahlen wie im Athletenvergleich.
- **R5-2, ältere Messung im Rang ohne Hinweis (R4-5).** Dieselbe Ansicht nennt weder, dass bei jemandem eine ältere Messung zählt, noch deren Datum. Beispiel: Die Bestleistung im Rang stammt von 2019, die Messung von heute ist ausgeschlossen; sichtbar ist nur «Zwischen der ältesten und der jüngsten Messung liegen 2711 Tage».
- **R5-3, Alter fällt nicht immer auf (R4-5).** Es gibt keine Altersgrenze. Im Athletenvergleich steht das Datum je Zeile und «1-mal zählt eine ältere Messung», aber nicht bei welcher Person. Der Hinweis zum Abstand kommt nur, wenn die gezählten Messungen über 180 Tage auseinanderliegen; sind alle gleich alt, fehlt er. Vorschlag: Hinweis an die Zeile der Person. Ob es eine Altersgrenze braucht, entscheidet der Betreiber.
- **R5-4, /fragen nennt den Grund neben gültigen Messungen nur allgemein.** Schlitten ohne Last und Koppeltest mit unmöglicher Zeit ergeben beide «Mit nichts vergleichbar (Angabe fehlt oder nicht nachprüfbar)». Beim Koppeltest fehlt nichts, dort ist der Text falsch.
- **R5-5, Prüffall zu R4-1 prüft den Vergleich nicht.** Der Fall «R4-1/R4-3/R4-4: Vergleich nennt jede Person einmal» öffnet nur `/einseiter`. Athletenvergleich und Koppeltest haben keine Prüfung.
- **R5-6, Einseiter nennt den Grund nicht, wenn die Messung in der Tabelle steht.** Sprungprofil und Koppeltest mit unmöglicher Zeit zeigen dort nur «Mit Vorbehalt, kein Vergleich». Der Grund fehlt ganz, weil sie unter «Nicht eingeflossen» nicht mehr stehen. Vorschlag: den kurzen Grund an die Zeile setzen.
- **R5-7, sieben rote Prüffälle.** `tests/abnahme-messverfahren.spec.ts:80` erwartet bei /fragen noch `single`, die App liefert seit cea6cc82 `singleComparable` («Einzige vergleichbare Messung»). Der neue Text ist richtig, die Erwartung ist veraltet. Auf b0422423 (basis-6) sind alle sieben grün, auf cea6cc82 und 994dcdb1 rot.
- **Klein:** Niederländisch «Een verplichte gegeven» muss «Een verplicht gegeven» heissen. Dänisch und Schwedisch setzen auch bei einer Person die Mehrzahl.
- **Klein, bisher kaum erreichbar:** Bei den drei Tests mit neuer Anleitung heisst der Grund im Vergleich «frühere Anleitung» statt «anders gemessen», wenn noch niemand nach der neuen gemessen hat und die Methode abweicht. Heute lässt sich bei diesen Tests keine Methode wählen.
- **Klein, schon vorher so:** Hat jemand am selben Tag einen Versuch nach alter und einen nach neuer Anleitung, zählt `groupStats` die Person als «frühere Anleitung», wenn der alte zuerst gespeichert ist.

## Je Punkt

| Punkt | Behoben | Beleg am Bildschirm |
|---|---|---|
| R4-1 | Athletenvergleich ja, Ergebnisansicht nein | Schlitten, fünf Personen: «1 nicht vergleichbar: Vorgabe fehlt …» und «… Messmethode oder Ausführung gemessen: 1», jede Person einmal. Rest: R5-1 |
| R4-2 | Vergleich und Testtag ja, Einseiter teilweise | Vorgabe, Pflichtangabe, Gesamtzeit und Sprungprofil stehen getrennt. Rest: R5-6 |
| R4-3 | ja | «Erste vergleichbare Messung — eine Veränderung gibt es ab der zweiten vergleichbaren» |
| R4-4 | ja | Test, Datum und Grund je Messung, Datum in jeder Zeile, keine doppelt |
| R4-5 | teilweise | Vergleich und Einseiter sichtbar mit Datum, Ergebnisansicht nicht (R5-2, R5-3) |

**Wann zählt die ältere?** Bei fehlender oder nicht nachprüfbarer Angabe, bei unmöglicher Gesamtzeit, bei unmöglichen Eingaben und ohne gültigen Wert. Das ist weiter als «nur fehlende Angabe», aber in sich stimmig. Bei anderem Verfahren springt im Vergleich keine ältere ein. Beim Sprungprofil auch nicht, weil dort keine Messung vergleichbar ist.

**Eigene Rechnung:** 24 000 Zufallsgruppen, sechs Tests, rund 48 000 nicht Einbezogene, rund 16 000 Fälle mit älterer Messung. Rang, Median, Zahl der Einbezogenen und Summe der Gründe ohne Abweichung; niemand verschwindet. Bei den Gründen nur die zwei kleinen Abweichungen oben. Die Ergebnisansicht wurde gesondert verglichen: In rund 1900 von 6000 Gruppen nennt sie eine andere Zahl «anders gemessen» als der Athletenvergleich.

**cea6cc82 und 8a687d04:** Mit `git show --remerge-diff` gelesen, beim Einmischen ging nichts verloren. /fragen nennt beim Sprungprofil und beim Koppeltest den richtigen Grund. Fehlt eine Pflicht- oder Vorgabe, nennt ihn «Sind meine Messungen vergleichbar?»; die Frage nach der Entwicklung sagt es nur allgemein (R5-4).

**Texte:** Acht Sprachen gleicher Sinn. Einseiter und Athletenvergleich bei 320 px ohne Überlauf und ohne rohe Schlüssel. Bei 320 px nicht angesehen: Testtag, Ergebnisansicht, /fragen.

## Läufe

Projekt `phone`, ein Arbeiter, eigener Bau von 994dcdb1:

- Neun betroffene Dateien (`entfallene-auswertung`, `compare`, `onePager`, `ask`, `fragen-wahrheit`, `testDay`, `fehlende-vorgabe`, `messvarianten`, `abnahme-messverfahren`): 118 bestanden, 7 rot (R5-7).
- Eigene Bildschirmfälle: 4 gelaufen, Ausgaben gelesen; die Fälle prüfen nichts selbsttätig.
- **Ohne die Behebung** (`src` von cea6cc82): `entfallene-auswertung` 4 bestanden, 3 rot. Rot sind genau die drei neuen Fälle.
- `checkLocale` für sieben Sprachen und Typprüfung: ohne Befund.

Nicht geprüft: andere Browser, Gruppentest-Eingabe und Druckausgabe am Bildschirm, Übersetzungen durch Muttersprachler. Die Pflichtstrecke liegt auf `cloud/b-texte-pflicht`; hier vergleicht die App Schlitten ohne Strecke weiter untereinander und nennt «Strecke nicht angegeben».
