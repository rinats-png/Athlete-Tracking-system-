# R13 – Gleichheitsprüfung: Abweichung 117 gegenüber 123

Prüffall: `tests/motionValidation/gleichheit.spec.ts`, «Reale Ergebnisse: gespeicherte Punktfolge zählt in Node wie im Browser»
(vorher rot in allen vier Geräteprofilen, Vergleich `romDeg` Zeile 117).

## 1. Sicherung vor der Neuextraktion

- Ort: `/home/user/kydon-daten/_sicherung/2026-12-20/` (außerhalb des Repos)
- Inhalt: vollständiger Ordner `_ergebnisse/mydeadlift` (131 Ergebnisdateien, Benchmark- und Extraktionsprotokolle).
  Die übrigen Unterordner von `_ergebnisse` wurden nicht verändert und nicht kopiert.
- Prüfsummen: `SHA256SUMS.txt`, 538 Dateien, alle verifiziert.
- Herkunft: `HERKUNFT.json` (Erstellungszeit, Modell, gespeicherte Algorithmusfassung je Datei, aktueller Code).
- Testgruppe: geprüft gegen `_manifeste/mydeadlift.json`. Unter den 131 Ergebnissen ist kein Video der Testgruppe; die 60 gesperrten Videos haben keine Ergebnisdatei.

## 2. Alte und neue Stände

| | Vorher (gespeicherte Ergebnisse) | Jetzt |
|---|---|---|
| Git-Stand Auswertung | `a1698bb` (R13-P, 11:45) | `c98fb55` + Merge `88fb188` |
| Adapter | `appLandmarks` auf Rohpunkten, ohne Vorverarbeitung | `stepPipeline` (Skelettmodul, R12.19f `0fb48a5`) |
| `MOTION_ALGO_VERSION` in Datei | `1.0.0` | `1.3.0` (1.2.0 R13.22-S, 1.3.0 R13.22-T) |
| Erkennungsmodell | MediaPipe Pose lite, CPU, 480 px | unverändert (gleiche Modelldatei) |
| Erkennungsschlüssel | `…a9e14c5c…` (vor 14:36) | geändert, weil `src/lib/pose.ts` bzw. `seite/main.ts` nach der letzten Extraktion geändert wurden (`a0bd0e8`) |
| `CALIBRATION_ALGO` / `REFERENCE_ALGO` | `kydon-biomech-cal-1` / keine REFERENCE-Kennung (Stand `a1698bb`) | `kydon-biomech-cal-2` / `kydon-refreps-2` (ab `0fb48a5`, R12.19f) |

**Korrektur (21.12.):** Die frühere Zeile „CALIBRATION_ALGO / REFERENCE_ALGO unverändert“ war falsch. Der Wechsel cal-1 → cal-2 und refreps (keine Kennung) → refreps-2 liegt zwischen `a1698bb` und `0fb48a5`. Belege: `tools/motion-validation/zaehlabweichung/belege.json`, `staende` S0 und S1.

**Zählcode-Stände:** Die Versionsnummer `1.2.0` steht für zwei verschiedene Stände (`4b23ecd` Zyklus-Ruhe, `4343aa2` Teilwiederholungsschutz, beide Pfad `appLandmarks`). Zählerstände werden deshalb mit dem Code-Hash gekennzeichnet (Zählcode der Läufe in `r13-20h`: `4e5e00df…`). Siehe `docs/r13/zaehlabweichungen-fallvergleich.md` §1.

**Eingabedaten:** dieselben 131 Entwicklungsvideos (gleiches Manifest, gleiche Dateien). Die Rohpunkte sind nach der Neuextraktion
bitgenau gleich wie vorher (größte Abweichung je Landmarke: 0). Die Erkennung hat sich also nicht verändert; nur der Schlüssel
ist neu, weil sich der Quellcode der Erkennung nach der Extraktion geändert hat.

## 3. Ursache

**Belegt:** Die gespeicherten Auswertungen stammen vom Stand `a1698bb`. Dieser Stand reproduziert alle 131 gespeicherten
Werte exakt (0 Abweichungen, Prüfung über `romDeg`, Ereigniszeiten und Anzahl). Der Prüffall vergleicht also die alte
Auswertung mit der neuen Vorverarbeitung. Die Abweichung ist der Wechsel der Vorverarbeitung (R12.19f), nicht ein Rechenfehler im
heutigen Zähler.

**Geänderte Gelenkkoordinaten (belegt, je Video gemessen):** Die Vorverarbeitung ändert nur Knie und Fuß (Landmarken 25–32).
Schulter, Hüfte, Ellbogen und Handgelenk haben exakt gleiche **Koordinaten**. Für die **Sichtbarkeit** gilt das nicht: Die
Segmentprüfung verwirft genau diese Punkte im Fall `ec553c872134` (Korrektur 21.12., siehe `zaehlabweichungen.md` §4b). Größte Verschiebung in normierten Einheiten:

| Video (Anfang) | Knie (25/26) | Knöchel/Fuß (27–32) |
|---|---|---|
| 0b3c31c39a78 | 0,091 | 0,122 |
| 4760532304ce | 0,057 | 0,184 |
| a9fbc5f180b9 | 0,028 | 0,057 |
| af2d759ec7b7 | 0,053 | 0,062 |
| ec553c872134 | 0 | 0 |

**Geänderte Zählentscheidungen (je Datei, alt → neu):**

| Video | Wiederholung | Umfang `romDeg` | Ereigniszeit |
|---|---|---|---|
| 0b3c31c39a78 | gezählt → gezählt | 117 → 123 | 2,93 unverändert |
| 4760532304ce | gezählt → gezählt | 125 → 125 | 3,83 → 4,00 |
| a9fbc5f180b9 | gezählt → gezählt | 130 → 130 | 2,27 → 2,33 |
| af2d759ec7b7 | gezählt → gezählt | 118 → 117 | 2,10 → 2,13 |
| ec553c872134 | gezählt → **nicht gezählt** | 148 → – | 5,10 → – |

**Nicht belegt (offen):** Die Abweichung bei `ec553c872134` (Wiederholung verschwindet, kein Abschluss, kein Skip-Eintrag).
Die Gelenkkoordinaten sind dort identisch, die Vorverarbeitung erklärt den Verlust daher nicht vollständig. Die Vorprüfung
(Bisect) war nur eingeschränkt aussagekräftig: der Stand `4b23ecd` nutzt noch den alten Adapter und reproduziert deshalb die
gespeicherten Werte trivial. Ob die Ruhe-Prüfung (1.2.0) oder der Teilwiederholungsschutz (1.3.0) beteiligt ist, ist
nicht isoliert. Die Neuauswertung dokumentiert diesen Verlust, sie beseitigt ihn nicht.

## 4. Entscheidung und Referenz

- Die Erwartung im Prüffall wurde **nicht** angepasst. Die gespeicherten Ergebnisse (abgeleitete Auswertung, keine Vorgabe)
  wurden mit dem aktuellen Code neu erzeugt. Grund: der Schlüssel der Auswertung und der Erkennung war veraltet, der Benchmark
  meldete die Punkte als ungültig.
- Die Neuextraktion lief über das zentrale Gate (`npm run motion:extract -- --datensatz mydeadlift` unter
  `flock /home/user/kydon-daten/_rechenlauf.lock`, ohne `--endtest`). Ergebnis: 131 neu, 0 Fehler, 0 Testgruppe.
- Die Sicherung der alten Ergebnisse bleibt für die historische Auswertung erhalten. Sie ist mit `1.3.0` nicht
  vergleichbar, was `comparableKey` ohnehin so vorsieht.
- Der Verlust bei `ec553c872134` bleibt ein offener Punkt. Er ist kein Test-Fehlschlag mehr, aber eine
  unbelegte Änderung der Zählentscheidung.

## 5. Prüfung nach der Änderung

- `npx playwright test tests/motionValidation/gleichheit.spec.ts`: 24 von 24 bestanden (alle vier Geräteprofile).
- `npm run motion:benchmark -- --datensatz mydeadlift`: 131 aktuell, 0 ohne Punkte, 0 Fehler.
- Sperre: `node --test tools/motion-validation/lib/testsperre.test.mjs`: 19 bestanden.
- `npm run lint`: fehlerfrei.
- Offene Punkte: siehe Abschnitt 3 (Ursache von `ec553c872134`) und die Erkennungsänderung seit `a0bd0e8`, die bisher nur am
  Schlüssel, nicht an den Rohpunkten, sichtbar ist.
