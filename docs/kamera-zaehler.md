# Kamera, Mikrofon und Standort im Training

Stand 28.10.2026. Freigegeben vom Auftraggeber (Kameraerkennung integrieren),
umgesetzt mit dem Workout-Player (`docs/workout-player-vorschlaege.md`).
Erweitert am 28.10.2026 um «Übungsregeln als Daten» (E1).

## Was die Kamera tut

- **Wiederholungen zählen** und das **Tempo je Wiederholung relativ** schätzen
  (`src/domain/repCounter.ts`). Welcher Winkel zählt, steht seit E1 (28.10.)
  je Übung im **Regelkatalog** `src/data/cameraExercises.ts` (siehe unten);
  Übungen ohne Eintrag zählen wie bisher nach dem Muster der Übungsdatenbank
  (`patterns`: Knie, Hüfte, Ellbogen; keine Bedingungen, keine Urteile).
- Die Zahl ist ein **Vorschlag**: ±1 korrigiert, «Satz fertig» übernimmt sie
  ins Satz-Log. Der Mensch entscheidet.
- **Kein Urteil, keine Last:** Tempo ist Winkelgeschwindigkeit in Grad/s,
  keine Hantelgeschwindigkeit in m/s. Angezeigt werden nur der Verlauf im
  Satz (Tempoverlust) und das Wort «Schätzung». Ein Vergleich zwischen Tagen
  käme erst über `domain/change.ts` (Regel 7); eine Lastempfehlung gibt es
  nicht (Doktrin §2.2).

## Übungsregeln als Daten (E1, freigegeben 28.10.2026)

Ein Eintrag in `CAMERA_EXERCISES` sagt:

| Feld | Bedeutung |
|---|---|
| `count` | zählender Winkel: `knee` (Hüfte–Knie–Knöchel), `hip` (Schulter–Hüfte–Knie), `elbow` (Schulter–Ellbogen–Hand), `shoulder` (Hüfte–Schulter–Ellbogen), `trunk` (Neigung Hüfte→Schulter gegen die Waagerechte); MediaPipe-Indizes in `POSE_INDEX` |
| `direction` | ob sich der Winkel aus der Ausgangsstellung zuerst beugt (`flex`) oder streckt (`extend`, z. B. Kreuzheben vom Boden, Schulterdrücken, Hampelmann) |
| `firstPhase` | ob der erste Weg exzentrisch oder konzentrisch ist (Kniebeuge: exzentrisch, Klimmzug: konzentrisch, Hampelmann: keins) |
| `minAmplitudeDeg`, `returnFraction` | Erkennungsschwellen: Mindestweg (35°, Crunch 15°, Hampelmann 60°), gezählt bei 80 % des Rückwegs |
| `view` | Kameraansicht `side`/`front` für die Aufstellhilfe |
| `record` | weitere Winkel, deren Umfang je Wiederholung mitgemessen wird |
| `conditions` | Positionsmerkmale: `below`/`above` (Punkt tiefer/höher als ein anderer), `rise` (Punkt hebt um einen Anteil einer Länge ab); Fenster `rep` (während der Wiederholung), `before` (Ausgangsstellung davor), `after` (nach der Zählung bis zur nächsten) |
| `criteria` | Technikurteil mit Quelle und Prüfstatus (nur wo eine Quelle die Grenze nennt) |
| `libraryIds` | Übungen der Bibliothek, für die die Regel gilt |

**Katalog (20 Regeln):** Kniebeuge (Back Squat, Pausen-Kniebeuge),
Frontkniebeuge und Varianten (Zercher, Goblet, Front Rack, Overhead),
Kreuzheben (konventionell, Sumo, Reißgriff), Hüftbeuge (RDL, Good Morning),
Ausfallschritt (Langhantel, Bulgarisch), Liegestütz (inkl. Diamant, Pike,
Plyo), Dips, Klimmzug (Ober-/Untergriff), Latzug, Rudern vorgebeugt (inkl.
Pendlay, einarmig, Inverted Row), Schulterdrücken (inkl. Push Press),
Bankdrücken (seitlich), Bizeps-Curl, Sit-up, Crunch, Hampelmann, Thruster,
Kettlebell-Swing, Hip Thrust, Strecksprung. Sit-up, Crunch und Hampelmann
gibt es nicht in der Bibliothek; sie stehen im Kamera-Start mit eigener
Kennung `CAM_<id>` und laufen als freies Training.

**Bewusst nicht gezählt:** Box Jump (die Landung auf dem Kasten verschiebt
die Ausgangsstellung, Absteigen ist kein Sprung), Countermovement Jump mit
Stehpause (die Landung beugt das Knie wie eine eigene Wiederholung),
einbeinige Varianten (Pistol, Single-Leg RDL: die besser sichtbare Seite ist
oft das freie Bein), Step-up, Würfe, Läufe, Halten. Für solche Übungen der
Bibliothek greift weiter der Muster-Rückfall, wo das Muster passt.

### Merkmale je Wiederholung (Messwerte)

`Rep` liefert: Umfang des zählenden Winkels (Grad), Winkel in Ausgangs-
stellung und am Umkehrpunkt, Dauer erster Weg und Rückweg, daraus
exzentrisch/konzentrisch in Sekunden (der Rückweg wird bis zur Zählung bei
80 % gemessen, ist also etwas kürzer als der ganze Weg), relative
Winkelgeschwindigkeit des konzentrischen Wegs (für den Tempoverlust), Umfang
der `record`-Winkel und die Positionsmerkmale (`true`/`false`, `null` =
verdeckt):

| Merkmal | Übungen | Messung |
|---|---|---|
| `depthReached` | Kniebeuge, Frontkniebeuge, Thruster | Hüftpunkt tiefer im Bild als Kniepunkt |
| `noseAboveWrists` | Klimmzug | Nase höher als die Mitte der Hände |
| `wristsOverhead` | Schulterdrücken, Thruster (danach) | Mitte der Hände höher als die Nase |
| `flight` | Strecksprung (danach) | Knöchelmitte mindestens 0,1 × Beinlänge über dem tiefsten Stand |

Angezeigt wird «Merkmal: x von n Wdh» — ein Messwert, kein Urteil. Die
«volle Streckung» unten beim Klimmzug steht als Winkel (`topDeg`) da; eine
Grenze dafür gibt es nicht, weil keine Quelle sie nennt.

### Technikurteile nur mit Quelle (Regel 6 und 11)

Einziges Urteil heute: **Tiefe der Kniebeuge**, eine Näherung an die IPF
Technical Rules («top surface of the legs at the hip joint is lower than the
top of the knees»; gleichlautend in den Fassungen 2021, 2024 und 2026 laut
Online-Prüfung vom 28.10.2026, `docs/quellenpruefung.md`), angenähert als
«Hüftpunkt tiefer als Kniepunkt» in der Seitenansicht. Quelle in
`CAMERA_SOURCES`, Wortlaut am PDF 2026 (Version 3) gelesen, fachlich nicht
abgezeichnet, Prüfstatus `unreviewed`
→ sichtbar nur im Vorschaubau (`criterionVisible`, gleiches Tor wie die
Progressionsregeln), mit dem Zusatz «Regel ungeprüft · Vorschau».
Grenzen stehen im Datensatz: Gelenkmitten statt Oberseite der Beine am Hüftgelenk/Knieoberkante,
Kamera muss aufrecht und seitlich stehen, keine Aussage über Gesundheit oder
Trainingswirkung. Die App nennt das Kriterium «Hüftpunkt unter Kniepunkt»,
ohne Wettkampf-Etikett, und sagt darunter, dass es kein Kampfrichterurteil ist
und zu großzügig sein kann. Für alle anderen Merkmale gilt: kein
Urteil, nur der Messwert.

### Glättung (`src/domain/smoothing.ts`)

Nach dem Vorbild von `bewegungsanalyse/bewegung/signale.py`, in TypeScript:
Hampel-Filter (gleitender Median ± 3,5 × 1,4826 × MAD, Untergrenze aus dem
Rauschen), Lückenfüllung, zweiseitiges lokales Polynom 2. Ordnung
(Savitzky-Golay für ungleiche Zeitpunkte, ohne Phasenverschiebung). Live
läuft das fortlaufend (`stepStream`) mit ±0,12 s Fenster; die Zählung kommt
dadurch 0,12 s später. «Satz fertig» zählt den Rest im Fenster mit
(`finishCounter`). Kurz verdeckte Bilder werden überbrückt, länger verdeckte
zählen nichts. Fensterbreiten in Sekunden, nie in Bildern.

### Aufstellhilfe

Vor dem Zählen vier Zeilen (`Row`, ruhiges Design): **ganzer Körper im
Bild** (alle Punkte, die die Regel braucht, sichtbar und innerhalb des
Bildes; sonst «Nicht im Bild: Füße, Knie …»), **richtige Ansicht**
(Schulterbreite gegen Rumpflänge im Bild, seitenverhältnisrichtig: ≥ 0,5
von vorn, ≤ 0,3 seitlich, dazwischen «noch nicht erkannt» — Erkennungs-
schwellen, keine Körpermaße), **Licht**, **Telefon still**. Sind alle
1,5 s grün, beginnt das Zählen; «Ohne Haken zählen» startet sofort. Winkel
werden seit E1 mit dem Seitenverhältnis des Videos gerechnet (vorher
verzerrte ein 4:3-Bild die Winkel).

### Ansage

Über `speak(t(…), locale)` aus `src/lib/workoutCues.ts` (unverändert,
abschaltbar mit der Trainingsansage):

| Schlüssel | Wann |
|---|---|
| `workout.camera.say.ready` | Haken erfüllt bzw. «Ohne Haken zählen» |
| `workout.camera.say.count` | jede gezählte Wiederholung (`{{count}}`) |
| `workout.camera.say.target` | Wiederholung, die das Satzziel erreicht |
| `workout.camera.say.criterion.ipf_squat_depth` | statt der Zahl, wenn das sichtbare Kriterium in dieser Wiederholung nicht erreicht ist (nur Vorschau) |

### Gespeichert wird nichts Neues

Merkmale, Tempo und Umfang je Wiederholung leben nur im Zähler; ins
Satz-Log geht wie bisher die Wiederholungszahl. Keine Schemaänderung.

### Fremdcode

Nichts übernommen. Die Regeln und das Zählwerk sind eigen; die Glättung
folgt dem eigenen Python-Werkzeug. Aus fremden Repositories (auch den
MIT/BSD-lizenzierten Kandidaten) wurde kein Code gelesen oder kopiert —
`docs/fremdquellen.md` bleibt unverändert.

## Datenschutz

- Erkennung **nur auf dem Gerät** (MediaPipe Pose Landmarker «lite», WebAssembly).
  Kein Bild, kein Video wird gespeichert oder verschickt; heraus kommen
  33 Körperpunkte je Bild, und auch die werden nur gezählt.
- **Mikrofon** (Schlagzähler, nur Vorschaubau): nur der Pegel je Bild, keine
  Aufnahme. Geht in kein Urteil und keinen Bericht.
- **Standort** (Lauf): nur solange die App offen ist. Gespeichert werden
  Strecke, Zeit, Runden und Puls — keine Spur, kein Ort.
- `public/_headers`: `Permissions-Policy` erlaubt Kamera, Mikrofon und
  Standort nur der eigenen Seite; die CSP erlaubt `'wasm-unsafe-eval'`
  (nur WebAssembly übersetzen, kein `eval()`).
- **Offen (Rückfrage):** ob die Datenschutzerklärung einen Satz zu Kamera,
  Mikrofon und Standort braucht — es wird nichts davon übertragen, aber der
  Zugriff wird erfragt. Rechtstexte nur nach Rückfrage ändern.

## Auslieferung

- Bibliothek `@mediapipe/tasks-vision` 1.1.0 (Apache-2.0), nachgeladen erst
  beim Öffnen der Kamera (eigener Chunk, nicht im Startpaket).
- WebAssembly wird beim Bau aus dem Paket nach `public/mediapipe/` kopiert
  (`vite.config.ts`, nicht im Repo), nur die SIMD-Fassung.
- Modell `public/models/pose_landmarker_lite.task` (5,8 MB, float16,
  SHA-256 `59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a`),
  bezogen von storage.googleapis.com/mediapipe-models.
- Laufanalyse aus Video (`docs/laufanalyse-app.md`): Modell
  `public/models/pose_landmarker_full.task` (9,4 MB, float16, SHA-256
  `4eaa5eb7a98365221087693fcc286334cf0858e2eb6e15b506aa4a7ecdcec4ad`), bezogen
  am 28.10.2026 von storage.googleapis.com/mediapipe-models, MediaPipe,
  Apache 2.0. Geladen erst beim Auswerten eines Videos; gleicher Ort, gleicher
  Zwischenspeicher wie «lite».
- Lizenz der Modelldateien an der Model Card bestätigt (28.10.2026): «Model
  Card BlazePose GHUM 3D» (Google, 16.04.2021, gilt für «lite», «full»,
  «heavy») nennt «Licensed under Apache License, Version 2.0». Einsatzgrenzen
  und Bewertungsdaten der Karte stehen in `docs/laufanalyse-app.md`
  («Auslieferung, Lizenz, Datenschutz»); für den Zähler wichtig: eine Person,
  höchstens etwa 4 m Abstand, Kopf sichtbar.
- Beides liegt nicht im Vorab-Zwischenspeicher; beim ersten Öffnen geladen,
  danach offline (`runtimeCaching` «pose»).

## Grenzen

- Geräte ohne SIMD-WebAssembly oder ohne Kamera: der Zähler sagt das und
  führt zurück zum Satz; gezählt wird dann wie gewohnt von Hand.
- Licht, Winkel und mehrere Personen im Bild stören. Die drei Haken beim
  Einrichten (Körper sichtbar, Licht, Telefon still) fangen das Gröbste ab.
- Die Genauigkeit ist nicht gegen eine Videozählung validiert. Die
  Prüffälle (`tests/cameraCounter.spec.ts`) arbeiten mit synthetischen
  Körperpunkten (Strichmännchen mit exakten Winkeln, leichtes Rauschen,
  30 Bilder/s): je Übung fünf Wiederholungen, Bedingungen, Hysterese,
  verdeckte Punkte, Ausreißer, Tempo je Weg. Echte Aufnahmen fehlen.
- Erkennungsschwellen (Amplitude, Rückweg, Ansicht, Sprungschwelle) sind
  gesetzt, nicht vermessen.
