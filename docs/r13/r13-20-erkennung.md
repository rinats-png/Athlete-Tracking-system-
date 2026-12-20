# R13.20-K · Fehleranalyse, adaptive Seitenwahl, Grenzwerte, Fehlzählschutz

Stand 2026-12-20. Paket R13.20-K (Punkte 1, 2, 3, 4 und 8 aus
[auftrag-r13-20.md](auftrag-r13-20.md)). Code: `tools/motion-validation/varianten/`.
`src/` ist **nicht** geändert; Vorschläge für die App stehen in §7.

```bash
npm run motion:varianten -- punkt1 [--repo]          # gepaarte Fehleranalyse MediaPipe/RTMPose
npm run motion:varianten -- bauen                    # Zyklus-Datensätze je Seitenvariante (≈ 40 min, ein Kern)
npm run motion:varianten -- auswerten [--repo]       # Punkte 2–4 mit LOSO, Dashboard-Berichte (Sekunden)
npm run motion:varianten -- mehrfach [--repo]        # Varianten im Mehrfach-Prüfsatz von R13.20-V (über flock)
npm run motion:varianten -- ermuedung-test           # gesperrt; nur R13-Q mit --freigabe (Hash in verfahren-k.json)
npm run motion:varianten:pruefen                     # Prüffälle (node --test)
```

Rohwerte nur unter `/home/user/kydon-daten/_ergebnisse/r13-20k/` (Fehleranalyse je Video,
Zyklus-Datensätze, `varianten.json`, `mehrfach-zusammenfassung.json`) und
`_ergebnisse/r13-20v/k-*/` (Mehrfach-Prüfsatz). Im Repository nur aggregierte Berichte
(`docs/r13/r13-20k-*.json`, Feld `art`, im R13-Dashboard sichtbar).

## 0. Aufbau und Gleichheit mit der App

- **Kern** (`kern.ts`, mit esbuild gebündelt): ruft den echten App-Code (`appLandmarks`,
  `stepCounter`, `boundAngle`, `stepStream`, `stepReps`, `finishCounter`, Bewegungsmodelle). Eine
  Seitenvariante ersetzt nur die Seitenwahl; Grenzwerte werden je Lauf am Modell gesetzt und danach
  zurückgesetzt (Prüffall).
- **Zyklus-Datensatz** (`zyklen.mjs`): je Quelle, Regel und Seitenvariante wird einmal gezählt, mit
  allen Merkmalen der Regel als Hinweis und zusätzlichen Messgrößen (Rumpf, Hüfte über Knie, Minima).
  Jeder Zyklus kommt mit Zeiten, Umfang, Messqualität, Merkmalswerten und Spurgüte (größter Bildsprung
  des Zählwinkels, längste Lücke) in den Datensatz. Grenzwert- und Schutzvarianten entscheiden danach.
- **Gleichheit belegt:** Node-Kern = Browserzählung (MediaPipe 131/131, RTMPose 262/262);
  `fest` = `stepCounter` (131/131 und alle eigenen Fälle); Nachentscheid «App» aus dem Datensatz =
  echte App-Zählung auf **948/948** Läufen (MyDeadlift drei Quellen, Ermüdung Entwicklung unter drei
  Regeln; Gleichstände nach der Rundung auf 2 Stellen werden mit dem App-Urteil desselben Zyklus
  aufgelöst); Variante `k-fest` im Mehrfach-Prüfsatz = App auf **2297/2297** Fällen.
- Rechenaufwand des Zählers in Node (ein Kern, ohne Posenerkennung): 0,034–0,051 ms je Bild je
  Seitenvariante (`plausibel` am teuersten); der Nachentscheid kostet < 1 µs je Zyklus. Kein Gerätewert.

## 1. Gepaarte Fehleranalyse MyDeadlift (131 Entwicklungsvideos, 5 Personen)

Regel `deadlift`, «richtig» = genau 1 gezählt (jedes Video enthält genau eine Wiederholung).

| Quelle | genau 1 | 95 %-KI (Wilson) |
|---|---|---|
| MediaPipe (Browser-Lauf) | 103/131 = 78,6 % | 70,8–84,8 |
| RTMPose, Sichtbarkeit «Schwelle 0,3» | 120/131 = 91,6 % | 85,6–95,2 |
| RTMPose, Konfidenz roh | 106/131 = 80,9 % | 73,3–86,7 |

**Vier-Felder-Tafel MediaPipe × RTMPose-Schwelle** (Dashboard `r13-20k-vierfelder.json`):

| | RTMPose richtig | RTMPose falsch |
|---|---|---|
| **MediaPipe richtig** | 99 | 4 (S01 3, S05 1) |
| **MediaPipe falsch** | 21 (S03 14, S06 4, S01 2, S02 1) | 7 (S06 6, S01 1) |

McNemar exakt p = 0,0009 — aber die Videos sind nicht unabhängig: Cluster-McNemar über Personen
χ² = 1,34, p = 0,25; Cluster-Bootstrap der Differenz RT − MP 0,13 [−0,02; 0,42]. Mit 5 Personen ist
der Vorsprung **nicht personenunabhängig belegt**; 14 der 21 Diskordanzen stammen von S03. Zur Frage,
woher 106 → 120 kommt, zieht dieses Paket keine Schlussfolgerung (eigenes Paket R13.21-C, siehe
[r13-21-konfidenz.md](r13-21-konfidenz.md)).

**Ursachen je Feld** (Ursache aus dem verworfenen Zyklus bzw. dem Winkelverlauf, je Quelle):

- nur RTMPose richtig (21): MediaPipe *verdeckt* 9, `hipDominant` deutlich verfehlt 7, knapp (≤ 0,05) 2,
  `handsBelowKnee` 1, Rückweg nicht geschlossen 1, Scheinzyklus 1.
- nur MediaPipe richtig (4): RTMPose `hipDominant` deutlich 2, knapp 2.
- beide falsch (7, davon 6 bei S06): beide `hipDominant` (MP knapp 4/deutlich 3, RT deutlich 5/knapp 2).
- MediaPipe-Nullzählungen gesamt 27: verdeckt 9, `hipDominant` knapp 6, deutlich 10,
  `handsBelowKnee` 1, Rückweg nicht geschlossen 1.

**Die «27. Nullzählung» ist geklärt.** R13-P zählte 27 *verworfene Zyklen* (verdeckt 10,
`hipDominant` 16, `handsBelowKnee` 1), nicht 27 Videos. Tatsächlich: 26 Nullvideos mit verworfenem
Zyklus und 1 Nullvideo ohne geschlossenen Zyklus (`34dfd2cd…`, S01): der MediaPipe-Hüftwinkel steigt
von 48° auf 180°, müsste für die Zählung wieder unter 74,4° fallen und erreicht nur 77,6° (Endwerte
verrauscht 87–108°, linkes Knie Sichtbarkeit ≈ 0,45); RTMPose fällt glatt auf 55° und zählt 1. Der
10. verdeckte Zyklus liegt in `6dde140d…` (S02), das als «richtig» galt — **zufällig richtig**:
MediaPipe zählte einen Scheinzyklus aus Spurmüll (0,37–0,80 s, Bilder ohne Person, Winkel springen
119/138/163/22°) und verwarf die echte Wiederholung (0,83–2,5 s) als verdeckt. Die neue Prüfung
«zeitlich bestätigt» (Überlappung der gezählten Wiederholung beider Quellen ≥ 50 % der längeren)
findet unter den 99 «beide richtig» genau diesen einen Fall. MediaPipe zählt also effektiv **102**
richtig. Die einzige Doppelzählung (`94582cc8…`, S02) ist ebenfalls ein Scheinzyklus aus Spurmüll am
Anfang (0–0,43 s, Umfang 44°).

**Aufschlüsselung** (Quote genau 1, MP / RT-Schwelle; alles beobachtend, nicht kausal):

| Merkmal | Gruppen |
|---|---|
| Person | S01 93,2/90,9 · S02 90,9/100 · S03 12,5/100 · S05 100/96,7 · S06 66,7/80 |
| Kategorie (Label, nie an Verfahren gegeben) | GB 81/98,4 · LLK 67,6/70,6 · PB 85,3/100 |
| nahe Körperseite | links (n 82) 82,9/92,7 · rechts (n 49) 71,4/89,8 — mit Person konfundiert (S03 rechts) |
| Ansicht ≥ 95 % seitlich | ja (n 90) 82,2/94,4 · nein (n 41) 70,7/85,4 |
| Tempo (Spitzenwinkelgeschwindigkeit, Terzile 195/259 °/s) | hoch: MP 62,8 / RT 86 |
| Hebedauer (Terzile 1,3/1,67 s) | kurz: MP 61,4 / RT 90,9 |
| Ausgangsstellung `kneeHipRatio` (RT, Terzile 0,44/0,64) | hoch: MP 64,1 / RT 71,8; niedrig/mittel RT 100 |
| Sichtbarkeit (MP) | falsch gezählte Videos: weniger linker Knöchel/Ferse/Fuß (p ≤ 0,0003), mehr rechtes Knie (p = 0,018); innerhalb der Personen kaum Unterschied → Personeneffekt (S03) |

Die Fehler konzentrieren sich auf zwei Personen mit zwei verschiedenen Ursachen: **S03** (MediaPipe
verliert die nahe Seite: verdeckt, Spurmüll) und **S06** (Ausgangsstellung mit viel Kniebeugung,
`hipDominant` verfehlt — bei beiden Modellen). Tempo und Hebedauer hängen mit der Person zusammen;
eine eigene Wirkung lässt sich mit 5 Personen nicht abgrenzen.

## 2. Leave-One-Subject-Out (Punkt 8) und Rollen der Daten

- **MyDeadlift:** 5 Falten (S01, S02, S03, S05, S06). Jede Schwelle, jede Familie, jede
  Variantenauswahl wird nur auf den 4 Trainingspersonen gewählt und auf der fünften gemessen; gepoolt
  mit Wilson-KI, gepaart gegen die App (McNemar exakt, Cluster-Bootstrap über Personen).
- **Wahlregel in der Falte**, lexikographisch: (1) exakt gezählte Videos der Trainingspersonen,
  (2) weniger Überzählungen, (3) richtige minus falsche Wiederholungen auf den Mehrfach-Einstelldaten.
  **Nebenbedingungen** (sonst ausgeschlossen): auf den Einstell-Negativen (synthetische Abstimmung
  fremder Übungen unter `deadlift`, Ermüdungs-Kniebeugen Entwicklung unter `deadlift`) nicht mehr
  Zählungen als die App; auf den Ermüdungs-Kniebeugen (Entwicklung) nicht weniger richtige
  Wiederholungen und exakte Sätze.
- **Nie eingestellt (Prüfung):** synthetische Prüfdaten (`tests/motion`, nur unterstützte Ansichten
  für «fremd»), eigene Prüffälle (§3, vor der Auswertung festgelegt), Ermüdung Kalibrierung, und der
  Mehrfach-Prüfsatz von V. **Einschränkung:** nach V gelten Entwicklung *und* Kalibrierung dort als
  abgestimmt; unabhängig ist nur R13-Q.
- **Gesperrt:** MyDeadlift-Test (S04, S07) wird nie geöffnet (`entwicklungsvideos()` filtert vor dem
  Öffnen, Prüffall). Die Ermüdungs-Testgruppe (S01, S06, S08) hat K **nicht** ausgewertet: die
  Verfahren für die Endprüfung sind in `varianten/verfahren-k.json` festgelegt und mit Hash gesperrt
  (`7229efdc74ef5c16`); der Lauf gehört R13-Q. Der dokumentierte Vorfall §5b (lizenzen.md, Winkelwerte
  eines Testvideos) ist bei der Unabhängigkeitsbewertung zu berücksichtigen; K hat keine weiteren
  Zugriffe.

## 3. Seitenwahl (Punkt 2)

Varianten (Standardparameter vor jeder Auswertung festgelegt, nichts eingestellt): `fest` (App),
`sichtbarer` (je Bild), `mittel` (mittlere Sichtbarkeit aller Regelpunkte, gebunden), `stabil`
(geglättet, Wechsel nur in der Ausgangsstellung und bei ≤ 10° Winkelunterschied, Versatzausgleich),
`gewichtet` (Sichtbarkeit²-gewichtetes Mittel beider Seiten bei ≤ 30° Unterschied), `plausibel`
(gelenkweise: Segmentlängen, Sprung, Kniewinkel), `stabil_plausibel`.

| Variante | MyDeadlift MP | RT-Schwelle | RT-roh | Ermüdung Entw. Wdh. | eigene Fälle: Seitenflackern im Satz / in Ruhe (Fehlzählungen) | Mehrfach-Prüfsatz real exakt / Negative real |
|---|---|---|---|---|---|---|
| fest (App) | 103 | 120 | 106 | 674/813 | 23 / 33 | 0,663 / 0,106 |
| sichtbarer | 103 | 120 | 106 | 674 | 7 / 9 | – |
| mittel | 103 | 122 | 106 | 674 | 12 / 31 | – |
| stabil | 104 | 120 | 106 | 674 | 18 / 39 | 0,663 / 0,106 |
| gewichtet | 103 | 115 | 101 | 679 | 15 / 20 | 0,633 / 0,084 |
| plausibel | 104 | 120 | 106 | 674 | 23 / 33 | 0,663 / 0,100 |

- **LOSO** (Variante je Falte gewählt): MP 103/131 (= App), RT-Schwelle 122/131 = 93,1 % [87,5–96,3]
  gegen 120 (immer `mittel` gewählt; gepaart 0/2, p = 0,5), RT-roh 106 (= App). **Keine
  Seitenvariante ist auf realen Daten belegt besser.**
- **Seitenwechsel ohne Bewegung** (eigener Prüffall: Sichtbarkeit springt zwischen den Seiten, die
  verdeckte Seite ist falsch geschätzt mit Sichtbarkeit 0,55): **die App zählt Scheinwiederholungen**
  (33 in Ruhe, 23 im Satz auf 18 Fälle). Ursache ist nicht der Wechsel selbst (`fest` wechselt dort
  fast nie), sondern dass die gebundene Seite falsche Punkte über der Schwelle 0,5 liefert. `stabil`
  verhindert Wechsel (0,22 je Fall), hilft aber nicht; `sichtbarer` hilft am meisten — im Prüffall,
  dessen Sichtbarkeit die Wahrheit kennt. Als Prüffall `todo` hinterlegt.
- `gewichtet` senkt im Mehrfach-Prüfsatz reale Negativzählungen (33 → 26 von 311), verliert aber
  exakte Sätze (0,663 → 0,633) und auf RTMPose 5 MyDeadlift-Videos (p = 0,06). Das passt zum
  Hinweis aus R13.21-C, dass der Gleichstand «links gewinnt» bei 0/1-Sichtbarkeit Fälle verschiebt:
  `gewichtet` mittelt gerade im Gleichstand. Kandidat für eine gezielte Gleichstandsregel, nicht
  belegt.

## 4. Grenzwerte (Punkt 3)

Familien für `deadlift` (`verfahren.mjs`): fest; feste andere Grenze (Gitter 0,85–1,0);
proportionsabhängig (Oberschenkel/Rumpf); kalibrierungsabhängig (erste zwei Aufnahmen der Person als
Kalibrierung, Kappe, Kalibriervideos aus der Wertung genommen); phasenabhängig (nach Hüfttiefe);
Kombination 2 aus 3 (Verhältnis ≤ 0,85, Hüfte über Knie ≥ hk, Rumpf ≤ tr); logistisch.

| Familie | MP LOSO | RT LOSO | gepaart gegen App | Prüf-Negative |
|---|---|---|---|---|
| App (0,85) | 103/131 | 120/131 | – | – |
| feste Grenze (Gitter) | 103 | 120 | in jeder Falte 0,85 (Nebenbedingung) | – |
| proportion | 102 | 118 | schlechter, n. s. | unverändert |
| kalibrierung | 94/121 | 110/121 | gleich | unverändert |
| phase | 103 | 120 | gleich | unverändert |
| **kombination** | **107/131** [74–87 %] | **125/131** [90–98 %] | MP 0/4, p = 0,125; RT 0/5, p = 0,0625; Differenz RT +0,038 [0; 0,073] | Kniebeuge als Kreuzheben 0/18; synth. fremd 6/139 wie App |
| logistisch | 105 | 113 | RT signifikant schlechter (7/0, p = 0,016) | weniger Zählungen |

- **Gegenprobe zu R13-X2** (hipDominant 0,85 → 0,95: +13 Kreuzheben, +1 Kniebeuge): hier MP
  103 → 117, RT 120 → 129 — aber auf den Einstell-Negativen +16 Zählungen (Step-up +12 in der
  synthetischen Abstimmung). Die LOSO-Wahl verwirft deshalb jede Lockerung in jeder Falte. Die
  Lockerung ist **nicht** freigegeben (Betreiberregel: nicht nur für MyDeadlift lockern).
- Die Kombination lockert nicht pauschal: sie lässt ein höheres Verhältnis nur zu, wenn Hüfte über
  Knie **und** geneigter Rumpf die Kreuzheben-Ausgangsstellung bestätigen. Bei S03 (MP) hilft sie nicht
  (5/16): dort ist die Ursache Verdeckung, nicht die Grenze. Der Gewinn kommt aus S06/S01 (RT 44/44).
  Mit 5 Personen ist er **nicht signifikant** (Untergrenze der Differenz 0).
- **Kniebeuge `kneeAndHip`** (Ermüdung, Regel `front_squat`; Befund 1 von V / R13-X2):

  | Grenze | Entw. Wdh. | Entw. Sätze exakt | Kal. Wdh. | synth. fremde Fälle mit Zählung (front_squat) |
  |---|---|---|---|---|
  | 0,80 (App) | 674/813 | 25/54 | 272/273 | 9 |
  | 0,75 | 743 | 31 | 272 | 14 |
  | 0,70 | 770 | 35 | 272 | 20 |
  | 0,65 | 792 | 38 | 272 | 20 |

  0,7 holt 96 Wiederholungen zurück (R13-X2: 115 von 166 Zyklen), verdoppelt aber die fremden
  synthetischen Übungen, die als Kniebeuge zählen. Eine reine Lockerung ist nicht belegbar; nötig ist
  ein zweites Merkmal (wie die Kreuzheben-Kombination), das aufrechte Kniebeugen von Hüftbeugen
  trennt — offen.

## 5. Fehlzählschutz (Punkt 4)

Zeitlich (`dmin` Mindestdauer, `tArm` Scharfschaltung) gegen bewegungsabhängig (`sprungMax`
Bildsprung des Zählwinkels, `lueckeMax`, `romRel` Umfang relativ zum Median der bisher gezählten).

- **Scharfschaltung nach Zeit ist ungeeignet**: MyDeadlift-Videos beginnen in der Ausgangsstellung,
  `tArm` 0,5 s verliert 98 von 103 Videos.
- **Feste Mindestdauer ist gefährlich**: `dmin` 0,5 s wird auf MyDeadlift/Ermüdung gewählt (es kostet
  dort nichts), löscht aber im Prüffall «schnell» 24 von 144 schnellen Wiederholungen
  (Kettlebell-Schwung 0,36–0,44 s). Prüffall belegt das; verworfen.
- **`sprungMax` 90°** entfernt die MediaPipe-Doppelzählung (`94582cc8…`) und den zufälligen Treffer
  (`6dde140d…`) — ehrlicher, gleiche Quote 103 — verliert aber in der synthetischen Prüfung 37 richtige
  Wiederholungen. Nicht empfohlen.
- **`romRel` (bewegungsabhängig) wirkt und kostet nichts**:

  | | App | romRel 0,5 | romRel 0,6 |
  |---|---|---|---|
  | synth. Prüfung (unterstützt): Sätze exakt / richtige Wdh. / Fehlzählungen | 118/148 · 1098 · 21 | 125/148 · 1098 · 7 | 126/148 · 1088 · 6 |
  | eigene Fälle Teilwiederholung: exakt / Fehlzählungen | 5/18 · 26 | 7/18 · 12 | 16/18 · 3 |
  | eigene Fälle schnell: exakt / richtige Wdh. | 16/18 · 144 | 18/18 · 144 | 18/18 · 144 |
  | Mehrfach-Prüfsatz: Teilwdh. gezählt (real verändert) / Fehlzählungen synth. | 10 / 62 | 3 / 33 | 2 / 25 |
  | MyDeadlift, Ermüdung | unverändert | unverändert | unverändert |

  0,5 verliert keine richtige Wiederholung; 0,6 entfernt mehr Teilwiederholungen, verliert aber 10
  richtige (synthetisch). Die erste Wiederholung eines Satzes kann `romRel` nicht schützen
  (kausal: Median der *bisher* gezählten); Negativfälle ohne Satz bleiben daher unverändert.
- Zeitlicher gegen bewegungsabhängiger Automat: zeitliche Regeln treffen schnelle gültige
  Wiederholungen und kurze Clips; bewegungsabhängige Regeln (Umfang relativ, Spurgüte) nicht.

## 6. Mehrfach-Prüfsatz (R13.20-V), Entwicklung + Kalibrierung

`npm run motion:varianten -- mehrfach`; Grundlinie `docs/r13/mehrfach/kydon-aktuell.json`;
Zusammenfassung `docs/r13/r13-20k-mehrfach.json`.

| Variante | real: Sätze exakt | real: Trefferquote Wdh. | real verändert: exakt · Teilwdh. gezählt | synthetisch: exakt · Fehlzählungen · Trefferquote | Negative: real mit Zählung · Rate verändert · Rate synth. | Hash-Abweichungen |
|---|---|---|---|---|---|---|
| k-fest | 0,663 | 0,886 | 0,702 · 10 | 0,678 · 62 · 0,968 | 33/311 · 0,065 · 0,161 | 0 |
| k-seite-stabil | 0,663 | 0,886 | 0,703 · 10 | 0,678 · 62 · 0,968 | 33/311 · 0,065 · 0,161 | 0 |
| k-seite-gewichtet | 0,633 | 0,879 | 0,696 · 11 | 0,683 · 63 · 0,97 | 26/311 · 0,053 · 0,161 | 0 |
| k-seite-plausibel | 0,663 | 0,888 | 0,706 · 10 | 0,678 · 61 · 0,963 | 31/311 · 0,065 · 0,161 | 0 |
| k-schutz-romrel04 | 0,663 | 0,886 | 0,704 · 9 | 0,706 · 52 · 0,968 | 33/311 · 0,065 · 0,161 | 0 |
| k-schutz-romrel05 | 0,663 | 0,886 | 0,712 · 3 | 0,739 · 33 · 0,968 | 33/311 · 0,065 · 0,161 | 0 |
| k-schutz-romrel06 | 0,663 | 0,886 | 0,713 · 2 | 0,761 · 25 · 0,968 | 33/311 · 0,065 · 0,161 | 0 |
| k-schutz-sprung90 | 0,663 | 0,886 | 0,702 · 10 | 0,672 · 62 · 0,967 | 33/311 · 0,065 · 0,161 | 0 |
| k-grenze-komb | 0,663 | 0,886 | 0,702 · 10 | 0,678 · 62 · 0,968 | 33/311 · 0,065 · 0,161 | 0 |
| k-vorschlag | 0,663 | 0,886 | 0,712 · 3 | 0,739 · 33 · 0,968 | 33/311 · 0,065 · 0,161 | 0 |

- `k-fest` ist mit der App identisch (2297/2297 Fälle).
- **`romRel` 0,5** senkt die gezählten Teilwiederholungen in real veränderten Sätzen von 10 auf 3 und
  die synthetischen Fehlzählungen von 62 auf 33, ohne Trefferquote zu verlieren (real 0,886,
  synthetisch 0,968 unverändert). Das deckt V-Befund 2 (Teilwiederholungen über 35° werden gezählt)
  zum größten Teil ab.
- Die Negativrate (real 0,106 = 33/311, Ziel < 1 %) ändert **keine** Variante außer `gewichtet`
  (26/311) bzw. `plausibel` (31/311): Negativfälle sind einzelne Bewegungen ohne vorherigen Satz, die
  ein relativer Schutz nicht erreicht. V-Befund 3 (Beinheben, Seitausfallschritt unter
  Hinge-/Kniebeugeregeln) braucht unterscheidende Merkmale, keine Schwelle; V-Befund 4 (Ansicht von
  vorn zählt 0 ohne Grund) liegt in der Ansichtserkennung, nicht in den Varianten — beide offen.
- `k-grenze-komb` ändert hier nichts (im Prüfsatz gibt es kein Kreuzheben vom Boden).
- Die Real-Exaktquote 0,663 liegt weit unter dem Ziel 0,95; Hauptursache sind übersehene
  Wiederholungen (Unterzählung 0,337), vor allem bei aufrechten Goblet-Kniebeugen (`kneeAndHip`, §4).

## 7. Übernahmevorschläge (Punkt 1 in R13.22-T umgesetzt; Rest nicht umgesetzt)

> **Stand R13.22-T:** Vorschlag 1 (`romRel` 0,5) ist im Produktcode, siehe [r13-22-teilwiederholung.md](r13-22-teilwiederholung.md).

1. **Fehlzählschutz `romRel` 0,5** (belegt: keine richtige Wiederholung verloren auf synthetischer
   Prüfung, eigenen Fällen, Ermüdung, MyDeadlift und Mehrfach-Prüfsatz; Fehlzählungen in Sätzen −67 %
   synthetisch). Ort: `settleReps`/`stepReps` in `src/domain/repCounter.ts`, Skizze:

   ```ts
   // nach der Bewertung eines Zyklus, vor dem Zählen (kausal)
   const ROM_REL_MIN = 0.5
   const roms = state.reps.map((r) => r.romDeg)
   if (roms.length && cycle.romDeg < ROM_REL_MIN * median(roms)) return skip(cycle, 'partialRep')
   ```

   Im Mehrfach-Prüfsatz: Teilwiederholungen 10 → 3, synthetische Fehlzählungen 62 → 33,
   Trefferquote unverändert. Folgen: neuer Verwerfungsgrund (`partialRep`, 8 Sprachen), Prüffälle in `tests/motion`.
2. **Kreuzheben `hipDominant` als Kombination 2 aus 3** (Verhältnis ≤ 0,85; Hüfte über Knie ≥ 0,2
   Rumpflängen; Rumpf ≤ 50° am Start): LOSO RT 125/131 statt 120, MP 107 statt 103, keine zusätzliche
   Zählung auf Prüf-Negativen. **Nicht signifikant** (5 Personen) → erst nach R13-Q und mehr Personen.
   Skizze in `src/domain/motionModels/models.ts`: `requires` um `x_hueftUeberKnieStart`/`trunk`
   (take `start`) ergänzen, `assessCycle` mit «mindestens 2 von 3» für eine Merkmalsgruppe.
3. **Nicht übernehmen:** pauschale Lockerung `hipDominant` 0,95 und `kneeAndHip` 0,7 (mehr fremde
   Zählungen), feste Mindestdauer, zeitliche Scharfschaltung, `sprungMax`, logistische Klassifikation,
   alle Seitenvarianten (kein Gewinn auf realen Daten).

## 8. Grenzen

5 MyDeadlift-Personen, je 1 Wiederholung je Video: Unterschiede unter etwa 5 Prozentpunkten sind
nicht nachweisbar; jede Aussage je Person beruht auf 11–44 Videos. Ermüdungsdaten sind Marker,
projiziert (keine Erkennungsfehler). Synthetische Fälle prüfen Mechanik, nicht reale Häufigkeiten.
Die eigenen Seitenwechsel-Fälle sind eine konstruierte Fehlerform.
