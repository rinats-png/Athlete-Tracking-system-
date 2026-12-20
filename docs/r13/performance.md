# R13 – Rechenzeit und Speicher (Teil 1: Benchmark-Laufzeit)

Gemessen in der Benchmark-Laufzeit (`tools/motion-validation/inference`, siehe `datenpipeline.md`):
headless Chromium und echter App-Code. Die Werte gelten für den **Prüfrechner**, nicht für Geräte der Nutzer.

## Prüfrechner

Container mit 4 Kernen (Xeon 2,3 GHz), 16 GB, Chromium 158, Node 22. Der Rechner wird von mehreren Agenten
geteilt. Die Last lag zeitweise über 40, deshalb sind die Werte **obere Schranken**. Nach einem Neustart des
Rechners lief ein Teil des Laufs bei geringer Last; beide Teile sind getrennt ausgewiesen.

## MyDeadlift, 131 Videos, 14 128 Bilder (Modell lite, CPU-Delegat, Analyse 640×480)

| | geringe Last (46 Videos) | hohe Last (85 Videos) |
|---|---|---|
| Erkennung je Bild, Median der Videomediane | **72,5 ms** | 135,2 ms |
| Erkennung je Bild, kleinster Videomedian | 41,7 ms | 68,4 ms |
| Gesamt je Bild (Suchen, Dekodieren, Erkennen, Zählen) | 250 ms | 512 ms |
| Gesamt je Video (Median, ~3,4 s Video) | 21 s | 50 s |

- Modell laden: Median 1,1 s je Video (frischer Detektor je Video, wie bei jedem Kamerastart der App).
- Speicher der Seite (JS-Heap): Median 27,8 MB, höchstens 62,2 MB. Alle 25 Videos lädt die Seite neu.
- Gesamtlauf: 131 Videos in etwa 97 min Rechenzeit (verteilt auf mehrere Läufe).
- Neu auswerten aus gespeicherten Punkten (ohne Erkennung, nur App-Zähler): 131 Videos in 76 s.

Der Großteil der Gesamtzeit entfällt auf das bildgenaue Suchen im Video (`currentTime` und
`requestVideoFrameCallback` je Bild). Die App rechnet live ohne dieses Suchen. Eine Echtzeitaussage folgt
daraus nicht.

## Delegat: CPU statt «auto»

Die App fordert `auto` an (GPU, wenn verfügbar). Im headless Chromium ohne GPU läuft die GPU-Variante auf
SwiftShader und war am synthetischen Video etwa 4,5× langsamer (257,8 ms gegenüber 57,5 ms je Bild). Ihre
Ergebnisse sind außerdem nicht bitgleich wiederholbar. Der Benchmark nutzt deshalb den CPU-Delegaten. Die
Ergebnisse sind bitgleich wiederholbar (Prüffall `tests/motionValidation/realerAblauf.spec.ts`). Auf Geräten
mit GPU können die Punkte geringfügig abweichen.

## Leistungsstufen (vorbereitet, noch nicht ausgewertet)

`laufzeit.mjs` kann Bildrate begrenzen (`--fps`), Bilder zufällig auslassen (`--auslassen`, `--seed`), eine
Geräte-Rechenzeit simulieren (`--geraet-ms`) und die CPU per CDP drosseln (`--drosselung`). Die Läufe je
Stufe und ihr Einfluss auf die Zählung stehen für Teil 2 (R13-S) aus.
