# Pixel-Messung: automatisierter Prüfablauf, Weg A (R13.22-P)

Für: **Google Pixel 10 Pro XL** am **Lenovo mit Windows 11 und WSL2 (Ubuntu 24.04)** — oder an jedem Linux-Rechner.
Ein Befehl misst, was sich messen lässt, sagt Ihnen, wann Sie etwas tun müssen, und legt alle Werte in einen Ordner.

**Weg A heißt:** USB-Kabel, Chrome Remote Debugging, `adb reverse`. Das Telefon öffnet die App unter
`http://localhost:4173`; die Verbindung läuft **nur über das Kabel**. Kein Tunnel, keine öffentliche
Bereitstellung, kein Konto-Dienst, keine Kamerabilder verlassen das Telefon. **Weg B und Weg C** (Zugriff über
Adresse im Netz) sind **nicht vorbereitet** und brauchen eine gesonderte Freigabe.

Das ist die Ergänzung zur schrittweisen Handprüfung [../r12/pixel-test-anleitung.md](../r12/pixel-test-anleitung.md)
(14 Schritte von Hand). Einrichtung von Rechner und WSL2 steht dort in §2; hier steht nur, was neu ist.

---

## 0. Kurzfassung

```bash
# in WSL2 (oder Linux), im Projektordner — Telefon per Kabel angeschlossen und entsperrt:
scripts/pixel/pixel-messung.sh --pruefen      # 1. Vorprüfung, misst nichts, ändert nichts
scripts/pixel/pixel-messung.sh                # 2. die ganze Messung (rund 40 Minuten)
```

Gemeinsamer Startbefehl für alle Schritte (Einrichten, USB, Vorschau, Kamera, Modelle, Leistung, Export, Zusammenfassung):
`scripts/pixel/start.sh hilfe`; Schritt für Schritt: [pixel-lenovo-anleitung.md](pixel-lenovo-anleitung.md).

Wer vorher ohne Telefon sehen will, dass alles läuft: `scripts/pixel/pixel-messung.sh --simulation --kurz`
(rund 3 Minuten, Chromium mit künstlicher Kamera, Bericht trägt den Stempel **«Simulation, kein Gerät»**).

Ergebnisse: `/home/user/kydon-daten/_ergebnisse/pixel/<Datum>_<Zeit>/` (anderer Ort: `--ausgabe <Ordner>`).

---

## 1. Einmalig: Telefon

1. **Einstellungen → Über das Telefon** → siebenmal auf **«Build-Nummer»** tippen, PIN eingeben.
2. **Einstellungen → System → Entwickleroptionen → «USB-Debugging»** an.
3. **Datenkabel** (USB-C) bereitlegen; reine Ladekabel gehen nicht.
4. Akku über 30 %. Telefon **entsperren und entsperrt lassen** (den Sperrbildschirm kann der Ablauf nicht aufheben).
5. Chrome muss installiert sein (ist es beim Pixel). Ein **Stativ oder etwas zum Anlehnen** bereithalten:
   das Telefon steht bei mehreren Abschnitten unbewegt.

Der Ablauf hält den Bildschirm am Kabel wach (`stay_on_while_plugged_in`, der alte Wert wird am Ende zurückgesetzt;
mit `--ohne-wachhalten` abschaltbar) und beendet Chrome einmal, damit der Speicher bei null beginnt
(`--ohne-neustart` lässt es). Geöffnete Tabs kommen danach wieder.

## 2. Einmalig: Rechner

- Node.js 22 und die Abhängigkeiten: `scripts/pixel/install-wsl.sh` (wie in der Handanleitung §2.2).
- **adb:** Android Platform-Tools. Unter WSL2 am besten **adb.exe unter Windows** (das USB-Gerät gehört Windows;
  Handanleitung §2.4). Der Ablauf findet `adb`, `adb.exe` und die üblichen Windows-Ordner selbst und nimmt das,
  das ein Gerät sieht. Anderer Ort: `KYDON_ADB=<Pfad zu adb>`.
- **WSL2-Netzwerk: «mirrored» (empfohlen).** In `%UserProfile%\.wslconfig`:

  ```
  [wsl2]
  networkingMode=mirrored
  ```

  danach `wsl --shutdown`. Grund: die Fernsteuerung von Chrome läuft über einen von adb.exe unter Windows
  geöffneten Port (`localhost:9222`); den erreicht WSL2 nur im Modus «mirrored». Im NAT-Modus ist dieser Weg
  **nicht vorbereitet** (die Freigabe des Ports für andere Rechner würde ihn ins Netz öffnen — das tut der Ablauf nicht).
  Ausweg dort: die Handanleitung (`scripts/pixel/start-pixel-test.sh`), oder den Ablauf unter Linux/Windows-Node starten.

## 3. Starten

1. Telefon per Kabel anschließen, entsperren. Bei «USB-Debugging zulassen?» → **«Immer von diesem Computer zulassen» → Zulassen**.
2. **Vorprüfung:**

   ```bash
   scripts/pixel/pixel-messung.sh --pruefen
   ```

   Sie zeigt: adb gefunden? Gerät sichtbar und freigegeben? Modell (Pixel 10 Pro XL?), Android, Chrome-Fassung,
   Bildschirm an/entsperrt, Akku, Temperatur. Fehler stehen mit der Abhilfe daneben (§8). Es wird nichts gebaut
   und nichts am Telefon verändert.
3. **Messung:**

   ```bash
   scripts/pixel/pixel-messung.sh
   ```

   Der Befehl baut den Prüfbau (`scripts/pruefbau.sh`, dauert beim ersten Mal 1–2 Minuten), startet den lokalen
   Server (`scripts/auslieferungsServer.mjs`, mit den Headern der echten Auslieferung), richtet `adb reverse` ein,
   öffnet Chrome am Telefon und läuft los. Am Ende hebt er alles wieder auf.

Nützliche Optionen (alle: `--help`):

| Option | Wirkung |
|---|---|
| `--abschnitte leistungstest,dauerlauf` | nur diese Abschnitte (Namen in §4) |
| `--ohne bewegung` | diese Abschnitte weglassen |
| `--dauer 10` | Dauerlauf in Minuten (Vorgabe 6; für das Speicherziel mindestens 5) |
| `--bewegung squat,lunge` | nur diese Übungen vor der Kamera; `--bewegung nein` keine |
| `--ohne-fragen` | keine Rückfragen im Terminal: als «tatsächlich gemacht» gilt die Vorgabe, im Bericht **«nicht bestätigt»** |
| `--ausgabe <Ordner>` | anderer Ablageort |
| `--seriennummer <Kennung>` | wenn mehrere Geräte angeschlossen sind |

## 4. Was geschieht, in welcher Reihenfolge — und was Sie tun müssen

Der Ablauf druckt jede Bitte an Sie als **nummerierte AUFGABE** mit Zeitmarke (und einem Signalton im Terminal);
dieselben Aufgaben stehen später mit Uhrzeit im Bericht. Alles andere läuft von selbst.

| Nr. | Abschnitt (Name) | Dauer | Was passiert | **Was Sie tun** |
|---|---|---|---|---|
| 1 | `leistungstest` | 2–4 min | Kameraleistung der App: lite/full × GPU/CPU bei 480 p und 720 p; «heavy» steht als nicht verfügbar | **Aufgabe 1:** Telefon fest hinstellen, am besten steht eine Person still im Bild. Danach nichts. |
| 2 | `gpu_ausfall` | 1 min | Kamerazählung läuft; der WebGL-Kontext der Erkennung wird gezielt verloren (Nachbildung eines Treiberfehlers); geprüft wird, ob die App auf die CPU zurückfällt und weiterzählt | nichts |
| 3 | `dauerlauf` | 6 min (einstellbar) | Kamerazählung mit «trotzdem starten», alle 5 s: JS-Speicher nach Speicherbereinigung, angezeigte Bildrate, Rechenzeit, Zählerstand, CPU-Druck; mit adb zusätzlich Gesamtspeicher von Chrome, Akku, Temperatur | **Aufgabe 2:** Telefon **fest** hinstellen, auf einen ruhigen Raum richten, **niemand im Bild**, Telefon nicht berühren. Dann nichts. Bei Stillstand muss die Zählung bei 0 bleiben. |
| 4 | `zyklen` | 3–6 min | Kamera 20-mal öffnen und schließen (Schritt 12 der Handprüfung) | nichts |
| 5 | `kamera_wechsel` | 1 min | Front- und Rückkamera (Schritt 2) | nichts |
| 6 | `bewegung` | je Übung 2–3 min, 5 Übungen | Kamerazähler mit dem Prüfmodus; Zeitmarken für Start und Stopp | **Aufgabe 3–7:** je Übung: Telefon wie genannt aufstellen, bis zum «LOS» warten (20 s Vorlauf), **10 Wiederholungen**, bis «STOPP» ruhig stehen. Danach fragt das Terminal einmal: *«Wie viele hast du wirklich gemacht? [10]»* — Zahl eintippen oder **Enter**, wenn es genau 10 waren. |
| 7 | `energie` | 1 min | Angebot des Browsers (Akku, CPU-Druck, Speicher) wie Schritt 14; Werte von adb | nichts |
| 8 | `export` | 1 min | JSON und CSV der App («Ablauf als JSON/CSV») werden vom Ablauf selbst abgegriffen und mit abgelegt | nichts |

**Gesamt etwa 35–45 Minuten, davon Sie aktiv rund 15 (die Bewegungsübungen).** Der Rest ist Warten.

Beim **allerersten Mal** fragt Chrome am Telefon «Kamera zulassen?» (der Ablauf versucht, die Erlaubnis aus der
Ferne zu setzen; gelingt das nicht, sagt er es an) → **«Bei Nutzung der App zulassen»**. Das bleibt für `localhost` gespeichert.

**Wo Sie nicht automatisieren können:** die Bewegungen selbst (die Kamera braucht einen Menschen), das Entsperren des
Telefons, die Kamera-Erlaubnis beim ersten Mal.

### Bewegungsübungen im Einzelnen

| Übung | Aufstellung (steht auch in der Aufgabe) |
|---|---|
| Kniebeugen | seitlich zur Kamera, ganzer Körper im Bild, Telefon in Hüfthöhe, 2–3 m entfernt |
| Liegestütze | seitlich, Telefon auf dem Boden, 2 m entfernt |
| Bizepscurls | frontal oder leicht seitlich, Oberkörper im Bild |
| Ausfallschritte | seitlich, ganzer Körper im Bild |
| Schulterdrücken | frontal, Oberkörper und Arme im Bild |

Wenn die App **nichts zählt**, erlaubt sie kein «Satz fertig»; der Ablauf schließt die Kamera, legt den Durchgang
als abgebrochen ab und schreibt in den Bericht «erkannt 0» neben Ihre Zahl. So geht eine verfehlte Zählung nicht verloren.

## 5. Abbruch und Wiederholung

- **Abbrechen:** **Strg+C**. Der Ablauf schreibt, was bis dahin gemessen ist, hebt `adb reverse`/`forward` auf, setzt
  das Wachhalten zurück und meldet den Ordner. Der Bericht trägt den Zustand «abgebrochen».
- **Nur einen Teil wiederholen:** z. B. `scripts/pixel/pixel-messung.sh --abschnitte dauerlauf --dauer 10`.
  Jeder Lauf bekommt einen **eigenen Ordner**; nichts wird überschrieben.
- **Hängt ein Abschnitt,** meldet er nach seiner Zeitgrenze «fehlgeschlagen» mit dem Grund und der Ablauf macht
  mit dem nächsten weiter; der Rückgabecode ist dann 1. Wiederholen Sie diesen Abschnitt einzeln.
- **Telefon abgezogen / gesperrt:** Strg+C, Kabel prüfen, entsperren, neu starten.

## 6. Ergebnisse und was zurückzugeben ist

Je Lauf ein Ordner `…/pixel/<Datum>_<Zeit>/` (Simulationen mit Endung `_simulation`):

| Datei | Inhalt |
|---|---|
| `pixel-messung.json` | **gemeinsamer Export** aller Messwerte (`art: "pixel-messung"`, Protokollversion 1): Gerät (Modell, Android, Chrome, GPU, Build-Hash, Commit), Parameter, alle Abschnitte mit Rohproben, Aufgaben mit Zeitmarken, **Ziele** |
| `pixel-messung.csv` | eine Zeile je Messwert (`lauf_id, quelle, geraet, abschnitt, kennzahl, wert, einheit, n, hinweis`) und eine je Ziel |
| `bericht.md` | kurzer Bericht zum Lesen |
| `r13-20-modelle-pixel.json` | Begleitdatei im Format der Gerätemessungen, die das Dashboard ohne Änderung liest |
| `app-export.json`, `app-export.csv` | der Export der App selbst (Durchgänge, Protokoll, Energie) |
| `lauf.log` | Verlauf mit Zeitstempeln |

Die Seriennummer des Telefons steht **nicht** darin, nur eine abgeleitete Kurzkennung. Es werden **keine Videos
und keine Kamerabilder** gespeichert.

**Dashboard ansehen:**

```bash
KYDON_BERICHTE=<Ordner>:docs/r13 node tools/motion-validation/dashboard/serve.mjs
# dann http://127.0.0.1:5180 — Reiter «Einzelberichte» (Pixel-Messung) und «Vergleich aller Verfahren» (Gerätezeilen)
```

Ohne `KYDON_BERICHTE` findet der Dashboard-Server die Pixel-Ordner unter `_ergebnisse/pixel/*/` von selbst.

**Nach dem Lauf zu schicken:** den ganzen Ordner (er ist klein, wenige hundert KB), dazu eine Notiz: Raumtemperatur,
Kabel dran (ja, immer), Besonderheiten. **Nicht ins Repository legen** (Messdaten eines Menschen).

### Wie die Entwicklungsziele bewertet werden

Zwei Ziele, je **«erreicht» / «nicht erreicht» / «nicht gemessen»**. Die Festlegung steht im Bericht (`auswertung`)
und in `scripts/pixel/lib/bericht.mjs`; sie gilt für die Auswertung, nicht für die App.

| Ziel | Messgröße | «erreicht» | «nicht gemessen», wenn … |
|---|---|---|---|
| ≥ 20 ausgewertete Bilder/s | Median der alle 5 s abgelesenen Erkennungen je Sekunde (Anzeige der Kamera) im Dauerlauf, Standardeinstellung der App | Median ≥ 20 (Bericht nennt zusätzlich 10-%-Perzentil und Anteil der Ablesungen ≥ 20) | weniger als 20 Ablesungen, kein Dauerlauf |
| keine Speicherzunahme | Steigung (MB/min, lineare Regression, 95-%-Intervall) des JS-Heaps **nach Speicherbereinigung**, erste 60 s als Einlauf weggelassen | obere Intervallgrenze ≤ 0,25 MB/min (Auflösung der Messung) | Dauerlauf unter 5 min, weniger als 12 Proben nach dem Einlauf |

Immer «nicht gemessen» (mit Begründung): **Simulation**, **anderes Gerät als Pixel 10 Pro XL**. «Nicht erreicht» heißt
bei Speicher auch «Wachstum nicht ausgeschlossen» — der Grund im Bericht sagt, ob es belegt (untere Grenze über der
Rauschgrenze) oder nur nicht auszuschließen ist.

**Ehrlich zur Aussagekraft:** ein Gerät, eine Chrome-Fassung, ein Raum, Kabel dran. Das ist eine Entwicklungsmessung,
kein Nachweis für andere Telefone und keine wissenschaftliche Validierung. Das Dashboard stuft auf abgestimmten
Daten höchstens auf «nicht nachweisbar» (es verlangt unabhängige Prüfung); der Bericht hier sagt «erreicht» für
das Ziel am Gerät, mehr nicht.

**Was die Messung nicht abdeckt:**

- **Speicher:** nur der JS-Heap der Seite. Der Speicher der Erkennungslaufzeit (WebAssembly) und der Grafik zählt
  nicht mit; der Gesamtwert von Chrome (PSS über `adb shell dumpsys meminfo`) steht daneben, **auf dem Pixel
  noch nie gelaufen** — Parser nur an Beispielausgaben geprüft.
- **Akku und Temperatur über die Zeit:** das Kabel lädt das Telefon, die Werte sind **nicht** die einer Messung ohne
  Kabel. Die Messung ohne Kabel (Handanleitung / `docs/r12/echtgeraete-pruefmodus.md` §5c) bleibt von Hand.
  Der Browser nennt keine Temperatur; die Werte von adb sind «von außen» gekennzeichnet.
- **GPU-Ausfall:** Nachbildung (Kontext verlieren), kein echter Treiber-Reset.
- **Zählgenauigkeit:** beruht auf der Zahl, die Sie nennen; ohne Antwort gilt die Vorgabe und steht «nicht bestätigt» da.
  Zehn Wiederholungen je Übung sind eine Stichprobe, keine Genauigkeitsangabe.

## 7. Zusammen mit dem Handablauf

Die 14 Schritte der Handprüfung (`scripts/pixel/start-pixel-test.sh`) bleiben bestehen. Dieser Ablauf deckt die Schritte
**1, 2, 4–8, 12, 13, 14** und die Messungen aus `docs/r12/performance.md` §12 ab. **Nicht automatisiert:** 3
(Skelettdarstellung: Urteil nach Augenschein), 9 (fehlerhafte Perspektiven), 10 (Verdeckungen), 11 (Trackingverlust
als Bewegung) — das sind Urteile eines Menschen und bleiben im geführten Ablauf der App.

## 8. Fehlerbilder

| Zeichen | Ursache | Abhilfe |
|---|---|---|
| `adb nicht gefunden` | Platform-Tools fehlen | Handanleitung §2.4; oder `KYDON_ADB=<Pfad>` |
| `Kein Gerät sichtbar` | Ladekabel, USB-Debugging aus, Telefon gesperrt, adb in WSL statt Windows | Datenkabel; §1; entsperren; adb.exe unter Windows |
| `Gerät nicht autorisiert` | Rückfrage am Telefon nicht bestätigt | «USB-Debugging zulassen?» → Zulassen; sonst Entwickleroptionen → «USB-Debugging-Autorisierungen widerrufen», Kabel neu |
| `Gerät offline` | Verbindung hängt | Kabel neu stecken; `adb kill-server` |
| `Mehrere Geräte` | Emulator oder zweites Telefon | `--seriennummer <Kennung>` (aus `adb devices`) |
| «Das Gerät ist … nicht ein Pixel 10 Pro XL» | anderes Telefon | läuft trotzdem; Ziele bleiben «nicht gemessen» |
| `Sperrbildschirm aktiv` | Telefon gesperrt | entsperren (der Ablauf kann das nicht) |
| `Chrome Remote Debugging nicht erreichbar` | WSL2 im NAT-Modus; Chrome nicht gestartet | `networkingMode=mirrored` (§2); Chrome nicht manuell schließen |
| `adb reverse fehlgeschlagen` | Telefon nicht bereit | Vorprüfung wiederholen |
| `Port 4173 belegt` / `Server startet nicht` | Handablauf läuft noch | dort Strg+C, oder `--port 4174` |
| `Im Bau fehlt …` | Modelle oder Laufzeit fehlen | `npm ci`, neu bauen |
| Abschnitt `Kamera … nicht zugelassen` / «Zugriff verweigert» | Erlaubnis abgelehnt | Chrome → Schloss → Berechtigungen → Kamera → Zulassen; Abschnitt wiederholen |
| Dauerlauf: Bildrate «–» | Anzeige erscheint erst nach den ersten Bildern | Messung läuft weiter; zählt erst ab genug Ablesungen |
| Bewegung: «erkannt 0» obwohl bewegt | Aufstellung (ganzer Körper im Bild?), Licht, Perspektive | ist ein Messergebnis — nicht beschönigen, im Bericht notieren |
| Ergebnis trotz Fehlers geschrieben | gewollt | Ordner enthält `lauf.log` mit der Ursache |

## 9. Was geprüft ist und was nicht

Geprüft in der Entwicklungsumgebung (Prüffall `tests/pixelAblauf.spec.ts`, ohne Gerät):

- die Auswertung (Steigung, Ziele in allen drei Zuständen, CSV, Markdown, Dashboard-Begleitdatei) und das Lesen von adb-Ausgaben an Beispieltexten;
- der **ganze Ablauf als Simulation** gegen den Prüfbau mit künstlicher Kamera (gleicher Export, gekennzeichnet «Simulation, kein Gerät»), inklusive der GPU-Ausfall-Probe (der Rückfall auf die CPU wird bestätigt) und des Dashboards, das den Bericht liest;
- der **Gerätepfad mit einer adb-Attrappe**: Aufruf von `adb reverse`/`forward`, Fernsteuerung über Chrome Remote Debugging an einem lokal gestarteten Chromium, Aufheben am Ende, keine Seriennummer im Bericht.

**Nicht geprüft** (kein Telefon, kein Windows in der Entwicklungsumgebung):

- jede Wirkung am echten Pixel: `connectOverCDP` an Chrome für Android, die Fernsteuerung der Kamera-Erlaubnis, `dumpsys`-Ausgaben des Pixels, das Verhalten von `stay_on_while_plugged_in`;
- der Aufruf von `adb.exe` aus WSL2 und das Netzwerk «mirrored»;
- alle Werte: bisher **kein einziger Messwert vom Pixel**. Bis zum ersten Lauf bleibt jedes Ziel «nicht gemessen», die Kamera Stufe 3.

**Erster Lauf bitte** zuerst mit `--pruefen`, dann `--abschnitte leistungstest --kurz`, dann voll.

## 10. Weg B und Weg C

Nur zur Einordnung, **nicht vorbereitet, nicht freigegeben**: Weg B (Adresse im Netz, z. B. HTTPS-Tunnel) und Weg C (echte
Bereitstellung der Prüfversion) würden die App für andere Geräte (iPhone) erreichbar machen, haben aber Datenschutz-
und Kostenfolgen und brauchen eine **gesonderte Freigabe**. Bis dahin: nur dieser Weg A.

---

## 11. Prüfung 21.12. (R13.22-P, Befund)

Auftrag: Implementierung vollständig prüfen, Simulationslauf ohne Telefon, gemeinsamer Startbefehl für den Lenovo,
Prüffall dafür. **Alles hier ist Simulation oder Attrappe. Kein Messwert vom Pixel.**

### Vorher – Nachher

| | Vorher (Stand 854400e) | Nachher (dieser Branch) |
|---|---|---|
| Startbefehl | zwei Skripte (`pixel-messung.sh`, `start-pixel-test.sh`), kein gemeinsamer Ablauf für alle Schritte | `scripts/pixel/start.sh` mit neun Befehlen und Trockenlauf |
| Zusammenfassung | nur `bericht.md` | zusätzlich `zusammenfassung.md` mit offenen Punkten (`lib/zusammenfassung.mjs`) |
| Prüffälle | `tests/pixelAblauf.spec.ts`: 9 Fälle | + `tests/pixelStartskript.spec.ts`: 22 Fälle |
| Anleitung | `pixel-pruefung.md` (Ablauf), `r12/pixel-test-anleitung.md` (Hand) | + `pixel-lenovo-anleitung.md` (Schritt für Schritt, Lenovo) |
| Datenordner ohne `/home/user` | fest auf `/home/user/kydon-daten` | `KYDON_DATEN`, sonst `~/kydon-daten`, wenn `/home/user` fehlt |

### Befund je Teilfunktion

| Teilfunktion | Befund | Geprüft wie | Ohne Gerät belegt? |
|---|---|---|---|
| Vorprüfung `--pruefen` | Ohne adb: Exit 3, Hinweis, nichts verändert. | Lauf hier | ja |
| adb-Suche (`KYDON_ADB`, `adb`, `adb.exe`, Windows-Orte) | vorhanden; nimmt das adb, das ein Gerät sieht | Attrappe (`pixelAblauf`, `pixelStartskript`) | nur Attrappe |
| Gerätezustände: nicht autorisiert, offline, mehrere, Seriennummer | in `start.sh` mit Attrappe geprüft; in `messung.mjs` gleiche Logik, nicht im Prüffall abgedeckt | `pixelStartskript` | nur Attrappe |
| Modell, Chrome-Version, Bildschirm, Akku, Temperatur | Auswertung der Ausgaben an Beispieltexten geprüft; kein Gerätewert je gelesen | Parser-Tests | nein |
| `adb reverse`/`forward`, Wachhalten, Rücknahme | Aufrufe und Rücknahme protokolliert | Attrappe | nein: Wirkung am Telefon ungeprüft |
| Chrome Remote Debugging (`connectOverCDP`) | nur an lokalem Chromium | Attrappe | nein: Android-Chrome nie gesehen |
| Prüfbau und Auslieferung | Bau und Server laufen; Header wie bei der Auslieferung | Simulation | ja |
| Leistungstest (Modell × Rechenweg) | Simulation: fertig, Vorschlag lite · CPU · 640 × 480 | Simulation | nur Simulation |
| GPU-Ausfall-Probe | Simulation: 1 WebGL-Kontext verloren, Rückfall auf CPU bestätigt. Nachbildung, kein echter Treiberfehler. | Simulation | nur Nachbildung |
| Dauerlauf (Bildrate, JS-Heap) | Simulation: 16 Proben (verkürzt). Die Auswertung ist geprüft, die Werte nicht. | Simulation, Auswertungstests | Auswertung ja, Werte nein |
| Öffnen/Schließen | Simulation: 3 von 3 Zyklen | Simulation | nur Simulation |
| Front-/Rückkamera | Simulation: nur eine Kamera, als Warnung gemeldet | Simulation | nein |
| Bewegungszählung | Simulation: keine Person im Bild, erkannt 0. Der Abschnitt meldet trotzdem «fertig»; die Begründung steht im Bericht. | Simulation | nein |
| Akku, CPU-Druck, Temperatur | Schnittstellen laufen; Gerätewerte nicht | Simulation | nein |
| Export (JSON/CSV der App) | Simulation: beide Dateien vorhanden | Simulation | ja |
| Auswertung der Ziele (≥ 20 B/s, Speicher ≤ 0,25 MB/min) | in allen drei Zuständen geprüft (erreicht, nicht erreicht, nicht gemessen). Konstanten sind Vorschlag, siehe unten. | Prüffall | Logik ja, Werte nein |
| Dashboard-Begleitdatei | Dashboard liest den Bericht ohne Änderung | Prüffall | ja |
| Zusammenfassung (neu) | Offene Punkte, Aufgaben, nächster Schritt; Simulation bleibt «nicht gemessen» | Prüffall | ja |
| Export (neu) | Repository wird als Ziel abgelehnt (Exit 2); Prüfsummen | Prüffall | ja |

### Simulationslauf

- Befehl: `scripts/pixel/pixel-messung.sh --simulation --kurz --ausgabe <Ordner> --ohne-fragen`. Ergebnis: **Exit 0**, etwa 2 Minuten 15 Sekunden.
- Warnungen (erwartbar): «Kamerawechsel: nur eine Kamera» und «Kniebeugen: erkannt 0, keine Person im Bild».
- Beide Ziele «nicht gemessen» mit Grund «Simulation, kein Gerät». Das ist richtig so.
- Nicht ausgeführt: der volle Lauf mit Dauer von 6 Minuten (nur `--kurz`).

### Testergebnisse

| Prüfung | Ergebnis |
|---|---|
| `npm run lint` (Typprüfung) | bestanden |
| `scripts/pixel/start.sh alles --trocken` | Exit 0, ruft kein adb auf |
| `tests/pixelAblauf.spec.ts` (9 Fälle, Prüfbau mit künstlicher Kamera), erster Lauf | 9 bestanden |
| `tests/pixelAblauf.spec.ts`, zweiter Lauf zusammen mit dem Startskript-Test | **8 bestanden, 1 fehlgeschlagen**: „Gerätepfad mit adb-Attrappe“ findet „Demo ansehen“ nicht (Timeout). Wiederholt reproduzierbar, auch allein. Nicht behoben, Prüffall nicht abgeschwächt. |
| `tests/pixelStartskript.spec.ts` (22 Fälle) | 22 bestanden |

Eingrenzung des fehlgeschlagenen Falls (Handprobe mit CDP-Chromium gegen den Prüfbau): Ohne Zusatzeinstellungen besteht der Ablauf.
Mit Kamera-Erlaubnis und Blockade von `*.supabase.co` schlägt er fehl. Nur die Blockade der Schriftdomäne oder nur die
Kamera-Erlaubnis allein läuft durch. Die App zeigt dann die englische Startseite statt der deutschen Oberfläche, obwohl
die Sprache im Speicher steht. Vermutung: Die App wertet fehlgeschlagene Supabase-Anfragen beim Start anders aus. Ob der
Fehler im Prüffall oder in der App liegt, ist offen. Für den Lenovo-Test ist das ohne Belang, weil dort echte Netzwerkanfragen laufen.
Offener Punkt für den Entwickler: Prüffall so anpassen, dass die Supabase-Anfragen nicht blockiert werden, oder die App-Reaktion untersuchen.
| `scanSecrets.mjs` | keine Zugangsdaten gefunden |
| Vollständige Software-Testsuite | **nicht gelaufen** (nicht Teil dieses Auftrags) |

### Befunde

1. **Behoben:** `messung.mjs` und der Startbefehl setzten den Datenordner fest auf `/home/user/kydon-daten`. Auf dem Lenovo
   gibt es diesen Ordner meist nicht. Jetzt gilt: `KYDON_DATEN`, sonst `/home/user/kydon-daten` wenn vorhanden, sonst `~/kydon-daten`.
   Auf diesem Rechner bleibt der Standard gleich.
2. **Behoben:** Läuft auf dem Port schon ein Server, antwortete er statt des eigenen Baus, und die Messung lief gegen
   einen fremden Bau (Verletzung der Übereinstimmung von App und Prüfstand). `messung.mjs` bricht jetzt vor dem Bau mit
   «Port … ist schon belegt» ab; Prüffall «Port-Schutz der Messung». Offen bleibt die Regel: Handablauf
   (`start-pixel-test.sh`), `vorschau` und `leistung` nutzen alle Port 4173 und dürfen nicht gleichzeitig laufen.
3. **Offen:** `scripts/pixel/install-wsl.sh` ruft `sudo apt-get` ohne Rückfrage auf. Das ist ein bestehendes Skript, das der
   Nutzer bewusst startet. Der Startbefehl ruft es nicht auf. Die Entscheidung, ob es Rückfragen bekommen soll, liegt beim Betreiber.
4. **Doppelt:** Die Gerätelogik steht in `messung.mjs` und in `start.sh`. Beide sind gleich, aber getrennt gepflegt.
5. **Gerätepfad:** `adb.exe` unter WSL2 und der Modus «mirrored» sind nie gelaufen. Die Anleitung beschreibt sie, geprüft ist nichts davon.
6. **Status-Aussage:** Der Satz «Smartphone-Vorbereitung nicht begonnen» steht im Repository nicht wörtlich. `docs/offen.md`
   (Zeile zu R13.22-P) führt die Vorbereitung als vorhanden. Diese Prüfung bestätigt das: Implementierung und Anleitung
   sind vorhanden. Gemessen wurde am Gerät noch nichts.

### Auswertungskonstanten (Vorschlag, nicht festgelegt)

Der Code nennt sie als `AUSWERTUNG` in `scripts/pixel/lib/bericht.mjs`, mit dem Hinweis «Festlegung der Auswertung».
Sie gelten erst nach Entscheidung des Betreibers:

- Bildrate: 20 Bilder/s, Median im Dauerlauf
- Speicher: obere 95-%-Grenze der Steigung ≤ 0,25 MB/min
- Dauerlauf mindestens 300 s; die ersten 60 s gelten als Einlauf

### Noch am Gerät zu prüfen

Siehe [pixel-lenovo-anleitung.md](pixel-lenovo-anleitung.md). Kurz: `einrichten`, `usb` (mit WSL2-Netzwerk «mirrored»),
`vorschau --nur-bau`, `kamera` (Sichtprüfung), `leistung`, `export`, `zusammenfassung`. Erst `--trocken`, dann echt.
