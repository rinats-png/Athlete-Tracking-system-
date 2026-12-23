# Welche Datenquellen helfen den Tests ohne Vergleich?

Stand 23.12.2026, Zwischenstand. KI-Auswahl, nicht menschlich geprüft, nichts freigegeben. Nur Verweise, keine Rohdaten.

## Ergebnis

- **Aus den 107 Projekten und Datenquellen des Pakets schliesst keine eine Lücke.** Sechs betreffen einen Test ohne Vergleich, keine davon ist frei und passend.
- **Der Fund ausserhalb des Pakets trägt nicht:** Die Quelle zum Illinois-Test (U15-Fussballerinnen, Bosnien und Herzegowina) ist nach der Rechnung zurückgestellt, weil 34 Messsätze in der Rohdatei doppelt stehen. Frei nutzbar ist damit heute nichts.
- **Fünf Anfragen lohnen sich.** Alle fünf Entwürfe liegen bereit ([anfragen-leistung.md](../anfragen-leistung.md), Nr. 5 und 11 bis 14). Sie brauchen die Freigabe des Betreibers; verschickt ist nichts.
- Für die meisten Lückentests gibt es weiter keine Quelle. Dort bleibt der eigene Verlauf.

**Gezählt wurde so:** 90 Tests haben laut [AUSWERTUNGSARTEN](../AUSWERTUNGSARTEN.md) (Zweig `cloud/b-bewertung`) weder Norm noch empirischen Vergleich noch Orientierung, auch nicht bedingt. 103 haben keine Orientierung; 13 davon haben einen anderen Vergleich, zumindest bedingt.
Die Zahl 92 bis 94 aus dem Auftrag liess sich nicht nachbilden. Durchsucht sind alle 107 Paketeinträge und die übrigen Einträge beider Verzeichnisse sowie die [Bedarfsliste](BEDARF-98.md).

## Frei nutzbar

| Test | Quelle | Gruppe | Personen | Rechte | Nächster Schritt |
|---|---|---|---|---|---|
| `fv_profile_jump` | [10.7717/peerj.5937](https://doi.org/10.7717/peerj.5937), nicht im Paket | 14 Sportarten, vier Männergruppen gross genug (Futsal, zweimal Fussball, Handball) | 31 bis 39 je Gruppe | CC BY | Erst wenn die App ein Profil aus fünf oder mehr Zusatzlasten erfasst. Heute nutzt sie höchstens zwei. Alter fehlt in der Datei |

**Zum Illinois-Test** ([10.7717/peerj.21974](https://doi.org/10.7717/peerj.21974), CC BY 4.0): zurückgestellt. Die Rohdatei hat 96 Zeilen, aber nur 62 verschiedene Messsätze. 34 stehen doppelt, mit einem um genau 0,54 Jahre anderen Alter.
Auch die gedruckten Mittelwerte enthalten die Doppelten. Das gilt für alle Tests dieser Quelle, auch Sprint, T-Test und Sprung. Näheres: [Statistikplan](STATISTIKPLAN.md), Nachtrag 15.
Eine zweite Lesung des Artikels fand ausserdem: Die Lichtschranke ist nur beim T-Test eindeutig genannt, der Laufweg ist lückenhaft beschrieben, und gemessen wurde am letzten Tag eines fünftägigen Lagers.
Weiterhelfen könnte nur eine Auskunft der Autoren. Der Einwand der Gegenprüfung zum Illinois-Test betrifft eine andere Quelle (Feuerwehranwärter, 10.3390/su14116548) und bleibt bestehen.

## Anfrage nötig

| Test | Quelle | Gruppe | Personen | Rechte | Nächster Schritt |
|---|---|---|---|---|---|
| `single_leg_hamstring_bridge` | [10.3390/app11041822](https://doi.org/10.3390/app11041822) | Militär | 181 Männer | CC BY | Autoren: Verteilung der Wiederholungen. Der Ablauf passt, es fehlen nur die Werte |
| `ift_30_15` | [10.3389/fphys.2024.1502694](https://doi.org/10.3389/fphys.2024.1502694) | Fussball, 12 bis 16 Jahre | 495 männlich, je Jahrgang 97 bis 102 | CC BY | Autoren: gemessene Endgeschwindigkeit; gedruckt ist eine Schätzung (× 0,8). Start bei 10 statt 8 km/h, also eigene Variante |
| `run_1_5_mile` | [10.6084/m9.figshare.25139216](https://doi.org/10.6084/m9.figshare.25139216) | US-Studierende | nicht belegt, Zeilen sind Messungen | CC0 | Autoren: Strecke, Zeitmessung, Laufregel |
| `eccentric_adductor_strength` | [10.1016/j.ptsp.2024.06.005](https://doi.org/10.1016/j.ptsp.2024.06.005) | Fussballerinnen, Nationalteams, Jugend und Erwachsene | 344 | CC BY | Autoren: Zahl der Personen statt der Untersuchungen je Gruppe |
| `powerkube_punch_power` | [10.3390/sports13080281](https://doi.org/10.3390/sports13080281) | Boxtreibende eines Studios | 69 Männer | CC BY | Autoren: Bestwert oder Mittel, welche Hand |
| `ramp_test_bike` | [10.3389/fphys.2024.1456331](https://doi.org/10.3389/fphys.2024.1456331) | Sporttreibende bei der Vorsorgeuntersuchung | 8897 Männer, 3175 Frauen | CC BY | Nachrangig: andere Stufung, also eigene Variante; Tabelle nach Alter und Geschlecht fehlt |
| `ski_erg_1000m` | Concept2-Ranglisten (Paket Nr. 43) | selbst eingetragene Bestwerte | nicht gezählt | gewerblich nur mit schriftlicher Zustimmung | Nachrangig: auch mit Erlaubnis nur eine selbst gewählte Bestenliste |
| `run_5k`, `run_10k` | [10.1371/journal.pone.0311268](https://doi.org/10.1371/journal.pone.0311268) | Volksläufe, Schweiz | Zieleinläufe, nicht Personen: 114 526 und 338 806 | Artikel CC BY, Rechte an den Zeiten offen | Keine Anfrage empfohlen: Rennzeiten sind als Vergleich ausgeschlossen (Entscheid) |

## Von Hand abrufen

Das sind keine Anfragen. Die Dateien liegen offen, der automatische Abruf wurde verweigert und nicht umgangen. Personenzahl und Gruppe sind deshalb unbekannt, die Rechte nur aus den Metadaten bekannt.

| Test | Quelle | Rechte laut Metadaten | Nächster Schritt |
|---|---|---|---|
| `single_leg_hop` | [10.17632/xrr4mrphsv](https://doi.org/10.17632/xrr4mrphsv), [10.17632/y9zd9w4g5x](https://doi.org/10.17632/y9zd9w4g5x) | CC BY 4.0 | Ein Mensch öffnet die Seite und liest Gruppe, Personenzahl und Lizenz |
| `isometric_adduction_single_leg` | [10.17632/2z96524k6x](https://doi.org/10.17632/2z96524k6x) | CC BY 4.0 | ebenso |
| `copenhagen_adductor_hold` | [10.57760/sciencedb.18072](https://doi.org/10.57760/sciencedb.18072) | CC0 | ebenso; Trainingsstudie eines Kaders, vermutlich klein |

## Ungeeignet

| Test | Quelle | Gruppe und Personen | Grund |
|---|---|---|---|
| `ftp_20min` | GoldenCheetah OpenData (Paket Nr. 45), CC0 | Freiwillige, 6614 Archive | Bestwerte aus beliebigen Fahrten sind kein Test nach Vorgabe |
| `drop_jump_rsi` | Sprunglandungen Innsbruck (Paket Nr. 24), CC BY | 43, je Geschlecht 10 bis 12 ohne Knieverletzung | zu klein |
| `hr_recovery_60s` | Laufbandtests Málaga (Paket Nr. 18) | nicht geladen | nur Forschung, keine Weitergabe |
| `marathon_finish_time` | US-Marathons (Paket Nr. 98) | nicht geladen | Herkunft der Rechte unbekannt; Rennzeiten ausgeschlossen |
| `run_5k`, `marathon_finish_time` | World Athletics (Paket Nr. 107) | nicht geladen | nur mit Zustimmung; Spitzenlisten sind keine Vergleichsgruppe |
| `run_5k`, `run_10k`, `marathon_finish_time` | [10.6084/m9.figshare.4442066](https://doi.org/10.6084/m9.figshare.4442066), CC BY | 2303, Freizeitläufer | gerechnet und verworfen: selbst angegebene Rennzeiten |
| `ruffier_dickson_test` | [10.5061/dryad.vh610](https://doi.org/10.5061/dryad.vh610), CC0 | 37 Männer von 18 bis 29 Jahren | zu unsicher, Puls im Liegen gemessen |
| `ift_30_15` | [10.6084/m9.figshare.33368107](https://doi.org/10.6084/m9.figshare.33368107), CC BY | 34 männlich, U17/U18 | ein Verein, Ablauf nicht geprüft; die Anfrage oben ist der bessere Weg |
| `ramp_test_bike` | [10.6084/m9.figshare.35314444](https://doi.org/10.6084/m9.figshare.35314444), CC BY | 114 Jungen, 88 Mädchen, 12 bis 16 Jahre | Stufenform unbekannt, Artikel nicht erschienen; später erneut ansehen |
| `single_leg_hop` | [10.5281/zenodo.19469588](https://doi.org/10.5281/zenodo.19469588), CC BY | 35, U17 und U19 | je Altersklasse unter 30 |
| `single_leg_hop` | [10.5281/zenodo.10785384](https://doi.org/10.5281/zenodo.10785384), [10.5281/zenodo.19702684](https://doi.org/10.5281/zenodo.19702684) | unbekannt | Zugang nur auf Antrag; die eine Quelle misst einen Sprungindex, die andere Gelenkkräfte |

## Die 107 Paketeinträge

- **6** betreffen einen der 90 Tests: Nr. 18, 24, 43, 45, 98 und 107. Alle stehen oben.
- **7** betreffen Tests ohne Orientierung, die einen anderen Vergleich haben, zumindest bedingt: Nr. 15 und 71 (Kraftdreikampf; 15 ist eingebaut, 71 enthält dieselben Wettkämpfe), Nr. 16 (Gewichtheben, Rechte), Nr. 27 und 96 (Schwimmen, Rechte), Nr. 61 und 95 (HYROX, Nutzung untersagt).
- **94** tragen zu keinem dieser Tests etwas bei: überwiegend Programme ohne Messdaten, dazu Datensätze zu anderen Tests oder ohne passenden KYDON-Test. Gründe je Eintrag: [verzeichnis.json](verzeichnis.json) und [verzeichnis-bewegung.json](verzeichnis-bewegung.json).

## Was geprüft ist

Selbst nachgesehen am 23.12.2026: Artikel und Rohdatei zum Illinois-Test (zwei Lesungen, zwei Rechnungen) und der Zugang der beiden Zenodo-Einträge auf Antrag. Lizenz und Rückzug der fünf Artikel unter «Anfrage nötig» mit CC BY sowie von `fv_profile_jump` bei OpenAlex, der Rückzug auch beim Illinois-Artikel: keiner zurückgezogen.
Alles Übrige stammt aus den Verzeichnissen und der Bedarfsliste und wurde nicht neu gelesen.
