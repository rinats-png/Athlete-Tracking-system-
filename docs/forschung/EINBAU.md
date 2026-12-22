# Einbau der Vergleiche: Protokollabgleich App gegen Quelle

Stand 22.12.2026. Gehört zu `src/data/referenceBase/forschung.generated.ts`. Je Kandidat: was die Quelle misst, was die
App misst, und ob daraus ein Vergleich wird: **eingebaut**, **mit Auflage eingebaut** oder **nicht eingebaut**.
[EINBAULISTE.md](EINBAULISTE.md) ist unabhängig davon entstanden; bei Uneinigkeit wird nicht eingebaut.

## Regeln

- Nur mit zwei Lesungen, die Zelle für Zelle gleich sind, freier Lizenz (CC BY, CC0, gemeinfrei) und passendem Protokoll.
- Beide Lesungen stammen von einer KI. **Eine menschliche Fachprüfung gibt es nicht**; so steht es am Vergleich.
  Der Prüfstatus im Bestand ist überall `zweitgelesen_mit_auflage`, `leser: ki`.
- Die Zahlen übernimmt `scripts/buildReferenceBaseForschung.mjs` aus Dossiertabelle (Erstlesung) **und** Zweitlesung.
  Weicht eine Zelle ab, bricht es ab. `npm run check:refquellen` und `tests/referenzeinbau.spec.ts` prüfen den Bestand
  noch einmal gegen beide Dateien. Nichts ist von Hand übertragen, ergänzt oder geglättet.
- Gesperrte Zellen fehlen. Liegt eine zwischen zwei gültigen Perzentilen, nennt die App dort nur den Bereich.
- Was die Quelle verlangt (Verfahren, Niveau, Alter, Geschlecht, Vorgaben), ist Pflichtbedingung. Fehlt die Angabe oder
  weicht sie ab, erscheint kein Vergleich, sondern der Grund. Dasselbe gilt für eine vermerkte Abweichung vom Protokoll.

**Bindung** (`src/data/referencesBase.ts`):

| Bindung | Zeigt | Wann |
|---|---|---|
| Stufe | Perzentil und Stufe | Protokoll und Gruppe passen |
| Orientierung | Perzentil mit Hinweis, keine Stufe | eine Abweichung ist bekannt oder nicht ausgeschlossen |
| Mittelwert | Abstand zum Gruppenmittel in Prozent | Quelle nennt nur Mittelwert ± SD; ein gerechnetes Perzentil wäre keine Angabe der Quelle |

## Eingebaut

### Kniebeuge, Bankdrücken, Kreuzheben: Kraftdreikampf (mit Auflage eingebaut, Stufe)

van den Hoek et al. 2024, 10.1016/j.jsams.2024.07.005, CC BY 4.0, Table 3 (Frauen) und Table 4 (Männer).
Erstlesung C03 §4.1, Zweitlesung `hoek2024.json`, blinde Lesung `blindlesung/`: 18 Zeilen, 162 Werte gleich, 159 übernommen.

| Punkt | Quelle | App | Urteil |
|---|---|---|---|
| Verfahren | schwerster gültiger Wettkampfversuch | `direct_1rm` oder geschätztes 1RM | nur `direct_1rm` **und** `reps = 1`; die App speichert ohne Auswahl «direkt», deshalb beide Bedingungen |
| Versuche | drei je Übung, bester gültiger zählt | drei bis fünf Einzelversuche, bester zählt | passt |
| Einheit | Last ÷ Körpergewicht am Wettkampftag | `relative_strength_bw`, gleiche Rechnung | passt; ohne Körpergewicht kein Wert |
| Ausrüstung | ohne unterstützende Ausrüstung | nicht erfasst | im Gruppennamen genannt |
| Kreuzheben | Sumo und konventionell gemischt | konventionell | Hinweis am Vergleich |
| Alter | 12–17, 18–35, 36–59, 60–79, 80+ | Alter am Messtag | 18–79. 80+ gesperrt; 12–17 nennt die Einbauliste nicht, deshalb draussen |
| Gruppe | 15 dopingkontrollierte Verbände, 1968–2022 | Hauptsportart Kraftdreikampf, Niveau Wettkampf oder Spitze | Pflichtbedingung; nicht für Trainierende allgemein |
| n | Einträge, nicht Personen; Kopfzahlen vertauscht | – | kein n am Vergleich |

Drei Zellen fehlen, weil der Wert in der Quelle ausserhalb seines eigenen Vertrauensbereichs liegt: Männer Bankdrücken 36–59 P20,
Männer Kreuzheben 18–35 P30 und P70. `entscheide.md` hält dort den Vertrauensbereich für den Fehler; belegt ist das nicht. Zwischen den
Nachbarwerten nennt die App nur den Bereich.

Nicht übernommen: alle Konfidenzgrenzen, Ergänzung S1–S3 (gesperrt), Gewichtsklassen (Table 5 und 6 nennen kein
Alter), eigene Auswertung von OpenPowerlifting (Regel bei gleichem Total offen, verschiebt 49 Werte).

### VO2max gemessen, Laufband: Norwegen (mit Auflage eingebaut, Mittelwert)

Loe et al. 2013 (HUNT3), 10.1371/journal.pone.0064319 mit Korrektur 2013, CC BY 4.0, Table 2. Erstlesung C01 §4.1, Zweitlesung
`ausdauer.json`, blinde Lesung `hunt3_vo2max.csv`: 12 Zeilen, Mittel, SD und n in allen drei Lesungen gleich (die Zuordnung, die im
Vergleich der blinden Lesung offen blieb, macht das Übernahmeskript für jede verwendete Zelle).

| Punkt | Quelle | App | Urteil |
|---|---|---|---|
| Verfahren | Laufband, Stufen bis zur Ausbelastung, Atemgase | Laufband oder Fahrrad, wird gefragt | nur bei Angabe «Laufband» |
| Ausbelastung | Kriterien angegeben | nicht erfasst | Hinweis am Vergleich |
| Versuche, Einheit | einer; ml/kg/min | einer; ml/kg/min | passt |
| Statistik | Mittelwert ± SD | – | nur Abstand zum Mittel, kein gerechnetes Perzentil |
| Alter | 20–29 bis 60–69, 70+ | – | wie Quelle; 70+ endet bei 90 (Altersspanne der Stichprobe) |
| Gruppe, n | gesunde Erwachsene; n je Zelle | Bevölkerung | n je Zelle, nie «3816» |

### VO2max gemessen, Fahrrad: Niederlande, 55–75 Jahre (mit Auflage eingebaut, Orientierung)

Houtkamp et al. 2026 (AMCOHF), 10.1007/s00421-025-05978-w, CC BY 4.0, Table 2. Erstlesung C01 §4.3, Zweitlesung `ausdauer.json`,
blinde Lesung `amcohf_cpet.csv`: 8 Zeilen, 54 Werte gleich. Gesperrt und ausgelassen: Frauen 60–64 P75, Männer 70–75 P97.
Nur bei Angabe «Fahrrad». Orientierung statt Stufe, weil die Perzentile Modellwerte bei mittlerer Grösse und Masse sind.

**Abweichung von der Einbauliste:** Sie nennt für das Fahrrad auch LowLands (10.1007/s00421-021-04596-6, 10–59 Jahre) und Fussballprofis
(10.5114/biolsport.2025.144406). Beide fehlen: LowLands gibt nur Gleichungen her, zwei Grenzkurven sind gesperrt, eine aus der
Gleichung gerechnete Zahl wäre keine gelesene Zelle; bei den Profis ist die Übertragung auf andere Fussballer nicht belegt.
Wer unter 55 auf dem Fahrrad misst, bekommt deshalb keinen Vergleich.

### Yo-Yo IR1 (mit Auflage eingebaut, Mittelwert)

Schmitz et al. 2018, 10.3389/fphys.2018.00870, CC BY 4.0, Abbildung 2. Erstlesung C01 §4.4, Zweitlesung `ausdauer.json`, blinde
Lesung `schmitz_yoyoir1.csv` (dort zusätzlich gegen die Forestplots der Zusatzdatei): Mittel, SD, n und Studienzahl der acht
verwendeten Zeilen gleich.

| Punkt | Quelle | App | Urteil |
|---|---|---|---|
| Ablauf | Yo-Yo Intermittent Recovery Level 1 | derselbe Test, Original-Audio, 2×20 m + 5 m, zweites Verfehlen beendet | passt; Protokolltreue je Einzelstudie nicht prüfbar |
| Kennzahl, Einheit | Gesamtstrecke, m | Gesamtstrecke, m | passt |
| Versuche | bei Verlaufsstudien der beste Wert | einer | Auflage: Mittel eher hoch, kein Rang |
| Statistik | gewichtetes Mittel ± SD; Perzentile nur gezeichnet | – | nur Abstand zum Mittel |
| Alter | ab 16, keine obere Grenze | 16–39 | obere Grenze ist eine Annahme von KYDON, am Eintrag vermerkt |
| Niveau | Top-Elite international, Elite Profi, Sub-Elite national, Amateur regional | Spitzenniveau / Wettkampf | Profi und international → «Elite»; national und regional → «Wettkampf», beide Gruppen getrennt genannt |

Eingebaut: Fussball Männer (vier Niveaus), Fussball Frauen Sub-/Elite, Basketball Männer Elite, Basketball Frauen Sub-/Elite,
Handball Männer Elite. Nicht eingebaut: Zeilen mit weniger als drei Studien oder 30 Personen; Rugby (mit Gaelic Football und
Siebenerrugby vermischt); Futsal, Schiedsrichter und Freizeitgruppen (keine Entsprechung bei Sportart oder Niveau); Basketball und
Handball Männer Sub-Elite, weil die regionalen Werte fehlen oder nur aus einer Studie stammen und «Wettkampf» in KYDON beides umfasst.

### Counter Movement Jump, Kontaktmatte: Erwachsene (mit Auflage eingebaut, Mittelwert)

Koivunen et al. 2026, 10.1111/sms.70322, CC BY 4.0, Table 1 und 2. Erstlesung C06 §4.1, Zweitlesung `sprung-mobilitaet.json`; eine
blinde dritte Lesung gibt es nicht. 13 Zeilen, Mittel, SD und n gleich.

| Punkt | Quelle | App | Urteil |
|---|---|---|---|
| Ausführung | Hände an den Hüften | Hände an den Hüften | passt |
| Verfahren | Kontaktmatte, Höhe aus Flugzeit | fünf Verfahren, wird gefragt | nur bei Angabe «Kontaktmatte» |
| Versuche | 3 bis 6, bester | 3, bester | passt |
| Statistik | Mittelwert (SD), keine Perzentile | – | nur Abstand zum Mittel |
| Alter | 5-Jahres-Gruppen 6–75 | – | Männer 21–50, Frauen 21–55 |
| Gruppe | Messveranstaltungen, Kohorten, Trainingsstudien | Bevölkerung | Hinweis «keine Zufallsauswahl» am Vergleich |

Weggelassen: bis 20 Jahre (fast nur Fussball und Floorball), Zeilen unter 30 Personen, Frauen 61–65 (steht allein zwischen zwei
solchen Zeilen).

### Counter Movement Jump, optisch: Nachwuchs 12–15 Jahre (mit Auflage eingebaut, Orientierung)

Lesinski et al. 2020, 10.1371/journal.pone.0237423, CC BY 4.0, Table 3. Erstlesung C06 §4.2, Zweitlesung `sprung-mobilitaet.json`,
blinde Lesung `lesinski_cmj.csv`: gleich.

| Punkt | Quelle | App | Urteil |
|---|---|---|---|
| Ausführung, Versuche | Hände an den Hüften, 3 Versuche, bester | ebenso | passt |
| Verfahren | Optojump | wird gefragt | nur bei Angabe «optisches System» |
| Alter | 12, 13, 14, 15 Jahre einzeln | – | wie Quelle |
| Gruppe | Eliteschulen des Sports, ab 10 h Training pro Woche, 18 Sportarten | Leistungsniveau | nur Wettkampf- und Spitzenniveau, ohne Bindung an eine Sportart |

Die blinde Lesung hat die veröffentlichten Rohdaten nachgerechnet und bei drei Gruppen Abweichungen gefunden. Die
betroffenen Marken fehlen: Jungen 13 P50, P60, P80; Mädchen 12 P40, P50, P60; Mädchen 13 P20. Orientierung statt Stufe, weil
Sportarten gemischt sind und die Reife nicht erfasst wird.

**Abweichung von der Einbauliste:** Sie bindet alle Marken; die sieben betroffenen sind hier ausgelassen.

### Standweitsprung: Kinder und Jugendliche in Deutschland (mit Auflage eingebaut, Orientierung)

Niessner et al. 2020 (MoMo), 10.3389/fpubh.2020.00458, CC BY 4.0, Supplement Tab. 5. Erstlesung C11 §4.1, Zweitlesung `jugend.json`,
blinde Lesung `momo_standweitsprung.csv`: 26 verwendete Zeilen, 234 Werte in allen drei Lesungen gleich.

| Punkt | Quelle | App | Urteil |
|---|---|---|---|
| Ausführung | beidbeinig; Armschwung nicht genannt | beidbeinig, Armschwung erlaubt | offen, Hinweis am Vergleich |
| Messpunkt | nicht genannt | hinterste Ferse | offen, Hinweis am Vergleich |
| Versuche | 2, bester | 3, bester | App-Wert eher höher; nur Orientierung |
| Einheit | cm | m | Komma verschoben, sonst unverändert |
| Alter | exakte Alter in halben Jahren, 4 bis 17 | vollendete Jahre | Zeile der Jahresmitte (10 Jahre → 10,5); 17 fehlt, weil 17,5 fehlt |
| Gruppe, n | gewichtete Bevölkerungsstichprobe; n je Alter nicht angegeben | Bevölkerung | passt; n bleibt leer |

Erwachsene bekommen keinen Vergleich: dafür liegt keine freigegebene Quelle vor.

### Standweitsprung: Handball-Nachwuchs in Tunesien (mit Auflage eingebaut, Orientierung)

Krichen et al. 2026, 10.3390/jfmk11030250, CC BY 4.0, Table 5. Erstlesung C06 §4.3, Zweitlesung `sprung-mobilitaet.json`; die dritte
Lesung in `sportarten.json` kannte die Dossiers und zählt nicht als blind. 6 Zeilen, 42 Werte und n gleich.

| Punkt | Quelle | App | Urteil |
|---|---|---|---|
| Ausführung, Messpunkt | Armschwung erlaubt, hintere Ferse, Massband | ebenso | passt |
| Versuche, Einheit | 3, weitester; m | 3, bester; m | passt |
| Alter | U11, U13, U15 | – | 9–10, 11–12, 13–14; so gelesen, am Eintrag vermerkt |
| Gruppe | Vereine und regionale Zentren, ab 2 Jahren und 6 h Training pro Woche | Sportart Handball, Niveau Trainiert bis Wettkampf | passt |

Orientierung statt Stufe: 40 bis 91 Personen je Gruppe, ein Land, Reife nicht erfasst.

**Nicht eingebaut:** Standweitsprung Galicien (Iglesias-Soler et al. 2021). Für dieselbe Altersgruppe stünden sonst zwei
Bevölkerungen mit verschiedenen Rängen nebeneinander; die deutsche Stichprobe ist gewichtet, die spanische nicht zufällig.

## Bestehende Vergleiche berichtigt

### Auswahl: Abweichung und fehlende Angabe

Zwei Fehler in `referenceSelection.ts`, beim Einbau der VO2max gefunden und behoben:

- Ein vermerkter Abbruch oder eine Protokollabweichung schloss den Vergleich nur aus, wenn die Norm eine Protokollfassung verlangt.
  Jetzt gilt das auch, wenn sie ein Messverfahren verlangt.
- Fehlte nur Geschlecht oder Alter, nannte die App als Grund ein anderes Verfahren oder eine zurückgezogene Norm. Jetzt nennt sie die
  fehlende Angabe.

### Special Judo Fitness Test: Altersgrenze 21

Sterkowicz-Przybycień et al. 2019, 10.3390/sports7080194: Junioren bis 21, Senioren über 21. Die App stufte 21-Jährige bei den
Senioren ein. Seit Stand 2026-12-22T14:00: Senioren ab 22, Junioren unverändert bis 20, **mit 21 kein Vergleich** und der Grund
«Altersklasse nicht geklärt», bis der Nutzer entscheidet ([entscheide.md](zweitlesung/entscheide.md)). Die bisherige Fassung liegt im
Archiv, eine gespeicherte Einordnung bleibt nachrechenbar.

Die untere Grenze 18 der Junioren steht nicht in der Quelle; sie ist eine **Annahme der App** und unverändert.
