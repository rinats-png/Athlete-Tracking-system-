# R13 · Zählabweichungen: Fallvergleich je Video

Stand: 21.12.2026 · Datensatz MyDeadlift, Gruppe Entwicklung (131 Videos, ohne S04/S07) · Maschinendatei: `docs/r13/zaehlabweichungen-fallvergleich.json` · Erzeugt durch `tools/motion-validation/zaehlabweichung/fallvergleich.mjs` (nur Lesen, Node).

Nur gemessen, nicht geschätzt: alle Zählwerte stammen aus gespeicherten Zählprotokollen. Gesperrte Testvideos wurden nicht geöffnet. Keine Schwelle und keine Zählregel wurde geändert.

## 1. Zählcode-Stände (Kennzeichnung mit Code-Hash)

Die Versionsnummer allein reicht nicht (1.2.0 steht für zwei Stände, siehe `zaehlabweichungen.md` §4c). Jeder Zählerstand wird hier mit dem Code-Hash bzw. dem Commit gekennzeichnet.

| Kürzel | Zählcode | Modell | Herkunft der Zahlen | Je Video gespeichert? |
|---|---|---|---|---|
| **S0** | Algorithmus 1.0.0, Commit `a1698bb` | MediaPipe Pose lite, Modell-SHA-256 `59929e1d…` | `_sicherung/2026-12-20/mydeadlift` (131 Dateien) | ja, nur MediaPipe lite, Sichtbarkeit |
| **R13.21C** | Code-Hash `d88cc53b1ca12966` | MediaPipe lite; RTMPose-m | `_ergebnisse/r13-21c/laeufe.json` | ja, Varianten `mp` und `mp-schwelle-0.30` |
| **Bericht R13.20** | Code `e5ced66`, Bezug `ae669ea` (laut `r13-20-modelle.json`) | MediaPipe lite | `docs/r13/r13-20-modelle.md` §3 | nein, nur Summen (103 / 107) |
| **JETZT** | Code-Hash `4e5e00df…` (einheitlich für alle Läufe in `r13-20h/zaehlung`) | MediaPipe lite (`59929e1d…`), MoveNet Thunder (`41641538…`), MoveNet Lightning (`0fac2226…`) | `_ergebnisse/r13-20h/zaehlung/<quelle>/` | ja, alle Quellen |

## 2. Summen: berichtet gegen gemessen

| Modell · Variante | Bericht | S0 | R13.21C | JETZT (r13p) | JETZT (Neulauf) | Ergebnis |
|---|---|---|---|---|---|---|
| MediaPipe lite · Sichtbarkeit | 103 | 103 | 103 | **102** | 102 | Abweichung −1, Ursache F3 (vollständig erklärt, §4.1) |
| MediaPipe lite · Schwelle 0,3 | 107 | – | 106 | **105** | 105 | Abweichung −2 gegen Bericht, −1 gegen R13.21C; Ursache ee280 und 6dde (§4.2) |
| MoveNet Thunder · Schwelle 0,3 (Stichprobe 30) | 22 | 22 (aus Bericht, nicht je Video gespeichert) | – | **21** | – | Ursache F1 (vollständig erklärt auf Summenebene, §4.3) |
| MoveNet Lightning · Schwelle 0,3 (Stichprobe 30) | 21 | 21 (aus Bericht, nicht je Video gespeichert) | – | **20** | – | Ursache F2 (vollständig erklärt auf Summenebene, §4.3) |

Roh- und skalierte MoveNet-Werte der Stichprobe stimmen mit dem Bericht überein (Thunder roh 13, Lightning roh 8), nur die Schwellen-Variante ändert sich.

## 3. Videoliste und Ausschlüsse

- **Gleiche Videoliste.** Alle Läufe laufen auf denselben 131 Entwicklungs-Hashes (Manifest `mydeadlift`, Gruppe `entwicklung`). Die Stichprobe von 30 Videos ist deterministisch geschichtet. Die Dateinamen-Mengen der Zählungen von RTMPose-s, RTMPose-t und LiteHRNet sind identisch (geprüft). Die Stichprobensummen für MediaPipe lite (23 Sichtbarkeit / 25 Schwelle) und MediaPipe full (20 / 23) stimmen mit dem Bericht überein.
- **Gleiche Ausschlussgründe bei MediaPipe lite Sichtbarkeit.** Bericht und R13.21C nennen identisch: `occluded` 9, `hipDominant` 16, `handsBelowKnee` 1, kein Bewegungskandidat 1, Mehrfachzählung 1.
- **Abweichende Ausschlüsse bei der Schwelle.** Gegenüber R13.21C (`mp-schwelle-0.30`) fallen zwei Videos ab (§4.2). Die Ausschlusskategorien bleiben gleich.
- **Zwei Stände, zwei Schreibweisen.** Die Zählung von MoveNet und MediaPipe ist im JETZT-Stand einheitlich. Die Unterschiede entstehen zwischen S0, R13.21C und JETZT, nicht innerhalb von JETZT.

## 4. Fälle je Video

### 4.1 MediaPipe lite, Sichtbarkeit: 103 → 102

| Video | Person · Kategorie | Erwartung (S0) | R13.21C | JETZT (r13p / Neulauf) | Grund JETZT | Fall |
|---|---|---|---|---|---|---|
| `ec553c872134` | S01 · GB | 1 (148°) | 1 | **0 / 0** | Kein Eintrag im Zählprotokoll. Die Segmentprüfung verwirft das rechte Knie, die Schulter, die Hüfte und den Ellbogen (`fehlend_im_fenster` 97 Bilder). Die Verwerfung erscheint nicht als Ablehnung. | F3 |

Die übrigen 130 Videos stimmen bei Sichtbarkeit in S0, R13.21C und JETZT überein.

### 4.2 MediaPipe lite, Schwelle 0,3: 107 (Bericht) → 106 (R13.21C) → 105 (JETZT)

| Video | Person · Kategorie | Erwartung (R13.21C) | Bericht (aus Summen) | JETZT (r13p / Neulauf) | Grund JETZT | Fall |
|---|---|---|---|---|---|---|
| `ee280eb86030` | S03 · GB | 1 | 1 | **0 / 0** | Pose: `occluded` | kein belegter Fall |
| `6dde140dca06` | S02 · GB | 2 (mehrfach, Wiederholungen bei 0,93 s und 2,63 s) | 1 (erschlossen) | **0 / 0** | Regel: `hipDominant`; Pose: `view` | kein belegter Fall |

- **107 → 106:** Der Bericht zählt `6dde` als eine Wiederholung. R13.21C zählt zwei (mehrfach). Die Summen stimmen nur mit dieser Zuordnung: Bericht hat Mehrfach 1 und Exakt 107, R13.21C hat Mehrfach 2 und Exakt 106. Die Zuordnung ist aus den Summen erschlossen, nicht als Einzelwert gespeichert.
- **106 → 105:** `ee280` wechselt zwischen d88cc und 4e5e00df von 1 auf 0 (occluded). Der Zählcode-Wechsel dazwischen ist nicht im Repo nachvollzogen.
- **Summe:** 107 − 1 (`6dde`) − 1 (`ee280`) = 105. Die Summe ist konsistent, aber die Einzelzuordnung zum Bericht bleibt erschlossen.

### 4.3 MoveNet, Schwelle 0,3 (Stichprobe 30)

| Video | Modell | Erwartung (S0) | JETZT schwelle | JETZT roh / skaliert | Grund JETZT (schwelle) | Fall |
|---|---|---|---|---|---|---|
| `0b3c31c39a78` (S03 · LLK) | Thunder | 1 (59°) | **0** | 0 / 0 | Pose: `unstable` (Zyklus-Ruhe, 1,0° über Schwelle) | F1 |
| `6828b5542b93` (S01 · PB) | Lightning | 1 (123°) | **0** | 0 / 0 | Pose: `occluded` (Bildzeitstempel Bild 1 bei 5 ms) | F2 |

Die übrigen 28 Stichprobenvideos haben im JETZT-Stand Werte, aber keinen gespeicherten S0-Einzelwert. Thunder und Lightning schwelle ergeben 21 und 20 Wiederholungen. Die Gesamtabweichung 22 → 21 und 21 → 20 deckt sich mit F1 und F2. Ob es bei den übrigen 28 Videos zusätzlich einen Wechsel gibt, der sich mit einem gegenläufigen Wechsel aufhebt, ist nicht prüfbar. Der Nachbau mit Schaltern (V1 bis V5 in `zaehlabweichungen.md` §3) liegt nicht im Repo.

## 5. Konfiguration je Lauf

| Lauf | Zählcode | Varianten | Videoliste | Modell |
|---|---|---|---|---|
| S0 | 1.0.0, `a1698bb` | `mp` (Sichtbarkeit) | 131 | MediaPipe lite `59929e1d…` |
| R13.21C | `d88cc53b1ca12966` | `mp`, `mp-schwelle-0.30` | 131 | MediaPipe lite `59929e1d…` |
| Bericht R13.20 | `e5ced66` / `ae669ea` | `mp`, `schwelle` 0,3 | 131 | MediaPipe lite |
| JETZT | `4e5e00df…` | `mp`, `schwelle` (0,3, binär), `roh`, `skaliert` | 131 bzw. 30 | MediaPipe lite, MoveNet Thunder, MoveNet Lightning |

Die Laufzeitumgebung (Node, Chromium, CPU) steht in den Punktdateien unter `umgebung`. S0 lief mit Node v22.23.5 und Chromium 158.0.8127.88. Die Angaben für JETZT sind in der Maschinendatei nicht je Lauf zusammengefasst.

## 6. Ergebnis

- **Erklärt:** MediaPipe Sichtbarkeit 103 → 102 (F3, eine Datei). MoveNet Thunder 22 → 21 (F1). MoveNet Lightning 21 → 20 (F2). Schwelle 107 → 105 (zwei Dateien, `6dde` und `ee280`).
- **Nicht je Video belegt:** MoveNet-Altwerte je Video (nur Summen). Die 107 des Berichts je Video (erschlossen über Summen).
- **Verwerfung ohne Spur:** F3 (`ec553`) erscheint im Zählprotokoll als Nullzählung ohne Grund. Das ist Änderungsvorschlag 3 in `zaehlabweichungen.md` §5.

## 7. Offen

- Einzelgegenprüfung der 28 übrigen MoveNet-Stichprobenvideos braucht gespeicherte S0-Einzelwerte oder einen neuen Lauf (Betreiber- bzw. Rechenlaufentscheidung).
- Code-Unterschied zwischen `d88cc53b1ca12966` und `4e5e00df…`: Commit-Zuordnung fehlt im Repo.
- Fachliche Bewertung der Segmentverwerfung bei `ec553` (F3) und der Schwellenwert-Entscheidung bei `0b3c31` (F1).
