# Unabhängige Prüfung: vier neu gestaltete Ansichten (Runde 1)

Stand: Zweig `cloud/s-design-pruefung-1` auf 4ab3e50c, Produktionsbau, nur Chromium. Kein Produktcode geändert.
Ansichten: 001 Start `/`, 002 Diagnostik `/diagnostik` und `/tests`, 007 Messergebnis, 056 Leistungsprofil `/performance`.
Prüffälle zu den Mängeln: `tests/abnahme-design-1.spec.ts` (rot, solange der Mangel besteht).

## Mängel

| Nr. | Schwere | Ansicht | Schritte | erwartet / gesehen | Datei:Zeile |
|---|---|---|---|---|---|
| M1 | hoch | 001 | 10 m Sprint: zweimal Handstoppung, dann Lichtschranke. Oder FV-Profil (nie vergleichbar) mehrfach. | Kein Ausgangswert-Satz oder «unter diesen Bedingungen». Gesehen: «Erste Messung, Ausgangswert», beim FV-Profil zusammen mit «Mit Vorbehalt, kein Vergleich». Die Ergebnisseite sagt es richtig. | `src/features/today/Development.tsx:71` |
| M2 | hoch | 056 | Wie M1, `/performance` | Gesehen: Chip «Erste Messung» und «Ab der zweiten gleichen Messung siehst du hier deine Entwicklung», obwohl schon drei vorliegen. In «Deine Testwerte» ebenso, wenn keine ältere vergleichbare existiert. | `src/features/performance/LatestTrend.tsx:75`, `:87`; `TestValues.tsx:49` |
| M3 | mittel | 007 | CMJ: fünf Messungen mit 3 Versuchen, die sechste mit 1 Versuch und höherem Wert | Die Bedingung steht an der Wertkarte. Gesehen: «Das ist dein bisher bester Wert.» mit Feier-Zeichen, kein Wort zu den Versuchen (die Startseite sagt «Noch kein Urteil: andere Zahl von Versuchen»). Der Satz «andere Bedingungen» wird durch «best» verdrängt. | `src/domain/coreStatement.ts:65-69` |
| M4 | mittel | 056 | Wie M3, `/performance` | Grund «Versuche». Gesehen: «Die Messschwankung ist noch unbekannt, darum noch kein Urteil.» Der genannte Grund gilt für jeden Fall ohne Urteil. | `src/features/performance/LatestTrend.tsx:87` |
| M5 | mittel | 001 | FV-Profil alt und fällig, `/` | Wert mit Vorbehalt oder gar kein Wert (alter Stand: kein Wert). Gesehen: «Zuletzt 31,0 W/kg am …» ohne Kennzeichen. | `src/features/today/StartCard.tsx:62-63` |
| M6 | mittel | 002 | Filtersymbol in der Diagnostik, Blatt schliessen, Test öffnen, «Zurück» | Blatt bleibt zu. Gesehen: es öffnet sich erneut (`?filtern=1` bleibt in der Adresse; auch nach Neuladen). | `src/features/tests/TestCatalogScreen.tsx:74` |
| M7 | mittel | 002 | Erster Besuch, Zusatzwörterbuch hängt, `/diagnostik` | Überschrift und Liste wie zuvor. Gesehen: leerer Inhaltsbereich, nur Kopf und Leiste, ohne Ladehinweis. Neu, seit die Diagnostik nachgeladen wird. Rot: `abnahme-ladezeit` «ohne Zusatzteil» (10 Fälle). | `src/App.tsx` (Route `diagnostik`) |
| M8 | mittel | 001 | Erster Besuch, Abruf des Zusatzwörterbuchs scheitert einmal | Keine Schlüsselnamen. Gesehen: rohe Schlüssel (`…time.about`, `prep.time.extra.warmup`, `….tries`). Rot: `abnahme-ladezeit` «Vorrat scheitert einmal»; alter Stand grün. | `src/features/today/FirstVisit.tsx:21`, `src/features/today/AthleteToday.tsx:42` |
| M9 | gering | 007 | 320 px, 200 % Schrift, CMJ | Achsendaten lesbar. Gesehen: «19. Aug. 2025» und «13. Juni 2026» liegen übereinander. | Achsenbeschriftung in `src/components/charts/DeepChart.tsx` |
| M10 | gering | 007 | Demo, CMJ | Ruhige Aussage bei unbekannter Messschwankung. Gesehen: «bisher bester Wert» mit Feier-Zeichen, direkt darunter «Messschwankung noch unbekannt». Als Tatsache richtig, als Feier nicht gedeckt. | `src/domain/coreStatement.ts:37` |
| M11 | gering | 007 | Ergebnisseite öffnen | «Wie sicher ist die Aussage» und «Was bedeutet das?» waren sichtbar, jetzt zugeklappt unter «Wie genau ist das Ergebnis?». Der Vorbehalt zur Datenqualität bleibt sichtbar. | `src/features/diagnostics/ResultScreen.tsx:289` |
| M12 | gering | 001 | Aus dem Code, nicht nachgestellt: belegte Veränderung an einem älteren Test | Sie steht wie zuvor auf der Startseite. Jetzt nur die drei zuletzt gemessenen Tests; weiter erreichbar über Leistungsprofil und Verlauf. | `src/features/today/AthleteToday.tsx` (`singles`) |
| M13 | gering | 002 | Vergleich mit altem Stand | Erklärsatz zur Diagnostik (mit ⓘ zur Testdatenbank) und die Hinweise je Fähigkeit sind entfallen. | `src/features/diagnostics/DiagnosticsHub.tsx` |
| M14 | gering | 007, 056 | Erster Bildschirm ansehen | Eine klare Hauptaktion. Gesehen: keine hervorgehobene; «Nochmals messen» steht ganz unten. | — |

Vorbestehend, nicht durch die Gestaltung: Das Dateifeld «Beleg fotografieren» ist unsichtbar (`sr-only`), beim Tabben fehlt dort ein sichtbarer Fokus (`ResultScreen.tsx`, Feld `type="file"`).

## Was in Ordnung war

- Keine Punktwerte 0–100, keine fremde Person, keine Beispielzahlen aus der Referenz.
- Ohne Messung, eine Messung, viele, abgelaufene Messung: verständlich. Lange Testnamen brechen um.
- Offline neu geladen (nach erstem Besuch): alle vier Ansichten da, keine fehlenden Bilder.
- 320/390/820/1440 px, hell und dunkel, 200 % Schrift, 8 Sprachen bei 320 px: kein Querlauf, kein abgeschnittener Text, keine Tippziele unter 44 px (eigene Messung). Trennungen sind Silbentrennung; unschön: spanisch «Domina-das máximas» auf der Hauptkarte bei 320 px.
- axe auf den sieben Adressen, hell und dunkel: keine Verstösse. Tab-Reihenfolge folgt dem Aufbau, Reiter mit Pfeiltasten, `?ansicht=` bleibt bei «Zurück». Auf der Ergebnisseite fällt der gewählte Reiter nach «Zurück» auf «Mein Verlauf».
- Quellen und Referenzaussagen der Ergebnisseite: kein Verlust durch die Gestaltung festgestellt. Der alte Bau hat auch einen älteren Datenstand; Unterschiede bei Referenzen wurden deshalb nicht als Gestaltungsfolge gewertet.

## Abgleich mit der Referenz

| Ansicht | Urteil | Grund |
|---|---|---|
| 001 | teilweise übereinstimmend | Aufbau und Reihenfolge gleich. Sportmotiv statt Foto; Testzeilen tragen zusätzlich Veränderung, Urteilshinweis und Richtung und sind deutlich höher; «Abstand (KYDON-Vorgabe)» ergänzt. |
| 002 | übereinstimmend (Bildsprache abweichend) | Suchfeld mit Filter, Sportkarte, Kacheln. Motive statt Personenfotos; Explosivität und Schnelligkeit teilen ein ähnliches Motiv. |
| 007 | nicht vergleichbar | Kein Referenzbild. |
| 056 | übereinstimmend | Reiter, Wertkarte, Satz, Testwerte. Chip «zur letzten» statt «zuletzt», Vorname statt vollem Namen. |

## Bestehende Prüffälle

| Prüffall | Ergebnis (neuer Bau) |
|---|---|
| `abnahme-richtung` | 27 grün |
| `abnahme-entfallen` | 8 grün |
| `horizontal-overflow` | 24 grün |
| `a11y-reflow` | 2 grün |
| `touch-targets` | 6 grün |
| `abnahme-a11y` (in Teilen) | 25 ausgewählte grün: Routen Athlet, Namen, Tastatur, Zoom, Sprache, Fokus |
| `a11y-axe` | 2 Varianten grün (hell 390 px, dunkel 320 px mit 200 %). Der ganze Lauf überschritt die Zeitgrenze; die übrigen 22 sind nicht geprüft. |
| `abnahme-ladezeit` | 10 grün, **15 rot** |

Die 15 roten Fälle in `abnahme-ladezeit`:

- 10 × «ohne Zusatzteil»: M7. Einzeln wiederholt («leer, de»): wieder rot; auf dem alten Bau grün.
- 1 × «Vorrat scheitert einmal»: M8. Einzeln wiederholt rot; auf dem alten Bau grün.
- 4 × «vorab.js»: sie erwarten die frühere Überschrift der Startseite, gesehen wird «Bonjour» — die Sprache ist da. Überholte Erwartung im Prüffall, anzupassen. Einzeln wiederholt wurde «bricht das vorgezogene Laden … ab»: rot, auf dem alten Bau grün.

Nicht ausgeführt aus `abnahme-a11y`: die übrigen 15 Fälle (u. a. Trainerrouten, vor dem Tor, Dialoge).

## Urteil je Ansicht

- 001 Start: **nicht bestanden** (M1; dazu M5, M8).
- 002 Diagnostik und Katalog: **bestanden mit Mängeln** (M6, M7, M13).
- 007 Messergebnis: **bestanden mit Mängeln** (M3, M9–M11, M14).
- 056 Leistungsprofil: **nicht bestanden** (M2; dazu M4).

## Nicht geprüft

Firefox und WebKit (nicht vorhanden), die oben genannten ausgelassenen Fälle, echte Geräte, Vorlesesoftware, Trainerrolle, Sprachen ausser Deutsch bei Breiten über 320 px, Inhalt der übrigen Sprachen. Der Vergleich «alt» lief gegen den vorhandenen älteren Bau, nicht gegen den unmittelbaren Vorgänger.
