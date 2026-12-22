# Produktaudit (sichtbarer Stand)

Stand: 22.12.2026. Geprüft gegen den fertigen Prüfbau (Demobestand, leerer Bestand, erster Start, Trainer mit 0 und 3 Athleten) bei 320, 390 und 1280 px, hell nur stichprobenartig bei 390 px. Vorgaben: `docs/masterauftraege/02-SPRINTAUFTRAG.md` §12/§13.

Nicht geprüft: echte Geräte, Anmeldung/Registrierung gegen einen Server, Testdurchführung nach dem Start (Uhr, Ergebniserfassung), Ergebnisseite, Vereinsverwaltung hinter «Team verwalten», Gruppentest, Testtage, Kamera, Querformat, Tastatur/Screenreader, Abgleich mit den Produktvorschauen (Link nicht veröffentlicht).

## Marke 17B

- `src/assets/brand/{logo,signet,wortmarke}.svg` sind byteweise gleich mit `landing/public/brand/17b/` auf `kydon-website-light` (auch in `c99a8fb`). Nicht nachgezeichnet.
- App-Symbole `icon-192`, `icon-512`, `apple-touch-icon` (vermutlich auch `maskable`): der unterste Punkt ist unten flach abgeschnitten. Ursache: der Ausschnitt im Original-`signet.svg` endet 1,2 Einheiten über dem Punkt. `favicon.svg` hat einen grösseren Ausschnitt und ist vollständig. Abhilfe: PNG mit grösserem Ausschnitt neu erzeugen, Original unverändert lassen. Der Kopf der App nutzt denselben knappen Ausschnitt (mit blossem Auge kaum sichtbar).

## Befunde

P1 = blockiert oder führt in die Irre, P2 = deutlich störend, P3 = Feinschliff.

| Nr. | Prio | Ansicht | Breite | Befund |
|---|---|---|---|---|
| 1 | P1 | Testkatalog `/tests`, Karte «Was ich habe» | 320 | Überschrift bricht Buchstabe für Buchstabe senkrecht um, Infoknopf und Zähler verschoben. Neben «Ausrüstung wählen» bleibt keine Breite. |
| 2 | P1 | Leistungsprofil `/analyse`, Achsentabelle | 320, 390, 1280 | Achsennamen abgeschnitten («K…», «S…», «R…», «G…» bei 320; «Krafta…», «Schnel…» bei 390). Die Werte sind nicht zuordenbar. |
| 3 | P1 | Leistungsprofil, Netzdiagramm | alle | Alle Achsen schraffiert (Legende «nicht belegt»), darunter «4 von 5 Achsen belegt · Perzentil gegenüber der genannten Vergleichsgruppe», darüber überall «keine Referenz». Widerspruch; «gemessen» und «mit Referenz belegt» werden vermischt. Ohne Referenz wäre das leere Diagramm besser ausgeblendet. |
| 4 | P1 | Übersicht «Veränderungen» und Verlauf `/verlauf` | alle | SJFT steht auf der Übersicht als «+11,0 %», im Verlauf als «−19,1 %» bzw. «−2,79 Index». Zeiträume und Vorzeichenlogik (besser/schlechter gegen Rohwert) sind nicht erklärt. «± ?» neben dem Wert ist ohne Aufklappen unverständlich. |
| 5 | P1 | Trainer «Heute» und «Trainerbereich» ohne Athleten | 320, 390 | Nur Text «Leg im Profil unter ‹Betreute Athleten› die erste Person an», keine Schaltfläche (§12 verlangt eine sichtbare). Umschalter zeigt «Ohne Namen». |
| 6 | P1 | Trainerprofil, «Betreute Athleten» | 390 | Abschnitt beginnt bei rund 11 500 px, etwa 14 Bildschirme tief, unter persönlichen Feldern, Formeln und Einstellungen. Athletenliste und -anlage gehören nicht ins Profil. |
| 7 | P2 | Trainer, untere Leiste | 320, 390 | Nur Symbole ohne Beschriftung; «Athleten» und «Team» sehen fast gleich aus. Beim Athleten ist die Leiste beschriftet. |
| 8 | P2 | Profil mit 3 Athleten | 320 | Ziele unter 44 px: Name wählen 22×44, «Archivieren» und «Athlet löschen» 38×44. Löschen liegt eng neben Archivieren. |
| 9 | P2 | Verlauf, Testauswahl oben | alle | Kachelbeschriftungen abgeschnitten («Special Judo…») oder über den Kachelrand («Griffkraft (Handdynamometer)», «Countermovement Jump»). Dieselbe Auswahl steht zusätzlich als abgeschnittene Klappliste darunter. Bei 390 bricht der Titel zu «Fit-ness». |
| 10 | P2 | Übersicht | 320 | Testname in «Veränderungen» und Check-in-Zeile abgeschnitten («Griffkraft (Handdyn…», «Muskelkate…»). |
| 11 | P2 | Leere Übersicht | 320, 390 | Die grosse Karte «Ersten Test wählen» steht vor der Seitenüberschrift; Überschrift erst in der Mitte der Seite. |
| 12 | P2 | Testkatalog | alle | 20 000 bis 25 000 px lang; unter Kerntests folgt alles am Stück. Suche und Filter verschwinden beim Scrollen. |
| 13 | P2 | Testdetail Standweitsprung | 390 | Kopfzeile «Schnellkraft · Schnellkraft»; Material doppelt («Massband, …» und «Maßband, …»); «Dauer: nicht hinterlegt», «Eignung: nicht hinterlegt». |
| 14 | P2 | Testkatalog, Übersicht, Verlauf, Messen, Team | alle | Viele Tests zeigen nur eine dunkle Platzhalterkachel mit Wellenlinie, im Dunkeln kaum erkennbar. §13 verlangt realistisches Bildmaterial und ein einheitliches Icon-System. |
| 15 | P2 | Fertige Pläne, Filterchips | alle | Höhe 40 px statt 44. |
| 16 | P2 | Trainertabelle «Athleten» | 320 | Spalte «Trend» und weitere nur durch Querscrollen, ohne sichtbaren Hinweis. |
| 17 | P3 | Titel | 320 | Trennung «Trainerbe-reich», «Standweit-sprung». |
| 18 | P3 | Einstieg Schritt 4, Suche | 320, 390 | Platzhaltertext abgeschnitten; bei 320 auch «Brazilian Jiu-Jit…» in der Liste und abgeschnittene Platzhalter in der allgemeinen Suche. |
| 19 | P3 | Profil, Geschlecht | 320 | «Divers» rutscht in eine zweite Zeile des Segmentschalters. |
| 20 | P3 | Desktop Übersicht, Training | 1280 | Check-in-Karte zur Höhe der Nachbarspalte gestreckt und fast leer; «Freies Training» als sehr breite, verzogene Form. |

## Ohne Befund

Kein seitliches Überlaufen der Seite bei 320, 390 oder 1280 px in den aufgenommenen Ansichten. Einstieg (Schritte 1–5 und Abschlussliste) ist geführt, mit Fortschritt und «Zurück». Navigation Übersicht, Messen, Leistungsprofil, Entwickeln entspricht §12. Heller Modus (Übersicht, Messen, Leistungsprofil, Training) ohne zusätzliche Auffälligkeit.
