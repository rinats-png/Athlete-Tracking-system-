# Stand Design Teil B (Training, Timer, Sätze, Pläne, Coach)

Zweig `cloud/design-b`, Ausgang `cloud/design-stand` (`ef36417b`). Vom Erbauer geprüft, unabhängig ungeprüft, nichts abgenommen.
Vorlagen: private Referenzbilder der Sitzung (nicht im Repository). Motive sind die vorhandenen der App, keine Fotos.
Gemeinsame Komponenten unter `components/` sind unverändert.

**Umgesetzt** heisst: in diesem Zweig geändert. Das ist nicht «deckungsgleich mit der Vorlage».

## Umgesetzt (19)

| Ansicht | Änderung |
|---|---|
| 023 | Werkzeuge als Zeilen; Personennamen in der Kopfzeile vollständig |
| 024 | Personenkarte, zwei Bildkacheln, Auswertungen als Zeilen |
| 029 | Erste Vorlage mit Motiv |
| 030 | Bildkarte, breite Haupttaste |
| 031, 033, 048, 067, 088 | Breite Haupttaste in Daumennähe |
| 035 | Ohne Verbindung oder ausgeschaltet: Hinweis mit Weg weiter |
| 042 | Ohne Block: Haupttaste und «Selbst zusammenstellen» |
| 040 | Planname auf der Bildkarte war in Hell unlesbar |
| 045 | «Schnell starten», Hinweis ohne Plan vor den Wegen |
| 050 | Motiv beim Vorbereiten des Laufs |
| 059 | Vor der Testwahl steht, wer gemessen wird |
| 061 | Leer: Bildkarte und «So geht’s» |
| 065 | Drucktaste breit |
| 104 | «Lauf starten» nicht mehr doppelt |
| 053 | Leer: Seitenkopf, Hinweiskarte, Haupttaste |

Leerzustände ebenso bei 032, 036 und 043 (dort ist nur dieser Zustand angeglichen, siehe unten).

## Offen, je Ansicht mit Grund

| Ansicht | Grund |
|---|---|
| 027, 037, 038, 039, 046 | Stand aus `cloud/design-stand`, nicht erneut geändert |
| 028 | Aufbau entspricht schon der Vorlage (Bildkarte, zwei Wege) |
| 032 | Nur leer angeglichen; der Monatskalender mit Block ist nicht geprüft |
| 034 | Die drei Freigabestufen mit Begründung sind Funktion; die Vorlage zeigt sie nicht |
| 036 | Nur leer angeglichen; Ansicht mit Verlauf nicht verglichen |
| 041 | Berechnete Vorschau mit Tageswahl und Regelhinweisen; die Vorlage zeigt eine andere Aufgabe (Planwahl) |
| 043 | Nur leer angeglichen; der Player mit Einheit ist Stand aus 104 |
| 044 | Zielchips decken mehr Ziele ab als die zwei Kacheln der Vorlage |
| 047 | Liste entspricht der Vorlage; Motive sind Freisteller |
| 049 | Acht Uhrformate und Einstellungen passen nicht in die zwei Kacheln der Vorlage; Umbau wäre Eingriff in die Uhrlogik |
| 051 | Kalibrieren, Ungenauigkeitshinweis und Handerfassung stehen bereits vor der Übungsliste |
| 052, 096 | Aufnahmeanleitung entspricht; die Texte sind länger als in der Vorlage und bleiben |
| 060 | Vollbild ohne Navigation ist gewollt; Bildkarte würde die Eingabe nach unten schieben |
| 062 | Stationen, Laufplan, Anwesenheit: dichter Arbeitsbildschirm am Testtag, Umbau braucht eigene Prüfung |
| 063 | Vergleich mit mehr als zwei Personen; die Vorlage kennt nur zwei |
| 064 | Berichtstext mit Freigabehaken ist Funktion; Kennzahlkarten der Vorlage wären neue Rechnungen |
| 066 | Heatmap-Tabelle zeigt «ohne Einstufung» je Person; Vorlage zeigt nur Abdeckung |
| 072 | Liste mit Bearbeiten und Löschen; Umbau berührt das Trainingslog |
| 095 | Aufbau entspricht; längerer Datenschutztext bleibt |
| 098, 102 | Stand aus `cloud/design-stand`, geprüft |
| 020, 073, 097 | Läufe, Laufanalyse, Geräteprüfung: nicht verglichen (Kamera und Bewegung, ausserhalb Training, Timer, Sätze, Pläne, Coach) |

## Bekannte Punkte

- 104, N4: Bei 320×568 und quer liegt «Satz bestätigen» unter dem Rand, wenn ein Sicherheitshinweis steht. Bewusst: erst der Hinweis, dann die Taste.
- 046 «Zuletzt trainiert» zeigt keine reinen Ausdauereinheiten; dafür müsste `src/lib/store` geändert werden.
