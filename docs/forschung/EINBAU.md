# Einbau der Vergleiche: Protokollabgleich App gegen Quelle

Stand 22.12.2026. Gehört zu `src/data/referenceBase/forschung.generated.ts`. Je Kandidat: was die Quelle misst, was die
App misst, und ob daraus ein Vergleich wird: **eingebaut**, **mit Auflage eingebaut** oder **nicht eingebaut**.
[EINBAULISTE.md](EINBAULISTE.md) ist unabhängig davon entstanden; bei Uneinigkeit wird nicht eingebaut.

## Regeln

- Nur mit zwei Lesungen, die Zelle für Zelle gleich sind, freier Lizenz (CC BY, CC0, gemeinfrei) und passendem Protokoll.
- Beide Lesungen stammen von einer KI. **Eine menschliche Fachprüfung gibt es nicht**; so steht es am Vergleich.
  Der Prüfstatus im Bestand ist überall `zweitgelesen_mit_auflage`, `leser: ki`.
- Die Zahlen übernimmt `scripts/buildReferenceBaseForschung.mjs` aus der Erstlesung (Dossier oder `welle2/`) **und** einer zweiten Lesung.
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

> **Seit 22.12.2026, Stand T23:30, geht die [Regel der Gruppengrössen](GRUPPENGROESSEN.md) vor.** Was unten «Stufe» oder «Orientierung» heisst, beschreibt die
> fachliche Eignung. Was davon erscheint, begrenzt zusätzlich die belegte Personenzahl. Ohne Vergleich sind dadurch van den Hoek 2024, SJFT, MoMo, Beep-Test, Fran,
> Grace und Yo-Yo IR1; kein Test trägt mehr eine Stufe.

### Kniebeuge, Bankdrücken, Kreuzheben: Kraftdreikampf (Werte in der Basis, ohne Vergleich)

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
Alter), die erste eigene Auswertung von OpenPowerlifting (Regel bei gleichem Total offen, verschiebt 49 Werte). Die neue Auswertung steht im
nächsten Abschnitt.

### Kniebeuge, Bankdrücken, Kreuzheben: Wettkampffeld aus OpenPowerlifting (nur Orientierung)

Eigene Auswertung eines gemeinfreien Datenbestands, Stand 19.12.2026, keine Veröffentlichung. Rechenweg und Gegenprüfung: [referenzdb](referenzdb/README.md).
Übernahme: `scripts/buildOpenpowerlifting.mjs`; `npm run check:refquellen` vergleicht. Von einer KI doppelt gerechnet, keine menschliche Fachprüfung.

| Punkt | Regel in der App |
|---|---|
| Gruppe | nur Wettkampffeld, nie die Allgemeinheit und nie eine Stufe; Sportart Kraftdreikampf im Profil |
| Pflichtangaben an der Messung | Wettkampf (Dreikampf oder nur diese Übung), Raw, dopinggeprüft oder nicht so vermerkt; ein Versuch, eine Wiederholung. Fehlt eine Angabe, gibt es keinen Vergleich |
| Gewichtsklasse | nach dem Körpergewicht an der Messung, nicht nach dem Namen der Klasse im Profil |
| Alter | Alter am Messtag, 20–79 in Jahrzehnten; die Quelle nennt das Alter am Wettkampftag |
| Stützstellen | nach Personenzahl: ab 400 P5 bis P95, ab 200 P10 bis P90, ab 120 das Viertel «innerhalb des Wettkampffelds», ab 50 Median mit 95-%-Bereich, ab 30 kleine Stichprobe |
| Hinweis | Wettkampffeld, Personen je mit jüngstem Wettkampf, Anteil Starts ohne Alter, eigene Auswertung |

**400 der 801 freigegebenen Gruppen stehen in der App.** Jede Personengruppe liegt zweimal vor, als Last und als Last je Körpergewicht. In der
Gewichtsklasse gilt die Last in kg; über alle Klassen zusammen gilt nur die Last je Körpergewicht, weil kg dort ohne Klasse nichts aussagen. Die andere
Hälfte wäre ein zweites Perzentil über dieselben Personen. Sie bleibt in der Auswertung.

**Ersatz für van den Hoek 2024.** Beide beruhen auf denselben Rohdaten, aber van den Hoek zählt Wettkampfeinträge und damit Personen mehrfach. Je Messung erscheint
genau ein Vergleich: die Gewichtsklasse, sonst alle Klassen zusammen (`oncePerDataset` in `referenceSelection.ts`).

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

### Yo-Yo IR1 (Werte in der Basis, ohne Vergleich)

Schmitz et al. 2018, 10.3389/fphys.2018.00870, CC BY 4.0, Abbildung 2. Erstlesung C01 §4.4, Zweitlesung `ausdauer.json`, blinde
Lesung `schmitz_yoyoir1.csv` (dort zusätzlich gegen die Forestplots der Zusatzdatei): Mittel, SD, n und Studienzahl der acht
verwendeten Zeilen gleich.

| Punkt | Quelle | App | Urteil |
|---|---|---|---|
| Ablauf | Yo-Yo Intermittent Recovery Level 1 | derselbe Test, Original-Audio, 2×20 m + 5 m, zweites Verfehlen beendet | passt; Protokolltreue je Einzelstudie nicht prüfbar |
| Kennzahl, Einheit | Gesamtstrecke, m | Gesamtstrecke, m | passt |
| Versuche | bei Verlaufsstudien der beste Wert | einer | Auflage: Mittel eher hoch, kein Rang |
| Statistik | gewichtetes Mittel ± SD; Perzentile nur gezeichnet | – | kein Vergleich: Personen je Gruppe nicht belegt (GRUPPENGROESSEN.md) |
| Alter | ab 16, keine obere Grenze | 16–39 | obere Grenze ist eine Annahme von KYDON, am Eintrag vermerkt |
| Niveau | Top-Elite international, Elite Profi, Sub-Elite national, Amateur regional | Spitzenniveau / Wettkampf | Profi und international → «Elite»; national und regional → «Wettkampf», beide Gruppen getrennt genannt |

Werte in der Basis, gesperrt: Fussball Männer (vier Niveaus), Fussball Frauen Sub-/Elite, Basketball Männer Elite, Basketball Frauen Sub-/Elite,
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

### Gruppe C und Welle 2: weitere Tests (Stand 2026-12-22T22:00)

Alle Quellen CC BY 4.0. Erstlesung ist die Dossiertabelle oder `welle2/`, dazu eine zweite, unabhängige Lesung (`blindlesung/`), bei vier
Quellen eine dritte (`zweitlesung/`). Jede übernommene Zelle ist in allen vorhandenen Lesungen gleich, sonst bricht das Skript ab.

| Test | Quelle, Gruppe | Was fehlte | Wie gelöst | Bindung |
|---|---|---|---|---|
| Beep-Test | Iglesias-Soler 2021 (DAFIS), Galicien, 10–18 J. | Quelle zählt volle Stufen, Perzentile sind geglättet | Messwert auf die volle Stufe abgerundet; Mädchen 18 J. ohne P5 | Orientierung |
| Medizinballwurf sitzend | Ramos 2021, Basketball, Jungen 13–15 J. | Ballgewicht; 2 statt 3 Versuche | Vorgabe `ballKg = 2`; 16 J. (27 Personen) fehlt | Orientierung |
| Standweitsprung | Nowak 2024, Fussballakademie, Jungen 12–16 J. | Messpunkt offen, 2 statt 3 Versuche, cm | Hinweis; cm in m | Orientierung |
| Fran, Grace | Mangine 2018, CrossFit-Profile | selbst gemeldet; Frauenlast bei Fran 24,5 statt 30 kg | Vorgabe «Last wie vorgeschrieben»; nur Gruppenmittel; Fran nur Männer; Alter ab 35 bis 59 angenommen; Klimmzugart offen, steht im Hinweis | Mittelwert |
| Klimmzüge | Aandstad 2021, Musterung Norwegen, 17–21 J. | Griff offen | Vorgabe Obergriff; Balken statt Stange im Hinweis; Frauen erst ab P90 | Orientierung |
| Sprungreichhöhe | Kjær 2016, Norwegen, ab 30 J. | Stand oder Anlauf offen | Vorgabe «aus dem Stand»; nur Quartile, dazwischen der Bereich 25–75 statt eines Perzentils | Orientierung |
| Modifizierter Liegestütz | Kjær 2016, Norwegen | Form und Zeit offen | Vorgabe 40 s gestreckt oder 40 s auf den Knien, getrennte Gruppen; Klassen unter 30 Personen fehlen; zwischen den Quartilen nur der Bereich 25–75 | Orientierung |
| Squat Jump | Jiménez-Reyes 2018, Handball Elite, Fussball halbprofessionell, Männer | Haltezeit offen | Vorgabe 2 s, optisches Verfahren; Meter in cm (Spalte der Quelle falsch beschriftet) | Mittelwert |
| 1000 m Lauf | Li 2023 (Schüler 13–18 J.), Yin 2025 (Studenten 18–24 J.), China, männlich | Einordnung mit 18 Jahren | mit 18 gilt nur die Gruppe der Studenten; Schüler bis 17 (Annahme der App). Mittelalter der Studenten 19,4 Jahre im Hinweis | **Gesperrt** (`datenzweifel`): mögliche Schreibfehler in den Zeiten, [GRUPPENGROESSEN.md](GRUPPENGROESSEN.md) |
| Rudern 2000 m | Podstawski 2022 (Zeit, Verein, 15–18 J.), Suszter 2026 (Watt, Elite, Männer) | Einheit Dezimalminuten, Dämpfer und Vorermüdung offen | in Sekunden umgerechnet; Verfahren Ergometer-Anzeige; Niveau verlangt; ab 19 bis 39 angenommen | Mittelwert |
| Schwimmen 50, 100, 400 m Freistil, 100 m Rücken, Brust, Schmetterling | Born 2022, Europa, 10–26 J. | Bahnlänge; Wettkampf oder Test | Vorgaben 25-m-Bahn und Wettkampfzeit; nur Querschnitt; Quelle nutzt Jahresbestzeiten | **Gesperrt**, bis der Betreiber über die Rechte an der Ergebnisdatenbank entschieden hat (`rechte_offen` in `referencesBase.ts`); danach Orientierung |
| Unterarmstütz | Tremblay 2018 (CAPL), Kanada, 8–12 J. | Abbruchregel | Vorgabe «eine Korrektur erlaubt» | Orientierung |
| Wingate 30 s | Nikolaidis 2018, Fussball, Griechenland, Männer | Bremslast | Vorgabe 7,5 %; Bremsart im Hinweis, die App fragt sie nicht ab; 21 J. (28 Personen) fehlt; 22 bis 39 laut Zusammenfassung und Schluss der Quelle | Orientierung |
| Griffkraft stehend, Arm gestreckt | Pratt 2021 (GenoFit), Irland, 18–79 J. | Haltung; Kennzahl | eigene Haltung «Stehend, Arm gestreckt»; neue Kennzahl «Mittel beider Hände» | Orientierung |

Schwimmen gilt für die vier Beckendisziplinen, nicht für Freiwasser oder Triathlon. Ob die Quelle das Alter nach Jahrgang zählt, nennt sie nicht (Hinweis am Vergleich).
Die Angaben sind freiwillig; ohne sie erscheint kein Vergleich, sondern der Grund. Was die App nicht abfragt (Bremsart, Dämpfer, Klimmzugart bei Fran),
steht nur als Hinweis am Vergleich.
«Orientierung» heisst: Perzentil mit Hinweis, keine Stufe, kein Profil.

### Griffkraft: jede Quelle nur für die eigene Haltung und das eigene Alter (Stand 2026-12-22T22:00)

| Haltung | Quelle | Alter | Bindung |
|---|---|---|---|
| sitzend | Dodds 2014 | genau 5, 10, 15 Jahre | Orientierung |
| sitzend | Tomkinson 2025 | ab 20 Jahren | Orientierung |
| stehend, Arm gestreckt | Pratt 2021 (GenoFit) | 18–79 Jahre | Orientierung |
| stehend, Ellbogen gebeugt (Haltung der Anleitung) | keine | – | nur Eigenvergleich |
| ohne Angabe | keine | – | nur Eigenvergleich |

Dodds nennt die Perzentile «for the exact ages shown»; ±2,5 Jahre steht dort nur bei der Fallzahl. Bis Stand 21:00 legte die App die Werte über ±2 Jahre,
ein Geburtstag konnte die Einordnung dadurch stark verschieben. Zwischenwerte werden nicht gerechnet. Es zählt das vollendete Lebensjahr:
kurz vor dem nächsten Geburtstag fällt der Vergleich deutlich zu günstig aus. Bei gleichmässigem Zuwachs zwischen den Stützstellen (Annahme der
Nachprüfung) rückt ein Junge vom Median mit 5 Jahren auf etwa P87, mit 10 auf P70, mit 15 auf P64. Deshalb gibt es keine Stufe, nur Orientierung.
Mit 15 Jahren hat laut Table 1 keine der Studien gemessen; der Wert ist aus der Kurve der Quelle geschätzt. Beides steht im Hinweis. Der Vergleich zum Fechten ist seit 20:00 zurückgezogen.
Frühere Fassungen liegen im Archiv.

### Bewegungsdaten: Sportstudierende, Taekwondo, Jiu-Jitsu (Stand 2026-12-22T23:30, nur Orientierung oder Gruppenmittel)

Quellen: `referenzdb/werte/bw-*.json`, blind nachgerechnet in `blindlesung/bewegung.csv`. Alle drei Arbeiten stehen unter CC BY 4.0.
Beide Lesungen stammen von KI, eine Fachprüfung fehlt.

| Test | Gruppe | Personen | Was erscheint |
|---|---|---|---|
| `countermovement_jump` | Sportstudierende Valencia, Männer 18–24, Kontaktmatte | 123 | gesperrt, Zweifel an der Datei (unten) |
| `squat_jump` | dieselben, 4 s in der Hocke (neue Ausführung), Kontaktmatte | 123 | gesperrt, Zweifel an der Datei (unten) |
| `t_test_agility` | Taekwondo Iran, Männer 18–35, regional, Handstoppuhr | 33 | Median, als kleine Stichprobe gekennzeichnet |
| `standing_broad_jump` | Jiu-Jitsu Polen, Männer 21–31, Wettkämpfer | 44 | Mittel, als kleine Stichprobe gekennzeichnet |
| `bench_press_1rm` | dieselben, direktes 1RM | 44 | Mittel, als kleine Stichprobe gekennzeichnet |
| `judogi_chin_up_reps` | dieselben | 44 | Mittel, als kleine Stichprobe gekennzeichnet |

**Nicht übernommen**

- **Rumpfhaltezeit Valencia:** Bei 23 aufeinanderfolgenden Männern (Kennung 28–53) liegt der Median bei 23 s, in den übrigen Abschnitten zwischen 64 und 109 s.
  In 5000 zufälligen Reihenfolgen kam ein so tiefer Abschnitt nie vor. Die Quelle erklärt ihn nicht, er drückt P25 von 64,5 auf 49 s und den Median von 89,5 auf 78 s.
- **Griffkraft Jiu-Jitsu:** Arm am Rumpf entlang, Ellbogenwinkel nicht genannt. Passt zu keiner Haltung der App sicher.
- **Halten am Judogi, Jiu-Jitsu:** Die Quelle stoppt erst, wenn der Ellbogen über 90° aufgeht, die App schon, wenn das Kinn sinkt. Die Zeiten wären systematisch länger.
- **Beobachtungswerte** (Y-Balance, Schulterbeweglichkeit) und die Boxjugend aus Mexiko.

**Zweifel, die bleiben**

- **Valencia gesperrt** (unabhängige Gegenprüfung): Der Body-Mass-Index der Männer liegt von P5 bis P95 nur zwischen 19,8 und 21,7, das Gewicht hängt kaum mit der
  Armkraft zusammen, und Artikel und Protokoll widersprechen sich beim Abalakov-Sprung. Die Sprünge selbst sind unauffällig, belegt sind sie damit nicht.
  Gleicher Massstab wie beim Lauf über 1000 m; aufheben erst nach Klärung mit den Autoren.
- Valencia: Gewicht und Grösse der Datei wirken unecht (Frauen im Mittel grösser und schwerer als Männer, beide Angaben fast im Gleichschritt). Die App verwendet diese Angaben nicht.
  Die Sprünge passen dagegen zusammen: CMJ und Squat Jump hängen eng zusammen (Rangkorrelation 0,92), Männer springen deutlich höher als Frauen, und kein Abschnitt fällt heraus.
- Valencia: Für den CMJ steht «Hände an der Hüfte» nur mittelbar da («same starting position»). Welcher der zwei Versuche zählt, ist nicht ausdrücklich genannt.
- Taekwondo: Die Zeiten liegen in der Zusatzdatei s004, die innen «S3 File» heisst. Die 17-Jährigen der Datei sind ausgeschlossen.
- Jiu-Jitsu: Die Quelle druckt zwei zufällig geteilte Gruppen zu je 22; zusammengerechnet hat KYDON.

### Feste Messvarianten für neun Tests (Stand 2026-12-22T23:30)

Die Variante ist ein freiwilliges Auswahlfeld. Ohne Angabe gibt es keinen Fremdvergleich, auch bei alten Messungen; geraten wird nichts.
Die Angaben liegen in den Messwerten, eine Schemaänderung ist dafür nicht nötig. Blinde Zweitlesung: `blindlesung/varianten.csv`. Beide Lesungen stammen von KI, eine Fachprüfung fehlt.

| Test | Variante | Gruppe | Personen | Quelle |
|---|---|---|---|---|
| `bronco_shuttle_1200m` | Rasen, Stollenschuhe, Fuss bei jeder Wende auf der Linie; dazu Spielposition | Super Rugby, Männer sechs Positionen, Frauen nur dritte Reihe | 31–80, Frauen 34 | [10.1519/jsc.0000000000005381](https://doi.org/10.1519/jsc.0000000000005381) |
| `shuttle_5x5m` | beide Füsse über die Linie | Schulkinder Québec, je Lebensjahr 6–12 | 101–277 | [10.3390/ijerph22030417](https://doi.org/10.3390/ijerph22030417) |
| `inverted_row_max_reps` | modifizierter Klimmzug, Brust zum Band | Kinder USA, 6–11 und 12–15 | 231–370 | NCHS Data Brief 139, gemeinfrei |
| `strength_10rm` | Bankdrücken mit der Langhantel, nur dieser Wert | Studenten USA, 18–25, je Gewichtsklasse | 44–301 | [10.47206/ijsc.v1i1.40](https://doi.org/10.47206/ijsc.v1i1.40) |
| `farmers_carry` | 2 × 18 kg, 4 × 22,86 m, Absetzen erlaubt | Feuerwehr-Anwärter in Ausbildung, Kalifornien | 274 Männer, 31 Frauen | [10.3390/ijerph192113918](https://doi.org/10.3390/ijerph192113918) |
| `multiple_jump_test` | Mittel der 5 besten von 10 Sprüngen, optisches Gitter | Freizeitaktive ab 18 | 45 Männer, 46 Frauen | [10.3390/sports14110482](https://doi.org/10.3390/sports14110482) |
| `weighted_pull_up_1rm` | direktes 1RM, Griff wie Quelle | Spezialeinheit der Polizei, Australien | 47 | [10.1186/s13102-022-00502-5](https://doi.org/10.1186/s13102-022-00502-5) |
| `lactate_step_test` | zwei feste Protokolle, nie gemischt | Berufsfussball 3./4. Liga; Nachwuchskader 13–18 | 152; 45 und 55 | [10.3389/fphys.2019.00886](https://doi.org/10.3389/fphys.2019.00886), [10.1007/s00421-022-05084-1](https://doi.org/10.1007/s00421-022-05084-1) |
| `fv_profile_ergometer` | 4 × 7 s gegen 2, 3, 4 und 5 kg; nur Maximalleistung | Fussball regional; Freizeitläuferinnen Marathon | 158; 33 | [10.3389/fphys.2018.01563](https://doi.org/10.3389/fphys.2018.01563), [10.3389/fpsyg.2021.729247](https://doi.org/10.3389/fpsyg.2021.729247) |

Überall nur Orientierung oder Abstand zum Mittel, nirgends eine Note. Beim Rudern über 2000 m lässt sich jetzt zusätzlich der Drag Factor eintragen; er sperrt keinen Vergleich.

**Grenzen**

- **Bronco:** gelesen ist das frei lizenzierte Autorenmanuskript, nicht die Verlagsfassung. Weitere Frauenpositionen haben unter 30 Personen oder nur Modellwerte, die die Messwerte verfehlen.
- **Farmers Carry:** Die Quelle misst 274 Personen, 269 davon haben einen Wert: 238 Männer und 31 Frauen. Für die Grössenregel macht das keinen Unterschied. Last und Strecke prüft die App nicht gegen die gewählte Variante.
- **10RM:** Zwei Tabellen der Quelle weichen je Klasse um höchstens zwei Personen ab; eingetragen ist die kleinere Zahl. Männer in derselben Klasse werden mit dem Körpergewicht am Messtag zugeordnet.
- **Altersgrenzen** nennt nicht jede Quelle. Wo KYDON eine gesetzt hatte, gibt es seit dem 23.12. keinen Vergleich mehr (letzter Abschnitt).
- **NCHS:** Der Server des Herausgebers wies den direkten Abruf ab; gelesen wurde dieselbe öffentliche Datei über einen anderen Abruf. Weitere Abrufe dort unterbleiben.

**Zurückgestellt**

- `fv_profile_jump`: Die Quelle braucht mindestens fünf Zusatzlasten, die App ein bis zwei; eine Tabelle ist in sich fehlerhaft.
- `run_1000m`: gesperrt, siehe oben.
- `taaa_test`: inzwischen umgestellt, siehe «Zusatzvarianten, 23.12.».
- `reactive_agility`: nur Vorschlag, siehe `offen.md`.

## Bestehende Vergleiche berichtigt

### Auswahl: Abweichung und fehlende Angabe

Zwei Fehler in `referenceSelection.ts`, beim Einbau der VO2max gefunden und behoben:

- Ein vermerkter Abbruch oder eine Protokollabweichung schloss den Vergleich nur aus, wenn die Norm Protokollfassung oder Messverfahren
  verlangt. Seit Stand 22:00 sperrt beides **jeden** Vergleich.
- Fehlte nur Geschlecht oder Alter, nannte die App als Grund ein anderes Verfahren oder eine zurückgezogene Norm. Jetzt nennt sie die
  fehlende Angabe.

### Special Judo Fitness Test: Altersgrenze 21

Sterkowicz-Przybycień et al. 2019, 10.3390/sports7080194: «junior (≤21 years old)», «senior (>21)». Entscheid des Betreibers vom
22.12.2026: Altersgruppen genau nach der Quelle.

| Alter | bis Stand 13:00 | Stand 14:00 bis 18:00 | seit Stand 2026-12-22T19:00 |
|---|---|---|---|
| 18–20 | Junioren | Junioren | Junioren |
| 21 | Senioren | kein Vergleich | **Junioren** |
| ab 22 | Senioren | Senioren | Senioren |

Gilt nur für männliche Judoka. Alle früheren Fassungen liegen im Archiv; eine gespeicherte Einordnung bleibt nachrechenbar.

Das sind Altersgruppen einer Studie, **keine Wettkampfklassen**. Der Name «U21» ist deshalb aus der Bezeichnung entfernt. Es zählt
das vollendete Lebensjahr am Messtag, nicht die Klasse, in der jemand startet.

Die untere Grenze 18 der Junioren steht nicht in der Quelle; sie ist eine **Annahme der App** und unverändert.

Ein Index unter 6,9 gilt als Eingabefehler und bekommt keine Stufe. Auch das ist eine **Festlegung der App**: vier Standardabweichungen unter dem
Mittel der Senioren, beides aus den Klassengrenzen der Quelle zurückgerechnet. Die oberste Klasse ist nach unten offen, ein Tippfehler ergäbe sonst «Excellent».

### Festlegungen der App ohne Quelle (Auswahl)

Die vollständige Liste der vorläufigen Formeln steht im Formelregister (`src/domain/formulaRegistry.ts`, Status «provisional»).

| Stelle | Wert | Kennzeichnung |
|---|---|---|
| SJFT, jüngste Junioren | 18 Jahre | hier und im Code |
| SJFT, kleinster möglicher Index | 6,9 | hier und im Code |
| Ermüdungsresistenz (`durability.ts`) | mindestens 3 Prozentpunkte | Formelregister «vorläufig» |
| Wettkampfsimulation je Station (`raceSim.ts`) | mindestens 3 % | Formelregister «vorläufig» |
| e1RM im Blockvergleich | 1 % | Formelregister «vorläufig» |

Kurze Quellensuche am 22.12.2026 (Suchtreffer und Kurzfassungen, keine Volltexte): Für Stationszeiten einer Wettkampfsimulation und für den Leistungsabfall
in Prozentpunkten fand sich kein veröffentlichter Messfehler. Für das 1RM nennt eine Übersicht (Grgic et al. 2020, 10.1186/s40798-020-00260-z, 32 Studien) eine
mittlere Streuung zwischen zwei Tests von 4,2 % (Median, Spanne 0,5–12,1 %). Die 1-%-Grenze im Blockvergleich liegt also deutlich **unter** dem Messfehler
eines einzelnen 1RM. Die Werte sind unverändert; über einen Ersatz entscheidet der Betreiber.

## Ausgeblendet seit dem 23.12.2026

Nach der Gegenprüfung an den Originalarbeiten weicht der Ablauf ab. Die Daten bleiben im Bestand, verglichen wird bis zur Entscheidung des Betreibers nicht.

| Test | Quelle | Abweichung |
|---|---|---|
| `plank_hold` | 10.1186/s12889-018-5891-x | Quelle zählt jeden Formfehler, die App nur das Absinken der Hüfte |
| `strength_10rm` | 10.47206/ijsc.v1i1.40 | die App legt nicht fest, wie man sich an das Gewicht herantastet; Quelle nur Bankdrücken |
| `multiple_jump_test` | 10.3390/sports14110482 | Quelle wertet den besten von drei Sätzen, die App einen Satz |
| `farmers_carry` | 10.3390/ijerph192113918 | Quelle misst ihn als letzten von acht Tests, die App einzeln |

## Nicht eingebaut

| Kandidat | Grund |
|---|---|
| VO2max Fahrrad 10–59 (LowLands), Fussballprofis Serie A | nur Gleichungen und gesperrte Kurven; Übertragung auf andere Fussballer nicht belegt |
| Biering-Sørensen (Novak) | Häufung bei 180 s, 19–37 Personen je Gruppe, Armhaltung und Abbruch offen |
| Sit-and-Reach | in der App nur Beobachtungswert ohne Protokollangabe, kein Test; Nullpunkt nicht festgelegt |
| Y-Balance oben und unten | in der App nur Beobachtungswert ohne Seite, Richtung und Protokollangabe, kein Test (Dossier C08) |
| Ältere ab 65 (Senior Fitness Test u. a.) | Tests fehlen im Katalog |
| Griffkraft 65–75 (Albrecht) | nur eine Lesung, Maximum beider Hände |
| Standweitsprung Galicien (DAFIS) | zweite Bevölkerung neben MoMo, nicht zufällig |
| Beep-Test Zagreb, Beep-Test FUPRECOL | n widersprüchlich; Höhenlage und Shuttle-Summe |
| FRIEND | Nutzung nicht geklärt, fortgeschriebene Dekaden |
| T-Test | die Quelle nennt die Kursmasse nicht |
| Wingate, Ermüdungsindex (Nikolaidis) | Formel der Quelle nicht mit der App abgeglichen |
| Frauenfussball-Metaanalyse | enthält zurückgezogene Studien |
| OpenPowerlifting, eigene Auswertung | Regel bei gleichem Total offen, verschiebt 49 Werte |
| US-Army-Werte | Anforderung einer Organisation, keine Leistungsnorm; eigener Schritt |
| Fran, Frauen | App 30 kg, Quelle 24,5 kg |
| Squat Jump Futsal (Jiménez-Reyes) | die App hat keine Sportart Futsal; nicht auf Fussball übertragen |
| CMJ mit Armschwung (Moreno) | Vorabfassung «Article in Press»; Abgleich mit der Endfassung steht aus |
| Reissen und Stossen (Gillen) | Gewichtsklassen 2018–2023; der Weltverband hat sie zum 1.6.2025 und 1.8.2026 geändert ([Mai 2025](https://iwf.sport/2025/05/08/update-on-iwf-bodyweight-categories/), [August 2026](https://iwf.sport/2026/08/05/iwf-establishes-world-standards-for-the-new-bodyweight-categories/)) |
| Sprint 10, 20, 30 m | Gruppen nach Reife statt Alter |
| Rumpfbeuger nach McGill | Geschlechter in der Quelle zusammen |
| 30-15 IFT, Burpee-Test 3 min | nur Reliabilität, keine Vergleichswerte |
| Unterarmstütz, weitere Quellen | Abbruchregel oder Nutzung offen |

Weitere Funde der Welle 2 mit eigener Variante (Klimmzug mit Zusatzlast, Farmers Carry, Bronco, Laktatstufentest, Kraft-Geschwindigkeits-Profil
auf dem Ergometer, 10RM, Marathon u. a.) stehen je Test in [TESTSTATUS.md](TESTSTATUS.md) unter «Testvariante möglich».

## Übergabe: weitere Quellen einbauen

**Ablauf je Quelle**

1. Funktion in `scripts/buildReferenceBaseForschung.mjs` und Eintrag in `QUELLEN`; `VERSION` erhöhen. `csv` liest `welle2/`, `beide` vergleicht zwei
   Lesungen, `drei` drei.
2. Name und Hinweis in `texte.ts`, Bindung in `referencesBase.ts`, Einheit und Grenzen in `check.ts` (`KENNZAHLEN`), sechs
   Übersetzungen in `src/i18n/content`.
3. `REFERENCE_VERSION` erhöhen, dann `node scripts/checkReferenceBase.mjs --stand`. Ändert sich eine **bestehende** Regel, auch nur
   ihr Name, gehört die alte Fassung vorher in `referencesArchive.ts`.
4. Prüffälle in `tests/referenzeinbau.spec.ts`: passend, falsches Verfahren, Alter, Geschlecht, Niveau, Ränder, Richtung.

**Worauf zu achten ist**

- Eine gesperrte Marke innen als `gesperrt` angeben (die App nennt dann nur den Bereich), am Rand einfach weglassen.
- Mehrere Sportarten in einer Gruppe: nur als Orientierung und mit verlangtem Niveau, sonst schlägt `tests/references.spec.ts` an.
- `tests/umbau-sperren.spec.ts` und `tests/bewertungsengine.spec.ts` erfassen neue Einträge selbst; nicht abschwächen.
- Kiosk und Gruppenaufnahme speichern keine Protokollfassung. Vergleiche, die eine Fassung verlangen, erscheinen dort nicht.

## Mängel der Gegenprüfung, 23.12.2026 (`docs/forschung/gegenpruefung-referenzen-2.md` auf `cloud/b-lueckenquellen`)

- **Judogi-Klimmzug:** zurückgehalten. Die Quelle zählt bei grösster Ellbogenbeugung, die App mit dem Kinn über der Griffhöhe.
- **5 × 5 m:** Vergleich nur mit der neuen Variante «beide Füsse über die Linie, in der Halle». Messungen ohne diese Angabe bekommen keinen Vergleich.
- **Griffkraft stehend (Pratt):** ohne Viertelwort, wieder Orientierung mit belegtem Bereich. Der Methodenteil nennt das LMS-Modell für die Kurven und sagt nicht, wie Tabelle 2 entstand.
- **FMS:** Vergleichswerte für Frauen entfernt, beide Quellen nennen keine Altersspanne.
- **Tomkinson:** Am Vergleich steht jetzt, dass die Einzelwerte simuliert sind.

## Hinweise, 23.12. (aus der Quartilprüfung auf `cloud/s-quartile`)

- **Griffkraft mit 5 Jahren (Dodds):** nur noch der Median. Die Quelle druckt ganze Kilogramm; P25, P50 und P75 liegen je 1 kg auseinander.
- **Wingate:** Der Hinweis sagte, die App starte fliegend. Die Anleitung legt keinen Start fest; der Hinweis sagt das jetzt.

## Zusatzvarianten, 23.12. (Entscheide 17, 22 und 25 des Betreibers)

Der Ablauf der Quelle ist je eine eigene Variante. Bestehende Varianten und Altdaten bleiben, wie sie sind, und werden nie umgeordnet. Jeder Wert steht in zwei getrennten Lesungen (`welle2/`, `blindlesung/varianten.csv`). Nirgends eine Stufe, eine Note oder ein Viertelwort.

| Test und Variante | Quelle | Gruppe | Anzeige |
|---|---|---|---|
| Unterarmstütz, Formfehler nach Handbuch | Tremblay, Kinder in Kanada | 8–12 Jahre, je Geschlecht | modellierte Perzentile |
| Unterarmstütz mit Band als Höhenmarke | 10.3390/app15052722 | Erwachsene, n = 82, nur die gedruckte Gesamtzeile | Mittel und Streuung |
| 10RM Bankdrücken und Frontdrücken, geführter Suchweg | Piper, Tabelle 7 (Vortest) | Männer 18–25 je Gewichtsklasse, nur ab 50 Personen | Median |
| Mehrfachsprung 10/5, bester von drei Durchgängen | Freizeitsportler, optisches Gitter | je Geschlecht | Mittel und Streuung |
| TAAA, Tritte je Intervall | 10.1371/journal.pone.0264910 | Taekwondo, Männer ab 18, n = 39 | Mittel und Streuung |
| Cooper-Test | 10.3390/healthcare13070722 (mit Berichtigung), 10.3389/fpubh.2017.00206 | Südkorea 23–54 Jahre; Finnland, junge Männer, n = 1629 | Mittel; Median |
| Cooper-Test, gezählte Anteile | 10.1007/s10266-022-00717-5, Tabelle 3 | Finnland 2011, Männer der Jahrgänge 1990–1992, n = 10 808 | Bereiche unter P21, P21–P80, über P80 |
| 1,5-Meilen-Lauf, Variante 2,4 km | 10.3389/fpubh.2023.1076065, Tabelle 1 | Singapur, wehrpflichtige Männer, n = 212 631 | Bereiche zwischen P20, P40, P60 und P80 |

- **TAAA:** Sechs Trittzahlen sind Pflicht, das Ergebnis ist ihr Mittel. Alte Punktwerte behalten Zahl und Einheit, gelten als frühere Anleitung und tragen weder Entwicklung noch Ziel. Es braucht keine Migration: Die früheren Felder stehen in `FORMER_DEFINITION` (`src/data/testCatalog.ts`), gelesen wird über `testOf`. Ein altes Ziel in Punkten bleibt gespeichert.
- **Klimmzug, Norwegen:** Die Gruppe heisst jetzt «vorausgewählt»; «bis zur Erschöpfung» ist gestrichen, das steht nicht in der Quelle.
- **Farmers Carry:** kein Fremdvergleich.
- **Klimmzug an der Stange:** bleibt Orientierung, nur Obergriff; am Vergleich steht, dass die Quelle an einem Balken gemessen hat.
- **5-10-5:** eigene Variante mit Dreipunktstart, zuerst nach rechts, 30 s Pause und Lichtschranke (10.3390/children8090748, Tabelle 2, ohne Knieschoner; Volleyballerinnen, 12 bis 20 Jahre, n = 84, 5,96 ± 0,35 s). Nur Mittel und Streuung, keine Handzeiten.
- **2,4 km:** nie aus 2414 m umgerechnet und umgekehrt. Pace und Laufmodell rechnen bei dieser Variante mit 2400 m. Die Quelle nennt für den Lauf keine Altersgrenzen (Mittel 20,7, SD 1,8); 18–24 Jahre war eine Annahme von KYDON; der Vergleich ruht deshalb, die Variante bleibt.
- **Cooper Finnland 2011:** Die Prozente sind aus den gedruckten Personenzahlen gerechnet (20,6 / 80,5 / 97,0 %) und auf ganze gerundet. Die dritte Grenze (3100 m) steht im Bestand, erscheint aber nicht: Gezeigt wird höchstens bis P95. Die Wertungen der Quelle («poor» bis «excellent») sind nicht übernommen. Das Alter 18–21 folgt aus den Jahrgängen.
- Beide Tabellen wurden ein zweites Mal am Original gelesen (PubMed Central), aber nicht blind: Die Werte der ersten Lesung waren bekannt.

## Kein Vergleich mit angenommener Altersgrenze, 23.12. (Stand 2026-12-23T16:30)

Nennt die Quelle eine Altersgrenze nicht, vergleicht die App nicht. Messung, Variante und eigener Verlauf bleiben, der Grund steht am Ergebnis, die alten Fassungen stehen im Archiv. Neue Einträge mit `alter.annahme` sind von selbst gesperrt.

| Gruppe | Bisherige Spanne | Was die Quelle nennt |
|---|---|---|
| `lauf24_singapur` | 18–24 | Mittel 20,7 ± 1,8 |
| `fv_ergometer_marathon`, `fv_ergometer_fussball` | 22–58, 18–35 | Mittel und Streuung |
| `laktat_dmax_kader` | ab 13 | keine untere Grenze |
| `laktat4_fussball` | bis 35 | über 18 |
| `klimmzug1rm_polizei` | gesetzt | kein Alter |
| `sprung105_drei_durchgaenge` | bis 60 | ab 18 |
| `bronco_super_rugby` | 18–35 | Mittel je Position |
| `sj2_fussball`, `sj2_handball` | 16–34 | Spanne nur für alle Männer der Studie, nicht je Sportart (seit T18:30 wieder als Orientierung, 18–34) |
| `wingate_fussball_erw` | 22–39 | 22–39 (seit T19:00 wieder frei, Berichtigung) |
| `rudern_regatta`, nur Männer ab 19 | 19–39 | keine obere Grenze |

- **Kein Vergleich war es schon vorher** bei `cmj_valencia` und `sj4_valencia` (Studierende, 18–24 gesetzt): zurückgehalten wegen Zweifeln an den Daten.
- **Nach der Prüfung durch Wissenschaft 1 (Stand T18:00):** `sprung_handball` ruht, weil die Quelle keinen Stichtag nennt. `vo2_laufband_70` und `cooper_finnland_anteile` bleiben, als «abgeleitet» gekennzeichnet.
