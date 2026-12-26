# Abgleich mit der externen Formelprüfung

Stand 23.12.2026. **Nicht abgenommen**; eine zweite, unabhängige Prüfung dieses Abgleichs steht aus.

Eine externe Prüfung hat 100 Kennzahlenschlüssel beurteilt. Ihre Dateien liegen nicht in diesem Repository. Hier steht nur, was wir selbst nachgerechnet haben, in eigenen Worten.

- Urteil je Schlüssel: [EXTERNER-ABGLEICH.csv](EXTERNER-ABGLEICH.csv), von Hand geführt.
- Zuordnung zu Register und Rechenwegen: [ZUORDNUNGSMATRIX.md](ZUORDNUNGSMATRIX.md), Abschnitt D, vom Skript erzeugt.
- Unsere Befunde vor dem Lesen des Pakets: [FORMELBEFUNDE-NEUN-BEREICHE.md](FORMELBEFUNDE-NEUN-BEREICHE.md), gesichert in `9992a272` und `420fa02e`.

## Vorgehen

1. Der externe Prüfstand `eb14f416` wurde ausgecheckt und die externe Rechnung dort wiederholt. Ergebnis gleich: 331 Proben, davon 57 rot. Auch die Prüfsummen der geprüften Quelldateien stimmen.
2. Dieselben Proben liefen auf `a3197399`: 31 rot. Rot heisst nicht «Fehler»: viele Proben prüfen einen Vorschlag der externen Prüfung. Jede rote Probe wurde deshalb am Code beurteilt.
3. Eine Probe war früher grün und ist heute rot: Die Monotonie verlangt jetzt sieben bekannte Tage statt fünf. Das ist Absicht.
4. Sichtbare Abläufe wurden im Browser (Telefongrösse) auf beiden Ständen gespeichert und gelesen.

Bei Widerspruch entschied die Rechnung oder die Quelle, nicht die Mehrheit. Kein Prüffall wurde geändert.

## Ergebnis

| Entscheidung | Schlüssel |
|---|---|
| bestätigt | 57, davon 34 ohne Mangel |
| bereits behoben | 31 |
| methodisch strittig | 6 |
| nur einseitig beobachtet | 4 |
| offen | 2 |

Bei 29 Schlüsseln bleibt noch etwas zu tun. «Bestätigt» heisst: gleiches Ergebnis wie die externe Prüfung, mit oder ohne Mangel.

Alle Behebungen stammen aus der Zeit vor dem Paket; sie gehen auf unsere eigenen Prüfungen zurück. Einen Fall, in dem die externe Rechnung falsch war, haben wir nicht gefunden. Bei neun Schlüsseln stimmen wir nur teilweise zu, meist weil der Mangel an anderer Stelle sitzt oder ohne Folgen bleibt.

## Neue Fehler, erst durch den Abgleich gefunden

Behebung bei der Sitzung Schutzregeln (`cloud/b-formelfehler`). Stand der Tabelle: `a3197399`.

| Nr. | Test oder Rechnung | Kleinstes Gegenbeispiel | Heute | Richtig | Schwere | Beleg |
|---|---|---|---|---|---|---|
| N1 | Kampfsport-Runden | 30/28/24/leer/20 | gilt als vier Runden, 102 Aktionen, Abfall 33,3 % | Lücke melden, nicht vergleichen | mittel | Browser |
| N2 | Wingate | Spitze 500, Mittel 900, Tief 650 W | 900 W ohne Hinweis | Tief ≤ Mittel ≤ Spitze | mittel | Browser |
| N3 | Wiederholungssprünge 15 s | 5 Sprünge, Summe 2000 cm | 400 cm im Mittel | Hinweis; eine Zahlengrenze bräuchte eine Quelle | mittel | Browser |
| N4 | Bergauf- und Bergablauf | 200 m, 1500 Höhenmeter | Steigung 750 | Hinweis; als Weglänge unmöglich | mittel | Browser (bergauf), Rechnung (bergab) |
| N5 | Drop Jump | nur Kontaktzeit und Fallhöhe | «Kein auswertbarer Wert» | sagen, dass Flugzeit oder Sprunghöhe fehlt | leicht | Browser |
| N6 | Schlag- und Tritttest | 30 gesamt, 40 in den ersten 30 s | Index fehlt ohne Grund | Hinweis | leicht | Browser (Schlag), Rechnung (Tritt) |
| N7 | Kohlenhydrate je Stunde | 59 g in 120 min | gilt nicht als unter 30 g/h | 29,5 ist darunter | leicht | Rechnung |
| N8 | Strain | Tageslasten 60/480/300/0/420/90/600 | 2516 | 2520 | leicht | Rechnung |
| N9 | Harte Einheit nach Namen | «Locker ohne Tempovorgabe» | hart | nicht hart | leicht | Rechnung |
| N10 | Sprungprofil | Zusatzlast 2 ohne Sprunghöhe | rechnet still mit zwei Punkten | Hinweis | leicht | Rechnung |
| N11 | Grappling-Zirkel, alte Messung | 10 Runden und 30 Restwiederholungen | «60 Wiederholungen», Eigenvergleich und Rang 1 in der Gruppe | wie andere unmögliche Altwerte behandeln | mittel | Browser |

Bei N4 und N8 hatte unsere Mathematikprüfung den Rechenweg als «geprüft» geführt (B-23c, C-04). Die Formel stimmt, der Randfall und die Rundung waren nicht erfasst.

Auf keinem Bildschirm, aber im Code falsch: Der Kampfausdauer-Wert nimmt den besseren von zwei verschiedenen Tests (Schlüssel 06). Fällt das Laktat von 5 auf 4 mmol/l, gilt das als Schwelle (Schlüssel 33).

### Texte

| Nr. | Text | Problem |
|---|---|---|
| T1 | «Watt je Herzschlag» (81) | Es sind Soll-Watt geteilt durch Schläge pro Minute |
| T2 | «Spitzenkraft» bei den Adduktorentests (91) | gezeigt wird die schwächere Seite |
| T3 | «Leistungsabfall über die Sprints (%)» (90) | gerechnet wird der Abstand aller Sprints zur besten Zeit |
| T4 | «Griffkraft je Körpergewicht» (64) | es zählt die rechte Hand |
| T5 | «Gewicht» beim Tragetest (66) | eine Hand oder beide zusammen? |
| T6 | «Zugzahl» beim Schwimmen (82) | Armzug oder ganzer Zyklus? |
| T7 | HYROX-Simulation ohne Wechselzeit (68) | am Ergebnis steht «Gesamtzeit», ohne dass die Wechselzeit fehlt |

## Die zuerst geprüften Fälle, vorher und nachher

Je Fall lagen eine unauffällige ältere und eine auffällige jüngere Messung im Bestand, mit den Zahlen, die `eb14f416` damals gespeichert hätte. Gelesen wurden Ergebnis, Verlauf, Bericht und der Rang im Trainermodus. Die gespeicherten Eingaben und Werte blieben beim Lesen in allen zehn Tests unverändert.

Der Bericht nennt bei allen zehn Tests «keine Vergleichsgruppe, nur Eigenvergleich», auf beiden Ständen.

| Schlüssel | Alte Messung | `eb14f416` | `a3197399` |
|---|---|---|---|
| 83, 84 | 400 m 3:21, 200 m 3:20 | 0,50 s/100 m und 200 m/s; Veränderung +99,5 %; Rang 1 von 3 | kein Wert, Grund genannt; Verlauf zeigt nur die gültige Messung; nicht im Rang |
| 86 | Pistol Squat 0 und 0 | Seitenunterschied 0,00 | kein Seitenunterschied; 0 Wiederholungen bleiben, auch im Verlauf und im Rang |
| 98, 99 | 25 cm ohne Last, 24,5 cm mit 5 kg | 33 W/kg, Veränderung +15,2 %, Rang 1 von 2 | kein Wert, Grund genannt. Das brauchbare Profil daneben steht mit Vorbehalt, ohne Vergleich |
| 54 | Grappling 10 Runden + 30 | 60 Wiederholungen, Rang 1 von 2 | **unverändert**; nur der Referenzvergleich ist gesperrt (N11) |
| 55 | Uchi-komi 120 Wiederholungen | «1RM aus vielen Wiederholungen geschätzt» | Hinweis weg, Wert und Vergleich gleich |
| 76 | Seilklettern 12 Aufstiege | derselbe falsche 1RM-Hinweis | Hinweis weg |
| 62 | Koppeltest 25:00, davon Rad 60 min | Hauptwert 25:00, +70,6 % gegen 1:25:00, Rang 1 von 2 | mit Vorbehalt, Grund genannt; kein Vergleich, nicht im Rang |
| 68 | HYROX ohne Wechselzeit nach einer mit 1:40 | +2,7 % besser, Rang 1 von 2 | getrennte Reihen, nicht im Rang; am Ergebnis selbst fehlt der Hinweis (T7) |
| 74 | SWFT 21 Würfe, Puls 180 und 150 | «16 Index», kein Referenzvergleich | «15,7 Index», kein Referenzvergleich |
| 88 | Einbeinsprung 180/200 cm, vorher 200/180 | Name fehlte, gezeigt wurde der Schlüssel | «Schwächere Seite in % der stärkeren», 90,00 |

## Was offen oder strittig bleibt

- **28 Eigene Schwankung.** Ein gleichmässiger Anstieg zählt als Streuung. Das Urteil «besser» kommt dadurch später, nicht früher. Eine Änderung träfe jede Veränderungsaussage; sie braucht eine eigene Prüfung mit echten Verläufen.
- **15 VDOT.** Bewegungszeit vor verstrichener Zeit: Ein Lauf mit langen Pausen wirkt schneller. Wie oft das vorkommt, ist nicht untersucht.
- **16 Riegel.** Rechnet ebenfalls mit der Bewegungszeit. 10 km in 46:00 bewegt und 50:00 gesamt ergibt 5 km in 22:04 statt 24:00. Der Registertext sagt das nur beim VDOT.
- **18 Trainingslast.** Ohne Ruhepuls gilt 50; das steht auf der Datenkarte, nicht neben der Formkurve.
- **17 Formkurve.** Der Startwert hängt an den ersten 28 Tagen. Ab dann ist er fest.
- **32 Taper, 35 Blockvergleich, 50 Laufbereiche.** Modell- und Textfragen ohne falsche Zahl auf dem Bildschirm.
- **49 CMJ/SJ.** Fehlt bei beiden Sprüngen die Messmethode, rechnet KYDON trotzdem, ohne es dort zu sagen.
- **94 Summe der 10RM.** Berichtigt am 23.12.: Die Drückübung ist wählbar (Bankdrücken oder andere) und trennt den Vergleich. Es fehlt die Kniebeugevariante. Entwurf unten.
- **20 Tempo bei gleichem Puls.** Läufe ohne Höhenangabe gelten als flach.

## Entwurf zu Schlüssel 94

Nur Entwurf, nicht gebaut.

- Neues Auswahlfeld `squatExercise` neben `pressExercise` (`src/data/testVariants.ts`): Kniebeuge hinten, Kniebeuge vorn, Goblet, andere. Die Liste ist ein Vorschlag und braucht eine fachliche Durchsicht.
- Gespeichert wird es wie `pressExercise` als Zahl in `values`. Das Schema lässt dort jeden Schlüssel zu; nach heutigem Stand braucht es deshalb keine neue Schemafassung.
- Beide Angaben bei neuen Messungen Pflicht. Verglichen wird nur bei gleicher Kniebeuge und gleicher Drückübung; das leistet `protocolKey` für Auswahlfelder schon.
- «Andere» sagt nicht, welche Übung es war. Zwei Messungen mit «andere» sollten deshalb auch nicht verglichen werden.
- Alte Messungen: Übungen unbekannt, also kein Vergleich, auch nicht untereinander. Heute gelten zwei Messungen ohne Angabe noch als gleich; das gehört nach `incomparableReason`. Nachtragen bleibt über «Wert korrigieren» möglich.
- Texte in acht Sprachen: Feldname, vier Auswahlwerte, Grund für den fehlenden Vergleich.

## Grenzen dieses Abgleichs

- Die Literaturangaben der externen Prüfung haben wir nicht einzeln nachgelesen. Wo nur sie eine Aussage tragen, steht das Urteil auf unserer Rechnung oder auf den schon früher gelesenen Quellen (`docs/forschung/formeln`).
- 271 der 379 Rechenwege (bis 23.12. gezählt: 236 von 342) und der Registereintrag `race_station_change` haben keinen externen Schlüssel. Für sie ist nichts zusätzlich belegt.
- Der Trainervergleich wurde über den Rang am Ergebnis gelesen, nicht über Gruppenbericht oder Übersicht.
- Prüfungen im Browser: Deutsch, Telefongrösse. Die Namen in den übrigen Sprachen wurden für die Schlüssel 81, 88, 90 und 91 gelesen.

## Nachführung 26.12.

Geprüft auf `cloud/integration` `83c4fa75`, nur Fachlogikprüffälle (keine Browserfälle): `formelfehler`, `formelklaerung`, `formelabgleich`, `formeln-korrektur`, `formeln-register` (91 bestanden), `rechenwege-rest` (7 bestanden). Die Tabelle oben und die CSV bleiben auf dem Stand `a3197399`.

Von den 29 Schlüsseln mit Restmangel sind 25 durch spätere Behebungen oder Festlegungen erledigt: 06, 10, 16, 18, 21, 23, 29, 33, 49, 50, 52, 54, 59, 64, 66, 68, 72, 79, 81, 82, 90, 91, 94, 97, 98.

| Offen | Stand | Was fehlt |
|---|---|---|
| 20 `run_pace_same_hr` | Läufe ohne Höhenangabe gelten als flach, am Wert steht das nicht | Entscheid über einen Hinweistext (eigene Regel, keine Quellenfrage) |
| 26 `sinclair_points` | Frauen-Beiwert passt nicht zum Zyklus 2021–2024; Kennzahl abgeschaltet | Primärblatt des Verbands; bisher nur Sekundärfassung |
| 28 `typical_error_percent` | Text berichtigt, Rechnung bleibt (fachlich strittig, fällt vorsichtig aus) | Belegtes Verfahren für 4–6 eigene Messungen |
| 56 `calories_per_minute` | Am Wert steht nicht, dass es die Geräteanzeige ist | Entscheid über einen Hinweistext |

Die 331 externen Proben liegen nicht im Repository und wurden nicht erneut ausgeführt. Letzter belegter Lauf: `eb14f416` 274 grün und 57 rot, `a3197399` 300 grün und 31 rot (rot heisst nicht Fehler).
