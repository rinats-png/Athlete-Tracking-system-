# R13 · Vorbereitung des unabhängigen Belastungstests

Stand: 21.12.2026 · Paket R13-D (Vorbereitung) · Basis: `kydon-redesign` · Status: **Vorbereitung ohne Datenzugriff**

Dieses Dokument plant den unabhängigen Belastungstest. Es öffnet keine Daten. Gelesen wurden nur die Repository-Dokumentation und die Gate-Datei; keine Videos, Bilder, Keypoints oder Winkel. Personen erscheinen nur mit neutralen Kennungen (`PRJ-…`, `EXT-P-…`). Die Zuordnung zu Originalkennungen liegt lokal.

Bezug: [`erweiterung-datenprotokoll.md`](erweiterung-datenprotokoll.md) · [`erweiterung-manifest.schema.json`](erweiterung-manifest.schema.json) · `docs/r13/entscheidungen-2026-12-21.md` §1, §2, §6 · `docs/r13/datensaetze.md` · `docs/r13/personenlisten.md` · `tools/motion-validation/lib/aufteilung.json`

---

## 1. Begriff

Ein **unabhängiger Belastungstest** prüft das Verfahren an Daten, die

1. nie für Entwicklung, Schwellen, Kalibrierung oder Fehlersuche geöffnet wurden,
2. von Personen stammen, die in keiner anderen Gruppe vorkommen,
3. nach dem **Einfrieren** der Parameter erhoben oder freigegeben wurden,
4. die Grenzfälle des Erhebungsprotokolls abdecken (Mehrfachwiederholungen, Abbrüche, Verdeckung, Licht, Perspektive, Ermüdung).

„Belastung“ meint das gezielte Ausreizen dieser Grenzfälle, nicht Lasttest oder Geschwindigkeit.

## 2. Quellenlage heute

| Quelle | Befund aus dem Bestand | Eignung als unabhängiger Test |
|---|---|---|
| **Neue eigene Aufnahmen** (Erhebungsprotokoll) | Noch nicht erhoben | **Einzige Option, die derzeit sicher unabhängig ist**, wenn Personen und Sitzungen neu sind |
| H Fukuchi, I Weightlifting | Lizenzfeld leer, nicht geladen | Nicht nutzbar, bis Lizenz geklärt ist |
| J Benchmarking markerless | Quelle nicht erreichbar (Wartung), Lizenz nicht prüfbar | Nicht nutzbar |
| L BioCV | Alle Rechte vorbehalten, nicht zulässig | **Ausgeschlossen** |
| C, D, E, G, K, O, Q | Lizenz zulässig, keine Testgruppe dokumentiert | Nicht als unabhängig nutzbar: es fehlt die Dokumentation, dass sie nie in Entwicklung, Vergleich oder Schwellenwahl eingeflossen sind |
| A, B, F, M, N, P | Testgruppen belegt oder Zugriff unklar (§3) | **Nicht geeignet** |

Ergebnis: Ein unabhängiger Belastungstest ist **derzeit nur mit neuen Aufnahmen** möglich, außer der Betreiber gibt eine neue Quelle mit geklärter Lizenz frei.

## 3. Historische Testgruppen (dürfen nicht als unabhängig gelten)

Kategorien nach `entscheidungen-2026-12-21.md` §1. Die Zuordnung der Kennungen steht in `personenlisten.md` §3.

| Gruppe | Kennungen (neutral) | Kategorie |
|---|---|---|
| A · Multi-View Fitness | PRJ-A-03, A-07, A-15, A-22, A-26 (Manifest-Test, Dateien vor der Sperre gelesen) | **vorzeitig ausgewertet** |
| A · Multi-View Fitness | PRJ-A-14, A-19, A-21 (Erkennungslauf mit Ergebnisdateien) | **vorzeitig ausgewertet** |
| M · Fatigue Squat | PRJ-M-01, M-06, M-08 | **bereits ausgewertet** |
| N · ARKit vs. Vicon | PRJ-N-05, N-06, N-10 | **bereits ausgewertet** |
| P · FreeMoCap | PRJ-P-01, P-03 | **bereits ausgewertet** |
| B · MyDeadlift | PRJ-B-03, B-06 | Zugriffsstatus **nicht vollständig nachweisbar** (Protokoll lückenhaft vor 18:39 Uhr am 20.12.) |
| F · UI-PRMD | PRJ-F-05, F-06, F-10 | **unklar** (Testkandidaten, nicht belegt) |

Konsequenzen:
- Diese Gruppen sind für den unabhängigen Test **gesperrt**. Auch „nur kurz ansehen“ ist ausgeschlossen.
- Die Gruppen A (vorzeitig), M, N, P (bereits ausgewertet) bleiben als Vergleichsbasis historisch dokumentiert. Sie werden nicht mit neuen Ergebnissen vermischt.
- Für A gilt zusätzlich: Die Trennung ist nicht reproduzierbar, und 33 Duplikatgruppen sind nicht ausgeschlossen. Der gesamte Datensatz bleibt gesperrt.

## 4. Trennung nach Personen und Aufnahmequellen

**Personen:** Jede Person gehört zu genau einer Gruppe (Entwicklung, Kalibrierung, unabhängiger Test oder historische Testgruppe). Derselbe Mensch in zwei Datensätzen zählt als dieselbe Person. Der Abgleich läuft über die lokale Zuordnung; im Repository steht nur das Ergebnis.

**Sitzungen:** Eine Aufnahmesitzung (Tag, Raum, Gerät, Person) gehört ebenfalls nur zu einer Gruppe. Für neue Aufnahmen heißt das: Die Testpersonen werden **vor** der ersten Aufnahme festgelegt und kommen nie in Entwicklungssitzungen vor.

**Aufnahmequellen:** Testaufnahmen dürfen nicht aus denselben Rohdateien oder Ableitungen (Keypoints, Winkel, Modellausgaben) entstehen wie Entwicklungsdaten.

**Ziehung der Testpersonen:** Die Zuordnung wird über ein **vorab festgelegtes Verfahren** getroffen:
1. Der Betreiber erzeugt einen Zufalls-Seed und veröffentlicht vor der Erhebung nur dessen SHA-256 (Commit-Reveal). Der Seed selbst bleibt lokal.
2. Die Personen werden in Reihenfolge der Anmeldung nummeriert; die Zuordnung zu Gruppen folgt aus dem Seed.
3. Nach der Erhebung wird der Seed im Repository offengelegt; die Prüfung des Hashes belegt, dass die Zuordnung nicht nachträglich gewählt wurde.

## 5. Ausschlussregeln gegen Entwicklungsdaten

Jede Regel ist vor jeder Auswertung zu prüfen. Ergebnis je Regel: bestanden / nicht bestanden. Nicht bestandene Einträge sind ausgeschlossen, nicht „bereinigt“.

| Regel | Prüfung | Bei Verstoß |
|---|---|---|
| E1 Person | Kennung in keiner Entwicklungs-, Kalibrier- oder historischen Testgruppe (lokaler Abgleich) | Person ausschließen |
| E2 Datei | SHA-256 gleich einer Datei in irgendeinem Datensatz | Datei ausschließen |
| E3 Bild | Visuelle Duplikate (Stufe 1 und 2 der Motion-Duplikatprüfung) gegen den gesamten Bestand | Datei ausschließen, Fall dokumentieren |
| E4 Sitzung | Gleiche Aufnahmesitzung wie Entwicklungsdaten (Tag, Raum, Gerät, Person) | ganze Sitzung ausschließen |
| E5 Ableitung | Keypoints, Winkel, Parquet oder Modellausgaben aus Entwicklungs- oder Testgruppen | Ableitung ausschließen; Herkunft im Manifest angeben |
| E6 Mehrfachlabel | Dieselbe Datei unter verschiedenen Labels oder Personen (wie A: 33 Gruppen) | Alle Kopien ausschließen |
| E7 Zugriffsstatus | Status nicht eindeutig `unangetastet_test` | gesperrt, nicht auswerten |
| E8 Synthetik | `datenart` `synthetisch` oder `simulation`, Erzeugungsparameter aus echten Testgruppen | nicht als Testdaten zulässig |
| E9 Zeitpunkt | Aufnahme nach dem Einfrieren (§7); Erhebungszeitraum im Manifest | Nachträgliche Aufnahmen zählen nicht als Test |
| E10 Sperrmuster | Dateinamen oder Pfade nach der Testsperre (`lib/aufteilung.json`) | Werkzeug öffnet Datei nicht |

## 6. Abhängigkeiten

**Betreiber (Entscheidungen, keine technische Vorarbeit):**
- Freigabe der Erhebung für eine neue Testgruppe, inklusive Einwilligungsmuster und Teilnehmerzahl.
- Speicherort und Aufbewahrung der Rohdaten (lokal, außerhalb des Repositorys, Löschfrist).
- Entscheidung, ob eine neue externe Quelle mit geklärter Lizenz genutzt wird (aktuell keine).
- Freigabe des Geräteumfangs für die Testläufe (Pixel 10 Pro XL und ThinkPad P15 Gen 2, siehe Messpaket).
- Datenschutzprüfung der Einwilligung nach `docs/sicherheit.md` und `docs/checkin-datenschutz.md`.

**Unabhängige Instanz (zu benennen):**
- Zwei Zähler für die Erhebungsprotokoll-Zählung, die nicht am Entwicklungsstand arbeiten.
- Eine Person oder Stelle, die den lokalen Abgleich (E1, E2) und den Seed-Hash prüft.
- Eine Person oder Stelle, die das Einfrieren (§7) und die Öffnung des Tests protokolliert.
- Solange keine unabhängige Instanz benannt ist, gilt jede Auswertung als **nicht unabhängig geprüft** und wird so ausgewiesen.

**Technisch:**
- Ein Prüfwerkzeug für das Manifest-Schema. Es würde eine neue Abhängigkeit (JSON-Schema-Validator) brauchen; das ist nach `CLAUDE.md` nur mit Rückfrage erlaubt.
- Die bestehende Motion-Pipeline (`npm run motion:verify`, `motion:inventory`) für Prüfsumme und Duplikate. Für neue Erhebungen ist sie nicht gebaut; das Protokoll beschreibt die Anforderungen.
- Der lokale Abgleich-Werkzeug (E1, E4) fehlt. Er ist vor der ersten Erhebung zu bauen oder manuell mit dokumentiertem Verfahren zu erfüllen.

## 7. Einfrieren vor der Öffnung

Vor dem ersten Öffnen eines Testdatums wird **festgehalten** (Datei im Repository, Commit-Hash eintragen):

| Feld | Inhalt |
|---|---|
| Code-Stand | Commit-Hash des Verfahrens |
| Verfahrensfassung | `MOTION_ALGO_VERSION` (aktuell 1.3.0) |
| Modelle | Name, Version, Gewichts-Prüfsumme, Lizenzstatus (nur Modelle mit geklärter Berechtigung) |
| Schwellen und Parameter | Vollständige Liste, z. B. Schwelle der Teilwiederholung 0,5 |
| Metriken | Welche Kennzahlen, mit welchen Formeln |
| Erwartungswerte | Zählwerte je Testfall, aus dem Erhebungsprotokoll abgeleitet, **vor** der Auswertung festgelegt |
| Datum und Person | Wer friert ein, wann; Bestätigung durch die unabhängige Instanz |

**Nach dem Einfrieren** darf kein Parameter, keine Schwelle und kein Modell geändert werden. Eine Änderung verbraucht den Test: Es wird eine neue Testgruppe benötigt, und der alte Lauf bleibt als „verbraucht“ dokumentiert.

## 8. Auswertung und Berichtsregeln

- Ein Testlauf je Freigabe. Wiederholen nur mit dokumentiertem Grund und neuer Testgruppe.
- Fehlende Umgebungsvoraussetzungen sind **übersprungen oder blockiert**, niemals bestanden.
- Ergebnisse je Gruppe getrennt berichten; Synthetik und Simulation getrennt mit Vermerk.
- Zählabweichungen werden nicht geglättet, sondern als Fallliste mit Video-Kennung ausgewiesen.
- Keine Anpassung von Schwellen nach Sichtung der Testergebnisse.

## 9. Vorbereitungsplan

| Nr. | Arbeitspaket | Status |
|---|---|---|
| V1 | Erhebungsprotokoll und Manifest-Schema | Angelegt (dieses Paket) |
| V2 | Historische Testgruppen dokumentieren (§3) | Angelegt (aus Bestand) |
| V3 | Zählregeln und Erwartungswerte je Szene | Offen (nach Freigabe der Zielwerte) |
| V4 | Seed-Verfahren mit Commit-Reveal (§4) | Beschrieben, Seed-Hash offen |
| V5 | Lokaler Abgleich E1, E4 und Schema-Prüfung | Offen (benötigt Rückfrage zur Abhängigkeit) |
| V6 | Einfrier-Vorlage im Repository | Offen (nach V3) |
| V7 | Erhebung neuer Aufnahmen | Betreiberentscheidung offen |
| V8 | Öffnung und Auswertung | Erst nach V6 und V7 |

## 10. Offene Betreiberentscheidungen (gebündelt)

1. Erhebung einer neuen Testgruppe freigeben (Umfang, Einwilligung, Speicherort).
2. Unabhängige Instanzen benennen (Zähler, Abgleich, Einfrieren).
3. Neue Quelle mit geklärter Lizenz: ja oder nein (heute keine).
4. Abhängigkeit für das Manifest-Schema zulassen oder ohne Validator arbeiten.
5. Geräte für Testläufe (Pixel, Lenovo) und deren Zeitfenster.
