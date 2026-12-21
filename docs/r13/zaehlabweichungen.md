# R13 · Zählabweichungen: Ursachenuntersuchung

Stand: 21.12.2026 · Branch `worktree-agent-a5e8e05ec85d162d7` · Basis `854400e`

Dieser Bericht untersucht die Zählabweichungen aus `docs/r13/r13-20-modelle.md` und `docs/r13/gleichheit-abweichung.md`. Gegenstand sind nur Entwicklungsvideos (MyDeadlift, Manifest `entwicklung`, 131 Videos). Gesperrte Testvideos wurden nicht geöffnet. Die Fälle sind neutral nach Datei-Hash benannt (F1–F6).

Belegdaten: `tools/motion-validation/zaehlabweichung/belege.json`. Prüffall: `tools/motion-validation/zaehlabweichung/ursachen.test.mjs`. Fallvergleich je Video (Summen, Erwartung, Vorhersage je Lauf, Gründe, Zählcode-Hash): `docs/r13/zaehlabweichungen-fallvergleich.md` und `.json` (erzeugt durch `tools/motion-validation/zaehlabweichung/fallvergleich.mjs`). Ohne lokale Daten (`KYDON_DATEN` nicht gesetzt) werden die datenabhängigen Prüfungen mit Begründung übersprungen; die übrigen laufen.

## 1. Fälle

| Fall | Modell · Datei | Vorher → nachher | Mechanismus | Ursache |
|---|---|---|---|---|
| F1 | MoveNet Thunder · `0b3c31c39a78` | 1 (59°) → 0 (`unstable`) | Zyklus-Ruhe (`isUnstableCycle`, 1.2.0): Spanne 59,4° < 70°, Quellsprung 13,0° ≥ min(12°; 0,25·Spanne = 14,9°) = 12° | **belegt** (Schalter `X_NO_STAB` stellt die Zählung her). Grenzfall: 1° Abstand zur Schwelle; Konfidenz der Knie-/Knöchelpunkte median 0,11 (88 % < 0,3). |
| F2 | MoveNet Lightning · `6828b5542b93` | 1 (123°) → 0 (`occluded`, 131°) | Bildzeitstempel: Bild 1 bei 5,0 ms statt 33,3 ms. Der Tracker setzt das rechte Knie (Rohkonfidenz 0,52) bei Bild 1 auf `rejected` → Sichtbarkeit 0; Zyklusstart verschiebt sich von 0,11 s auf 0,01 s. | **belegt**. Schalter `X_LM` (App-Pfad ohne Vorverarbeitung) stellt 123° her. Mit Zeitstempel `Index/30` entsteht 130° gezählt. Bei 61 Videos mit diesem Zeitstempel: 40 (= Ausgangswert). Die einzige Datei mit 5-ms-Lücke im 61er-Satz. |
| F3 | MediaPipe Lite · `ec553c872134` | 1 (148°) → 0 (kein Eintrag, kein Überspringen) | Segmentplausibilität verwirft `rightKnee` (100 Bilder), `rightShoulder` (100), `rightHip` (78), `rightElbow` (75), `leftKnee` (23). Im Fenster fehlt das Knie in 97 Bildern. | **belegt**. Die Koordinaten sind identisch (Δ = 0). Der frühere Befund „nicht erklärt“ ist widerlegt: die Sichtbarkeitsfilterung erklärt den Fall. `X_LM` stellt 148° her (Ereignis 5,1 s). Offen bleibt nur, ob die Verwerfung fachlich richtig ist (siehe §4). |
| F4 | MediaPipe Lite · `0b3c31c39a78` | 117° → 123° (Umkehr 49 → 50) | Seitenwechsel `legs` in 14 Bildern (49–62). Δxy max 0,169, mittel 0,0171; Δ > 0,02 in allen 14 Wechselbildern. Seitenwechsel 0 → 2. | **belegt**. Vollständig erklärt durch den Seitenwechsel (nicht nur durch Glättung von Knie/Fuß). `X_LM` stellt 117° her. |
| F5 | MediaPipe Lite · `af2d759ec7b7` | 118° → 117° (Ereignis 2,10 → 2,13 s) | Seitenwechsel in 8 Bildern (35–45); Δ max 0,079; Umkehr 39 → 43. | **belegt**. `X_LM` stellt 118° her. |
| F6 | MediaPipe Lite · `4d30300dc64f` | Ablehnung `occluded` (65°) → `fewFrames` (45°) | Verwerfungsgrund wechselt, Zählung bleibt 0. | **belegt**, ohne Zählwirkung. |

## 2. Versionen

Die Versionsnamen sind zu prüfen, bevor man sie vergleicht (siehe §4, Punkt c).

Zählstände (Stichprobe und Gesamtsatz, je gezählte Videos):

| Stand | Beschreibung | MoveNet Thunder 30 | MoveNet Lightning 30 | MoveNet Thunder 61 | MoveNet Lightning 61 | MediaPipe Lite 131 |
|---|---|---|---|---|---|---|
| S0 | 1.0.0 (`a1698bb`) | 22 | 21 | 43 | 40 | 103 |
| S1 | `0fb48a5` (R12.19f: Kalibrierung und Referenz geändert) | 22 | 20 | 43 | 39 | 102 |
| S2 | `4b23ecd` (Zyklus-Ruhe, Pfad `appLandmarks`) | 21 | 21 | 42 | – | 103 |
| S3 | `4343aa2` (Teilwiederholung, Pfad `appLandmarks`) | 22 | 21 | 43 | – | 103 |
| S4 | 1.3.0 (`854400e`, Zählerstand von `c98fb55`) | 21 | 20 | 42 | 39 | 102 |

Gegenprobe: Der gespeicherte Altbestand (1.0.0, `_sicherung`) wird von `a1698bb` 131/131 reproduziert. Der aktuelle Bestand (1.3.0) wird von `c98fb55` 131/131 reproduziert, mit den Zählständen des Stands 854400e.

## 3. Prüfungen (Schalter)

Der Nachbau läuft mit Schaltern im Vergleichsprogramm (nicht im Repo, Stand der Schalter siehe `belege.json`):

- **V1** `X_NO_STAB`: Zyklus-Ruhe aus → F1 wird gezählt (59°); Thunder 61 wieder 43 (= S0). MediaPipe 131 unverändert.
- **V2** `X_LM`: Pfad ohne Vorverarbeitung → F2 123°, F3 148° (5,1 s), F4 117°, F5 118° (2,10 s). Lightning 30 wieder 21 (= S0).
- **V3** `X_NO_PARTIAL`: Teilwiederholungsschutz aus → keine Änderung (MediaPipe 131: 102; MoveNet 21/20). Der Schutz hat in keinem Lauf gegriffen; kein Verwerfungsgrund `partialRep`.
- **V4** `X_TSIDX`: Zeitstempel als Index/30 → F2 130° (Ende 3,7 s, Ereignis 3,83 s). Lightning 61: 40 (= S0).
- **V5** Kombination `X_LM` + `X_NO_STAB` + `X_NO_PARTIAL`: reproduziert 1.0.0 vollständig. MediaPipe 131: 103 gezählt, 0 Abweichungen je Video; Thunder 61: 43; Lightning 61: 40.

## 4. Korrekturen und Befunde

**a. `gleichheit-abweichung.md`, Behauptung „CALIBRATION_ALGO / REFERENCE_ALGO unverändert“ ist falsch.** `CALIBRATION` wechselt von cal-1 (`a1698bb`) zu cal-2 und `REFERENCE` von refreps-1 zu refreps-2 (R12.19f, `0fb48a5`). `a1698bb` hat keine REFERENCE-Konstante. Vorschlag: Behauptung streichen und den Wechsel mit Hash belegen.

**b. „Schulter, Hüfte, Ellbogen, Handgelenk bleiben exakt gleich“** stimmt für die Koordinaten, nicht für die Sichtbarkeit. Die Verwerfung in F3 betrifft genau diese Punkte.

**c. Versionsbezeichnung 1.2.0 wird für zwei verschiedene Stände verwendet** (`4b23ecd` Zyklus-Ruhe, `4343aa2` Teilwiederholung; beide auf dem Pfad `appLandmarks`). Das gefährdet die Reproduzierbarkeit. Vorschlag: Zählerstände mit Code-Hash statt nur mit Versionsnummer kennzeichnen.

**d. ec553 (F3):** Die Erklärung lautet nicht „Koordinaten identisch, Vorverarbeitung erklärt nicht vollständig“, sondern Segmentplausibilität mit Sichtbarkeitsgrenze. Ob die Verwerfung fachlich richtig ist (Knie in 97 Bildern nicht sichtbar), ist offen und nicht allein aus den Daten entscheidbar.

**e. F1, Grenzfall:** 1° Abstand zur Schwelle und niedrige Knie-/Knöchelkonfidenz. Die Verwerfung ist technisch begründet, aber die Zählung ist unsicher. Eine Entscheidung über die Schwelle ist eine Modellfrage und nicht Teil dieses Berichts.

**f. Teilwiederholungsschutz (1.3.0):** In keinem der geprüften Läufe gegriffen; als Ursache der Abweichungen widerlegt.

**g. Bildzeitstempel (F2):** Nur F2 ist betroffen. Die übrigen Dateien haben den ersten Abstand 33,3 ms. Eine Gesamtprüfung aller Dateien auf Zeitstempel-Lücken ist offen (mit `_sicherung` nur grob geprüft).

## 5. Änderungsvorschläge (nicht umgesetzt; `src/` unverändert)

1. Zyklus-Ruhe: Schwelle `sourceJump` oder Ruhebedingung prüfen (F1). Entscheidung beim Betreiber.
2. Bildzeitstempel validieren oder aus dem Index ableiten, wenn die Lücke unplausibel ist (F2).
3. Segmentplausibilität: Verwerfungsfall im Schutzbericht ausweisen, damit er nicht still zu „keine Zählung“ führt (F3 hat keinen Eintrag).
4. Zählerstände mit Code-Hash versehen (Punkt 4c).

## 6. Offen

- Thunder-Fall F1: Schwellwert-Entscheidung und Konfidenzprüfung.
- Lightning-Fall F2: Zeitstempel-Behandlung, Gesamtprüfung.
- F3: fachliche Bewertung der Segmentverwerfung.
- Teilwiederholungsschutz: Auslösung nie beobachtet; Prüffall nötig, wenn er relevant werden soll.
- `docs/offen.md` wurde nicht nachgeführt (Entscheidung des Hauptstrangs).
- Die Schalter-Läufe liegen nur im Nachbau außerhalb des Repos; Zählerstände sind hier festgehalten.
