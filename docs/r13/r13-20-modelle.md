# R13.20-H · Modellvergleich, Rechte und hybride Architekturen

Stand 2026-12-20. Paket R13.20-H (Auftrag `auftrag-r13-20.md` Punkte 5, 6, 12;
Ergänzung R13.21: P0 MoveNet, P1 Fluss-Hybride, P1 austauschbare Schnittstelle
und Gerätemessung). Code: `tools/motion-validation/modelle/`. Aufruf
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
- **LiteHRNet-18 (COCO)** wurde nach der Freigabe durch R13.21-R ausgeführt, unter K2-Vorbehalt und nur zur internen Bewertung. Ergebnis siehe §3; das Ergebnis ist dort als «Gewichte ungeklärt» gekennzeichnet.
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
| MediaPipe Pose heavy | **ausgeführt**, nur Prüfstand (nie in `public/`) | Apache-2.0 | Apache-2.0 (Karte nennt heavy) | wie lite | ja | 30,7 |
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

⟨TABELLE_A⟩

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

⟨TABELLE_FLUSS_REAL⟩

**Künstlich veränderte Kontrollen** (44 Videos, Veränderungen wie R13-X1;
Erwartung in Klammern):

⟨TABELLE_FLUSS_KONTROLLE⟩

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

⟨TABELLE_HYBRIDE⟩

**E – Wahl nach Geräteleistung** (Gerät = Prüfrechnerzeit × Faktor, Schätzung):

⟨TABELLE_E⟩

**F – genauere Auswertung nach dem Satz** (live lite, danach ein genaueres
Modell über denselben Satz):

⟨TABELLE_F⟩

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

## 6. Austauschbare Modellschnittstelle (P1)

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

⟨EMPFEHLUNG⟩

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
