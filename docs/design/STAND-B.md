# Stand Design Teil B (Training, Timer, Sätze, Pläne, Coach)

Zweig `cloud/design-b`, Ausgang `cloud/design-stand` (`ef36417b`). Vom Erbauer geprüft, unabhängig ungeprüft, nichts abgenommen.
Vorlagen: private Referenzbilder der Sitzung (nicht im Repository). Motive sind die vorhandenen der App, keine Fotos.
Gemeinsame Komponenten unter `components/` sind unverändert.

**Umgesetzt** heisst: in diesem Zweig geändert. Das ist nicht «deckungsgleich mit der Vorlage».

## Umgesetzt (30)

| Ansicht | Änderung |
|---|---|
| 023 | Athletenliste vor Kennzahlen und Werkzeugen, Sprung zu den Werkzeugen; die Liste bleibt eine Tabelle |
| 024 | Personenkarte, zwei Bildkacheln, Auswertungen als Zeilen |
| 027 | Motiv auf der Startkarte, Lauf und Runden als Bildkacheln |
| 029 | Erste Vorlage mit Motiv |
| 030 | Bildkarte, breite Haupttaste |
| 031, 033, 048, 067, 088 | Breite Haupttaste in Daumennähe |
| 032 | Ohne Block: Monatskalender, Hinweiskarte, Haupttaste (die Ansicht mit Block ist nicht verglichen) |
| 035 | Ohne Verbindung oder ausgeschaltet: Hinweis mit Weg weiter |
| 036 | Ohne Block: dazu «Deine Messungen» (die Ansicht mit Verlauf ist nicht verglichen) |
| 037 | Filtertaste im Suchfeld, Kacheln Langhantel und Körpergewicht, Zeilen in einer Karte; die Schnellfilter bleiben |
| 038 | Kopfkarte, Abschnitte als Karten mit Zeichen; «Zur Einheit hinzufügen» fehlt (neue Funktion) |
| 039 | Suche, kompakte Zeilen in einer Karte; Filter als Chips, Voraussetzungen und Prüfstatus bleiben |
| 040 | Planname auf der Bildkarte war in Hell unlesbar |
| 042 | Ohne Block: Haupttaste und «Selbst zusammenstellen» |
| 043 | Leer: Haupttaste, dazu «Zuletzt trainiert» (ohne die Bildkarte «Dein Training») |
| 044 | Kacheln Ausdauer und Kraft über den Zielchips |
| 045 | «Schnell starten», Hinweis ohne Plan vor den Wegen |
| 046 | Hinweiskarte, zwei Wege, «Training auswählen», «Zuletzt trainiert» |
| 047 | Katalogsuche, Liste in einer Karte; Motive sind Freisteller |
| 050 | Motiv beim Vorbereiten des Laufs |
| 053 | Leer: Seitenkopf, Hinweiskarte, Haupttaste |
| 059 | Vor der Testwahl steht, wer gemessen wird, Gesperrte mit Grund |
| 061 | Leer: Bildkarte, Erklärung und «So geht’s» |
| 065 | Drucktaste breit |
| 072 | Bildkarte mit «Neue Einheit», zwei Kacheln; Liste, Bearbeiten und Log unverändert |
| 104 | «Lauf starten» nicht mehr doppelt |

## Offen (18), je Ansicht mit Grund

| Ansicht | Grund |
|---|---|
| 028 | Aufbau entspricht schon der Vorlage (Bildkarte, zwei Wege) |
| 034 | Die drei Freigabestufen mit Begründung sind Funktion; die Vorlage zeigt sie nicht |
| 041 | Berechnete Vorschau mit Tageswahl und Regelhinweisen; die Vorlage zeigt eine andere Aufgabe (Planwahl) |
| 049 | Acht Uhrformate und Einstellungen passen nicht in die zwei Kacheln der Vorlage; Umbau wäre Eingriff in die Uhrlogik |
| 051 | Kalibrieren, Ungenauigkeitshinweis und Handerfassung stehen bereits vor der Übungsliste |
| 052, 096 | Aufnahmeanleitung entspricht; die Texte sind länger als in der Vorlage und bleiben |
| 060 | Vollbild ohne Navigation ist gewollt; Bildkarte würde die Eingabe nach unten schieben |
| 062 | Stationen, Laufplan, Anwesenheit: dichter Arbeitsbildschirm am Testtag, Umbau braucht eigene Prüfung |
| 063 | Vergleich mit mehr als zwei Personen; die Vorlage kennt nur zwei |
| 064 | Berichtstext mit Freigabehaken ist Funktion; Kennzahlkarten der Vorlage wären neue Rechnungen |
| 066 | Heatmap-Tabelle zeigt «ohne Einstufung» je Person; Vorlage zeigt nur Abdeckung |
| 095 | Aufbau entspricht; längerer Datenschutztext bleibt |
| 098, 102 | Stand aus `cloud/design-stand`, geprüft |
| 020, 073, 097 | Läufe, Laufanalyse, Geräteprüfung: nicht verglichen (Kamera und Bewegung, ausserhalb Training, Timer, Sätze, Pläne, Coach) |

## Fremdprüfung

[FREMDPRUEFUNG-DESIGN-B.md](FREMDPRUEFUNG-DESIGN-B.md): B1, B2, B3 und die geringen Punkte sind vom Erbauer behoben, nicht erneut unabhängig geprüft.

## Bekannte Punkte

- 104, N4: Bei 320×568 und quer liegt «Satz bestätigen» unter dem Rand, wenn ein Sicherheitshinweis steht. Bewusst: erst der Hinweis, dann die Taste.
- 043, 046 «Zuletzt trainiert» zeigt keine reinen Ausdauereinheiten; dafür müsste `src/lib/store` geändert werden.
- 023: Am Telefon sind je nach Begründungstext nur ein bis zwei Personen ohne Wischen sichtbar; die Vorlage zeigt fünf.
