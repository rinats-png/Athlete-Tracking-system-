# R13-H Vollauf: Modellvergleich über 131 Entwicklungsvideos

Stand: 2026-12-21. Nur Prüfstand, **nicht Produkt**. Branch `r13-h-vollauf`, nicht gepusht, nicht nach `main` gemerged.

Maschinendatei: `docs/r13/h-vollauf.json`. Aggregator: `tools/motion-validation/modelle/vollauf.mjs`. Lauf: `scripts/r13/h-vollauf.sh`.

## Kurzfassung

- Alle Pflichtmodelle (MediaPipe lite, full, heavy; MoveNet Thunder, Lightning) sind über alle **131** zulässigen Entwicklungsvideos gelaufen. Testgruppen S04/S07 (60 Einträge) wurden nicht geöffnet.
- Kein Pflichtmodell zählt signifikant besser als **MediaPipe lite mit Konfidenzschwelle 0,3** (105/131, 80,2 %).
- MediaPipe full (104) und heavy mit Schwelle (103) liegen gleichauf. Heavy ohne Schwelle ist schlechter (87).
- MoveNet ist mit Schwelle schlechter (Thunder 94, p = 0,061; Lightning 91, p = 0,009). Ohne Schwelle ist MoveNet deutlich schwächer (64 bzw. 51).
- Der optische Fluss liefert auf diesem Datensatz **eine konstante Zykluszahl** (1 Wiederholung für 131/131 Videos). Seine Wirkung ist deshalb nicht übertragbar.
- Mehrfach- und Negativbeispiele sind in den Entwicklungsdaten nicht vorhanden. Dieser Teil ist **nicht möglich**.
- Keine Ressourcengrenze verletzt. Eine Lenovo-Aufgabe ist daher **nicht nötig**.

**Empfehlung für die Kamera-Architektur (mit Vorbehalt):** MediaPipe lite als Live-Modell beibehalten. Weitere Modellgewinne sind hier nicht belegt. Entscheidend bleiben die Messung auf dem Pixel 10 Pro XL und ein Datensatz mit Mehrfach- und Negativbeispielen.

## Bestandsaufnahme und Vergleichbarkeit

| Punkt | Befund |
|---|---|
| Basis | Commit `854400e`. Die Worktree-Ausgangslage `fcb5f5c` wurde auf `854400e` umgestellt. |
| Zählcode | Einheitlich `4e5e00df7fc5c8d2d07c098f7db20c5adb343fba879ea45dabd6e48e87058ccf` für alle Zählungen. |
| Laufzeitcode | Änderung `c05b4a7` ergänzt nur die Testsperre. Die Extraktion ist unverändert. |
| Erkennungscode | `erkennen.py` wurde nur für LiteHRNet geändert. Die Pflichtmodelle sind nicht betroffen. |
| Reproduzierbarkeit | MoveNet Thunder: 131/131 bitgleich. MoveNet Lightning: 131/131 bitgleich. MediaPipe full und heavy: je 5/5 Stichproben bitgleich (Punkte ohne Zeitfelder). |
| Vorhandene Läufe | MediaPipe lite (R13-P) 131 Videos. RTMPose-m (R13-X1) 131 Videos. MediaPipe full und heavy waren nur für 30 Videos vorhanden und wurden auf 131 ergänzt. MoveNet Thunder und Lightning wurden auf 131 ergänzt. |

## Läufe und Laufzeiten

Alle schweren Läufe liefen sequenziell über `flock /home/user/kydon-daten/_rechenlauf.lock`. Der Lauf ist fortsetzbar (Prüfsumme je Video); ein zweiter Durchlauf rechnete nichts mehr nach.

| Modell | Median je Video | Maximum | Gesamt | Max. RSS |
|---|---|---|---|---|
| MediaPipe heavy | 25,6 s | 51,9 s | ca. 60 min | nicht gemessen |
| MediaPipe full | 11,7 s | 29,4 s | ca. 29 min | nicht gemessen |
| MediaPipe lite | 9,0 s | 18,1 s | ca. 22 min | nicht gemessen |
| MoveNet Thunder | 3,6 s | 13,6 s | ca. 9 min | 167 MB |
| MoveNet Lightning | 0,8 s | 2,0 s | ca. 2 min | 131 MB |

Keine Grenze wurde überschritten. Eine Lenovo-Aufgabe in `docs/r13/lenovo-aufgaben.md` ist nicht erforderlich.

## Ergebnisse je Modell (131 Videos)

„richtig“ = genau 1 Wiederholung erkannt. Wilson-95-%-Intervall. Fehlzählungen: Null (kein Bewegungskandidat) und mehrfach. McNemar (exakt, zweiseitig) gegen lite derselben Variante.

| Modell | Variante | richtig | Anteil | Wilson 95 % | Null / mehrfach | McNemar p |
|---|---|---|---|---|---|---|
| MediaPipe lite (R13-P, Referenz) | Sichtbarkeit | 102 | 77,9 % | 70,0–84,1 | 28 / 1 | – |
| MediaPipe lite (R13-P, Referenz) | Schwelle 0,3 | **105** | 80,2 % | 72,5–86,1 | 25 / 1 | – |
| MediaPipe lite (Neulauf) | Sichtbarkeit | 102 | 77,9 % | 70,0–84,1 | 28 / 1 | 0,375 |
| MediaPipe lite (Neulauf) | Schwelle 0,3 | 105 | 80,2 % | 72,5–86,1 | 25 / 1 | 1,000 |
| MediaPipe full | Sichtbarkeit | 101 | 77,1 % | 69,2–83,5 | 30 / 0 | 0,424 |
| MediaPipe full | Schwelle 0,3 | 104 | 79,4 % | 71,7–85,4 | 27 / 0 | 1,000 |
| MediaPipe heavy | Sichtbarkeit | 87 | 66,4 % | 58,0–73,9 | 43 / 1 | 0,001 |
| MediaPipe heavy | Schwelle 0,3 | 103 | 78,6 % | 70,8–84,8 | 27 / 1 | 0,824 |
| MoveNet Thunder | roh | 64 | 48,9 % | 41–57 | 67 / 0 | <0,001 |
| MoveNet Thunder | Schwelle 0,3 | 94 | 71,8 % | 64–79 | 37 / 0 | 0,061 |
| MoveNet Thunder | skaliert | 92 | 70,2 % | 62–77 | 39 / 0 | 0,029 |
| MoveNet Lightning | roh | 51 | 38,9 % | 31–47 | 80 / 0 | <0,001 |
| MoveNet Lightning | Schwelle 0,3 | 91 | 69,5 % | 61–77 | 40 / 0 | 0,009 |
| MoveNet Lightning | skaliert | 91 | 69,5 % | 61–77 | 40 / 0 | 0,013 |

Die Wertebereiche je Person und je Ausführung sind in `docs/r13/h-vollauf.json` unter `modelle` abgelegt. Dort steht auch die Präzision je Video als Anteil mit Intervall. Präzision und Trefferquote werden nicht als Satzmetrik angegeben.

Auffällig: Die Konfidenzschwelle hebt MoveNet stark an (Thunder +30, Lightning +40), MediaPipe heavy um +16. MediaPipe lite profitiert nur um +3.

## Benchmark (nicht Pflicht, Nutzungsrecht nicht geklärt)

| Modell | Variante | richtig | Wilson 95 % | McNemar p |
|---|---|---|---|---|
| RTMPose-m Halpe26 (131) | roh | 106 | 73–87 | 1,000 |
| RTMPose-m Halpe26 (131) | Schwelle 0,3 | 120 | 86–95 | 0,003 |
| RTMPose-s Halpe26 (30) | Schwelle 0,3 | 26 von 30 | 70–95 | 1,000 |
| RTMPose-t Halpe26 (30) | Schwelle 0,3 | 26 von 30 | 70–95 | 1,000 |
| LiteHRNet-18 COCO (30) | Schwelle 0,3 | 13 von 30 | 27–61 | 0,004 |

RTMPose-m mit Schwelle ist das stärkste Ergebnis der Auswertung. Es ist **nur Benchmark**, weil das Nutzungsrecht nicht geklärt ist. RTMPose-s/t und LiteHRNet liegen nur für 30 Videos vor. Eine Aussage über 131 Videos ist für sie nicht möglich.

## Hybride (simuliert aus gespeicherten Punkten, `hybride.py`)

Pflicht-Hybride, 131 Videos, Vergleich gegen lite Sichtbarkeit:

| Hybrid | richtig | McNemar p |
|---|---|---|
| B-lite + MediaPipe heavy | 104 | 1,000 |
| B-lite + MoveNet Thunder | 105 | 1,000 |
| C-mittel (lite + MediaPipe heavy) | 107 | 0,727 |
| C-mittel (lite + MoveNet Thunder) | 107 | 0,754 |
| C-ergänzen (lite + MoveNet Thunder) | 94 | 0,027 |
| D-glatt / D-lite (Varianten) | 102–103 | 0,375–0,688 |
| E-mediapipe heavy, 15 fps | 87 | 0,003 |

Keine Hybridvariante ist gegenüber lite mit Schwelle signifikant besser. Die Hybride liegen im Bereich von lite.

Hinweis: Die Varianten E mit 5 fps liefern 0 richtige Ergebnisse. Der Zähler braucht eine Mindestzahl an Bildern. Diese Zeilen sind **nicht auswertbar** und stehen nur zur Vollständigkeit in der JSON-Datei.

## Konfidenzverarbeitung und Modellkombination

- Konfidenzschwelle 0,3 wirkt bei MoveNet (+30 bis +40 Videos) und bei MediaPipe heavy (+16). Für MediaPipe lite ist die Wirkung klein (+3).
- Die Kombination lite mit einem zweiten Modell bringt keinen signifikanten Gewinn.
- Das Konfidenz-Werkzeug `tools/motion-validation/konfidenz` wurde nicht ausgeführt. Sein Endtest ist hashgesperrt. Die Konfidenzvarianten sind über die Zählvarianten oben abgedeckt.

## Optischer Fluss (MediaPipe und MoveNet)

- Die Flusszyklen je Video ergeben **1 Zyklus für alle 131 Videos** (130 mit Übereinstimmung, 1 ohne).
- Der Fluss allein ist damit eine Konstante und trägt keine Information.
- Die „Ersatz“-Variante (Fluss ersetzt Pose nur bei fehlenden Punkten) hebt die Zählung an, zum Beispiel Lightning 91 → 124 und Thunder 94 → 121. Dieser Anstieg beruht auf der Konstante und ist **nicht übertragbar**.

## Mehrfach- und Negativbeispiele

**Nicht möglich.** Alle 131 Entwicklungsvideos haben eine Wiederholung laut Datensatzangabe. Es gibt keine Videos ohne Wiederholung und keine Mehrfachwiederholungen. Der Datensatz R13-V enthält keine Videos. Die Angabe „eine Wiederholung je Video“ ist laut `docs/r13/datensaetze.md` nicht unabhängig geprüft. Die Flusszyklen stützen sie für 130 von 131 Videos.

## Testsperre und Protokoll

- Die 131 Entwicklungseinträge wurden über `lib/testsperre.mjs` freigegeben und protokolliert.
- Die 60 Testeinträge (S04/S07) wurden nur entschieden, nie geöffnet. Alle 60 wurden verweigert.
- Die Protokollkette ist intakt (`npm run motion:sperre`).
- **Einschränkung:** Das Manifest führt für die Testeinträge keine Prüfsummen. Eine Trefferprüfung gegen Testvideos über Prüfsummen ist deshalb **nicht durchführbar**, ohne die Testvideos zu öffnen. Die Angabe „0 Treffer“ aus einer früheren Fassung war ein wirkungsloser Test und ist ersetzt. Der Nachweis der Trennung beruht auf der Protokollkette und der Entscheidungsprüfung.
- Die Läufe von MediaPipe heavy/full mit 30 Videos entstanden vor der zentralen Sperre `c05b4a7`. Die Extraktion ist unverändert, und die Stichproben (5/5) sind bitgleich. Ob diese 30 Videos ausschließlich Entwicklungsdaten waren, ist **in diesem Auftrag nicht gesondert geprüft** und bleibt offen.

## Zählabweichung (Betreiberentscheidung, nur Bericht)

- MediaPipe lite (R13-P) zählt jetzt 102 (Sichtbarkeit) und 105 (Schwelle). Der Neulauf bestätigt das je Video (131/131).
- `docs/r13/r13-20-modelle.md` nennt 103 und 107 aus einem früheren 30-Video-Stand.
- Für MoveNet Thunder und Lightning nennt der frühere Bericht 22 bzw. 21 (30 Videos). Der aktuelle Zählcode ergibt 21 bzw. 20 für dieselben Videos.
- Diese Abweichungen sind **nicht aufgelöst**. Die Ursache ist offen und betrifft den Parameterabschluss.

## Tests

| Prüfung | Ergebnis |
|---|---|
| `npm run lint` | bestanden |
| `npm run motion:modelle:pruefen` | 11/11 bestanden |
| `npm run motion:sperre:pruefen` | 23/23 bestanden |
| `python3 -I tools/motion-validation/modelle/test_modelle.py` (System-Python) | 17 Tests, 3 übersprungen (OpenCV fehlt) |
| `/home/user/kydon-daten/_venv-modelle/bin/python -I .../test_modelle.py` | 17/17 bestanden |

Die vollständige Software-Testsuite (Playwright, Integrations- und Offline-Tests) wurde in diesem Auftrag nicht ausgeführt. Sie ist ein eigener Schritt außerhalb der Modellauswertung.

## Offene Punkte

1. Zählabweichung MediaPipe lite (102/105 gegen 103/107) und MoveNet (22→21, 21→20) klären, bevor der Parameterabschluss erfolgt.
2. Entscheidung zu ViTPose+ (bleibt ausgeschlossen) und zu den Nutzungsrechten von RTMPose und LiteHRNet.
3. Messung auf dem Pixel 10 Pro XL. Die Ergebnisse hier sind Prüfstand-Ergebnisse.
4. Datensatz mit Mehrfach- und Negativbeispielen, damit Multi-Rep und Ablehnung geprüft werden können.
5. Prüfung, ob die 30-Video-Läufe von MediaPipe heavy/full ausschließlich Entwicklungsdaten nutzten (Protokolle, Manifeste, Prüfsummen).
6. Trefferprüfung gegen Testvideos braucht Prüfsummen der Testeinträge. Ohne sie ist die Trennung nur über das Protokoll belegt.
7. Maximale RSS für MediaPipe ist nicht gemessen.
8. Die Pflicht-Hybride und Varianten sind simuliert. Eine Live-Messung der Hybride fehlt.
