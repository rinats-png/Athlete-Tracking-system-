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
35 Einträge, davon 34 aus der übergebenen Projektliste und 1 eigene Funde. 6 Quellen wurden geladen.

| Entscheidung | Einträge |
|---|---|
| verwendet | 3 |
| wartet auf den Betreiber | 1 |
| offen | 20 |
| lizenzbedingt ausgeschlossen | 1 |
| fachlich ausgeschlossen | 1 |
| enthält keine Leistungsdaten | 1 |
| nicht erreichbar | 8 |

| Wertedatei | Art | Gruppen | mit Median | mit Quartilen | mit P10 und P90 | Tests | geprüft |
|---|---|---|---|---|---|---|---|
| [openpowerlifting.json](werte/openpowerlifting.json) | empirisch | 1760 | 1496 | 1342 | 1208 | `back_squat_1rm`, `bench_press_1rm`, `deadlift_1rm` | ki_doppelt |
| [cmj-15525532.json](werte/cmj-15525532.json) | empirisch | 24 | 12 | 0 | 0 | `countermovement_jump` | ki_doppelt |
| [jugend-14518979.json](werte/jugend-14518979.json) | empirisch | 16 | 0 | 0 | 0 | `countermovement_jump` | ki_doppelt |
| [schwimmen-born.json](werte/schwimmen-born.json) | modelliert | 264 | 264 | 264 | 264 | `swim_100m`, `swim_100m_backstroke`, `swim_100m_breaststroke`, `swim_100m_butterfly`, `swim_400m`, `swim_50m` | ki_doppelt |

Einträge, Zeilen, Personen, Gruppen und Tests sind verschiedene Dinge und werden nicht addiert.

### Alle Einträge

| Nr. | Quelle | Lizenz | Entscheidung | Grund |
|---|---|---|---|---|
| 1 | [Stufentests Rad, Lauf, Kajak, Rudern](https://zenodo.org/records/6325735) | vorbehalt | lizenzbedingt ausgeschlossen | Nutzungsvorbehalt trotz CC-Angabe; die Dateien enthalten Geburts- und Testdatum. Geladene Kopie gelöscht. Klärung mit den Autoren wäre Sache des Betreibers. |
| 9 | [Garmin FIT JavaScript SDK](https://github.com/garmin/fit-javascript-sdk) | ungeklaert | offen | Import von FIT-Dateien im Browser. Lizenztext nicht gelesen, Repository nicht erreichbar; Beispieldaten nicht geprüft. |
| 10 | [fitdecode](https://github.com/polyvertex/fitdecode) | MIT | offen | Zweiter, unabhängiger FIT-Decoder für den Abgleich von Runden und Zeitstempeln. Die Paketbeschreibung nennt keine Beispieldaten; Repository und Datenordner nicht geprüft. |
| 11 | [Intervals.icu Workout Builder (Formatbeschreibung)](https://forum.intervals.icu/t/workout-builder/1163) | ungeklaert | enthält keine Leistungsdaten | Forumsbeitrag mit Textsyntax für Trainingsintervalle, ohne Messdaten. Nur als Bedienvorbild nutzbar; Rechte an Inhalten offen. |
| 15 | [OpenPowerlifting](https://openpowerlifting.gitlab.io/opl-csv/) | gemeinfrei | verwendet | Wettkampflasten, nur Einordnung im Wettkampffeld. Gleiche Rohdaten wie die schon eingebaute Arbeit 10.1016/j.jsams.2024.07.005, also kein zweiter Beleg. «Personen» zählt die Personen mit verwertbarer Zeile. |
| 17 | [OpenLifter](https://gitlab.com/openpowerlifting/openlifter/) | AGPL-3.0-or-later | offen | Software für lokale Wettkämpfe; Wettkampfergebnisse sind keine allgemeine Leistungsnorm und getrennt vom Programm zu behandeln. Beispiel- oder Testdaten im Repository nicht geprüft; bei Code-Übernahme Copyleft beachten. |
| 19 | [lactater (R-Paket)](https://cran.r-project.org/package=lactater) | MIT | offen | Laktatschwellen nach mehreren Verfahren (u. a. Dmax, OBLA, IAT) mit Bootstrap-Konfidenzintervallen; Verfahrens-ID mitspeichern. Beispieldaten im Paket nicht geprüft. |
| 20 | [spiro (R-Paket)](https://cran.r-project.org/package=spiro) | ungeklaert | offen | Import und Verarbeitung von Spiroergometrie-Rohdaten (Cortex, Cosmed, Vyntus, ZAN). Mitgeliefertes Beispiel zan_gxt vorhanden, nicht geladen; Protokoll und Mittelungsdauer versionieren. |
| 21 | [Dexie.js](https://github.com/dexie/Dexie.js) | Apache-2.0 | offen | Bibliothek für IndexedDB, mit der eine Messung und ihr ausstehender Versand lokal gespeichert werden können. Konflikte zwischen Geräten und Speichergrenzen sind damit nicht gelöst; keine Daten geprüft. |
| 22 | [Workbox](https://github.com/GoogleChrome/workbox) | MIT | offen | Service-Worker-Bibliothek für offline nutzbare Oberflächen. Lizenz über npm gelesen; Repository nicht erreichbar, Testbeispiele nicht geprüft. |
| 27 | [js-lenex](https://github.com/Tiim/js-lenex) | ungeklaert | offen | Liest LENEX-3.0-Dateien (.lef, .lxf). Die README nennt eine Beispieldatei im Repository, nicht geladen; Meldezeit, Ergebnis und Staffelabschnitt getrennt prüfen. |
| 28 | [Polar BLE SDK](https://github.com/polarofficial/polar-ble-sdk) | ungeklaert | nicht erreichbar | Native Anbindung an Brust- und Armsensoren. Herstellerquelle und Lizenz nicht erreichbar; Gerätesupport pro Sensor und Plattform ungeprüft, nicht zwingend in einer PWA verfügbar. |
| 29 | [40m sprint mechanics dataset, UiA/Olympiatoppen](https://doi.org/10.18710/PJONBM) | ungeklaert | wartet auf den Betreiber | Rechte widersprüchlich. Werte gerechnet, aber zurückgehalten. Die Autoren haben zu jeder Zeit 0,5 s addiert; das ist in unserer Rechnung abgezogen. |
| 30 | [CMJ: Bremsimpuls und Kraftentwicklung](https://zenodo.org/records/15525532) | CC-BY-4.0 | verwendet | Median nur für Basketball (97 Männer, 54 Frauen). Nur eigene Variante: Mittel aus drei Sprüngen statt des höchsten. |
| 31 | [Chronojump](https://gitlab.gnome.org/GNOME/chronojump) | GPL-2.0-or-later | offen | Sprung-, Lauf- und Encoderprotokolle für den Vergleich von Messgeräten. Beispiel- und Testdaten im Repository nicht geprüft; Kontaktmatte und Video nicht vermischen; Copyleft beachten. |
| 34 | [kloppy](https://github.com/PySport/kloppy) | BSD-3-Clause | offen | Vereinheitlicht Ereignis- und Positionsdaten mehrerer Anbieter. Die README verlinkt externe Beispieldaten (Metrica sample-data, StatsBomb open-data, Impect open-data, PFF über Google Drive); deren Rechte sind gesondert zu prüfen. Positionsdaten sind kein Sprinttest. |
| 35 | [Nachwuchsfussball: CMJ, 505 und Sprint](https://zenodo.org/records/14518979) | CC-BY-4.0 | fachlich ausgeschlossen | Zwei Gruppen mit 16 und 14 Personen, weder Geschlecht noch Alter angegeben. Zu klein für jede Referenz. |
| 44 | [GoldenCheetah](https://www.goldencheetah.org/) | ungeklaert | offen | Leistungsdauer-Kurven und Mehrsport-Auswertungen zur Plausibilitätskontrolle. Modellparameter und Rechenweg nicht gelesen; die Website nennt keinen Lizenznamen. |
| 46 | [OpenSplitTime](https://github.com/SplitTime/OpenSplitTime) | ungeklaert | nicht erreichbar | Zwischenzeiten bei Läufen mit mehreren Kontrollpunkten. Repository nicht erreichbar; Lizenz und Beispieldaten ungeprüft. Rechte an fremden Wettkampfdaten damit nicht geklärt. |
| 47 | [trackeR (R-Paket)](https://cran.r-project.org/package=trackeR) | GPL-3.0-only | offen | GPS-Sitzungsdaten von Lauf-, Rad- und Schwimmgeräten mit einheitlichen Einheiten. Lücken nicht als Pausen werten. Beispieldatensätze nicht geprüft; im Referenzhandbuch fand sich kein Datensatzname. |
| 56 | [FitTrackee](https://codeberg.org/FitTrackee/FitTrackee) | ungeklaert | nicht erreichbar | Selbst gehostetes Aktivitätstagebuch. Codeberg hat den Zugriff aus dieser Sitzung gesperrt (HTTP 429), fittrackee.org war nicht erreichbar. Lizenz und Regeln für Routendaten ungeprüft. |
| 57 | [Garmin FIT Python SDK](https://github.com/garmin/fit-python-sdk) | ungeklaert | offen | Unabhängige Kontrolle importierter FIT-Dateien in Python-Tests, gleiche Spezifikation wie das JS-SDK. Lizenz unbekannt; Repository nicht erreichbar, Testdateien nicht geprüft. |
| 58 | [OpenTracks](https://codeberg.org/OpenTracksApp/OpenTracks) | ungeklaert | nicht erreichbar | Smartphone-GPS-Aufzeichnung als Vergleich zur lokalen Streckenmessung. Codeberg hat den Zugriff aus dieser Sitzung gesperrt (HTTP 429), der GitHub-Spiegel ist gesperrt. Lizenz und Stand ungeprüft. |
| 59 | [gpxpy](https://github.com/tkrajina/gpxpy) | Apache-2.0 | offen | GPX-Parser für Strecken und Zeitstempel. Testdateien im Repository nicht geprüft; Start- und Zielorte vor einer Freigabe entfernen. |
| 61 | [pyrox-client](https://github.com/vmatei2/pyrox-client) | MIT | offen | Python-Client und MCP-Server für HYROX-Ergebnisse (laut README 1,2 Mio. Ergebnisse). Der Client erteilt keine Rechte an den Ergebnissen; deren Rechte sind nicht geklärt. Kein Abruf ausgeführt. |
| 62 | [Workout Converter](https://github.com/mherb/workout-converter) | ungeklaert | nicht erreichbar | Umwandlung von Zwift .zwo in Wahoo .plan, laut Liste nur in dieser Richtung. Repository nicht erreichbar; Lizenz und Beispieldateien ungeprüft. |
| 72 | [whippr (R-Paket)](https://cran.r-project.org/package=whippr) | MIT | offen | Aufbereitung von Gasaustausch-Rohdaten und Untersuchung verschiedener Zeitfenster. Doppelte Filterung protokollieren; Beispieldaten im Paket nicht geprüft. |
| 77 | [Gadgetbridge](https://gadgetbridge.org/) | ungeklaert | nicht erreichbar | Android-App für lokal angebundene Wearables als Alternative zur Cloud. Projektseite nicht erreichbar, Codeberg gesperrt; Rohdatenzugang und Messqualität pro Modell ungeprüft. |
| 78 | [HeartPy](https://github.com/paulvangentcom/heartrate_analysis_python) | ungeklaert | offen | Herzschlag-Erkennung in PPG- und EKG-Signalen. Die Beispiel-Notebooks nutzen laut Beschreibung Smartwatch-, Smart-Ring- und verrauschte EKG-Daten (MIT-BIH); die Datenlizenz ist ungeklärt. |
| 79 | [NeuroKit2](https://neuropsychology.github.io/NeuroKit/functions/data.html) | ungeklaert | offen | Testdatensätze (EKG, Atmung, EEG, Ruhe-EKG/PPG/Atmung mit 1 bis 4 Personen, Bildbetrachtung) werden per nk.data() aus dem Netz geladen, nicht mitgeliefert. Quelle und Lizenz der Datensätze fehlen in der Doku. |
| 81 | [pyHRV](https://github.com/PGomes92/pyhrv) | ungeklaert | offen | Kennwerte der Herzfrequenzvariabilität, auf bekannten RR-Reihen nachrechenbar. Lizenztext nicht gelesen; Datensätze nicht geprüft. |
| 82 | [Race Horology](https://github.com/RaceHorology/RaceHorology) | ungeklaert | nicht erreichbar | Deutschsprachige Startnummern-, Klassen- und Zeitmessungslogik (ALGE, Microgate). Repository gesperrt; bis zur Lizenzklärung nur als Dokumentationsquelle. |
| 84 | [Laurie on Tracking](https://github.com/Friends-of-Tracking-Data-FoTD/LaurieOnTracking) | ungeklaert | nicht erreichbar | Synchronisierung von Metrica-Positionsdateien und Ableitung räumlicher Kennzahlen. Repository nicht erreichbar; Lizenz der externen Beispieldaten gesondert klären. |
| 103 | [pytrainer](https://sourceforge.net/projects/pytrainer/) | GPL-2.0-only | offen | Desktop-Trainingstagebuch mit GPS-Import als möglicher Ausgangspunkt für historische Daten. Letzte Aktualisierung 2018-02-24; Importdaten nicht geprüft, keine Trainingsnormen ableiten. |
| – | [Alters- und geschlechtsbezogene Perzentile im Schwimmen, Zusatzdatei 1](https://doi.org/10.1038/s41598-022-13837-3) | CC-BY-4.0 | verwendet | Modellierte Perzentiltabellen der Autoren, keine Einzelwerte. Nur Einordnung im Wettkampffeld auf der 25-m-Bahn. |
<!-- zaehler:ende -->
