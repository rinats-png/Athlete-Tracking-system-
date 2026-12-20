# R13-B · Referenzdatensätze: Datenlage, Referenzqualität, Drop Jump

Stand 2026-12-20. Paket R13-B. Ergänzt [ermuedung-kniebeuge.md](ermuedung-kniebeuge.md)
(Zenodo 23979972, ausführlich). Code: `tools/motion-validation/referenz/`.
Kennzahlen: `docs/r13/referenz/*.json` (aggregiert, Pseudonyme).
Dashboard-Berichte (`art` uebersicht / verfahrensvergleich / videos):
`/home/user/kydon-daten/_ergebnisse/berichte/r13b-*.json`.

## 1. Grundsatz

Keiner der hier ausgewerteten Datensätze enthält Videos. Alle Ergebnisse
gelten deshalb nur für die **nachgelagerte KYDON-Logik**: Zähler,
Bewegungsmodell, Sprungereignisse, Winkel und Zeitbasis. Als Eingabe dienen
3D-Marker, die auf eine gedachte Kamera projiziert sind. Ausgewiesen wird
immer getrennt:

- „unverrauscht“: reine Geometrie;
- „verrauscht“: Gauß-Rauschen mit σ = 0,4 % der Bildhöhe, eine Annahme und
  kein gemessener Posenfehler.

**Fehler der Posenerkennung sind damit nicht gemessen.** Ausnahme seit
R13-B2: N und P vergleichen eine Körpererkennung mit einem Markersystem
(§4a). Ein Einzelhandy-Video mit MediaPipe gegen Marker fehlt weiter.

## 2. Datenlage je Datensatz

| Kennung | Marker | Video | Kraftmessplatte | Ereignismarken | ausgewertet |
|---|---|---|---|---|---|
| M-fatigue-squat (Zenodo 23979972) | 37, 100 Hz | nein | 2 Platten, 100 Hz | Beginn/Tief/Ende je Wdh. | **ja**, 11 Personen, 99 Sätze, 1492 Wdh. |
| O-dvj-vr (Zenodo 25172972) | Plug-in-Gait-ähnlich, 100 Hz (ASCII) | nein | Kombikanal 1000 Hz | keine, Kontakt aus der Platte | **ja**, siehe §4 |
| N-arkit-vicon (Zenodo 6527283) | Vicon 250 Hz + ARKit 60 Hz (2 iPads) | nein | nein | nein, selbst abgeleitet (auto_einzelmodell) | **ja** (R13-B2), 10 Personen, 160 Proben (80 Aufnahmen × 2 Geräte), siehe [arkit-vicon.md](arkit-vicon.md) |
| P-freemocap-validation (Zenodo 23041223) | Qualisys + MediaPipe/RTMPose/ViTPose, trianguliert (Parquet) | nein | nein | nein, Gangereignisse selbst abgeleitet | **ja** (R13-B2), 6 Personen, 24 Versuche, siehe [freemocap-qualisys.md](freemocap-qualisys.md) |
| Q-sana-landmarks | nur MediaPipe-Ausgaben | nein | nein | nein | nein: **keine Referenz**, für Validierung ungeeignet |

## 3. Referenzqualität (Kniebeugen, M)

Bevor KYDON verglichen wird, sind die Referenzen gegeneinander geprüft.
Werte aus der Testgruppe, die anderen Gruppen ähnlich:

| Prüfung | Bias | MAE |
|---|---|---|
| Beckentiefpunkt (Marker) gegen Autorenmarke „tief“ | +1,3 ms | 1,6 ms |
| Tiefpunkt Kraftmessplatte gegen Autorenmarke | +17 ms | 19 ms |
| Masse aus der Platte gegen Körper + Hantel | −1,2 kg | 1,2 kg |

**Einordnung:**

- Die Autorenmarken sind konsistent mit den Markern.
- Die Plattenreferenz läuft etwa 17 ms nach, durch die Filterung und die
  Lage des Schwerpunkts.
- Die Masse passt bis auf ≈ 2 %.

**Zuschnitt:** Alle Satzaufnahmen beginnen und enden mitten in der ersten bzw.
letzten Wiederholung. Folgen und Umgang damit stehen in
`ermuedung-kniebeuge.md`, §1.

## 4. Drop Jump gegen Kraftmessplatte (O-dvj-vr)

### 4.1 Daten und Aufbereitung (`o_vorbereiten.py`)

- **Datensatz:**
  - 28 Personen, davon ein Teil mit chronischer Sprunggelenkinstabilität;
  - Bedingungen: 30 cm real sowie VR 0/10/30/50 cm bei fester realer
    Fallhöhe;
  - je 4 Versuche.
- **Was gelesen wird:** die Vicon-ASCII-Dateien. Trajektorien 100 Hz in mm
  (z oben); Kraftmessplatte 1000 Hz, Kombikanal Fz.
- **Nicht gelesen:** die Teilnehmerliste (`participant log.xlsx`). Sie enthält
  Gesundheitsdaten.
- **Referenzereignisse:**
  - Kontakt bei |Fz| > 20 N, entprellt mit Mindestabschnitt 20 ms;
  - daraus Landung 1, Absprung, Landung 2;
  - Kontaktzeit, Flugzeit und Höhe = g·T²/8.

**Ausschlüsse, Entwicklung + Kalibrierung (437 Versuche):**

- **267 nutzbar.**
- Häufigste Ursache: 138 × Platte ohne Körpergewicht (< 300 N); die Person
  landete nicht auf der aufgezeichneten Platte.
- 20 × Datei nicht lesbar.
- 7 × zu wenige Marker, 3 × Marker fehlen.
- 1 × Platte schon zu Beginn belastet, 1 × keine Vorwärtsbewegung.

**Unbrauchbare Referenz, Subject28:** Alle Flugzeiten liegen bei 1,1–1,2 s,
also ≈ 1,7 m Sprunghöhe, und die Aufnahmen sind doppelt so lang wie üblich.
Die Zeitachse dieser Person ist vermutlich falsch skaliert. KYDON lehnt die
Versuche ebenfalls ab (`no_signals: no_stand`), deshalb gehen sie in keine
Fehlerkennzahl ein. Subject25 wird aus demselben Grund (`no_stand`, kein
ruhiger Stand erkannt) vollständig abgelehnt.

### 4.2 Verfahren (`o_auswerten.mjs`)

- **Kamera:** Querformat 1920 × 1080, vertikaler Bildwinkel 40°, 4,0 m
  Abstand, 1,0 m Höhe, Seitenansicht.
- **App-Kette:** `jumpClip({test: 'dj', timing: 'frame'})` →
  `detectJumpEvents` → `jumpReport` aus `src/domain/jump.ts`
  (JUMP_ANALYSIS_VERSION 0.2.0).
- **Varianten:**

| Variante | Bilder/s | Herkunft der Bilder |
|---|---|---|
| `seite_100` | 100 | Originalrate |
| `seite_50` | 50 | jedes zweite Bild |
| `seite_120i` | 120 | lineare Umtastung der 100-Hz-Marker |

- Zu `seite_120i`: Handys filmen Zeitlupe mit 120 oder 240 Bildern/s. Die
  Umtastung bringt **keine neue Information**, prüft aber die App-Logik
  oberhalb der Mindestbildrate. Hauptvariante ist `seite_120i_verrauscht`.
- **Personentrennung:** Seed 20261220, `split-o.json`.

| Gruppe | Personen im Split | davon mit nutzbaren Versuchen |
|---|---|---|
| Entwicklung | 18 | 12 |
| Kalibrierung | 4 | 2 |
| Test | 6 | 4 |

- **Einfrieren:** Verfahren eingefroren mit Hash **132a3b5635e2c366**. Die
  Testgruppe wurde einmal ausgewertet.

### 4.3 Ergebnisse (Test: 4 Personen, 80 Versuche)

| Größe | 120i unverrauscht | 120i verrauscht |
|---|---|---|
| erkannt | 59/80 (20 × `no_stand` Subject-weise, 1 × kein Flug) | 59/80 |
| Landung 1, Bias / MAE | −2,9 / 7,5 ms | −2,1 / 7,7 ms |
| Absprung, Bias / MAE | −17,4 / 17,6 ms | −9,5 / 10,4 ms |
| Landung 2, Bias / MAE | −4,9 / 5,6 ms | −4,3 / 6,8 ms |
| Kontaktzeit: angezeigt / Bias / MAE / P95 | 58 / −8,5 / 14,0 / 79 ms | 54 / −4,3 / 9,3 / 22 ms |
| Kontaktzeit: Referenz im KYDON-Band | 50/58 | 54/54 |
| Flugzeit: angezeigt / Bias / MAE / P95 | 44 / +12,3 / 14,6 / 35 ms | **0** (alle verweigert: `band`) |
| Sprunghöhe: Bias / MAE / P95 | +1,9 / 2,2 / 4,9 cm | – |
| Flugzeit: Referenz im KYDON-Band | 40/44 | – |

**Entwicklung (12 Personen, 229 Versuche), Hauptvariante:**

- Kontaktzeit MAE 15,3 ms, Referenz im Band 172/180.
- Flugzeit stets verweigert (200 × `band`).
- Unverrauscht: Flugzeit MAE 15,5 ms, Höhe +1,9 cm Bias.

**Kalibrierung:** Die festen Versätze aus der Kalibriergruppe (nur 2 Personen)
haben die Kontaktzeit im Test **verschlechtert**, MAE 13,8 statt 9,3 ms. Es
gilt das unkalibrierte Ergebnis.

### 4.4 Befunde zur KYDON-Sprunglogik

1. **Bildrate genau an der Grenze.** `jumpTiming` vergleicht
   `realFps < JUMP_MIN_FPS` ohne Toleranz.
   - Bei genau 100 Bildern/s ergibt der Median der Bildabstände je nach
     Gleitkommarundung 99,999… oder 100,000…
   - Folge: 107 von 185 erkannten Entwicklungsversuchen und 26/59 im Test
     werden als „zu langsam“ abgelehnt (`timing`), die übrigen nicht.
   - Ob ein Wert angezeigt wird, hängt also vom Zufall der Rundung ab.
   - Bei 120 Bildern/s tritt das nie auf.
   - **Vorschlag, nicht umgesetzt:** eine kleine relative Toleranz, z. B.
     `realFps < JUMP_MIN_FPS * (1 - 1e-6)`. Echte Handyraten (120/240) sind
     nicht betroffen. Deshalb habe ich `src` nicht angefasst; die Entscheidung
     liegt bei der Sprunglogik.
2. **Flugzeit bei Rauschen nie angezeigt.**
   - Bei σ = 0,4 % Bildhöhe wird das Unsicherheitsband der Absprung- und
     Landezeitpunkte so breit, dass 2·u/T > 10 % gilt. Die Flugzeit wird dann
     korrekt zurückgehalten (Regel 7).
   - Ohne Rauschen wird sie gezeigt und liegt in 40/44 Fällen im Band.
   - Bewertung: Die Zurückhaltung ist regelkonform. Ob das reale
     Posenrauschen bei 120/240 Bildern/s ebenso groß ist, lässt sich ohne
     Videos nicht prüfen.
3. **Absprung zu früh.** Der Absprung wird systematisch 10–17 ms vor dem
   Lösen von der Platte erkannt; die Landungen liegen nur 2–5 ms zu früh.
   - Die Flugzeit fällt dadurch zu lang aus (+12 ms) und die Höhe um etwa
     +2 cm zu hoch.
   - Die Kontaktzeit fällt zu kurz aus (−4 bis −9 ms).
4. **Zu wenig Bilder.** Bei 50 Bildern/s ist die Ablehnung erwartungsgemäß
   vollständig (`timing`).

### 4.5 Fehler nach Kategorien (Drop Jump)

| Kategorie | Befund |
|---|---|
| Posenerkennung | nicht gemessen (keine Videos) |
| Bewegungsregel / Ereigniserkennung | Absprung 10–17 ms zu früh; Stand nicht erkannt bei 1 von 4 Testpersonen (`no_stand`) |
| Wiederholungszählung | nicht zutreffend (ein Sprung je Versuch); kein Fehlalarm durch Zusatzflüge im Test |
| Winkelberechnung | nicht geprüft |
| Zeitliche Auswertung | Kontaktzeit MAE 9–14 ms; Flugzeit MAE 15 ms (unverrauscht); Grenzfall 100 Bilder/s |
| Perspektiverkennung | nicht geprüft (nur Seitenansicht) |

## 4a. Posenerkennung gegen Markersystem (R13-B2)

Je Datensatz eine eigene Seite: [arkit-vicon.md](arkit-vicon.md) und
[freemocap-qualisys.md](freemocap-qualisys.md). Beide Datensätze wurden
nach Personen getrennt, das Verfahren eingefroren (Hash) und der Test einmal
ausgewertet.

| | N: ARKit gegen Vicon (Test 3 Personen) | P: FreeMoCap gegen Qualisys (Test 2 Personen) |
|---|---|---|
| Erkennung | Einzelgerät (iPad), 3D aus ARKit | mehrere Kameras, trianguliert (Untergrenze) |
| Gelenkwinkel Raum, MAE | 8–37° je Übung, Kniebeuge Knie 31°, Hüfte 37° | 1–8° |
| Bildpunkte, MAE in % der Rumpflänge | 33–44 % | 5–6 % |
| Annahme R13-B (σ = 0,4 % Bildhöhe) | 3,5–5 %, also **8- bis 10-fach zu klein** | 3 %, also etwa die Hälfte |
| KYDON-Zählung F1 (Hauptregel) | Vicon 0,56–0,93, ARKit 0–0,91 | Negativkontrolle: Stehen 0 Zählungen; Laufen bei 2,0 teils als Kniebeuge gezählt |
| KYDON-ROM aus der Handy-Erkennung | Kniebeuge −50 bis −64° gegen KYDON aus Vicon | – |
| Laufkette | – | Schrittfrequenz MAE 0,26/min für alle Systeme; Kontaktzeit bei 30 Bildern/s korrekt nicht gezeigt |

**Folge für R13-B:** Die Ergebnisse „verrauscht“ aus §3 und §4 sowie aus
`ermuedung-kniebeuge.md` sind keine Obergrenze für ein echtes Handy. Eine
reale Handy-Erkennung kann um ein Vielfaches stärker abweichen.

## 5. Lizenz und Namensnennung

| Datensatz | Urheber | DOI | Lizenz |
|---|---|---|---|
| Motion capture, ground reaction forces and knee extension strength during repeated dumbbell squats to fatigue (V4, 2026) | Michaud, Florian; Artikel: Michaud, Katwal, Porzio, Cuadrado | 10.5281/zenodo.23979972 | CC BY 4.0 |
| A multimodal biomechanics and electromyography dataset of drop vertical jump under virtual-reality visual height perturbations in individuals with and without chronic ankle instability (V4, 2026) | Zang, Wanli; Wu, Jiarong | 10.5281/zenodo.25172972 | CC BY 4.0 |

**Bearbeitung:** Marker auf 33 Punkte abgebildet, projiziert, teils verrauscht
und umgetastet; Kraftmessplatten gefiltert, integriert bzw. zu Kontaktphasen
verdichtet.

**Was im Repo liegt:** nur Code, Prüffälle, Doku und aggregierte Kennzahlen mit
Pseudonymen. Keine Rohdaten, keine Einzelwerte, keine Gesundheitsangaben.

Ein Lizenzregister `docs/r13/lizenzen.md` gibt es auf dieser Basis noch nicht.
Die beiden Zeilen oben sind zur Übernahme ins Register von R13-D gedacht.

## 6. Offen

- N und P sind ausgewertet (R13-B2, §4a). Offen bleibt ein Vergleich
  Einzelhandy-Video (MediaPipe) gegen Marker; keiner der Datensätze liefert ihn.
- Vorschläge aus R13-B2 (Ansichtsschwelle, `armsStraight`, Kadenzband,
  Laufen gegen Kniebeuge): siehe `arkit-vicon.md` §10 und
  `freemocap-qualisys.md` §9.
- Q-sana: hat keine Referenz und ist für eine Validierung ungeeignet.
- Vorschlag `KNEE_AND_HIP` für Goblet- und Frontkniebeugen: siehe
  `ermuedung-kniebeuge.md`, §3.
- Vorschlag Toleranz `JUMP_MIN_FPS`: siehe §4.4.
- Beide Vorschläge brauchen eine Entscheidung der Fachlogik.
