# Referenzdatenbank: Leistungsdaten

Offene Datensätze, aus denen KYDON Vergleichswerte ableiten könnte. Hier stehen nur Skripte, Quellenangaben und zusammengefasste Werte. Rohdaten bleiben ausserhalb
des Repositorys, Namen und Kennungen werden beim Einlesen ersetzt. **Nichts davon ist menschlich geprüft, und nichts wird von hier aus in der App freigeschaltet.**

- [STATISTIKPLAN.md](STATISTIKPLAN.md): Regeln und Nachträge · [SCHEMA.md](SCHEMA.md): Felder · [PROTOKOLLE.md](PROTOKOLLE.md): Messprotokolle gegen KYDON-Tests
- [verzeichnis.json](verzeichnis.json): alle Quellen, zusammengeführt aus `teil-*.json`

## Neu laden und prüfen

```bash
python3 -I scripts/referenzdb/laden.py                 # laden, Prüfsummen, neu rechnen, mit werte/ vergleichen
python3 -I scripts/referenzdb/laden.py --nur cmj-15525532
python3 -I scripts/referenzdb/abgleich.py <id>         # erste gegen zweite Rechnung, braucht forschungsdaten/kontrolle/
python3 -I scripts/referenzdb/verzeichnis.py --pruefen # Verzeichnis und Zähler
```

Rohdaten liegen neben dem Repository unter `forschungsdaten/`. Rückkehrcode 0 bei `laden.py` heisst unverändert, 1 heisst Unterschied oder Fehler. Der Befehl schreibt nur mit
`--schreiben` und schaltet nie etwas frei.

**Monatliche Recherche:** `laden.py` einmal ausführen. OpenPowerlifting ändert sich laufend und wird als neuer Stand gemeldet; das ist kein Fehler, verlangt aber einen neuen
Abgleich beider Rechnungen und eine neue Prüfung, bevor Werte übernommen werden. Bei allen anderen Quellen bedeutet eine neue Prüfsumme: anhalten und nachsehen.

## Stand

<!-- zaehler:anfang -->
56 Einträge, davon 52 aus der übergebenen Projektliste und 4 eigene Funde. 15 Quellen wurden geladen.

| Entscheidung | Einträge |
|---|---|
| verwendet | 1 |
| wartet auf den Betreiber | 7 |
| geladen, nicht verwendet | 8 |
| lizenzbedingt ausgeschlossen | 10 |
| fachlich ausgeschlossen | 11 |
| enthält keine Leistungsdaten | 15 |
| nicht erreichbar | 4 |

| Wertedatei | Art | Gruppen | mit Median | mit Quartilen | mit P10 und P90 | übergeben | Tests | geprüft |
|---|---|---|---|---|---|---|---|---|
| [openpowerlifting.json](werte/openpowerlifting.json) | empirisch | 1760 | 1496 | 1342 | 1208 | 704 | `back_squat_1rm`, `bench_press_1rm`, `deadlift_1rm` | ki_doppelt_und_unabhaengig |
| [cmj-15525532.json](werte/cmj-15525532.json) | empirisch | 24 | 12 | 0 | 0 | 0 | `countermovement_jump` | ki_doppelt_und_unabhaengig |
| [jugend-14518979.json](werte/jugend-14518979.json) | empirisch | 16 | 0 | 0 | 0 | 0 | `countermovement_jump` | ki_doppelt |

«Übergeben» heisst: nach Prüfung ohne Zurückstellungsgrund und mit mindestens 120 Personen. Nur diese Gruppen gelten als verwertbar.

Einträge, Zeilen, Personen, Gruppen und Tests sind verschiedene Dinge und werden nicht addiert.

### Alle Einträge

| Nr. | Quelle | Lizenz | Entscheidung | Grund |
|---|---|---|---|---|
| 1 | [Stufentests Rad, Lauf, Kajak, Rudern](https://zenodo.org/records/6325735) | vorbehalt | lizenzbedingt ausgeschlossen | Nutzungsvorbehalt widerspricht der CC-Angabe und ist mehrdeutig; die Dateien enthalten Geburts- und Testdatum. Geladene Kopie gelöscht. Die neue Fassung von 2024 (10.5281/zenodo.10841412) trägt denselben Vorbehalt und wurde nicht geladen. Klärung mit den Autoren wäre Sache des Betreibers. |
| 9 | [Garmin FIT JavaScript SDK](https://github.com/garmin/fit-javascript-sdk) | vorbehalt | enthält keine Leistungsdaten | Repository geprüft: nur drei einzelne FIT-Testaktivitäten, keine Vergleichsdaten. Keine Open-Source-Lizenz; vor Einbau in die PWA oder Weitergabe den Vertragstext rechtlich prüfen. |
| 10 | [fitdecode](https://github.com/polyvertex/fitdecode) | MIT | enthält keine Leistungsdaten | Repository geprüft: FIT-Testdateien einzelner Aktivitäten verschiedener Geräte (38 .fit, 6 .csv), Personenzahl nicht feststellbar und keine Datenlizenz; keine Vergleichsdaten. |
| 15 | [OpenPowerlifting](https://openpowerlifting.gitlab.io/opl-csv/) | gemeinfrei | verwendet | Wettkampflasten, nur Einordnung im Wettkampffeld. Gleiche Rohdaten wie die schon eingebaute Arbeit 10.1016/j.jsams.2024.07.005, also kein zweiter Beleg. Die Quelle gibt ihre Daten gemeinfrei, sammelt sie aber von Verbänden; deren Rechte sind nicht geprüft. «Personen» zählt die Personen mit verwertbarer Zeile. |
| 16 | [OpenWeightlifting](https://github.com/euanwm/OpenWeightlifting) | vorbehalt | lizenzbedingt ausgeschlossen | Das Projekt gibt seine Daten gemeinfrei, hat sie aber laut README von den Ergebnisseiten der Verbände ausgelesen, unter anderem mit der Bibliothek sport80. Sport:80 verbietet automatisches Auslesen und gewerbliche Nutzung (Terms of Use, Abschnitte 3, 4 und 19); für Verbands-Unterseiten gelten vorrangig deren eigene Bedingungen, die nicht gelesen sind, und die Seite der IWF war nicht erreichbar. Nicht heruntergeladen. Abgeschlossen als lizenzbedingt ausgeschlossen: Die Erlaubnis der Verbände ist nicht belegt; wieder öffnen kann das nur der Betreiber. |
| 17 | [OpenLifter](https://gitlab.com/openpowerlifting/openlifter/) | AGPL-3.0-or-later | nicht erreichbar | GitLab antwortete beim vollständigen Dateibaum zweimal mit HTTP 429 (einmal gewartet). Ein Teilabzug (285 Dateien) zeigte keine Datendateien; vollständige Prüfung offen. |
| 18 | [Treadmill Maximal Exercise Tests (Universität Málaga)](https://physionet.org/content/treadmill-exercise-cardioresp/1.0.1/) | vorbehalt | lizenzbedingt ausgeschlossen | Nur wissenschaftliche Forschung, keine Weitergabe, aktuelle Schulungsnachweise verlangt. Auch eine Annahme durch den Betreiber würde die Nutzung im Produkt nicht erlauben. Nichts angenommen, nichts geladen. |
| 19 | [lactater (R-Paket)](https://cran.r-project.org/package=lactater) | MIT | fachlich ausgeschlossen | Quellpaket geprüft (laut Dokumentation, R-Daten nicht geöffnet): 16 Stufentests, davon 12 echt von rechnerisch 7 Personen, 4 simuliert; zu wenige für Vergleichswerte. Verweist auf Archive: Trinity College Dublin (Zenodo 10.5281/zenodo.10841412, CC BY 4.0, 835 Testdateien Rad/Rudern/Kajak/Lauf; im Verzeichnis liegt 6325735, Versionsbezug prüfen) und Heuberger 2018 (figshare 7240571). Enthält zudem Perzentile nach Fiedler 2025 (Allgemeinbevölkerung). |
| 20 | [spiro (R-Paket)](https://cran.r-project.org/package=spiro) | MIT | enthält keine Leistungsdaten | Quellpaket geprüft: drei Beispieldateien (zan_gxt, zan_ramp, hr_ramp.tcx) als Einzelmessungen, keine Vergleichsdaten. |
| 21 | [Dexie.js](https://github.com/dexie/Dexie.js) | Apache-2.0 | enthält keine Leistungsdaten | Speicherbibliothek für IndexedDB; kann keine Sportdaten enthalten und wurde nicht geklont. Konflikte zwischen Geräten und Speichergrenzen löst sie nicht. |
| 22 | [Workbox](https://github.com/GoogleChrome/workbox) | MIT | enthält keine Leistungsdaten | Service-Worker-Bibliothek; kann keine Sportdaten enthalten und wurde nicht geklont. |
| 27 | [js-lenex](https://github.com/Tiim/js-lenex) | ungeklaert | lizenzbedingt ausgeschlossen | examples/ enthält 32 LENEX-Dateien aus Wettkämpfen, davon 15 mit Ergebnissen (11720 Ergebnisse, 3043 nach Name und Geburtsdatum unterschiedene Personen). Personenbezogene Daten ohne erkennbare Freigabe; die MIT-Codelizenz deckt sie nicht. Nur gezählt, nichts übernommen. |
| 28 | [Polar BLE SDK](https://github.com/polarofficial/polar-ble-sdk) | vorbehalt | enthält keine Leistungsdaten | Repository geprüft: SDK und Beispiel-Apps, keine Messdaten (keine .csv, .fit oder .gpx). Nutzung nur nach den Bedingungen der Polar-Lizenz. |
| 29 | [40m sprint mechanics dataset, UiA/Olympiatoppen](https://doi.org/10.18710/PJONBM) | ungeklaert | wartet auf den Betreiber | Rechte widersprüchlich. Werte gerechnet, aber zurückgehalten. Die Autoren haben zu jeder Zeit 0,5 s addiert; das ist in unserer Rechnung abgezogen. |
| 30 | [CMJ: Bremsimpuls und Kraftentwicklung](https://zenodo.org/records/15525532) | CC-BY-4.0 | geladen, nicht verwendet | Alle Gruppen unter 120 Personen (Basketball: 97 Männer, 54 Frauen). Nur eigene Variante: Mittel aus drei Sprüngen statt des höchsten. |
| 31 | [Chronojump](https://gitlab.gnome.org/GNOME/chronojump) | GPL-2.0-or-later | fachlich ausgeschlossen | Dateibaum über die GitLab-Schnittstelle nur teilweise gelesen (22550 Dateien, dann abgebrochen). Gefunden: Encoder- und Kraftsensor-Testsignale, fast leere Testdatenbanken und Zwischenzeiten einzelner Weltklasse-Sprinter (17 Zeilen, 14 Namen) ohne Datenlizenz; zu klein und nicht vergleichbar. |
| 32 | [JumpMetrics (Force Plate Jump Analyses)](https://github.com/stevenhirsch/force-plate-jump-analyses) | MIT | geladen, nicht verwendet | Beispieldateien weniger Sprünge zur Prüfung von Rechenwegen (2000 und 1000 Hz), keine Vergleichsgruppe; Herkunft der Aufnahmen nicht beschrieben. Geeignet nur als Prüffall für die Sprunghöhe aus dem Impuls. |
| 33 | [NeuromecHAHNics Counter-Movement-Jump](https://github.com/NeuromecHAHNics/Counter-Movement-Jump) | ungeklaert | fachlich ausgeschlossen | Laut README ein einzelner Beispielsprung (Kraft, Schwerpunkt, EMG), also keine Vergleichsgruppe. Ohne Lizenz nicht heruntergeladen. |
| 34 | [kloppy](https://github.com/PySport/kloppy) | BSD-3-Clause | fachlich ausgeschlossen | Testdateien sind Auszüge von Fussball-Ereignis- und Positionsdaten ohne Kennzahl eines KYDON-Tests. Verlinkte externe Datensammlungen (Metrica, StatsBomb, Impect, PFF) sind Spieldaten; deren Rechte wurden nicht geprüft. |
| 35 | [Nachwuchsfussball: CMJ, 505 und Sprint](https://zenodo.org/records/14518979) | CC-BY-4.0 | fachlich ausgeschlossen | Zwei Gruppen mit 16 und 14 Personen, weder Geschlecht noch Alter angegeben. Zu klein für jede Referenz. |
| 36 | [SoccerMon](https://zenodo.org/records/10033832) | CC-BY-4.0 | geladen, nicht verwendet | Tägliches Befinden, Belastung, Verletzungen und GPS-Aufzeichnungen zweier norwegischer Frauenteams; kein Leistungstest aus dem Katalog. Geladen nur die Selbstberichte (50 Personen unter Zufallskennungen, darunter Gesundheitsangaben); die GPS-Archive (zusammen rund 99 GB, mit Ortskoordinaten) nicht geladen. «zeilen» ist die Zahl der Selbstberichte laut Artikel, nicht nachgezählt. |
| 43 | [Concept2 Logbook Rankings](https://log.concept2.com/rankings) | vorbehalt | wartet auf den Betreiber | Gewerbliche Nutzung nur mit schriftlicher Zustimmung, die nur der Betreiber einholen kann. Nur die Bedingungen gelesen, nichts ausgelesen; die Einträge wären ausserdem selbst gewählt. |
| 44 | [GoldenCheetah](https://www.goldencheetah.org/) | GPL-3.0-or-later | enthält keine Leistungsdaten | Repository geprüft: test/ enthält einzelne Aktivitätsdateien ohne Datenlizenz, keine Vergleichsdaten. Verweist auf GoldenCheetah OpenData (OSF 6hfpz), im Verzeichnis eigens als goldencheetah-6hfpz geführt. |
| 45 | [GoldenCheetah OpenData](https://osf.io/6hfpz/) | CC0-1.0 | geladen, nicht verwendet | Freiwillig hochgeladene Trainingsaufzeichnungen, je Person ein Archiv (6614 Archive, zusammen 115,6 GB). Bestwerte aus beliebigen Einheiten sind kein Test unter Vorgabe, deshalb kein Vergleich mit ftp_20min. Zur Ansicht geladen wurde ein einzelnes Beispielarchiv; Dateiname und Prüfsumme stehen hier nicht, weil der Name eine Personenkennung ist. |
| 46 | [OpenSplitTime](https://github.com/SplitTime/OpenSplitTime) | MIT | fachlich ausgeschlossen | spec/fixtures enthält Testbestände zu Ultraläufen (Personen, Zwischenzeiten, historische Angaben als CSV). Kein KYDON-Test, Testfixtures ohne Datenlizenz. |
| 47 | [trackeR (R-Paket)](https://cran.r-project.org/package=trackeR) | GPL-3.0-only | enthält keine Leistungsdaten | Quellpaket geprüft (laut Dokumentation, R-Daten nicht geöffnet): 33 und 1 Lauftraining sowie einzelne GPX-, TCX- und JSON-Beispiele; keine Personenzahl genannt, keine Vergleichsdaten. |
| 56 | [FitTrackee](https://codeberg.org/FitTrackee/FitTrackee) | AGPL-3.0-only | nicht erreichbar | Codeberg hat die IP dieser Sitzung gesperrt (HTTP 429, «IP address has been blocked»; einmal wiederholt). Das Laden eines Quellpakets von einem anderen Verteiler hat der Auto-Modus abgelehnt; Beispieldaten ungeprüft. |
| 57 | [Garmin FIT Python SDK](https://github.com/garmin/fit-python-sdk) | vorbehalt | enthält keine Leistungsdaten | Repository geprüft: nur drei einzelne FIT-Testaktivitäten, keine Vergleichsdaten. Keine Open-Source-Lizenz; vor Einbau in die PWA oder Weitergabe den Vertragstext rechtlich prüfen. |
| 58 | [OpenTracks](https://codeberg.org/OpenTracksApp/OpenTracks) | ungeklaert | nicht erreichbar | Codeberg hat die IP dieser Sitzung gesperrt (HTTP 429, «IP address has been blocked»; einmal wiederholt). Das Laden eines Quellpakets von einem anderen Verteiler hat der Auto-Modus abgelehnt; Beispieldaten ungeprüft. |
| 59 | [gpxpy](https://github.com/tkrajina/gpxpy) | Apache-2.0 | enthält keine Leistungsdaten | Repository geprüft: 29 einzelne GPX-Testdateien (Strecken), keine Vergleichsdaten. Start- und Zielorte vor einer Freigabe entfernen. |
| 60 | [OWLCMS 4](https://github.com/owlcms/owlcms4) | NPOSL-3.0 | enthält keine Leistungsdaten | Wettkampfsoftware für Gewichtheben; das geprüfte Repository enthält nur Lizenz und Anleitung, keine Ergebnisdaten. Die Lizenz ist auf nicht gewinnorientierte Nutzung zugeschnitten. |
| 61 | [pyrox-client](https://github.com/vmatei2/pyrox-client) | MIT | wartet auf den Betreiber | Blockiert: HYROX-Nutzungsbedingungen laut Lesung der Koordination, Betreiber entscheidet. Laut Koordination untersagen Ziff. 5.4 und 6.1 die Nutzung in KI-Systemen, auch für abgeleitete Sammlungen. Client nicht ausgeführt, keine Ergebnisdaten abgerufen. |
| 64 | [International normative 20 m shuttle run values (50 Länder)](https://commons.und.edu/ehb-fac/26/) | CC-BY-NC-4.0 | lizenzbedingt ausgeschlossen | Nur nicht gewerbliche Nutzung erlaubt; auf den geprüften Seiten sind keine Einzelwerte angeboten. Für den 20-m-Shuttle ist bereits eine CC-BY-Quelle entschieden (10.3389/fpsyg.2021.627834). |
| 71 | [Long-Term Performance Trajectories in Classic Powerlifting (Begleitdaten)](https://zenodo.org/records/20282050) | CC-BY-4.0 | geladen, nicht verwendet | Auszug aus OpenIPF (Stand 14.02.2026), also dieselben Wettkämpfe wie in OpenPowerlifting, und nur Personen mit mindestens 10 Wettkämpfen: doppelt und stark ausgewählt. Die Datei enthält Klarnamen und Geburtsjahrgangsklasse; die lokale Kopie der Haupttabelle wurde nach der Sichtung gelöscht. |
| 72 | [whippr (R-Paket)](https://cran.r-project.org/package=whippr) | MIT | geladen, nicht verwendet | Quellpaket geprüft (laut Dokumentation, R-Daten nicht geöffnet): keine Einzelpersonen, aber abgeschriebene Gruppenwerte zu VO2peak (FRIEND, Kaminsky 2022) und Fettoxidation (Maunder 2018). Falls gewünscht, an der Originalpublikation samt Rechten prüfen. |
| 76 | [SJSU D1 Swim Dataset (SwimmerVision)](https://sjsu-swimmervision.github.io/) | ungeklaert | fachlich ausgeschlossen | Bilder und Videos von Schwimmerinnen für die Posenerkennung, keine Zeiten und kein Leistungstest. Nicht heruntergeladen. |
| 77 | [Gadgetbridge](https://gadgetbridge.org/) | ungeklaert | nicht erreichbar | Codeberg hat die IP dieser Sitzung gesperrt (HTTP 429, «IP address has been blocked»; einmal wiederholt). Das Laden eines Quellpakets von einem anderen Verteiler hat der Auto-Modus abgelehnt; Beispieldaten ungeprüft. gadgetbridge.org war ebenfalls nicht erreichbar. |
| 78 | [HeartPy](https://github.com/paulvangentcom/heartrate_analysis_python) | ungeklaert | enthält keine Leistungsdaten | Repository geprüft: Beispielsignale (PPG, EKG; teils PhysioNet: MIT-BIH, European ST-T) einzelner Aufnahmen, keine Leistungswerte von Sportlern. Lizenzwiderspruch: LICENSE, README und setup.py sagen MIT, heartpy/__init__.py sagt GPL-3.0; vor Codeübernahme klären. |
| 79 | [NeuroKit2](https://neuropsychology.github.io/NeuroKit/functions/data.html) | ungeklaert | enthält keine Leistungsdaten | Repository geprüft: physiologische Beispielsignale (u. a. EKG aus MIT-BIH, Atmung, EEG) weniger Aufnahmen, keine Leistungswerte von Sportlern. |
| 80 | [PAMAP2 Physical Activity Monitoring](https://archive.ics.uci.edu/dataset/231/pamap2+physical+activity+monitoring) | CC-BY-4.0 | fachlich ausgeschlossen | Bewegungssensoren und Herzfrequenz bei 18 Alltags- und Sporttätigkeiten von nur 9 Personen. Kein Leistungstest und weit unter der Mindestzahl; deshalb nicht heruntergeladen. Die Personenzahl stammt von der Datensatzseite. |
| 81 | [pyHRV](https://github.com/PGomes92/pyhrv) | BSD-3-Clause | enthält keine Leistungsdaten | Repository geprüft: nur Beispielsignale und Beispielberichte (EKG, RR-Reihen) unter pyhrv/files, keine Leistungsdaten vieler Personen. |
| 82 | [Race Horology](https://github.com/RaceHorology/RaceHorology) | AGPL-3.0-or-later | fachlich ausgeschlossen | Testbestände einer Ski-Zeitnahme (Teilnehmerlisten, Zeiten, FIS-Punktelisten) mit personenbezogenen Angaben; kein KYDON-Test und keine Datenlizenz. Nichts übernommen. |
| 83 | [StatsBomb Open Data (Hudl)](https://github.com/statsbomb/open-data) | vorbehalt | lizenzbedingt ausgeschlossen | Gewerbliche Verwertung ist auch für abgeleitete Auswertungen untersagt. Es sind Spielereignisse im Fussball ohne Leistungstest. |
| 84 | [Laurie on Tracking](https://github.com/Friends-of-Tracking-Data-FoTD/LaurieOnTracking) | MIT | enthält keine Leistungsdaten | Repository geprüft: nur Code und ein Modellraster (EPV_grid.csv). Die Positionsdaten liegen extern bei Metrica und sind Spieldaten ohne KYDON-Test. |
| 85 | [Metrica Sports Sample Data](https://github.com/metrica-sports/sample-data) | ungeklaert | fachlich ausgeschlossen | Positions- und Ereignisdaten von drei anonymisierten Fussballspielen, kein Leistungstest. Ohne Lizenz nicht heruntergeladen. |
| 86 | [Hüftkraft über 36 Wochen, Premier League 2019–20](https://bordar.bournemouth.ac.uk/536/) | CC-BY-ND-4.0 | lizenzbedingt ausgeschlossen | ND untersagt die Weitergabe bearbeiteter Fassungen. Nur 17 Spieler, Saisonverlauf statt Vergleichsgruppe. Nicht geladen; die Seite verweist auf eine neuere Fassung, deren Lizenz nicht geprüft ist. |
| 95 | [HYROX Results](https://results.hyrox.com/) | vorbehalt | wartet auf den Betreiber | Blockiert: Die Nutzungsbedingungen untersagen Auslesen, gewerbliche Nutzung und die Nutzung in KI-Systemen; Betreiber entscheidet. Gilt auch für daraus abgeleitete Ergebnissammlungen in fremden Repositorien. Keine Ergebnisse geladen, kein weiterer Abruf. |
| 96 | [World Aquatics Rankings](https://www.worldaquatics.com/swimming/rankings) | vorbehalt | wartet auf den Betreiber | Nutzung nur mit schriftlicher Lizenz des Verbandes, die nur der Betreiber einholen kann. Nur die Bedingungen gelesen, nichts ausgelesen. |
| 98 | [Marathon Data 2000–2019](https://zenodo.org/records/6959864) | vorbehalt | lizenzbedingt ausgeschlossen | Ergebnislisten von zehn US-Marathons. Woher sie stammen und ob die Hochschule sie freigeben durfte, ist nicht angegeben, und ein Begleitartikel war nicht zu finden. Nicht heruntergeladen; Spalten, Personenbezug und Netto-/Bruttozeit daher unbekannt. Abgeschlossen als lizenzbedingt ausgeschlossen: Die Rechte an den Ergebnislisten sind nicht belegt; wieder öffnen kann das nur der Betreiber. |
| 103 | [pytrainer](https://sourceforge.net/projects/pytrainer/) | GPL-2.0-only | lizenzbedingt ausgeschlossen | Copyleft (GPL-2.0): Der Code wird nicht übernommen. Quellpaket und Dateibaum sind nicht durchgesehen, weil der Abruf abgelehnt wurde; ob Beispieldaten beiliegen, ist unbekannt. Eine Datenlizenz ist nicht geprüft; ohne sie käme nichts in die App. |
| 106 | [Tennis Match Charting Project](https://github.com/JeffSackmann/tennis_MatchChartingProject) | CC-BY-NC-SA-4.0 | lizenzbedingt ausgeschlossen | Gewerbliche Nutzung ausgeschlossen. Schlagfolgen von Profispielen mit Spielernamen, kein Leistungstest. |
| 107 | [World Athletics Top Lists](https://worldathletics.org/records/toplists) | vorbehalt | wartet auf den Betreiber | Jede Nutzung von Ergebnissen und Ranglisten braucht vorherige schriftliche Zustimmung, die nur der Betreiber einholen kann. Nur Bedingungen und Hinweis gelesen, nichts gespeichert. |
| – | [CHDR1514: Laktat und Leistung bei trainierten Radfahrern](https://figshare.com/articles/dataset/_/7240571) | ungeklaert | fachlich ausgeschlossen | Medikamentenstudie mit Erythropoetin an trainierten Radfahrern, also keine Vergleichsgruppe für Athleten. Nur die Metadaten gelesen. |
| – | [Percentile rankings, IWF-Jugend-WM (Gewichtheben)](https://journal.iusca.org/index.php/Journal/article/view/404) | CC-BY-4.0 | geladen, nicht verwendet | Keine Einzelwerte veröffentlicht, nur gedruckte Perzentile je Gewichtsklasse (398 Jungen, 414 Mädchen, 13–17 Jahre, WM 2019, 2021–2023). Die Klassen haben meist unter 50 Personen, also unter unserer Mindestzahl. Tabellen 1 und 3 liegen bereits in docs/forschung/welle2/werte. |
| – | [Percentile rankings, IWF-Senioren-WM (Gewichtheben)](https://journal.iusca.org/index.php/Journal/article/view/252) | CC-BY-4.0 | geladen, nicht verwendet | Keine Einzelwerte veröffentlicht, nur gedruckte Perzentile je Gewichtsklasse (972 Männer, 890 Frauen, WM 2018, 2019, 2021, 2022; abgeschrieben von der IWF-Website). Die Tabellen 1 und 3 liegen bereits in docs/forschung/welle2/werte; nur als Art «publiziert», nicht nachrechenbar. |
| – | [Alters- und geschlechtsbezogene Perzentile im Schwimmen, Zusatzdatei 1](https://doi.org/10.1038/s41598-022-13837-3) | CC-BY-4.0 | wartet auf den Betreiber | Rechte offen: Der Artikel steht unter CC BY 4.0, die Rechte an der Ausgangsdatenbank der Schwimmzeiten sind nicht geklärt. Modellierte Perzentiltabellen der Autoren, keine Einzelwerte. Nur Einordnung im Wettkampffeld auf der 25-m-Bahn. |
<!-- zaehler:ende -->
