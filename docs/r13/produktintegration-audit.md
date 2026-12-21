# Produktintegration – Prüfbericht Kamerazähler

Stand: Auswertung auf `kydon-redesign` @ `17dc8fc`. Belegstellen sind Datei und Zeile auf diesem Stand.
Dieser Bericht ändert keinen Code. Er beschreibt, was die Implementierung heute tut, wo sie es nicht tut und was zu tun wäre.

## Prüfumgebung und Grenzen

- Gelesen wurden `docs/kamera-zaehler.md`, `src/domain/repCounter.ts`, `src/domain/cycleStability.ts`, `src/domain/motionRecord.ts`, `src/features/workout/CameraCounter.tsx`, `src/features/workout/feedback/*`, `src/features/training/WorkoutEditor.tsx`, `src/lib/camera/*`, `src/lib/pose.ts`, `vite.config.ts` sowie die Texte in `src/i18n/de.extra.json`.
- Es wurde nichts ausgeführt: keine Typprüfung, kein `npm run lint`, keine Playwright-Prüffälle. In diesem Worktree existieren keine Abhängigkeiten (`node_modules`).
- Aussagen zum Verhalten beruhen auf dem Code und den Prüffällen, nicht auf einer Ausführung im Gerät. Echte Aufnahmen sind laut `docs/kamera-zaehler.md` (Abschnitt «Grenzen») nicht gegen eine Videozählung validiert.

## Zusammenfassung

| # | Prüfpunkt | Stand |
|---|---|---|
| 1 | Automatische Kennzeichnung unsicherer Wiederholungen | teilweise |
| 2 | Manuelle Korrektur der Wiederholungszahl | vorhanden, nur in Schritten von ±1 |
| 3 | Nachträgliche Bearbeitung eines Satzes | teilweise, mit einer Datenlücke |
| 4 | Verständliche Rückmeldung bei schlechter Kameraposition | vorhanden, eine Lücke (mehrere Personen) |
| 5 | Erkennung unzureichender Gelenksichtbarkeit | vorhanden, Schwelle nicht vermessen |
| 6 | Zuverlässiger Offlinebetrieb | teilweise, erster Start braucht Netz |
| 7 | Lokale Verarbeitung und datensparsame Speicherung | vorhanden |
| 8 | Normale Trainingserfassung bei Kameraausfall | vorhanden, eingeschränkt |

## 1. Automatische Kennzeichnung unsicherer Wiederholungen – teilweise

**Stand:** Wiederholungen, die nicht sicher bewertbar sind, werden nicht gezählt und mit Grund gekennzeichnet. Gezählte Wiederholungen ohne Kennzeichnung.

**Belegstellen:**
- `src/domain/repCounter.ts:33–36`: Dokumentation der Kategorien «passt nicht» und «nicht bewertbar» (Ansicht falsch, Punkte verdeckt, Erkennung unsicher), mitgeführt in `RepState.skipped`.
- `src/domain/repCounter.ts:91, 195–196`: `MIN_VISIBILITY = 0.5`, `visible()` prüft Sichtbarkeit und Endlichkeit.
- `src/domain/repCounter.ts:649–653`: `stabilityGuard` macht einen Zyklus «nicht bewertbar» (Grund `unstable`), wenn er klein und unruhig ist.
- `src/domain/cycleStability.ts:1–10, 75–79`: Erkennung von Scheinwiederholungen durch Seitenwechsel und flackernde Gelenkpunkte.
- `src/features/workout/CameraCounter.tsx:617–621, 748`: Die letzte nicht gezählte Wiederholung wird mit Grund angezeigt («Nicht gezählt: n · zuletzt …»).
- `src/features/workout/feedback/SetFeedbackSummary.tsx:34`: Zusammenfassung der nicht gezählten Wiederholungen je Grund.
- `src/i18n/de.extra.json:6087–6106`: Gründe (`lowVisibility` «Erkennung unsicher», `unstable` «Messung unruhig», `occluded`, `view`, `partialRep` …).

**Lücke:**
- Gekennzeichnet werden nur ausgeschlossene Wiederholungen. Eine gezählte Wiederholung, die auf schwach erkannten Punkten beruht (Sichtbarkeit knapp über 0,5), erscheint ohne Hinweis als sicher.
- Nach dem Speichern gibt es im Satz keine Kennzeichnung je Wiederholung. Gespeichert wird nur die Qualität als Satzmittel (`src/domain/motionRecord.ts:191`, Feld `q.vis`).
- Die Rückmeldung wertet Unsichtbarkeitsgründe nur für nicht gezählte Zyklen aus (`src/features/workout/feedback/detect.ts:126`); eine gezählte Wiederholung wird dort nicht als «unsicher» geführt.

**Empfehlung:**
- Gezählte Wiederholungen mit niedriger Mindestsichtbarkeit als «unsicher» markieren. Die Schwelle ist eine Zählregel. Laut Auftrag nicht ohne Freigabe ändern. **Betreiberentscheidung nötig:** Schwelle und Darstellung.
- Die Satzzusammenfassung nach dem Speichern um den Anteil unsicherer gezählter Wiederholungen ergänzen (Anzeige, kein Schema).

## 2. Manuelle Korrektur der Wiederholungszahl – vorhanden, nur ±1

**Belegstellen:**
- `src/features/workout/CameraCounter.tsx:543`: gezählt wird `reps.length + adjust`.
- `src/features/workout/CameraCounter.tsx:563–574`: Die reine Kamerazahl und `adjust` werden getrennt in die Messung übernommen (Prüfmodus-Vergleich).
- `src/features/workout/CameraCounter.tsx:766–774`: Schaltflächen −1 und +1 (Tests: `tests/r12KameraLecks.spec.ts:374`).
- `src/features/training/WorkoutEditor.tsx:181, 192`: nachträgliches Korrigieren um ±1, Grenzen 1 bis 100.

**Lücke:** Keine direkte Eingabe einer Zahl. Eine Korrektur um mehr als eins braucht mehrere Klicks. Die Korrektur ist nachvollziehbar, weil `adjust` gespeichert wird.

**Empfehlung:** Direktes Eingabefeld neben ±1, nur Oberfläche. Texte in allen 8 Sprachen.

## 3. Nachträgliche Bearbeitung eines Satzes – teilweise, mit Datenlücke

**Belegstellen:**
- `src/features/training/WorkoutEditor.tsx:72–73`: `patchSet` führt `{ ...s, ...p }` aus, ohne die Messung zu entfernen.
- `WorkoutEditor.tsx:181, 192`: Änderung der Wiederholungszahl im Editor.
- `WorkoutEditor.tsx:69`: Kopie eines Satzes entfernt die Messung (`withoutMotion`, `src/domain/motionRecord.ts:338`).

**Lücke (Datenlücke):** Wird im Editor die Wiederholungszahl eines Kamera-Satzes geändert, bleibt der `motion`-Datensatz unverändert. Dort stehen Wiederholungen, Tempo, `adjust` und Qualität. Zählung im Satz und Messung können danach auseinanderlaufen. Bei einer Kopie wird die Messung dagegen bewusst entfernt, bei einer Änderung nicht.

**Empfehlung:**
- Bei Änderung der Wiederholungszahl die Messung entfernen (wie bei der Kopie) oder als «manuell geändert» kennzeichnen. Das ist eine Datenentscheidung. **Betreiberentscheidung nötig.** Technisch ohne Schemaänderung möglich.
- Bis dahin: Hinweis im Editor, dass die Messung zu einer anderen Zahl gehört.

## 4. Verständliche Rückmeldung bei schlechter Kameraposition – vorhanden, eine Lücke

**Belegstellen:**
- `src/features/workout/CameraCounter.tsx:403–409`: vier Prüfungen (Körper im Bild, Ansicht, Licht, ruhig stehen) mit konkreter Abhilfe (`setupFix`).
- `src/domain/biomech/calibration.ts:57–60, 232–237`: Kalibrierungsgründe (`tooFar`, `tooClose`, `wrongView`, `lowVisibility`, `notStill`, `fewFrames`).
- `src/i18n/de.extra.json:6199–6206`: Texte, z. B. «Zu weit weg – näher an die Kamera.», «Körper schlecht zu erkennen – mehr Licht oder enger anliegende Kleidung.»
- `src/features/workout/CalibrationScreen.tsx:81`: Reihenfolge der Hinweise.

**Lücke:** Mehrere Personen im Bild werden nicht erkannt. Die Erkennung liefert nur eine Person (`src/lib/pose.ts:366`, `numPoses: 1`). Es gibt keinen Text dafür. Die Doku nennt das als Grenze, nicht als Hinweis für die Nutzerin oder den Nutzer.

**Empfehlung:** Hinweis, wenn Körperpunkte mehrerer Personen sichtbar sind, sobald das technisch erkennbar ist. Vorher prüfen, ob die Erkennung das überhaupt meldet. Nur Oberfläche.

## 5. Erkennung unzureichender Gelenksichtbarkeit – vorhanden, Schwelle nicht vermessen

**Belegstellen:**
- `src/domain/repCounter.ts:91, 195–196, 272, 320`: Schwelle 0,5, `bodyVisible` und `unclear` bei verdeckten Punkten.
- `src/features/workout/CameraCounter.tsx:403`: fehlende Punkte werden namentlich angezeigt («Nicht im Bild: …»).
- `src/features/workout/feedback/CameraFeedback.tsx:198–202`: Gelenke nach Erkennungsqualität gefärbt.
- `src/lib/camera/quality.ts:123`: Sichtbarkeit wird für die Qualitätskennzahl verwendet.

**Lücke:** Die Schwelle 0,5 ist festgelegt, nicht gegen Referenzvideos vermessen (`docs/kamera-zaehler.md`, «Grenzen»). Für Aussagen über Sicherheit fehlt die Validierung.

**Empfehlung:** Schwelle an Referenzaufnahmen prüfen (Prüfstand, Gerät). **Extern abhängig** (echte Aufnahmen und Messung).

## 6. Zuverlässiger Offlinebetrieb – teilweise

**Belegstellen:**
- `vite.config.ts:86`: App-Dateien (JS, CSS, Bilder) werden vorab zwischengespeichert.
- `vite.config.ts:96`: `mediapipe/**` und `models/**` sind vom Vorab-Cache ausgenommen.
- `vite.config.ts:97–104`: Laufzeit-Cache `pose` (CacheFirst) für `/mediapipe/` und `/models/`, erst nach dem ersten Laden.
- `src/lib/pose.ts:255, 361–362`: Modell und WebAssembly werden beim Öffnen geladen.
- `src/features/workout/CameraCounter.tsx:508–515`: Schlägt das Laden fehl, erscheint «Die Erkennung läuft auf diesem Gerät nicht.»
- `src/i18n/de.extra.json:4682`: derselbe Text.

**Lücke:**
- Der erste Start der Kamera ohne Netz schlägt fehl. Das Modell (lite 5,8 MB, full 9,4 MB) ist nicht vorab gespeichert.
- Die Meldung ist irreführend. Sie sagt, das Gerät könne es nicht, die Ursache ist fehlendes Netz und fehlender Cache. Eine Unterscheidung über `navigator.onLine` oder den Fehlertyp fehlt.
- Ohne Netz nach einem erfolgreichen ersten Start läuft die Zählung; das folgt aus der Cache-Konfiguration, ist aber nicht durch einen Prüffall belegt.

**Empfehlung:**
- Eigene Meldung «Erster Start braucht Netz» bzw. «Keine Verbindung», wenn das Laden fehlschlägt und die Verbindung fehlt. Texte in 8 Sprachen.
- Modell beim Öffnen des Trainings bei bestehender Verbindung vorladen. **Betreiberentscheidung nötig:** zusätzliche Datenmenge (rund 15 MB) und Speicher auf dem Gerät.

## 7. Lokale Verarbeitung und datensparsame Speicherung – vorhanden

**Belegstellen:**
- Erkennung auf dem Gerät: `src/lib/pose.ts` (WebAssembly). In `src/lib/camera/*` und `CameraCounter.tsx` gibt es keine Netzaufrufe (`fetch`, Supabase, `sendBeacon`, Upload). Geprüft per `git grep`.
- Gespeichert wird je Satz nur die Messung ohne Bilder: `src/domain/motionRecord.ts:191` (Qualitätskennzahlen), `:338`, `:403` (Speicherbudget).
- Rohpunkte je Bild liegen nur im Arbeitsspeicher: `src/lib/camera/deviceCheckStore.ts:1–19` (Kopfkommentar), `:91` (`stillRaw`).
- Der Prüfmodus speichert in `localStorage` (`kydon.pruefmodus.v1`, `…ruhe.v1`), begrenzt auf 1 MB und 100 Durchgänge (`deviceCheckStore.ts`, `MAX_RUNS`, `MAX_BYTES`), außerhalb des Datenbestands und nicht im Abgleich.
- `docs/kamera-zaehler.md`, «Datenschutz»: kein Bild und kein Video wird gespeichert oder verschickt.

**Lücke:** Keine wesentliche. Zu beachten: Der Prüfmodus-Export kann Messdaten enthalten; das ist an eine bewusste Handlung gebunden.

**Empfehlung:** Keine Änderung nötig. Im Prüfmodus-Export die Art der enthaltenen Daten deutlich machen, falls das noch fehlt.

## 8. Normale Trainingserfassung bei Kameraausfall – vorhanden, eingeschränkt

**Belegstellen:**
- `src/features/workout/CameraCounter.tsx:448–450`: Bricht die Kamera während Einrichten oder Zählen ab, wechselt die Ansicht zu `lost`.
- `CameraCounter.tsx:477–485`: Ohne Berechtigung oder ohne Unterstützung eigene Ansicht (`denied`, `unsupported`).
- `CameraCounter.tsx:677–684`: Hinweis, bei bereits gezählten Wiederholungen die Schaltfläche «fertig · n» und «Zurück».
- `src/i18n/de.extra.json:4681–4684`: «Kein Zugriff auf die Kamera.», «Zähl wie gewohnt selbst und trag die Wiederholungen ein.»
- Tests: `tests/cameraFake.spec.ts:37`.

**Lücke:**
- Bei `denied` und `unsupported` gibt es nur «Zurück». Die Erfassung von Hand findet danach im Satzbildschirm statt. Dieser Weg ist nicht in einem eigenen Prüffall für den Kameraausfall belegt.
- Wechselt der Zustand mitten im Satz auf `lost`, bleibt die gezählte Zahl nur erhalten, wenn «fertig» getippt wird.

**Empfehlung:** Auf dem Ausfall-Bildschirm direkt «Satz von Hand erfassen» anbieten. Prüffall für den Ausfall mitten im Satz ergänzen.

## Umgesetzt in diesem Schritt

Keine Code-Änderung. Ein Branch mit ausschließlich diesem Bericht ist angelegt. Gründe: Die Prüfumgebung ist nicht einsatzbereit (keine Abhängigkeiten, keine Lint- oder Playwright-Läufe möglich), und Änderungen an Oberfläche und Texten brauchen laut Vorgabe Prüfung in allen 8 Sprachen.

## Betreiberentscheidungen (gebündelt)

1. Schwelle und Darstellung unsicherer gezählter Wiederholungen (Punkt 1).
2. Was mit der Messung passiert, wenn die Wiederholungszahl im Editor geändert wird (Punkt 3).
3. Modell vorladen und dafür rund 15 MB Daten und Speicher nutzen (Punkt 6).

## Extern abhängig

- Schwellen gegen echte Aufnahmen und Gerätemessungen prüfen (Punkt 5, Pixel 10 Pro XL und Lenovo ThinkPad P15 Gen 2).
