# Gegenprüfung `cloud/b-formelrest`

Stand 23.12.2026, geprüft an `ad2bc46c` gegen den Stand davor (`788900e3`), mit eigenen Zahlen. An der Behebung war diese Sitzung nicht beteiligt. **Nicht abgenommen.**

| Punkt | Urteil | Eigenes Beispiel (vorher → jetzt) |
|---|---|---|
| M-B53b Ausreisser bei Referenzwiederholungen | **Nein** | 70/90/100° wie verlangt: 70° fällt weg. Aber 50/50/100/100/100°: vorher 3 brauchbar, jetzt 0 von 5 |
| M-C78 Bildrate, 50 und 75 Hz | Ja, mit Folge | 50 → 50 (vorher 48), 75 → 75 (vorher 72); 48, 60, 72, 90, 120, 144 unverändert |
| M-D54 Wert auf dem ersten Bild | Ja | Werte 3/5/9 bei 0/1/2: bei 0 jetzt 3 (vorher leer); ausserhalb weiter leer |
| M-D73 Wochenrückblick nach Ortstag | Ja | New York, Sonntag 20:00: 1 Messung (vorher 0); Berlin, Montag 00:30 zählt zur richtigen Woche |
| M-D75 Median der Rumpfunruhe | Ja | Schritte 0,01 bis 0,06: 0,035 (vorher 0,04); ungerade Zahl unverändert |
| M-D86 119,999 s | Ja | getippt 1:59,999 zeigt 2:00 (vorher 1:60) |
| M-D86b negative Minuten | Ja | −1 min und 70 s: nicht speicherbar (vorher 10 s) |
| M-D87 zwei Dezimalkommas | Ja | «72,5–77,5 % 1RM» → 72,5 bis 77,5 (vorher 5 bis 5); «2,5–3,5 min» → 150 bis 210 s |
| M-D87b «2,5 min» | Ja | 150 s (vorher 120); «0,75 min» → 45 s (vorher 0) |
| M-C03 Tag der Beobachtung | Ja | Berlin, 00:30 Uhr: zählt zu heute (vorher gestern) |
| Übrige Ortstag-Stellen | **Nein**, eine neue Abweichung | siehe G-2; sonst 9 Zeitzonen × 11 Tage × 4 Uhrzeiten ohne Fehler |

## Offene Punkte

**G-1, M-B53b (mittel).** Der Median ohne den geprüften Versuch ist bei drei bis fünf Werten nicht robust: Zwei schwache Versuche ziehen ihn so weit herunter, dass auch die guten als Ausreisser gelten.

| Umfang in Grad | vorher | jetzt | schrittweise |
|---|---|---|---|
| 70, 90, 100 | alle drei | 90, 100 | 90, 100 |
| 50, 100, 100 | 100, 100 | keiner | 100, 100 |
| 50, 50, 100, 100, 100 | 100, 100, 100 | keiner | 100, 100, 100 |
| 55, 58, 95, 100, 102 | 95, 100, 102 | nur 95 | 95, 100, 102 |

Folge: Die Kalibrierung misslingt, und die App nennt bei guten Wiederholungen «Bewegungsumfang weicht stark von den übrigen ab». Vorschlag («schrittweise»): nur den Versuch mit der grössten Abweichung verwerfen, dann neu rechnen, solange mindestens drei übrig sind. Dasselbe gilt für die Dauer. Stelle: `src/domain/referenceReps.ts`, `evaluateReference`.

**G-2, Körpergewicht in der Vorschau (gering, neu).** `TestRunScreen.tsx:145` und `:171` fragen das Gewicht mit einem festen Zeitpunkt in Weltzeit ab (12 Uhr UTC). Seit `bodyWeightAt` den Ortstag nimmt, ist das ab UTC+12 der Folgetag. Im Browser, Zeitzone Auckland, 80 kg am 10.01. und 100 kg am 16.01., Kniebeuge 120 kg nachgetragen für den 15.01.: Vorschau 1,20, gespeichert 1,50 (vorher beide 1,50). Der gespeicherte Wert stimmt. Abhilfe: den Tag allein übergeben (`performedOn`).

**G-3, Folge von M-C78.** Die Bildrate gehört zur Gerätekennung. Wer an einem Bildschirm mit 50 oder 75 Hz schon Reaktionszeiten gemessen hat, beginnt damit eine neue Reihe; alte und neue Messungen gelten als verschiedene Geräte. Nicht umdeuten lässt sich das ohne Weiteres, denn 48 und 72 Hz gibt es auch wirklich. Es sollte in den Hinweisen zur Fassung stehen.

**Schon vorher so, nicht Teil des Auftrags:** «1:30 min» wird 60 s, «2 x 2,5 min» wird 120 s. «1,5» im Minutenfeld wird als 15 gelesen.

## Umfang

- Rechnungen auf beiden Ständen, Zeitfeld und Gewicht im Browser auf beiden Ständen (Chromium, Telefongrösse, Deutsch).
- Vorhandene Prüffälle auf `ad2bc46c`: 255 und 155 grün, Typprüfung grün. An den geänderten Dateien wurden nur die Markierungen «bekannter Mangel» entfernt und ein Fall ergänzt.
- Ein eigener Lauf blieb einmal beim Öffnen der Startseite hängen und lief beim zweiten Mal durch; Ursache nicht geklärt.
- Nicht geprüft: echte Kameraaufnahmen, echte Bildschirme mit 50 oder 75 Hz, kein Volllauf.
- Die drei vom Bau gemeldeten Reste (Altersklasse nach UTC-Jahr, Wochenbeginn auf dem Server, `compositionChange` ohne Aufrufer) wurden nicht nachgerechnet; dass `compositionChange` keinen Aufrufer hat, stimmt.

## Nachprüfung an `d7553ffa`

Nur G-1 und G-2, 23.12.2026. **Nicht abgenommen.**

- **G-1, Ausreisser: Ja.** 70/90/100 → 90, 100; 50/50/100/100/100 → 100, 100, 100; 55/58/95/100/102 → 95, 100, 102. Dasselbe bei der Dauer. 60/60/100/100 gilt jetzt als nicht eindeutig, mit eigenem Hinweis. 20 000 erzeugte Aufnahmen, in denen die guten Versuche (95 bis 105°) in der Mehrheit sind: kein guter verworfen, kein schlechter behalten. Sind die schwachen Versuche in der Mehrheit (dreimal 50, zweimal 100), gelten sie; das kann die Rechnung nicht erkennen.
- **G-2, Körpergewicht in der Vorschau: Ja.** Auckland, 120 kg für den 15.01.: Vorschau 1,50 (vorher 1,20). In vier Zeitzonen gilt am 15.01. das Gewicht vom 10.01., ab dem 16.01. das neue.
- **G-3:** Der Hinweis zur neuen Reihe erscheint nur beim selben Gerät und nur in der Richtung 48 → 50 und 72 → 75 Hz.

Läufe: 95 Prüffälle grün. Nicht geprüft: die Schwelle nach Welch (C-73), sie ist einer anderen Sitzung zugeteilt.
