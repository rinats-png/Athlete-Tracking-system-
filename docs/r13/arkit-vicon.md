# R13-B2 · Handy-Körpererkennung (ARKit) gegen Markersystem (Vicon)

Stand 2026-12-20. Paket R13-B2. Datensatz **N-arkit-vicon** (Zenodo
6527283, CC BY 4.0). Code: `tools/motion-validation/referenz/n_vorbereiten.py`,
`n_auswerten.mjs`, `gemeinsam.mjs`. Kennzahlen:
`docs/r13/referenz/n-arkit-vicon-{entwicklung,kalibrierung,test}.json`
(aggregiert, Pseudonyme Sub0–Sub9, keine Rohreihen). Rohwerte nur unter
`/home/user/kydon-daten/_ergebnisse/r13b2/N/`.

## 1. Was vorliegt

| | |
|---|---|
| Personen | 10 (Sub0–Sub9) |
| Übungen | 8: Kniebeuge, Ausfallschritt vorwärts, einbeiniges Kreuzheben, seitliche Kniebeuge, Hampelmann, Seitheben, Reverse Fly, Beinstrecken-Crunch |
| Handy-Erkennung | Apple ARKit (Körperverfolgung, 3D), 2 iPads gleichzeitig: frontal und 30° von links, 60 Hz |
| Referenz | Vicon Plug-in Gait, 250 Hz, Gelenkzentren (mm) |
| Videos | **keine**. Bilder wurden nicht angesehen, es gibt keine. |
| Ereignismarken | keine. Wiederholungen selbst abgeleitet (§3). |

Was ARKit exportiert und was das bedeutet:

- **Gelenke relativ zur Wurzel.** Die Wurzel steht immer bei 0/0/0. Die
  Bewegung des Beckens im Raum fehlt im Export.
- **Festes Schablonenskelett.** Alle Personen haben in ARKit dieselben
  Segmentlängen: Oberschenkel 0,421 m, Unterschenkel 0,457 m,
  Schulterbreite 0,179 m, Hüftbreite 0,201 m. In Vicon liegen sie bei
  0,37–0,43 m, 0,40–0,47 m, 0,25–0,32 m und 0,14–0,21 m.
  Geprüft an den 5 Entwicklungspersonen.
- **Fehlende Spalten.** Beim seitlichen iPad fehlen bei 7 von 10 Personen die
  Ellbogenspalten; die Hände sind vorhanden.
- Vicon: Sub7, Ausfallschritt ohne Kopfsegment.

## 2. Zeitabgleich und Umtastung

- **Zeitabgleich.** Die Startzeiten stammen aus der Uhrzeit (ARKit) und der
  Vicon-Steuerdatei.
  - Fein abgeglichen wird über Kreuzkorrelation einer lageunabhängigen
    Winkelsumme: bei Beinübungen Knie und Hüfte, bei Armübungen Ellbogen und
    Schulter.
  - Raster 60 Hz, ±6 s, Parabel-Feinung.
- **Befund.** Die Vicon-Startzeit springt je Aufnahme um 0,6–5,9 s. Die
  beiden iPad-Uhren stehen zueinander fest (Abstand ≈ 0,22 s). Deshalb
  werden je Aufnahme beide Geräte über diesen Abstand gekoppelt
  („beide Geräte“). Fehlt beim seitlichen Gerät ein Einzelversatz, gilt der
  frontale.
- **Güte (Test).**
  - Kreuzkorrelation r im Median 0,946, Minimum 0,63, keine Probe unter 0,5.
  - Kopplungsrest beider Geräte: Median 13 ms, P95 90 ms.
  - Entwicklung: Median 0,945; 2 von 80 Proben unter 0,5.
- **Umtastung.** Vicon wird linear auf die ARKit-Zeitpunkte interpoliert.
  Lücken bis 0,2 s werden überbrückt.
  - KYDON bekommt jedes zweite ARKit-Bild (30 Bilder/s, echte Zeitachse,
    Lücken bleiben Lücken) und je 1 s Stand davor und danach.
  - Posenkennzahlen: jedes vierte Bild (15 Hz).

## 3. Referenzwiederholungen (auto_einzelmodell, nicht referenztauglich)

- **Signal je Übung, aus Vicon:**
  - Beckenhöhe: Kniebeuge, Ausfallschritt, seitliche Kniebeuge
  - Kopfhöhe: einbeiniges Kreuzheben
  - Handhöhe: Seitheben, Hampelmann
  - Handabstand: Reverse Fly
  - Kniehöhe: Crunch
- **Verfahren:** Butterworth 1,5 Hz, Extrema mit Prominenz 35 % (P2–P98),
  Abstand 0,8 s, Beginn und Ende an den Gegenextrema.
  - Fest vor der Auswertung, ohne KYDON-Bezug.
  - Herkunft `auto_einzelmodell`, nicht menschlich geprüft.
- **Selbstprüfung:** Dieselbe Vicon-Aufnahme liegt in beiden Gerätefenstern.
  - Test: 23 von 24 Paaren haben dieselbe Anzahl, 97,6 % gemeinsame Extrema.
  - Entwicklung: 29 von 40 Paaren, 94,8 %.
- **Umfang Test:** 3 Personen (Sub4, Sub5, Sub9), 48 Proben, 24
  Vicon-Aufnahmen, 211 Referenzwiederholungen, 101 380 Bilder bei 60 Hz.
- **Umfang Entwicklung:** 5 Personen, 80 Proben, 342 Wiederholungen,
  181 380 Bilder.

## 4. Personentrennung und Einfrieren

| | |
|---|---|
| Seed | 20261220 (`split-n.json`) |
| Entwicklung | Sub0, Sub2, Sub3, Sub7, Sub8 |
| Kalibrierung | Sub1, Sub6 |
| Test | Sub4, Sub5, Sub9 |

- **Verfahrens-Hash `9b6bcca438b89155`** (`verfahren-n.json`). Er umfasst
  den Code, die Vorbereitung, die KYDON-Quellen und die Kalibrierung.
- Der Test lief einmal danach.
- **Kalibrierung:** mittlerer Versatz je Gelenk und Achse
  (`kalibrierung-n.json`). Er wird nur berichtet und in keine KYDON-Rechnung
  eingesetzt.
- **Offenlegung:** Vor der Ziehung der Gruppen geöffnet wurden:
  - Sub1 (heute Kalibrierung): Kniebeuge und einbeiniges Kreuzheben, für
    Synchronisations- und Rahmentest.
  - Sub3 (heute Entwicklung): Kniebeuge, seitliches Gerät.
  - Alle Personen, auch die Testpersonen Sub4, Sub5, Sub9: nur geprüft, ob
    die Spalten im seitlichen Gerät vorhanden sind (Seitheben).
  - Ausgewertet wurde dabei nichts.

## 5. Zwei Darstellungen von ARKit

- **`arkit`:** ARKit-Glieder je Bild starr auf den Vicon-Rumpf gelegt
  (Kabsch über beide Schultern und Hüften).
  - Damit stimmen Lage und Beckenbewegung, und gemessen wird nur die
    Körperhaltung.
  - Die vier Rumpfpunkte sind dadurch geschönt.
  - Die Hypothese, der ARKit-Rahmen sei ein fester Kurs- oder Beckenrahmen,
    passte an Sub1 und Sub3 nicht sauber.
- **`arkitpur`:** ARKit allein. Die Wurzel steht fest im eigenen
  Körpersystem, so wie die Datei vorliegt. Die Beckenbewegung fehlt.
- **Gegenproben:** `vicon` (unverrauscht) und `vicon_verrauscht`
  (σ = 0,4 % der Bildhöhe, die Annahme aus R13-B).

## 6. Ergebnisse Posenerkennung (Test, 3 Personen)

### 6.1 Gelenkwinkel im Raum, ARKit − Vicon

Werte in Grad: MAE (Bias; P95), Mittel aus links und rechts.

| Übung | Gerät | Knie | Hüfte | Ellbogen | Schulter |
|---|---|---|---|---|---|
| Kniebeuge | frontal | 31 (+20; 79) | 37 (+36; 94) | 30 (−28; 72) | 29 (−22; 76) |
| Kniebeuge | 30° | 26 (+15; 58) | 30 (+30; 72) | 31 (−29; 57) | 30 (−22; 59) |
| Ausfallschritt | frontal | 15 (+12; 30) | 18 (+8; 48) | 27 (−26; 47) | 8 (−3; 18) |
| Einbein. Kreuzheben | frontal | 10 (−1; 22) | 13 (+6; 46) | 14 (−13; 26) | 10 (+3; 20) |
| Seitliche Kniebeuge | frontal | 18 (+6; 36) | 30 (+30; 55) | 40 (−39; 80) | 27 (−23; 58) |
| Hampelmann | frontal | 14 (+4; 36) | 8 (+6; 21) | 8 (+2; 18) | 8 (+4; 16) |
| Seitheben | frontal | 15 (−14; 18) | 3 (+1; 8) | 9 (−7; 18) | 7 (+3; 15) |
| Reverse Fly | frontal | 15 (+9; 36) | 29 (+27; 52) | 10 (−2; 29) | 16 (−7; 33) |
| Crunch | frontal | 15 (−5; 34) | 11 (−1; 32) | 20 (+14; 50) | 29 (−25; 58) |

Was die Tabelle zeigt:

- **Kniebeugen stark gestaucht.** ARKit beugt das Knie bei Kniebeugen weit
  weniger als Vicon. Der Kniewinkel unten liegt bei Vicon bei 30–60°, bei
  ARKit bei 57–113° (P2, Entwicklung).
- **Verlauf stimmt grob.** Die Korrelation des Kniewinkelverlaufs liegt bei
  0,55–0,95.
- **Kein Seitentausch.** Der linke ARKit-Punkt liegt näher am linken
  Vicon-Punkt als am rechten.
- **Gestreckte Gelenke versetzt.** Bei gestreckten Gelenken bleibt ein fester
  Versatz: Beim Seitheben zeigt das stehende Knie −14°.

### 6.2 Gelenkpunkte im Raum nach Rumpfanlage

Median der Übungen, MAE in mm, frontal / 30°:

| Gelenk | MAE |
|---|---|
| Schultern | 82 / 79 |
| Hüften | 54 / 55 (durch die Anlage geschönt) |
| Ellbogen | 182 / 165 |
| Handgelenke | 197 / 219 |
| Knie | 195 / 197 |
| Sprunggelenke | 356 / 301 |
| Kopf | 209 / 220 (anders definiert: ARKit-Kopf ≠ Vicon-Kopfsegment) |

Bei der Kniebeuge liegen die Sprunggelenke rund 370 mm daneben. Das passt
zur gestauchten Beugung: Ein Fehler von 50° am Oberschenkel von 0,42 m
ergibt etwa 350 mm.

### 6.3 Im Bild (gleiche gedachte KYDON-Kamera für beide Systeme)

| Größe | ARKit | Vicon verrauscht (Annahme R13-B) |
|---|---|---|
| Punktabweichung, MAE in % der Rumpflänge | 33–44 % (P95 96–124 %) | 3,5–5,1 % (P95 7–14 %) |
| Kniewinkel 2D Kniebeuge, MAE | 31° (P95 81°) | 2,8° (P95 7°) |
| Kniewinkel 2D Ausfallschritt, MAE | 14° (P95 30°) | 2,9° (P95 7°) |

**Die Rauschannahme von R13-B (σ = 0,4 % Bildhöhe) unterschätzt den Fehler
dieser Handy-Erkennung um etwa das Acht- bis Zehnfache.** Die Ergebnisse
„verrauscht“ aus R13-B sind deshalb keine Obergrenze für ein echtes Handy.

### 6.4 Winkelberechnung selbst (2D gegen 3D, fehlerfreie Punkte)

| Ansicht | Kniebeuge, Knie MAE | Bias |
|---|---|---|
| seitlich | 1,3° (P95 5,5°) | |
| frontal | 32° | +32° |

Von vorn ist der Kniewinkel nicht messbar. KYDON lehnt die Ansicht für
Kniebeugen dort korrekt ab.

## 7. Durchschlag auf KYDON (Test, gleiche Projektion)

Hauptansicht der Regel, Gerät frontal. F1 gegen die Referenzwiederholungen.

| Übung (Regel) | Vicon | ARKit | ARKit ohne Beckenbewegung | ROM ARKit − Vicon (KYDON) |
|---|---|---|---|---|
| Kniebeuge (`back_squat`, seitlich) | 0,93 | 0,82 | **0** (`hipDescends` × 22) | −60° |
| Ausfallschritt (`lunge`) | 0,91 | 0,67 (`feetStayDown` × 12) | 0 | −17° |
| Einbein. Kreuzheben (`hip_hinge`, Ersatz) | 0,87 | 0,87 | 0,87 | −25° |
| Seitliche Kniebeuge (`back_squat`, Ersatz) | 0 (passt nicht) | 0 | 0 | – |
| Hampelmann (`jumping_jack`, frontal) | 0,70 (`armsStraight` × 14) | 0,91 | 0,91 | −31° |
| Seitheben (`jumping_jack`, Ersatz) | 0,56 | 0,54 | 0,58 | −22° |
| Reverse Fly (`butterfly`, Ersatz) | 0,19 | 0 | 0,97, aber Umkehrpunkt-MAE 750 ms: keine echte Übereinstimmung, Ursache offen | – |

Gerät 30°, Regel seitlich:

| Übung | Vicon | ARKit |
|---|---|---|
| Kniebeuge | 0,93 | 0,87 (ROM −50°) |
| Ausfallschritt | 0,91 | **0** (`feetStayDown` × 29) |

**Umkehrpunkt (Kniebeuge, seitlich), MAE gegen die Referenz:**

| Quelle | MAE |
|---|---|
| Vicon | 14 ms |
| Vicon verrauscht | 46 ms |
| ARKit (frontales Gerät) | 260 ms |
| ARKit (30°-Gerät) | 25 ms |

**Ansichtserkennung (`estimateView`):**

- Von vorn erkennt KYDON bei Vicon-Punkten „front“ (90 %).
- Bei ARKit-Punkten derselben Kamera erkennt KYDON nur in 7 % „front“ und
  sonst „unclear“, beim Hampelmann 96 % „unclear“.
- Ursache: Die ARKit-Schulterpunkte liegen enger (0,18 m gegen 0,25–0,32 m),
  das Verhältnis Schulterbreite zu Rumpf fällt unter die Schwelle.
- Der Hampelmann wird trotzdem gezählt, weil die Regel die Ansicht nicht
  verlangt.

**Triviale Grundlinie:** Der Median der Wiederholungen je Übung im eigenen
Kollektiv trifft bei der Kniebeuge 2 von 3 Aufnahmen genau, beim
Ausfallschritt 3 von 3. Optimistisch, weil der Median aus derselben Gruppe
stammt. KYDON trifft bei keiner Aufnahme die Referenzzahl genau.

- **Zu viel gezählt bei Vicon.** KYDON zählt mit Vicon bei Kniebeuge und
  Ausfallschritt je Satz 1–2 mehr als die Referenz.
- **Ursache offen.** Unklar ist, ob die Referenz Randwiederholungen auslässt
  (Prominenzschwelle) oder ob KYDON doppelt zählt.
- **Nicht geklärt, nicht angepasst.** Ohne Video lässt sich das nicht
  entscheiden. Deshalb wurde nichts angepasst.

## 8. Fehler nach Kategorien

| Kategorie | Befund (Test) |
|---|---|
| Posenerkennung | ARKit: Gelenkwinkel MAE 8–37° je Übung, bei Kniebeugen am größten (gestauchte Beugung, festes Schablonenskelett). Bildpunkte ≈ 34–44 % der Rumpflänge, etwa das Zehnfache der R13-B-Annahme. |
| Bewegungsregel | Ohne Beckenbewegung (ARKit-Export) scheitern alle Kniebeugen und Ausfallschritte an `hipDescends`. ARKit-Füße verletzen beim Ausfallschritt `feetStayDown`. Mit Vicon verwirft `armsStraight` beim Hampelmann 14 von 26 Wiederholungen (Referenzarme leicht gebeugt). |
| Wiederholungszählung | F1 Vicon 0,56–0,93, ARKit 0–0,91; kein Satz exakt. |
| Winkelberechnung | Seitlich 1,3° (2D gegen 3D); frontal für Kniewinkel ungeeignet (Bias +32°, korrekt abgelehnt). Der ROM aus ARKit ist bei Kniebeugen um 50–64° zu klein. |
| Zeitliche Auswertung | Umkehrpunkt Vicon 14 ms, ARKit 25–260 ms; Zeitabgleich der Referenz selbst: Kopplungsrest 13 ms Median. |
| Perspektiverkennung | Seitlich stabil (≥ 99 % „side“). Von vorn bei ARKit-Punkten fast immer „unclear“ (andere Schulterdefinition). Die 30°-Ansicht wird bei Vicon als „front“ (58–95 %) oder „unclear“ (Ausfallschritt 93 %) eingestuft. |

## 9. Was für KYDONs Kamera gilt und was nicht

- **Gilt:**
  - Eine Handy-Körpererkennung kann sich systematisch und stark vom
    Markersystem unterscheiden.
  - Feste Skelettmaße, gestauchte Beugung und fehlende Beckenbewegung
    schlagen direkt auf Zählung, ROM und Ansicht durch.
  - Die R13-B-Rauschannahme ist zu optimistisch.
- **Gilt nicht:**
  - KYDON nutzt MediaPipe im Browser, nicht ARKit. Die Zahlen sind kein
    Messfehler von KYDON.
  - Sie zeigen, wie groß der Fehler einer realen Handy-Erkennung sein kann,
    und welche KYDON-Regeln darauf empfindlich reagieren.
  - Ein echter MediaPipe-gegen-Marker-Vergleich mit Einzelhandy-Video fehlt
    weiter.

## 10. Vorschläge (nicht umgesetzt, `src` unverändert)

1. **Ansichtsschwelle prüfen.** Die Schwelle in `estimateView` gegen
   Schulterpunkte anderer Modelle prüfen (Verhältnis Schulterbreite zu Rumpf).
   ARKit fällt mit 0,18 m Schulterbreite fast immer auf „unclear“.
   Erst prüfen, ob MediaPipe ähnlich schmale Schultern liefert. Dazu sind
   Videos nötig.
2. **`armsStraight` beim Hampelmann.** Die Regel verwirft mit Markerpunkten
   54 % der Wiederholungen (Test 14/26). Prüfen, ob die Schwelle für
   natürlich leicht gebeugte Arme zu streng ist. Die Referenz ist nicht
   menschlich geprüft.

Beide brauchen eine Entscheidung der Fachlogik und eine Prüfung gegen
Verwechslungen.

## 11. Namensnennung

Reimer, Lara Marie; Kapsecker, Maximilian; Fukushima, Takashi; Jonas,
Stephan M. (2022): *Evaluating 3D Human Motion Capture using Apple ARKit
against the Vicon System: A Dataset*, Zenodo,
doi:10.5281/zenodo.6527283, Version 1.0.0, CC BY 4.0.
Artikel: Appl. Sci. 12(10):4806.

**Bearbeitung:**

- Gelenke auf 33 Punkte abgebildet
- zeitlich abgeglichen und umgetastet
- ARKit starr auf den Vicon-Rumpf gelegt
- projiziert, teils verrauscht
- Wiederholungen automatisch abgeleitet
