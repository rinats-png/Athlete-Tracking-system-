# Welche der 98 Tests ohne Quelle lassen sich mit freien Rohdaten schliessen?

Stand 22.12.2026. KI-geprüft, nichts davon menschlich. Noch nichts gerechnet, nichts freigegeben.
Personenzahlen der Plätze 1 bis 7, 9 und 10 selbst in den Dateien gezählt (Zeilen mit Wert; doppelte Personen und unplausible Werte noch nicht entfernt).
Platz 8: Gruppengrössen aus den Codes der Datei; das Baseballteam zählte die Suche.

**Ergebnis: keine zehn guten.** Drei Tests sind gut gestützt (5 km, 10 km, Marathon), zwei mit Vorbehalt; der Lauf über 1000 m entfällt, weil Zeiten beschädigt sind, vier erreichen höchstens einen Orientierungswert. «Direkt» passt keiner ohne Einschränkung.

| Rang | Test | Fundstelle | Personen je Gruppe | Nähe zum Protokoll | Grösster Haken |
|---|---|---|---|---|---|
| entfällt (Zeiten beschädigt) | `run_1000m` | 10.7717/peerj.20293 (Blatt 2019), Gegenprobe 10.1371/journal.pone.0335309 (Blatt 2018) | Männer je Lebensjahr 18 bis 22: 355 bis 1012; 23: 64; 17: 25 (zu klein) | nah: 1000 m auf Zeit | Pflichttest chinesischer Studierender, keine Sportler; Frauen liefen 800 m. In anderen Blättern der zweiten Datei sind Spalten vertauscht |
| 2 | `run_5k` | 10.6084/m9.figshare.4442066 | Männer bis 29/30–39/40–49/50–59/ab 60: 233/324/178/86/34; Frauen 167/242/97/22/4 | nah: 5000 m, aber Rennen | Zeiten selbst angegeben, Teilnahme über eine Webseite: eher ambitionierte Freizeitläufer |
| 3 | `run_10k` | wie 2 | Männer 139/227/142/67/32; Frauen 93/163/58/22/3 | wie 2 | wie 2 |
| 4 | `marathon_finish_time` | wie 2 | Männer 112/270/193/62/19; Frauen 92/182/71/19/2 | nah: Marathonzeit | wie 2 |
| 5 | `ramp_test_bike` | 10.6084/m9.figshare.35314444 | 12 bis 16 Jahre: Jungen 114, Mädchen 88 | Variante: Stufenform der Quelle offen | Artikel nicht erschienen; fünf Lebensjahre zusammen; keine Sportler |
| 6 | `ruffier_dickson_test` | 10.5061/dryad.vh610 | Männer 63, Frauen 18 (zu klein) | Variante: Puls nach der Belastung im Liegen, bei KYDON im Stehen; Kniewinkel 90 Grad | 18 bis 67 Jahre in einer Gruppe |
| 7 | `row_500m` | 10.6084/m9.figshare.20481129 | Männer U18 36, U19 57 mit stimmigen Werten | nah: 500 m Ergometer | Zeit und Watt widersprechen sich bei 78 von 235 Personen; bei den Männern U17 bei 39 von 65. Das weckt Zweifel an der ganzen Datei |
| 8 | `fv_profile_jump` | 10.7717/peerj.5937; 10.1371/journal.pone.0328225 | vier Männergruppen 31 bis 39 (Futsal, zweimal Fussball, Handball); Baseball 31 | nah: Squat Jump, Hände an der Hüfte | Alter fehlt in der grossen Datei; Doppelungen offen |
| 9 | `taaa_test` | 10.1371/journal.pone.0264910 | Männer regional 38 bis 41 | Originaltest | KYDON speichert «Punkte», die Quelle hat keine solche Spalte; erst klären, was gemeint ist |
| 10 | `ift_30_15` | 10.6084/m9.figshare.33368107 | männliche U17/U18-Fussballer 34 | wahrscheinlich nah, Ablauf nicht geprüft | ein Verein, Saisonvorbereitung |

Alle Quellen CC BY 4.0, Platz 6 CC0.

## Nachtrag nach der Rechnung

- **`run_1000m` entfällt.** In allen Blättern beider Quellen fehlen Zeiten mit 10, 20, 30, 40 und 50 Sekunden vollständig, 1 bis 5 Sekunden sind mehr als doppelt so häufig wie üblich.
  Vermutlich wurde aus 4:10 beim Speichern 4:01. Das ist nicht rückrechenbar und betrifft auch die 800 m der Frauen.
- **`ruffier_dickson_test` entfällt vorerst.** Nach Alter getrennt bleiben 37 Männer von 18 bis 29 Jahren; das halbe Intervall liegt über 15 % der Mitte.
- **`run_5k`, `run_10k`, `marathon_finish_time`: keine Gruppe übergeben.** Nur 5 km kommt überhaupt in Frage, für sechs Gruppen und nur mit einer eigenen Variante «Rennen». Einzelheiten: [PRUEFUNG.md](PRUEFUNG.md) §8.
- **Fehler dieses Vorschlags:** Welle 2 hatte die Laufquelle schon als «passt nicht» eingestuft, Nachtrag 7 schloss sie aus, und die Koordination hatte Marathonzeiten aus Wettkämpfen ausgeschlossen. Das stand hier nicht.
- **Ergebnis:** Aus den gerechneten Kandidaten schliesst derzeit keiner eine Lücke.

## Empfehlung

1. Überholt (siehe Nachtrag): Plätze 1 bis 4 rechnen: erst Nachtrag im Statistikplan, dann zwei getrennte Rechnungen und unabhängige Prüfung. Anzeige nur mit Herkunftssatz («Studierende im Pflichttest», «selbst angegebene Rennzeiten»).
2. Platz 6 danach, als Variante und nur für Männer.
3. Platz 5 erst, wenn der Artikel erschienen ist und die Stufenform nennt.
4. Plätze 7 bis 10 vorerst nicht: zu klein, Zweifel an den Daten oder offene Protokollfrage.

## Geprüft und nicht vorgeschlagen

- `drop_jump_rsi`: drei Datensätze. Fallhöhen vermischt, Alter 9,6 bis 18,9 Jahre vermischt oder Sportarten vermischt.
- `casualty_drag_20m` und `loaded_march`: 30 und 29 Männer, darunter Zivilpersonen.
- `peak_punch_force`: 149 Boxer, aber Messgerät nicht genannt und Werte unstimmig; die Datei enthielt Initialen, Kopie gelöscht.
- `chin_up_max_reps`, `weighted_pull_up_1rm`, `grip_hang_time`, `taikt_kick_test`, `obstacle_course_sim`: laut Suche unter 30 Personen.
- `eccentric_adductor_strength`: 54 Personen, Messverfahren unbekannt.
- `cindy_20min_amrap`: nur Mittelwerte.

Für die übrigen Tests fand die Suche nichts Verwendbares. Sie deckt nicht jedes Synonym ab, und einige Ablagen (Harvard Dataverse, Suche bei Dryad) waren gesperrt. «Nichts gefunden» heisst nicht «gibt es nicht».
