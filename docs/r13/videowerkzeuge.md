# R13-V – Videowerkzeuge, adaptive Bildextraktion, blinde Bildpakete

Stand: 20.12.2026 · Paket R13-V · Nachtrag «Visuelle Videoauswertung», Punkte 1, 2, 7, 10.
Code: `tools/motion-validation/video/`. Ausgaben **nur lokal** unter `/home/user/kydon-daten/_video/` und
`/home/user/kydon-daten/_blind/`, nie im Repository (`ausgabePfad()` verweigert alles andere).

## 1. Zulässigkeit und Verarbeitungsort

Es gilt `docs/r13/entscheidungen-verarbeitungsort.md` und `docs/r13/lizenzen.md` §4 (R13-D).

- Die Werkzeuge rechnen in der gehosteten Umgebung **nur algorithmisch**: ffprobe, ffmpeg, OpenCV, Zahlen.
- Kein Agent sieht aus Datensatzvideos abgeleitete Bilder mit dem eigenen Bildverständnis an, solange `kiBildpruefung` für
  den Datensatz nicht `zulaessig` ist. Das gilt für Einzelbilder, Kontaktbögen, Overlays und Pakete. Für MyDeadlift ist
  der Wert `ungeklaert`, die externe visuelle KI-Prüfung ist laut Betreiber gesperrt.
- Die Werkzeuge wurden deshalb nur so geprüft:
  - Zeichnung und Layout an **synthetischen** Videos (ffmpeg `testsrc2`);
  - reale Videos nur **technisch**: Dateien, Bildgrößen, Bildzahlen, Zeitstempel und automatische Prüfungen.
- Register `tools/motion-validation/video/ki-bildpruefung.json`: Es enthält je Datensatz `kiBildpruefung` mit Begründung
  und Quellen, dazu die Bewertung je Verarbeitungsort (`lenovo_lokal | gehostete_umgebung | externes_ki_modell |
  veroeffentlichung`). Ein blindes Paket entsteht nur, wenn sowohl der Datensatz als auch der gewählte Ort `zulaessig`
  sind. Unbekannte Datensätze gelten als `ungeklaert`.
- Für MyDeadlift gilt `externes_ki_modell` = `nicht_zulaessig`. Für `lenovo_lokal` ist der Wert bei Paketen `ungeklaert`:
  Die algorithmische Verarbeitung ist dort zulässig, ob aber ein lokales Bildmodell die Pakete beurteilen darf, hat der
  Betreiber noch nicht entschieden.
- Abstrahierte Renderings aus Körperpunkten baut R13-L (`tools/motion-validation/abstrakt/`), sie werden hier nicht
  dupliziert.

## 2. Bewertung der vier Repositories

Gelesen wurden README, Lizenz, Abhängigkeiten und der Code zur Bildextraktion; ausgeführt wurde nichts (flacher Klon in
einen Arbeitsordner, Stand jeweils letzter Commit).

| Repository | Lizenz | Stand | Was es kann | Eignung für KYDON |
|---|---|---|---|---|
| video-context/video-tools-mcp | MIT | 2.10.2026, Node ≥ 20, MCP-SDK, zod | MCP-Server: Metadaten, Schnitte (`select=gt(scene,…)`), JPEG an Zeitpunkten (`-ss t -frames:v 1`), Schlüsselbilder, JSON nach «Video Context schema». Lokale Dateien und http(s)-URLs | Sauber und klein. Es liefert aber Bilder **an den Agenten** (Übertragung ans Modell), sucht per `-ss` (das nächste dekodierbare Bild, keine Bildnummer) und kennt keine echten Bildzeitpunkte je Bild, keine Kontaktbögen und keine Overlays. Szenenwechsel sind bei Übungsvideos mit fester Kamera nutzlos. **Nicht übernommen**; der Funktionsumfang `meta`/`frames` ist nachgebaut. |
| keigoly/video-frame-analyzer | MIT | 1.3.2026, Node ≥ 18 | MCP-Server: Schlüsselbilder über Szenenfilter, sonst feste Abstände (`fps=1/n`). Gibt base64-JPEG mit `pts_time` aus showinfo zurück | Für Bildschirmaufnahmen (UI-Prüfung) gebaut. Die Bilder gehen als base64 direkt ans Modell; `fps=`-Abtastung ist eine Bildratenwandlung und liefert keine exakten Bildnummern. **Nicht geeignet.** |
| LaloHao/video-context | MIT | 11.11.2026, Node, whisper.cpp, tesseract | Transkript, Schlüsselbilder bei Szenenwechsel, mindestens eines je Minute, Dubletten entfernen, OCR, MCP-Server und Bibliothek | Für Besprechungen und Screencasts. Ton und Schrift spielen bei Übungsvideos keine Rolle, und die Abtastung pro Minute ist für Wiederholungen viel zu grob. **Nicht geeignet**; einzig die Idee der Duplikatentfernung bleibt nützlich. |
| theontho/exercise-video-annotator | MIT | 22.7.2026, Python 3.11–3.13, torch, transformers, optional MLX-VLM, MediaPipe | Übungsabschnitte über X-CLIP oder ein lokales VLM, Posen als Zusatzbeleg, Prüfoberfläche, Ground-Truth-Zeitleisten, Auswertung (Grenzfehler, Verwechslung), «evidence bundles» für agentengestützte Prüfung | Inhaltlich am nächsten. Es ist schwergewichtig (torch und transformers, Modelldownloads), das VLM-Backend zielt auf Apple Silicon, und es segmentiert Übungsabschnitte, zählt aber keine Wiederholungen bildgenau. **Nicht ausgeführt.** Als Vorlage dienen das Prinzip «Modellvorschlag → vollständige, menschlich geprüfte Zeitleiste», die Pose-Diagnostik ohne sichtbare Pixel und die Trennung von Herkunft und Zeitleiste. Prüfkandidat für R13-L (lokale VLM auf dem Lenovo). |

**Ergebnis:** Kein Repository erfüllt alle Anforderungen: echte Bildzeitpunkte, Bildnummern, Sperre der Testgruppe, rein
lokale Ausgabe und keine Übertragung von Bildern ans Modell. Einen MCP-Server richten wir nicht ein (die
Sitzungskonfiguration bleibt unverändert). Die Funktionen sind deshalb selbst gebaut: Node mit ffprobe/ffmpeg, die
Zeichnung in Python/OpenCV (venv von R13-W, `/home/user/kydon-daten/_venv`).

## 3. Werkzeuge und Befehle

Für alle Befehle gilt: `<video>` ist die Manifest-Kennung (id16), die SHA-256 oder der Dateiname ohne Endung, und es
sind nur Entwicklungsvideos erlaubt. Gesperrte Einträge (Testgruppe S04/S07, unbekannte Gruppe) wirft `pruefeFreigabe()`
ab, bevor das Video geöffnet wird.

```bash
V=tools/motion-validation/video
node $V/vw.mjs meta <video> [--zeiten]        # Metadaten, echte Zeitstempel je Bild, VFR, Lücken
node $V/vw.mjs frames <video> --bilder 3,10 [--skelett] | --zeiten 0.5,1.2
node $V/vw.mjs kontaktbogen <video> [--von 0 --bis 119] [--anzahl 12] [--ohne-skelett]
node $V/vw.mjs abschnitt <video> --von-s 1.0 --bis-s 2.0 [--schritt 1]
node $V/vw.mjs zoom <video> --bilder 10,20,30 [--ausschnitt x0,y0,x1,y1]
node $V/vw.mjs overlay <video> --bilder 10,20   # Skelett und Winkel aus dem Ergebnis-JSON
node $V/vw.mjs vergleich <video>               # KYDON-Winkel ↔ Datensatzwinkel, bildweise
node $V/vw.mjs fehlerbilder <video>            # fehlerhafte Bilder automatisch als Bögen
node $V/vw.mjs plan <video>                    # adaptiver Plan A–D (JSON)
node $V/vw.mjs stufen <video>                  # Plan plus Bögen A und D
node $V/pilot.mjs [--anzahl 10]                # Pilotmessung
node $V/blind.mjs pakete <video> [--ort externes_ki_modell|lenovo_lokal]
node $V/blind.mjs pilot | pruefe <kennung|alle> | vergleiche <kennung|alle>
node --test $V/blind.test.mjs                  # Prüffälle (synthetisches Video, temporärer Datenbereich)
```

| Funktion | Umsetzung |
|---|---|
| `meta` | `ffprobe -show_frames` mit `best_effort_timestamp_time` je dekodiertem Bild. Erkennt variable Bildrate (Abstände, die mehr als 25 % vom Median abweichen) und Lücken (Abstand > 1,5 × Median). Nichts wird interpoliert. |
| `frames` | OpenCV dekodiert **sequentiell**, der Bildindex entspricht der Dekodierreihenfolge wie bei ffprobe. Bei Zeitpunkten wird das nächste echte Bild genommen. Fehlt ein Bild, bricht der Lauf ab (kein Ersatzbild). |
| `kontaktbogen` | Raster mit wenigen Bildern (Standard 12 je Bogen, 4 Spalten, 1024 px breit), jede Kachel mit `#Bildnummer t=…s`. Rohbogen und Skelettbogen werden **getrennt** erzeugt. |
| `abschnitt`, `zoom` | alle echten Bilder eines Zeitbereichs bzw. ein Ausschnitt um Schulter–Hüfte–Knie–Sprunggelenk. |
| `overlay` | Punkte (`raw`) und Winkel (Hüfte, Knie, gemessene Seite) aus `_ergebnisse/<datensatz>/<sha>.json`. Die Zuordnung zum Videobild läuft über den Zeitstempel (höchstens ½ Bild Abstand). Dazu kommt je Bild der abgeleitete Zählerzustand (`Wdh n konz/exz`, `verworfen (urteil:grund)`, `ausserhalb`). Liefert der Lauf künftig weitere Felder je Bild, werden sie unter `zusatz` durchgereicht. |
| `vergleich` | bildweise KYDON gegen die Datensatz-CSV. Die CSV zählt Bilder ab 1, der Bildindex ist also Frame − 1. Der KYDON-Rumpfwinkel wird umgerechnet: 90° − Neigung zur Waagerechten. Ergebnis: Bias, MAE, P95 und Bilder über der Schwelle. **Die Datensatzwinkel stammen aus MediaPipe aus dem Datensatz und sind keine Referenz.** |
| `fehlerbilder` | Erfasst fehlende Regelpunkte, unpassende Ansicht, Sichtbarkeit < 0,5, Hüftsprung > 25°/Bild, Seitenwechsel und \|Δ\| > 15° zur CSV. Ergebnis: Bögen mit rotem Rahmen und `fehlerbilder.json`. |

## 4. Adaptive Extraktion (Stufen A–D)

`stufen.mjs` erzeugt je Video einen Plan `kydon.r13v.extraktionsplan.v1`. Der Plan ist eine Liste echter Bildindizes mit
ihren dekodierten Zeitpunkten. Er dient zur Auswahl beim Ansehen und ist **keine Annotation und keine Referenz**.

- **A Übersicht:**
  - 12 gleichmäßig verteilte Bilder;
  - aktive Abschnitte aus dem Bewegungssignal: mittlere absolute Differenz aufeinanderfolgender Graubilder, 64 px breit,
    Schwelle = Ruhepegel (20. Perzentil) + 25 % des Abstands bis zur Spitze; gibt es ein Ergebnis, zusätzlich aus der
    Geschwindigkeit des Hüftwinkels;
  - Start und Ende;
  - Qualität: Helligkeit, Schärfe (Gradientenenergie), Ruherauschen (Kamerawackeln), VFR, Lücken, Median der
    Sichtbarkeit, Bilder ohne Ergebnis.
- **B Bewegung:**
  - jedes 3. Bild in aktiven Abschnitten (höchstens 36);
  - Umkehrpunkte aus dem **produktiven** Hüftwinkel (Zickzack mit 20° Prominenz; das letzte, unbestätigte Extremum ist
    gekennzeichnet);
  - Extremwinkel von Hüfte, Knie und Rumpf;
  - konzentrische und exzentrische Phasen des Zählers;
  - mögliche Teilwiederholungen (Halbzyklus < 60 % des größten);
  - verdächtige Bilder: keine Erkennung, fehlende Punkte, Ansicht, Sichtbarkeit, Winkelsprung, Seitenwechsel.
- **C Detail:**
  - volle Bildrate (± 4 Bilder) um verdächtige Bilder, Teilwiederholungen und Umkehrpunkte, bei einer Zählung ≠ 1 auch
    um Start und Ende;
  - höchstens 48 Bilder, darüber gleichmäßig ausgedünnt;
  - echte Bilder mit ffprobe-Zeitstempeln.
- **D Gegenprüfung:** Kontaktbögen aus B ∪ C, Rohbogen und Skelettbogen getrennt; Detailbilder tragen einen gelben Rahmen.

## 5. Pilotmessung (10 MyDeadlift-Entwicklungsvideos)

Lauf: `node tools/motion-validation/video/pilot.mjs`, Ergebnis `/home/user/kydon-daten/_video/pilot-2026-12-20.json`.

- Auswahl: gemischt nach Kategorie (GB 4, PB 3, LLK 3), Person (S01, S02, S03, S05, S06) und Ergebnis des produktiven
  Laufs. Zum Zeitpunkt der Messung lagen erst 26 der 131 Ergebnisse vor: 1 Video mit 0 Wiederholungen, 2 mit 1, 7 noch
  ohne Ergebnis. Bei diesen 7 stützt sich der Plan nur auf das Bildsignal, also kein Skelettbogen und keine Stufe C.
- Messung: je Video ein eigener Prozess mit `nice -n 10`, gemessen über `messen.py` (`getrusage(RUSAGE_CHILDREN)`,
  einschließlich ffmpeg und Python). Der Rechner war von anderen Agenten ausgelastet (4 Kerne).

| Größe je Video | Median | Min | Max | Summe 10 Videos |
|---|---|---|---|---|
| Wandzeit (s) | 4,0 | 3,3 | 5,3 | 40,8 |
| CPU-Zeit (s) | 0,91 | 0,80 | 1,19 | 9,3 |
| Spitzenspeicher eines Prozesses (MB) | 108 | 98 | 143 | – |
| Bilder im Video | 110 | 85 | 130 | 1 086 |
| Stufe A / B / C / D (Bilder) | 12 / 19,5 / 0 / 23 | 12 / 17 / 0 / 17 | 12 / 27 / 48 / 55 | 120 / 214 / 96 / 290 |
| Bögen je Video | 3,5 | 3 | 11 | 52 |
| Größe der Bögen (MB) | 0,75 | 0,60 | 2,88 | 12,3 |
| Planung / Zeichnen (ms) | 1 877 / 1 925 | 1 501 / 1 224 | 2 373 / 3 017 | – |

- **D wählt 17–55 von 85–130 Bildern** (Median 21 %). Mit Ergebnis sind es 44–55 Bilder, weil die Umkehrpunkte und
  Problembereiche in voller Bildrate dazukommen.
- Ein Kontaktbogen ist 1024 × 1356 px groß und hat 12 Kacheln. Den Bildtokenbedarf einer späteren visuellen Prüfung
  haben wir **nicht gemessen**, weil keine Bilder an ein Modell gingen. Die übliche Faustregel (Breite × Höhe / 750)
  ergibt etwa 1 850 Token je Bogen, also rund 5 500–20 000 je Video für Stufe D.
- Für 131 Videos ergibt die Hochrechnung aus dem Median etwa 9 min Wandzeit, rund 2 min CPU und etwa 100–300 MB Bögen.
  Gemessen ist das nicht.

## 6. Blinde Bildpakete (Punkt 7)

`blind.mjs` erzeugt `/home/user/kydon-daten/_blind/p-<12 hex zufällig>/` mit:

- `bogen-01.jpg` …: 24 gleichmäßig verteilte Originalbilder, 12 je Bogen, ohne Skelett, nur `#Bildnummer t=…s`;
- `aufgabe.md`: neutrale Fragen nach Übung, vollständigen Wiederholungen, Teilwiederholungen, Umkehrpunkten (Bild und t)
  und unsicheren Stellen, dazu eine Antwortvorlage `antwort.json`;
- `paket.json`: Bildnummern, Zeiten, Bildrate, `kiBildpruefung` mit Begründung und Quelle, `verarbeitungsort`,
  `herkunftDerAntwort: ki_visuell_geprueft`.

Was die Pakete ausschließt und absichert:

- Sie enthalten keine Dateinamen, Labels, Personen, Hashes, KYDON-Ergebnisse, erwarteten Zahlen und keinen Verweis auf
  die Zuordnung. Die Bildauswahl ist gleichmäßig und hängt nicht von KYDON ab.
- Die Zuordnung liegt getrennt in `_blind/_zuordnung.json`.
- `pruefe` prüft nur die Technik: Dateien, Größen, Kachelzahl, unerwartete Dateien und Textsuche nach verräterischen
  Begriffen. Die Bildinhalte werden dabei nicht angesehen.
- `vergleiche` liest erst die **gespeicherte** `antwort.json` und vergleicht dann mit Referenz und KYDON. Bei
  Widerspruch schlägt es Zeitbereiche zur Nachextraktion vor. Das Ergebnis landet in `_blind/_vergleiche/`.
- Mehrere Prüfagenten **desselben Modells** sind keine unabhängigen Messsysteme. Ihre Übereinstimmung zählt als **eine**
  Quelle mit Herkunft `ki_visuell_geprueft`, nicht als mehrfache Bestätigung.
- Das Format ist modellunabhängig (Bilder, Aufgabentext, JSON-Antwort). Es kann später auf dem Lenovo mit einem lokalen
  Modell beantwortet werden; das bereitet R13-L vor.

**Stand:** Für MyDeadlift wurden **keine** Pakete erzeugt (`ungeklaert`, externe Prüfung gesperrt). Die Pilotauswahl mit
10 Entwicklungsvideos ist vorbereitet (`blind.mjs pilot`). Die Prüffälle laufen mit einem synthetischen Video in einem
temporären Datenbereich (5/5 bestanden).

## 7. Ressourcen und Grenzen

- Abhängigkeiten: ffmpeg/ffprobe 6.1 und Node 22 (vorhanden), Python mit `cv2` und `numpy` aus der venv von R13-W.
  Keine neue npm-Bibliothek, kein pickle, keine fremden Skripte.
- OpenCV dekodiert für jeden Zeichenauftrag sequentiell bis zum höchsten benötigten Bild. Bei 4-s-Videos ist das
  unkritisch. Für lange Videos sollte vorher mit ffmpeg `-ss` auf das nächste Schlüsselbild gesprungen werden; das ist
  noch nicht umgesetzt.
- ffprobe zählt bei MyDeadlift-Videos teils ein Bild weniger als die Containerangabe (z. B. 120 statt 121), und der
  produktive Lauf meldet für diese Datei `vfr: true`. Unser `meta` findet gleichmäßige Abstände von 33,3 ms ohne Lücken.
  Wir rechnen durchgehend mit den dekodierten Bildern.
- Die Hershey-Schrift von OpenCV kennt nur ASCII; Umlaute werden umschrieben (ü → ue, Δ → d).
