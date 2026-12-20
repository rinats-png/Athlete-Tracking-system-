# R11 Prüfplan für Echtgeräte

Stand 20.12.2026 (R11.9). Dieser Plan enthält **alles, was sich nur am
echten Gerät prüfen lässt** — Kamera und Pose, Sensoren, Bildschirmleser,
Systemschriftgröße, Glas auf schwacher GPU, PWA-Installation, Offline,
Prozessabbruch, Bildschirmabschaltung, Netzwechsel, Push, Service-Worker-
Update, Hantel-m/s gegen Linearwegaufnehmer und Laufanalyse mit
120/240-Bilder/s-Video. Automatisch geprüft ist das jeweils nur strukturell
oder künstlich (`docs/r11/bewegungsanalyse.md`, `docs/redesign.md` R7).

Jeder Fall ist sofort abarbeitbar: Voraussetzungen, Schritte, erwartetes
Ergebnis, Messgröße, Abbruchkriterium und eine Protokollzeile zum Ausfüllen.
**Bestanden** heißt: erwartetes Ergebnis vollständig erfüllt, Messgröße im
Rahmen. **Abbruch** heißt: Fall sofort beenden, als «nicht bestanden»
protokollieren, Bildschirmfoto/Video sichern, nächsten Fall beginnen.

## 0. Rahmen

### 0.1 Geräte (Mindestsatz)

| Kürzel | Gerät | System/Browser | Warum |
|---|---|---|---|
| **I1** | iPhone mit 120-Hz-Bildschirm (z. B. iPhone 13 Pro oder neuer) | aktuelles iOS, Safari **und** installierte PWA | ProMotion (Bildrate der Erkennung), Zeitlupe 240 B/s, Push nur installiert |
| **I2** | älteres iPhone (z. B. iPhone SE 2. Gen./iPhone 11) | iOS ≥ 16.4 | schwache Leistung, 60-Hz-Bildschirm |
| **A1** | aktuelles Android-Mittelklasse/Oberklasse (z. B. Pixel 7/8) | Chrome aktuell | Referenz Android, Web Bluetooth |
| **A2** | **schwaches Android** (≤ 4 GB RAM, Einstiegs-GPU, z. B. Galaxy A1x/Moto E) | Chrome aktuell | Glas, Erkennung, Fehlerband-Rechenzeit |
| **T1** | Tablet (iPad mit Safari **oder** Android-Tablet mit Chrome) | aktuell | Breite, Hochkant/Quer, Kamera vorn |

Zubehör: Stativ oder Telefonhalter, Maßband, Hantel mit Wettkampfscheiben
(45 cm), **Linearwegaufnehmer** (z. B. GymAware, Vitruve, Tendo; Gerät mit
eigener Validierung), Laufband mit Geschwindigkeitsanzeige, Brustgurt
(Bluetooth-Herzfrequenzprofil), Stoppuhr, zweites Gerät zum Filmen des
Bildschirms (Bildschirmaufnahme genügt meist).

### 0.2 Bau und Konto

- Prüfbau aus `kydon-redesign` (Vorschaubau, `VITE_TRAINING_PLAN=preview`)
  **und** Normalbau (ohne Vorschau) — Fälle mit «Vorschau» nur im Vorschaubau,
  Fälle mit «Normalbau» in beiden.
- Über HTTPS ausgeliefert (Kamera, Mikrofon, Push, Service Worker und
  Bluetooth gehen nur über HTTPS). Lokal: `npm run build && npm run preview`
  hinter einem HTTPS-Tunnel; kein Produktivserver nötig, **kein Deployment
  ohne Freigabe**.
- Testkonto (kein echtes Athletenkonto), Abgleich an, eine zweite Sitzung
  auf einem anderen Gerät für Abgleichsfälle.
- Uhrzeit, Gerät, OS-Fassung, Browser-Fassung und App-Fassung (Profil →
  «Was ist neu»/Fassung) in jede Protokollzeile.

### 0.3 Protokoll

Jede Zeile in eine Kopie dieser Datei oder eine Tabelle übertragen:

`| Fall | Gerät | OS/Browser | Bau | Datum/Zeit | Prüfer | Ergebnis (bestanden/nicht/blockiert) | Messwert(e) | Bemerkung, Beleg (Foto/Video) |`

Schwere bei «nicht bestanden»: **kritisch** (Datenverlust, Sperre am Testtag,
falsches Urteil), **hoch** (Funktion fehlt, falscher Messwert ohne Hinweis),
**mittel** (Umweg nötig), **niedrig** (Darstellung).

---

## K. Kamera-Wiederholungszähler (Pose, Modell «lite»)

Einstieg: Training → Satz-Log einer Kniebeuge → Kamerasymbol, oder
`/plan/kamera`. Geräte: I1, I2, A1, A2, T1.

### K-1 Erstfreigabe, Verweigerung, Widerruf

- **Voraussetzung:** Kamerarecht für die Seite noch nie erteilt (Safari:
  Einstellungen → Safari → Kamera «Fragen»; Chrome: Website-Einstellungen
  zurücksetzen).
- **Schritte:** 1. Kamera öffnen → Abfrage **ablehnen**. 2. Zurück, erneut
  öffnen. 3. In den Systemeinstellungen erlauben, erneut öffnen. 4. Im
  laufenden Zählen (Stage «Kamera einrichten») über die Adressleiste/
  Systemeinstellungen das Kamerarecht **entziehen** (Chrome: Schloss-Symbol →
  Kamera blockieren; iOS: Einstellungen → Safari → Kamera «Ablehnen»).
- **Erwartet:** 1. «Kein Zugriff auf die Kamera.» + «Zähl wie gewohnt selbst …»
  + «Zurück zum Satz»; 2. dasselbe ohne Hängenbleiben; 3. Kamerabild,
  «Nur auf dem Gerät», Aufstellhilfe; 4. «Die Kamera wurde unterbrochen.»
  (neu in R11.9), bei bereits gezählten Wdh zusätzlich «Satz fertig · n».
- **Messgröße:** Zeit vom Öffnen bis Aufstellhilfe (s); kein Einfrieren > 3 s.
- **Abbruch:** App hängt, weißer Bildschirm oder Zähler friert ohne Hinweis ein.
- **Protokoll:** `| K-1 | | | | | | | t_bis_Aufstellhilfe= s | |`

### K-2 Kamera von anderem Programm belegt / Anruf

- **Voraussetzung:** K-1 Schritt 3 bestanden.
- **Schritte:** 1. Zählen starten (Ohne Haken zählen), 3 Wdh machen.
  2. Während des Zählens einen Videoanruf (FaceTime/WhatsApp) annehmen oder
  die System-Kamera-App öffnen. 3. Zurück in KYDON.
- **Erwartet:** Entweder läuft das Bild weiter oder «Die Kamera wurde
  unterbrochen.» mit «Satz fertig · 3»; nie ein still stehendes Bild mit
  weiterlaufender Zahl. «Satz fertig · 3» trägt 3 ins Satz-Log.
- **Messgröße:** übernommene Wdh-Zahl im Satz-Log.
- **Abbruch:** Gezählte Wdh verloren ohne Hinweis; App stürzt ab.
- **Protokoll:** `| K-2 | | | | | | | übernommen= | |`

### K-3 Zählgenauigkeit Kniebeuge seitlich (Referenz: Videozählung)

- **Voraussetzung:** Gutes Licht, Telefon auf Stativ auf Hüfthöhe, 2–3 m
  Abstand (Model Card: ≤ ~4 m), ganzer Körper im Bild, seitlich.
- **Schritte:** 1. Mit zweitem Gerät die Szene filmen. 2. Aufstellhilfe
  abwarten (alle vier Haken grün, «Bereit. Ich zähle mit.»). 3. Je 3 Sätze à
  10 Wdh: langsam (3 s runter/1 s hoch), normal, schnell. 4. Satz fertig.
  5. Wdh im Video von Hand zählen.
- **Erwartet:** Zahl = Videozählung ± 0 in ≥ 8 von 9 Sätzen, nie mehr als ±1.
  Ansage zählt mit. «Hüfte tiefer als Knie: x von n» plausibel.
- **Messgröße:** Abweichung je Satz (Wdh); Anteil exakter Sätze.
- **Abbruch:** Abweichung ≥ 3 in einem Satz bei erfüllter Aufstellhilfe.
- **Protokoll:** `| K-3 | | | | | | | Abweichungen= [ , , , , , , , , ] | |`

### K-4 Zählgenauigkeit weitere Übungen und Ansichten

- **Schritte:** wie K-3 je 2 Sätze à 8 Wdh für: Liegestütz (seitlich),
  Klimmzug (von vorn), Schulterdrücken (von vorn), Hampelmann (von vorn),
  Bizeps-Curl (seitlich), Kreuzheben (seitlich), Strecksprung (seitlich).
- **Erwartet:** wie K-3; Ansicht-Haken grün nur in der verlangten Ansicht
  («Die Kamera sieht dich nicht von der Seite …» sonst).
- **Messgröße:** Abweichung je Satz und Übung.
- **Abbruch:** Ansicht-Haken grün in falscher Ansicht; Abweichung ≥ 3.
- **Protokoll:** `| K-4 | | | | | | | Übung: Abw.= | |`

### K-5 Tempo und Tempoverlust gegen den Messfehler (R11.9)

- **Voraussetzung:** K-3 bestanden.
- **Schritte:** 1. Satz A: 8 Kniebeugen in **gleichem** Tempo (Metronom
  60/min: 2 s runter, 1 s hoch). 2. Satz B: 8 Wdh, letzte drei bewusst
  doppelt so langsam hoch (2 s).
- **Erwartet:** A: «Der Unterschied liegt bisher im Messfehler (±x
  Prozentpunkte) – ein Tempoverlust ist nicht erkennbar.» (keine Prozentzahl
  ohne Band). B: spätestens ab Wdh 7 «Tempoverlust im Satz bisher −y %
  (Messfehler ±x Prozentpunkte)» mit y > x. Balken als «Schätzung».
- **Messgröße:** x (Band) und y je Satz; Anzahl Sätze A mit Zahl statt
  «im Messfehler» (soll 0 von 3 sein).
- **Abbruch:** In Satz A erscheint eine Prozentzahl als Tempoverlust.
- **Protokoll:** `| K-5 | | | | | | | A: band= ; B: y= band= | |`

### K-6 Licht und Gegenlicht

- **Schritte:** 1. Raumlicht stark dimmen (Lux-App: < 30 lx). 2. Gegenlicht:
  Fenster/Lampe hinter der Person. 3. Je 1 Satz à 8 Kniebeugen.
- **Erwartet:** 1. Haken «Licht ausreichend» bleibt aus oder Zählung trotzdem
  korrekt. Wird gezählt, dann richtig oder erkennbar unsicher (Tempoverlust
  «nicht bestimmbar»/«im Messfehler»). iOS senkt bei Dunkelheit oft auf
  15 B/s — **seit R11.9 zählt der Zähler auch dann** (vorher blieb er bei 0).
  2. Gegenlicht: festhalten, ob der Licht-Haken grün wird, obwohl die Person
  dunkel ist (bekannte Lücke O4).
- **Messgröße:** Lux, Abweichung Wdh, Licht-Haken ja/nein.
- **Abbruch:** Zahl bleibt bei 0 trotz sichtbarem Skelett (Regression B2).
- **Protokoll:** `| K-6 | | | | | | | lx= ; Abw.= ; Haken= | |`

### K-7 Verdeckte Gelenke, zweite Person, Abstand

- **Schritte:** 1. Während eines Satzes geht eine zweite Person einmal durchs
  Bild. 2. Eine Wdh mit Handtuch vor den Knien. 3. Satz aus 5 m Abstand.
- **Erwartet:** 1. keine Zusatz-Wdh; 2. Wdh zählt oder fehlt (±1), aber
  ohne Dauer in «Letzte Wdh» und ohne Tempobalken (grauer Platzhalter,
  R11.9 `timed`); 3. Aufstellhilfe meldet fehlende Punkte oder Zählung
  bleibt ±1.
- **Messgröße:** Abweichung je Fall.
- **Abbruch:** zweite Person erzeugt ≥ 2 Zusatz-Wdh; Tempoverlust als Zahl
  nach verdeckter letzter Wdh.
- **Protokoll:** `| K-7 | | | | | | | Abw. 1/2/3= | |`

### K-8 Bildrate der Erkennung, ProMotion, Zeitbasis

- **Voraussetzung:** I1 (120 Hz) und A2.
- **Schritte:** 1. Safari/Chrome-Entwicklertools per Kabel (Safari Web
  Inspector / `chrome://inspect`) verbinden. 2. In der Konsole während des
  Zählens: `performance.now()` alle 10 s notieren und die Zahl der
  Erkennungen messen (Profiler: Aufrufe von `detectForVideo` je s).
- **Erwartet:** Erkennungen je s ≈ Kamerabildrate (meist 30, im Dunkeln 15),
  **nicht** 60/120 (R11.9: `requestVideoFrameCallback`). Keine Fehler
  «timestamp must be monotonically increasing» in der Konsole.
- **Messgröße:** Erkennungen/s, CPU-Anteil (Profiler), Gerätetemperatur
  nach 3 min (fühlbar/Thermo-App).
- **Abbruch:** Konsolenfehler der Erkennung; Erkennungen/s > Kamerabildrate.
- **Protokoll:** `| K-8 | | | | | | | det/s= ; CPU%= | |`

### K-9 Geräteauslastung und Fehlerband-Rechenzeit (schwaches Gerät)

- **Voraussetzung:** A2, I2; Akku > 50 %.
- **Schritte:** 1. 5 Sätze à 12 Wdh mit 60 s Pause, Kamera offen lassen.
  2. Im Profiler die Dauer des Rechenschritts nach jeder neuen Wdh messen
  (`cameraVelocityLoss`, lange Aufgabe nach dem Zählton). 3. Akkustand vor/
  nach, Temperatur, Bildruckeln.
- **Erwartet:** Rechenschritt je Wdh < 150 ms (A2), kein sichtbares Hängen
  der Vorschau; Akkuverbrauch < 10 %/10 min; keine Drosselungswarnung.
- **Messgröße:** ms je Wdh (Median, Max), % Akku, °C.
- **Abbruch:** Rechenschritt > 500 ms oder Bild friert > 1 s ein.
- **Protokoll:** `| K-9 | | | | | | | ms med/max= ; Akku= ; °C= | |`

### K-10 Bildschirmsperre, Hintergrund, Wiederaufnahme

- **Schritte:** 1. Beim Einrichten 2 min nichts tun. 2. Beim Zählen App in
  den Hintergrund (Startbildschirm), 10 s warten, zurück. 3. Seitentaste
  (Bildschirm aus), 10 s, entsperren.
- **Erwartet:** 1. Bildschirm bleibt an (Wake Lock). 2./3. Video läuft
  weiter (R11.9: `play()` bei Rückkehr) **oder** «Die Kamera wurde
  unterbrochen.» mit Übernahme. Nie stilles Standbild.
- **Messgröße:** Zustand nach Rückkehr (läuft/unterbrochen/Standbild).
- **Abbruch:** Standbild ohne Hinweis; gezählte Wdh verloren.
- **Protokoll:** `| K-10 | | | | | | | 2= ; 3= | |`

### K-11 Vorschau: Technikurteil nur nach Aufstellhilfe (Vorschaubau)

- **Schritte:** 1. Back Squat, Aufstellhilfe vollständig abwarten, 4 Wdh
  (2 tief, 2 hoch). 2. Neu öffnen, «Ohne Haken zählen», gleiche 4 Wdh.
- **Erwartet:** 1. «Tiefe nach IPF-Wettkampfregel: 2 von 4 Wdh erreicht» mit
  «Regel ungeprüft · Vorschau», Ansage «Tiefe … nicht erreicht» bei den
  hohen. 2. **Kein** Tiefenurteil, keine Tiefenansage (R11.9).
- **Messgröße:** Urteil korrekt je Wdh (Sichtprüfung am Video).
- **Abbruch:** Urteil nach «Ohne Haken zählen»; Urteil im Normalbau.
- **Protokoll:** `| K-11 | | | | | | | 1= ; 2= | |`

### K-12 Hochkant/Quer, Tablet, Vorderkamera

- **Schritte:** Auf T1 und I1 Zähler hochkant und quer öffnen, drehen
  während der Aufstellhilfe.
- **Erwartet:** Skelett liegt deckungsgleich auf dem gespiegelten Bild;
  Winkel stimmen (Seitenverhältnis), Knöpfe ≥ 44 pt erreichbar.
- **Messgröße:** Versatz Skelett–Körper (sichtbar ja/nein).
- **Abbruch:** Skelett deutlich versetzt oder seitenverkehrt.
- **Protokoll:** `| K-12 | | | | | | | | |`

---

## M. Laufanalyse aus Video (Modell «full»)

Einstieg: `/training/laufanalyse` (Trainingslog oder Analyse → Läufe).
Geräte: I1 (240 B/s), A1 (Zeitlupe 120/240 je nach Modell), A2.

### M-1 Referenzlauf 120 und 240 B/s gegen Laufband

- **Voraussetzung:** Laufband mit Anzeige, Stativ auf Hüfthöhe, 2,5–4 m
  seitlich, gutes Licht, kontrastreiche Schuhe. Bezugswerte: Schrittfrequenz
  per Zählung am Video (Zeitlupe, 30 s Ausschnitt, Schritte/min).
- **Schritte:** 1. Zeitlupe 240 B/s in der Kamera-App, 10 s bei 10 km/h und
  bei 14 km/h. 2. Dasselbe mit 120 B/s. 3. Je Video: «Video wählen»,
  Geschwindigkeit eintragen, auswerten.
- **Erwartet:** Bildrate in «Video» = 120 bzw. 240 (± 1) und «aus den
  Zeitstempeln der Bilder»; Kontaktzeit und Fußaufsatz **gezeigt** mit ±;
  «nicht validiert» über dem Ergebnis; Schrittfrequenz innerhalb ±Band der
  Videozählung; Schrittlänge ≈ v / (f/60).
- **Messgröße:** f_App, f_Zählung, Δf; Kontaktzeit (ms) ± Band; Fußaufsatz (°)
  und Klasse; erkannte Bildrate; Rechenzeit gesamt (s).
- **Abbruch:** Bildrate wird als 30 erkannt, obwohl Zeitlupe (Browser spielt
  Zeitlupe nicht mit allen Bildern ab → offen laut `docs/laufanalyse-app.md`);
  Δf > 2× Band.
- **Protokoll:** `| M-1 | | | | | | | fps= ; f= / ; CT= ± ; FS= ± ; t= s | |`

### M-2 Kontaktzeit gegen Referenz (wenn verfügbar)

- **Voraussetzung:** Kontaktmatte, Lichtschranke (z. B. OptoJump) oder
  Kraftmessplatte; sonst Bildzählung der Zeitlupe (Aufsatz–Abdruck, Bild für
  Bild).
- **Schritte:** 10 Kontakte des kameranahen Beins zeitgleich mit Referenz.
- **Erwartet:** Mittel der App innerhalb ±Band der Referenz.
- **Messgröße:** CT_App, CT_Ref, Δ (ms), Band (ms).
- **Abbruch:** Δ > 2× Band.
- **Protokoll:** `| M-2 | | | | | | | CT= / ; Δ= ms | |`

### M-3 30/60 B/s: Auslassen mit Grund

- **Schritte:** normales Video 30 B/s, 60 B/s auswerten.
- **Erwartet:** nur Schrittfrequenz; Kontaktzeit und Fußaufsatz «Nicht
  gezeigt: braucht mindestens 100 Bilder/s, dieses Video hat 30/60.»
- **Abbruch:** Kontaktzeit oder Fußaufsatz erscheint als Zahl.
- **Protokoll:** `| M-3 | | | | | | | | |`

### M-4 Schräge Kamera (R11.9)

- **Schritte:** Kamera ~30° schräg zur Laufrichtung, 240 B/s, auswerten.
- **Erwartet:** Hinweis «Die Kamera steht schräg …» **und** Fußaufsatz
  «Nicht gezeigt: Die Kamera stand schräg …» — keine Klasse.
- **Abbruch:** Klasse (Ferse/Mittelfuß/Vorfuß) erscheint bei Hinweis «schräg».
- **Protokoll:** `| M-4 | | | | | | | | |`

### M-5 Abstand > 4 m, zwei Personen, Gegenlicht

- **Schritte:** je ein 240-B/s-Video: 6 m Abstand; zweite Person im Bild;
  Gegenlicht.
- **Erwartet:** Fehler «keine Person/zu wenige Kontakte» oder Hinweise
  («unsicher erkannt»); keine Werte mit engem Band bei offensichtlich
  falscher Person.
- **Abbruch:** Werte der falschen Person ohne Hinweis.
- **Protokoll:** `| M-5 | | | | | | | | |`

### M-6 Unterbrechung während der Auswertung

- **Schritte:** Auswertung starten; 1. App in den Hintergrund 10 s; 2.
  Bildschirm aus 10 s; 3. «Abbrechen».
- **Erwartet:** 1./2. Auswertung läuft weiter oder endet mit ehrlicher Dauer
  («Ausgewertet x s», Warnung «kürzer als 5 s»; bekannte Lücke O3); 3. zurück
  zum Start, kein Hängen, Video freigegeben (Speicher).
- **Messgröße:** ausgewertete Dauer vs. Videolänge.
- **Abbruch:** App hängt; Ergebnis behauptet volle Dauer bei Teilauswertung.
- **Protokoll:** `| M-6 | | | | | | | Dauer= / | |`

### M-7 Rechenzeit, Speicher, offline

- **Schritte:** 1. A2: 15-s-Video 240 B/s auswerten, Zeit stoppen. 2.
  Flugmodus an, zweites Video auswerten (Modell schon geladen). 3. Erstes
  Laden im Flugmodus nach Cache-Löschen.
- **Erwartet:** 1. fertig ohne Absturz (Zeit protokollieren); 2. läuft
  offline; 3. «Die Erkennung ließ sich nicht laden.» (kein Hängen).
- **Messgröße:** Lesen (s), Fehlerband (s), Speicherwarnung ja/nein.
- **Abbruch:** Tab-Absturz («Diese Seite wurde neu geladen»).
- **Protokoll:** `| M-7 | | | | | | | Lesen= s ; Band= s | |`

### M-8 Speichern der Zusammenfassung

- **Schritte:** «Zusammenfassung speichern», App schließen, wieder öffnen;
  zweites Gerät nach Abgleich.
- **Erwartet:** Eintrag mit Datum, «nicht validiert», Fassung, ohne
  Vergleich; auf dem zweiten Gerät gleich; Löschen wirkt auf beiden.
- **Abbruch:** Eintrag fehlt nach Neustart oder Abgleich.
- **Protokoll:** `| M-8 | | | | | | | | |`

---

## H. Hantelweg

Einstieg: `/plan/hantelweg` oder Übungsdetail (Kniebeuge, Bankdrücken …).

### H-1 m/s gegen Linearwegaufnehmer (Freigabeprüfung, Vorschaubau)

Ziel: Messfehler bestimmen, danach `review` in `src/data/barPathValidation.ts`
mit Name und Datum (Freigabe durch den Auftraggeber).

- **Voraussetzung:** Linearwegaufnehmer an der Stange (Herstellerangabe
  Genauigkeit notieren), Stativ seitlich auf Hantelhöhe, Scheibenachse zur
  Kamera (Scheibe rund), Abstand so, dass die Scheibe ≥ 80 px hoch ist,
  60 B/s; Wettkampfscheibe 45 cm.
- **Schritte:** Kniebeuge und Bankdrücken, je 3 Lasten (≈ 50/70/85 % 1RM),
  je 1 Satz à 5 Wdh → 30 Wdh je Übung. Je Satz Video aufnehmen, Scheibe
  antippen, auswerten. Je Wdh mittlere konzentrische Geschwindigkeit App vs.
  Gerät notieren.
- **Erwartet:** Bland-Altman: systematische Abweichung und 95-%-Grenzen;
  App-Band (±) enthält die Gerätewerte in ≥ 95 % der Wdh. Tempoverlust je
  Satz App vs. Gerät.
- **Messgröße:** Bias (m/s), LoA (m/s), Anteil innerhalb Band, Δ
  Tempoverlust (Prozentpunkte).
- **Abbruch:** Scheibe in > 30 % der Bilder nicht gefunden («Die Scheibe war
  in vielen Bildern nicht zu erkennen») — Aufnahme wiederholen, nicht werten.
- **Protokoll:** `| H-1 | | | | | | | Übung= ; n= ; Bias= ; LoA= ; im Band= % | |`

### H-2 Ungünstige Aufnahmen

- **Schritte:** je 1 Satz: Kamera 20° schräg; 30 B/s; bunte Scheiben,
  teilverdeckt durch Ständer; Gegenlicht.
- **Erwartet:** Hinweise «oval», «unter 50 Bildern», «nicht zu erkennen»;
  relatives Tempo mit «Schätzung»; m/s nur im Vorschaubau mit «ungeprüft».
- **Abbruch:** m/s im Normalbau sichtbar.
- **Protokoll:** `| H-2 | | | | | | | | |`

### H-3 Aufnahme in der App (`capture`) und Video wählen

- **Schritte:** «Aufnehmen» (Rückkamera öffnet), 1 Satz, zurück; «Video
  wählen» aus Galerie (HEVC/H.264, iPhone-HDR-Video).
- **Erwartet:** beide öffnen; sonst «Dieses Video kann der Browser nicht
  öffnen.»
- **Protokoll:** `| H-3 | | | | | | | Format= | |`

---

## S. Weitere Sensoren

### S-1 Brustgurt (Web Bluetooth)

- **Geräte:** A1, A2 (Chrome); I1 (Safari) nur Hinweisprüfung.
- **Schritte:** Session Player → Puls verbinden; HRV-Messung `/hrv-messung`;
  Gurt während der Einheit 30 s ablegen, wieder anlegen; Bluetooth aus/an.
- **Erwartet:** Android: Gerätewahl, Puls je s, Abriss erkannt und neu
  verbunden oder Hinweis; iOS: Hinweis «nicht in Safari» vor dem Suchen.
- **Messgröße:** Puls App vs. Uhr/Gurt-App (bpm), Abrisse.
- **Abbruch:** iOS bietet Suche an und scheitert stumm; Werte > 230/< 30.
- **Protokoll:** `| S-1 | | | | | | | Δbpm= | |`

### S-2 GPS-Lauf

- **Schritte:** `/plan/lauf` 2 km auf bekannter Strecke (Laufbahn: 5 Runden
  400 m); Bildschirm zwischendurch aus.
- **Erwartet:** Strecke ± 3 %; gespeichert nur Strecke, Zeit, Runden, Puls —
  keine Spur.
- **Messgröße:** Strecke App vs. Soll.
- **Abbruch:** Lauf verloren nach Bildschirm aus.
- **Protokoll:** `| S-2 | | | | | | | km= / 2,0 | |`

### S-3 Mikrofon-Schlagzähler (Vorschaubau)

- **Schritte:** Rundenuhr, Probe mit 10 Schlägen, 1 Runde à 30 Schläge am
  Sack; dann Musik laut im Raum.
- **Erwartet:** Zahl ± 10 %, als «Schätzung»; Musik verfälscht → Zahl bleibt
  Schätzung, geht in kein Urteil.
- **Protokoll:** `| S-3 | | | | | | | n= /30 | |`

### S-4 Bewegungssensoren gesperrt

- **Schritte:** In der Konsole (Web Inspector / `chrome://inspect`)
  `window.addEventListener('devicemotion', e => console.log(e))` eingeben,
  Telefon bewegen.
- **Erwartet:** keine Ereignisse (Permissions-Policy `accelerometer=()`).
  KYDON misst Sprünge nicht mit dem Telefon; Flugzeit nur als Eingabe vom
  Messgerät.
- **Protokoll:** `| S-4 | | | | | | | | |`

---

## L. Bildschirmleser und Systemschriftgröße

### L-1 VoiceOver (I1, T1) und TalkBack (A1)

- **Voraussetzung:** Bildschirmleser an, Rotor/Navigation nach Überschriften.
- **Schritte:** Anmelden → Heute → Test erfassen (Dezimaleingabe!) →
  Satz-Log mit ±-Knöpfen → Kamerazähler öffnen und «Zurück zum Satz» →
  Laufanalyse-Start → Profil → Abgleich-Schalter.
- **Erwartet:** jede Bedienung hat einen sprechenden Namen in der
  Systemsprache; Dezimalfeld als «Wert einstellen/Spinbutton» mit Wert;
  Zahl im Kamerazähler wird angesagt (`aria-live`); Dialoge fangen den
  Fokus und geben ihn zurück; keine Falle.
- **Messgröße:** Zahl der Stellen ohne Namen/mit falschem Namen; Zeit für
  den Ablauf.
- **Abbruch:** Ablauf nicht abschließbar ohne Sehen.
- **Protokoll:** `| L-1 | | | | | | | Befunde= | |`

### L-2 Systemschriftgröße groß (iOS «Größerer Text» max., Android 200 %)

- **Schritte:** Kernrouten Heute, Woche, Test, Satz-Log, Profil, Preise,
  Kamera-Einrichten, Laufanalyse-Ergebnis.
- **Erwartet:** kein abgeschnittener Text, kein waagerechtes Scrollen,
  Knöpfe brechen um; Dock lesbar.
- **Messgröße:** Zahl der Überläufe.
- **Abbruch:** Bedienelement nicht erreichbar.
- **Protokoll:** `| L-2 | | | | | | | Überläufe= | |`

### L-3 Transparenz reduzieren / Bewegung reduzieren

- **Schritte:** iOS: Bedienungshilfen → Transparenz reduzieren, Bewegung
  reduzieren; Android: Animationen entfernen.
- **Erwartet:** Glas wird zu fester Fläche, Übergänge ohne Bewegung.
- **Protokoll:** `| L-3 | | | | | | | | |`

---

## P. Glas und Leistung (schwaches Android)

### P-1 Bildlauf und Glas auf A2

- **Schritte:** Chrome-Entwicklertools (Performance, per Kabel) auf Heute,
  Woche, Ernährung, Übungsdatenbank, hell und dunkel; je 10 s schnell
  scrollen. Zusätzlich Akku/Temperatur nach 10 min Nutzung.
- **Erwartet:** p95 Bildzeit ≤ 33 ms, kein Bild > 100 ms; kein Flackern der
  Glasflächen; Text bleibt scharf.
- **Messgröße:** Mittel/p95/Max Bildzeit (ms), verworfene Bilder.
- **Abbruch:** p95 > 50 ms → Befund «Glas auf schwacher GPU», Ausweichregel
  (feste Fläche) vorschlagen.
- **Protokoll:** `| P-1 | | | | | | | mittel/p95/max= | |`

### P-2 Kaltstart

- **Schritte:** App aus dem Speicher entfernen, Startzeit bis «Heute»
  bedienbar (Stoppuhr), mit und ohne Netz.
- **Erwartet:** ≤ 3 s (A1), ≤ 5 s (A2) mit Cache.
- **Protokoll:** `| P-2 | | | | | | | t= s | |`

---

## I. PWA-Installation und Service-Worker-Update

### I-1 Installation

- **Schritte:** iOS Safari: Teilen → «Zum Home-Bildschirm»; Android Chrome:
  «App installieren»; Tablet ebenso. Starten vom Symbol.
- **Erwartet:** Symbol/Name korrekt, Vollbild ohne Browserleiste, Safe-Area
  oben/unten frei, Statusleiste lesbar hell/dunkel; Anmeldung bleibt.
- **Protokoll:** `| I-1 | | | | | | | | |`

### I-2 Update einer bestehenden Installation

- **Voraussetzung:** installierte Fassung N; Fassung N+1 auf dem Prüfserver
  bereitstellen (sichtbare Änderung, z. B. «Was ist neu»-Kennung).
- **Schritte:** 1. App in den Hintergrund und zurück (Prüfung beim
  Vordergrund). 2. Alternativ App neu starten. 3. Während eines laufenden
  Testtags/Satz-Logs bereitstellen.
- **Erwartet:** neue Fassung spätestens nach Rückkehr in den Vordergrund
  bzw. Neustart; **kein Neuladen mitten im Testtag** (Regel 8), keine
  verlorenen Eingaben; danach offline wieder voll nutzbar.
- **Messgröße:** Zeit bis neue Fassung; Eingaben erhalten ja/nein.
- **Abbruch:** Datenverlust oder Neuladen während Eingabe.
- **Protokoll:** `| I-2 | | | | | | | t_update= ; Eingaben= | |`

---

## O. Offline, Prozessabbruch, Bildschirm, Netzwechsel

### O-1 Flugmodus beim Messen (Regel 3)

- **Schritte:** Flugmodus an; Test erfassen, Satz-Log, Tagebuch; App
  schließen und öffnen; Flugmodus aus.
- **Erwartet:** alles offline erfassbar; nach Netz automatischer Abgleich;
  zweites Gerät zeigt die Einträge; keine Doppelungen.
- **Messgröße:** Einträge vorher/nachher je Gerät.
- **Abbruch:** Eintrag verloren oder doppelt.
- **Protokoll:** `| O-1 | | | | | | | n lokal/Server= | |`

### O-2 Prozessabbruch mitten in der Eingabe

- **Schritte:** Mitten im Satz-Log bzw. laufender Einheit App aus der
  Übersicht wischen (iOS) / «Beenden erzwingen» (Android); neu öffnen.
- **Erwartet:** Einheit wiederhergestellt oder als vergessene Sitzung
  angeboten; bereits bestätigte Sätze erhalten.
- **Abbruch:** bestätigte Sätze verloren.
- **Protokoll:** `| O-2 | | | | | | | | |`

### O-3 Bildschirmabschaltung

- **Schritte:** Testtimer und Kamerazähler laufen lassen ohne Berührung;
  Rundenuhr 10 min mit gesperrtem Bildschirm.
- **Erwartet:** Timer/Zähler: Bildschirm bleibt an (Wake Lock); Rundenuhr
  nach Entsperren mit richtiger verstrichener Zeit.
- **Messgröße:** Zeitabweichung Uhr vs. Stoppuhr (s).
- **Protokoll:** `| O-3 | | | | | | | Δt= s | |`

### O-4 WLAN ↔ Mobilfunk während des Abgleichs

- **Schritte:** 20 Einträge offline anlegen, WLAN an, nach 1 s WLAN aus und
  Mobilfunk an; dann umgekehrt; Funkloch (Aufzug).
- **Erwartet:** Abgleich setzt fort, keine Doppelungen, Statusanzeige
  korrekt, kein Fehlerdialog-Sturm.
- **Messgröße:** Einträge Server = lokal.
- **Abbruch:** Einträge doppelt/fehlend.
- **Protokoll:** `| O-4 | | | | | | | lokal/Server= | |`

---

## N. Push

### N-1 Erlauben und Probenachricht

- **Voraussetzung:** iOS nur installierte App, ab 16.4; Android Chrome.
- **Schritte:** `/verlauf/erinnerungen` → Push erlauben → Probenachricht;
  App geschlossen, Bildschirm gesperrt.
- **Erwartet:** Nachricht innerhalb 1 min, Tippen öffnet die richtige
  Seite; Themen einzeln schaltbar.
- **Messgröße:** Zustellzeit (s).
- **Protokoll:** `| N-1 | | | | | | | t= s | |`

### N-2 Verweigert, entzogen, zwei Geräte

- **Schritte:** Erlaubnis ablehnen; in Systemeinstellungen entziehen;
  zweites Gerät anmelden.
- **Erwartet:** klare Anzeige «aus», kein Wiederholungsdialog; jedes Gerät
  eigene Themen; Abmelden entfernt das Gerät.
- **Protokoll:** `| N-2 | | | | | | | | |`

### N-3 Fällige Nachmessung / Termin (Server-Zeitplan)

- **Schritte:** Test mit Fälligkeit heute anlegen; auf die nächste volle
  Stunde + 7 min warten.
- **Erwartet:** genau eine Meldung, ohne Testnamen/Werte im Text.
- **Protokoll:** `| N-3 | | | | | | | | |`

---

## Abschluss

- Befunde mit Schwere, Fall, Gerät und Beleg nach `docs/offen.md`
  übertragen.
- Für H-1 und M-1/M-2 die Rohdaten (CSV je Wdh/Kontakt) im Repo unter
  `docs/r11/messungen/` ablegen (ohne Videos mit erkennbaren Personen, nur
  mit Einwilligung).
- Freigaben (z. B. `BAR_PATH_VALIDATION.review`) setzt nur der Auftraggeber
  mit Name und Datum.
