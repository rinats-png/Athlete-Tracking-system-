# R13.20-D: Dashboard-Vergleich aller Verfahren

Stand 20.12.2026. Auftrag: [auftrag-r13-20.md](auftrag-r13-20.md) Punkt 11. Werkzeug und Bedienung:
[tools/motion-validation/dashboard/README.md](../../tools/motion-validation/dashboard/README.md).

```bash
npm run motion:dashboard        # http://127.0.0.1:5180/, Reiter «Vergleich aller Verfahren»
```

Das Dashboard liest nur aggregierte JSON-Berichte (Feld `art`) und erfindet nichts: fehlt eine Zahl, steht
«nicht gemessen» bzw. «nicht angegeben», fehlt ein H-Teil, steht «ausstehend». Es enthält keine Bilder aus
Datensatzvideos. Testgruppen wurden für D nicht geöffnet; Zahlen aus Testgruppen (R13-B, B2) stammen
ausschließlich aus deren bereits aggregierten Berichten.

## Was neu ist

| Teil | Datei |
|---|---|
| Vergleich aller Verfahren (Leser, Tabellen, Ziele, Alt/neu, H, Rechte) | `tools/motion-validation/dashboard/vergleich.js` |
| Reiter, Hell/Dunkel-Wahl, Farben mit Kontrast, Status als Text und Zeichen | `index.html`, `app.js` |
| weitere Berichtsquellen (`r13-20v/*/bericht.json`, `r13-20h/geraet`, `docs/r13/mehrfach`) | `serve.mjs` |
| Kennzeichnung: Paketstand, unabhängige Prüfung, Modellrechte, Ziele, erwartete H-Ausgaben | [r13-20d-kennzeichnung.json](r13-20d-kennzeichnung.json) |
| Zahlen aus Paketdokumenten ohne JSON-Bericht (X1, X2, B2), je Zeile mit Dokument und Abschnitt | [r13-20d-kennzahlen.json](r13-20d-kennzahlen.json) |
| Beispieldaten (synthetisch) für den Prüffall | `tools/motion-validation/dashboard/beispiel/` |
| Prüffall Loader, alle Ansichten ohne Konsolenfehler | `tests/r13Dashboard.spec.ts` |
| Aufnahme hell/dunkel, bricht bei Bildelementen ab | `tools/motion-validation/dashboard/aufnahme.mjs` |

Beim Lauf auf dem Bestand vom 20.12.2026: 154 Berichte, 4 915 Zahlen im Vergleich (V 510, K 2 666, C 1 520,
H 22, B 111, X2 45, X1 8, B2 33), 111 Berichte unter «Nicht im Vergleich» (Matrizen und Übersichten liegen
unter «Einzelberichte»; einzige Datei ohne Leser: `mydeadlift-ergebnisse.json`, Zusammenfassung ohne
Kennzeichnung).

## Stand aller Verfahren

Kennzeichnung je Zahl: **Herkunft/Evidenz** (real · Video mit Posenerkennung; real · nur Marker, projiziert;
real verändert; synthetisch · Generator), **Abstimmung** (Entwicklung / Kalibrierung = abgestimmt; Testgruppe
einmalig; unabhängig = R13-Q, derzeit **keine**), **Modellrechte** (MediaPipe, MoveNet: ja; RTMPose, LiteHRNet:
K2-Vorbehalt; ViTPose+: nein; Marker/Generator/Fluss: kein Posenmodell; ARKit, eigenes TCN: nicht bewertet).
Intervalle 95 %; «Wilson, im Dashboard» heißt aus k/n nachgerechnet, «Bootstrap» über Personen aus dem Bericht.

### MyDeadlift (B), real, Einzelvideos, genau 1 gezählt, n = 131 Videos, Entwicklung

| Verfahren | Wert | 95-%-KI | Modellrechte | Quelle |
|---|---|---|---|---|
| **Grundlinie konstant 1** | 131/131 = 100 % | 97,2–100 % | – | X2 §2.1 |
| App heute (MediaPipe, Regelzähler; C `mp`, X2 A:R12.19) | 103/131 = 78,6 % | 70,8–84,8 % | ja | C, X2 |
| RTMPose mit Sichtbarkeitsschwelle 0,30 (C) | 120/131 = 91,6 % | 85,6–95,2 % | K2 | C |
| K Grenzwert «kombination», RTMPose, LOSO | 125/131 = 95,4 % | 90,4–97,9 % | K2 | K |
| X2 C:real+syn (TCN) | 130/131 = 99,2 % | 95,8–99,9 % | nicht bewertet | X2 §2.1 |
| X2 D:individuell (DTW) | 116/116 = 100 % | 96,8–100 % | ja | X2 §2.1 |
| X1 optischer Fluss | 131/131 = 100 % | 97,2–100 % | kein Posenmodell | X1 |

Auf MyDeadlift ist «genau 1» **nicht trennscharf**: die konstante Vorhersage 1 erreicht 100 %. Aussagekräftig
sind die zusammengesetzten Folgen (nächster Abschnitt) und die Negativfälle.

### MyDeadlift, zusammengesetzte Folgen 0–6 Wdh. (real verändert), Sätze exakt, n = 140 Folgen

| Verfahren | Wert | 95-%-KI | Quelle |
|---|---|---|---|
| **Grundlinie konstant 1 / Zufall / Median** | 18 % / 17 % / 14 % | 12,4–25,0 % (konstant 1) | X2 §2.2 |
| X2 A vor R12.19 → A:R12.19 | 56 % → 57 % | –; 48,9–65,0 % | X2 §2.2 |
| X2 C:real (TCN) | 92 % | 86,5–95,6 % | X2 §2.2 |
| X2 E Kombination A+C+D | 66 % | nicht angegeben | X2 §2.2 |

### Mehrfach-Prüfsatz (V), App heute (`kydon-aktuell`), Entwicklung + Kalibrierung (abgestimmt)

| Herkunft | Sätze exakt | Trefferquote je Wdh. | Fehlzählrate Negative |
|---|---|---|---|
| real · nur Marker (F, M) | 65/98 = 66,3 % (56,5–74,9 %) | 88,6 %, Bootstrap über 15 Personen | 33/311 = 10,6 % (7,7–14,5 %) |
| real verändert | 436/621 = 70,2 % (66,5–73,7 %) | 84,9 % | 28/432 = 6,5 % (4,5–9,2 %) |
| synthetisch | 122/180 = 67,8 % (60,6–74,2 %) | 96,8 % | 25/155 = 16,1 % (11,2–22,7 %) |

Grundlinien je Quelle stehen im Dashboard neben jeder Zeile (z. B. M: Median der Entwicklung 91,7 % exakt,
konstant 1: 0 %). Die besten K-/C-Varianten liegen auf realen Daten innerhalb der Intervalle der App
(K `k-schutz-romrel06` real verändert 71,3 %; C `r13-21c-eins` Negativ real 7,8 % auf 217 Fällen).

### Weitere Pakete

| Paket | Zahl | Kennzeichnung |
|---|---|---|
| B (Ermüdung M, Testgruppe einmalig) | Marker-Projektionen: 27/27 Sätze exakt, Variante `seite_rechts_15_verrauscht` 26/27 | real · nur Marker, kein Posenmodell, Intervall nicht angegeben |
| B2 ARKit/Vicon | Winkelfehler ARKit gegen Vicon Knie 31°, Hüfte 37° (Kniebeuge frontal); F1 des KYDON-Zählers Kniebeuge frontal Vicon 0,93, ARKit 0,82; n = 3 Personen | Testgruppe einmalig, ARKit nicht bewertet, Intervall nicht angegeben |
| B2 FreeMoCap/Qualisys | Schrittfrequenzfehler MediaPipe 0,26 Schritte/min, Grundlinien 27,6 (konstant) und 5,9 (Median je Geschwindigkeit), n = 19 Gangfenster; Knie-Winkelfehler MediaPipe 4,3°, RTMPose 3,8°, ViTPose 3,8° (n = 2 Personen) | Testgruppe einmalig, mehrere Kameras (Untergrenze für ein Einzelhandy), ViTPose: kommerziell nein |
| X1 | Winkelabstand RTMPose-m zu MediaPipe Knie 13,5° (Abstand, keine Referenz; n = 10 401 Bilder); ms je Bild RTMPose-m + YOLOX-tiny 286, MediaPipe lite 161, optischer Fluss 27 | geteilter Container, nicht auf Geräte übertragbar |
| H (läuft) | MyDeadlift-Teilmenge 30 Videos, 30 B/s: RTMPose-m 96,7 %, RTMPose-t 86,7 %, MediaPipe lite 76,7 %, MoveNet Thunder 73,3 %, Lightning 70,0 % | **vorläufig**; LiteHRNet, Hybride mit Fluss, Architekturen B–F, Pixel-Messung **ausstehend** |

### Alt/neu: vor R12.19 (090cfa7) gegen aktuell

| Herkunft | Kennzahl | vor R12.19 | aktuell | Urteil |
|---|---|---|---|---|
| real | Sätze exakt | 67,3 % | 66,3 % | Intervalle überlappen |
| real | Fehlzählrate Negative | 11,3 % | 10,6 % | Intervalle überlappen |
| real verändert | Sätze exakt | 70,4 % | 70,2 % | Intervalle überlappen |
| synthetisch | Trefferquote je Wdh. | 90,6 % | 96,8 % | Intervalle getrennt |
| MyDeadlift (X2 A) | genau 1 | 78,6 % | 78,6 % | gleich |

Auf realen Daten keine messbare Änderung; Verbesserung nur synthetisch belegt.

## Zielerreichung (Punkt 9)

Bewertet wird das beste Verfahren je Herkunft (optimistische Auswahl). «erreicht» nur mit Intervall jenseits
des Ziels **und** unabhängigen Daten – die gibt es derzeit nicht.

| Ziel | Stand | Begründung |
|---|---|---|
| ≥ 97 % Einzelwiederholungen | **nicht nachweisbar** | Punktwerte darüber nur auf abgestimmten Daten bzw. MyDeadlift (nicht trennscharf, konstant 1 = 100 %); App real · Marker 88,6 % Trefferquote |
| ≥ 95 % exakte Mehrfachsätze | **nicht erreicht** (real verändert, synthetisch); real · Marker **nicht nachweisbar** (nur B-Projektionen ohne Posenmodell, ohne Intervall) | App 66–70 % |
| ≥ 90 % je Person | **nicht erreicht** (real); synthetisch nicht nachweisbar | schlechteste Person der App unter 60 % |
| < 1 % Fehlzählungen auf Negativen | **nicht erreicht** (App 6,5–16,1 %); einzelne Verfahren mit 0 % **nicht nachweisbar** (Intervall bis 1,6 % bzw. 17,6 %) | |
| ≥ 20 fps Pixel 10 Pro XL | **nicht gemessen** | nur Prüfrechner (HeadlessChrome/SwiftShader), nicht übertragbar |
| kein Speicherwachstum | **nicht gemessen** | keine Gerätemessung |

## Grenzen

- Kein Wert ist unabhängig geprüft (R13-Q steht aus). Testgruppen aus R13-B/B2 sind einmalig ausgewertet
  und prüfen deren eigene Kette, nicht die in R13.20 verglichenen Varianten.
- Wilson-Intervalle über Wiederholungen sind zu eng (Wiederholungen einer Person hängen zusammen); das
  Dashboard sagt das in der Intervallart und zieht für Ziele das Bootstrap über Personen vor.
- H-Zahlen sind Zwischenstände; der Datensatz der 30-B/s-Teilmenge steht im H-Bericht nicht und wird
  «nicht angegeben» gezeigt.
- Pflege: wenn H fertig ist, `pakete.H.stand` in `r13-20d-kennzeichnung.json` auf «fertig» setzen; neue
  Verfahrensvergleiche ohne Kennzeichnung erscheinen unter «Nicht im Vergleich».
