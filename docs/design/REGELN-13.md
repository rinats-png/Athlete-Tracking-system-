# Gestaltungsregeln zu Auftrag 13

Ergänzt [17B-UMSETZUNG.md](17B-UMSETZUNG.md) (Farben, Schrift, Masse bleiben gültig). Jedes Arbeitspaket bekommt nur Abschnitt 1 und seinen eigenen.

## 1. Für alle

1. **Eine Frage je Ansicht.** Der erste Bildschirm (390 × 844) beantwortet sie: eine grosse Aussage, eine Haupttaste. Alles Weitere darunter, Vertiefung in `Disclosure`.
2. **Rhythmus statt Kartenstapel.** Nie mehr als zwei gleiche weisse Karten hintereinander. Abwechseln: Bildkarte, dunkle Wertkarte, flache Liste direkt auf dem Grund (`RowGroup flat`), breite Zahl ohne Karte. Keine Karte in einer Karte.
3. **Zahl vor Text.** Werte 28–52 px, Einheit halb so gross, Aussage 15–17 px, Fussnote ab 12 px.
4. **Alltagssprache.** Verfügbare Vergleichswerte (statt Referenzabdeckung), Deine bisherigen Messungen (Datenbasis), Mit wem du verglichen wirst (Referenzgruppe), So wurde gemessen (Messprotokoll), Wie genau ist das Ergebnis? (Messunsicherheit), Leistungsbereich (Achse, Dimension), Dein Ergebnis (Leitwert). «Unbelegt» wird durch den Grund ersetzt. Pflicht- und Warntexte behalten ihren Wortlaut.
5. **Fehlendes klein.** Fehlt ein Vergleich, eine Zeile mit Grund und nächstem Schritt, keine Hinweisfläche. Hinweise zur Sicherheit bleiben, wo und wie sie sind.
6. **Leer heisst nächster Schritt.** Keine Null, kein leeres Diagramm, kein «–» als Wert.
7. **Nie:** Punktwert 0–100, Gesamtnote, Rangfolge von Fähigkeiten, zwei Bezugsgrössen ohne Kennzeichnung, Prozente verschiedener Tests nebeneinander als Länge, «besser/schlechter» ohne `domain/change.ts`. Keine neue Fachlogik in `features`.
8. **Bilder.** Hell zuerst: `sportArt()` (hell/dunkel). Testbilder laufen über die Klasse `k-testbild` (Grünstimmung). Kein Motiv zweimal auf einem Bildschirm; Bereiche («Kraft testen») bekommen Symbole, keine Testbilder.
9. **Bewegung** nur 150–300 ms, nur `transform`/`opacity`, aus bei `prefers-reduced-motion`.
10. **Breiten.** 320 bis 1920. Ab 1024 px echte Spalten (Hauptspalte und Seitenspalte), keine gestreckte Telefonansicht. Ziele ab 44 px, Fokus sichtbar, Kontrast AA.
11. **Startpaket** nicht vergrössern: Neues in `lazy`, Texte nur für den ersten Bildschirm in `<lang>.json`, sonst `<lang>.extra.json`. Alle acht Sprachen.
12. Prüfkennungen (`data-testid`) und Funktionen bleiben. Ändert sich ein Prüffall, weil der Text bewusst anders ist: Erwartung nachführen, nie abschwächen, im Bericht nennen.
13. Prüffälle `tests/abnahme-*` ändert der Bauende nie; wird einer rot, melden.
14. Kein Schwerpunkt und keine Reihenfolge aus Gruppenvergleich oder Achsenabstand (Entscheidung zur Stärken-Analyse). `domain/meaning` nie statisch in eine Startansicht einbinden (zieht alle Testanleitungen mit).
15. Liegt bei anderen Sitzungen: `lib/store`, `lib/supabase`, `domain/sync*`, SetLogger, Testtag-Rettung, Methodensperre, `StaerkenListe`, `features/analysis`, `features/overview/OverviewScreen` und `LeverPanel`, `domain/{staerken,insights,evaluation,meaning}`.

## 2. Start

Frage: Wo stehe ich, was tue ich heute? Reihenfolge: Begrüssung mit Sportart, Hauptkarte (Sportmotiv hell, eine Taste), «Deine Entwicklung» (höchstens drei Tests mit Wert, kleiner Linie, Aussage), nächster Test, Ziel, Training heute, Woche. Lagen der Hauptkarte in dieser Rangfolge: offene Messung, erster Besuch, erste Messung vorhanden, Wettkampf in höchstens 14 Tagen, Wiederholung fällig, Wiedereinstieg nach langer Pause, Training geplant, Ziel, aktueller Stand. Datenlage und Abdeckung wandern nach unten in eine Zeile.

## 3. Diagnostik

Frage: Was kann ich heute messen? Oben die eigene Sportart mit zwei bis vier Einstiegstests samt Zeitaufwand und Gerät, dann «Womit kannst du testen?» (ohne Geräte, zu Hause, Studio, Platz, Verein) aus vorhandenen Katalogangaben, dann Fähigkeiten mit Symbolen. Filter nur, wo der Katalog das Merkmal wirklich führt.

## 4. Messergebnis

Reihenfolge aus Auftrag 7. Dunkle Wertkarte: Testname, Wert 52 px, **ein Kernsatz** in Alltagssprache, der aus dem Urteil der Fachlogik kommt (erste Messung, zu klein zum Beurteilen, belegt besser/schlechter, bestätigt, Schwankung unbekannt), dann Verlauf. Danach Entwicklung, Vergleich, Ziel, nächster Schritt, Training, zuletzt aufklappbar Methodik und Quellen. Ruhige Rückmeldung bei erster Messung, Bestwert, Ziel, bestätigtem Fortschritt.

## 5. Leistungsprofil

Das Erkennungsbild von KYDON: der **Fächer**, ein Kreissektor je Leistungsbereich in einer dunklen Wertkarte, je Ansicht eine Bezugsgrösse (Vergleich, Entwicklung, Ziele, Bestwert), die darüber in Worten steht. Entwicklung hat drei Stufen (schlechter, im Bereich der Schwankung, besser) um den Ring «dein Ausgangswert»; erste Messung = Ring mit Punkt; nicht gemessen = feiner Umriss. Keine verbundene Fläche. Jeder Sektor ist eine Taste und öffnet seinen Bereich: Tests mit Wert gross, eigener Linie, Aussage, Weg zur Messung. Darunter dieselben Bereiche als Liste (gleichwertige Textfassung). Angaben zu Datenlage und Quellen ans Ende.

## 6. Training

Frage: Womit fange ich an? Oben eine Bildkarte mit der Einheit des Tages oder freiem Training und Starttaste, dann Schnellstarts, Woche, Wege (eigener Plan, fertige Pläne, Übungen). Übungsbilder gross und auf hellem Grund. Satzbestätigung bei unveränderten Werten mit einem Tipp.

## 7. Trainer

Frage: Was ist heute bei meinen Athleten wichtig? Oben eine Zeile Kennzahlen (Athleten, fällige Messungen, nächster Testtag, belegte Veränderungen), nur was nicht null ist. Dann «Heute wichtig»: Liste mit Person, Grund, Handlung. Dann Athletenkarten mit Sportart, letzter Messung, Entwicklung, nächster Messung. Ab 1024 px Liste links, Person rechts. Keine Rangliste, keine Gesundheitsdaten ohne Einwilligung.
