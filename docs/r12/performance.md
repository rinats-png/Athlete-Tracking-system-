# R12.16 – Produktqualität und dauerhafte Leistungsfähigkeit, Teil 1

Stand: 20.12.2026, Zweig `worktree-agent-ad319dc2f8d653f62` (Basis
`kydon-redesign` 9aa7b79). Bezug ist der R11-Endstand 0f588f4 (R11.13),
gemessen mit denselben Verfahren wie [R11.7](../r11/performance.md).

- Messdaten: `design/redesign/r12/performance/`
- Messungen (keine Prüfung, schreiben JSON): `mockups/r12-bundle.mjs`,
  `mockups/r12-chunks.mjs`, `mockups/r12-performance.spec.ts`,
  `mockups/r12-lecks.spec.ts`, `scripts/r12/gaitBandBench.ts`
- Prüffälle (Leitplanken gegen den Rückfall):
  `tests/r12Performance.spec.ts` (ohne Seite, `KYDON_NO_SERVER=1`),
  `tests/r12PerformanceLecks.spec.ts`, `tests/r12PerformanceA11y.spec.ts`

**Alle Zeiten in diesem Bericht sind Messungen am Prüfbau im
Headless-Chromium, nicht auf einem Telefon.** Die Telefonmessung (Akku,
Wärme, echte Kamera) gehört zu Teil 2 (Abschnitt 10).

## 1. Umgebung

| | |
|---|---|
| Browser | Chromium 158.0.8127.88 (Playwright, headless) |
| Viewport | 412 × 915 CSS-px, Faktor 2, Touch (Projekt `phone`); Sprachprüfung 360 × 780 |
| CPU | Intel Xeon @ 2,30 GHz, 4 Kerne, 16 GB, **mit anderen Agenten geteilt** |
| Drosselung | CDP `Emulation.setCPUThrottlingRate` = 4 (wie R11.7) |
| Bau R12 | `scripts/pruefbau.sh /tmp/kydon-r1216-dist` (`VITE_TRAINING_PLAN=preview`), Port 4317 |
| Bau R11 | `git archive 0f588f4`, gleiche Schalter, `/tmp/kydon-r1216-r11-dist` |
| Netz | lokal; Service Worker blockiert (ausser im Offline-Fall), Supabase abgewiesen |

**Last.** Während der Messungen lag die Last (`os.loadavg`, 1 min) zwischen
1,6 und 12,6; sie steht je Lauf im JSON (`lastBeginn`, `lastEnde`, `last`).
Absolute Zeiten sind deshalb verrauscht. Belastbar sind die
lastunabhängigen Grössen: Bytes, Anfragen, Module, Heap, DOM-Zähler,
offene Ressourcen.

## 2. Ladevolumen und Start

### 2.1 Bündel (gemessen an den Bauten, `buendel.json`)

gz = gzip Stufe 9, br = Brotli Stufe 11; KB = 1 024 Byte.

| Grösse | R11 roh / gz / br | R12 roh / gz / br | Δ gz |
|---|---|---|---|
| Einstieg `index-*.js` | 1 261 / 378 / 313 | 1 265 / 379 / 314 | +1 |
| **Startpaket** (theme-init + Einstieg + CSS) | 1 392 / 403 / 334 | 1 396 / 404 / 335 | **+1** |
| alle JS-Dateien | 381 Dateien, 9 937 / 3 277 / 2 853 | 385 Dateien, 10 248 / 3 384 / 2 946 | +107 |
| CSS | 130 / 25 / 20 | 130 / 25 / 20 | 0 |
| Teilpakete der Bewegungsanalyse (zusammen) | 253 / 86 / 75 | 386 / 130 / 115 | +44 |
| Vorabspeicher des Service Workers | 441 Einträge, 11 916 / 5 104 / 4 671 | 445 Einträge, 12 228 / 5 210 / 4 764 | +106 |

Neu in R12: `JumpAnalysisScreen` 46/15 KB, gemeinsames Teilpaket
`videoPose` (Lauf- und Sprungrechnung, `gait.ts`, Signale) 26/10 KB,
`videoFrames` 3/1 KB. Gewachsen: `repCounter` (Bewegungsmodelle) 18 → 46 KB
(+9 gz), `RunAnalysisScreen` 40 → 60 KB (+6 gz), je Sprachdatei
`<l>.extra` rund +21 KB (+7–8 gz) — die Sprachdatei lädt nur die gewählte
Sprache.

**Modelle und WASM** liegen nicht im Vorabspeicher (`globIgnores`
`mediapipe/**`, `models/**`), sondern im Laufzeit-Cache `pose` beim ersten
Gebrauch: `pose_landmarker_full.task` 9,4 MB, `pose_landmarker_lite.task`
5,8 MB, `vision_wasm_internal.wasm` 13,0 MB. Die Erkennungsbibliothek
(`vision_bundle`, 142/43 KB) ist ein eigenes Teilpaket.

Der Vorabspeicher enthält alle Bewegungs-Teilpakete (130 KB gz). Jede
Installation lädt sie einmal im Hintergrund, auch wer die Bewegungsanalyse
nie öffnet — dafür kommen die Bildschirme ohne Netz (Abschnitt 3).

### 2.2 Was im Startpaket steckt (`startpaket-module.json`)

Modulliste des Einstiegs (alle statisch aus `src/main.tsx` erreichten
Module, aus dem Bau gelesen mit `mockups/r12-chunks.mjs`): R11 307, R12 309
Module. Neu sind genau zwei:

- `src/routes/RouteError.tsx` und `src/components/ui/EmptyState.tsx` —
  **begründet**: die Fehleransicht muss erscheinen, wenn ein nachgeladenes
  Teilpaket nicht ankommt; sie kann deshalb selbst nicht nachgeladen werden.

**Keine Bewegungslogik im Start:** kein Modul aus `motionModels`,
`skeleton`, `gait*`, `barPath*`, `jump*`, `repCounter`, `lib/pose`,
`lib/videoFrames`, `lib/videoPose`, `features/motion`, keine
`@mediapipe/*`. Leitplanke: `tests/r12Performance.spec.ts` › «die
Bewegungsanalyse lädt nicht mit dem Start» (statischer Importgraph aus
`src/main.tsx`, mit Gegenprobe der Erkennung).

### 2.3 Start (CDP 4×, Telefonprofil, je 5 Starts kalt und warm)

Drei Messpaare R11/R12 unter verschiedener Last (`start-r11*.json`,
`start-r12*.json`). Kalt = Browser-Cache geleert.

| Messgrösse | R11 | R12 |
|---|---|---|
| Anfragen bis zur ersten Ansicht (Dokument eingerechnet) | 7 | 7 |
| KB bis zur ersten Ansicht | 408 | 409 |
| Anfragen / KB bis Ruhe, leerer Bestand | 13 / 594 | 13 / 603 |
| Anfragen / KB bis Ruhe, 1 000 Einheiten | 15 / 626 | 15 / 634 |
| JS-Heap nach dem Start, leer / 1 000 | 8,7 / 11,8 MB | 8,8 / 11,9 MB |
| Paar 1 (Last 1,6–6): leer kalt, Ruhe Median | 772 ms | 763 ms |
| Paar 1: leer kalt, erste Darstellung (FCP) Median | 580 ms | 528 ms |
| Paar 3 (Last 4–7): leer kalt, Ruhe Median | 746 ms | 785 ms |
| Paar 3: 1 000 kalt, Ruhe Median | 872 ms | 1 007 ms |
| Long Tasks beim Start, leer, Paare 1 und 3: Summe / längste (Median) | 320–348 / 172–176 ms | 322–351 / 172–193 ms |

Der Zuwachs bis Ruhe (+9 KB) ist die gewachsene Sprachdatei. Die Zeiten
unterscheiden sich innerhalb der Streuung: Paar 2 lief unter Last 7–12
und taugt nicht zum Vergleich (R11 1 523 ms, R12 1 142 ms Ruhe leer kalt),
die kleinsten Ruhezeiten mit 1 000 Einheiten lagen bei R11 822–1 316 ms,
bei R12 810–1 662 ms. Am Startweg selbst hat sich nur `App.tsx` (Fehleransicht
an jeder Route) geändert. **Ergebnis: der Start ist unverändert.**

### 2.4 Erster Besuch der neuen Bildschirme (4×, nach warmem Start)

| Bildschirm | R11 bis Überschrift / Dateien / KB | R12 bis Überschrift / Dateien / KB | Long Tasks |
|---|---|---|---|
| `/plan/hantelweg` | 378–388 ms / 10 / 49 | 369–451 ms / 12 / 54 | 0 |
| `/training/laufanalyse` | 386–496 ms / 9 / 21 | 361–518 ms / 13 / 39 | 0 |
| `/plan/sprung` | – (neu) | 384–419 ms / 14 / 41 | 0 |

Heap danach 9,0–9,7 MB. **Kein Bildschirm fordert beim Öffnen ein Modell,
die WASM-Datei oder die Erkennungsbibliothek an** (auch `/plan/kamera`
nicht); erst «Auswerten» bzw. die Übungswahl lädt sie. Prüffall:
`tests/r12PerformanceLecks.spec.ts` › «kein Modell und keine
Erkennungsbibliothek beim Öffnen» (zusätzlich zu den Fällen in
`gait.spec.ts` und `jumpScreen.spec.ts`).

## 3. Ohne Netz

Nach installiertem Service Worker kommen `/plan/hantelweg`, `/plan/sprung`
und `/training/laufanalyse` ohne Netz, ohne Fehleransicht (alle Teilpakete
im Vorabspeicher, Abschnitt 2.1). Das Modell liegt nicht im
Vorabspeicher: wer die Analyse noch nie mit Netz benutzt hat, bekommt ohne
Netz in der Laufanalyse «Die Erkennung ließ sich nicht laden» (geprüft)
und im Sprung die Handmarkierung (derselbe Weg wie bei gesperrtem Modell,
`tests/jumpScreen.spec.ts`). Nach dem ersten Gebrauch liegt das
Modell im Laufzeit-Cache. Prüffall: `tests/r12PerformanceLecks.spec.ts` ›
«ohne Netz». Fehlt ein Teilpaket, zeigt `RouteError` die eigene
Fehleransicht (`tests/routeError.spec.ts`, für die Laufanalyse in
`tests/r12PerformanceA11y.spec.ts` mitgeprüft).

## 4. Speicherlecks und Abbrüche

### 4.1 Verfahren (`mockups/r12-lecks.spec.ts`)

Je Ablauf N = 6 Runden ohne Neuladen (Navigation im Router wie in der App),
nach jeder Runde zurück zur Startseite, zweimal GC über CDP
(`HeapProfiler.collectGarbage`), dann:

- JS-Heap (`Runtime.getHeapUsage`), DOM-Zähler (`Memory.getDOMCounters`:
  Knoten, JS-Listener),
- offene `blob:`-Adressen (`createObjectURL` ohne `revokeObjectURL`),
- noch lebende `<video>`/`<canvas>` und grosse `ImageData` (WeakRef nach GC),
- ausstehende Zeitgeber und Intervalle, Bild-Rückrufe (rAF,
  `requestVideoFrameCallback`) in 2 s Ruhe, Kameraspuren «live»,
- RSS von Renderer- und GPU-Prozess (Modell und WASM liegen ausserhalb des
  JS-Heaps).

Videos: im Browser aus einem Canvas aufgenommen (Hantel 640×360, 5,2 s;
«Klotz» 360×640, 2,4 s, keine Person). Kamera: Chromiums künstliches Gerät
(`--use-fake-device-for-media-stream`).

**Messfehler, behoben:** Playwrights `setInputFiles` hält Verweise auf das
Dateifeld; jede Runde liess rund 70 DOM-Knoten und 4 Listener zurück
(430 → 509 → 581 → 652 Knoten). Mit einer Datei, die im Browser über
`DataTransfer` ins Feld gelegt wird, blieben es 439 Knoten und 229
Listener. Das war kein Leck der App.

### 4.2 Gefunden und behoben

| Nr. | Schwere | Ort | Befund | Behebung | Prüffall |
|---|---|---|---|---|---|
| 1 | **kritisch** | `src/lib/videoPose.ts:64–92`, `src/features/motion/jumpRun.ts:45,56` | **Zweite Auswertung mit Modell scheitert.** Der Videodetektor ist ein Einzelstück (`loadVideoPoseDetector`) und verlangt im Videomodus über seine ganze Lebenszeit steigende Zeitstempel. Jedes Video beginnt bei 0 s: nach der ersten Lauf- oder Sprunganalyse meldete die Erkennung «Packet timestamp mismatch … expected 2389001 but received 76000», der Graph blieb im Fehlerzustand, und **jede weitere Auswertung der Sitzung endete mit «Video nicht lesbar»**, bis die App neu geladen wurde. Gefunden in der Leckmessung (Sprung, 2. Runde). | `detectorClock`: jede Lesung bekommt einen Versatz hinter den letzten Zeitstempel (1 s Abstand wie ein Schnitt); innerhalb eines Videos bleiben die Abstände die echten, die erste Lesung rechnet unverändert ab 0. `detectOrDiscard`: scheitert die Erkennung, wird der Detektor verworfen, der nächste Abruf lädt neu. `lib/pose.ts` blieb unberührt (Kamera-Paket). | `r12PerformanceLecks` › «zweite Auswertung mit Modell»; `r12Performance` › «Posenerkennung über mehrere Videos» (3 Fälle) |
| 2 | hoch | `src/features/motion/BarPathScreen.tsx:90–123`, `JumpAnalysisScreen.tsx:74–102` | **blob:-Adresse bleibt offen**, wenn der Bildschirm verlassen (oder ein zweites Video gewählt) wird, während das Video noch öffnet: das fertig geöffnete Video landete in einem abgebauten Bildschirm und wurde nie geschlossen. Mit der Adresse bleibt die ganze Videodatei bis zum Neuladen im Speicher (bei Telefonvideos Hunderte MB). | Zähler je Zurücksetzen/Verlassen; ein Video, das erst danach fertig ist, wird sofort geschlossen. | `r12PerformanceLecks` › «verlassen, während das Video öffnet» (Hantel, Sprung) |
| 3 | mittel | `src/lib/videoFrames.ts:183–259` | **Lesen läuft nach dem Verlassen weiter.** `eachFrame` prüfte den Abbruch erst nach dem nächsten Bild; nach dem Verlassen kommt keins mehr. Das Lesen hielt Video, Canvas und 3 Bilder (ImageData) bis zum Wächter (4 s) fest und meldete dann ein «fertiges» Teilergebnis statt eines Abbruchs — der Hantelweg rechnete für einen abgebauten Bildschirm. Gemessen: nach «verlassen» 1 Video, 1 Canvas, 3 Bilder, 1 Zeitgeber (nicht anwachsend). | Abbruch-Hörer am Signal beendet sofort (`finish(true)`), räumt sich selbst ab; bereits abgebrochenes Signal wird erkannt; Fehlerweg einheitlich (`fail`); der angemeldete Bild-Rückruf wird beim Ende abgemeldet (`cancelVideoFrameCallback`, gibt das Canvas frei). Danach: 1 Video, 0 Canvas, 1 Bild, 0 Zeitgeber (Abschnitt 4.3). | `r12PerformanceLecks` › «Hantelweg: verlassen während der Auswertung» |
| 4 | mittel | `src/features/motion/RunAnalysisScreen.tsx:179` | **«Abbrechen» während das Modell lädt** (Laufanalyse): nach dem Laden sprang die Anzeige auf «Video wird gelesen» und blieb dort stehen; das Video blieb geöffnet bis zum nächsten Video oder Verlassen. | Abbruch nach dem Modell prüfen. | `r12PerformanceLecks` › «Laufanalyse: Abbrechen, während das Modell lädt» |
| 5 | mittel | `src/features/motion/JumpAnalysisScreen.tsx:145–150` | **«Abbrechen» während das Modell lädt** (Sprung): die Anzeige blieb dauerhaft auf «Modell wird geladen» — kein Weg zurück ausser «Schließen». | Abbrechen in diesem Schritt führt gleich zum Standbild zurück. | `r12PerformanceLecks` › «Sprung: Abbrechen, während das Modell lädt» |
| 6 | niedrig | `src/lib/videoPose.ts:97–121`, `:170–213` | Abbruch-Hörer am Signal wurden nie abgemeldet (im Suchweg einer je Bild), ein schon abgebrochenes Signal wurde nicht erkannt (das Öffnen wartete dann bis `loadeddata`). | Hörer in allen Wegen abmelden; abgebrochenes Signal sofort ablehnen. | indirekt (Nr. 4) |
| 7 | niedrig | `src/lib/videoFrames.ts:88–92` | Ein unlesbares Video behielt seinen Decoder bis zur Speicherbereinigung. | `src` entfernen und `load()` beim Scheitern. | – |
| 8 | mittel | `src/lib/pose.ts` (`loadVideoPoseDetector`, `createFromOptions`) | **Jeder gescheiterte Modellabruf hinterlässt eine Erkennungs-Instanz.** Ohne Modell (kein Netz und nichts im Cache, gesperrte Adresse) legt jeder Versuch in der Erkennungsbibliothek eine WASM-Instanz mit 2 Intervallen (`setInterval` 60 s), einem Lade-`<script>` und 4 Listenern an (GPU-Versuch und CPU-Rückfall); nichts davon wird abgebaut. Gemessen (Sprung, Modelladresse gesperrt): je Runde +2 Intervalle, +4 Listener, +2 Knoten; Renderer-RSS 773 → 945 MB über 6 Runden. Herkunft per Stapel im Prüfaufbau belegt (`vision_bundle` → Detektor-Erzeugung aus `lib/pose.ts`). Betrifft den Sprung (fällt auf Handmarkierung zurück) und die Laufanalyse («Die Erkennung ließ sich nicht laden»), jedes Mal, wenn jemand ohne Netz neu versucht. | **Nicht behoben**: `lib/pose.ts` gehört dem Kamera-Paket. Vorschlag V6. | – (Messung `lecks-nachher.json` › `sprung`, «ohne modell») |

Gegenprobe: alle sechs Seiten-Prüffälle der Nr. 1–5 **scheitern am Bau vor
den Behebungen** (Video lebend 1; blob offen 1 und Video lebend 1 für
Hantel und Sprung; Sprung bleibt auf «Modell wird geladen»; zweite
Auswertung «ließ sich nicht lesen»; Lauf bleibt auf dem Fortschritt) und
bestehen danach (8/8).

### 4.3 Messung vor und nach den Behebungen

Werte nach jeder Runde, nach 2 s Ruhe und zweimal GC (Abschnitt 4.1);
angegeben ist der Bereich über die 6 Runden, «→» heisst: wächst von
Runde 1 bis 6. «vorher» = Bau 9aa7b79 ohne Behebungen
(`lecks-vorher.json`), «nachher» = Prüfbau mit Behebungen
(`lecks-nachher.json`).

| Ablauf (je 6 Runden) | Knoten | JS-Listener | Video / Canvas / Bild lebend | Zeitgeber / Intervalle | blob: offen | Renderer-RSS MB |
|---|---|---|---|---|---|---|
| Bildschirme öffnen und verlassen, vorher | 689–709 | 258 | 0 / 0 / 0 | 0 / 3 | 0 | 259–278 |
| dasselbe, nachher | 444–464 | 229 | 0 / 0 / 0 | 0 / 3 | 0 | 261–282 |
| Hantelweg ganz, vorher / nachher | 438–439 / 438–439 | 229 / 229 | 0 / 0 / 0 | 0 / 3 | 0 | 562 → 740 / 564 → 739 |
| Hantelweg «Abbrechen», vorher / nachher | 438–439 / 439 | 242 / 242 | 0 / 0 / 0 | 0 / 3 | 0 | 738–744 / 736–740 |
| Hantelweg verlassen während der Auswertung, **vorher** | 588 | 243 | **1 / 1 / 3** | **1** / 3 | 0 | 740–745 |
| dasselbe, **nachher** | 586–587 | 242 | **1 / 0 / 1** | **0** / 3 | 0 | 735–744 |
| Sprung ohne Modell (Adresse gesperrt), ganz | 445 → 459 | **233 → 253** | 0 / 0 / 0 | 0 / **5 → 15** | 0 | **773 → 945** |
| Sprung ohne Modell, «Abbrechen» | 461 → 471 | **270 → 290** | 0 / 0 / 0 | 0 / **17 → 27** | 0 | 951–954 |
| Sprung mit Modell, ganz (6 × «fertig») | 471–472 | 292 | 0 / 0 / 0 | 0 / 28 | 0 | 1 027–1 034 |
| Sprung mit Modell, «Abbrechen» | 472 | 292 | 0 / 0 / 0 | 0 / 28 | 0 | 1 035–1 040 |
| Laufanalyse Video mit Modell (6 × «keine Person») | 524–525 | 232 | 0 / 0 / 0 | 0 / 4 | 0 | 863–883 |
| dasselbe mit Hintergrundwechsel beim Lesen (1,5 s `hidden`) | 524–525 | 245 | 0 / 0 / 0 | 0 / 4 | 0 | 863–867 |
| Laufanalyse Video, «Abbrechen» | 524–525 | 245 | 0 / 0 / 0 | 0 / 4 | 0 | 871–876 |
| Laufanalyse künstlicher Läufer mit Band / «Abbrechen» | 527–528 | 245 | 0 / 0 / 0 | 0 / 4 | 0 | 873–883 |
| Kamera (künstliches Gerät), 6 Einheiten hintereinander | 556 | 233 | 0 / 0 / 0 | 0 / 5 | 0 | 787–864 |

Weitere Zähler, in allen Abläufen nachher 0: rAF und Bild-Rückrufe in
Ruhe, `<video>` im DOM, Kameraspuren «live» nach dem Schliessen (je
Einheit eine neue Spur, 6 erzeugt, alle beendet). Erzeugte
blob:-Adressen: Hantel 18, Sprung 24, Lauf 18 — alle freigegeben.

Der JS-Heap wächst je Runde um 0,0–0,2 MB (über 6 Runden höchstens
+1,0 MB) und flacht in den späteren Abläufen ab; über eine ganze Sitzung
mit allen Abläufen 9,1 → 15,9 MB. Dasselbe Wachstum zeigt das blosse
Öffnen von `/plan` ohne Bewegungsanalyse (9,5 → 10,2 MB in 6 Runden); es
ist also nicht der Bewegungsanalyse zuzuordnen. Mit mehr Runden in Teil 2
nachmessen.

Lesart:

- **Hantelweg verlassen:** Zeitgeber, Canvas und zwei der drei Bilder sind
  weg (Nr. 3). Es bleibt eine **begrenzte** Restbindung (1 Video, 1 Bild,
  rund 150 Knoten des abgebauten Bildschirms). Sie wächst nicht: die
  Runden 1–6 zeigen dieselben Werte, die Bindung der vorigen Runde wird mit
  der nächsten frei. Sie liegt nicht in einem eigenen Zeitgeber, Rückruf,
  Hörer oder einer blob:-Adresse der App.
- **Sprung ohne Modell:** wächst je Runde — Nr. 8, nicht in diesem Paket
  behebbar. Mit Modell (Runden «modell») ist alles flach.
- **Ein Intervall je geladenem Modell** (3 → 4 Lauf, 3 → 5 Kamera) gehört
  zur Erkennungsbibliothek und bleibt, solange das Modell geladen ist
  (Abschnitt 4.4); es wächst nicht mit weiteren Analysen.
- Die einmaligen +13 Listener nach dem ersten «Abbrechen» bleiben in allen
  folgenden Runden gleich.

**Grenzen der Messung.** «vorher» gibt es nur für die Basis und den
Hantelweg: Sprung und Lauf liefen am alten Bau wegen Nr. 1 nicht durch
(zweite Analyse «nicht lesbar», die Messung wartete dann ins Leere). Für
diese Abläufe ist der Vorher-Beleg die Gegenprobe der Prüffälle
(Abschnitt 4.2). Die Vorher-Messung lief noch mit GC vor der 2-s-Ruhe statt
danach. Die absoluten Knotenzahlen der Basis (689 gegen 445) sind deshalb
nicht vergleichbar, nur der Verlauf über die Runden (in beiden flach). Beim
Hantelweg stimmen vorher und nachher in den Abläufen ohne Befund überein
(438–439 Knoten, 229/242 Listener); der Zeitgeber im Vorher-Wert ist der
4-s-Wächter von `eachFrame`, der auch nach 2 s Ruhe noch aussteht.

### 4.4 Was bewusst im Speicher bleibt

- **Die Erkennungs-Einzelstücke** (`lib/pose.ts`: Kamera «lite», Video
  «full») werden von keinem Bildschirm geschlossen. Nach der ersten
  Analyse mit Modell bleiben WASM, Modell und (bei GPU) Texturen bis zum
  Neuladen im Renderer. Gewollt (kein zweites Laden), aber auf dem Telefon
  zu messen (Teil 2). Ob ein Bildschirm sie beim Verlassen schliessen soll,
  entscheidet das Kamera-Paket (`lib/pose.ts`, `CameraCounter.tsx`).
- Der Renderer wächst beim ersten Video von rund 260 auf rund 560–740 MB
  RSS (Videodecoder, Canvas, Chromium-Puffer) und bleibt dann flach
  (Hantel 6 × ganz, 6 × Abbruch, 6 × verlassen: 735–745 MB). Kein Anstieg
  je Runde.
- Mit geladenem Videomodell steigt der GPU-Prozess einmalig von rund 97 auf
  rund 220 MB RSS, der Renderer liegt dann bei 860–1 040 MB (Sprung und
  Lauf in einer Sitzung). Auch das bleibt über weitere Analysen flach. Am
  Telefon ist das die Grösse, die Teil 2 gegen den verfügbaren Speicher
  messen muss.
- Die begrenzte Restbindung nach «Hantelweg verlassen» (Abschnitt 4.3).

## 5. Rechenlast: Fehlerband der Laufanalyse

Das Band rechnet 2 + 24 Durchläufe am künstlichen Läufer im Hauptfaden
(kein Worker; im Bestand gibt es kein Worker-Muster). Zurückgegeben wurde
nach jedem Durchlauf (`breathe()`, `setTimeout 0`).

**Vorher, im Browser** (Demo 120 B/s, 4× gedrosselt, `start-r12*.json`
`laufBand`, 6 Läufe): 18,2–22,1 s gesamt, 28–29 Long Tasks, davon 27 über
200 ms, Median 670–804 ms, längste 815–1 264 ms. Die Oberfläche (Fortschritt, «Abbrechen») reagierte
also fast eine Sekunde lang nicht.

**Ursache** (Node, ungedrosselt, `band-node-vorher.json`): je Durchlauf
künstlicher Läufer 11–26 ms, Messkette `analyzeGait` 89–231 ms, Kinematik
39–152 ms, Wahrheit 45–127 ms (120 / 240 B/s). Kinematik und Wahrheit
(R12.10) kamen ohne Zwischenhalt hinter die Messkette; bei 240 B/s ergab
das 537 ms je Stück ungedrosselt, bei 4× Drosselung rechnerisch rund 2 s
(nicht im Browser gemessen; die Demo läuft mit 120 B/s).

**Behebung (klein):** `src/domain/gaitSynthetic.ts:521–525` gibt vor der
Kinematik und vor der Wahrheit zusätzlich zurück. Gleiche Rechnung, gleiche
Zufallsfolge, gleiches Ergebnis (Prüffall `r12Performance` › «Lauf-Fehlerband
in Häppchen»: Ergebnis gleich, Fortschritt fällt nie zurück).

| Node, ungedrosselt | vorher | nachher |
|---|---|---|
| 120 B/s: Stücke / Median / längstes | 27 / 198 / 352 ms | 75 / 37 / 206 ms |
| 240 B/s: Stücke / Median / längstes | 27 / 537 / 737 ms | 75 / 134 / 647 ms |

(«nachher» lief unter höherer Last, 10–12 statt rund 5.)

**Nachher, im Browser** (gleiche Messung, `band-browser-nachher.json`,
zwei Läufe, Last 1,6–5,2):

| Browser, Demo 120 B/s, 4× gedrosselt | vorher | nachher |
|---|---|---|
| gesamt | 18,2–22,1 s | 19,7–21,8 s |
| Long Tasks | 28–29 | 52–53 |
| Median je Long Task | 670–804 ms | 370–382 ms |
| längste | 815–1 264 ms | 735–904 ms |
| über 200 ms | 27 | 30–32 |
| Paar unter gleicher Last (1,6–5): längste | 914 / 974 ms | 904 / 735 ms |

Die Rechnung dauert gleich lang; sie ist in doppelt so viele, halb so
lange Stücke geteilt. Rund die Hälfte der Stücke liegt jetzt bei
140–240 ms, die andere bei 350–900 ms. Die Zahl der Stücke über 200 ms
bleibt fast gleich (27 → 30–32). Die typische Sperre ist halbiert, die
längste nur wenig kürzer: **die Oberfläche reagiert noch immer bis zu
0,7–0,9 s am Stück nicht** — auf einem schwachen Telefon spürbar.

**Was bleibt:** das längste Stück ist jetzt `analyzeGait` allein (bei
240 B/s rund 230–330 ms ungedrosselt). Es weiter zu teilen, hiesse die
Messkette selbst in Häppchen zu schneiden. Der richtige Schritt ist ein
Worker für das Band (Abschnitt 9, V1).

## 6. Speichergrenze mit Bewegungsdaten (Schema 48)

`motionEntries` hält höchstens 200 Einträge **je Athlet**
(`schema.ts`, `saveMotionEntry` kürzt auf 200). Gespeichert werden nur
Kennzahlen, keine Punkte und keine Bilder. Gemessen
mit den Bauteilen der App (`barPathEntry`, `gaitEntry`, JSON wie im
Speicher; ungünstigster Fall als Prüffall in `tests/r12Performance.spec.ts`),
Quote wie R11.7: 5 242 843 Zeichen.

| | Zeichen |
|---|---|
| ungünstigster Hantelweg-Eintrag (100 Wiederholungen, m/s, Tempoverlust, lange Übungskennung), wie `barPathEntry` ihn schreibt | 1 380 |
| Hantelweg-Eintrag mit 10 Wiederholungen (sonst gleich, kurze Übungskennung) | 457 |
| Laufanalyse-Eintrag, alle Kennzahlen gezeigt: ohne Warnungen / mit 10 Warnungen à 40 Zeichen (Schema-Grenze) | 490 / 899 |
| 200 ungünstigste Einträge | 275 999 = **5,3 % der Quote** |
| dasselbe in Trainingseinheiten des R11-Bestands | ≈ 140 Einheiten |

Der grösste R11-Bestand an der Grenze (2 656 Einheiten) verliert damit im
ungünstigsten Fall rund 140 Einheiten Platz. Mehr als 200 Einträge kommen
nicht durch die Prüfung: die ersten 200 bleiben, der Rest geht in die
Quarantäne des Berichts (Prüffall).

**Trainerbestände:** die Grenze gilt je Athlet. Ein Trainer mit vielen
Athleten auf einem Gerät, die alle 200 ungünstigste Einträge haben, füllt
die Quote mit rund 19 Athleten allein aus Bewegungsdaten. Mit 10
Wiederholungen je Satz sind es 457 Zeichen je Eintrag, rund 91 000 je
Athlet bei 200 Einträgen. Die R11-Behandlung der vollen Quote (Zweitschrift, Hinweis) greift
auch hier. Welle 2 (Schema 49, Bewegungsdaten-Speicher) ist in Teil 2 neu
zu messen.

## 7. Barrierefreiheit und Sprachen

`tests/r12PerformanceA11y.spec.ts` (5 Fälle, alle bestanden):

- **axe** (`@axe-core/playwright`, schon Entwicklungsabhängigkeit, bisher
  ungenutzt), WCAG 2.1 A/AA im Hauptbereich, ohne Farbkontrast (den prüft
  `tests/contrast.spec.ts` an den Tokens): Hantelweg, Sprung, Laufanalyse
  im Ausgangszustand, Laufanalyse mit Ergebnis (künstlicher Läufer),
  Fehleransicht bei fehlendem Teilpaket — **0 Verstösse**.
- **Struktur** wie `a11yStruktur.spec.ts` (eine sichtbare H1, benannte
  Bedienelemente inkl. Optionsfelder, Bilder mit alt) — ohne Befund.
- **Deutsch und Niederländisch bei 360 px**: kein seitliches Überlaufen,
  kein Element ragt rechts hinaus, kein fehlender Sprachschlüssel im Text,
  `lang` gesetzt — ohne Befund.

## 8. R11 erhalten

`tests/r11Performance.spec.ts` (8 Fälle) am R12-Prüfbau mit allen
Behebungen: **8/8 bestanden**. Letzte Läufe am Endstand (`--workers=2`):

- `r12PerformanceLecks`, `barPath`, `jumpScreen`: **38/38 bestanden**
  (Last 3,2).
- `r11Performance`, `r12Performance`, `r12PerformanceA11y`,
  `gaitProScreen`, `routeError`, `cameraFake`, `gait`, `gaitPro`:
  **89 bestanden, 1 übersprungen** (Last 4,1). Übersprungen ist
  `gait.spec.ts:205`, der nur mit `GAIT_EXPORT` läuft (so vorgesehen).

## 9. Offen und Vorschläge

| Nr. | Punkt | Warum offen |
|---|---|---|
| V1 | **Worker für das Lauf-Fehlerband** (`errorBandForVideo`, `errorBandFrontal`). Reine Fachlogik in `src/domain`, ohne DOM — passt in einen Modul-Worker (`new Worker(new URL(…), { type: 'module' })`, Vite kann das ohne Zusatz). Nimmt die restlichen 200–650 ms-Stücke aus dem Hauptfaden. | Kein Worker-Muster im Bestand; neue Bauart → Freigabe des Koordinators. |
| V2 | `JumpFrameEditor.tsx:53–80`: tippt man «weiter», während ein Bild noch gesucht wird, bricht die alte Ladeschleife ab (`alive = false`) und die neue startet nicht (`busy` noch gesetzt). **Das gezeigte Bild bleibt beim vorigen Index stehen**, die Bildnummer zeigt den neuen — eine Marke kann so auf ein anderes Bild gesetzt werden als das gezeigte. Kein Leck, ein Messfehler-Risiko. | Gehört R12.12; Behebung klein (Schleife an «eingebaut» statt an `alive` binden), braucht einen Prüffall mit schnellem Tippen. |
| V3 | Erkennungs-Einzelstücke beim Verlassen schliessen oder behalten (Abschnitt 4.4). Die Zeitachse über mehrere Videos (Nr. 1) gehört eigentlich in `lib/pose.ts` selbst. | Kamera-Paket (`lib/pose.ts`). |
| V4 | `tests/loading.spec.ts` liest das Budget aus dem festen `dist/assets/`, nicht aus `KYDON_DIST`. Am eigenen Prüfbau prüft der Fall damit womöglich einen fremden oder alten Bau. | Fremder Prüffall; Hinweis an R12.0. |
| V5 | Vorabspeicher lädt alle Bewegungs-Teilpakete (130 KB gz) bei jeder Installation (Abschnitt 2.1). | Abwägung «ohne Netz» gegen Datenvolumen; Betreiberentscheidung. |
| V6 | **Gescheiterter Modellabruf** (Nr. 8): in `lib/pose.ts` das Modell zuerst selbst holen (`fetch` über den Laufzeit-Cache) und als `modelAssetBuffer` übergeben. Scheitert der Abruf, entsteht gar keine Erkennungs-Instanz. Scheitert danach die Erzeugung (GPU), die halbe Instanz mit `close()` abbauen, bevor der CPU-Rückfall startet. Prüffall: Sprung mit gesperrter Modelladresse × 3, Intervalle und Listener bleiben gleich. | Kamera-Paket (`lib/pose.ts`). |
| V7 | `jumpRun.ts:42` meldet seinen Abbruch-Hörer am Signal nicht ab. Ohne Wirkung, weil jede Analyse ein eigenes Signal hat, das mit ihr verfällt; der Ordnung halber beim nächsten Eingriff mitnehmen. | Gehört R12.12; zu klein für einen eigenen Eingriff. |

## 10. Teil 2 nach Kamera und Welle 2

Erst sinnvoll, wenn das Kamera-Paket und Welle 2 (Schema 49) stehen:

1. **Kamera öffnen und schliessen × N** mit der echten Kamera und mit dem
   künstlichen Gerät: Spuren «live» nach dem Schliessen, rAF/Bild-Rückrufe
   in Ruhe, Listener, Renderer- und GPU-RSS je Runde
   (`mockups/r12-lecks.spec.ts`, Teil `kamera`, als Grundlage).
2. **Kamera- und Modellwechsel** (vorne/hinten, lite/full): bleibt je
   Wechsel ein Detektor oder eine Spur zurück?
3. **Feedback-Überlagerung** (Zeichnen je Bild): Long Tasks und Bildrate bei
   4× gedrosselter CPU.
4. **Bewegungsdaten-Speicher v49:** Grösse je Eintrag, ungünstigster
   Bestand gegen die Quote, Migration grosser Bestände (Zeit, Speicherspitze).
5. **Akku und Wärme auf dem Pixel 10 Pro XL über den Prüfmodus:**
   10 min Kamerazählung, 5 Videoanalysen hintereinander, Band bei 240 B/s;
   Akkuverlauf, Gerätetemperatur, Drosselung der Bildrate.
6. Nach V1 (Worker): Band erneut im Browser und auf dem Telefon messen.
