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
| Wingate | Bremslast in der App nicht festgelegt; nur eine Lesung |
| Frauenfussball-Metaanalyse | enthält zurückgezogene Studien |
| OpenPowerlifting, eigene Auswertung | Regel bei gleichem Total offen, verschiebt 49 Werte |
| US-Army-Werte | Anforderung einer Organisation, keine Leistungsnorm; eigener Schritt |
| Fran, Frauen | App 30 kg, Quelle 24,5 kg |
| Kjær 2016 | zweitgelesen (`sprung-mobilitaet.json`); EINBAULISTE sagt «eine Lesung». Die Tests bräuchten eine Protokolländerung |

## Übergabe: was noch fehlt

**Reihenfolge und Festlegungen**

1. **Beep-Test, 10–18 Jahre** (DAFIS, 10.3389/fpsyg.2021.627834). Drei gleiche Lesungen: Dossier C11 §4.3, `jugend.json` (dritte
   Quelle im Feld `quellen`), `dafis_20msrt.csv`. Bindung Orientierung; Verfahren `audio_protocol`, Fassung 1.0; `abrunden: 1`, weil
   die Quelle nur volle Stufen zählt; Mädchen 18 ohne P5. Gruppe heisst «Schulkinder in Galicien, Spanien». Die Quelle sagt nicht,
   ob das Alter vollendet ist: als `annahme` vermerken. Der Hinweis sollte sagen, dass die letzte ganz gelaufene Stufe zählt. Den
   Lückentext zu Tomkinson in `references.ts` ergänzen, nicht löschen (`tests/referenceGaps.spec.ts` verlangt ihn samt DOI).
2. **Medizinballwurf sitzend, 2 kg** (Ramos, Basketball, Jungen 13–16) und **Weitsprung Fussball 12–16** (Nowak, 2 statt 3
   Versuche, Messpunkt offen, cm → m). Zweitlesung `sportarten.json` war **nicht blind**. Vor dem Einbau prüfen, ob die Werte in
   Dossier **und** Zweitlesung stehen; bei nur einer Lesung nicht einbauen. Ballgewicht als Vorgabe `ballKg: 2`. Ramos 15 Jahre P10
   steht im Original als «5,31»: Zelle prüfen oder auslassen.
3. **Fran (nur Männer) und Grace** (Mangine, 10.1186/s40798-018-0156-x), höchstens als Mittelwertvergleich für die CrossFit-Gruppe.
   Im Hinweis nennen, dass die Zeiten selbst gemeldet sind. Kleiner ist besser: Vorzeichen und Wortlaut des Abstands prüfen.

**Ablauf je Quelle**

1. Funktion in `scripts/buildReferenceBaseForschung.mjs` und Eintrag in `QUELLEN`; `VERSION` erhöhen. `beide` vergleicht zwei
   Lesungen, `drei` zusätzlich die blinde.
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
