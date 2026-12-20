# Echtgeräte-Prüfmodus (R12.17)

Stand: R12, Teil A. Gehört zu `src/features/pruefmodus/`, `src/lib/camera/`
(Telemetrie, Gerätedaten, Exportformat, Ablage). Ergänzt den Prüfplan
[docs/r11/echtgeraete-pruefplan.md](../r11/echtgeraete-pruefplan.md): dort
stehen die Prüffälle (K-1 … K-11), hier das Werkzeug, mit dem die
Kamerafälle auf dem Telefon gemessen und als Datei zurückgegeben werden.

## 1. Wozu

Die Kamerazählung ist bisher nur synthetisch geprüft (Entwicklungsstufe 3:
Bewegungsfolgen und gefälschte Kamera in Playwright). Ob sie auf einem echten
Telefon mit echten Bewegungen richtig zählt, weiß niemand. Der Prüfmodus
schließt diese Lücke:

1. Übung wählen, die vorgegebene Zahl an Wiederholungen ausführen.
2. Danach eintragen, wie viele es **wirklich** waren (Referenz: von Hand gezählt).
3. Die App legt Kamerazahl, Referenz, Fehlzählung und die technischen
   Messdaten des Durchgangs ab (Bildrate, Rechenzeit, Spurverluste …).
4. Nach mehreren Durchgängen alles als **JSON** und **CSV** exportieren und an
   die Entwicklung geben. Die Dateien lassen sich ohne Umbau in den
   Validierungsrahmen (R12.3) übernehmen (§7).

Damit wird aus «auf dem Gerät ausprobiert» eine zählbare Messung, und jede
Fehlzählung lässt sich einer Übung, einem Gerät und einer Bedingung zuordnen.

**Stufe nach dem Modell der Bewegungsanalyse:** Das Werkzeug selbst ist
synthetisch geprüft (Stufe 3, Prüffälle in §9). Die eigentlichen Ergebnisse —
Stufe 4 «reale Aufnahmen» bzw. Stufe 6 «Echtgerät» für die Zählung — entstehen
erst, wenn auf dem Telefon gemessen wurde.

## 2. Zugang

- **Profil → ganz unten «Echtgeräte-Prüfmodus (Entwicklung)»**, oder direkt
  die Adresse `/profil/pruefmodus`.
- Nicht in der Hauptnavigation, keine Werbung in der App: Es ist ein Werkzeug
  für Entwicklung und Abnahme. Es ändert nichts an Training, Tests oder Daten
  des Kontos.

## 3. Voraussetzung: die App auf dem Telefon öffnen

Kamera gibt es im Browser nur in einem **sicheren Kontext** (HTTPS oder
`localhost`). Eine im Heimnetz geöffnete Adresse wie `http://192.168.…:4173`
reicht **nicht** — der Browser verweigert die Kamera ohne Rückfrage.

Ein Prüf- oder Vorschaudeployment ist **nicht freigegeben** und wurde in R12
nicht eingerichtet. Ohne ein solches gibt es nur diese Wege:

| Weg | Android (Pixel, Chrome) | iOS (Safari) | Was nötig ist |
|---|---|---|---|
| **A. Kabel und Portweiterleitung** (empfohlen, rein lokal) | ja | nein | Rechner mit dem Projekt, USB-Kabel, USB-Debugging am Telefon |
| **B. HTTPS-Tunnel zum eigenen Rechner** | ja | ja | ein Tunneldienst nach eigener Wahl — das ist ein externer Dienst, also Betreiberentscheidung; nicht von der Entwicklung eingerichtet |
| **C. Später freigegebene Vorschau** | ja | ja | Freigabe eines Prüfdeployments durch den Betreiber |

Für iOS gibt es ohne B oder C keinen Weg: Safari kennt keine
Portweiterleitung auf `localhost`.

### Weg A Schritt für Schritt (Android)

**Seit R12.19d mit einem Startbefehl** (Windows 11 + WSL2):
`scripts/pixel/start-pixel-test.sh` — baut, startet den Server, richtet über
`scripts/pixel/start-pixel-test.ps1` adb und `adb reverse` ein und öffnet
`chrome://inspect`. Ausführliche Anleitung mit Fehlerbehebung:
**[pixel-test-anleitung.md](pixel-test-anleitung.md)**. Der Handweg unten
gilt weiter.

Auf dem Rechner, im Projekt (Zweig `kydon-redesign` bzw. dem Prüfzweig):

```bash
scripts/pruefbau.sh /tmp/kydon-geraet          # Vorschaubau mit den Prüfschaltern
npx vite preview --outDir /tmp/kydon-geraet --port 4173 --strictPort
```

Am Telefon:

1. Einstellungen → Über das Telefon → sieben Mal auf «Build-Nummer» tippen
   (Entwickleroptionen an).
2. Einstellungen → System → Entwickleroptionen → «USB-Debugging» an.
3. Telefon per USB anschließen, die Rückfrage «USB-Debugging zulassen?»
   bestätigen.

Am Rechner in Chrome:

4. `chrome://inspect/#devices` öffnen → «Port forwarding…» → Port `4173`,
   Ziel `localhost:4173` → «Enable port forwarding» anhaken → Fertig.

Am Telefon in Chrome:

5. `http://localhost:4173` öffnen. Das ist ein sicherer Kontext, die Kamera
   geht. Das Kabel muss während der Durchgänge stecken bleiben.

Danach anmelden (am besten mit einem **Testkonto**; den Abgleich kann man im
Profil abschalten — die Prüfmodusdaten werden ohnehin nie abgeglichen, §8).

## 4. Ein Durchgang auf dem Telefon

Die gleichen Schritte stehen in der App im Abschnitt «So läuft ein
Durchgang», je nach Gerät für Android oder iOS.

**Einmal vorweg je Gerät (R12.5):**

- **Kameraleistung** «Messen (etwa 20 s)»: ganz ins Bild stellen und
  ruhig stehen. Gemessen werden lite/full × GPU/CPU und für die beste Wahl
  zusätzlich 1280 × 720 (§5a). «Übernehmen» stellt die Kamerazählung auf
  diesem Browser darauf ein, «Zurücksetzen» geht auf den Standard zurück.
- **Ruhemessung** «Ruhemessung starten (10 s)»: 10 s still stehen, Licht und
  Abstand vorher eintragen (§5b). Am besten je Licht (normal, dunkel,
  Gegenlicht) und bei zwei Abständen (z. B. 2 m und 4 m) einmal.

1. **Aufstellen:** Telefon hochkant auf ein Stativ, etwa auf Hüfthöhe,
   2–3 m entfernt; der ganze Körper muss im Bild sein. (Das ist die
   Aufstellanweisung der Kamerazählung, kein Grenzwert.)
2. **«Durchgang starten»** → Übung wählen.
3. **Vorbereitung ausfüllen:** vorgegebene Wiederholungen (Vorgabe 10),
   Licht (normal / dunkel / Gegenlicht), Abstand in Metern
   (geschätzt reicht), Notiz (z. B. «Socken auf Parkett», «zweite Person im
   Bild»). Optional «Rohdaten mitschneiden» (§6).
4. **«Kamera öffnen»** → beim ersten Mal den Kamerazugriff erlauben.
   - Android abgelehnt: Schloss-Symbol links in der Adressleiste →
     Berechtigungen → Kamera → Zulassen, dann neu öffnen.
   - iOS abgelehnt: «Aa» in der Adressleiste → Website-Einstellungen →
     Kamera → Erlauben (oder Einstellungen → Apps → Safari → Kamera).
5. Warten, bis die Aufstellhilfe alle Haken grün zeigt; dann **genau** die
   vorgegebene Zahl ausführen und «Satz fertig» tippen.
   **−1/+1 nicht benutzen** — die Abweichung ist das Messergebnis. (Falls doch
   getippt: Die App hält Kamerazahl und angezeigte Zahl getrennt fest.)
   Ist die Technik-Rückmeldung (R12.8) mit Zusammenfassung eingeschaltet
   (Vorgabe), erscheint danach erst die Satzzusammenfassung; sie mit dem
   Knopf unten übernehmen. Wird sie geschlossen, gilt der Durchgang als
   abgebrochen («in der Satzzusammenfassung»); die Kamerazahl ist trotzdem
   erfasst.
6. **Bestätigen:** eintragen, wie viele es wirklich waren → «Durchgang
   speichern». Die technischen Messdaten stehen beim Durchgang zum
   Aufklappen.
7. Wird die Kamera ohne «Satz fertig» geschlossen, speichert die App den
   Durchgang als **abgebrochen** mit der Stelle des Abbruchs (Laden,
   verweigert, nicht unterstützt, Aufstellhilfe, Zählen, Kamera weg) — auch
   das ist ein Messergebnis.
8. Nach mehreren Durchgängen **exportieren**:
   - Android: «JSON exportieren» und «CSV exportieren» (landen unter
     «Downloads») oder «Teilen».
   - iOS: «Teilen» → «In Dateien sichern», oder «JSON/CSV exportieren».

### Vorschlag für eine erste Messreihe

Ohne Anspruch auf Vollständigkeit, damit die erste Rückgabe aussagekräftig
ist: je gezählter Übung drei Durchgänge à 10 Wiederholungen bei normalem
Licht, dazu je ein Durchgang dunkel und mit Gegenlicht (Fenster hinter der
Person), und je ein Durchgang mit absichtlich halben/unsauberen
Wiederholungen (in der Notiz vermerken, wie viele davon «gezählt werden
sollten»). Bei Übungen, für die die Aufstellhilfe eine Seitenansicht
verlangt, die Seitenansicht verwenden. Die Prüffälle K-1 … K-11 in
`docs/r11/echtgeraete-pruefplan.md` gehen weiter; der Prüfmodus liefert für
sie die Messwerte.

## 5. Was gemessen wird

Alles wird **während** des Durchgangs aus der Erkennungsschleife abgeleitet
(`src/lib/camera/telemetry.ts`); gespeichert werden nur Zusammenfassungen.

| Größe | Bedeutung |
|---|---|
| Gerät, System, Browser | `navigator.userAgentData` (Hochentropiewerte: Modell, Systemfassung, vollständige Browserfassung) mit Rückfall auf die Kennung. Chrome kürzt die Kennung («Android 10; K») — ohne `userAgentData` bleiben Modell und Fassung leer statt falsch. iPadOS meldet sich als Mac und wird über die Berührungspunkte erkannt. Dazu Kerne, Speicher (gerundet, vom Browser gedeckelt), Grafikchip (WebGL), installiert/Browser, sicherer Kontext, verfügbare Schnittstellen. |
| Kamera | Bezeichnung, Front/Rück, eingestellte Auflösung und Bildrate (`getSettings`), Fähigkeiten (`getCapabilities`: Auflösung, Bildrate, Zoom, Richtungen). **Keine** Geräte- oder Gruppenkennung. |
| Kamera-Bildrate gemessen | aus den vom Browser gemeldeten dargestellten Bildern (`requestVideoFrameCallback`, `presentedFrames`) je Sekunde |
| Erkennungsrate | tatsächlich verarbeitete Bilder je Sekunde |
| Verworfene Bilder | dargestellte Bilder, die nicht verarbeitet wurden (Anzahl und Anteil) |
| Rechenzeit je Bild | Dauer des Erkennungsaufrufs; Median, p95, Maximum |
| Latenz | Aufnahmezeitpunkt des Bildes bis Ergebnis (nur wenn der Browser die Aufnahmezeit liefert) |
| Modell, Beschleunigung | lite/full, GPU/CPU; Ladezeit; Fehlermeldung, falls die GPU nicht ging und auf CPU zurückgefallen wurde |
| Takt, Zeitbasis | je Kamerabild oder je Bildwiederholung; Zeit aus Aufnahme, Rückruf oder Bildwiederholung |
| Erkennungsanteil | Anteil der Bilder mit Person; Anteil mit allen für die Übung nötigen Punkten sichtbar |
| Spurverluste | während des Zählens: wie oft die nötigen Punkte verloren gingen, davon länger als 0,24 s (die Lücke, die der Zähler noch überbrückt, `MAX_TIMED_GAP_S`), Summe der verlorenen Zeit |
| Sichtbarkeit je Gelenk | mittlere Sichtbarkeit und Anteil «sichtbar» (≥ 0,5, Schwelle des Zählers) je nötigem Punkt |
| Aufstellhilfe, Zählen | Dauer bis «alles grün», Dauer des Zählens, «trotzdem starten» benutzt |
| Wiederholungen | Zeitpunkt, Bewegungsumfang (falls die Regel ihn misst), Dauer; −1/+1 einzeln |
| Fehler | Kamera verweigert/fehlt/beendet, Laden, Erkennung (je Art gedeckelt), Rückfall GPU → CPU (`fallback`) |
| Übersprungene Bilder | Bilder, die die Takt-Drossel bewusst ausgelassen hat (Kamera schneller als 30/s oder Rechenzeit zu lang, `src/lib/camera/adaptive.ts`) — getrennt von «verworfen» |
| Aufnahmegüte | alle 250 ms: mittlere Helligkeit (Median im Export) und Anteil der Stichproben je Hinweis (zu hell, Gegenlicht, zu nah, zu weit, Telefon schief, Kamera zu tief/hoch). Schätzungen aus Bild und Körperpunkten mit Arbeitswerten (`QUALITY_LIMITS` in `src/lib/camera/quality.ts`, keine Normen) |

Die Seite zeigt nur Summen (Durchgänge, exakt gezählt, zu viel/zu wenig
gezählt). Eine «Genauigkeit in Prozent» wird bewusst nicht ausgerechnet:
dafür sind die Stichproben zu klein, und die Auswertung gehört in den
Validierungsrahmen.

## 5a. Kameraleistung (Messlauf, R12.5)

`src/lib/camera/benchmark.ts`, Auswahl rein in `src/lib/camera/adaptive.ts`.
Je Kandidat (lite/full × GPU/CPU bei 640 × 480) 8 Bilder Anlauf, dann
2,5 s Messung: Rechenzeit (Median, p95), erreichbare Bildrate, Anteil
Bilder mit Person und die **Unruhe** (Median der Rumpfbewegung von Bild zu
Bild, in Promille der Bildhöhe — bei ruhig stehender Person überwiegend
Erkennungsrauschen). Danach die gewählte Einstellung noch einmal bei
1280 × 720.

Wahl (Arbeitswerte, ohne Quelle — mit dem Prüfmodus nachstellen):

1. **Echtzeit** heißt: p95 der Rechenzeit ≤ 85 % des Bildabstands der
   Kamera. Schafft es keiner, gewinnt der schnellste.
2. **GPU oder CPU** nach dem p95 (am Telefon meist GPU; im Prüflauf ohne
   echte Grafik rechnet die CPU schneller).
3. **full** nur, wenn es in Echtzeit läuft **und** mindestens 20 % ruhiger
   ist als lite, bei nicht schlechterer Sichtbarkeit. Kein pauschaler
   Vorrang für das größere Modell.
4. **1280 × 720** nur bei messbarem Gewinn an Ruhe und weiter in Echtzeit.
5. Ohne Person im Bild bleibt lite: kein Qualitätsvergleich möglich.

Die übernommene Einstellung gilt nur für denselben Browser (die Kennung
wird mitgespeichert); GPU wird als «GPU mit CPU-Rückfall» eingestellt.
Ablage `kydon.camera.v1` (`src/lib/camera/settings.ts`), dort auch vorn/hinten.

## 5b. Ruhemessung (R12.5/R12.17, für das Skelettmodul R12.4)

10 s still stehen (1 s Anlauf). Jedes Kamerabild geht an **zwei**
Erkennungen derselben Einstellung: Videomodus (wie der Zähler) und
Einzelbildmodus (jedes Bild für sich). Ergebnis (`src/lib/camera/noise.ts`):

- **Rauschen je Punkt** als Streuung der Bild-zu-Bild-Differenzen / √2 (das
  schätzt weißes Rauschen und ist unempfindlich gegen langsames Schwanken):
  Bild x/y in Bildhöhen, z, Welt x/y/z in mm, Einzelbild x/y; dazu mittlere
  Sichtbarkeit und Präsenz.
- **Glättungsverhältnis** = Rauschen Video / Rauschen Einzelbild (Median über
  Schultern, Ellbogen, Handgelenke, Hüften, Knie, Knöchel). Deutlich unter 1
  spricht dafür, dass die Erkennung im Videomodus selbst glättet; die Seite
  sagt das unter 0,7 (Arbeitswert). Ergebnis im Prüflauf mit künstlichem
  Bildrauschen: **0,44–0,51** (vier Läufe; s. `docs/r12/kamera-architektur.md`,
  «Glättungsprobe»). Auf dem Telefon offen.
- Die **Rohdaten** der Ruhemessung (alle Bilder, Format §6) werden immer im
  Arbeitsspeicher mitgeschnitten, damit das Skelettmodul gegen echtes
  Rauschen kalibriert werden kann — gespeichert wird nur die
  Zusammenfassung (`kydon.pruefmodus.ruhe.v1`, höchstens 20 Messungen);
  die Rohdaten stehen nur in der JSON-Datei, wenn man vor dem Neuladen
  exportiert.

## 5c. Akku und Wärme (R12.16 Teil 2)

`src/lib/camera/energy.ts`, Anzeige `src/features/pruefmodus/EnergyParts.tsx`.
Mitgeschrieben wird nur, **was der Browser anbietet**; fehlt etwas, steht
dort «nicht verfügbar» (im Export `status: "unavailable"`), nie ein
geschätzter Wert:

- **Akku:** Ladestand und «lädt / lädt nicht» zu Beginn und am Ende
  (`navigator.getBattery`; Chrome ja, Safari und Firefox nein).
- **CPU-Druck:** Verlauf der Zustände normal / mäßig / hoch / kritisch
  (`PressureObserver`, Quelle `cpu`, 1 s Abtastung). Der Browser leitet ihn
  aus Auslastung und Wärme ab; eine Temperatur gibt es im Web nicht. Ob
  Chrome auf Android ihn anbietet, zeigt der Prüfmodus selbst.
- **Erkennungsrate über die Zeit:** Erkennungen je 10 s und ihre mittlere
  Dauer — aus jeder Erkennung der App (Kamera, Lauf, Sprung, Prüfmodus).
  Drosselt das Telefon, fällt die Rate und die Dauer steigt.

Zwei Wege:

1. **Je Durchgang:** in der Vorbereitung «Akku und Wärme mitschreiben»
   (Vorgabe an). Gilt vom Öffnen der Kamera bis zum Ende des Durchgangs;
   steht beim Durchgang zum Aufklappen und im Export.
2. **Freie Messung:** im Kasten «Akku und Wärme» → «Messung starten», dann
   beliebig in der App arbeiten (z. B. fünf Laufanalysen), zurück in den
   Prüfmodus → «Messung beenden». Läuft nur im Arbeitsspeicher der Seite:
   Neuladen beendet sie ohne Ergebnis. Gespeichert wird erst beim Beenden.

### Ablauf auf dem Pixel 10 Pro XL

Vorbereitung: Prüfweg aus §3, Chrome. Einmal mit Kabel und Netz die App
öffnen, je einmal Kamerazählung und Laufanalyse starten (damit Modell und
Erkennung im Speicher des Telefons liegen). Dann Kabel ab, Akku möglichst
zwischen 50 und 90 %, Bildschirmhelligkeit fest (automatische Helligkeit
aus), andere Apps schließen. Raumtemperatur und Startzeit notieren.

**A. 10 min Kamerazählung**

1. Prüfmodus → «Durchgang starten» → eine gezählte Übung (z. B.
   Hampelmann), Vorgabe 10, «Akku und Wärme mitschreiben» an. In die Notiz:
   «Akku 10 min», Raumtemperatur.
2. «Kamera öffnen», aufstellen, **10 min** am Stück zählen lassen (in
   Sätzen bewegen, dazwischen im Bild stehen bleiben; die Kamera nicht
   schließen).
3. «Satz fertig», echte Zahl eintragen, speichern.

**B. 5 Videoanalysen hintereinander**

1. Vorher fünf Laufvideos aufnehmen (je 10–20 s, seitlich), Kabel ab.
2. Prüfmodus → «Akku und Wärme» → «Messung starten».
3. Training → Laufanalyse: fünf Videos nacheinander auswerten, ohne Pause.
4. Zurück in den Prüfmodus → «Messung beenden».

Danach **exportieren** (JSON und CSV, §7) und mit der Notiz zurückgeben:
Telefon, Systemfassung, Chrome-Fassung, Raumtemperatur, ob das Telefon
spürbar warm war. Wer einen Rechner mit `adb` dabeihat, kann außerhalb der
App vor und nach jedem Teil `adb shell dumpsys battery` (Stand, Temperatur
in Zehntelgrad) und `adb shell dumpsys thermalservice` (Wärmestatus)
festhalten — die App liest beides nicht.

Was die Messung zeigt: ob die Erkennungsrate über 10 min oder fünf Videos
abfällt (Drosselung), wie sich der CPU-Druck entwickelt und wie viel Akku
eine Einheit kostet. Grenzwerte dafür legt dieser Bericht nicht fest; die
Messung ist Entwicklungsstufe 6 und bisher **nicht gemacht**.

## 6. Rohdaten (ausdrücklich, begrenzt)

**Standard: aus.** Ohne Rohdaten kann man nach einer Fehlzählung nur sagen,
*dass* falsch gezählt wurde. Mit Rohdaten lässt sich die Zählung am
Rechner exakt nachspielen und der Fehler im Algorithmus finden — ohne ein
Video zu speichern. Darum gibt es sie, nur hier und nur auf Wunsch:

- Je Bild die 33 Körperpunkte, gerundet: Bild x, y, z, Sichtbarkeit und
  Präsenz (× 10 000 als Ganzzahl), Welt x, y, z in mm und Sichtbarkeit
  (× 10 000); dazu Zeitstempel, Seitenverhältnis des erkannten Bildes und
  «zählt gerade» (Format `kydon.pose.raw` Fassung 2, §7). Kein Bild, kein
  Video, keine Gesichtsdaten über die Körperpunkte hinaus.
- **Höchstens 1800 Bilder (≈ 60 s bei 30 Bildern/s)**, danach wird abgeschnitten
  (`truncated: true`).
- Liegen **nur im Arbeitsspeicher** der Seite. Sie gehen beim Schließen oder
  Neuladen verloren, landen **nie** im Gerätespeicher (`localStorage`) und
  nur dann in der JSON-Datei, wenn man exportiert. In der CSV steht nur die
  Zahl der Rohbilder.

## 7. Exportformat

### JSON (`kydon-pruefmodus-<Zeit>.json`)

```jsonc
{
  "format": "kydon.devicecheck",
  "version": 1,
  "exportedAt": "2026-…Z",
  "appVersion": "…",
  "device": { /* Gerätedaten wie in §5, einmal je Datei */ },
  "totals": { "runs": 0, "completed": 0, "aborted": 0, "withReference": 0, "exact": 0,
              "referenceReps": 0, "detectedReps": 0, "overCounted": 0, "underCounted": 0,
              "byRule": { "<regel>": { "runs": 0, "exact": 0, "overCounted": 0, "underCounted": 0, "referenceReps": 0 } } },
  "runs": [
    {
      "id": "…", "startedAt": "…", "origin": "real", "appVersion": "…",
      "build": { "trainingPlan": "preview" },
      "exercise": { "ruleId": "squat", "exerciseId": "…", "name": "…", "view": "side" },
      "protocol": { "targetReps": 10, "light": "normal", "distanceM": 2.5, "note": "" },
      "reference": { "method": "manual", "reps": 10 },
      "result": { "status": "completed", "abortStage": null, "autoReps": 9, "shownReps": 9, "countError": -1 },
      "device": { /* Kurzform je Durchgang */ },
      "camera": { "label": "…", "facingMode": "user", "width": 1280, "height": 720, "frameRate": 30, "capabilities": { } },
      "pipeline": { "pose": { "model": "lite", "delegate": "GPU", "loadMs": 0, "gpuError": null },
                    "loop": "videoFrameCallback", "timeBase": "capture", "worker": false, "throttled": false },
      "telemetry": { /* Zusammenfassung §5: frames, inferenceFps, cameraFps, procMs{median,p95,max}, joints[] … */ },
      // R12.16 Teil 2 (optional): Akku und Wärme dieses Durchgangs, sonst fehlt das Feld oder ist null
      "energy": { "durationS": 612.4,
                  "battery": { "status": "ok", "start": { "level": 0.82, "charging": false },
                               "end": { "level": 0.77, "charging": false } },   // oder { "status": "unavailable", "start": null, "end": null }
                  "pressure": { "status": "ok", "states": [ { "t": 0, "state": "nominal" }, { "t": 184.2, "state": "fair" } ],
                                "truncated": false },                          // oder "unavailable"
                  "timeline": { "binS": 10, "bins": [ { "t": 0, "frames": 287, "fps": 28.7, "procMsMean": 21.3 } ],
                                "truncated": false } } | null,
      "raw": null   // oder { "format": "kydon.pose.raw", "version": 2, "points": 33, "scale": 10000,
                    //        "imageStride": 5, "worldStride": 4,
                    //        "frames": [{ "t": 33, "aspect": 0.5625,
                    //                     "image": [x0,y0,z0,v0,p0, x1,y1,…] | null,
                    //                     "world": [x0,y0,z0,v0, x1,…] | null, "counting": true }],
                    //        "truncated": false }
    }
  ],
  // R12.5 (optional, ältere Leser ignorieren es):
  "camera": { "facing": "user", "tuning": { "model": "lite", "delegate": "GPU", "resolution": 480,
              "reasons": ["gpuFaster", "fullNoGain"], "measuredAt": "…", "agent": "…", "results": [ /* je Kandidat */ ] } } | null,
  "stills": [
    { "id": "…", "startedAt": "…", "origin": "real", "appVersion": "…",
      "protocol": { "light": "normal", "distanceM": 2.5, "note": "" },
      "device": { }, "camera": { },
      "video": { "model": "lite", "delegate": "GPU", "loadMs": 0, "gpuError": null, "usageLog": "off" },
      "image": { /* dasselbe im Einzelbildmodus */ } | null,
      "summary": { "frames": 300, "durationS": 10, "poseShare": 1, "points": [ /* 33 × Rauschen */ ],
                   "videoNoise": 0.002, "imageNoise": 0.0045, "smoothingRatio": 0.45 },
      "raw": { /* wie oben, nur bis zum Neuladen */ } }
  ],
  // R12.16 Teil 2 (optional): freie Messungen «Akku und Wärme»
  "energy": [
    { "id": "…", "startedAt": "…", "endedAt": "…", "origin": "real", "appVersion": "…",
      "record": { /* wie runs[].energy */ } }
  ]
}
```

- `countError` = Kamerazahl (ohne −1/+1) − Referenz. Positiv: zu viel gezählt.
- Abgebrochene Durchgänge: `status: "aborted"`, `abortStage` gesetzt,
  `reference.reps`/`countError` = `null`.
- Zeiten: `telemetry.reps[].t`, `telemetry.errors[].t` und `raw.frames[].t`
  in **ms ab dem ersten verarbeiteten Bild** (gleiche Zeitbasis, damit sich
  Zählungen und Rohbilder übereinanderlegen lassen); Fehler vor dem ersten
  Bild haben `t: null`. Dauern (`durationS`, `setupS`, `countingS`, `lostS`)
  in Sekunden.
- Rohbilder (Fassung 2): `image` flach, 33 × `imageStride` = (x, y, z,
  Sichtbarkeit, Präsenz), je Wert × `scale` gerundet (Bildanteile 0…1 →
  0…10 000; Präsenz `null`, wo das Modell sie nicht liefert); `world` flach,
  33 × `worldStride` = (x, y, z in Millimetern um die Hüftmitte, Achsen der
  Kamera, Sichtbarkeit × `scale`); `aspect` = Breite/Höhe des erkannten
  (nie gespiegelten) Bildes auf 4 Stellen; `image`/`world` `null`, wenn kein
  Mensch erkannt wurde bzw. die Erkennung keine Weltkoordinaten lieferte.
  Fassung 1 (bis R12.17) hatte 4 Bild- und 3 Weltwerte je Punkt und kein
  `aspect`. Punktreihenfolge wie das
  Erkennungsmodell (33 Punkte, 0 Nase … 31/32 Fußspitze links/rechts; welche
  Punkte die Zählung nutzt: `POSE_INDEX` in `src/data/cameraExercises.ts`).
- Akku und Wärme (§5c): `level` ist der Ladestand 0…1, wie der Browser
  ihn meldet; `states[].t` und `bins[].t` in s ab Messbeginn, der erste
  Druckeintrag ist der Ausgangszustand, danach nur Wechsel (höchstens 500);
  `bins` je `binS` = 10 s (höchstens 720 = 2 h), `fps` = Erkennungen je
  Sekunde (das letzte Fenster über seine tatsächliche Länge), `null` wo
  nichts gemessen wurde. Die Beispielzahlen oben sind erfunden und zeigen
  nur das Format.
- Typen: `src/lib/camera/deviceCheck.ts` (`DeviceCheckRun`,
  `DeviceCheckExport`), `src/lib/camera/telemetry.ts`
  (`TelemetrySummary`, `RawCapture`), `src/lib/camera/energy.ts`
  (`EnergyRecord`, `EnergySession`).

### CSV (`kydon-pruefmodus-<Zeit>.csv`)

Eine Zeile je Durchgang, Komma, Zeilenende CRLF, feste Spaltenfolge
(`CSV_COLUMNS` in `src/lib/camera/deviceCheck.ts`):

`run_id, started_at, origin, status, abort_stage, rule_id, exercise_id,
exercise_name, view, target_reps, reference_method, reference_reps,
auto_reps, shown_reps, manual_adjust, count_error, setup_passed,
started_anyway, light, distance_m, camera_facing, camera_width,
camera_height, camera_fps_setting, camera_fps_measured, inference_fps,
dropped_frames, dropped_share, proc_ms_median, proc_ms_p95, proc_ms_max,
latency_ms_median, latency_ms_p95, model, delegate, load_ms, gpu_error,
loop, time_base, worker, throttled, frames, duration_s, pose_share,
tracked_share, tracking_losses, long_tracking_losses, lost_s,
mean_visibility, setup_s, counting_s, detect_errors, errors, rep_times_s,
platform, os_version, device_model, browser, browser_version, standalone,
app_version, training_plan, raw_frames, note, skipped_frames,
brightness_median, quality_warnings, battery_status, battery_start_pct,
battery_end_pct, charging_start, charging_end, pressure_status,
pressure_states, energy_bin_s, fps_timeline, proc_ms_timeline,
eval_method, reps_2d, reps_raeumlich, reps_adaptiv, view_changes,
perspective_stage`

- R12.19a hat die sechs Spalten ab `eval_method` **angehängt**: das im
  Durchgang gewählte Hauptverfahren (`2d` Standard; `raeumlich`/`adaptiv`
  experimentell), die Zahl, die jedes der drei Verfahren auf denselben
  Bildern parallel gezählt hat, die Ansichtswechsel im Satz und die
  häufigste Perspektivstufe (`zuverlaessig`, `eingeschraenkteZusatzwerte`,
  `eingeschraenktBeobachtbar`, `nichtBewertbar`). In der JSON stehen sie
  unter `telemetry.evaluation` (fehlt in älteren Durchgängen). Methoden und
  Messungen: `docs/r12/raeumlich.md`.

- R12.5 hat die letzten drei Spalten **angehängt**; alle früheren behalten
  ihren Platz. `quality_warnings`: Hinweis und Anteil der Stichproben, mit
  Leerzeichen getrennt (z. B. `tilted:0.25 far:1`).
- R12.16 Teil 2 hat die zehn Spalten ab `battery_status` **angehängt**
  (Akku und Wärme je Durchgang, §5c). Leer = nicht mitgeschrieben;
  `unavailable` = der Browser bietet es nicht an. `battery_*_pct` in
  Prozent, `charging_*` `true`/`false`, `pressure_states` als `t:zustand`
  mit Leerzeichen getrennt (z. B. `0:nominal 184.2:fair`),
  `fps_timeline`/`proc_ms_timeline` je Fenster mit Leerzeichen getrennt
  (`na` = nicht gemessen). Freie Messungen stehen nur im JSON.

- Leere Zelle = nicht gemessen. Zahlen bleiben Zahlen (auch −1); Text, der
  mit `= + - @` beginnt, bekommt wie überall in KYDON einen Apostroph davor
  (Schutz vor Formeln in Tabellenprogrammen).
- `rep_times_s`: Zeitpunkte der Wiederholungen in s ab der ersten
  Wiederholung, mit Leerzeichen getrennt (z. B. `0 2.1 4.05`).

### Übernahme in den Validierungsrahmen (R12.3)

Jeder abgeschlossene Durchgang ist ein Prüfbeispiel mit realer Herkunft:

| Validierungsrahmen | Prüfmodus |
|---|---|
| Herkunft | `origin` = `real` |
| Übung / Regel | `exercise.ruleId` (= `rule_id`), Ansicht `exercise.view` |
| Sollzahl (Wahrheit) | `reference.reps`, Methode `reference.method` = `manual` |
| Ist-Zahl | `result.autoReps` (= `auto_reps`) |
| Fehlzählung | `result.countError` |
| Bedingungen | `protocol.light`, `protocol.distanceM`, `protocol.note`, `camera.*`, `device.*` |
| Nachspielbar | `raw` vorhanden (nur JSON) |

Abgebrochene Durchgänge zählen nicht als Zählbeispiel, gehören aber in die
Auswertung «Abbrüche je Stufe». Durchgänge mit `manual_adjust ≠ 0` sind
gültig (die Kamerazahl ist getrennt erfasst), sollten aber gekennzeichnet
werden.

## 8. Datenschutz und Speicher

- **Nutzungsprotokoll der Erkennungsbibliothek (Befund R12.5):** Die
  Bibliothek enthält einen Protokollierer, der jede Minute und beim
  Schließen Nutzungszahlen an einen Google-Dienst schicken will. Im Betrieb
  sperrt das die Content-Security-Policy; im Prüfweg A (lokale Vorschau)
  nicht. KYDON legt ihn nach dem Laden still (`silenceUsageLog` in
  `src/lib/pose.ts`; Export: `video.usageLog = "off"`). Die Prüffälle mit
  Kamera schlagen an, falls doch eine Anfrage nach außen geht.
- **Nichts wird von selbst übertragen.** Der Prüfmodus lädt nur das
  Erkennungsmodell von der eigenen Adresse und schickt nichts weg; Dateien
  entstehen nur auf Knopfdruck (Herunterladen oder
  Teilen über das Teilen-Menü des Systems). Der Prüffall
  `tests/deviceCheckCamera.spec.ts` sichert das ab: keine Anfrage an fremde
  Server, und keine Anfrage an das eigene Backend trägt Prüf- oder
  Körperdaten.
- **Kein Video, kein Bild.** Gespeichert werden Zusammenfassungen; Rohdaten
  nur wie in §6.
- **Getrennte Ablage:** `localStorage`-Schlüssel `kydon.pruefmodus.v1`, nicht
  im Datenbestand `kydon.data.v1`, also weder Abgleich noch Sicherung noch
  Schemaänderung. Höchstens 100 Durchgänge und 1 MB; ältere fallen zuerst
  heraus. Scheitert das Speichern (Speicher voll), sagt die Seite es und
  bittet um sofortigen Export.
- **Akku und Wärme (§5c):** je Durchgang im Durchgang selbst; freie
  Messungen unter `kydon.pruefmodus.energie.v1`, höchstens 20 (ältere
  fallen heraus). Nur Zahlen der Technik (Ladestand, Druckzustand,
  Erkennungen je 10 s) — kein Bild, keine Körperpunkte, kein Abgleich.
- «Alle löschen» entfernt die Durchgänge und die freien Messungen auf dem
  Gerät vollständig.
- Die Gerätedaten (Modell, Systemfassung, Grafikchip) stehen in der
  Exportdatei, damit Messungen vergleichbar sind; sie sind für die
  Entwicklung gedacht und gehören nicht zu Athletendaten.
- Ob und wie die Datenschutzerklärung die Kamera beschreibt, ist
  Betreiberentscheidung A13 und bleibt zurückgestellt; der Prüfmodus ändert
  daran nichts.

## 9. Prüffälle

R12.5 dazu: `tests/cameraMode.spec.ts` (rein: Aufnahmegüte, Takt-Drossel,
GPU-Rückfall, Wahl im Messlauf, Einstellungen, Ruhemessung,
Glättungsprobe), `tests/cameraModeFake.spec.ts` (zwei künstliche Kameras:
Wechsel, Spiegelung, Querformat, Messlauf und Ruhemessung ohne Person,
Export), `tests/cameraPersonFake.spec.ts` (künstliche Kamera **mit Person**
aus einer im Prüflauf erzeugten MJPEG-Datei: Messlauf mit Erkennung,
Ruhemessung mit Rauschen, Aufnahme-Hinweis, Rohdaten v2 mit z und Welt) und
`tests/poseLag.spec.ts` (Glättungsprobe).

- `tests/deviceCheck.spec.ts` (rein, ohne Server): Telemetrie-Kennzahlen,
  Bildraten und verworfene Bilder, Takt ohne `requestVideoFrameCallback`,
  Spurverluste, Wiederholungen/−1/+1/Fehlerdeckel, Rohdatengrenze,
  Kennungsauswertung (Android/iOS/iPadOS/gekürzte Kennung), Fehlzählung und
  Summen, CSV (Spalten, Formelschutz, −1 bleibt Zahl), JSON-Export, Ablage
  (Rohdaten nie gespeichert, Höchstzahl).
- `tests/deviceCheckCamera.spec.ts` (gefälschte Kamera von Chromium): ganzer
  Ablauf über den Profil-Link — Durchgang mit Bestätigung, abgebrochener
  Durchgang mit Rohdaten, Inhalt von JSON und CSV, Löschen, keine
  Übertragung nach außen.

R12.16 Teil 2 dazu (Akku und Wärme): `tests/deviceCheck.spec.ts` ›
«Akku und Wärme» (rein: Fenster, Druckwechsel, ohne Schnittstellen
«nicht verfügbar» auch in der CSV, eingespielte Schnittstellen, Ablage und
Löschen) und `tests/deviceCheckCamera.spec.ts` › «Akku und Wärme» (ohne
Schnittstellen wie Safari; mit eingespieltem Akku und Druck eine freie
Messung über die Kamera hinweg, Anzeige, JSON, Löschen).

Was die gefälschte Kamera **nicht** prüfen kann: ob echte Bewegungen richtig
gezählt werden, echte Bildraten, GPU-Verhalten auf dem Telefon, echtes
Sensorrauschen, echter Akku und echte Wärme. Genau dafür ist der Prüfmodus da.

R12.19d dazu (geführter Testablauf, 14 Schritte, `domain/deviceProtocol.ts`,
`features/pruefmodus/GuidedProtocol.tsx`): `tests/pixelProtocol.spec.ts` (rein:
Schritte, Urteile, Verknüpfung, Zyklen, Modellvergleich mit «heavy nicht im
Bau», Akku ohne Schnittstellen, CSV, Ablage `kydon.pruefmodus.ablauf.v1`) und
`tests/pixelProtocolCamera.spec.ts` (künstliche Kamera: Schritt mit
Durchgang und Referenzzahl, Urteil, Export JSON/CSV, Neuladen; 20 Zyklen
Öffnen/Schließen).

## 10. Offen

- Messung auf dem Pixel 10 Pro XL und einem iPhone (braucht Weg A, B oder C
  aus §3).
- Übernahme der Exportdateien in den Validierungsrahmen, sobald R12.3 das
  Einlesen bereitstellt.
- Prüf- oder Vorschaudeployment: Betreiberentscheidung, nicht vorweggenommen.
- Akku und Wärme auf dem Pixel 10 Pro XL (§5c, Teile A und B): Werkzeug
  fertig, Messung offen.
- Ruhemessung und Messlauf auf dem Telefon: Glättungsverhältnis, Rauschen je
  Punkt und Abstand, GPU gegen CPU, lite gegen full — damit die
  Arbeitswerte in §5a und `QUALITY_LIMITS` nachgestellt werden.
