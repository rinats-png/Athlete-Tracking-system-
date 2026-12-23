# R11.7 – Performance und Skalierbarkeit

Stand: 20.12.2026, Zweig `worktree-agent-a36b7602639f74825` (Basis
`kydon-redesign` 8e883e3). Messdaten liegen in
`design/redesign/r11/performance/`, die Messungen in `mockups/r11-*.ts`,
der Leitplanken-Prüffall in `tests/r11Performance.spec.ts`.

## 1. Umgebung

| | |
|---|---|
| Browser | Chromium 158.0.8127.88 (Playwright, headless) |
| Viewport | 412 × 915 CSS-px, Faktor 2, Touch (Projekt `phone`) |
| CPU | Intel Xeon @ 2,30 GHz, 4 Kerne, **mit anderen Prozessen geteilt** |
| Drosselung | CDP `Emulation.setCPUThrottlingRate` = 4 |
| Bau | Produktionsbau (`npm run build`, `VITE_TRAINING_PLAN=preview`, Werte aus `.env.example`), ausgeliefert mit `vite preview` |
| Netz | lokal; Service Worker blockiert, Supabase-Anfragen abgewiesen (Gerät zuerst, ohne Abgleich) |
| Vorher | Bau von 8e883e3 (Port 4391) |
| Nachher | Bau mit cad575e + 0524640 (Port 4393) |
| Wiederholung vorher | Bau von 8e883e3, 0/100/1 000/Grenze, unter niedrigerer Last |

**Last auf dem Rechner.** Auf demselben Rechner liefen andere Agenten.
Die Last lag während der Vorher-Messung zwischen 7 und 30, während der
Nachher-Messung zwischen 7 und 17 (`os.loadavg`, je Datenmenge im JSON
unter `lastVorher`/`lastNachher`). **Absolute Zeiten sind deshalb
verrauscht** und nur grob vergleichbar. Belastbar sind die
lastunabhängigen Zählungen: gerenderte Komponenten, DOM-Knoten,
DOM-Mutationen, Anzahl grosser `JSON.parse`/`stringify`, Timer-Rückrufe.
Zum Abgleich wurde die Vorher-Messung für 0 / 100 / 1 000 / Grenze unter
der späteren, niedrigeren Last wiederholt (Abschnitt 4.2).

## 2. Methode

**Testdaten.** `tests/perfData.ts` erzeugt einen Bestand in der echten
Store-Form (`StoredData`, Schema 48, besteht `parseStoredData` ohne
Verwerfungen). Der Generator ist deterministisch (mulberry32, Seed
20261219, Stichtag 19.12.2026):

- Einheiten mit 3 bis 5 Übungen aus dem Katalog, im Mittel 10 Sätze.
- Ein Tagebuch, verknüpft mit den Einheiten, plus Fülltage.
- Alle 56 Tage eine Diagnostik mit 10 Tests (Werte über `deriveMetrics`) und Biometrie.
- Die Zeitspanne beträgt `min(3650, max(90, N))` Tage.

| Einheiten | Sätze | Tagebuchtage | Ergebnisse | Diagnostiken | JSON-Zeichen |
|---|---|---|---|---|---|
| 100 | 1 002 | 100 | 20 | 2 | 0,20 Mio. |
| 1 000 | 10 076 | 1 000 | 180 | 18 | 1,98 Mio. |
| 2 656 (Grenze) | 26 602 | 2 621 | 480 | 48 | 5,23 Mio. |
| 5 000 | 49 997 | 3 650 | 660 | 66 | 9,30 Mio. |
| 10 000 | 100 243 | 3 650 | 660 | 66 | 17,11 Mio. |

Bestände bis zur Grenze liegen in `localStorage` (`kydon.data.v1`).
Grössere Bestände passen dort nicht hinein. Sie werden nur als
Zweitschrift in IndexedDB gelegt und von der App beim Start
wiederhergestellt. Genau das geschieht auch bei einem echten Nutzer,
dessen Bestand über die Quote gewachsen ist.

**Messung im Browser** (`mockups/r11-performance.spec.ts`; keine Prüfung,
schreibt JSON):

- *Start:* drei Kaltstarts. Erfasst werden FCP und LCP (PerformanceObserver), „Ruhe“ (600 ms ohne DOM-Änderung und ohne Long Task), Long Tasks, grosse `JSON.parse` (ab 50 000 Zeichen) und der JS-Heap nach GC (`HeapProfiler.collectGarbage` und `Runtime.getHeapUsage`). Angegeben sind Median und Minimum.
- *Navigation:* zwölf Hauptbereiche, gewechselt im Router per `pushState` und `popstate`. Gemessen werden der erste und der zweite Besuch bis zur Ruhe, Long Tasks, DOM-Knoten und DOM-Mutationen. In einer dritten Runde zählt ein DevTools-Hook die React-Commits und die tatsächlich gerenderten Komponenten.
- *Suche:* Übungsdatenbank (`/plan/uebungen`) und globale Suche (`/suche`), Zeichen für Zeichen getippt. Erfasst wird die Zeit je Zeichen bis zur Ruhe.
- *Leerlauf:* 10 s ohne Eingabe. Gezählt werden Timer-, Intervall- und rAF-Rückrufe, Commits und Mutationen.
- *Speicherleck:* acht Runden über fünf Bereiche. Der Heap wird nach GC je Runde gemessen.
- *Schreiben:* eine Gewichtseingabe im Tagebuch. Gemessen werden Long Tasks, `stringify` und das Schreiben in den Speicher.
- *Speichergrenze:* eigener Ablauf (Abschnitt 5).

Daneben gibt es drei kleinere Messungen:

- `mockups/r11-fachlogik-bench.ts`: reine Fachlogik in Node, ungedrosselt, Minimum aus 5 Läufen.
- `mockups/r11-schreibpfad.spec.ts`: Schreibpfad bei 5,1 Mio. Zeichen.
- `mockups/r11-bundle.mjs`: Bündelgrössen, roh und gzip -9.

Wiederholen:

```bash
npx vite preview --outDir <dist> --port 4393 --strictPort &
BASE=http://127.0.0.1:4393 OUT=design/redesign/r11/performance/nachher.json \
  npx playwright test -c <config ohne webServer> mockups/r11-performance.spec.ts --project=phone
```

## 3. Gefundene Engpässe

| # | Schwere | Ort (vorher) | Befund |
|---|---|---|---|
| 1 | **kritisch** | `src/lib/store/AppDataProvider.tsx:474` und `:442–449` | **Datenverlust an der Speichergrenze, ohne Warnung.** Ist die Quote voll, scheitert `saveData`. Der Hinweis erscheint, die Eingabe landet nur in der IndexedDB-Zweitschrift. Nach einem Neustart gewinnt der alte, volle localStorage-Stand, denn die Zweitschrift wird nur gelesen, wenn localStorage *fehlt*. Die Eingabe ist weg, und der Hinweis erscheint nicht mehr. |
| 2 | hoch | `src/lib/store/AppDataProvider.tsx:449` | Ein Bestand, der über die Quote gewachsen ist (≥ 5 000 Einheiten), wird beim Start aus IndexedDB geholt. Das Scheitern von `saveData` danach wurde verschluckt, der Hinweis „Speicher voll“ fehlte. |
| 3 | hoch | `src/features/training/TrainingScreen.tsx:125` | Das Trainingslog rendert **alle** Einheiten: 18 735 Komponenten und 3,7 s Long Tasks an der Grenze, 35 143 Komponenten und 18 s Long Tasks bei 5 000. Bei 10 000 Einheiten stürzte der Renderer ab („Target crashed“, Kernel-OOM). |
| 4 | mittel | `src/domain/training.ts:160` (`blockCompare`) und `e1rmHistory` | Der Blockvergleich berechnet für *jede* Einheit den besten e1RM und filtert erst danach nach dem Zeitfenster. Das kostet O(Einheiten × Sätze) je Übung und wird zwölfmal je Bildschirm aufgerufen, ausserdem in `cockpitSignals` und `runInsights`. Bei 10 000 Einheiten: Cockpit 719 ms, Hinweise 767 ms (Node, ungedrosselt). |
| 5 | mittel | `src/lib/store/AppDataProvider.tsx:477` | Jede Eingabe schrieb sofort eine vollständige IndexedDB-Zweitschrift. `put` klont synchron. Bei 5,1 Mio. Zeichen kostet das 46 ms ungedrosselt und 236 ms bei 4×, zusätzlich zu `stringify` und `setItem`. Schnelles Tippen erzeugt je Zeichen eine Kopie. |
| 6 | mittel | `src/features/training/E1rmTrend.tsx` | Nach Behebung von Nr. 3 wuchs /training weiter mit dem Bestand: 12 Verläufe mit je vier SVG-Knoten pro Einheit. Das waren 12 489 DOM-Knoten an der Grenze und 42 605 bei 10 000 Einheiten. |
| 7 | niedrig | `src/features/search/SearchScreen.tsx:46,189` | Die globale Suche braucht 150 bis 250 ms je Zeichen (4×), **unabhängig vom Bestand**. Je Tastendruck rendern rund 180 Komponenten, weil die Eingabe als `?q=` in der Adresse steht und `searchAll` über alle Dokumente läuft. |
| 8 | niedrig | `src/lib/store/schema.ts` (`parseStoredData`) | `JSON.parse` und die zod-Prüfung laufen bei jedem Start über den ganzen Bestand. Das kostet in Node 28 / 106 / 181 / 329 / 745 ms bei 100 / 1 000 / 2 600 / 5 000 / 10 000 Einheiten, im Browser an der Grenze 124 bis 138 ms (4×). Das ist im heutigen Aufbau angelegt. |

Ohne Befund blieben:

- *Leerlauf:* keine Timer-Rückrufe und keine Commits in 10 s. Vereinzelte Intervall-Rückrufe stammen vom Router oder Abgleich, ohne Commit und ohne Mutation.
- *Speicherlecks:* Der Heap wächst über acht Runden um 0,1 bis 0,5 MB, ohne Trend.
- Alle übrigen Bereiche (/verlauf, /tagebuch, /analyse, /plan, /diagnostik, /woche, /belastung, /mehr, /) rendern eine vom Bestand unabhängige Zahl an Komponenten.

## 4. Vorher / Nachher

### 4.1 Vollständige Messreihe (vorher unter höherer Last)

Werte `vorher → nachher`. „n. e.“ heisst: in der Vorher-Messung nicht
erfasst, weil der DOM-Zähler erst später dazukam. Die Spalte 10 000 hat
vorher keinen Wert, weil der Renderer abstürzte.

| Messgröße | leer | 100 | 1 000 | Grenze 2 656 | 5 000 (IDB) | 10 000 (IDB) |
|---|---|---|---|---|---|---|
| Start FCP, Median (ms) | 1052 → 868 | 3008 → 972 | 2484 → 1452 | 2648 → 1056 | 6216 → 1500 | Absturz → 3272 |
| Start bis Ruhe, Median (ms) | 1375 → 1181 | 4130 → 1378 | 3255 → 1876 | 3483 → 1212 | 6576 → 1692 | Absturz → 3461 |
| Start Long Tasks (ms) | 666 → 539 | 2690 → 741 | 1869 → 1202 | 2294 → 734 | 5010 → 1105 | Absturz → 2790 |
| Heap nach Start (MB) | 8,7 → 8,7 | 9,7 → 9,7 | 11,9 → 11,9 | 15,8 → 15,8 | 20,9 → 21,0 | – → 31,0 |
| **/training gerenderte Komponenten** | 106 → 106 | 843 → 354 | **7 143 → 354** | **18 735 → 354** | **35 143 → 354** | – → 354 |
| **/training DOM-Mutationen** | 11 → 11 | 513 → 443 | 4 500 → 89 | 11 076 → 89 | 20 722 → 89 | – → 89 |
| /training DOM-Knoten | n. e. → 323 | n. e. → 1 813 | n. e. → 1 277 | n. e. → 1 285 | n. e. → 1 291 | – → 1 305 |
| /training erster Besuch (ms) | 377 → 394 | 2251 → 519 | 6194 → 1486 | 10278 → 552 | 24268 → 643 | – → 1255 |
| /training Long Tasks (ms) | 62 → 0 | 310 → 0 | 2464 → 137 | 3713 → 71 | 18144 → 182 | – → 515 |
| /verlauf erster Besuch (ms) | 431 → 331 | 1210 → 488 | 1050 → 717 | 1454 → 437 | 4022 → 438 | – → 524 |
| /verlauf Long Tasks (ms) | 0 → 0 | 106 → 0 | 305 → 92 | 431 → 0 | 2017 → 114 | – → 112 |
| /analyse erster Besuch (ms) | 253 → 126 | 1294 → 264 | 1054 → 828 | 767 → 320 | 1116 → 401 | – → 656 |
| /tagebuch erster Besuch (ms) | 361 → 217 | 1832 → 246 | 767 → 1089 | 524 → 177 | 962 → 171 | – → 391 |
| Übungssuche je Zeichen, Median (ms) | 24 → 10 | 39 → 11 | 27 → 29 | 27 → 9 | 30 → 18 | – → 15 |
| Globale Suche je Zeichen, Median (ms) | 272 → 150 | 571 → 186 | 519 → 214 | 390 → 134 | 507 → 244 | – → 189 |
| Leerlauf 10 s: Timeout/Intervall/rAF | 0/0/0 → 0/0/0 | 0/0/0 → 0/0/0 | 0/0/0 → 0/2/0 | 0/1/0 → 0/0/0 | 0/0/0 → 0/0/0 | – → 0/0/0 |
| Heap-Zuwachs Runde 1→8 (MB) | 0,4 → 0,4 | 0,5 → 0,4 | 0,5 → 0,5 | 0,3 → 0,5 | 0,1 → 0,5 | – → 0,5 |
| Schreiben: Long Tasks (ms) | 365 → 50 | 204 → 60 | 151 → 111 | 1313 → 278 | 1368 → 536 | – → 1026 |
| „Speicher voll“-Hinweis bei Bestand über der Quote | – | – | – | – | **nein → ja** | – → ja |

Lesart:

- Die Zählungen für /training (Komponenten, Mutationen) hängen jetzt nicht mehr vom Bestand ab. Das ist die eigentliche Wirkung, und sie ist unabhängig von der Last.
- **Die Startzeiten in dieser Tabelle taugen nicht für einen Vergleich.** Bei 100 bis 2 656 Einheiten sind sie vorher vor allem durch die höhere Last schlechter. Die Wiederholung unter niedrigerer Last (4.2) zeigt beim Start keinen Unterschied, der über die Streuung hinausgeht. Die Heap-Werte nach dem Start sind gleich.
- Ab 5 000 Einheiten startet die App vorher tatsächlich langsamer. Grund ist, dass der Startbildschirm Cockpit und Hinweise rechnet (Nr. 4, Abschnitt 4.3). Die Grössenordnung im Browser ist hier aber nicht sauber von der Last zu trennen.
- Beim Schreiben bleibt bei 10 000 Einheiten ein grosser Rest. Er besteht aus `stringify` des ganzen Bestands (189 ms bei 4×) und dem gescheiterten `setItem`-Versuch. Beides ist im Aufbau angelegt (Abschnitt 7).

### 4.2 Wiederholung der Vorher-Messung unter vergleichbarer Last

Vorher-Bau erneut gemessen (`vorher-wiederholung.json`), diesmal bei
*niedrigerer* Last als die Nachher-Messung. Der Vergleich fällt damit
eher zu Ungunsten von „nachher“ aus.

| Messgröße | leer | 100 | 1 000 | Grenze 2 656 |
|---|---|---|---|---|
| Last (1-min-Mittel zu Beginn) | 4,9 → 13,9 | 6,4 → 8,7 | 5,4 → 11,8 | 4,6 → 17,3 |
| Start bis Ruhe, Minimum aus 3 (ms) | 1319 → 1158 | 987 → 1245 | 990 → 1640 | 1032 → 1143 |
| **/training erster Besuch (ms)** | 623 → 394 | 621 → 519 | 1628 → 1486 | **5046 → 552** |
| **/training zweiter Besuch (ms)** | 75 → 42 | 306 → 224 | **1484 → 411** | **5864 → 197** |
| /training Long Tasks (ms) | 0 → 0 | 70 → 0 | 490 → 137 | 1963 → 71 |
| /training gerenderte Komponenten | 106 → 106 | 843 → 354 | 7 143 → 354 | 18 735 → 354 |
| **/training DOM-Knoten** | 323 → 323 | 3 071 → 1 813 | **23 379 → 1 277** | **59 755 → 1 285** |
| /verlauf erster Besuch (ms) | 511 → 331 | 418 → 488 | 618 → 717 | 784 → 437 |
| Globale Suche je Zeichen (ms) | 140 → 150 | 138 → 186 | 143 → 214 | 134 → 134 |
| Schreiben: Long Tasks (ms) | 0 → 50 | 53 → 60 | 147 → 111 | 336 → 278 |
| Schreiben: `stringify` (ms) | 0 → 0 | 3 → 4 | 17 → 20 | 56 → 41 |

Ergebnis:

- **Start:** unverändert, innerhalb der Streuung durch die Last.
- **/training:** an der Grenze rund zehnmal schneller, der DOM ist 46-mal kleiner.
- **Übrige Bereiche und Suche:** unverändert, ebenfalls innerhalb der Streuung.
- **Schreiben:** Die Werte unterscheiden sich kaum. Die Drosselung der Zweitschrift wirkt erst bei mehreren Eingaben kurz hintereinander; gemessen wurde hier nur eine einzelne Eingabe.

### 4.3 Fachlogik (Node, ungedrosselt, Minimum aus 5)

`design/redesign/r11/performance/fachlogik-{vorher,nachher}.json`. Auch
hier schwankte die Last. Die Zeile „Parse + Schema“ ist unverändert im
Code; ihr Unterschied zeigt also die Streuung durch die Last.

| Funktion | 1 000 | 2 600 | 5 000 | 10 000 |
|---|---|---|---|---|
| JSON.parse + Schema (unverändert) | 106 → 68 | 181 → 119 | 329 → 228 | 745 → 498 |
| `blockCompare` ×12 | 1,5 → 0,2 | 15,9 → 0,3 | 17,9 → 0,8 | **121 → 8** |
| `e1rmHistory` ×12 | 1,8 → 0,8 | 16,0 → 2,9 | 24,0 → 14,8 | **181 → 39** |
| `cockpitSignals` + `cockpitOverview` | 21,8 → 3,0 | 62,8 → 9,3 | 144,6 → 23,5 | **719 → 72** |
| `runInsights` | 26,0 → 8,1 | 53,0 → 10,5 | 155,4 → 21,7 | **767 → 72** |

### 4.4 Bündel (gzip -9)

`design/redesign/r11/performance/bundle.json`

| | vorher | nachher |
|---|---|---|
| Einstieg `index-*.js` | 1 252 KB / 375 KB gz | 1 253 KB / 376 KB gz |
| Startpaket (JS + CSS aus `index.html`) | 1 382 KB / 400 KB gz | 1 383 KB / 400 KB gz |
| Alle JS-Dateien (380) | 9 893 KB / 3 262 KB gz | 9 896 KB / 3 263 KB gz |
| CSS | 130 KB / 25 KB gz | 130 KB / 25 KB gz |

Das Budget in `tests/loading.spec.ts` (1 500 KB Einstieg) ist
eingehalten. Die Sprachdateien (je 260 bis 290 KB, 87 bis 91 KB gz)
werden einzeln nachgeladen. Den Einstieg dominieren Testkatalog,
Referenzen und Sportprofile (Empfehlung E5).

## 5. Speichergrenze

**Quote:** Chromium erlaubt 5 242 843 Zeichen je Origin. Gezählt werden
Schlüssel und Werte in UTF-16-Zeichen; Umlaute zählen wie ASCII. Andere
Schlüssel belegen rund 560 Zeichen. Der grösste Bestand, der passt, hat
**2 656 Einheiten** mit 26 602 Sätzen, 2 621 Tagebuchtagen und 480
Testergebnissen, insgesamt 5 230 666 Zeichen.

**Platzbedarf je Eintrag** (gemessen am erzeugten Bestand und an der
Schemaform):

| Eintrag | Zeichen |
|---|---|
| Trainingseinheit (~10 Sätze, UUIDs) | ~2 000 |
| Tagebuchtag | 330–400 |
| Mahlzeit | 680–800 |
| Testergebnis | ~630 |
| Ergebnisfoto | bis 340 000 (`MAX_PHOTO_CHARS`) |
| Gesundheitsfoto | bis 160 000 (bis 400 Stück zulässig) |

Daraus geschätzt:

- Wer jeden Tag trainiert, Tagebuch führt und vier Mahlzeiten erfasst, erreicht die Grenze nach **rund 3 Jahren**.
- Ohne Ernährung sind es rund 9 Jahre.
- **15 bis 35 Fotos** allein füllen die Quote.

**Was an der Grenze geschieht.** Ablauf „R11.7 Speichergrenze“: Bestand
bis kurz unter die Quote, Füllschlüssel, dann ein Gewicht im Tagebuch.

| | vorher | nachher |
|---|---|---|
| Schreiben scheitert, Hinweis erscheint | ja | ja |
| Eingabe in localStorage | nein | nein |
| Eingabe in der IndexedDB-Zweitschrift | ja | ja |
| **Nach Neustart: Eingabe sichtbar** | **nein (Feld leer)** | **ja (77,7)** |
| Nach Neustart: Hinweis sichtbar | **nein** | ja |
| Seitenfehler | keine | keine |

**Behebung** (cad575e):

- Scheitert `saveData`, wird die Zweitschrift *sofort* geschrieben (`backupNow`). In derselben Transaktion steht daneben der Vermerk, welchen Text im localStorage sie überholt hat (Fingerabdruck).
- Beim Start gewinnt die Zweitschrift, wenn genau dieser Text noch im localStorage steht.
- Gelingt ein späteres Schreiben, passt der Fingerabdruck nicht mehr, und der Vermerk ist hinfällig. Nimmt man eine Eingabe zurück, passt er zufällig wieder; darum trägt der Vermerk eine Kennung, und ein Stand löscht ihn nur, wenn sein Fenster ihn beim Entstehen kannte. Die Uhr entscheidet nichts.
- Andere offene Fenster übernehmen den Stand über einen `BroadcastChannel`; am localStorage sähen sie nichts.
- Ohne Vermerk bleibt localStorage die Wahrheit (eigener Prüffall).
- Bestände über der Quote zeigen nach der Wiederherstellung den Hinweis.
- Nachtrag 23.12.2026: Bis dahin stand der Vermerk als `kydon.data.backupNewer` im localStorage selbst. War der bis aufs letzte Zeichen voll, passte er nicht hinein, und die Eingabe war nach dem Neustart weg; ein zweites Fenster überschrieb sie. Ein alter Vermerk wird noch gelesen.

Die App stürzt an der Grenze nicht ab. Bestände über der Quote laufen
vollständig aus IndexedDB, auch mit 10 000 Einheiten. Jede Eingabe löst
dann aber einen gescheiterten `setItem`-Versuch aus.

## 6. Umgesetzte Optimierungen

| Commit | Änderung | Begründung (Messung) |
|---|---|---|
| cad575e | **Trainingslog seitenweise**: die neuesten 30, Knopf „Ältere Einheiten anzeigen (n)“ in 8 Sprachen (`TrainingScreen.tsx:38,149,173`). Bestwerte und Wochenvolumen in `useMemo`. | Nr. 3. /training rendert jetzt 354 statt 18 735 Komponenten an der Grenze. Der Absturz bei 10 000 ist behoben. |
| cad575e | **`blockCompare` nur im Fenster**: Vorfilter nach Tag, bevor der beste e1RM einer Einheit gerechnet wird. **`e1rmHistory`** filtert vor dem Sortieren (`src/domain/training.ts:87,165`). | Nr. 4. Gleiches Ergebnis, im Prüffall gegen die alte Fassung bei 1 500 Einheiten und mehreren Stichtagen geprüft. Cockpit und Hinweise rechnen bei 10 000 Einheiten etwa zehnmal schneller. |
| cad575e | **Gedrosselte Zweitschrift**: die erste sofort, dann höchstens alle 1,5 s der jeweils letzte Stand; nachgeholt bei `pagehide` und `visibilitychange` (`src/lib/store/backup.ts:163–260`). | Nr. 5. Schnelles Tippen erzeugt nicht mehr je Zeichen einen synchronen Klon des ganzen Bestands. Prüffall: der letzte Stand kommt an. |
| cad575e | **Kein Datenverlust an der Speichergrenze** (Abschnitt 5, `AppDataProvider.tsx:444,480–507`). | Nr. 1 und 2. |
| 0524640 | **Lange e1RM-Verläufe als Pfad**: ab 90 Punkten zwei SVG-Pfade statt vier Knoten je Einheit, gleiches Bild; darunter bleibt der Tooltip je Punkt. `Math.min(...werte)` ersetzt (`E1rmTrend.tsx`). | Nr. 6. /training hat jetzt rund 1 300 DOM-Knoten, unabhängig vom Bestand. Nach cad575e allein waren es noch 12 489 an der Grenze und 42 605 bei 10 000 Einheiten; vor R11.7 waren es 59 755 an der Grenze. |

Die Optimierungen aus R8 bis R10 bleiben unberührt: Bildbreiten und
`srcset`, Lazy-Loading, Freisteller ohne Filter, kein Vorab-Cache für
/uebungen und Code-Splitting. Bündelgrössen siehe 4.4.

**Leitplanken** (`tests/r11Performance.spec.ts`, 8 Prüffälle):

- `e1rmHistory` und `blockCompare` liefern dasselbe wie die alte Fassung.
- Cockpit und Hinweise rechnen bei 10 000 Einheiten in unter 500 ms.
- Das Trainingslog zeigt 30 Einheiten und lädt seitenweise nach; bis 30 Einheiten gibt es keinen Knopf.
- Lange Verläufe zeichnen als Pfad, /training bleibt unter 2 500 DOM-Knoten.
  Beim Zusammenführen mit dem Übungskatalog (R11.2) wurde die Schwelle von 90 auf 40 Punkte gesenkt. Grund: Mit dem Katalog hatten vier Verläufe 85–87 Punkte, /training kam so auf 2 598 Knoten. Ab 40 Punkten liegen die Punkte unter 8 px auseinander, ein Tooltip je Punkt ist dort nicht zu treffen.
- Die Zweitschrift bekommt nach schnellem Tippen den letzten Stand.
- Volle Quote: die Eingabe übersteht den Neustart.
- Ohne Marke gewinnt localStorage.

Gegen den alten Bau scheitern die Prüffälle zum Trainingslog und zur
vollen Quote wie erwartet.

## 7. Verbleibende Grenzen

1. **localStorage als Hauptspeicher.** Die Quote liegt bei rund 5 Mio. Zeichen. Jede Eingabe serialisiert den *ganzen* Bestand (`stringify` 41 bis 189 ms bei 4×, je nach Grösse) und schreibt ihn synchron. Jeder Start parst und prüft den ganzen Bestand. Über der Quote läuft die App aus IndexedDB, versucht aber bei jeder Eingabe vergeblich `setItem`.
2. **Hinweistext.** `storage.blocked` sagt „Eingaben gelten nur für diese Sitzung“. Seit cad575e stimmt das an der vollen Quote nicht mehr, denn die Eingaben bleiben über die Zweitschrift erhalten. Eine Textänderung betrifft alle 8 Sprachen. Sie ist nicht umgesetzt, nur vorgeschlagen (E2).
3. **Keine Vorwarnung.** Die App warnt erst, wenn die Quote voll ist.
4. **Fotos** sprengen die Quote am schnellsten (Abschnitt 5).
5. **Globale Suche** (Nr. 7): 150 bis 250 ms je Zeichen bei 4×, unabhängig vom Bestand.
6. **Start-Validierung** (Nr. 8): wächst linear mit dem Bestand.
7. **Messumgebung.** Die Zeiten sind durch fremde Last verrauscht. Eine Messung auf echten Mittelklasse-Telefonen steht aus (`docs/r11/echtgeraete-pruefplan.md`).

## 8. Empfehlungen (nicht umgesetzt)

| # | Empfehlung | Aufwand | Entscheidung nötig |
|---|---|---|---|
| E1 | **IndexedDB als Hauptspeicher.** Ein Objektspeicher je Sammlung (Einheiten, Tagebuch, Ergebnisse, Fotos), Schreiben je Datensatz statt des ganzen Bestands, Laden beim Start in den Arbeitsspeicher wie heute. Die Migration läuft einmalig aus `kydon.data.v1` mit Schema-Version +1. Der alte Schlüssel bleibt als Rückfall, bis die Migration bestätigt ist. Grenze danach: die Origin-Quote des Browsers (in der Regel ein Anteil des freien Plattenplatzes) statt 5 MB. **Nur als Vorschlag, nicht gebaut.** | 3–5 Tage plus Prüfung auf echten Geräten (Safari/iOS) | ja: Eingriff in die Speicherung der Nutzerdaten |
| E2 | Text von `storage.blocked` an die Lage anpassen, z. B. „Gerätespeicher voll – Eingaben werden vorläufig in einer Zweitschrift gesichert. Bitte exportieren oder Fotos entfernen.“ In 8 Sprachen. | 0,5 Tage | ja (Text) |
| E3 | Vorwarnung ab etwa 80 % der Quote mit Hinweis auf Export und Fotos. Die Messung über `navigator.storage.estimate` ist für localStorage nicht genau; besser die Länge von `kydon.data.v1` gegen die gemessene Quote rechnen. | 1 Tag | ja (Text, Schwelle) |
| E4 | Fotos nicht im Bestand, sondern als Blob in IndexedDB; im Bestand nur ein Verweis. Spätestens mit E1. | mit E1 | ja |
| E5 | Testkatalog, Referenzen und Sportprofile aus dem Einstiegsbündel lösen (dynamischer Import an den Stellen, die sie brauchen). | 1–2 Tage | nein |
| E6 | Globale Suche: Eingabe als lokaler Zustand, Ergebnisse über `useDeferredValue`, Adresse verzögert nachführen. | 0,5 Tage | nein |
| E7 | Start-Validierung: die vollständige zod-Prüfung nur nach einer Migration oder einem Import. Im Normalfall eine schnelle Prüfung von Version und Form. | 1 Tag | nein, aber Abwägung zu §19 (Daten nie ungeprüft) |
