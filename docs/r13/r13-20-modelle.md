# R13.20-H · Modellvergleich, Rechte und hybride Architekturen

Stand 2026-12-20. Paket R13.20-H (Auftrag `auftrag-r13-20.md` Punkte 5, 6, 12;
Ergänzung R13.21: P0 MoveNet, P1 Fluss-Hybride, P1 austauschbare Schnittstelle
und Gerätemessung; Ergänzung R13.22 Punkte 4 und 5: vollständiger Vergleich,
Modelladapter, Statistik je Ereignis und Person). **Zählerstand:** Alle Zählungen
liefen mit dem Produktcode, der in `src/domain`, den Kamera-Regeln und `pose.ts`
identisch mit **ae669ea** ist, also vor den Änderungen von R13.22-S
(Seitenwechsel) und R13.22-T (Teilwiederholungsschutz). Das wird im Bericht
geprüft und festgehalten (`codestand`). Code: `tools/motion-validation/modelle/`. Aufruf
`npm run motion:modelle` (Ablauf), `npm run motion:modelle:geraet` (Messung am
Gerät), Prüffälle `npm run motion:modelle:pruefen`. Lenovo:
`scripts/r13/modelle-setup-wsl2.sh`, `scripts/r13/modelle-lauf.sh`.
Rohwerte nur unter `/home/user/kydon-daten/_ergebnisse/r13-20h/`;
Dashboard-Bericht `docs/r13/r13-20-modelle.json` (Art `verfahrensvergleich`)
und `_ergebnisse/berichte/r13-20-modelle-*.json`.

**Kurz:**

- **MoveNet (P0) zählt auf der Stichprobe nicht besser als MediaPipe lite.**
  Lightning zählt 21 von 30 Videos richtig, Thunder 22, lite 23.
  - Der gepaarte Vergleich gegen lite ergibt in beiden Fällen keinen nachweisbaren Unterschied (McNemar p = 0,69 bzw. 1,0).
  - Die Zahlen gelten für die Variante «Schwelle 0,3», die vor dem Lauf festgelegt war. Mit der rohen Konfidenz als Sichtbarkeit fällt MoveNet stark ab: Lightning 8 von 30, Thunder 13 von 30.
  - Lightning ist mit 4,6 ms je Bild nativ das schnellste Modell.
  - Rechte: MoveNet ist das einzige neue Modell mit ausdrücklich kommerziell nutzbaren Gewichten (Apache 2.0 auf der Modellkarte).
- **RTMPose bleibt der genaueste Zähler, ist aber rechtlich ungeklärt.**
  - Stichprobe: RTMPose-m 29 von 30, RTMPose-t 26 von 30.
  - Vollauf über 131 Videos (R13-X1, wiederverwendet): 120 von 131.
  - Rechte: K2. Nach R13.21-R zusätzlich belastet, weil die Trainingsdaten MPII enthalten.
  - Den Anteil der Konfidenzverarbeitung am Sprung 106 → 120 klärt R13.21-C; dazu wird hier nichts gesagt.
- **LiteHRNet-18 (COCO)** wurde nach der Freigabe durch R13.21-R ausgeführt, unter K2-Vorbehalt und nur zur internen Bewertung. Es zählt **deutlich schlechter** als lite: 13 von 30 mit Schwelle, 14 von 30 «skaliert» (McNemar p = 0,01–0,02). Diese Zahl bewertet die ganze Kette, nicht das Modell allein: Personensuche über MoveNet und Kasten aus dem Vorbild sind eigene Wahl, die Wärmebildwerte liegen auf einer anderen Skala. Nachträglich wurde nichts abgestimmt.
- **RTMPose mit angepasster Konfidenz** (reihenfolgeerhaltend, Grenze 0,3, Vorschlag R13.21-C): 120 von 131 wie mit Schwelle, aber ohne binären Bruch. Auf der Stichprobe: m 28 von 30, t 27 von 30.
- **«MediaPipe optimiert»** ist hier ohne Änderung des Zählers verstanden: die größeren Modelle full und heavy sowie die Sichtbarkeit binär an 0,3 (R13.21-C `mp-schwelle`). **full ist nicht besser als lite:** 20 von 30 (Schwelle 23) gegen lite 23 (Schwelle 25). heavy lief wegen der belegten Rechensperre hier nicht mehr und ist für den Lenovo vorbereitet (§8). Mit Schwelle zählt lite 107 von 131 statt 103 (S03: 6 statt 2 von 16). Zählerseitige Verbesserungen gehören R13.20-K und R13.22-S/T und werden hier nicht wiederholt.
- **Ereignisprüfung (R13.22 Punkt 5):** Keine richtige Zahl war «zufällig richtig». Jede gezählte Wiederholung liegt zu mindestens der Hälfte im posenunabhängigen Flusszyklus; ein Video je Vollauf ist ohne Flussbezug nicht prüfbar.
- **Optischer Fluss:** Die Kombination mit Posen wurde an gespeicherten Punkten und an künstlich veränderten Kontrollen geprüft.
  - Die Regel «Fluss ersetzt nur, wenn die Pose mangels Punkten 0 liefert» (K2) hebt MediaPipe und MoveNet.
  - Auf MyDeadlift ist das kein Nachweis: Der Fluss zählt dort jedes Video als 1, wie eine Konstante.
  - Der Mehrfach- und Negativsatz von V enthält **keine Videos** (Markerprojektionen und synthetische Fälle). Fluss und Posenmodelle lassen sich darauf nicht laufen lassen.
- **Hybride A–F:** siehe §5. Keine Empfehlung für parallelen Dauerbetrieb, denn ein Leistungsnachweis am Gerät fehlt.
- **Schnittstelle und Gerätemessung (P1):**
  - Ein Adapter je Ausgabeform (`schnittstelle.mjs`). Er wird gegen die Python-Zuordnung von R13-X1 Punkt für Punkt geprüft.
  - Die Messseite `geraet/` misst MediaPipe lite, full und heavy am Pixel über Weg A (GPU und CPU).
  - MoveNet (TF.js) und RTMPose bzw. LiteHRNet (ORT Web) sind als Adapter vorbereitet. Ausführbar werden sie erst, wenn die neuen Pakete freigegeben sind.

## 1. Rahmen und Datengrundlage

- Datensatz: MyDeadlift, nur Gruppe «entwicklung». Die Testgruppe S04/S07 wird
  im Manifest geprüft und hart abgelehnt (`gemeinsam.pruefe_sperre`).
- **Stichprobe hier:** 30 Videos, je Person 6, geschichtet über die Kategorien
  (S01/S03/S05/S06 je 2 GB, 2 LLK, 2 PB; S02 hat nur GB), deterministisch
  (`gemeinsam.py stichprobe`). Der Vollauf über alle 131 ist für den Lenovo
  vorbereitet (§8).
- Gezählt wird ausschließlich mit dem **produktiven Zähler** über die
  Benchmark-Seite (`window.__kydonBenchmark.wiederhole`, Regel `deadlift`),
  wie bei R13-P und R13-X1. Jedes Video enthält genau eine Wiederholung;
  «richtig» heißt Zählung = 1.
- Statistik: Wilson-95-%-Intervall je Anteil; gepaarter Vergleich gegen
  MediaPipe lite mit exaktem McNemar-Test (diskordante Paare). **n = 30 ist
  klein:** Unterschiede unter etwa 15 Prozentpunkten sind damit nicht
  nachweisbar. Je Person sind es nur 6 Videos; Personenwerte sind Hinweise,
  keine Belege.
- Wiederverwendet, nicht neu gerechnet: MediaPipe lite über alle 131
  (R13-P-Zwischenspeicher), RTMPose-m über alle 131 (R13-X1), die Flusssignale
  und Kontrollvideos von R13-X1, Multi-View gar nicht (gehört R13-M).
- Wiederholbarkeit: Der neue lite-Lauf ist auf allen 30 Videos **bitgleich**
  mit R13-P (größte Abweichung 0,0). RTMPose-m wurde hier nicht neu gerechnet.
- Alle Posenerkennungen liefen unter `flock /home/user/kydon-daten/_rechenlauf.lock`.
  Der Container ist mit anderen Paketen geteilt (4 Kerne, Last 4–17).
  **Laufzeiten sind deshalb grob.** MediaPipe lief im Browser (WASM, CPU), die
  anderen Modelle nativ (LiteRT/ONNX Runtime). Die Zeiten sind zwischen diesen
  beiden Gruppen nicht vergleichbar und nicht auf Telefone übertragbar.

## 2. Modelle und Rechte

Quelle: `tools/motion-validation/modelle/katalog.json` (Format
`kydon.modelle.katalog.v1`; Quellenkürzel wie `docs/r12/technologievergleich.md`
§3 und `docs/r13/r13-21-modellrechte.md`). **Ausgeführt** wurde nur, was eine
zulässige Nutzung hat oder was R13.21-R ausdrücklich zur internen Bewertung
freigegeben hat. Alles andere ist nur dokumentiert. Ein Prüffall verhindert,
dass ein Modell mit «kommerziell: nein» je ausgeführt wird.

| Modell | Status | Code | Gewichte | Training | kommerziell | MB |
|---|---|---|---|---|---|---|
| MediaPipe Pose lite | **ausgeführt**, im Produkt | Apache-2.0 | Apache-2.0 (Modellkarte) | eigene, eingewilligte Bilder | ja | 5,8 |
| MediaPipe Pose full | **ausgeführt**, im Produkt (Laufanalyse) | Apache-2.0 | Apache-2.0 | wie lite | ja | 9,4 |
| MediaPipe Pose heavy | **vorbereitet**, Lauf hier wegen Rechensperre ausstehend (Lenovo, §8); nur Prüfstand (nie in `public/`) | Apache-2.0 | Apache-2.0 (Karte nennt heavy) | wie lite | ja | 30,7 |
| MoveNet Lightning v4 f16 | **ausgeführt** | Apache-2.0 | **Apache-2.0 ausdrücklich** | COCO (gefiltert) + Google «Active» | ja | 4,8 |
| MoveNet Thunder v4 f16 | **ausgeführt** | Apache-2.0 | Apache-2.0 | wie Lightning | ja | 12,6 |
| LiteHRNet-18 COCO (Export Qualcomm AI Hub) | **ausgeführt**, nur intern (K2-Vorbehalt) | Apache-2.0 | keine eigene Klausel, verweist auf Apache-2.0 | nur COCO | ungeklärt | 4,7 |
| RTMPose-t/s/m Halpe26 | **ausgeführt**, nur intern (K2) | Apache-2.0 | ohne Lizenz | Body8 inkl. **MPII (nicht kommerziell)** | ungeklärt | 14–56 (+20 Detektor) |
| RTMPose-l | nur dokumentiert (Lenovo `--mit-gross`) | Apache-2.0 | wie oben | wie oben | ungeklärt | 105 |
| RTMO-s | nur dokumentiert | Apache-2.0 | ungeklärt | Body7 | ungeklärt | – |
| ViTPose(+)-S | nur dokumentiert; R13.21-R: **nicht ausführen** | Apache-2.0 | aus CC-BY-NC-Vortraining | COCO(+AIC+MPII) | nein | – |
| YOLO-Pose (Ultralytics) | nur dokumentiert | **AGPL-3.0** | AGPL / Enterprise | COCO-Pose | nein | – |
| YOLO-NAS-Pose | nur dokumentiert | Apache-2.0 | YOLO-NAS-Lizenz, nicht kommerziell | COCO-Pose | nein | – |
| Sapiens | nur dokumentiert | CC BY-NC 4.0 | CC BY-NC 4.0 | Humans-300M | nein | – |
| OpenPose | nur dokumentiert | nicht kommerziell | nicht kommerziell | COCO, MPII | nein | – |
| DWPose/RTMW | nur dokumentiert | Apache-2.0 | ungeklärt / nicht kommerziell | COCO-WholeBody, UBody | nein | – |
| PoseNet | nur dokumentiert; R13.21-R: NEIN (veraltet) | Apache-2.0 | Apache-2.0 | COCO | (ja) | – |

Weitere Spalten im Katalog: Browser (Tasks/TF.js/ORT Web/WASM/WebGPU),
offline, Personendetektor, Eingang, Füße, Tiefe und die Quelle jeder
Rechteaussage. Alle ausgeführten Gewichte haben eine SHA-256-Prüfsumme. Kein
pickle wurde geladen. LiteHRNet wurde nicht als `.pth` geladen, sondern als
TFLite-Export von Qualcomm AI Hub v0.70.0 (Zip SHA-256 `f2099448…`, Modell
`05eb7e93…`).

**Detektor-Hinweis:** RTMPose läuft wie bei R13-X1 mit YOLOX-tiny-**humanart**.
Human-Art ist laut R13.21-R nicht kommerziell nutzbar; auch deshalb sind alle
RTMPose-Zahlen nur interne Bewertung. LiteHRNet bekommt bewusst einen anderen
Weg: Der Kasten kommt aus den Punkten des Vorbilds. Fehlt er, sucht MoveNet
Lightning (Apache-2.0) im ganzen Bild. Weder YOLOX-humanart noch Ultralytics
werden verwendet.

**LiteHRNet-Eingang (geprüft, nicht angenommen):** Laut Metadatei erwartet der
Export RGB im Bereich 0..1. Der Hülltext des Exports
(`qai_hub_models/models/litehrnet/model.py`) tauscht aber RGB → BGR und zieht
die mmpose-Mittelwerte auf der Skala 0..255 ab. Mit 0..1 lagen die Werte bei
etwa 0,01, und die Punkte wichen um rund 20 % der Bildgröße von MoveNet ab.
Mit BGR 0..255 lagen die Werte bei 0,4–0,8 und die Abweichung bei etwa 2 %.
Der Export liefert nur ganzzahlige Rasterpunkte; dekodiert wird deshalb selbst
(Höchstwert ± ¼ Raster, Prüffall `test_kasten_34_und_feinpunkte`).

## 3. Ergebnisse Einzelmodelle (A), Stichprobe 30

| Modell | Sichtbarkeit | richtig (von 30) | 95-%-KI | davon Ereignis bestätigt | zufällig richtig | auswertbar | Median je Person | schlechteste Person | nur lite richtig / nur dieses | McNemar p | ms/Bild (Median, p95) | Laden ms |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| MediaPipe lite | mp | **23** | 0,59–0,88 | 23 | 0 | 0,90 | 0,83 | S03 0,33 | 0 / 0 | 1,000 | 34,50, 120,90 | 434.0 |
| MediaPipe lite | schwelle | **25** | 0,66–0,93 | 25 | 0 | 1,00 | 0,83 | S03 0,67 | 0 / 2 | 0,500 | 34,50, 120,90 | 434.0 |
| MediaPipe full | mp | **20** | 0,49–0,81 | 20 | 0 | 0,80 | 0,83 | S03 0,17 | 3 / 0 | 0,250 | 40,90, 127,50 | 307.0 |
| MediaPipe full | schwelle | **23** | 0,59–0,88 | 23 | 0 | 0,97 | 0,83 | S03 0,50 | 2 / 2 | 1,000 | 40,90, 127,50 | 307.0 |
| MoveNet Lightning | schwelle | **21** | 0,52–0,83 | 21 | 0 | 0,90 | 1,00 | S03 0,00 | 4 / 2 | 0,688 | 4,60, 7,80 | 18.0 |
| MoveNet Lightning | skaliert | **21** | 0,52–0,83 | 21 | 0 | 0,90 | 1,00 | S03 0,00 | 4 / 2 | 0,688 | 4,60, 7,80 | 18.0 |
| MoveNet Lightning | roh | **8** | 0,14–0,44 | 8 | 0 | 0,47 | 0,17 | S03 0,00 | 16 / 1 | < 0,001 | 4,60, 7,80 | 18.0 |
| MoveNet Thunder | schwelle | **22** | 0,56–0,86 | 22 | 0 | 0,93 | 0,83 | S03 0,33 | 4 / 3 | 1,000 | 19,10, 25,40 | 53.0 |
| MoveNet Thunder | skaliert | **22** | 0,56–0,86 | 22 | 0 | 0,93 | 0,83 | S03 0,33 | 4 / 3 | 1,000 | 19,10, 25,40 | 53.0 |
| MoveNet Thunder | roh | **13** | 0,27–0,61 | 13 | 0 | 0,60 | 0,50 | S03 0,00 | 11 / 1 | 0,006 | 19,10, 25,40 | 53.0 |
| LiteHRNet-18 ¹ | schwelle | **13** | 0,27–0,61 | 13 | 0 | 0,77 | 0,50 | S03 0,00 | 12 / 2 | 0,013 | 12,70, 15,40 | 43.0 |
| LiteHRNet-18 ¹ | skaliert | **14** | 0,30–0,64 | 14 | 0 | 0,80 | 0,50 | S03 0,00 | 11 / 2 | 0,022 | 12,70, 15,40 | 43.0 |
| LiteHRNet-18 ¹ | roh | **9** | 0,17–0,48 | 9 | 0 | 0,63 | 0,33 | S03 0,00 | 15 / 1 | < 0,001 | 12,70, 15,40 | 43.0 |
| RTMPose-t ¹ | schwelle | **26** | 0,70–0,95 | 26 | 0 | 0,97 | 0,83 | S01 0,83 | 3 / 6 | 0,508 | 20,60, 145,90 | 743.0 |
| RTMPose-t ¹ | skaliert | **27** | 0,74–0,96 | 27 | 0 | 0,97 | 0,83 | S01 0,83 | 2 / 6 | 0,289 | 20,60, 145,90 | 743.0 |
| RTMPose-t ¹ | roh | **20** | 0,49–0,81 | 20 | 0 | 0,77 | 0,83 | S03 0,00 | 3 / 0 | 0,250 | 20,60, 145,90 | 743.0 |
| RTMPose-m ¹ ² | schwelle | **29** | 0,83–0,99 | 29 | 0 | 1,00 | 1,00 | S01 0,83 | 1 / 7 | 0,070 | 226,80, 690,50 | – |
| RTMPose-m ¹ ² | skaliert | **28** | 0,79–0,98 | 28 | 0 | 1,00 | 1,00 | S01 0,67 | 2 / 7 | 0,180 | 226,80, 690,50 | – |
| RTMPose-m ¹ ² | roh | **23** | 0,59–0,88 | 23 | 0 | 0,90 | 1,00 | S03 0,17 | 4 / 4 | 1,000 | 226,80, 690,50 | – |

¹ Gewichte ungeklärt (K2), nur interne Bewertung. ² Punkte aus dem R13-X1-Zwischenspeicher (gleiches Modell, gleicher Weg).
MediaPipe-Zeiten: Browser (WASM, CPU) unter Fremdlast; übrige: nativ (LiteRT/ONNX Runtime, 2 Fäden). Nicht untereinander vergleichbar.

**Vollauf aller 131 Entwicklungsvideos** (wiederverwendete Punkte, gleicher Zählerstand):

| Quelle | Sichtbarkeit | richtig (von 131) | 95-%-KI | auswertbar | je Person S01/S02/S03/S05/S06 | schlechteste |
|---|---|---|---|---|---|---|
| MediaPipe lite (R13-P) | mp | **103** | 0,71–0,85 | 0,93 | 41/44 / 10/11 / 2/16 / 30/30 / 20/30 | S03 0,12 |
| MediaPipe lite (R13-P) | schwelle | **107** | 0,74–0,87 | 0,98 | 41/44 / 10/11 / 6/16 / 30/30 / 20/30 | S03 0,38 |
| RTMPose-m (R13-X1) ¹ | schwelle | **120** | 0,86–0,95 | 1,00 | 40/44 / 11/11 / 16/16 / 29/30 / 24/30 | S06 0,80 |
| RTMPose-m (R13-X1) ¹ | roh | **106** | 0,73–0,87 | 0,91 | 39/44 / 11/11 / 2/16 / 29/30 / 25/30 | S03 0,12 |
| RTMPose-m (R13-X1) ¹ | skaliert | **120** | 0,86–0,95 | 1,00 | 39/44 / 11/11 / 16/16 / 29/30 / 25/30 | S06 0,83 |

Lesart:

- **Konfidenz ist keine MediaPipe-Sichtbarkeit.** Der Zähler verwirft Punkte
  mit einer Sichtbarkeit unter 0,5. Die rohe Konfidenz von MoveNet liegt für
  Knie und Hüfte oft darunter. Die Folge sind «Pose: occluded» und
  Nullzählungen (Lightning roh: 16 von 22 Nullgründen). Deshalb ist «Schwelle
  0,3» die Hauptvariante (vor dem Lauf festgelegt, wie R13-X1). Wie viel diese
  Verarbeitung bei RTMPose ausmacht, untersucht R13.21-C
  (`docs/r13/r13-21-konfidenz.md`); hier wird nur berichtet.
- **Je Person:**
  - S03 ist für MediaPipe lite und MoveNet die schwierige Person (lite 2 von 16 über alle 131; Lightning 0 von 6, Thunder 2 von 6). RTMPose-t (5 von 6) und RTMPose-m (16 von 16 bei R13-X1) zählen S03.
  - Die Ursache wird hier nicht kausal behauptet: Perspektive, Kleidung und Sichtbarkeit sind bei S03 nicht getrennt kontrolliert.
- **Gelenkqualität gegen MediaPipe lite** (normierter Abstand, Rumpflängen, Median der Videomediane):
  - Schulter etwa 0,06, Hüfte etwa 0,10, Knie 0,11–0,14 bei allen Fremdmodellen.
  - Bei der Hüfte ist das zum Teil anatomisch bedingt: COCO setzt den Hüftpunkt anders als MediaPipe (siehe `vergleichsverfahren.md`).
  - Das ist **keine Genauigkeit**, nur Übereinstimmung mit MediaPipe. Genauigkeit gegen Marker kommt aus R13-B2, Datensatz P. Die Ergebnisse dazu lagen zum Stand noch nicht vor; sie werden hier nicht doppelt gerechnet.

### 3.1 Statistik je Ereignis, Person, Ausführung, Perspektive (R13.22 Punkt 5)

- **Ereignis:** Eine richtige Zahl ist nur dann eine erkannte Wiederholung, wenn die gezählte Bewegung die
  echte ist. MyDeadlift hat keine annotierten Zeitpunkte. Als posenunabhängiger Bezug dient deshalb der
  Flusszyklus aus R13-X1: erster bis letzter Umkehrpunkt, nur wenn die drei Flusssignale einig sind und
  genau einen Zyklus finden. Regel, vor der Auswertung festgelegt: Mindestens 50 % der Dauer der gezählten
  Wiederholung liegen im Flusszyklus, sonst «zufällig richtig» (= falsch). Ohne Flussbezug heißt das Video
  «ungeprüft» und wird ausgewiesen.
- **Person:** Median der Personenanteile, schlechteste Person, Spanne und Standardabweichung; je Person
  das Wilson-Intervall (`bericht-detail.json`). 6 Videos je Person tragen keine Personenaussage.
- **Ausführung:** GB richtig, LLK Knie über Zehen, PB runder Rücken (Manifest). LLK ist für alle Modelle
  die schwierigste Gruppe; im Vollauf zählt RTMPose-m mit Schwelle 24 von 34. Das passt zu den
  `hipDominant`-Ablehnungen.
- **Perspektive:** Im Datensatz nicht annotiert. Ausgewiesen ist die vom Zähler geschätzte Ansicht
  (`je_ansicht_geschaetzt`). Sie ist eine KYDON-Größe und keine unabhängige Referenz.
- **Auswertbar:** Anteil der Videos, deren Nullzählung nicht an fehlenden Punkten liegt («Pose: …»).
- **Übung:** nur Kreuzheben (MyDeadlift). Andere Übungen sind mit Posenmodellen nicht auswertbar, solange
  kein Videosatz mit Referenz vorliegt (siehe §4).

## 4. Optischer Fluss mit MediaPipe bzw. MoveNet (P1)

Flusssignale aus R13-X1 (Median dreier Flusssignale,
`_ergebnisse/mydeadlift/optflow/`). Kombinationsregeln, vor der Auswertung
festgelegt:

- **K1 «min»:** Zählung = min(Pose, Fluss). Der Fluss kann nur Überzählungen
  dämpfen.
- **K2 «Ersatz»:** Der Fluss zählt nur, wenn die Pose 0 liefert, weil Punkte
  fehlen («Pose: …» oder «kein Bewegungskandidat»). Eine Ablehnung durch eine
  Regel («Regel: hipDominant» usw.) bleibt bestehen. Der Fluss kann also keine
  Bewegung freigeben, die die Regel als falsche Übung erkennt.

**Echte Aufnahmen (Stichprobe 30):**

| Pose | Pose allein | Fluss allein | K1 min | K2 Ersatz |
|---|---|---|---|---|
| mediapipe-lite | 23/30 | 30/30 | 24/30 | **26/30** |
| rtmpose-m | 29/30 | 30/30 | 29/30 | **29/30** |
| movenet-lightning | 21/30 | 30/30 | 21/30 | **29/30** |
| movenet-thunder | 22/30 | 30/30 | 22/30 | **26/30** |

**Künstlich veränderte Kontrollen** (44 Videos, Veränderungen wie R13-X1;
Erwartung in Klammern):

| Pose | Veränderung (erwartet) | Pose | Fluss | K1 | K2 |
|---|---|---|---|---|---|
| mediapipe-lite | unveraendert (1) | 34/44 | 44/44 | 35/44 | 37/44 |
| mediapipe-lite | eingefroren (0) | 44/44 | 44/44 | 44/44 | 44/44 |
| mediapipe-lite | doppelt (2) | 34/44 | 44/44 | 35/44 | 36/44 |
| mediapipe-lite | zeitlupe (1) | 37/44 | 44/44 | 37/44 | 40/44 |
| mediapipe-lite | rueckwaerts (1) | 34/44 | 44/44 | 34/44 | 35/44 |
| rtmpose-m | unveraendert (1) | 41/44 | 44/44 | 41/44 | 41/44 |
| rtmpose-m | eingefroren (0) | 44/44 | 44/44 | 44/44 | 44/44 |
| rtmpose-m | doppelt (2) | 39/44 | 44/44 | 39/44 | 39/44 |
| rtmpose-m | zeitlupe (1) | 40/44 | 44/44 | 40/44 | 40/44 |
| rtmpose-m | rueckwaerts (1) | 37/44 | 44/44 | 37/44 | 37/44 |
| movenet-lightning | unveraendert (1) | 29/44 | 44/44 | 29/44 | 42/44 |
| movenet-lightning | eingefroren (0) | 44/44 | 44/44 | 44/44 | 44/44 |
| movenet-lightning | doppelt (2) | 27/44 | 44/44 | 27/44 | 36/44 |
| movenet-lightning | zeitlupe (1) | 30/44 | 44/44 | 30/44 | 40/44 |
| movenet-lightning | rueckwaerts (1) | 32/44 | 44/44 | 32/44 | 39/44 |
| movenet-thunder | unveraendert (1) | 31/44 | 44/44 | 31/44 | 38/44 |
| movenet-thunder | eingefroren (0) | 44/44 | 44/44 | 44/44 | 44/44 |
| movenet-thunder | doppelt (2) | 30/44 | 44/44 | 30/44 | 34/44 |
| movenet-thunder | zeitlupe (1) | 31/44 | 44/44 | 31/44 | 39/44 |
| movenet-thunder | rueckwaerts (1) | 32/44 | 44/44 | 32/44 | 38/44 |

Lesart und Grenzen:

- Der Fluss zählt auf allen echten und veränderten MyDeadlift-Fällen richtig.
  Das liegt am Datensatz: Jede Aufnahme enthält genau eine Wiederholung, und
  die Veränderungen (eingefroren, doppelt, Zeitlupe, rückwärts) sind genau die
  Fälle, für die das Flusssignal gebaut ist.
- Über Fehlzählungen bei fremder Bewegung (Kamera einrichten, Gehen,
  Teilwiederholungen) sagt das **nichts**. Gerade dort zählt ein reines
  Bewegungssignal erwartbar zu viel.
- K1 hilft fast nie, weil Posen auf MyDeadlift selten überzählen.
- K2 hebt MediaPipe und MoveNet deutlich, weil viele ihrer Fehler fehlende
  Punkte sind. RTMPose-m bleibt unverändert, weil seine Fehler
  Regelablehnungen sind.
- **Nicht übertragbar, solange kein Negativsatz mit Videos existiert.** Der
  Prüfsatz von R13.20-V (`r13-20-mehrfach.md`) besteht aus Markerprojektionen
  (M, F) und synthetischen Fällen (S). Er hat keine Bilder, auf denen ein
  Posenmodell oder ein Flussverfahren laufen könnte. Für eine belastbare
  Bewertung der Fluss-Hybride braucht es echte Videos mit Mehrfachsätzen und
  Negativbeispielen. Die Aufnahme ist offen (siehe `docs/offen.md`).

## 5. Hybride Architekturen A–F (simuliert aus gespeicherten Punkten)

Simuliert wird mit den gespeicherten Punkten aller Modelle und den gemessenen
Zeiten je Bild (`hybride.py`). Alle Grenzwerte waren vor der Auswertung
festgelegt:

- B: Auslöser Sichtbarkeit 0,7 (Empfindlichkeit 0,5/0,6/0,8/0,9 nur berichtet)
  oder ein Sprung > 0,25 Rumpflängen.
- D: wechseln unter 0,6, zurück über 0,75, 3 Bilder Bestätigung, 30 Bilder
  Mindestdauer, Übergang über 15 Bilder geglättet.
- E: 15/10/5 Bilder je s.

Kosten = Rechenzeit je Bild relativ zu lite. Wärme und Akku werden nur über
die Rechenzeit geschätzt.

| Variante | Architektur | richtig (von 30) | 95-%-KI | nur lite / nur dieses | McNemar p | Rechenzeit ms/Bild | relativ zu lite | Anteil zweites Modell |
|---|---|---|---|---|---|---|---|---|
| B-lite+movenet-thunder | B | 23 | 0,59–0,88 | 1 / 1 | 1,000 | 54.4 | 1,07 | 0,05 |
| B-lite+rtmpose-m | B | 23 | 0,59–0,88 | 1 / 1 | 1,000 | 68.1 | 1,34 | 0,05 |
| C-ergaenzen-lite+movenet-thunder | C | 23 | 0,59–0,88 | 2 / 2 | 1,000 | 73.2 | 1,43 | – |
| C-ergaenzen-lite+rtmpose-m | C | 25 | 0,66–0,93 | 2 / 4 | 0,688 | 326.6 | 6,40 | – |
| C-mittel-lite+movenet-thunder | C | 28 | 0,79–0,98 | 0 / 5 | 0,062 | 73.2 | 1,43 | – |
| C-mittel-lite+rtmpose-m | C | 28 | 0,79–0,98 | 1 / 6 | 0,125 | 326.6 | 6,40 | – |
| D-glatt-lite+movenet-thunder | D | 23 | 0,59–0,88 | 0 / 0 | 1,000 | 53.4 | 1,05 | – |
| D-glatt-lite+rtmpose-m | D | 23 | 0,59–0,88 | 0 / 0 | 1,000 | 53.4 | 1,05 | – |
| D-lite+movenet-thunder | D | 23 | 0,59–0,88 | 0 / 0 | 1,000 | 53.4 | 1,05 | – |
| D-lite+rtmpose-m | D | 23 | 0,59–0,88 | 0 / 0 | 1,000 | 53.4 | 1,05 | – |

Lesart:

- **B** löst nur in 5 % der Bilder aus. Das zweite Modell ändert dabei kaum etwas: 23 von 30, wie lite.
- **D** wechselt mit den festgelegten Grenzen (0,6/0,75) **nie**, weil die lite-Sichtbarkeit auf
  MyDeadlift fast immer darüber liegt. Die Zeile ist damit identisch mit lite und kein Beleg
  für oder gegen das Verfahren.
- **C-mittel** (Mittel beider Modelle je Gelenk) hebt lite auf 28 von 30. Mit Thunder ist das
  bei 1,43-facher Rechenzeit nur ein Hinweis (p = 0,06), nicht nachgewiesen. Es heißt
  zwei Modelle in jedem Bild, also paralleler Dauerbetrieb, und dafür fehlt die Messung am Gerät.
- **E** bei 5 Bildern je s: Der App-Zähler findet dann in keinem Video einen
  Bewegungskandidaten (alle 0). Das ist eine Grenze des Zählers (Mindestanzahl Bilder
  je Phase), keine Eigenschaft der Modelle. 5 Bilder je s scheiden deshalb aus, solange der
  Zähler nicht angepasst ist.

**E – Wahl nach Geräteleistung** (Gerät = Prüfrechnerzeit × Faktor, Schätzung):

| Geräteklasse | beste zulässige Wahl (kommerziell ja) | beste insgesamt |
|---|---|---|
| schnell (Faktor 0,5) | mediapipe-lite @ 30/s (0,77, 25.5 ms) | rtmpose-t-halpe26 @ 30/s (0,87, 17.1 ms) |
| wie Prüfrechner (1) | mediapipe-lite @ 15/s (0,77, 51.0 ms) | rtmpose-t-halpe26 @ 15/s (0,77, 34.1 ms) |
| langsam (2) | movenet-lightning @ 30/s (0,70, 9.8 ms) | rtmpose-t-halpe26 @ 10/s (0,80, 68.2 ms) |
| sehr langsam (4) | movenet-lightning @ 30/s (0,70, 19.6 ms) | movenet-lightning @ 30/s (0,70, 19.6 ms) |

Gerät = Prüfrechnerzeit × Faktor; reine Rechenzeit der Erkennung, ohne Kamera, Dekodierung und App; Schätzung, keine Messung am Gerät

**F – genauere Auswertung nach dem Satz** (live lite, danach ein genaueres
Modell über denselben Satz):

| Kombination | n | live richtig | danach richtig | Anzeige geändert | Rechenzeit s je Satz (Median) | s je Minute Satz |
|---|---|---|---|---|---|---|
| lite live → mediapipe-full danach | 30 | 23 | 20 | 4 | 5.1 | 96.0 |
| lite live → rtmpose-m-halpe26 danach | 30 | 23 | 29 | 8 | 26.0 | 489.0 |
| lite live → movenet-thunder danach | 30 | 23 | 22 | 7 | 1.9 | 36.0 |

Datenschutz bei F:

- F braucht die Bilder des Satzes bis zum Satzende. Bei 30 Bildern je s und
  480×848 (I420) sind das rund 1,1 GB je Minute. Nur ein Ausschnitt um die
  Person bei 10 Bildern je s (256×256 RGB) braucht rund 118 MB je Minute.
- Zulässig wäre das nur rein im Arbeitsspeicher: kein Schreiben auf Speicher
  oder IndexedDB, verwerfen nach der Auswertung oder beim Verlassen der
  Ansicht, kein Netz. Ganze Videos werden nicht gespeichert.
- Auch ein flüchtiger Puffer ist eine neue Verarbeitung von Bilddaten. Ob das
  zulässig ist, entscheidet der Betreiber (Datenschutz), nicht dieses Paket.
- Bei langen Sätzen gibt es zusätzlich ein Speicherrisiko auf Telefonen (Ziel:
  «keine unkontrollierte Speicherzunahme»).

## 6. Austauschbare Modellschnittstelle (P1) und Modelladapter im Produktcode (R13.22)

**Produktseite, vorbereitet und nicht verdrahtet:** `src/lib/poseAdapter.ts` enthält:

- den Vertrag `PoseModelAdapter`
- die Konfidenzabbildung `konfidenzZuSichtbarkeit` (`mediapipe` | `skaliert` | `schwelle`, Grenze 0,3)
- die Zuordnung COCO-17/Halpe-26 → 33 Plätze

Kein Bildschirm und kein Zähler importiert die Datei; ein Prüffall wacht darüber. Der Bau enthält sie
deshalb nicht, und das Verhalten der App ist unverändert. Prüffälle `tests/poseAdapter.spec.ts`. Ein
Gleichheitsprüffall in `modelle.test.mjs` vergleicht Zuordnung und Grenze mit dem Prüfstand. Damit liegt
die Umrechnung dort, wo R13.21-C sie verlangt: im Adapter, nicht in den Schwellen von `src/domain`.

Über ein zweites Modell entscheidet der Betreiber. LiteHRNet und RTMPose kommen ausdrücklich nicht ins
Produkt.

**Prüfstand:**

- `schnittstelle.mjs` ist die **eine** Stelle, an der eine Modellausgabe zu
  App-Punkten wird: 33 × [x, y, z, Sichtbarkeit, Anwesenheit]. Es gibt einen
  Adapter je Ausgabeform:
  - `mp33`: MediaPipe Tasks
  - `movenet`: 17 × (y, x, Wert) im quadratischen Ausschnitt
  - `topdown17`: LiteHRNet, Pixel im Bild
  - `rtmpose`: Halpe26, Pixel
- Dazu kommt `sichtbarkeit(punkte, 'mp' | 'roh' | 'schwelle')`. Zähler,
  Hybride und Bericht bleiben bei einem neuen Modell unverändert. Es braucht
  nur einen Katalogeintrag (Rechte, Dateien, Prüfsumme) und einen Adapter.
- Prüffälle:
  - Jedes ausgeführte Modell hat genau einen Adapter.
  - Kein Adapter zeigt auf ein nur dokumentiertes Modell.
  - Das Schema im Adapter stimmt mit dem Katalog überein.
  - Die JS-Zuordnung ist Punkt für Punkt gleich `altpose/punktzuordnung.py`.
- `zaehlen.mjs` nutzt dieselbe Sichtbarkeitsfunktion.
- Die App importiert nichts aus `tools/`; ein Prüffall prüft das.

## 7. Gerätemessung im Browser (P1, Pixel über Weg A)

`npm run motion:modelle:geraet` startet die Messseite
(`tools/motion-validation/modelle/geraet/`). Sie läuft auf `127.0.0.1:4173`,
also auf demselben Port wie Weg A; die App-Vorschau darf dabei nicht laufen.

Am Pixel:

1. `adb reverse tcp:4173 tcp:4173`
2. In Chrome `http://localhost:4173/?delegate=beide&quelle=kamera` öffnen.
   `localhost` ist ein sicherer Kontext, die Kamera ist also erlaubt.

Je Modell und Rechenweg (GPU/WebGL oder CPU/WASM) misst die Seite:

- Ladezeit
- Zeit je Erkennung (Median, p95)
- erreichte und mögliche Bildrate, auch bei fester Zielrate 30/20/15
- Anteil der Bilder mit Person
- Drift vom ersten zum letzten Zehntel (Hinweis auf Drosselung durch Wärme)
- Heap-Verlauf in MB je Minute (Chrome)

Das Ergebnis ist JSON mit `art: verfahrensvergleich`. Es geht nur als
Messwert an den Prüfstand (`/__ergebnis` → `r13-20h/geraet/`). Bilder
verlassen das Telefon nicht.

Selbsttest hier (Chromium ohne Grafikkarte, künstliche Figur, 40 Bilder):

- Der Ablauf funktioniert für alle drei MediaPipe-Modelle auf CPU und GPU.
- Die Zahlen sind wertlos: Die künstliche Figur wird nicht als Person erkannt
  (Anteil Person ≈ 0), und die «GPU» ist hier Software.
- Echte Werte gibt es nur mit der Kamera am Telefon.

Nicht ausführbar, aber vorbereitet:

- MoveNet über TF.js (`@tensorflow/tfjs`, `@tensorflow-models/pose-detection`)
- LiteHRNet und RTMPose über ONNX Runtime Web (`onnxruntime-web`)

Diese Pakete liegen nicht im Projekt. Neue Bibliotheken nur nach Rückfrage.
Die Seite zeigt sie als «vorbereitet» mit Grund an.

## 8. Lenovo (ThinkPad P15 Gen 2, WSL2)

```bash
scripts/r13/modelle-setup-wsl2.sh --dry-run          # zeigt alles, lädt nichts
scripts/r13/modelle-setup-wsl2.sh [--gpu auto|ja|nein] [--mit-gross]
scripts/r13/modelle-lauf.sh --dry-run                 # Plan des Vollaufs (alle 131)
scripts/r13/modelle-lauf.sh [--modelle movenet-thunder,litehrnet-18-coco] [--mp lite,heavy]
```

- GPU-Erkennung über `lib-umgebung.sh`. Bei NVIDIA ersetzt
  `onnxruntime-gpu==1.32.0` das CPU-Paket (RTMPose `--cuda`); MoveNet und
  LiteHRNet bleiben auf der CPU.
- Gewichte nur aus dem Katalog bzw. aus `altpose/gewichte.json`. Vor jedem
  Abruf wird die Größe geprüft (höchstens 120 MB). Danach wird die SHA-256
  geprüft; bei falscher Summe wird die Datei gelöscht.
- Die Skripte sind wiederholbar (Stempel, vorhandene Dateien werden geprüft
  und nicht neu geladen).
- Jede Erkennung läuft unter derselben Rechensperre. Der Vollauf rechnet
  Hybride, Kontrollen, Zählung und Bericht danach in einem Zug.
- Hier wurden nur Syntax und Trockenlauf geprüft (Prüffall, temporäres
  `KYDON_DATEN`, nichts angelegt).

## 9. Empfehlung (Prüfstand, keine Produktentscheidung)

Alles hier ist Prüfstand. Daraus folgt keine Produktentscheidung; die Rechte- und
Betreiberfragen in §10 bleiben offen.

1. **MediaPipe lite bleibt das Live-Modell.** Kein geprüftes Modell mit geklärten Rechten
   zählt nachweisbar besser:
   - MoveNet Lightning: 21 von 30, Thunder: 22 von 30.
   - MediaPipe full: 20 von 30.
   - Gepaart gegen lite gibt es keinen nachweisbaren Unterschied.
2. **Die Sichtbarkeit binär an 0,3** (R13.21-C) ist die günstigste Verbesserung, ohne das Modell
   zu wechseln. Gemessen: lite 103 → 107 von 131, S03 2 → 6 von 16. Ob sie ins Produkt geht,
   entscheidet R13.21-C oder R13.20-K zusammen mit dem Zählerstand von R13.22-S/T.
3. **Kein paralleler Dauerbetrieb (B, C, D) als Empfehlung.**
   - C-mittel ist der einzige Hinweis auf einen Gewinn (28 von 30), aber nicht signifikant.
   - Er kostet mindestens 1,4-fache Rechenzeit.
   - Er ist nur mit Messung am Pixel (§7) und mit einem größeren Satz weiter verfolgbar.
4. **RTMPose und LiteHRNet nicht ins Produkt.**
   - RTMPose zählt am besten: m 120 von 131.
   - Die Rechte sind aber ungeklärt (K2, MPII, Human-Art).
   - LiteHRNet zählt in dieser Kette zudem deutlich schlechter.
5. **Optischer Fluss nur als Hinweisgeber.** K2 («Fluss ersetzt nur bei fehlenden Punkten»)
   hebt lite und MoveNet auf MyDeadlift. Ohne Mehrfach- und Negativvideos ist das aber nicht
   prüfbar, denn der Fluss zählt hier jedes Video als 1.
6. **F (genauere Auswertung nach dem Satz)** ist technisch der stärkste Weg (lite → RTMPose-m 23 → 29).
   - Er hängt aber an K2.
   - Er hängt an einer Datenschutzbewertung des Bildpuffers.
   - Mit einem rechtlich freien Modell bringt er nichts: Thunder 22, full 20.
7. **Für einen späteren Modellwechsel ist der Produktadapter vorbereitet** (`src/lib/poseAdapter.ts`).
   - Er ist nicht verdrahtet.
   - Als Abbildung gilt `skaliert` (reihenfolgeerhaltend, Grenze 0,3).
   - Ein Wechsel braucht trotzdem eine Bibliotheksfreigabe (TF.js oder LiteRT-Web) und eine Messung am Pixel.
8. **Nächste Messungen:**
   - Pixel über Weg A (§7).
   - heavy und Vollauf über 131 Videos auf dem Lenovo (§8).
   - Ein Video-Satz mit Mehrfach- und Negativbeispielen.


## 10. Offene Rechte- und Betreiberfragen

- **K2:** RTMPose-, RTMO- und LiteHRNet-Gewichte haben keine Gewichtslizenz.
  - Bei RTMPose kommen MPII (wörtlich nicht kommerziell) und der Detektor
    Human-Art (nicht kommerziell) hinzu.
  - Ohne Klärung darf keines davon ins Produkt; alle Zahlen gelten nur intern.
- **Neue Abhängigkeit:** MoveNet im Produkt bräuchte TF.js oder LiteRT-Web
  (Bibliotheksfreigabe), dazu eine Messung am Pixel (§7).
- **MediaPipe heavy im Produkt** wären 30,7 MB zusätzlicher Download. Das ist
  eine Betreiberentscheidung (Speicher, Netz, Akku).
- **F (Puffer nach dem Satz):** Die Datenschutzbewertung eines flüchtigen
  Bildpuffers ist offen (§5).
- **ViTPose+, kommerzielle SDKs:** R13.21-R, `r13-21-sdks.md`. Hier wurde
  nichts ausgeführt.
- **Negativ- und Mehrfachsatz mit Videos** fehlt. Ohne ihn sind Fluss-Hybride
  und Fehlzählungen der Modelle nicht bewertbar.

## Ergebnisbericht (Nachlauf, Stand 2026-12-20)

**Status: teilweise abgeschlossen.** Auf den Entwicklungsvideos (MyDeadlift, nur Gruppe «entwicklung») sind alle
Modelle mit zulässiger Ausführung auf der Stichprobe von 30 Videos gelaufen. Der Vollauf über 131 Videos fehlt
für alle Modelle außer MediaPipe lite und RTMPose-m (dort wiederverwendet aus R13-P bzw. R13-X1). Nicht
ausgeführt sind die nur dokumentierten Modelle (§2). Die Testgruppen S04/S07 (MyDeadlift), M, F und N/P wurden
nicht gelesen.

**Diese Sitzung neu gelaufen** (Entwicklungsgruppe, Stichprobe 30, jeweils unter `flock _rechenlauf.lock`):

- MediaPipe Pose heavy (Browser, CPU, Auflösung 480): Punkte für 30 Videos, Ausgabe `r13-20h/punkte/mediapipe-heavy/`.
- RTMPose-s Halpe26 (ONNX Runtime, YOLOX-tiny-humanart als Detektor): Punkte für 30 Videos, Ausgabe `r13-20h/punkte/rtmpose-s-halpe26/`.
- Zählung aller Punktfolgen durch den App-Zähler (`zaehlen.mjs`): Zählcode `algo 1.3.0`, codeHash `4e5e00df…`. Alle
  Zählungen in `r13-20h/zaehlung/` tragen jetzt diesen Hash. Die Trefferzahl je Modell wird aus der Regel `deadlift`
  gelesen (Anzahl Wiederholungen = 1 gilt als richtig).

**Ergebnisbericht je Modell** (richtig von 30; Hauptvariante «Schwelle 0,3», Varianten in Klammern):

| Modell | Status | Datensatz | Videos | richtig (Stichprobe) | Vollauf 131 | Lauf in dieser Sitzung | Anmerkung |
|---|---|---|---|---|---|---|---|
| MediaPipe lite | ausgeführt, Produkt | MyDeadlift entwicklung | 30 (131) | **25** (mp: 23) | 107 (R13-P) | nein, wiederverwendet | bitgleich zu R13-P |
| MediaPipe full | ausgeführt, Produkt (Laufanalyse) | MyDeadlift entwicklung | 30 | **23** (mp: 20) | offen | nein | – |
| MediaPipe heavy | ausgeführt, nur Prüfstand | MyDeadlift entwicklung | 30 | **23** (mp: 18) | offen | **ja** | erstmals gemessen |
| MoveNet Lightning | ausgeführt, nur Prüfstand | MyDeadlift entwicklung | 30 | **20** (roh 8, skaliert 20) | offen | nein | Bericht vorher 21, siehe Abweichung |
| MoveNet Thunder | ausgeführt, nur Prüfstand | MyDeadlift entwicklung | 30 | **21** (roh 13, skaliert 21) | offen | nein | Bericht vorher 22, siehe Abweichung |
| RTMPose-s Halpe26 | ausgeführt, nur intern (K2) | MyDeadlift entwicklung | 30 | **26** (roh 20, skaliert 25) | offen | **ja** | erstmals gemessen |
| RTMPose-t Halpe26 | ausgeführt, nur intern (K2) | MyDeadlift entwicklung | 30 | **26** (roh 20, skaliert 27) | offen | nein | – |
| RTMPose-m Halpe26 | ausgeführt, nur intern (K2) | MyDeadlift entwicklung | 30 (131) | **29** Stichprobe; 120 bei 131 (R13-X1) | 120 (R13-X1) | nein | Bericht vorher 29 |
| LiteHRNet-18 COCO | ausgeführt, nur intern (K2) | MyDeadlift entwicklung | 30 | **13** (skaliert 14) | offen | nein | – |
| ViTPose+ S | **nicht ausgeführt** | – | 0 | – | – | nein | R13.21-R: nicht ausführen; Gewichte nicht geladen |
| RTMPose-l, RTMO-s, YOLO-Pose, YOLO-NAS-Pose, Sapiens, OpenPose, DWPose/RTMW, PoseNet | **nur dokumentiert, theoretisch** | – | 0 | – | – | nein | keine Messung, nur Katalogbewertung |
| Hybride A–F | **simuliert** aus gespeicherten Punkten (§5) | MyDeadlift entwicklung | 30 | siehe §5 | – | nein | keine neue Modellausführung |
| Optischer Fluss (K1/K2) | ausgewertet (§4) | MyDeadlift entwicklung | 30 + 44 Kontrollen | siehe §4 | – | nein | – |

**Abweichung MoveNet (offen).** Die Zählung über den Code 1.3.0 ergibt für MoveNet Thunder 21 (vorher berichtet 22)
und für Lightning 20 (vorher 21). Die Werte von MediaPipe lite, full, RTMPose-t und LiteHRNet bleiben gleich. Die
Ursache ist nicht geklärt; der Bericht in §3 ist nicht geändert. Der Unterschied liegt bei einem Video je Modell.
Vor einer Aussage über MoveNet ist zu prüfen, welche Codestände die alten Zählungen hatten.

**Nicht erreichte Läufe und Gründe:**

- **Vollauf 131 Videos** für MediaPipe full und heavy, MoveNet Thunder und Lightning, RTMPose-s und -t sowie LiteHRNet:
  nicht begonnen. Priorität lag auf den Stichproben; ein Vollauf je Modell braucht etwa eine Stunde Rechenzeit
  unter der geteilten Rechensperre.
- **ViTPose+ S:** nicht ausgeführt. Der Katalog und die Entscheidung R13.21-R sagen «nicht ausführen»
  (Vortraining aus CC-BY-NC-Daten). Die Vorgabe «nur als Benchmark» ist damit nicht umgesetzt. Das ist eine offene
  Entscheidung für den Betreiber, keine technische Grenze.
- **Gewichte** der übrigen dokumentierten Modelle (RTMPose-l, RTMO-s, YOLO-Pose, YOLO-NAS, Sapiens, OpenPose,
  DWPose/RTMW, PoseNet) sind nicht geladen.

**Heruntergeladene Gewichte (SHA-256 geprüft gegen den Katalog):**

| Datei | Lizenz (Katalog) | SHA-256 (Anfang) | Status |
|---|---|---|---|
| pose_landmarker_lite.task | Apache-2.0 | 59929e1d… | Produkt (public/models) |
| pose_landmarker_full.task | Apache-2.0 | 4eaa5eb7… | Produkt (public/models) |
| pose_landmarker_heavy.task | Apache-2.0 | 64437af8… | nur Prüfstand |
| movenet_lightning_f16.tflite | Apache-2.0 | 0fac2226… | nur Prüfstand |
| movenet_thunder_f16.tflite | Apache-2.0 | 41641538… | nur Prüfstand |
| litehrnet.tflite | ungeklärt | 05eb7e93… | nur intern (K2) |
| rtmpose-t/s/m Halpe26 end2end.onnx | ungeklärt | 7d0075fb… / 85c5d669… / 26f3a19e… | nur intern (K2) |
| yolox_tiny humanart end2end.onnx | nicht kommerziell | ceb11c07… | nur intern (K2) |

Nicht heruntergeladen: ViTPose+ und die übrigen Modelle aus §2. Die Gewichte liegen unter
`$KYDON_DATEN/_modelle/`, nicht im Repository.

**Hinweis Testsperre.** Die heavy- und RTMPose-s-Läufe sind vor dem Zusammenführen der zentralen Testsperre
gelaufen, auf der Entwicklungsgruppe (Gruppenprüfung in `gemeinsam.py`). Die Zählung danach las nur Punktfolgen.
Künftige Läufe über `laufzeit.mjs` gehen über das Gate in `lib/testsperre.mjs`.

**Offene Punkte:** Vollauf 131 für die oben genannten Modelle; Klärung der MoveNet-Abweichung; Entscheidung zu
ViTPose+ (Benchmark trotz R13.21-R?); Lizenzklärung RTMPose und LiteHRNet vor jeder Produktnutzung.
