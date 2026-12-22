# R12.16 – Produktqualität und dauerhafte Leistungsfähigkeit, Teil 1 und 2

Teil 2 (Kamera, Erkennung, Akku und Wärme): [Abschnitt 11](#11-teil-2-kamera-erkennung-akku-und-wärme).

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
| V1 | **Worker für das Lauf-Fehlerband** (`errorBandForVideo`, `errorBandFrontal`). Reine Fachlogik in `src/domain`, ohne DOM — passt in einen Modul-Worker (`new Worker(new URL(…), { type: 'module' })`, Vite kann das ohne Zusatz). Nimmt die restlichen 200–650 ms-Stücke aus dem Hauptfaden. | **Erledigt in R12.19e** (§12.5), gemessen besser, mit Prüffall unter der CSP. |
| V2 | `JumpFrameEditor.tsx:53–80`: tippt man «weiter», während ein Bild noch gesucht wird, bricht die alte Ladeschleife ab (`alive = false`) und die neue startet nicht (`busy` noch gesetzt). **Das gezeigte Bild bleibt beim vorigen Index stehen**, die Bildnummer zeigt den neuen — eine Marke kann so auf ein anderes Bild gesetzt werden als das gezeigte. Kein Leck, ein Messfehler-Risiko. | **Erledigt in Teil 2** (§11.2), mit Prüffall. |
| V3 | Erkennungs-Einzelstücke beim Verlassen schliessen oder behalten (Abschnitt 4.4). Die Zeitachse über mehrere Videos (Nr. 1) gehört eigentlich in `lib/pose.ts` selbst. | Kamera-Paket (`lib/pose.ts`). |
| V4 | `tests/loading.spec.ts` liest das Budget aus dem festen `dist/assets/`, nicht aus `KYDON_DIST`. Am eigenen Prüfbau prüft der Fall damit womöglich einen fremden oder alten Bau. | **Erledigt in Teil 2** (§11.2). |
| V5 | Vorabspeicher lädt alle Bewegungs-Teilpakete (130 KB gz) bei jeder Installation (Abschnitt 2.1). | **Entschieden in R12.19e** (§12.7): bleiben (3,3 % des Vorabspeichers). |
| V6 | **Gescheiterter Modellabruf** (Nr. 8): in `lib/pose.ts` das Modell zuerst selbst holen (`fetch` über den Laufzeit-Cache) und als `modelAssetBuffer` übergeben. Scheitert der Abruf, entsteht gar keine Erkennungs-Instanz. Scheitert danach die Erzeugung (GPU), die halbe Instanz mit `close()` abbauen, bevor der CPU-Rückfall startet. Prüffall: Sprung mit gesperrter Modelladresse × 3, Intervalle und Listener bleiben gleich. | **Erledigt in Teil 2** (§11.2, Nr. 8). |
| V7 | `jumpRun.ts:42` meldet seinen Abbruch-Hörer am Signal nicht ab. Ohne Wirkung, weil jede Analyse ein eigenes Signal hat, das mit ihr verfällt; der Ordnung halber beim nächsten Eingriff mitnehmen. | **Erledigt in Teil 2** (§11.2). |

## 10. Teil 2 nach Kamera und Welle 2

Erst sinnvoll, wenn das Kamera-Paket und Welle 2 (Schema 49) stehen.
Stand nach Teil 2 (§11): 1 und 2 erledigt im Prüfaufbau mit künstlicher
Kamera (Zähler und RSS je Runde in §11.1; echte Kamera auf dem Telefon
offen); 5 hat das Werkzeug, die Messung auf dem Telefon ist offen; 3, 4
und 6 offen.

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

## 11. Teil 2: Kamera, Erkennung, Akku und Wärme

Stand: 20.12.2026, Zweig `worktree-agent-a0496295575065f87` (Basis
`kydon-redesign` 1bd4b38, nach Kamera-Paket und Welle 2; vor dem Abschluss
`kydon-redesign` cf52830 eingemergt, mit R12.2b und R12.18).

- Messdaten: `design/redesign/r12/performance/teil2-*.json`
- Messungen: `scripts/r12/biomechBench.ts` (Node),
  `mockups/r12-lecks.spec.ts` mit `TEIL=sprung,kamera` (Bau vorher/nachher),
  Speicher des Ladewegs und CSP-Probe mit eigenem Messaufbau (Verfahren in
  den JSON-Dateien)
- Prüffälle: `tests/r12KameraLecks.spec.ts` (7, Seite),
  `tests/jumpScreen.spec.ts` › «schnelles Tippen» (V2),
  `tests/deviceCheck.spec.ts` › «Akku und Wärme» (rein),
  `tests/deviceCheckCamera.spec.ts` › «Akku und Wärme» (2, Seite),
  `tests/r12Performance.spec.ts` › «Punkte der Erkennung für den Zähler»
  (rein, T2-5)

**Was hier gemessen ist und was nicht.** Alles in diesem Abschnitt lief im
Headless-Chromium 158 auf dem geteilten Rechner aus Abschnitt 1 (ohne echte
Grafik, GPU über SwiftShader) mit Chromiums **künstlicher Kamera** (keine
Person im Bild) oder in Node. Belastbar sind Zähler (Spuren, Zeitgeber,
Listener, angelegte Erkennungen, Abrufe) und Verhältnisse; absolute Zeiten
nicht. **Akku und Wärme lassen sich nur auf dem Telefon messen.** Teil 2
liefert dafür das Werkzeug im Prüfmodus (§11.5); die Messung selbst
(Entwicklungsstufe 6) ist offen.

### 11.1 Zähler im Prüfaufbau (`tests/r12KameraLecks.spec.ts`)

Ein Skript vor allen anderen zählt in der Seite: angelegte Erkennungen
(eingehängte Ladeskripte `…/mediapipe/vision_wasm…`), noch eingehängte
Ladeskripte, offene Intervalle, angeforderte/ausgelöste/abgemeldete
`requestVideoFrameCallback`, rAF in Ruhe, Kameraspuren («live» und
gesamt), Modellabrufe; dazu JS-Listener über CDP nach zweimal GC. Je Fall
sechs Runden ohne Neuladen.

| Fall (6 Runden) | Ausgangsbau 1bd4b38 | nach Teil 2 |
|---|---|---|
| Laufanalyse, Modelladresse gesperrt | **12** Modellabrufe (Prüffall bricht dort ab) | 6 Abrufe, **0** angelegt, Intervalle, Listener und Ladeskripte flach |
| Sprung ohne Modell (fällt auf Handmarkierung) | **12** angelegt | **0** angelegt, Handmarkierung geht |
| GPU nicht nutzbar (WebGL gesperrt), ein Versuch | Intervalle 3 → **4** (halbe GPU-Erkennung bleibt) | 2 angelegt (GPU, CPU), Intervalle gleich, 0 Ladeskripte |
| Kamera 6× öffnen und schließen | 1 Ladeskript bleibt | 0 Spuren «live», 0 offene Bild-Rückrufe, 0 rAF in Ruhe, 6 Spuren gesamt, **1** Erkennung angelegt (wiederverwendet), Intervalle und Listener flach |
| Kamera 6× wechseln (vorn/hinten) + Hintergrund beim Zählen | besteht | immer genau 1 Spur «live», Bild-Rückrufe laufen weiter; danach 0 «live», 7 gesamt, 1 angelegt |
| drei Sätze mit Kamera (Satzprotokoll) | besteht | je Satz 1 Spur, danach 0; 1 angelegt |
| Kameraleistung: full eingestellt, dann «Zurücksetzen» | 2 Ladeskripte bleiben | je Modell genau 1 Erkennung (2), 4 Spuren gesamt |

**Gegenprobe:** am Ausgangsbau scheitern 5 der 7 Fälle an genau den
fettgedruckten bzw. genannten Werten; die zwei Kamerafälle «wechseln» und
«drei Sätze» bestehen auch dort — Spuren und Bild-Rückrufe waren schon
vorher sauber. Am Bau nach Teil 2 bestehen alle 7.

**Leckmessung vorher/nachher** (`mockups/r12-lecks.spec.ts`,
`TEIL=sprung,kamera`, N = 6, Verfahren §4.1; `teil2-lecks-vorher.json` =
Ausgangsbau 1bd4b38, `teil2-lecks-nachher.json` = Bau nach Teil 2 und
Einmergen; beide gleichzeitig gemessen, Last 2,5–3,2). Bereich über die
6 Runden, «→» = wächst:

| Ablauf (je 6 Runden) | Intervalle | JS-Listener | Renderer-RSS MB | Ergebnis |
|---|---|---|---|---|
| Sprung ohne Modell, ganz — vorher | **5 → 15** | **233 → 253** | **446 → 929** | Handmarkierung |
| dasselbe, nachher | 3 | 229 | 410 → 741, ab Runde 4 flach (737–741) | Handmarkierung |
| Sprung ohne Modell, Abbruch — vorher / nachher | **17 → 27** / 3 | **270 → 290** / 242 | 935–940 / 743–747 | abgebrochen |
| Sprung mit Modell, ganz — vorher / nachher | 27 / 3 | 292 / 242 | 1017–1022 / 908–912 | fertig |
| Sprung mit Modell, Abbruch — vorher / nachher | 27 / 3 | 292 / 242 | 1023–1024 / 916–920 | abgebrochen |
| Kamera 6 Einheiten — vorher / nachher | 4 / 4 | 233 / 231 | 863–877 / 888–890 | — |

Kameraspuren «live» und lebende Videos nach jeder Runde: überall 0. Das
vierte Intervall nach der Kamera ist in beiden Bauten die Uhr der laufenden
Einheit (`ActiveWorkoutBar` über `useTicker`, 500 ms; per Stapel
belegt): die Kamera startet eine Einheit, deren Leiste weiterläuft — kein
Kamerarest. Der JS-Heap wächst im Sprung ohne Modell in beiden Bauten um
gut 0,1 MB je Runde (vorher 10,9 → 11,9, nachher 10,4 → 11,1 MB);
nicht weiter untersucht.

**Erkennung: angelegt und bewusst wiederverwendet.** Die Live-Erkennung ist
ein Einzelstück je Modell und Rechenweg (`loadingLive` in `src/lib/pose.ts`,
Schlüssel `model:delegate[:mode]`). Kamera schließen schließt sie **nicht**:
das nächste Öffnen (nächster Satz, Kamerawechsel) beginnt ohne Ladezeit,
und eine Instanz kostet einmal rund 120 MB Renderer-Speicher (§11.3), nicht
je Öffnen. Gemessen bleibt es bei einer Instanz je Einstellung, auch über
sechs Runden, Wechsel und drei Sätze. Wer full einstellt und
zurücksetzt, hat zwei (lite und full) bis zum Neuladen — so gewollt, kein
Wachstum.

### 11.2 Gefunden und behoben

| Nr. | Schwere | Ort | Befund | Behebung | Prüffall |
|---|---|---|---|---|---|
| 8 (Teil 1) | mittel | `src/lib/pose.ts:198–293` | **Gescheiterter Modellabruf hinterlässt Erkennungen** (Teil 1, Nr. 8). Genauer gemessen: jeder Versuch holte das Modell **zweimal** (GPU-Versuch, dann CPU-Rückfall, der ohne Modell genauso scheitert) und legte zweimal eine WASM-Instanz mit Nutzungsprotokoll-Intervall, Ladeskript und 2 Listenern an. | Modell zuerst selbst holen (`fetchModel`, über den Laufzeit-Cache des Service Workers) und als `modelAssetBuffer` übergeben: ohne Modell entsteht gar keine Instanz und kein zweiter Abruf. Scheitert danach die GPU-Erzeugung, wird die halb angelegte Instanz geschlossen (`createTracked` merkt sie sich an `setGraph`, `closeHalfMade` legt erst das Nutzungsprotokoll still, dann `close()`), bevor der CPU-Rückfall startet. Ladeskripte der Bibliothek werden nach jedem Anlegen entfernt (`removeLoaderScripts`). Anlegen läuft nacheinander (`oneAtATime`): die Bibliothek hält ihren Lader in einer globalen Variable, zwei gleichzeitige Erzeugungen (Prüfmodus lite + full) konnten sich überschreiben. Das Modell bleibt nachgeladen (kein Startpaket, kein Vorabspeicher). | `r12KameraLecks` › «Modell nicht ladbar», «Sprung ohne Modell», «GPU nicht nutzbar» |
| T2-1 | mittel | `src/features/workout/CameraCounter.tsx:213–217` | **Technikmerkmale nach Kamerawechsel falsch zugeordnet.** Beim Wechsel vorn/hinten (oder anderer Übung) startet der Zähler neu bei 0, der Biomechanik-Sammler und die gesammelten Merkmale je Wiederholung liefen aber weiter: die Merkmale alter Wiederholungen standen dann bei den neuen Nummern, und der Sammler übersprang neue Wiederholungen, bis die alte Zahl erreicht war. | Sammler und Merkmale beginnen mit dem Zähler neu. | — mit der künstlichen Kamera nicht prüfbar (keine Person, keine Wiederholung); Biomechanik-Prüffälle unverändert grün |
| T2-2 | niedrig | `src/features/workout/CameraCounter.tsx:199, 271–283, 486–489` | Der angemeldete `requestVideoFrameCallback` wurde beim Schließen nicht abgemeldet. Gemessen ohne Wirkung (am Ausgangsbau 0 offene Rückrufe nach dem Schließen, weil das Video mit der Spur endet), aber ein Rückruf an einem weiterlebenden Video hielte den ganzen Ablauf fest. | Kennung merken, beim Abbau `cancelVideoFrameCallback`. | `r12KameraLecks` › «sechsmal öffnen und schließen» (0 offen) |
| V2 (Teil 1) | mittel | `src/features/motion/JumpFrameEditor.tsx:56–100, 169, 190` | **Bild und Bildnummer laufen auseinander**, wenn «weiter» getippt wird, während ein Bild noch gesucht wird; eine Marke konnte auf ein anderes Bild gesetzt werden als das gezeigte. | Eine einzige Ladeschleife, die bis zum zuletzt verlangten Bild weiterlädt und an «eingebaut» hängt, nicht an der einzelnen Wirkung. Das gezeigte Bild trägt seine Nummer (`data-shown`); bis es zur Nummer passt, ist «Hier setzen» gesperrt und das Bild abgeblendet (`aria-busy`). | `jumpScreen` › «schnelles Tippen» — Gegenprobe: am Ausgangsbau bleibt das Bild nach sechs schnellen Tipps beim ersten stehen (Prüfsumme der Bildfläche ≠ langsam angesteuertes Bild) |
| T2-5 (aus R12.18) | mittel | `src/lib/pose.ts:168–176, 343, 382` | Der Kameradetektor gab die Sichtbarkeit eines Punkts ungeprüft weiter; fehlt sie, nahm der Zähler den Punkt als sicher (`visibility ?? 1` in `repCounter`), während `toResult` und der Videodetektor 0 setzen. | Eine Umwandlung `flatPoints` für beide Detektoren: fehlende Sichtbarkeit = 0; die Tiefe `z` geht bewusst nicht an den Zähler (Produktentscheidung offen). | `r12Performance` › «Punkte der Erkennung für den Zähler» (33 Punkte ohne Angabe: vorher «alles da», jetzt «nicht im Bild») |
| V7 (Teil 1) | niedrig | `src/features/motion/jumpRun.ts:44–45, 75` | Abbruch-Hörer am Signal nicht abgemeldet. | `{ once: true }` und Abmelden im `finally`. | indirekt (`r12PerformanceLecks`, `jumpScreen`) |
| V4 (Teil 1) | niedrig | `tests/loading.spec.ts` | Budgetprüfung las das feste `dist/assets/`, nicht `KYDON_DIST`. | Pfad aus `KYDON_DIST` (Vorgabe `dist`); Erwartungen unverändert. | `loading` selbst |

### 11.3 Gemessen ohne Befund

**Speicher der Erkennung (Ladeweg)** (`teil2-erkennung-speicher.json`).
Eigener Messaufbau (nur die Bibliothek und die Modelle der App,
Headless-Chromium, CPU, lite, je Lauf 3 Instanzen, zwei Wiederholungen):
Renderer-RSS nach drei Instanzen mit Modell über Adresse 554 / 552 MB,
über `modelAssetBuffer` 558 / 555 MB, Puffer danach abgegeben 556 /
555 MB (Modell 5,8 MB). Der neue Ladeweg kostet damit **nichts
Messbares**. Eine Instanz (CPU, lite) belegt rund 120 MB Renderer-RSS
(194 → 552–558 MB für drei) — darum bleibt die Live-Erkennung ein
Einzelstück (§11.1).

**Biomechanik-Sammler im Kamerazähler** (`scripts/r12/biomechBench.ts`,
`teil2-biomech-bench.json`; Node 22, ungedrosselt, 30 Bilder/s, 60 s,
künstliche Kniebeuge aus `tests/biomechSynth.ts`, 5 Wiederholungen des
Laufs):

| | Satz (23 Wiederholungen) | 60 s Stehen ohne Wiederholung |
|---|---|---|
| Sammler je Bild, Median / p95 / p99 / max | 0,003 / 0,006 / 0,58 / 5,7 ms | 0,006 / 0,013 / 0,039 / 0,73 ms |
| Zähler je Bild, Median / p95 / max | 0,020 / 0,041 / 5,3 ms | 0,018 / 0,025 / 1,2 ms |
| längster Bildpuffer | 82 Bilder | 601 Bilder (= 20 s Grenze `BUFFER_S`) |
| ein Bild als JSON | 1,2 KB | 1,2 KB |

- **Begrenzt:** Der Bildpuffer wird nach jeder Wiederholung geleert und ist
  sonst auf 20 s begrenzt; je Wiederholung bleiben nur Messwerte
  (`RepFeatures`), keine Bilder oder Punkte. Ungünstigster Fall: 601 Bilder
  à rund 1,2 KB (als JSON gerechnet) ≈ 0,7 MB, nicht wachsend.
- **Rechenlast:** im Median Tausendstel Millisekunden je Bild; die Spitzen
  (p99/max) fallen beim Abschluss einer Wiederholung an und bleiben unter
  einem Fünftel des Bildabstands (33 ms). Auf dem Telefon langsamer — dort
  über den Prüfmodus nachmessen.
- Keine Änderung am Speicher nötig; die Biomechanik-Prüffälle bleiben grün.

**Gerät ganz ohne WebGL (Info).** Mit gesperrtem WebGL scheitert nicht nur
die GPU, sondern auch der CPU-Weg der Erkennung beim ersten Bild («Cannot
read properties of undefined (reading 'activeTexture')»): die Bibliothek
übergibt Bilder auch bei CPU über WebGL. Die App meldet das als «Video ließ
sich nicht lesen» bzw. Kamera-Fehler; der Prüffall «GPU nicht nutzbar»
prüft deshalb nur, dass dabei nichts übrig bleibt. Telefone mit Chrome oder
Safari haben WebGL; ein Befund für Sonderfälle (Grafik im Browser
abgeschaltet).

### 11.4 Neu gefunden, nicht behoben (Freigabe nötig)

| Nr. | Schwere | Ort | Befund | Vorschlag |
|---|---|---|---|---|
| T2-3 | **hoch** | `public/_headers:41` (CSP), betroffen `src/lib/videoPose.ts:128`, `src/lib/videoFrames.ts:69` | **Videoanalyse im Betrieb gesperrt.** Die Content-Security-Policy setzt `default-src 'self'` und kein `media-src`. Laufanalyse, Hantelweg und Sprung öffnen das gewählte Video als `blob:`-Adresse; das fällt unter `media-src` → `default-src 'self'` und wird gesperrt. Nachgestellt mit **genau dieser Kopfzeile** (Headless-Chromium, Video aus `MediaRecorder`, `<video src="blob:…">`): `MediaError` 4, Verstoß «media-src blob:» («Loading media from 'blob:…' violates … default-src 'self'. Note that 'media-src' was not explicitly set»). Mit zusätzlich `media-src 'self' blob:` lädt dasselbe Video. **Im App-Ablauf bestätigt** (Prüfbau, Dokument mit dieser CSP, Sprung-Bildschirm, WebM-Video): das gewählte Video öffnet nicht, «Auswerten» erscheint nicht; ohne CSP und mit `media-src 'self' blob:` erscheint es (`teil2-csp-video.json`). Kein Prüffall sah das, weil der Prüfserver `_headers` nicht ausliefert. | `media-src 'self' blob:` in die CSP; dazu ein Satz in `tests/security.spec.ts` (`media-src` enthält `blob:`, sonst nichts Fremdes). Sicherheitskopfzeile → Freigabe des Koordinators. Vor der nächsten Auslieferung mit Videoanalyse nötig. |
| T2-4 | niedrig | `src/features/workout/CameraCounter.tsx:323–335`, `src/lib/pose.ts:327–359` | Versagt die GPU erst **während** des Zählens (dreimal hintereinander), rechnet der Zähler mit einer neuen CPU-Erkennung weiter; die kaputte GPU-Erkennung bleibt aber im Einzelstück-Speicher. Das nächste Öffnen nimmt wieder sie, scheitert dreimal und fällt erneut zurück; beide Instanzen bleiben bis zum Neuladen (≈ +120 MB). Im Prüfaufbau nicht auslösbar (GPU versagt dort beim Anlegen, nicht im Lauf). | Nach dem Rückfall die GPU-Erkennung schließen (`close()` nimmt sie aus dem Speicher) oder die Einstellung für die Sitzung auf CPU setzen. Klein, braucht aber einen Prüffall mit eingespieltem Laufzeitfehler. **Erledigt in R12.19e** (§12.1). |
| V1 | — | Teil 1 | Worker für das Lauf-Fehlerband | bleibt Vorschlag (Teil 2 baut keinen Worker). |

### 11.5 Akku und Wärme: Werkzeug im Prüfmodus (Stufe 2–3, Telefonmessung offen)

Neu im Prüfmodus (`src/features/pruefmodus/`, Beschreibung und Ablauf für
das Pixel 10 Pro XL in [echtgeraete-pruefmodus.md](echtgeraete-pruefmodus.md)
§5c):

- **Je Durchgang** (Haken «Akku und Wärme mitschreiben», Vorgabe an) und als
  **freie Messung** über beliebige Bildschirme hinweg («Messung starten» →
  z. B. fünf Laufanalysen → «Messung beenden»).
- Erfasst wird nur, was der Browser anbietet: Akkustand und Laden zu Beginn
  und am Ende (`navigator.getBattery`), Verlauf des CPU-Drucks
  (`PressureObserver`, nominal/fair/serious/critical, 1 s Abtastung) und die
  **tatsächliche Erkennungsrate je 10 s** mit mittlerer Erkennungsdauer
  (Messpunkt `observePoseTiming` in `src/lib/pose.ts`, misst nur, wenn
  jemand zuhört). Fehlt eine Schnittstelle: «nicht verfügbar», nie
  geschätzt; eine Temperatur gibt es im Web nicht.
- Nur auf dem Gerät (`kydon.pruefmodus.energie.v1`, höchstens 20 freie
  Messungen; je Durchgang im Durchgang selbst), kein Abgleich, keine
  Schemaänderung; im JSON- und CSV-Export.
- Geprüft im Prüfaufbau: ohne Schnittstellen (wie Safari/Firefox) und mit
  eingespielten Schnittstellen (Akku 80 → 79 %, Druck nominal → fair), in
  Anzeige, JSON und CSV. **Echte Werte gibt es erst auf dem Telefon.**

### 11.6 Prüfergebnisse

Bau `scripts/pruefbau.sh /tmp/kydon-r1216b-dist`, Port 4320; Ausgangsbau
1bd4b38 für die Gegenproben auf Port 4322.

**Vor dem Einmergen** (Stand f3180f0):

- Neue Seiten-Prüffälle: `r12KameraLecks` **7/7**, `jumpScreen` **3/3**
  (mit V2), `deviceCheckCamera` **3/3** (mit Akku und Wärme).
- Gegenproben am Ausgangsbau: `r12KameraLecks` 5 gescheitert, 2 bestanden
  (§11.1); V2 scheitert am Bildvergleich (Bild bleibt stehen).
- Betroffene Prüffälle mit Seite und rein, 27 Dateien (Kamera, Prüfmodus,
  Biomechanik, Rückmeldung, Sprung, Lauf, Hantel, Bewegungsdaten, Training,
  Laden, Teil-1-Lecks), `--workers=2`: **397 bestanden, 2 übersprungen**
  (`gait.spec.ts:205` ohne `GAIT_EXPORT`, `barPathMessung` ohne
  `BAR_MESSUNG` — so vorgesehen), 0 gescheitert.

**Nach dem Einmergen** von `kydon-redesign` cf52830 und T2-5 (neuer Bau):

- Rein (`KYDON_NO_SERVER=1`): `deviceCheck`, `biomech`, `cameraCounter`,
  `cameraMode`, `feedback`, `r12Performance`: **178/178**.
- Mit Seite, 14 Dateien (`r12KameraLecks`, `deviceCheckCamera`,
  `jumpScreen`, `cameraModeFake`, `cameraPersonFake`, `cameraFake`,
  `feedbackUi`, `biomechWiring`, `biomechCalibrationUi`,
  `r12PerformanceLecks`, `loading`, `poseLag`, `gaitProScreen`, `workout`),
  `--workers=2`: **61 bestanden, 1 gescheitert**: Teil 1 › «Hantelweg:
  verlassen während der Auswertung» zählte nach fester 1 s ein Video noch
  lebend. Einzeln 3/3 grün; der Hantelweg nutzt die Erkennung nicht und
  ist vom Einmergen unberührt — Last. Die Wartezeit ist jetzt ein Abfragen
  bis 3 s (weiter unter dem 4-s-Wächter des alten Fehlers), die Erwartung
  unverändert; danach `r12PerformanceLecks` mit 2 Arbeitern **8/8**.
- `npm run lint` 0 Fehler; `checkLocale` en fr es nl da nb sv: alles
  stimmig.

Nicht gelaufen: die ganze Suite (Vorgabe: nur gezielt), alles auf dem
Telefon.

### 11.7 Offen nach Teil 2

- **Telefonmessung** (Stufe 6): 10 min Kamerazählung und 5 Videoanalysen
  hintereinander auf dem Pixel 10 Pro XL mit dem Prüfmodus (Ablauf in
  `echtgeraete-pruefmodus.md` §5c); Ergebnis gehört in R12.17.
- T2-3 (CSP `media-src`) und T2-4 (GPU-Erkennung nach Laufzeit-Rückfall):
  Freigabe.
- Aus §10 noch offen: Feedback-Überlagerung unter 4× Drosselung (Long
  Tasks, Bildrate), Bewegungsdaten-Speicher v49 (Größe je Eintrag,
  ungünstigster Bestand, Migration großer Bestände), Band nach V1.
- V1 (Worker), V3 (Einzelstücke beim Verlassen), V5 (Vorabspeicher):
  unverändert. Nachtrag R12.19e: T2-4, V1 und V5 erledigt (§12), V3 offen.

## 12. R12.19e: GPU-Ausfall, Belastungstests, technische Restpunkte

Messreihen: `design/redesign/r12/performance/r1219e/`. Messrechner geteilt,
Last 30–65 (absolute Zeiten dadurch etwa 6× zu hoch; Zähler und Trends
davon unberührt). Browser: Chromium 158 headless, künstliche Kamera.

### 12.1 T2-4 behoben: GPU fällt während der Erkennung aus

**Ursache, genauer als in §11.4:** Verliert die Erkennung ihren
WebGL-Kontext (GPU-Prozess neu gestartet, Treiber, Speicherdruck), wirft
MediaPipe **keinen** Fehler — `detectForVideo` liefert still keine
Körperpunkte. Der Zähler meldete «keine Person», der CPU-Rückfall (drei
Fehler in Folge) sprang nie an, und die kaputte Erkennung blieb als
Einzelstück im Speicher; jedes neue Öffnen nahm wieder sie.

**Behebung (`src/lib/pose.ts`, klein und abgegrenzt):**

- `glOf(task)` findet den WebGL-Kontext der Instanz (Graph-Runner →
  WASM-Modul → `ctx`). Jede Erkennung prüft je Bild `isContextLost()` und
  wirft dann `GL_LOST`.
- `fallBackToCpu(defekt, grund)`: merkt «GPU in dieser Sitzung ausgefallen»
  (danach legt `auto` gleich CPU an, auch für die Videoanalyse), schließt die
  defekte Erkennung und lädt dieselbe Einstellung auf CPU.
- `closeWithGl`: nach `close()` den Kontext über `WEBGL_lose_context`
  freigeben (der Browser gibt ihn sonst erst mit dem Speicherbereinigen
  frei); gilt auch für halb angelegte Instanzen (`closeHalfMade`).
- `close()` löscht den Einzelstück-Eintrag nur, wenn er noch derselbe ist
  (sonst hätte ein später geschlossenes altes Versprechen die neue
  CPU-Erkennung ausgetragen).
- `CameraCounter.tsx` und `CalibrationScreen.tsx` fallen bei
  `GL_LOST` (dreimal in Folge) oder dem bisherigen Kriterium zurück; scheitert
  auch CPU: «nicht unterstützt».

**Geprüfte Freigabewege:** Modellinstanzen (Einzelstück, `close`),
WebGL-Kontexte (erzeugt/lebend gezählt), Videoelemente im DOM, MediaStreams
und Spuren («live»), Listener (CDP), rAF und Bild-Rückrufe in Ruhe,
Intervalle, Ladeskripte, blob:-Adressen, abgebrochene Initialisierung,
GPU↔CPU-Wechsel. Dabei **neu gefunden und behoben**:
`src/lib/videoPose.ts` ließ nach Ende/Stillstand/Abbruch einen
`requestVideoFrameCallback` offen — je Videoanalyse +1 (Gegenprobe alter
Bau: 1 → 10 in 10 Analysen; neu: 0). `cleanup()` meldet ihn jetzt ab.

| GPU fällt im Lauf aus, 20 bzw. 10 Zyklen | alter Bau 090cfa7 | neu |
|---|---|---|
| erholt (neue Erkennung rechnet weiter) | **0 / 10** | **20 / 20** |
| lebende WebGL-Kontexte nach dem Zyklus | 0 (Erkennung bleibt ohne Kontext) | 1 |
| angelegte Erkennungen | 1 (die kaputte, immer wieder genommen) | 21 = 1 + je Ausfall genau 1 |
| Intervalle, Knoten, Listener | flach | flach (4 / 565 / 231) |

### 12.2 Belastungstests (`tests/r12Belastung.spec.ts`)

Je Ablauf 20 Zyklen ohne Neuladen; nach jedem Zyklus 1 s Ruhe, GC ×2,
1,5 s warten, GC, messen; danach «Speicherdruck kritisch»
(`Memory.simulatePressureNotification`) und RSS erneut. Leck-Regel
(`tests/belastungTrend.ts`): nach 2 Einschwing-Zyklen Steigung der
kleinsten Quadrate > Mindeststeigung und > 3 Standardfehler, ≥ 2/3 der
Schritte steigend, Viertel-Unterschied > 2× Reststreuung. Abläufe:
Kamerazähler, Videoanalyse (Laufanalyse mit Modell), GPU-Ausfall im Lauf,
GPU beim Anlegen gesperrt, Modell nicht ladbar, Kamera verweigert, Schließen
während der Initialisierung; dazu ein reiner Test der Leck-Regel.

**Leck oder verzögerte Freigabe — Befund:**

| Größe | Verlauf (Kamera, 20 Zyklen) | Einordnung |
|---|---|---|
| JS-Heap (`usedSize`) | 16,0 → 16,9 MB, +0,05 MB/Zyklus, abflachend (letzte 10 Zyklen +0,02) | **kein Seitenleck**: wächst in *jedem* Ablauf gleich, auch bei «Kamera verweigert» (nur Navigation). Schnappschuss Zyklus 6 → 16: +755 KB = 521 KB übersetzter Code (Nachoptimierung), 192 KB Browser-Puffer (Netzwerkprotokoll der Prüfverbindung, Leistungs- und Verlaufseinträge), **38 KB JS-Objekte** (≈ 4 KB/Zyklus, Ursache nicht zugeordnet) |
| Renderer-RSS ohne Druck | 521 → 830 MB, flacht ab Zyklus 16 ab | verzögerte Freigabe: mit Speicherdruck je Zyklus über 30 Zyklen **430–437 MB flach** (+0,15 MB/Zyklus, unter der Auflösung) |
| GPU-Prozess-RSS | 160–167 MB | flach |
| DOM-Knoten / Listener | 565–566 / 231–232 | flach |
| localStorage | 42 663 Zeichen, gleich | flach |

Gewertet werden daher: JS-Objekte aus dem Heap-Schnappschuss
(Schwelle 10 KB/Zyklus), RSS nach Speicherdruck, Knoten, Listener, dazu je
Zyklus exakt: 0 Spuren «live», 0 offene Bild-Rückrufe, 0 rAF in Ruhe,
0 blob:, 0 Ladeskripte, Intervalle und lebende Kontexte nicht über dem
Stand nach dem Einschwingen. `heapMb` und RSS ohne Druck werden nur
berichtet (Begründung im Prüffall bei `NUR_BERICHT`). Keine Schwelle wurde
gelockert, um einen Befund zu verdecken: die erste Fassung wertete `heapMb`
und schlug in allen 7 Abläufen an; der Schnappschuss zeigt, dass es nicht die
Seite ist.

**Spitze und bleibender Rest** (endgültiger Bau, 20 Zyklen, Last 15–25;
`final-*.json`). JS-Objekte = Schnappschuss nach GC, Zyklus 3 → 20;
RSS ohne Druck Anfang → Ende (Spitze), danach mit Druck:

| Ablauf | JS-Objekte KB (Steigung/Zyklus) | Heap MB | Renderer-RSS MB | nach Druck | Erkennungen, Kontexte, Spuren |
|---|---|---|---|---|---|
| Kamera | 6 696 → 6 732 (+2,4) | 15,3 → 16,9 | 522 → 458 (522) | 465 | 1 angelegt, 1 lebend, 0 von 20 Spuren live |
| Videoanalyse | 5 979 → 6 199 (**+13,5**, stufig) | 13,6 → 15,1 | 471 → 475 (480) | 481 | 1, 1, – ; 0 offene Bild-Rückrufe |
| GPU-Ausfall im Lauf | 6 514 → 6 472 (−1,7) | 15,0 → 17,1 | 484 → 611 (611) | 619 (**+2,6/Zyklus**) | 21 angelegt, 1 lebend; 20/20 erholt |
| GPU beim Anlegen gesperrt | 5 693 → 5 692 (+0,2) | 12,8 → 14,8 | 535 → 635 (637) | 638 | 40 angelegt und abgebaut, 0 Kontexte |
| Modell nicht ladbar | 4 934 → 4 945 (+0,5) | 10,7 → 11,8 | 299 → 304 | 307 | 0; 20 Abrufe |
| Kamera verweigert | 5 657 → 5 663 (+0,3) | 12,2 → 13,5 | 310 → 308 | 314 | 0, 0 Spuren |
| Schließen in der Initialisierung | 6 439 → 6 684 (+4,5) | 12,2 → 16,2 | 310 → 441 | 447 | 1, 0 Spuren live |

Alle 7 Abläufe und der Regeltest bestehen. **Zwei Reste, nicht behoben:**

- **Videoanalyse +13,5 KB JS-Objekte je Analyse**, stufig (Verdopplungen
  eines Feldes). Halter laut Schnappschuss (`BELASTUNG_DIFF=1`,
  `final-video-objekte-diff.json`): die Handle-Tabellen der WebGL-Schicht in
  der WASM-Laufzeit der Erkennungsbibliothek (`GL.textures`,
  `GL.framebuffers`, `GL.syncs`). Sie vergibt je Bild neue Nummern und gibt
  sie nie wieder (freie Plätze bleiben `null`) — rund 24 Byte je
  verarbeitetem Bild, frei erst mit der Erkennung. Hochgerechnet 1 h Kamera
  bei 30 B/s ≈ 2,6 MB. Bibliotheksverhalten, nicht KYDON-Code; die Regel
  schlägt nicht an (64,7 % steigende Schritte < 2/3), die Steigung liegt aber
  über der Schwelle — offen gemeldet.
- **GPU-Ausfall: +2,6 MB Renderer-RSS je Ausfall** auch nach Speicherdruck
  (JS-Objekte flach). Vermutlich WASM-Speicher der geschlossenen Instanz,
  den der Browser nicht sofort zurückgibt. Ein Ausfall je Sitzung ist der
  realistische Fall; vorher blieben ≈ 120 MB.

### 12.3 Akku und Wärme: was der Browser wirklich liefert

Gemessen in Chromium 158 headless (Linux, Rechner ohne Akku). Chrome
Android laut Dokumentation der Schnittstellen; **auf dem Pixel zu prüfen**
(Prüfmodus «Akku und Wärme», `echtgeraete-pruefmodus.md` §5c).

| Schnittstelle | Chromium 158 (gemessen) | Chrome Android (Dokumentation) | KYDON |
|---|---|---|---|
| `navigator.getBattery()` | vorhanden; liefert **Vorgabe** 1 · lädt · 0 · ∞ (kein Akku) | vorhanden, echte Werte (Stand in 1-%-Stufen, Laden) | Stand/Laden zu Beginn und Ende; Vorgabe = «nicht verfügbar» (neu, s. u.) |
| `PressureObserver` (Compute Pressure) | vorhanden, `knownSources` = `['cpu']`, in 4 s **kein Wert** | ab Chrome 125 (Desktop); auf Android nicht zugesagt | Verlauf nominal/fair/serious/critical, sonst «nicht verfügbar» |
| Temperatur | keine Web-Schnittstelle | keine | nicht angezeigt |
| Thermischer Zustand des Geräts | keine (`navigator.thermal` u. ä. fehlen) | keine | – |
| `navigator.deviceMemory` | 16 (gerundet, gedeckelt) | vorhanden (gerundet) | nicht als Messwert |
| `navigator.hardwareConcurrency` | 4 | vorhanden | nicht als Messwert |
| `performance.memory` | vorhanden (nicht standardisiert, grob) | vorhanden | – |
| `performance.measureUserAgentSpecificMemory` | fehlt (braucht Cross-Origin-Isolation, KYDON ist nicht isoliert) | dito | – |
| `navigator.connection` | `4g`, `saveData` false | vorhanden | – |

Permissions-Policy (`public/_headers`) nennt `compute-pressure` nicht → es
gilt die Vorgabe (`self`); gemessen `allowsFeature('compute-pressure')` =
true. Keine Änderung der Richtlinie nötig.

**Befund und Behebung:** Ein Rechner ohne Akku (und Headless-Chromium)
meldet laut Spezifikation die Vorgabe «voll, lädt, 0, ∞». Der Prüfmodus
hätte das als «100 % → 100 % · lädt» angezeigt — ein simulierter Wert als
Messwert. `src/lib/camera/energy.ts` (`isBatteryDefault`) wertet die Vorgabe
zu Beginn **und** am Ende als «nicht verfügbar»; wird unterwegs vom Netz
getrennt, gilt es als echter Akku. Prüffall in `tests/deviceCheck.spec.ts`.
Sonst schätzt `energy.ts` nichts (bestätigt).

### 12.4 Laufwinkel aus ≥ 3 gegen ≥ 7 Doppelschritten

`scripts/r12/gaitCyclesBench.ts`: 2400 künstliche Läufer, 60 B/s,
3 px Rauschen, Länge 2,2–13 Doppelschritte, nach gemessener Anzahl
gruppiert; Fehler gegen die bekannte Wahrheit, Abdeckung des angezeigten
Bandes (Ziel 0,95). Reihe: `laufwinkel-doppelschritte.json`.

| Kennzahl | Fehler95 n=2 | n=3 | ≥ 7 | Abdeckung n=2 (1,96 / t) | n=3 (1,96 / t) | ≥ 7 |
|---|---|---|---|---|---|---|
| Knie Aufsatz | 21,7° | 13,9° | 10,3° | 0,96 / 1,00 | 0,98 / 0,99 | 0,99 |
| Knie Stand max | 2,7 | 2,0 | 1,6 | 0,99 / 1,00 | 1,00 / 1,00 | 1,00 |
| Knie Schwung max | 1,7 | 1,7 | 1,1 | **0,89** / 1,00 | 0,92 / 0,98 | 0,98 |
| Oberschenkel vor | 5,2 | 4,1 | 3,8 | **0,82** / 0,95 | 0,92 / 0,96 | 0,93 |
| Oberschenkel zurück | 4,7 | 4,2 | 3,4 | 0,91 / 0,97 | 0,92 / 0,96 | 0,97 |
| Rumpf | 4,8 | 3,9 | 3,5 | **0,84** / 0,94 | 0,89 / 0,92 | 0,92 |
| Armbereich | 4,4 | 3,7 | 1,6 | **0,81** / 0,97 | 0,95 / 0,99 | 0,99 |
| Ellbogen | 0,7 | 0,5 | 0,3 | 0,87 / 0,97 | 0,96 / 0,99 | 1,00 |

**Entscheidung:** Mindestens 3 Doppelschritte bleiben (`MIN_CYCLES`);
mit 2 ist der Fehler 1,4–2,7× so groß wie ab 7 und das t-Band (t = 12,7)
unbrauchbar breit. Das Band nimmt jetzt das t-Quantil (`studentT975`)
statt 1,96 (`meanBand`), weil die Streuung aus n Doppelschritten geschätzt
wird: bei n = 3 steigt die Abdeckung von 0,89–0,98 auf 0,92–1,00, ab 7
ändert sich fast nichts (Band-Median Knie Aufsatz 13,5 → 13,7°).
**Offen:** Oberschenkel vor und Rumpf decken bei allen n nur 0,92–0,96 —
das Kettenband (24 Läufe, feste Saat) unterschätzt dort leicht (Fehler95
ab 11 Doppelschritten 3,82 gegen Kettenband 3,65; 3,54 gegen 3,32). Nicht
verändert; braucht mehr Kettenläufe oder eine andere Saat-Strategie.

### 12.5 V1 erledigt: Fehlerband im Worker

`src/lib/gaitBand.worker.ts` + `src/lib/gaitBandJob.ts` (`computeBand`):
ein Modul-Worker je Rechnung, nach Ergebnis/Fehler/Abbruch beendet;
Rückfall in den Hauptfaden, wenn `Worker` fehlt, der Bau scheitert oder der
Worker vor der ersten Nachricht ausfällt. Fachlogik bleibt in `src/domain`.
Gemessen (`mockups/r12-performance.spec.ts`, `NUR=band`, 4× gedrosselt,
Last 44–65; zwei Paare, je zwei Läufe):

| | Hauptfaden | Worker |
|---|---|---|
| gesamt | 111–133 s | 67–112 s |
| Long Tasks | 63–75 | 25–71 |
| Summe Long Tasks | 105–126 s | **7,4–25 s** |
| Median Long Task | 914–1087 ms | **64–97 ms** |
| über 200 ms | 53–55 | **4–15** |
| längste | 5,3–8,6 s | 3,2–4,7 s (Demo-Video, Analyse, Anzeige) |

Ergebnisgleich: `tests/r12BandWorker.spec.ts` legt die CSP aus
`public/_headers` an (`worker-src 'self'`): Worker angelegt und beendet,
kein Verstoß, Band = `errorBandForVideo` in Node (relative Toleranz 1e-9:
Node und Chromium rechnen `Math.sin`/`atan2` in der letzten Stelle
verschieden, gemessen ≤ 1e-13), Anzeige mit und ohne Worker gleich;
«Abbrechen» beendet den Worker. Der einzige CSP-Bericht auf der Seite ist
zods `new Function`-Probe (Dokument, nicht Worker; ohne Folgen).

### 12.6 Bewegungsdaten: Größe je Satz und Training (v49)

`scripts/r12/motionSizeBench.ts`, Rundreise über `parseStoredData`:

| Fall | Zeichen |
|---|---|
| typischer Kamerasatz (10 Wdh.) | 2 708 (Zeilen je Wdh. 202, 75 % des Satzes) |
| derselbe verdichtet (ältere Sätze) | 698 |
| ungünstigster Satz | 17 185 (verdichtet 6 598) |
| Training 24 Sätze ohne Kamera | 2 497 |
| Training mit 10 Kamerasätzen voll / verdichtet | 29 698 / 9 598 |

Kandidaten: A — Vorgabewerte weglassen: 2 652 statt 2 708 (−2 %,
verlustfrei); B — Qualität je Wdh. weglassen: 2 172 (−20 %, **nicht**
verlustfrei, bräuchte v50 mit Migration). Höchster Gesamtgewinn von B über
die 20 ausführlich gehaltenen Sätze: 9,6 KB typisch, 28,8 KB ungünstig
(≤ 0,55 % des Speichers von 5,24 Mio. Zeichen). **Entscheidung: keine
Schemaänderung**; die bestehende Verdichtung (`compactWorkoutsMotion`,
Budget 100 000 Zeichen) begrenzt bereits.

### 12.7 V5 entschieden: Bewegungs-Teilpakete bleiben im Vorabspeicher

Aus dem Bau gemessen (gzip -9): Vorabspeicher 454 Einträge, 12,9 MB roh,
5,47 MB gz. Bewegungs-Teilpakete (Lauf, Sprung, Hantelweg, Liste,
Zählmodelle, Kamera, Kalibrierung, `pose`, `videoPose`, `videoFrames`)
119 KB gz, Worker neu +16,8 KB gz, Erkennungsbibliothek 43,7 KB gz:
zusammen 180 KB gz = **3,3 %** des Vorabspeichers. Erstes Laden: unberührt
(der Vorabspeicher füllt sich nach dem Start im Hintergrund). Ohne Netz:
ohne die Teilpakete öffnet keiner der Messbildschirme (Regel 3 «Messen
funktioniert ohne Netz»); Modelle und WASM kommen ohnehin erst beim ersten
Gebrauch in den Laufzeit-Cache. 3,3 % gegen Offline-Messen: bleiben drin.

### 12.8 Prüfergebnisse

Gemerged: `kydon-redesign` (mit R12.19d). Endgültige Bauten
`scripts/pruefbau.sh` (vor und nach dem Einmergen; Erkennungscode vom
Einmergen unberührt). `npm run lint` grün.

- `tests/r12Belastung.spec.ts`: 8/8 (7 Abläufe × 20 Zyklen + Regeltest).
- `deviceCheckCamera`, `deviceCheck`, `pixelProtocol`, `pixelProtocolCamera`:
  33/33 (Last ≈ 17). Darin die zwei unter Last schwankenden Fälle
  «Akku und Wärme», jetzt an Ereignisse gekoppelt: Akkuattrappe sinkt
  gesteuert nach dem Messbeginn (vorher 1,5 s nach Seitenaufbau — unter Last
  vor dem Messbeginn; kein App-Fehler, `startEnergyRecorder` fragt den Akku
  sofort ab), Warten auf gemessene Erkennungen statt fester Zeit, Bildrate in
  irgendeinem 10-s-Fenster statt Fenster 0 (unter Last liegt die erste
  Erkennung nach 10 s), Ladewartezeit 180 s.
- `r12BandWorker`, `r12KameraLecks`, `cameraModeFake`, `gaitPro`, `gait`,
  `motionRecord`: 96/96.
- Gegenprobe alter Bau 090cfa7 (`bel-vorher-*`): GPU-Ausfall 0/10 erholt,
  offene Bild-Rückrufe 1 → 10.

## 13. Speicherwachstum der Videoanalyse behoben (22.12.)

**Ursache** (Heap-Schnappschuss nach 20 Analysen, Basis d7813e4): Die
WebGL-Schicht im Ladeskript von tasks-vision 1.1.0 vergibt Nummern aus einem
gemeinsamen Zähler und füllt jede Tabelle bis dorthin auf. `GL.textures`,
`GL.framebuffers` und `GL.syncs` waren je 60 KB groß und fast leer; sie
wachsen mit jedem Bild, solange die Erkennung lebt (Einzelstück, ganze
Sitzung). Alle übrigen Tabellen blieben gleich.

**Behebung:** `scripts/mediapipeGl.ts` ersetzt beim Kopieren nach
`public/mediapipe` die eine Funktion `getNewId`: vergeben wird die kleinste
freie Nummer. Passt die Stelle nicht (andere Fassung), bricht der Bau ab.
Prüffälle: `tests/mediapipeGl.spec.ts`.

| `tests/r12Belastung.spec.ts` «Videoanalyse», 20 Zyklen | vorher | nachher |
|---|---|---|
| JS-Objekte, Zyklus 1 → 20 | 6 197 → 6 358 KB | 6 148 → 6 155 KB |
| Steigung je Analyse (ab Zyklus 3) | +8,0 KB | +0,6 KB |
| Zuwachs der Feldspeicher, Zyklus 3 → 20 | +129 KB | +1,8 KB |

Die Leckregel schlug auf der Basis in diesem Lauf nicht an (der in §12.2
genannte Wert war +13,5 KB je Analyse, hier +8,0 KB).

**Echte Erkennung, Original gegen geändert** (Modell lite, Testbilder, ohne
App): 400 Bilder auf GPU, Feldspeicher 143 → 237 KB gegen 104 → 104 KB;
160 Bilder auf CPU, 70 → 71 KB gegen 69 → 69 KB. Die Punkte der ersten
80 Bilder sind auf beiden Wegen bitgleich.

**Offen:**

- Wer die Erkennung schon einmal geladen hat, behält das alte Ladeskript im
  Zwischenspeicher «pose» (bis zu ein Jahr, Befund B2 der
  Auslieferungsprüfung). Nicht geändert: ein neuer Name lüde auch die Modelle
  neu und brauchte dafür Netz.
- Die Erkennung wird beim Verlassen weiter nicht geschlossen (V3); der
  Renderer-Speicher mit geladenem Modell bleibt. Telefonmessung fehlt.
