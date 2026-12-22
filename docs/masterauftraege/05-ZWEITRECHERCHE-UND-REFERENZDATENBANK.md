# Auftrag 5: Zweitrecherche übernehmen, Referenzdatenbank aufbauen (22.12.2026, abends)

Zwei Nachrichten des Betreibers, sinngetreu. Der Speicherort des Pakets steht bewusst nicht hier, und
**nichts aus dem Paket gehört in dieses Repository** (keine Rohdateien, keine Anhänge).

## Teil A: Unabhängige Zweitrecherche

Paket: 123 offene Testprüfungen (96 ohne Quelle, 27 mit abweichendem Protokoll), acht zusätzliche Quellen mit Zahlen für
15 Test-IDs, 40.392 Schwimmwerte, 665 Sprintmessreihen, 107 Projekte und Datenquellen, 84 Trainingskarten, zehn
Timerentwürfe, 50 Abnahmefälle. Eingefrorener Vergleichsstand: `aac2f649`.

- Vollständig und parallel zum Sprint abarbeiten; unabhängige Agenten, vereinbartes Modellrouting.
- Alle Ergebnisse eigenständig gegen Primärquellen und aktuellen Code prüfen. Mögliche Fehler im Paket ausdrücklich nennen.
- Schwerpunkte: Kampfsport, sportartspezifische Beweglichkeit, Stabilisation, alternative Trainingsmethoden, fachlich begleiteter
  Wiedereinstieg nach Verletzungen.
- Keine Doppelarbeit mit laufenden Agenten. Erledigtes nicht wiederholen, keine alte Datei über den aktuellen Katalog kopieren.
- Zusätzliche Quellen in die monatliche Recherche aufnehmen.
- Nächster Statusbericht: gesondert, welche zusätzlichen Tests **tatsächlich auswertbar** werden und welche Funktionen umgesetzt sind.

Arbeitspakete: A Messprotokolle · B Schwimmen · C Sprint und Gewichtheben · D Kampfsport · E übrige Tests · F Training und
Bedienung · G Infrastruktur · H Abnahme (50 Fälle). Prioritäten bleiben: Datenverlust, falsche Kontozuordnung, Messwertverfälschung
und die bisherigen Abnahmen zuerst.

## Teil B: KYDON-Referenzdatenbank

Die 107 Einträge sollen **tatsächlich zur Datengewinnung** dienen; Sichtung und Dokumentation allein genügen nicht.

1. Alle 107 Einträge auf Rohdaten, CSV/JSON/XLSX/Parquet, Exporte, offene Schnittstellen und Supplements untersuchen.
2. Zugängliche und zulässig verwendbare Datensätze in eine **getrennte Forschungsumgebung** laden.
3. Weiterführende Quellen, Abhängigkeiten, Veröffentlichungen und verlinkte Archive mit untersuchen.
4. Leistungsdaten normalisieren: Sportart, Disziplin, Alter, Geschlecht, Gewichtsklasse, Niveau, Position, Messverfahren, Protokoll.
5. Bei ausreichender Qualität eigene empirische Perzentile, Quartile, Mediane, Streuungen und Stichprobengrössen berechnen.
6. Mehrfachmessungen, Mehrfachstarts, Ausreisser, Auswahlverzerrung, fehlende Werte und Vergleichbarkeit prüfen.
7. Keine erfundenen Werte, keine unzulässigen Hochrechnungen. **Empirische, modellierte und publizierte Werte getrennt halten.**
8. Übungsdatenbanken, Trainingsmethoden, Biomechanik-, Beweglichkeits-, Stabilisations- und Reha-Daten für den Funktionsumfang nutzen.
9. Reproduzierbare Import- und Auswertungsskripte; Herkunft, Lizenz, Version, Prüfsummen, Verfahren und Grenzen dokumentieren.
10. In die monatliche automatische Aktualisierung aufnehmen.
11. Keine personenbezogenen Rohdaten und keine ungeprüften Forschungsdateien im öffentlichen Repository.

Getrennte Agenten für Beschaffung, Lizenzprüfung, Bereinigung, Statistik, wissenschaftliche Prüfung und Einbau. Laufende Arbeiten
nicht unterbrechen.

Zusätzlich in jedem Statusbericht: untersuchte Projekte · tatsächlich geladene Datensätze · verwertbare Messungen · neu berechnete
Referenzgruppen · zusätzlich auswertbare Tests · neue Trainingsmethoden und Übungen · fachlich oder lizenzbedingt ausgeschlossene
Daten · Fortschritt der automatischen Aktualisierung.

## Wie wir es umsetzen (Koordination)

| Was | Wo |
|---|---|
| Rohdaten | nur ausserhalb des Repositorys im Container der Datensitzung; jederzeit neu ladbar über Skript und Prüfsumme |
| Skripte, Verzeichnis der Datensätze (Quelle, Version, Lizenz, Prüfsumme, Entscheidung) | `scripts/referenzdb/`, `docs/forschung/referenzdb/` |
| Geprüfte Gruppenwerte (nur zusammengefasst, nur mit erlaubender Lizenz) | `docs/forschung/referenzdb/werte/`, mit Art `empirisch`, `modelliert` oder `publiziert` |
| Einbau in die App | ausschliesslich über die Referenzsitzung und deren Prüfungen (`check:refbase`, `check:engine`) |

Regeln: Nicht kommerzielle, bearbeitungsfeindliche oder ungeklärte Lizenzen kommen nicht in die App. Namen und Kennungen von
Personen werden vor der Auswertung entfernt und nie gespeichert. Ranglisten mit Nutzungsvorbehalt werden nicht ausgelesen. Verträge oder
Datennutzungsvereinbarungen unterschreibt nur der Betreiber.
