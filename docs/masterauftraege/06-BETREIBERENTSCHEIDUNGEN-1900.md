# Betreiberentscheidungen nach dem 19:00-Bericht (22.12.2026)

Verbindlich, Wortlaut des Betreibers. Umsetzungshinweise der Koordination stehen getrennt am Ende.

## 1. Vergleichsgruppen

Freigegeben wird folgende abgestufte Darstellung:

| Unabhängige Personen | Darstellung |
|---|---|
| unter 30 | Nur persönlicher Vergleich. |
| 30–49 | Wissenschaftlicher Orientierungswert mit ausdrücklicher Kennzeichnung der kleinen Stichprobe. Keine Leistungsnote, keine Ampel und keine scheinpräzise Rangangabe. |
| 50–119 | Median und relative Abweichung als Orientierung. |
| 120–199 | Quartile und grobe Leistungseinstufung. |
| 200–399 | Zusätzlich P10 und P90. |
| ab 400 | Zusätzlich P5 und P95. |

Diese Schwellen sind interne Produktregeln. Die statistische Unsicherheit und fachliche Eignung bleiben zusätzliche Voraussetzungen.

Jede Person zählt innerhalb einer Gruppe nur einmal. Keine Zusammenlegung unterschiedlicher Sportarten, Geschlechter,
Leistungsniveaus oder Testprotokolle ausschliesslich zum Erreichen der Mindestgrösse.

Berechne die Auswirkungen dieser Entscheidung auf sämtliche bisher zurückgestellten Referenzgruppen neu.

## 2. Schwimmen und HYROX

Vorerst keine produktive Nutzung der ungeklärten Tabellen. Erhalte sämtliche zulässigen Forschungsnachweise und entwickle die
technische Anbindung bis zur Freigabefähigkeit weiter. Prüfe alternative frei verwendbare Datensätze. Bereite konkrete
Lizenzanfragen vor, versende sie noch nicht.

## 3. Arbeitszweig `cloud/r-daten-leistung`

Nach vollständiger Prüfung und verifizierter Sicherung aller zulässigen Änderungen darf dieser Arbeitszweig gelöscht werden.
Prüfe anschliessend, ob problematische Daten weiterhin über andere öffentliche Referenzen, Commits oder Pull Requests erreichbar
sind. Dokumentiere verbleibenden Handlungsbedarf. Keine weiteren Zweige löschen oder Historien umschreiben.

## 4. Athleteneinladungen

Der Vorschlag aus `VORSCHLAG-ATHLETENEINLADUNG.md` ist genehmigt. Einmaliger Link, 14 Tage Gültigkeit. Gesonderte Freigaben
sensibler Daten. Standardmässig keine zusätzlichen Daten teilen. Jederzeitige Trennung. Vorläufig keine Einladungen unter 16 Jahren.
Umsetzung nach erfolgreicher Abnahme der relevanten Abgleich- und Kontotrennungsfunktionen.

## 5. Qualitätssicherung

Keine vorzeitige Übernahme von Änderungen, deren unabhängige Gegenprüfung noch läuft. Die Löschung einzelner Gesundheitseinträge auf
dem Server, Kontotrennung, Einwilligungen und falsche Athletenzuordnungen bleiben P0. Erstelle ausserdem eine vollständige
Fehlerliste der 56 Beanstandungen am externen Forschungspaket mit Fundstelle, Begründung, Auswirkung und gegebenenfalls Korrektur.

## 6. Weitere Arbeit

Maximal sinnvolle Parallelisierung, vereinbartes Modellrouting, zusätzliche Cloud-Sitzungen. Der nächste Bericht enthält zusätzlich:
Auswirkungen der neuen Mindestgruppengrössen · Anzahl zusätzlich nutzbarer Vergleichsgruppen · Anzahl zusätzlich auswertbarer Tests ·
Anzahl der tatsächlich eingebauten Trainingsmethoden · Stand der mathematischen Gesamtprüfung · Stand der unabhängigen Abnahmen ·
verbleibende P0-Fehler · aktualisierte Fertigstellungsprognose. Alle bisherigen Aufträge bleiben bestehen.

---

## Umsetzungshinweise der Koordination (kein Wortlaut des Betreibers)

1. **Eine Regel an einem Ort:** reine Funktion in `src/domain`, von allen Anzeigen benutzt; Prüffälle an 29/30, 49/50, 119/120, 199/200, 399/400.
2. **Wettkampfeinträge sind keine Personen.** Die heutigen Vergleichswerte für Kniebeuge, Bankdrücken und Kreuzheben zählen Einträge,
   dieselbe Person kommt mehrfach vor. Sie dürfen danach keine Einstufung mehr tragen. Ersatz: die selbst berechneten
   Kraftdreikampf-Gruppen, in denen jede Person einmal zählt.
3. **Unbekannte Gruppengrösse:** gilt nur als erfüllt, soweit die Quelle eine Untergrenze belegt; sonst kein Fremdvergleich.
4. **Teilgruppen einer Studie:** zusammenrechnen nur, wenn sie sich nicht in Sportart, Geschlecht, Niveau oder Protokoll unterscheiden.
   Beim Ringen (26 und 23, zusammen 49) teilt die Studie nach Medaille und keiner Medaille: nicht zusammenlegen, kein Fremdvergleich.
5. Mittelwert und Standardabweichung werden nicht in Perzentile umgerechnet.

### Erste Rechnung zu den zurückgestellten Gruppen (Stand 22.12.2026, eigene Kraftdreikampfdaten)

| Grösse | bisher frei | Wirkung | zusätzlich zeigbar |
|---|---|---|---|
| ab 400 | 538 | P5 und P95 erlaubt | 0 |
| 200–399 | 110 | P10 und P90 neu erlaubt | 0, aber feiner |
| 120–199 | 56 | Quartile, grobe Einstufung | 0 |
| 50–119 | 0 | Median und Abweichung | 82 |
| 30–49 | 0 | Orientierungswert | 18 |

Von 1760 Gruppen werden damit 804 statt 704 zeigbar. Die übrigen 956 bleiben zurück: 12 allein wegen unter 30 Personen, 944 aus fachlichen
Gründen (Alter unter 20 Jahren verzerrt, Ausrüstung nicht freigegeben, Klasse regelwidrig). Die vollständige Rechnung über alle
Quellen liefern die Datensitzungen.
