# R12.10 Professionelle Laufanalyse aus dem Video

Stand: R12.10, Auswertungsfassung `GAIT_ANALYSIS_VERSION = 1.2.1`.
**Entwicklungsstufe 3 (synthetisch geprüft)** für alles, was hier steht. Keine Kennzahl ist an echten Aufnahmen
geprüft (Stufe 4), keine gegen ein Referenzsystem validiert (Stufe 5), nichts auf einem echten Telefon verifiziert
(Stufe 6). Jeder Wert erscheint mit Band (95 %) und dem Hinweis «nicht validiert».

Grundlage ist die Laufanalyse aus R11 (`docs/laufanalyse-app.md`: Messkette, Schwellen 100 B/s, Fußaufsatzklassen,
Prüfstand `bewegungsanalyse/`). R12.10 ergänzt Zeitbasis, Perspektive, Winkel über den Schrittzyklus, die Kette von
vorn/hinten, Seitenunterschiede, Schrittvariabilität, den Abschnittsvergleich (Ermüdung im Video), den Vergleich
zweier Videos und eine neue Ergebnisansicht.

**Was KYDON hier sagt — und was nicht.** Gezeigt wird der Messwert mit Band. Die einzige «Bewertung» ist, ob ein
Unterschied (Seiten, Anfang/Ende, zwei Videos) größer ist als die Messunsicherheit (Regel 7). Es gibt keine
Normbereiche, keine Idealwinkel, keine Technikurteile und keine Aussagen über Verletzungen (Regel 6, Doktrin).
Was die Aufnahme nicht trägt, steht als Zeile «nicht bestimmbar» mit Grund da.

| Ort | Inhalt |
|---|---|
| `src/domain/gait.ts` | Messkette Seitenansicht (R11), `gaitReport`, `gaitEntry`, Fassung |
| `src/domain/gaitTimebase.ts` | Bildzeitpunkte, wirksame Bildrate, Lücken, Zeitlupe |
| `src/domain/mp4Timing.ts`, `src/lib/videoMeta.ts` | Zeitangaben aus MP4/MOV (Zeitbasis, Bildanzahl, Aufnahmerate) |
| `src/domain/gaitView.ts` | Perspektive und Bewegung des Läufers schätzen |
| `src/domain/gaitKinematics.ts` | Winkel je Bild, Schrittzyklus, Kurven, Schrittzeiten, Seitenunterschied |
| `src/domain/gaitFrontal.ts` | Kette von vorn/hinten: Aufsätze, Frequenz, Schrittzeiten, Beckenschiefstand |
| `src/domain/gaitProfile.ts` | Voraussetzungen je Kennzahl, Band, Abschnitte, Vergleich zweier Videos |
| `src/domain/gaitSynthetic.ts` | künstlicher Läufer mit bekannter Wahrheit, Fehlerband je Video |
| `src/lib/videoPose.ts` | Video Bild für Bild lesen (geändert: Hintergrund, Teilvideo) |
| `src/features/motion/RunAnalysisScreen.tsx` | Bildschirm `/training/laufanalyse`, Ablauf |
| `src/features/motion/GaitResult.tsx`, `GaitCycleChart.tsx` | Ergebnis, Winkelverlauf über den Schrittzyklus |
| `tests/gaitPro.spec.ts` | 40 Fachlogik-Prüffälle (R12.10) |
| `tests/gaitProScreen.spec.ts` | 2 Oberflächen-Prüffälle (künstlicher Läufer im Demo-Modus) |

Winkelhilfen rechnen mit dem Skelettmodul `src/domain/skeleton` (R12.4: `signedAngle2`, `jointAngle2`);
`gaitKinematics.ts` legt nur die Achsen fest (x nach vorn, y nach oben, Bezug Boden).

---

## 1. Messkette im Überblick

1. **Lesen** (`videoPose.ts`): Bild für Bild über `requestVideoFrameCallback`, 33 Körperpunkte je Bild (MediaPipe
   Pose «full», auf dem Gerät), höchstens 15 s. Geht die App in den Hintergrund, wartet das Lesen und läuft danach
   weiter; endet es trotzdem vorzeitig, erscheint der Hinweis `interrupted` (R11.9 O3).
2. **Zeitbasis** (`gaitTimebase.ts`, §2): echte Bildzeitpunkte, wirksame Bildrate, Zeitlupe in Echtzeit.
3. **Perspektive** (`gaitView.ts`, §3): seitlich / von vorn / von hinten / schräg, vom Nutzer änderbar.
4. **Kette**: seitlich `analyzeGait` (R11) + `gaitKinematics`; von vorn/hinten `analyzeFrontal`.
5. **Fehlerband** (§5): dieselbe Kette am künstlichen Läufer mit Bildrate, Rauschen und Störungen dieses Videos.
6. **Profil** (`gaitProfile`): je Kennzahl Voraussetzungen prüfen (§4), Wert ± Band oder «nicht bestimmbar» mit Grund.

---

## 2. Zeitbasis

**Bildabstand:** Median der Abstände. Fehlt die Hälfte der Bilder oder mehr, ist der Median selbst schon eine Lücke;
dann zählt der kleinste Abstand, sofern (eigene Setzungen) mindestens 90 % der Abstände (± 0,2) Vielfache davon sind
und mindestens die Hälfte benachbarter Abstände verschieden lang ist. Die zweite Bedingung trennt Ausfall von einer
abschnittsweise wechselnden Bildrate wie 30/60. Sonst bleibt es beim Median. Das Fehlerband rechnet mit derselben
Bildrate und demselben Ausfall. Über 50 % *gemessenem* Ausfall gibt es keinen Wert, von der Seite wie von vorn.

Grenzen der Messung (künstliche Läufer, nicht an echten Videos geprüft):

- Zu klein gemessen, die Sperre greift dann nicht sicher: Ausfall bei zugleich schwankender Bildrate (ab etwa 0,15);
  regelmäßig fehlende Bilder (jedes zweite oder dritte, auch nur in Abschnitten).
- Zu groß gemessen, es fehlen dann Werte: wechselnde Bildrate mit echtem Ausfall ab etwa 30 %; Wechsel alle ein bis zwei
  Bilder; wechselnde Bildrate, wenn die schnellen Abstände in der Mehrheit sind (so schon vor Fassung 1.2.1).

| Größe | Bestimmung |
|---|---|
| Bildzeitpunkte | `mediaTime` je gelesenem Bild; gleiche oder rückläufige Zeitstempel = dasselbe Bild (gezählt, verworfen) |
| Bildrate laut Datei | 1 / Bildabstand (siehe oben) |
| Lücke | Abstand > 1,5 × Bildabstand (`GAP_FACTOR`); fehlende Bilder je Lücke = round(Abstand / Bildabstand) − 1 |
| fehlende Bilder | beim Lesen verloren + ohne erkannte Person + Lücken; Anteil an allen erwarteten Bildern |
| wirksame Bildrate | Bilder mit Messwert / Dauer — daran hängen alle Mindestbildraten (§4), nicht an der Dateirate |
| variable Bildrate | Variationskoeffizient der regulären Abstände > 5 % (`VARIABLE_JITTER`) |
| Zeitlupe | Faktor = Aufnahmerate / Dateirate, ab 1,2 (`SLOW_MIN_FACTOR`); Zeiten werden durch den Faktor geteilt |
| Aufnahmerate | Nutzerangabe hat Vorrang, sonst Datei (`com.android.capture.fps` in `meta/keys/ilst`), sonst keine Umrechnung |
| Zeitlupen-Verdacht | ohne Angabe: Beinfrequenz im Video (Knöchelhöhe rechts − links) unter 0,5 Hz, aber mit 120 oder 240 B/s Aufnahme im Laufbereich → Meldung mit Eingabefeld «Aufnahmerate» und «Neu auswerten» |
| Kontakt- und Flugzeit | Band nie unter einem Bildintervall der wirksamen Rate: max(Band, 1000 / fps) ms |

MP4/MOV-Leser (`mp4Timing.ts`): `mdhd` (Version 0 und 1: Zeitbasis, Dauer), `hdlr` (Videospur), `stts`
(Bildabstände, Bildanzahl), `meta/keys/ilst` (Aufnahmerate). Gelesen werden höchstens 32 MB `moov`; kaputte oder
fremde Dateien geben `null`, die Auswertung läuft dann ohne Dateiangaben. **Geprüft nur an selbst gebauten Boxen
(Stufe 3); eine echte Datei vom Pixel 10 Pro XL oder iPhone fehlt.**

Ohne `requestVideoFrameCallback` (Suchschritte, `seek_timing`) sind Zeitpunkte geschätzt: keine Kontaktzeit, kein
Fußaufsatz, keine Schrittzeiten.

---

## 3. Perspektive und Umgebung

| Merkmal | Regel | Grund / Herkunft |
|---|---|---|
| seitlich | Hüftabstand / Rumpflänge ≤ 0,25 (Median) | Schwelle aus dem Prüfstand `lauf.py`, wie `GAIT_MAX_OBLIQUE` (R11) |
| von vorn / hinten | Schulterabstand / Rumpflänge ≥ 0,65 (`FRONTAL_SHOULDER_RATIO`) | Festlegung: in der künstlichen Figur (Verhältnis 0,78) ≈ 33° Drehung aus der Frontalebene; breitere Schultern erlauben mehr |
| vorn oder hinten | Nase und beide Augen sicher erkannt in ≥ 50 % der Bilder = von vorn | Festlegung |
| schräg | dazwischen | weniger Kennzahlen, nicht falsche |
| Bewegung | quert ≥ 1 Beinlänge Beckenweg; nähert sich ≥ 15 % Größenänderung; sonst bleibt am Ort | Festlegung |
| Umgebung | Laufband / im Freien (aus der Bewegung vorbelegt, änderbar) | bestimmt nur, woher die Geschwindigkeit für die Schrittlänge kommt; der Fehler dieser Angabe wird genannt |

Alle Schwellen sind technische Festlegungen dieser App, an echten Videos noch zu prüfen. Der Nutzer kann die
Perspektive umstellen; die harten Grenzen je Kennzahl (z. B. Hüftabstand ≤ 0,25 für Winkel) gelten trotzdem.

---

## 4. Kennzahlen

Abkürzungen: **S** seitlich, **V/H** von vorn/hinten. Mindestbildraten gelten für die **wirksame** Bildrate.
Gemeinsame Voraussetzungen der Winkel: Seitenansicht, nicht schräg (Hüftabstand ≤ 0,25), ≥ 3 vollständige
Doppelschritte des kameranahen Beins, Fehlerband mit Winkeln. Band der Winkel = √(Kette² + (1,96 · sd / √n)²).

| Kennzahl | Persp. | Punkte | Formel | Voraussetzungen | Fehlerquellen, Grenzen | Quelle | Stufe |
|---|---|---|---|---|---|---|---|
| Schrittfrequenz | S, V/H | S: Ferse, Becken; V/H: Knöchel | Aufsätze beider Füße über die Zeit (`cadenceFromContacts`); S: Ferse am weitesten vor dem Becken; V/H: Knöchel erreicht seine Bodenhöhe (gleitendes 10. Perzentil, Schwelle max(3σ, 0,25 · Amplitude)) | ≥ 3 Aufsätze je Bein | falsche Seitenzuordnung (Reparatur R11), Zeitlupe ohne Angabe | Zeni et al. 2008 | 3 |
| Schrittlänge | S, V/H | — | v / (Frequenz / 60) | Geschwindigkeit eingetragen (Laufband, Uhr) | Fehler der Geschwindigkeit kommt hinzu (genannt, nicht beziffert); ohne Maßstab im Bild keine eigene Messung | — | 3 |
| Bodenkontaktzeit | S | Ferse, Fußspitze | Fußhöhe über dem Boden, Aufsatz bis Abdruck, zwischen zwei Bildern | ≥ 100 B/s, echte Zeitpunkte, ≥ 3 gewertete Kontakte | Band ≥ 1 Bildintervall; Fußpunkte rauschen | R11 / `lauf.py` | 3 |
| Flugzeit | S | — | 60000 / Frequenz − Kontaktzeit | wie Kontaktzeit | Band = √(Kontakt² + Schrittzeit²), mindestens ein Bildintervall | — | 3 |
| Fußaufsatz | S | Ferse, Fußspitze | Fußlinie beim Aufsatz gegen dieselbe Linie im flachen Stand; Klasse nur, wenn das ganze Band in einer Klasse liegt | ≥ 100 B/s, nicht schräg | 30/60 B/s je Schritt ±11–14° (R11) | Altman & Davis 2012 | 3 |
| Kniehub | S | Hüfte, Knie | größter Winkel Oberschenkel (Hüfte→Knie) vor der Senkrechten zum Boden je Doppelschritt | ≥ 25 B/s | Bildwinkel; Bezug Fußlinie im flachen Stand, sonst Bildsenkrechte | — | 3 |
| Hüftstreckung | S | Hüfte, Knie | größter Winkel Oberschenkel hinter der Senkrechten | ≥ 25 B/s | **Stellvertreter**: Oberschenkelneigung, nicht Hüftwinkel (Becken­neigung in 2D nicht messbar) | — | 3 |
| Kniebeugung beim Aufsatz | S | Hüfte, Knie, Knöchel | gerichteter Winkel Unterschenkel→Oberschenkel am feinen Aufsatz | ≥ 60 B/s | Wert an einem Zeitpunkt: Fehler des Aufsatzes geht voll ein (30 B/s: 7,6° in der künstlichen Prüfung) | — | 3 |
| Kniebeugung Stand / Schwung | S | wie oben | größter Wert vor / nach dem Abdruck | ≥ 25 B/s | — | — | 3 |
| Rumpfneigung | S | Hüften, Schultern (Mitten) | Becken→Schultern gegen die Senkrechte zum Boden, Mittel je Doppelschritt | ≥ 25 B/s | schief gehaltene Kamera fällt über den Bodenbezug heraus; geneigtes Laufband/Hang: Bezug ist der Boden | — | 3 |
| vertikale Bewegung (relativ) | S | Hüften | Spanne der Beckenhöhe je Doppelschritt / Beinlänge im Bild, % | ≥ 25 B/s | **absolut (cm) nicht**: braucht einen Maßstab im Bild (Stufe 0) | — | 3 |
| Armschwung | S | Schulter, Ellbogen | Spanne Oberarm gegen die Senkrechte je Doppelschritt | ≥ 25 B/s | nur kameranaher Arm | — | 3 |
| Ellbogenbeugung | S | Schulter, Ellbogen, Handgelenk | 180° − Innenwinkel, Mittel | ≥ 25 B/s | Handgelenk oft unscharf | — | 3 |
| Seitenunterschied Schrittzeit | S, V/H | Aufsätze | (links − rechts) / Mittel · 100 aus den Zeiten Aufsatz → Aufsatz der anderen Seite | ≥ 25 B/s, echte Zeitpunkte, ≥ 3 je Seite | Band = √(Kette² + Statistik²), Statistik aus einer Rasteranpassung (§6) | — | 3 |
| Schrittvariabilität | S, V/H | Aufsätze | Streuung aller Schrittzeiten, ms | ≥ 25 B/s, echte Zeitpunkte, ≥ 8 Schrittzeiten | **Messgrenze**: Streuung, die die Kette bei einem streng gleichmäßigen Läufer misst; darunter «unter der Messgrenze» | — | 3 |
| Beckenschiefstand | V/H | Hüften | Neigung Hüfte links→rechts gegen die Bildwaagerechte; Spanne der über alle Doppelschritte gemeinsam angepassten Schwingung (2 Harmonische, Versatz je Zyklus) | ≥ 25 B/s, ≥ 3 Doppelschritte, Hüftabstand > 0,25, Schulterabstand ≥ 0,65 | Bildwinkel durch Drehung zu groß: Anteil 0,9/0,65 − 1 ≈ 0,385 des Werts ins Band (eigene Setzung, Schultern bis 0,9 Rumpflängen) | — | 3 |
| Laufstil unter Ermüdung | S | wie die Kennzahl | erste gegen zweite Hälfte: Frequenz, Kontaktzeit, Rumpfneigung, Hüftstreckung, Kniebeugung Schwung | ≥ 3 Werte je Hälfte, Band mit Abschnittsfehler | §6 | — | 3 |
| Seitenunterschied der **Winkel** | — | — | — | nicht angeboten: in der Seitenansicht ist das kamerafernere Bein großteils verdeckt | Vorschlag: Hin- und Rücklauf (zwei Videos) | — | 0 |
| Fußaufsatz von hinten (Rückfuß) | — | — | — | nicht angeboten | Auflösung der Ferse von hinten unklar | — | 0 |

Die Mindestbildraten 25 und 60 B/s sind Festlegungen dieser App aus der künstlichen Prüfung (Gipfel und Mittel über
den Zyklus sind robust, Werte an einem einzelnen Zeitpunkt nicht); 100 B/s für Kontaktzeit und Fußaufsatz stammen aus
R11 (`GAIT_MIN_FPS`).

**Gründe für «nicht bestimmbar»** (`gait.omit.<grund>`, 8 Sprachen): `view` (Perspektive), `oblique` (schräg),
`frame_rate` (Bildrate zu niedrig), `missing_frames` (wirksame Rate durch fehlende Bilder zu niedrig), `seek_timing`
(keine Bildzeitpunkte), `too_few_cycles`, `too_few_contacts`, `no_speed`, `no_band`, `needs_contact`.

---

## 5. Fehlerband

Dieselbe Kette läuft am **künstlichen Läufer** (`gaitSynthetic.ts`) mit der Bildrate des Videos, dem im Video
gemessenen Punktrauschen und den Störungen des Videos (fehlende Bilder, schwankende Abstände, unsichere Beinpunkte;
R11.9 O2). Die Wahrheit ist bekannt; gezeigt wird die Abweichung als Band.

**Außerhalb des nachgebildeten Bereichs kein Band (Fassung 1.2.0, eigene Setzung, nicht wissenschaftlich geprüft).**
Entspricht das gemessene Rauschen mehr als 25 px der Prüffigur, fehlt der Rauschwert, sind mehr als 50 % der Bilder
weg oder mehr als 60 % der Beinpunkte unsicher, oder schwanken die Abstände um mehr als 0,45, wird kein zweiter Lauf
gerechnet: kein Band, also kein Wert (`no_band`). Früher wurde auf diese Grenzen gekappt oder ersatzweise mit 3 px
gerechnet; das Band war dann zu schmal. Auch innerhalb der Grenzen bleibt das Band eine Untergrenze.

**Rangschranke statt Perzentil (Befund dieser Runde).** Bisher war das Band das 95. Perzentil aus 8 Durchläufen.
Bei einem Wert je Durchlauf (Mittel, Frequenz, Winkel) deckt das im Mittel nur etwa 85 % ab: Bei austauschbaren Werten
liegt ein neuer Wert mit Wahrscheinlichkeit k/(n+1) unter dem k-t kleinsten, und das interpolierte Perzentil aus 8
Werten liegt zwischen dem 7. und 8. (7/9 bzw. 8/9). Prüffall mit 4000 Ziehungen: zwischen 80 und 90 %. Neu:
`bound95` = k-t kleinster Fehler mit k = ⌈0,95 · (n + 1)⌉, höchstens n; der Bildschirm rechnet mit
`BAND_RUNS = 24` Durchläufen (k = 24, Abdeckung 24/25 = 96 %). Für den Fußaufsatz **je Schritt** (viele Werte je
Durchlauf) bleibt das Perzentil.

**Künstliche Prüfung, Seitenansicht** (Punktrauschen 0,4 % der Beinlänge, 24 Durchläufe, Saat 11; Rechenzeit in Node):

| Bildrate | Frequenz /min | Kontakt ms | Kniehub ° | Hüftstr. ° | Knie Aufsatz ° | Knie Stand ° | Knie Schwung ° | Rumpf ° | Arm ° | Seitenunt. %-Pkt | Streuung ms | Rechenzeit |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 30 | 0,36 | (27,7) | 3,43 | 3,68 | (5,68) | 2,46 | 0,23 | 3,25 | 1,19 | 3,11 | 25,5 | 1,6 s |
| 60 | 0,57 | (17,5) | 3,05 | 3,05 | 4,89 | 2,98 | 0,28 | 2,95 | 0,98 | 2,97 | 10,9 | 2,2 s |
| 120 | 0,40 | 30,0 | 3,19 | 3,14 | 5,40 | 3,13 | 0,42 | 3,14 | 0,95 | 3,49 | 14,6 | 4,5 s |
| 240 | 0,26 | 26,5 | 3,03 | 2,79 | 10,0 | 0,41 | 0,30 | 3,01 | 0,98 | 2,83 | 14,4 | 10,5 s |

Werte in Klammern werden bei dieser Bildrate nicht gezeigt. Ellbogen ≤ 0,16°, vertikale Bewegung ≤ 0,01 % der
Beinlänge (die künstliche Figur hat keine Fehlerquelle dafür — **keine** Aussage über echte Videos). Die
Oberschenkel- und Rumpfwinkel tragen bei allen Bildraten ≈ 3°: das ist der Fehler des Bodenbezugs (Kamera kippt und
wandert im künstlichen Video), nicht Rauschen. Die Kniebeugung beim Aufsatz bei 240 B/s (10°) ist der größte von
24 Fehlern — ein einzelner Lauf mit verschobenem Aufsatz.

**Von vorn/hinten** (Läufer am Ort wie auf dem Laufband, Drehung ±65–90°, Beckenabsenkung 0–6°, 24 Durchläufe):

| Bildrate | Frequenz /min | Seitenunt. %-Pkt | Streuung ms | Becken ° | Rechenzeit |
|---|---|---|---|---|---|
| 30 | 0,78 | 2,83 | 19,4 | 1,07 | 0,3 s |
| 60 | 0,91 | 2,59 | 19,3 | 0,80 | 0,6 s |
| 120 | 0,86 | 4,32 | 20,3 | 1,12 | 1,4 s |
| 240 | 0,81 | 4,44 | 20,9 | 1,00 | 3,4 s |

**Das Band ist eine Untergrenze.** Der Fehler der Posenerkennung gegenüber Markern kommt hinzu, und die künstliche
Figur ist parallel projiziert (kein Größerwerden beim Annähern), hat starre Segmente und bewegt den Fuß so, wie es
hineingeschrieben wurde. Literatur zur Größenordnung echter Fehler: §8.

---

## 6. Vergleiche: Seiten, Abschnitte, zwei Videos

**Seitenunterschied der Schrittzeit.** Statistik aus einer Rasteranpassung: Aufsatzzeiten je Seite = a_L bzw. a_R +
Nummer · P (kleinste Quadrate; Nummer je Seite ab ihrem ersten Aufsatz), Unterschied δ = a_R − a_L − P/2,
SE(δ) = σ · √(1/n_L + 1/n_R). Band in Prozentpunkten = √(Kette² + (100 · 4 · 1,96 · SE / P)²). «Größer als die
Messunsicherheit» nur, wenn |Wert| > Band.
Künstliche Prüfung je Bildrate 40 symmetrische und 40 Läufer mit 10 % Seitenunterschied (Kettenband aus 24
Durchläufen): **Fehlalarme 0/40, 2/40, 1/40, 0/40** (30/60/120/240 B/s, zusammen 3/160 ≈ 2 %); erkannt 40, 39, 40, 39
von 40. Ursache der Fehlalarme: systematische Verschiebung des Aufsatzes je Bein in der Kette (bis ≈ 19 ms), die die
Statistik der Schritte nicht sieht. Mit dem alten Band (Perzentil aus 8) gab es in einer früheren Messung 2–3
Fehlalarme in 32 Läufen (≈ 6–9 %).

**Abschnitte (Laufstil unter Ermüdung).** Erste gegen zweite Hälfte des Videos. Schwelle =
√((1,96 · √(SE₁² + SE₂²))² + Abschnittsfehler²); Kontaktzeit mindestens ein Bildintervall. Der Abschnittsfehler ist der
Hälftenunterschied, den die Kette bei einem **gleichbleibenden** künstlichen Läufer misst (`section95`); ohne ihn wird
nicht verglichen. Grund: Ohne ihn meldete die künstliche Prüfung eine Änderung der Rumpfneigung, wo nur die Kamera
kippte. Künstliche Prüfung: Rumpfdrift 1°/s wird ab 60 B/s erkannt, bei 30 B/s nicht; ohne Drift keine Meldung.

**Zwei Videos.** Dieses gegen das vorige Video derselben Sitzung (nur im Speicher, nicht für den künstlichen Läufer):
Unterschied gegen √(Band₁² + Band₂²), nur bei gleicher Perspektive und Kennzahl.

---

## 7. Ergebnisansicht

`GaitResult.tsx` in der bestehenden Gestaltung (`RowGroup`, `Row`, `Stat`, `Disclosure`, `SegmentedControl`):
Kennzahlen mit Band und n, «nicht bestimmbar» mit Grund, Perspektive und Umgebung umstellbar, Winkelverlauf über den
Schrittzyklus (`GaitCycleChart.tsx`: Streuung als Streifen, Mittel als Linie, Prozentpunkte mit weniger als 3 Zyklen
schraffiert, Ende der Standphase markiert), Seiten, Abschnitte, Vergleich, Zeitbasis (wirksame Bildrate, fehlende
Bilder, Zeitlupe, Aufnahmerate eingeben), Herkunft des Bands. Sheet «Wie gemessen» mit Kette, Winkeln, Zeiten, Band,
Vergleichen, Grenzen, Quellen. Texte in allen 8 Sprachen (115 neue Schlüssel unter `gait.*`).

**Demo-Modus:** Knopf «künstlicher Läufer» (120 B/s, leichte Rumpfdrift) zeigt die Ansicht ohne Video; als
künstlich gekennzeichnet, nicht speicherbar.

**Datenschutz:** Video und Punkte bleiben auf dem Gerät und im Speicher; gespeichert wird auf Wunsch nur die
Zusammenfassung aus R11 (Schema 48: Frequenz, Kontaktzeit, Fußaufsatz, Schrittlänge, Hinweise, Fassung).
Perspektive, Winkel, Seiten und Abschnitte wurden bei Abschluss von R12.10 **nicht** gespeichert.
*Nachtrag R12.9:* Seit Schema 49 speichert `gait.pro` Perspektive, Umgebung, je Kennzahl Wert mit Band oder Grund,
Seitenunterschied der Schrittzeit und erste/zweite Hälfte; keine Winkelkurven, kein Video (`docs/r12/bewegungsdaten.md`).

---

## 8. Literatur zur Messgenauigkeit

DOIs über PubMed geprüft (20.12.2026). Zahlen nur aus den Kurzfassungen; die Volltexte sind nicht gelesen. Keine der
Studien prüft MediaPipe, und die meisten prüfen Gehen, nicht Laufen — die Zahlen sind Größenordnungen, keine Bänder
für KYDON.

| Studie | Was | Laut Kurzfassung |
|---|---|---|
| Zeni, Richards & Higginson 2008, Gait Posture 27:710–714, [doi:10.1016/j.gaitpost.2007.07.007](https://doi.org/10.1016/j.gaitpost.2007.07.007) | Aufsätze aus Kinematik (Marker), Gehen | Laufband, Gesunde: 94 % der Ereignisse innerhalb eines Bilds (0,0167 s) der Kraftmessung |
| Altman & Davis 2012, Gait Posture 35:298–300, [doi:10.1016/j.gaitpost.2011.09.104](https://doi.org/10.1016/j.gaitpost.2011.09.104) | Fußaufsatzwinkel (Seitenebene) gegen Strike Index | Winkel korreliert mit dem Strike Index; Klassengrenzen (R11) |
| Stenum, Rossi & Roemmich 2021, PLoS Comput Biol 17:e1008935, [doi:10.1371/journal.pcbi.1008935](https://doi.org/10.1371/journal.pcbi.1008935) | 2D-Video mit Posenerkennung gegen 3D-Marker, Gehen | Zeiten je Schritt mittlerer absoluter Fehler 0,02 s (Mittel je Person 0,01 s); Hüfte/Knie/Knöchel 4,0°/5,6°/7,4° |
| Washabaugh et al. 2022, Gait Posture 97:188–195, [doi:10.1016/j.gaitpost.2022.08.008](https://doi.org/10.1016/j.gaitpost.2022.08.008) | vier Posenmodelle, Seitenvideo, Gehen | bestes Modell Hüfte 3,7 ± 1,3°, Knie 5,1 ± 2,5° über den Gangzyklus |
| Needham et al. 2021, Sci Rep 11:20673, [doi:10.1038/s41598-021-00212-x](https://doi.org/10.1038/s41598-021-00212-x) | Gelenkzentren aus Posenerkennung (mehrere Kameras, 200 Hz), Gehen, Laufen, Springen | systematische Abweichung an Hüfte und Knie ≈ 30–50 mm, am Knöchel 1–15 mm |
| Dingenen et al. 2018, Phys Ther Sport 33:40–47, [doi:10.1016/j.ptsp.2018.06.009](https://doi.org/10.1016/j.ptsp.2018.06.009) | 2D-Video (von Hand), Laufen, Wiederholung nach einer Woche | kleinste erkennbare Unterschiede 1,3–4,8° je Winkel; Mittel aus mindestens 7 Schritten |
| Pipkin et al. 2016, JOSPT 46:556–561, [doi:10.2519/jospt.2016.6280](https://doi.org/10.2519/jospt.2016.6280) | qualitative Videoanalyse Laufen, 120 B/s | Gangereignisse von Hand: Standardmessfehler 0,3–1,0 Bilder (dieselbe Person), 0,4–1,9 (verschiedene) |
| Souza 2016, Phys Med Rehabil Clin N Am 27:217–236, [doi:10.1016/j.pmr.2015.08.006](https://doi.org/10.1016/j.pmr.2015.08.006) | Übersicht: 2D-Messgrößen aus seitlicher und rückwärtiger Ansicht | Rahmen für 14 Messungen; die dort hergestellten Verletzungsbezüge übernimmt KYDON **nicht** |

Folgerungen, die KYDON daraus zieht (ohne neue Zahlen): Bildwinkel nur in der passenden Ansicht; Winkel des Knöchels
nicht als Kennzahl (vgl. `RATING_SUITABLE` im Skelettmodul); Ereigniszeiten nie genauer als ein Bildintervall.
Offen: Dingenen 2018 empfiehlt mindestens 7 Schritte für ein stabiles Mittel; KYDON zeigt Winkel ab 3 Doppelschritten
mit statistischem Anteil im Band (Vorschlag in §10).

---

## 9. Prüfung

| Prüfung | Ergebnis (20.12.2026) |
|---|---|
| `tests/gaitPro.spec.ts` (Fachlogik, `KYDON_NO_SERVER=1`) | 40 bestanden |
| `tests/runMetrics.spec.ts` | 24 bestanden (unverändert) |
| `tests/gait.spec.ts` (R11), `tests/storeSchema48.spec.ts` | bestanden; 1 übersprungen: Prüfstand-Export nur mit `GAIT_EXPORT` (eigens gelaufen: bestanden) |
| Prüfstand `python -m bewegung.app_abgleich` | 24/24 Aufsätze gleich, größte Abweichung 3·10⁻¹² ms, Frequenz 182,52 gegen 182,51 |
| `tests/gaitProScreen.spec.ts` (eigener Bau, Port 4307) | 2 bestanden |
| `npm run lint`, `checkLocale` (7 Sprachen) | grün |

**Vermerk zur Abnahme, Bildausfall (Fassung 1.2.1, 22.12.2026):**

- Der unbeteiligte Prüfer (KI) hat Stand `567c039f` gelesen und nachgerechnet: übernehmbar. Danach wurde `baseStep`
  noch geändert: Die Bedingung zur Bildzahl der Datei entfiel, weil sie die Sperre bei Bildverlust schon in der Aufnahme
  aufhob. Diese Änderung hat die Koordination gelesen, **nicht der Prüfer**. Der Vergleich beider Fassungen an
  10 880 künstlichen Videos ohne Angabe der Bildzahl ergab keinen Unterschied; er stammt von der Sitzung, die gebaut hat.
- **Bekannte Grenze:** Bei 13 von 301 künstlichen Videos mit wahrem Ausfall über 50 % wurde der Ausfall zu klein gemessen
  und die Kadenz trotzdem gezeigt. Bei keinem dieser 13 lag sie außerhalb des angezeigten Fehlerbands.
- Echte Videos wurden nicht geprüft. Abgenommen ist damit nichts.

---

## 10. Offen und Vorschläge

- **Echte Videos (Stufe 4)**: Seitenansicht auf dem Laufband, 30/60/120/240 B/s, Hin- und Rücklauf; von vorn und
  hinten. Dazu je eine Datei, um den MP4-Leser und die Zeitlupenerkennung zu prüfen (Pixel 10 Pro XL, iPhone).
- **Referenz (Stufe 5)**: Datensätze mit Video und Kraftmessplatte/Markern für Laufen sind in
  `docs/r12/referenzdatensaetze.md` bewertet (BioCV: 200-B/s-Video, Zugang auf Anfrage; Fukuchi Laufen: Lizenz zu
  bestätigen) — beides Betreiberentscheidung.
- **Rechenzeit** des Bands auf dem Telefon messen (Node: bis 10,5 s bei 240 B/s seitlich).
- ~~**Speichern** von Perspektive, Winkeln, Seiten, Abschnitten~~: mit R12.9 (Schema 49, `gait.pro`) umgesetzt.
- **Maßstab** im Bild (bekannte Strecke oder Körpergröße) für Schrittlänge ohne Geschwindigkeit und vertikale
  Bewegung in cm: Konzept (Stufe 0).
- **Winkel beider Seiten**: Hin- und Rücklauf als zwei Videos, je Seite das kameranahe Bein (Stufe 0).
- **Mindestzahl der Doppelschritte** für Winkel fachlich prüfen (Dingenen 2018: ≥ 7 Schritte) — Freigabe nötig,
  weil das im Freien mit fester Kamera Winkel meist ausblendet.
- **R12.17-Prüfmodus**: Profil und Band je Video exportieren, damit Messfehler an echten Läufen zurückkommen.
