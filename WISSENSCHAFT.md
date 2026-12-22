# WISSENSCHAFT (Übergabe): Forschungsstand, Programm, Regeln

Diese Datei fasst die wissenschaftliche Arbeit zusammen. Sie enthält **keine Zahlenreihen aus lizenzbeschränkten Quellen** (CC BY-NC,
CC BY-NC-ND, ungeklärt) und keine Volltexte. Die geprüften, für die App freigegebenen Referenzen stehen als Code in
`src/data/referenceBase/` (175 Einträge aus 17 Quellen, 32 zurückgezogen, Build-Prüfung `npm run check:refbase`). Auftragswortlaut:
[docs/masterauftraege/MASTERORDER.md](docs/masterauftraege/MASTERORDER.md) §4 bis §13 und [AUFTRAG-WISSENSCHAFTSLAUF.md](docs/masterauftraege/AUFTRAG-WISSENSCHAFTSLAUF.md).

## 1. Stand in Zahlen (Definitionen in [MASTERSTATUS.md](MASTERSTATUS.md))

- Stand 22.12., 16:55: 9 von 160 Tests haben einen mehrfach gelesenen, belegten Fremdvergleich, jeweils nur für die Gruppen der Quelle: Kniebeuge, Kreuzheben,
  Bankdrücken, Standweitsprung, CMJ, SJFT, Griffkraft, VO2max gemessen, Yo-Yo IR1. Fünf davon mit Einstufung, vier nur als Orientierung oder Gruppenmittel.
- Zweite Recherchewelle abgeschlossen (`docs/forschung/welle2/`): Gruppen A, C, D 50 von 50 entschieden, dazu 3 Schwimmtests; 98 Varianten, davon 55 als zusätzliche
  Testvariante möglich. Einbauart über alle 98: 19 Referenz, 37 nur Orientierung, 9 nur Verweis, 33 ohne Werte. Gruppe B 96 von 96: 3 direkt, 16 als Variante, 6 Nutzung ungeklärt, 47 abweichend, 7 unzureichend, 17 ohne Quelle.
- Ausgangslage am Morgen: 17 Tests mit Fremdvergleich, davon nur 2 mit belegter Zweitlesung. 15 stammten aus dem Altbestand; ihre Prüfung bestätigte keinen unverändert (7 korrigieren, 8 sperren).
- Referenzbasis: Dodds (Griffkraft, Allgemeinbevölkerung) 36 Einträge, Tomkinson (Griffkraft Erwachsene international) 34, SJFT-Meta-Analyse 4, SWFT 2.
  SWFT ist als Vergleich **gesperrt** (Protokollabweichung, siehe [ENTSCHEIDUNGEN.md](ENTSCHEIDUNGEN.md) L2).
- Erstlesung Priorität 1: 204 Gruppen geprüft; Zweitlesung (unabhängig) für die Risikofälle abgeschlossen. Priorität 2: 643 Einträge, Zweitlesung begonnen, nicht abgeschlossen.
- Altinventar `QUELLEN.csv` (313 Einträge, alle «ungeprüft», nicht übertragen); Matrix je Test: erster heuristischer Stand mit 624 Zeilen
  (270 ungeprüft), Nacharbeit mit Beleg je Zeile offen.
- Recherchierte, aber im Katalog nicht vorhandene Testschlüssel (u. a. CMJ, Rudertests, HYROX, Powerlifting, 30-s-Stuhlaufstehen, Schwimmstrecken): 28.

## 2. Befunde zum Altbestand (ohne Zahlenrohdaten)

1. VO2max-Bänder «ACSM/Cooper Institute»: Zahlen stammen tatsächlich aus FRIEND (Kaminsky 2015); Studienname, n und Lizenz im Altcode falsch. Nur Fundstelle.
2. FRIEND-I 30-69: interpoliert, nie publiziert; entfernen. 70-79 nicht auf 120 Jahre ausdehnen. Zahlen im Master ohne Quelle.
3. SJFT: «Meta-Analyse»-Grenzen im Altcode falsch zugeordnet; richtige Tabellen aus der Meta-Analyse (CC BY) ersetzen sie. Nachwuchstabellen (Agostinho 2018) sind CC BY-NC: nur Eigenvergleich/Fundstelle. Grenzinklusion (`<=` gegen Tabellenrand) betrifft mehrere Bänder.
4. Fünf Wurfregeln (Judo, SWFT): Quellen eindeutig «mehr Würfe ist besser»; Richtung je Kennzahl setzen, nicht je Test.
5. FTP-Bänder stammen von Zwift-Gruppengrenzen, keine Leistungsnorm: entfernen. 30-m-Sprint «brianmac»: Sekundärtabelle, keine Primärquelle. Cooper-Bänder (Männer, «1968 JAMA»): Zuschreibung vermutlich falsch; Fremdvergleich deaktivieren.
6. Griffkraft: App misst stehend, Tomkinson ist auf sitzend harmonisiert; Dodds-Alterszuordnung im Altcode eigene Setzung.
7. Agostinho 2018 (PMID 29740559): beschreibt den **Special Judo Fitness Test** sowie dynamische und isometrische judospezifische Klimmzüge, keinen Sprungtest. Die Erstlesung bestätigt den SJFT-Bezug; die Zuordnung der Klimmzug-Kennzahlen zu `gi_grip_hang` bzw. `judogi_chin_up_hold` bleibt eine offene Entscheidung (ENTSCHEIDUNGEN.md, C3).
8. Offen/nicht abrufbar: Peterman 2019 (30-69 J.), FRIEND-Update 2022 (nur Abstract), FRIEND Rad 2017 (nur Abstract), Cooper 12 min Frauen/alle Altersklassen (keine Primärquelle), CMJ Erwachsene allgemein (Koivunen et al. 2026: PDF zeitweise nicht abrufbar), Franchini 2009 und Sterkowicz-Przybycień/Fukuda 2014 (SJFT Senioren/Frauen).

## 3. Nutzungsstatus (nur Einordnung, keine Inhalte)

| Status | Quellen |
|---|---|
| CC BY (Namensnennung nötig, `nutzung.namensnennung` anzeigen) | Dodds; Tomkinson (Erwachsene); SJFT-Meta-Analyse; Marković (SWFT); Kjær; Xu; OUTDOOR ACTIVE; Lesinski; Chile-Seniorenstudie (nur Fundstelle) |
| CC BY-NC (nicht kommerziell): nur Fundstelle und Eigenvergleich | Agostinho/Sterkowicz-Nachwuchs SJFT und Judogi; FitBack Europe 2023 (Kinder/Jugend) |
| CC BY-NC-ND: nicht übernehmen | Ostchina-Seniorenstudie (≥70) |
| Ungeklärt: Fundstelle | Kaminsky 2015 (nur Median), Zwift-Gruppengrenzen, Sekundärtabellen |
| Nicht frei lesbar | Rikli und Jones (Senior Fitness Test), Cooper 1968, Tomkinson 2018 Eurofit |

Zusätzlich: **keine** Tactical-Zahlen und keine Zahlen aus Behördenseiten ohne Erlaubnis; `bundeswehr.de` ist gesperrt.
Vollständige Tabellen und Extrakte wurden **nicht** übertragen ([docs/AUSSCHLUSS.md](docs/AUSSCHLUSS.md)).

## 4. Prüfregeln (aus dem Masterauftrag, kurz)

- Jede Referenz: stabile ID, Version, Test, Kennzahl, Einheit, Richtung, Messverfahren, Population (Alter, Geschlecht, Sport, Niveau, Land), n, Statistik, Grenzinklusion, genaue Fundstelle (Tabelle, Zeile), DOI/PMID, Nutzungsstatus, Prüfergebnis. Fehlendes als «unbekannt», nichts erfinden.
- Prüfer A extrahiert, Prüfer B liest unabhängig; Vergleich per Skript; Abweichung: keine Freigabe, Originalstelle erneut, ggf. dritte Prüfung durch Stufe A. KI-Prüfung als solche kennzeichnen.
- Keine Perzentile aus Mittelwert/SD, keine Extrapolation, keine Mischung inkompatibler Studien, keine pauschale Gesamtwertung. Referenzkategorien R0 bis R6 und T (Tactical) laufen parallel, ohne Rangfolge der Qualität.
- Historische Ergebnisse speichern die verwendete Referenzversion; Aktualisierung darf alte Bewertungen nie unbemerkt ändern (Fassungen nach dem Schema `KYDON-REFERENCES-JJJJ.NN`).

## 5. Rechercheprogramm (`wissenschaft/lauf/`)

Deterministischer Teil ohne KI: Suche (Europe PMC, PubMed E-utilities, Crossref samt Retraction-Hinweisen; OpenAlex optional), gemeinsamer Cache,
DOI-/PMID-Dubletten, Vorfilter, Retraktions- und Korrekturprüfung (Retraktion = Kategorie C, Sperre in neuer Fassung), Schemaprüfung (Pydantic),
Warteschlange für KI-Schritte, Bericht als Markdown und HTML, Wiederanlauf, Fehlerprotokoll, Sperrliste. KI-Schritte (Screening, Volltextprüfung,
Zweitextraktion, Entscheidungsvorlagen) laufen nicht selbsttätig; sie warten in der Warteschlange auf eine Sitzung.

| Datei/Ordner | Inhalt |
|---|---|
| `wissenschaft/REFERENZSCHEMA.json` | JSON-Schema des Referenzextrakts (ohne Daten) |
| `wissenschaft/REGELN.md`, `WERKZEUGE.md` | Regeln für Forschungsagenten, Werkzeugstand |
| `wissenschaft/lauf/kydon_lauf/` | Python-Paket (Suche, Cache, Prüfung, Fassungen, Bericht, Wiederanlauf) |
| `wissenschaft/lauf/config/` | `quellen.toml` (Quellen, Grenzen, Sperrliste), `bereiche.toml` (Suchstrategien), `katalog.json` |
| `wissenschaft/lauf/systemd/`, `installieren.sh` | lokale Benutzer-Timer (in der Cloud nicht nutzbar) |
| `wissenschaft/lauf/tests/test_lauf.py` | Prüfungen ohne Netz |
| `wissenschaft/lauf/INSTALLATION.md`, `SERVERMIGRATION.md`, `PROBELAUF.md`, `AENDERUNGEN.md` | Betrieb, Migration, Probelauf, Änderungen |

Starten (Python ab 3.11, venv in `wissenschaft/venv`, Abhängigkeiten `wissenschaft/lauf/requirements.txt`):

```bash
cd wissenschaft/lauf
python3 -m venv ../venv && ../venv/bin/pip install --only-binary=:all: -r requirements.txt
../venv/bin/python -m unittest discover -s tests            # Prüfung ohne Netz
../venv/bin/python -m kydon_lauf status                     # letzter/nächster Lauf, Warteschlange
../venv/bin/python -m kydon_lauf probelauf                  # Griffkraft, Cooper, CMJ, VO2max, Judo
../venv/bin/python -m kydon_lauf inkrementell               # seit letztem Erfolg, 90 Tage Überlappung
../venv/bin/python -m kydon_lauf vollstaendig               # Vollprüfung (Januar, April, Juli, Oktober)
```

Der Katalogexport (`katalog.sh`, `dump.mjs`) liest den Testkatalog aus dem Produktcode und lokale Inventurdateien (nicht übertragen; Pfad über `KYDON_PRIVAT`);
ohne diese Inventur nur den Katalogteil verwenden.

**Ergebnis des lokalen Probelaufs (22.12.):** fünf Bereiche inkrementell: 405 Treffer, 248 Publikationen, 149 zum Screening; vollständig: 2.906 Publikationen,
2.295 zum Screening; Wiederholung ohne Dubletten (0 neu); ohne Internet «unvollständig» mit 23 offenen Aufgaben, Zeitfenster nicht fortgeschrieben; Abbruch und Wiederanlauf
funktionierten; fehlerhafte Referenzen (falsche Einheit, nicht monoton, Perzentile aus Mittel/SD, abweichende Zweitlesung) wurden abgewiesen; Retraktion wird erkannt (Kategorie C).
**Nicht belegt:** Zustellung einer Smartphone-Benachrichtigung; Änderungserkennung nur mit Testdaten außer einer bekannten zurückgezogenen Arbeit.

**Zeitplan:** Lokal lief ein persistenter Timer «erster Sonntag im Monat 02:00 Europe/Berlin» (erster regulärer Lauf 03.01.2027, als Vollprüfung) plus täglicher Nachholtimer.
In der Cloud gibt es keinen systemd-Timer: Aufgabe als Cloud-Zeitplan mit demselben Kalenderausdruck neu anlegen (Freigabe der Kosten durch den Nutzer nötig),
Netzzugang zu den genannten Hosts sicherstellen, Daten und Cache neu aufbauen. Der Lauf ruft nichts mit privaten Daten auf; keine E-Mail-Adresse als Kennung.
Monatliche Ressourcen lokal: wenige Minuten Rechenzeit, Cache einige zehn MB; zusätzliche Kosten: keine (OpenAlex ohne Schlüssel mit knappem Gratisbudget, Fehler 429 möglich).

## 6. Offene wissenschaftliche Arbeit

Priorität 1 Rest: Cooper-Lauf (Frauen, Altersklassen), Jugendtabellen SJFT/Judogi, Senioren, CMJ, Griffkraft Jugend, allgemeine Fitness (EUROFIT, ALPHA-Fitness, FITNESSGRAM, HELENA, Deutscher Motorik-Test, MoMo, KiGGS, Senior Fitness Test).
Priorität 2: Kraftdreikampf (Verband, Klasse, Equipment), Sprint (Start/Zeitmessung), 5/10 km und längere Läufe, Rudern, FTP, Schwimmen (Stil, Beckenlänge), Triathlon, HYROX nach Division,
Mannschaftssport nach Rolle und Einsatzzeit, Kampfsport nach Gewichtsklasse, **Tactical je Organisation** (nur öffentlich dokumentierte Anforderungen, Version und Gültigkeit erfassen).
Weiter: acht Sportprofile ohne Eintrag in der Testliste prüfen; Vorher/Nachher der Referenzabdeckung nach Geschlecht, Altersband, Sportart und Belegqualität.
Pro Kombination getrennt zählen: echte Norm, Modell, Klassenband, Zielanker, Eigenvergleich, ungeklärt. Keine Quote verbessern, indem schwierige Tests entfallen.
