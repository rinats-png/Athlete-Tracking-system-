# Internes R13-Dashboard

Nur lokal, nur lesend, nie im App-Produktionsbau (Prüffall `tests/r13Werkzeuge.spec.ts`).
Es zeigt ausschließlich Zahlen, Tabellen und Balken aus **aggregierten** JSON-Berichten. Bilder aus
Datensatzvideos enthält es nicht, und es dürfen keine hinein (die Aufnahme `aufnahme.mjs` bricht ab, sobald
die Seite ein `<img>`, `<video>` oder `<canvas>` enthält).

## Start

```bash
npm run motion:dashboard                                  # http://127.0.0.1:5180/
node tools/motion-validation/dashboard/serve.mjs --port 5181
KYDON_BERICHTE=/pfad/a:/pfad/b npm run motion:dashboard   # andere Berichtsordner
KYDON_DATEN=/anderer/ort npm run motion:dashboard         # anderer Datenordner (Standard /home/user/kydon-daten)
```

Bildschirmaufnahme hell und dunkel (prüft dabei jede Ansicht auf Konsolenfehler), Ziel außerhalb des Repos:

```bash
node tools/motion-validation/dashboard/aufnahme.mjs --url http://127.0.0.1:5180/   # → $KYDON_DATEN/_ergebnisse/r13-20d/
```

Prüffall für den Loader (synthetisch, Beispieldaten):

```bash
KYDON_NO_SERVER=1 npx playwright test tests/r13Dashboard.spec.ts --project=phone
```

## Berichtsquellen

Standard (überschreibbar mit `KYDON_BERICHTE`, Einträge durch `:` getrennt):

| Quelle | Inhalt |
|---|---|
| `$KYDON_DATEN/_ergebnisse/berichte/*.json` | Berichte der Pakete K, C, B, H (Feld `art`) |
| `$KYDON_DATEN/_ergebnisse/r13-20v/*/bericht.json` | Mehrfach-Prüfsatz je Variante (V, K, C); nie `faelle.json` |
| `$KYDON_DATEN/_ergebnisse/r13-20h/geraet/*.json` | Gerätemessungen von H |
| `$KYDON_DATEN/_ergebnisse/pixel/*/pixel-messung.json`, `…/r13-20-modelle-pixel.json` | Pixel-Messung (R13.22-P, `scripts/pixel/pixel-messung.sh`): Ziele «erreicht / nicht erreicht / nicht gemessen» und Gerätemessung im H-Format; Simulationsläufe sind gekennzeichnet |
| `docs/r13/*.json`, `docs/r13/mehrfach/*.json` | kleine, aggregierte Repo-Kopien, Kennzahlen und Kennzeichnung |

Nur Dateien mit Feld `art` werden geliefert. Findet der Server keinen Bericht, zeigt das Dashboard die
**synthetischen** Beispieldaten aus `beispiel/` (deutlich gekennzeichnet) und die echte Kennzeichnung.

## Reiter

- **Vergleich aller Verfahren** (`vergleich.js`, R13.20-D): Stand aller Pakete, Zielerreichung (Auftrag
  R13.20 Punkt 9), Vergleichstabellen, Alt/neu, Modellvergleich H, Rechtslage der Modelle, «Nicht im Vergleich».
- **Einzelberichte** (`app.js`): Übersicht, Verwechslungsmatrix, Verfahrensvergleich, Alt/neu, Winkelverlauf,
  Videos – je Bericht wie bisher.

Ansichten im Vergleich: je Herkunft, je Datensatz, je Person, je Übung/Regel, je Fehlerkategorie
(Pose/Regel/Zählung/Winkel/Zeit/Perspektive), Rechenaufwand. Jede Zahl trägt n (als k/n, wo bekannt), ein
95-%-Intervall mit Art (Wilson aus dem Bericht, Wilson im Dashboard aus k/n, Bootstrap über Personen) oder
«nicht angegeben», Herkunft und Evidenz (real / real verändert / synthetisch / nur Marker), Abstimmung
(Entwicklung, Kalibrierung, Testgruppe einmalig, unabhängig) und die Rechtsstufe des Modells. Grundlinien
(konstant 1, Median der Entwicklung, Zufall) stehen in derselben Tabelle: gestrichelte, kursive Zeile,
Kennzeichen «Grundlinie», Quadrat statt Punkt; «Δ» vergleicht mit der besten Grundlinie auf denselben Daten.
Status steht immer als Text mit Zeichen (✓ ? × –), nie nur als Farbe.

## Zielerreichung

| Status | wann |
|---|---|
| erreicht | Intervall ganz jenseits des Ziels **und** unabhängige Daten (derzeit keine) |
| nicht nachweisbar | Wert erfüllt das Ziel, aber Intervall reicht darüber, kein Intervall, oder nur abgestimmte Daten |
| nicht erreicht | Wert verfehlt das Ziel |
| nicht gemessen | keine Zahl im Bestand (z. B. Pixel 10 Pro XL) |

Erreicht eine Grundlinie das Ziel ebenso, steht «nicht trennscharf» dabei.

## Formate

- `mehrfach` (`kydon.r13-20.mehrfach.v1`, `tools/motion-validation/mehrfach/`): positiv/negativ/verwandt je
  Herkunft, `gesamt` und `je` {quelle, kategorie, uebung, perspektive, gruppe, person, regel}, Grundlinien je Quelle.
  Varianten `kydon-aktuell` und `vor-r12-19` speisen Alt/neu.
- `verfahrensvergleich`: gelesen nach Dateiname (K `r13-20k-*`, C `r13-21c-*`, B `r13b-{m,o}-*-verfahren`)
  oder als H, wenn der Dateiname mit `r13-20-modelle` beginnt, der Titel mit «R13.20-H» oder das Feld `format`
  mit `kydon.modelle.`. **H erscheint dadurch von selbst**, sobald seine Berichte in einer Quelle liegen;
  erwartete, noch fehlende H-Ausgaben stehen als «ausstehend». Unbekannte Verfahrensvergleiche erscheinen unter
  «Nicht im Vergleich» mit Grund – nichts wird geschätzt.
- `kennzahlen` (`docs/r13/r13-20d-kennzahlen.json`): aus den Paketdokumenten übernommene Zahlen (X1, X2, B2), je
  Zeile mit Quelle (Dokument und Abschnitt).
- `kennzeichnung` (`docs/r13/r13-20d-kennzeichnung.json`): Paketstand, Aussage zur unabhängigen Prüfung,
  Modellrechte (Muster → Stufe), Ziele, erwartete H-Ausgaben. **Pflegen**, wenn ein Paket fertig wird
  (`pakete.<P>.stand`), eine Rechtslage sich ändert oder H weitere Ausgaben liefert.
