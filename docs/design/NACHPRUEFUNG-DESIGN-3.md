# Nachprüfung Design 3

Unabhängig, nichts davon gebaut. Stand `13031b78`, fertiger Bau, Chromium (Telefonprojekt), nur erfundene Daten, `src/` unverändert.
Umfang: Reste N1 und N5 aus `NACHPRUEFUNG-DESIGN-1.md`, Rückschritte durch `13031b78`, Betreiberentscheid «eine gemeinsame fachliche Datenquelle».

## Teil A: Urteil je Ansicht

| Ansicht | Urteil | Grund |
|---|---|---|
| 001 Start | bestanden mit Mängeln | N1-Rest behoben. Offen: E5 (ruht), N4 (S3) |
| 007 Ergebnis | bestanden mit Mängeln | N1-Rest behoben. Offen: M14 (S3, Aktion weit unten, nicht neu gemessen) |
| 013 Test vorbereiten | bestanden | N1-Rest und N5 behoben |
| 056 Leistungsprofil | **nicht bestanden** | N1-Rest behoben, aber E1 und E2, beide neu durch `13031b78` |

| Punkt | Ergebnis | Beobachtung über die Oberfläche |
|---|---|---|
| N1 Datum korrigieren | behoben | CMJ 38, 39, 41 an drei Tagen, die letzten beiden auf den ersten Tag gelegt: drei verschiedene Zeiten, genau ein Ausgangswert, 001, 013 und 056 zeigen 41 |
| N1 CSV | behoben | Messung von gestern, dazu zwei CSV-Zeilen desselben Tags: gleiche Prüfung, überall 41 |
| N5 | behoben | Zwei Abbrüche nach gültigem Wert: «2 andere Messungen zählen hier nicht mit. Der Versuch wurde abgebrochen.» Bei Mehrzahl passt der zweite Satz sprachlich nicht (Hinweis, S3) |

Gruppentest und Kiosk (fest 12:00, bekannt) ändern keines der vier Urteile. So gespeicherte Messungen erscheinen aber auch auf diesen Ansichten; das ist hier nicht nachgestellt.

## Teil B: eine gemeinsame Quelle

**Ergebnis: nur teilweise erfüllt.** Die Listen auf Analyse, Übersicht, Leistungsprofil und Bericht sowie die Entwicklungsmöglichkeiten beim Trainer kommen aus `staerken.ts`. Andere Stellen rechnen weiter eigenständig, und Ansichten widersprechen sich.

### Wer noch eigenständig rechnet

| Stelle | Folge |
|---|---|
| Start, Ziel: `startFocus.ts:60` (`openGoal`) | kennt weder Höchstalter noch unklare Messverfahren: Widerspruch, E2. In `offen.md` als offen vermerkt |
| Start und Leistungsprofil, Veränderung: `performanceView.ts` (`recentChanges`) | kennt kein Höchstalter: Widerspruch, E1. In `offen.md` nicht vermerkt |
| «Offen zur Anforderung»: `requirementGap.ts` | Schwerpunkt aus Gruppenvergleich, E5. In `offen.md` als offen vermerkt |
| Leistungsprofil, Ansicht «Ziele»: `profilBezug.ts` (`goalRows`) | zeigt ein altes Ziel weiter; gleicher Widerspruch wie E2 |
| Trainer «Verlauf fällt» (`coach.ts:83`), Hinweisregel `performance_regression` (`insightEngine.ts:314`) | andere Frage (Verlauf über mehrere Messungen) mit eigener Bezeichnung. Kein Widerspruch beobachtet; nur gelesen und in der Fachlogik mit drei Reihen geprüft |

`largestRegression` ist an die gemeinsame Quelle gebunden und nennt nur eine Teilmenge (Messungen mit nötiger Geräteangabe).

### Mängel

**E1 (S1, neu durch `13031b78`): dieselbe Seite sagt «schlechter» und «Kein belegter Rückschritt».**
Nachstellen: 30 m Sprint 4,00 / 4,01 / 4,00 / 4,01 / 4,80 s, die letzte vor 150 Tagen. `/performance`: Karte «Neueste belegte Veränderung» nennt den Sprint, darunter «Rückschritt über dem Messfehler: Kein belegter Rückschritt.»
Ursache: `staerken.ts` lässt Messungen über dem Höchstalter weg (Vorgabe 120 Tage, einstellbar ab 14); `Schwerpunkte.tsx:53` macht aus der leeren Liste eine Verneinung.

**E2 (S1, neu durch `13031b78`): «Keine offenen Ziele.» bei offenem Ziel.**
a) Alte Messung: 10 m 2,2 s vor 160 und 2,1 s vor 130 Tagen, Ziel 1,8 s. Start: «Ziel 1,8 s · Stand 2,1 s»; `/performance`: «Keine offenen Ziele.»
b) Ohne alte Messung: 30 m einmal mit Lichtschranke, einmal von Hand, Ziel 3,9 s. Start zeigt das Ziel, `/performance` verneint es (`staerken.ts` überspringt `variantUnclear`).
Stelle: `Schwerpunkte.tsx:71`. Gegenprobe: `focusWithoutComparison` aus `934b2fe3` liefert mit denselben Daten Rückschritt und beide Ziele, der neue Stand nichts.

**E3 (S2): Aufforderung, ein Ziel zu setzen, das es schon gibt.**
Daten wie E2a, dazu zwei frische CMJ. `/analyse` und `/uebersicht`: «… Setze bei einem Test ein Ziel.» (`staerken.ts`, `naechsterSchritt`). Die Regel ist älter; bis `934b2fe3` stand das offene Ziel aber im Feld daneben.

**E4 (S2, vorbestehend): ein Abbruch nimmt ein erreichtes Ziel zurück.**
30 m 4,3 s, dann 3,8 s bei Ziel 3,9 s: Stärke. Danach ein abgebrochener Versuch: keine Stärke mehr, nächster Schritt «Wiederhole einen Test»; die Ziel-Rechnung (`goalRows`) sagt weiter 100 %, erreicht. `staerken.ts` lässt aus dem Stand davor nur `moeglichkeit` und `gehalten` durch. Das widerspricht der eigenen Regel in `protocolMatch.ts` («er erfüllt nichts und ersetzt nichts»). In der Fachlogik geprüft.

**E5 (S2, ruht): Schwerpunkt aus Gruppenvergleich.**
Mit eingesetzter Prüf-Referenz (30 m, Judo, 4,7 s, Perzentil 38): `athleteToday` nennt «Offen zur Anforderung: Schnellkraft», `staerken.ts` nennt keine Entwicklungsmöglichkeit, auch bei nicht geprüfter Referenz. Betroffen sind Start, Leistungsprofil, Analyse, Übersicht, Trainingsplan und Gruppenübersicht. Der Text auf dem Start spricht bei mehreren Achsen ausdrücklich vom «Schwerpunkt». Heute für Nutzer nicht sichtbar: Mit den ausgelieferten Referenzen ergab ein Durchlauf (alle Tests, alle Disziplinen, 16 Werte je Feld, Mann, eine Messung) keine eingestufte Achse. Das Verbot im Entscheid ist damit im Code nicht umgesetzt.

### Geprüfte Lagen

| Lage | Ergebnis |
|---|---|
| Veraltete Messung mit offenem Ziel | **Information geht verloren**: E1 bis E3. Es bleibt «Wieder zu testen» mit Datum, ohne Ziel und ohne Rückschritt; ohne Erinnerungen entfällt auch das (gelesen, `dueTests`). Dass alte Messungen keinen Schwerpunkt geben, ist vertretbar; dass die Seite ihn verneint, nicht. Kleinste Lösung: alte und unklare Fälle mit Grund und Datum nennen statt des Leersatzes |
| Abbruch nach Rückschritt, auch drei hintereinander | in Ordnung: Start, Leistungsprofil, Analyse, Übersicht nennen den Rückschritt |
| Frischer Abbruch, gültiger Stand zu alt | wie E1 (Fachlogik) |
| Erreichtes Ziel und Rückschritt am selben Test | in Ordnung: beides je einmal, mit eigener Grundlage |
| Leere Person | in Ordnung, keine erfundenen Einträge |
| Zusatzsportarten | kein Widerspruch. «Noch nicht beurteilbar» prüft nur die Hauptsportart, ohne das zu sagen (Hinweis, S3) |
| Testvorschlag | in Ordnung: keine Achse mehr nach Perzentil oder Profilreihenfolge |

Hinweis (S3): Im Leistungsprofil steht unter «Vergleich» auch ein erreichtes eigenes Ziel als Stärke. Die Grundlage steht dabei.

### Angepasste Prüffälle

| Datei | Urteil |
|---|---|
| `nextTest` | durch den Entscheid gedeckt: die frühere Erwartung wählte die Ausdauer nach Perzentil. Die Prüfung ist umgekehrt, nicht entfernt |
| `profil-bezug` | gedeckt: `provenStrength` gibt es nicht mehr; «Etikett nur bei geprüfter Norm» prüft `staerken.spec` |
| `umbau-d5` | gedeckt: das Feld `strongest` ist entfallen, die übrigen Erwartungen stehen |

Keine Abschwächung gefunden. Lücke: `schwerpunktEineQuelle` prüft nur frische Messungen und nicht den Start, darum blieben E1 und E2 unbemerkt.

## Prüfläufe

| Lauf | Ergebnis |
|---|---|
| `abnahme-design-1` bis `-5`, `gleicher-tag`, `schwerpunktEineQuelle`, `staerken`, `staerken-pruefung`, `startFocus`, `kernsatz`, `nextTest`, `abnahme-a11y` | 156 von 156 wie erwartet, darin die als `test.fail` markierten Fälle der `abnahme-a11y` |
| `loading`, Startpaket | 2 von 2 (Grenze 1500 KB) |
| `abnahme-design-6` (neu, 13 Fälle) | 8 grün, 5 rot: E1, E2a, E2b, E3, E4 |

Der neue Lauf deckt für 056 «Vergleich» auch 320 px, acht Sprachen, hell/dunkel und axe ab: kein Verstoss, kein Überlauf, keine rohen Schlüssel.

## Nicht geprüft

`profil-bezug` und `umbau-d5` nicht ausgeführt (nur gelesen). Trainer- und Sportansichten nicht über die Oberfläche, nur Code und Fachlogik. Andere Breiten, 200 % Schrift, Querformat, Tastatur und offline nicht erneut. Firefox, WebKit, echte Geräte, Vorlesesoftware. Inhalt der Übersetzungen.
