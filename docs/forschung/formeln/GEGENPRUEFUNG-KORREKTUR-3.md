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
