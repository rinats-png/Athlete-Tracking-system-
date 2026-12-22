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
56 Einträge, davon 53 aus der übergebenen Projektliste und 3 eigene Funde. 11 Quellen wurden geladen.

| Entscheidung | Einträge |
|---|---|
| verwendet | 1 |
| wartet auf den Betreiber | 6 |
| offen | 22 |
| geladen, nicht verwendet | 7 |
| lizenzbedingt ausgeschlossen | 5 |
| fachlich ausgeschlossen | 5 |
| enthält keine Leistungsdaten | 2 |
| nicht erreichbar | 8 |

| Wertedatei | Art | Gruppen | mit Median | mit Quartilen | mit P10 und P90 | übergeben | Tests | geprüft |
|---|---|---|---|---|---|---|---|---|
| [openpowerlifting.json](werte/openpowerlifting.json) | empirisch | 1760 | 1496 | 1342 | 1208 | 704 | `back_squat_1rm`, `bench_press_1rm`, `deadlift_1rm` | ki_doppelt_und_unabhaengig |
| [cmj-15525532.json](werte/cmj-15525532.json) | empirisch | 24 | 12 | 0 | 0 | 0 | `countermovement_jump` | ki_doppelt_und_unabhaengig |
| [jugend-14518979.json](werte/jugend-14518979.json) | empirisch | 16 | 0 | 0 | 0 | 0 | `countermovement_jump` | ki_doppelt |
| [schwimmen-born.json](werte/schwimmen-born.json) | modelliert | 264 | 264 | 264 | 264 | 0 | `swim_100m`, `swim_100m_backstroke`, `swim_100m_breaststroke`, `swim_100m_butterfly`, `swim_400m`, `swim_50m` | ki_doppelt_und_unabhaengig |

«Übergeben» heisst: nach Prüfung ohne Zurückstellungsgrund und mit mindestens 120 Personen. Nur diese Gruppen gelten als verwertbar.

Einträge, Zeilen, Personen, Gruppen und Tests sind verschiedene Dinge und werden nicht addiert.

### Alle Einträge

| Nr. | Quelle | Lizenz | Entscheidung | Grund |
|---|---|---|---|---|
| 1 | [Stufentests Rad, Lauf, Kajak, Rudern](https://zenodo.org/records/6325735) | vorbehalt | lizenzbedingt ausgeschlossen | Nutzungsvorbehalt widerspricht der CC-Angabe und ist mehrdeutig; die Dateien enthalten Geburts- und Testdatum. Geladene Kopie gelöscht. Klärung mit den Autoren wäre Sache des Betreibers. |
| 9 | [Garmin FIT JavaScript SDK](https://github.com/garmin/fit-javascript-sdk) | ungeklaert | offen | Import von FIT-Dateien im Browser. Lizenztext nicht gelesen, Repository nicht erreichbar; Beispieldaten nicht geprüft. |
| 10 | [fitdecode](https://github.com/polyvertex/fitdecode) | MIT | offen | Zweiter, unabhängiger FIT-Decoder für den Abgleich von Runden und Zeitstempeln. Die Paketbeschreibung nennt keine Beispieldaten; Repository und Datenordner nicht geprüft. |
| 11 | [Intervals.icu Workout Builder (Formatbeschreibung)](https://forum.intervals.icu/t/workout-builder/1163) | ungeklaert | enthält keine Leistungsdaten | Forumsbeitrag mit Textsyntax für Trainingsintervalle, ohne Messdaten. Nur als Bedienvorbild nutzbar; Rechte an Inhalten offen. |
| 15 | [OpenPowerlifting](https://openpowerlifting.gitlab.io/opl-csv/) | gemeinfrei | verwendet | Wettkampflasten, nur Einordnung im Wettkampffeld. Gleiche Rohdaten wie die schon eingebaute Arbeit 10.1016/j.jsams.2024.07.005, also kein zweiter Beleg. Die Quelle gibt ihre Daten gemeinfrei, sammelt sie aber von Verbänden; deren Rechte sind nicht geprüft. «Personen» zählt die Personen mit verwertbarer Zeile. |
| 16 | [OpenWeightlifting](https://github.com/euanwm/OpenWeightlifting) | vorbehalt | offen | Das Projekt gibt seine Daten gemeinfrei, hat sie aber laut README von den Ergebnisseiten der Verbände ausgelesen, unter anderem mit der Bibliothek sport80. Sport:80 verbietet automatisches Auslesen und gewerbliche Nutzung (Terms of Use, Abschnitte 3, 4 und 19); für Verbands-Unterseiten gelten vorrangig deren eigene Bedingungen, die nicht gelesen sind, und die Seite der IWF war nicht erreichbar. Nicht heruntergeladen. |
| 17 | [OpenLifter](https://gitlab.com/openpowerlifting/openlifter/) | AGPL-3.0-or-later | offen | Software für lokale Wettkämpfe; Wettkampfergebnisse sind keine allgemeine Leistungsnorm und getrennt vom Programm zu behandeln. Beispiel- oder Testdaten im Repository nicht geprüft; bei Code-Übernahme Copyleft beachten. |
| 18 | [Treadmill Maximal Exercise Tests (Universität Málaga)](https://physionet.org/content/treadmill-exercise-cardioresp/1.0.1/) | vorbehalt | lizenzbedingt ausgeschlossen | Nur wissenschaftliche Forschung, keine Weitergabe, aktuelle Schulungsnachweise verlangt. Auch eine Annahme durch den Betreiber würde die Nutzung im Produkt nicht erlauben. Nichts angenommen, nichts geladen. |
| 19 | [lactater (R-Paket)](https://cran.r-project.org/package=lactater) | MIT | offen | Laktatschwellen nach mehreren Verfahren (u. a. Dmax, OBLA, IAT) mit Bootstrap-Konfidenzintervallen; Verfahrens-ID mitspeichern. Beispieldaten im Paket nicht geprüft. |
| 20 | [spiro (R-Paket)](https://cran.r-project.org/package=spiro) | ungeklaert | offen | Import und Verarbeitung von Spiroergometrie-Rohdaten (Cortex, Cosmed, Vyntus, ZAN). Mitgeliefertes Beispiel zan_gxt vorhanden, nicht geladen; Protokoll und Mittelungsdauer versionieren. |
| 21 | [Dexie.js](https://github.com/dexie/Dexie.js) | Apache-2.0 | offen | Bibliothek für IndexedDB, mit der eine Messung und ihr ausstehender Versand lokal gespeichert werden können. Konflikte zwischen Geräten und Speichergrenzen sind damit nicht gelöst; keine Daten geprüft. |
| 22 | [Workbox](https://github.com/GoogleChrome/workbox) | MIT | offen | Service-Worker-Bibliothek für offline nutzbare Oberflächen. Lizenz über npm gelesen; Repository nicht erreichbar, Testbeispiele nicht geprüft. |
| 27 | [js-lenex](https://github.com/Tiim/js-lenex) | ungeklaert | offen | Liest LENEX-3.0-Dateien (.lef, .lxf). Die README nennt eine Beispieldatei im Repository, nicht geladen; Meldezeit, Ergebnis und Staffelabschnitt getrennt prüfen. |
| 28 | [Polar BLE SDK](https://github.com/polarofficial/polar-ble-sdk) | ungeklaert | nicht erreichbar | Native Anbindung an Brust- und Armsensoren. Herstellerquelle und Lizenz nicht erreichbar; Gerätesupport pro Sensor und Plattform ungeprüft, nicht zwingend in einer PWA verfügbar. |
| 29 | [40m sprint mechanics dataset, UiA/Olympiatoppen](https://doi.org/10.18710/PJONBM) | ungeklaert | wartet auf den Betreiber | Rechte widersprüchlich. Werte gerechnet, aber zurückgehalten. Die Autoren haben zu jeder Zeit 0,5 s addiert; das ist in unserer Rechnung abgezogen. |
| 30 | [CMJ: Bremsimpuls und Kraftentwicklung](https://zenodo.org/records/15525532) | CC-BY-4.0 | geladen, nicht verwendet | Alle Gruppen unter 120 Personen (Basketball: 97 Männer, 54 Frauen). Nur eigene Variante: Mittel aus drei Sprüngen statt des höchsten. |
| 31 | [Chronojump](https://gitlab.gnome.org/GNOME/chronojump) | GPL-2.0-or-later | offen | Sprung-, Lauf- und Encoderprotokolle für den Vergleich von Messgeräten. Beispiel- und Testdaten im Repository nicht geprüft; Kontaktmatte und Video nicht vermischen; Copyleft beachten. |
| 32 | [JumpMetrics (Force Plate Jump Analyses)](https://github.com/stevenhirsch/force-plate-jump-analyses) | MIT | geladen, nicht verwendet | Beispieldateien weniger Sprünge zur Prüfung von Rechenwegen (2000 und 1000 Hz), keine Vergleichsgruppe; Herkunft der Aufnahmen nicht beschrieben. Geeignet nur als Prüffall für die Sprunghöhe aus dem Impuls. |
| 33 | [NeuromecHAHNics Counter-Movement-Jump](https://github.com/NeuromecHAHNics/Counter-Movement-Jump) | ungeklaert | fachlich ausgeschlossen | Laut README ein einzelner Beispielsprung (Kraft, Schwerpunkt, EMG), also keine Vergleichsgruppe. Ohne Lizenz nicht heruntergeladen. |
| 34 | [kloppy](https://github.com/PySport/kloppy) | BSD-3-Clause | offen | Vereinheitlicht Ereignis- und Positionsdaten mehrerer Anbieter. Die README verlinkt externe Beispieldaten (Metrica sample-data, StatsBomb open-data, Impect open-data, PFF über Google Drive); deren Rechte sind gesondert zu prüfen. Positionsdaten sind kein Sprinttest. |
| 35 | [Nachwuchsfussball: CMJ, 505 und Sprint](https://zenodo.org/records/14518979) | CC-BY-4.0 | fachlich ausgeschlossen | Zwei Gruppen mit 16 und 14 Personen, weder Geschlecht noch Alter angegeben. Zu klein für jede Referenz. |
| 36 | [SoccerMon](https://zenodo.org/records/10033832) | CC-BY-4.0 | geladen, nicht verwendet | Tägliches Befinden, Belastung, Verletzungen und GPS-Aufzeichnungen zweier norwegischer Frauenteams; kein Leistungstest aus dem Katalog. Geladen nur die Selbstberichte (50 Personen unter Zufallskennungen, darunter Gesundheitsangaben); die GPS-Archive (zusammen rund 99 GB, mit Ortskoordinaten) nicht geladen. «zeilen» ist die Zahl der Selbstberichte laut Artikel, nicht nachgezählt. |
| 43 | [Concept2 Logbook Rankings](https://log.concept2.com/rankings) | vorbehalt | wartet auf den Betreiber | Gewerbliche Nutzung nur mit schriftlicher Zustimmung, die nur der Betreiber einholen kann. Nur die Bedingungen gelesen, nichts ausgelesen; die Einträge wären ausserdem selbst gewählt. |
| 44 | [GoldenCheetah](https://www.goldencheetah.org/) | ungeklaert | offen | Leistungsdauer-Kurven und Mehrsport-Auswertungen zur Plausibilitätskontrolle. Modellparameter und Rechenweg nicht gelesen; die Website nennt keinen Lizenznamen. |
| 45 | [GoldenCheetah OpenData](https://osf.io/6hfpz/) | CC0-1.0 | geladen, nicht verwendet | Freiwillig hochgeladene Trainingsaufzeichnungen, je Person ein Archiv (6614 Archive, zusammen 115,6 GB). Bestwerte aus beliebigen Einheiten sind kein Test unter Vorgabe, deshalb kein Vergleich mit ftp_20min. Zur Ansicht geladen wurde ein einzelnes Beispielarchiv; Dateiname und Prüfsumme stehen hier nicht, weil der Name eine Personenkennung ist. |
| 46 | [OpenSplitTime](https://github.com/SplitTime/OpenSplitTime) | ungeklaert | nicht erreichbar | Zwischenzeiten bei Läufen mit mehreren Kontrollpunkten. Repository nicht erreichbar; Lizenz und Beispieldaten ungeprüft. Rechte an fremden Wettkampfdaten damit nicht geklärt. |
| 47 | [trackeR (R-Paket)](https://cran.r-project.org/package=trackeR) | GPL-3.0-only | offen | GPS-Sitzungsdaten von Lauf-, Rad- und Schwimmgeräten mit einheitlichen Einheiten. Lücken nicht als Pausen werten. Beispieldatensätze nicht geprüft; im Referenzhandbuch fand sich kein Datensatzname. |
| 56 | [FitTrackee](https://codeberg.org/FitTrackee/FitTrackee) | ungeklaert | nicht erreichbar | Selbst gehostetes Aktivitätstagebuch. Codeberg hat den Zugriff aus dieser Sitzung gesperrt (HTTP 429), fittrackee.org war nicht erreichbar. Lizenz und Regeln für Routendaten ungeprüft. |
| 57 | [Garmin FIT Python SDK](https://github.com/garmin/fit-python-sdk) | ungeklaert | offen | Unabhängige Kontrolle importierter FIT-Dateien in Python-Tests, gleiche Spezifikation wie das JS-SDK. Lizenz unbekannt; Repository nicht erreichbar, Testdateien nicht geprüft. |
| 58 | [OpenTracks](https://codeberg.org/OpenTracksApp/OpenTracks) | ungeklaert | nicht erreichbar | Smartphone-GPS-Aufzeichnung als Vergleich zur lokalen Streckenmessung. Codeberg hat den Zugriff aus dieser Sitzung gesperrt (HTTP 429), der GitHub-Spiegel ist gesperrt. Lizenz und Stand ungeprüft. |
| 59 | [gpxpy](https://github.com/tkrajina/gpxpy) | Apache-2.0 | offen | GPX-Parser für Strecken und Zeitstempel. Testdateien im Repository nicht geprüft; Start- und Zielorte vor einer Freigabe entfernen. |
| 60 | [OWLCMS 4](https://github.com/owlcms/owlcms4) | NPOSL-3.0 | enthält keine Leistungsdaten | Wettkampfsoftware für Gewichtheben; das geprüfte Repository enthält nur Lizenz und Anleitung, keine Ergebnisdaten. Die Lizenz ist auf nicht gewinnorientierte Nutzung zugeschnitten. |
| 61 | [pyrox-client](https://github.com/vmatei2/pyrox-client) | MIT | offen | Python-Client und MCP-Server für HYROX-Ergebnisse (laut README 1,2 Mio. Ergebnisse). Der Client erteilt keine Rechte an den Ergebnissen; deren Rechte sind nicht geklärt. Kein Abruf ausgeführt. |
| 62 | [Workout Converter](https://github.com/mherb/workout-converter) | ungeklaert | nicht erreichbar | Umwandlung von Zwift .zwo in Wahoo .plan, laut Liste nur in dieser Richtung. Repository nicht erreichbar; Lizenz und Beispieldateien ungeprüft. |
| 64 | [International normative 20 m shuttle run values (50 Länder)](https://commons.und.edu/ehb-fac/26/) | CC-BY-NC-4.0 | lizenzbedingt ausgeschlossen | Nur nicht gewerbliche Nutzung erlaubt; auf den geprüften Seiten sind keine Einzelwerte angeboten. Für den 20-m-Shuttle ist bereits eine CC-BY-Quelle entschieden (10.3389/fpsyg.2021.627834). |
| 71 | [Long-Term Performance Trajectories in Classic Powerlifting (Begleitdaten)](https://zenodo.org/records/20282050) | CC-BY-4.0 | geladen, nicht verwendet | Auszug aus OpenIPF (Stand 14.02.2026), also dieselben Wettkämpfe wie in OpenPowerlifting, und nur Personen mit mindestens 10 Wettkämpfen: doppelt und stark ausgewählt. Die Datei enthält Klarnamen und Geburtsjahrgangsklasse; die lokale Kopie der Haupttabelle wurde nach der Sichtung gelöscht. |
| 72 | [whippr (R-Paket)](https://cran.r-project.org/package=whippr) | MIT | offen | Aufbereitung von Gasaustausch-Rohdaten und Untersuchung verschiedener Zeitfenster. Doppelte Filterung protokollieren; Beispieldaten im Paket nicht geprüft. |
| 76 | [SJSU D1 Swim Dataset (SwimmerVision)](https://sjsu-swimmervision.github.io/) | ungeklaert | fachlich ausgeschlossen | Bilder und Videos von Schwimmerinnen für die Posenerkennung, keine Zeiten und kein Leistungstest. Nicht heruntergeladen. |
| 77 | [Gadgetbridge](https://gadgetbridge.org/) | ungeklaert | nicht erreichbar | Android-App für lokal angebundene Wearables als Alternative zur Cloud. Projektseite nicht erreichbar, Codeberg gesperrt; Rohdatenzugang und Messqualität pro Modell ungeprüft. |
| 78 | [HeartPy](https://github.com/paulvangentcom/heartrate_analysis_python) | ungeklaert | offen | Herzschlag-Erkennung in PPG- und EKG-Signalen. Die Beispiel-Notebooks nutzen laut Beschreibung Smartwatch-, Smart-Ring- und verrauschte EKG-Daten (MIT-BIH); die Datenlizenz ist ungeklärt. |
| 79 | [NeuroKit2](https://neuropsychology.github.io/NeuroKit/functions/data.html) | ungeklaert | offen | Testdatensätze (EKG, Atmung, EEG, Ruhe-EKG/PPG/Atmung mit 1 bis 4 Personen, Bildbetrachtung) werden per nk.data() aus dem Netz geladen, nicht mitgeliefert. Quelle und Lizenz der Datensätze fehlen in der Doku. |
| 80 | [PAMAP2 Physical Activity Monitoring](https://archive.ics.uci.edu/dataset/231/pamap2+physical+activity+monitoring) | CC-BY-4.0 | fachlich ausgeschlossen | Bewegungssensoren und Herzfrequenz bei 18 Alltags- und Sporttätigkeiten von nur 9 Personen. Kein Leistungstest und weit unter der Mindestzahl; deshalb nicht heruntergeladen. Die Personenzahl stammt von der Datensatzseite. |
| 81 | [pyHRV](https://github.com/PGomes92/pyhrv) | ungeklaert | offen | Kennwerte der Herzfrequenzvariabilität, auf bekannten RR-Reihen nachrechenbar. Lizenztext nicht gelesen; Datensätze nicht geprüft. |
| 82 | [Race Horology](https://github.com/RaceHorology/RaceHorology) | ungeklaert | nicht erreichbar | Deutschsprachige Startnummern-, Klassen- und Zeitmessungslogik (ALGE, Microgate). Repository gesperrt; bis zur Lizenzklärung nur als Dokumentationsquelle. |
| 83 | [StatsBomb Open Data (Hudl)](https://github.com/statsbomb/open-data) | vorbehalt | lizenzbedingt ausgeschlossen | Gewerbliche Verwertung ist auch für abgeleitete Auswertungen untersagt. Es sind Spielereignisse im Fussball ohne Leistungstest. |
| 84 | [Laurie on Tracking](https://github.com/Friends-of-Tracking-Data-FoTD/LaurieOnTracking) | ungeklaert | nicht erreichbar | Synchronisierung von Metrica-Positionsdateien und Ableitung räumlicher Kennzahlen. Repository nicht erreichbar; Lizenz der externen Beispieldaten gesondert klären. |
| 85 | [Metrica Sports Sample Data](https://github.com/metrica-sports/sample-data) | ungeklaert | fachlich ausgeschlossen | Positions- und Ereignisdaten von drei anonymisierten Fussballspielen, kein Leistungstest. Ohne Lizenz nicht heruntergeladen. |
| 95 | [HYROX Results](https://results.hyrox.com/) | vorbehalt | wartet auf den Betreiber | Blockiert: Die Nutzungsbedingungen untersagen Auslesen, gewerbliche Nutzung und die Nutzung in KI-Systemen; Betreiber entscheidet. Gilt auch für daraus abgeleitete Ergebnissammlungen in fremden Repositorien. Keine Ergebnisse geladen, kein weiterer Abruf. |
| 96 | [World Aquatics Rankings](https://www.worldaquatics.com/swimming/rankings) | vorbehalt | wartet auf den Betreiber | Nutzung nur mit schriftlicher Lizenz des Verbandes, die nur der Betreiber einholen kann. Nur die Bedingungen gelesen, nichts ausgelesen. |
| 98 | [Marathon Data 2000–2019](https://zenodo.org/records/6959864) | vorbehalt | offen | Ergebnislisten von zehn US-Marathons. Woher sie stammen und ob die Hochschule sie freigeben durfte, ist nicht angegeben, und ein Begleitartikel war nicht zu finden. Nicht heruntergeladen; Spalten, Personenbezug und Netto-/Bruttozeit daher unbekannt. |
| 103 | [pytrainer](https://sourceforge.net/projects/pytrainer/) | GPL-2.0-only | offen | Desktop-Trainingstagebuch mit GPS-Import als möglicher Ausgangspunkt für historische Daten. Letzte Aktualisierung 2018-02-24; Importdaten nicht geprüft, keine Trainingsnormen ableiten. |
| 106 | [Tennis Match Charting Project](https://github.com/JeffSackmann/tennis_MatchChartingProject) | CC-BY-NC-SA-4.0 | lizenzbedingt ausgeschlossen | Gewerbliche Nutzung ausgeschlossen. Schlagfolgen von Profispielen mit Spielernamen, kein Leistungstest. |
| 107 | [World Athletics Top Lists](https://worldathletics.org/records/toplists) | vorbehalt | wartet auf den Betreiber | Jede Nutzung von Ergebnissen und Ranglisten braucht vorherige schriftliche Zustimmung, die nur der Betreiber einholen kann. Nur Bedingungen und Hinweis gelesen, nichts gespeichert. |
| – | [Percentile rankings, IWF-Jugend-WM (Gewichtheben)](https://journal.iusca.org/index.php/Journal/article/view/404) | CC-BY-4.0 | geladen, nicht verwendet | Keine Einzelwerte veröffentlicht, nur gedruckte Perzentile je Gewichtsklasse (398 Jungen, 414 Mädchen, 13–17 Jahre, WM 2019, 2021–2023). Die Klassen haben meist unter 50 Personen, also unter unserer Mindestzahl. Tabellen 1 und 3 liegen bereits in docs/forschung/welle2/werte. |
| – | [Percentile rankings, IWF-Senioren-WM (Gewichtheben)](https://journal.iusca.org/index.php/Journal/article/view/252) | CC-BY-4.0 | geladen, nicht verwendet | Keine Einzelwerte veröffentlicht, nur gedruckte Perzentile je Gewichtsklasse (972 Männer, 890 Frauen, WM 2018, 2019, 2021, 2022; abgeschrieben von der IWF-Website). Die Tabellen 1 und 3 liegen bereits in docs/forschung/welle2/werte; nur als Art «publiziert», nicht nachrechenbar. |
| – | [Alters- und geschlechtsbezogene Perzentile im Schwimmen, Zusatzdatei 1](https://doi.org/10.1038/s41598-022-13837-3) | CC-BY-4.0 | wartet auf den Betreiber | Rechte offen: Der Artikel steht unter CC BY 4.0, die Rechte an der Ausgangsdatenbank der Schwimmzeiten sind nicht geklärt. Modellierte Perzentiltabellen der Autoren, keine Einzelwerte. Nur Einordnung im Wettkampffeld auf der 25-m-Bahn. |
<!-- zaehler:ende -->
