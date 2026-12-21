# R13 · Personenlisten und Datensatzaufteilung (A, F, M, N, P)

Stand 2026-12-21 · Auftrag aus `entscheidungen-2026-12-21.md` §1 und §10 · Gate: `tools/motion-validation/lib/aufteilung.json`

Dieses Dokument enthält nur neutrale Kennungen `PRJ-<Datensatz>-<Nr>`. Die Zuordnung zu den Originalkennungen liegt lokal unter
`/home/user/kydon-daten/_zuordnung/kennungen-<Datensatz>.json` (Rechte 600, nicht im Repository).

Keine Videos, Bilder, Keypoint-Dateien oder Winkel gesperrter Gruppen wurden geöffnet. Grundlagen: Dokumentation im Repository,
Manifeste, Protokolle (`_protokoll/freigaben.jsonl`, Dataset-`protokoll.log`), offizielle Metadatendateien, Dateinamen und
Dateizeitstempel (`stat`). Die Trennungen von M, N und P wurden neu nachgerechnet (siehe §2).

## 1. Kategorien

| Kategorie | Bedeutung |
|---|---|
| Entwicklung | für Verfahren und Schwellen nutzbar |
| Kalibrierung | nur für Versätze und Medianwerte, keine Schwelle |
| Unangetasteter Endtest | nie ausgewertet, Parameter eingefroren (derzeit keine Gruppe) |
| **BEREITS AUSGEWERTET** | Testgruppe, die schon einmal ausgewertet wurde. Kein unabhängiger Endtest mehr |
| **VORZEITIG AUSGEWERTET** | Testgruppe, die ohne dokumentierten Parameterabschluss ausgewertet wurde |
| Unklarer Zugriffsstatus | Trennung nicht belegt oder nicht reproduzierbar |
| Unbekannt oder gesperrt | keine Zuordnung, bleibt gesperrt |

## 2. Herkunft je Datensatz

| Datensatz | Herkunft der Trennung | Prüfung heute |
|---|---|---|
| **M** Fatigue Squat 2026 | `tools/motion-validation/referenz/split-m.json`, Seed 20261220, Verfahren `split.mjs` | **reproduziert**: Neuberechnung ergibt dieselbe Trennung |
| **N** ARKit vs. Vicon | `split-n.json`, Seed 20261220 | **reproduziert** |
| **P** FreeMoCap | `split-p.json`, Seed 20261220 | **reproduziert** |
| **A** Multi-View Fitness | Manifest-Vermerk `trennung` in `_manifeste/multiview.json` (8 Test / 5 Kalibrierung / 13 Entwicklung) | **nicht reproduziert**. Ableitung aus SHA-256 von Seed und Person mit gängigen Trennzeichen ergibt die Testmenge nicht. Die 59 ausgewerteten Videos liegen aber vollständig innerhalb der Manifest-Testgruppe |
| **F** UI-PRMD | keine. Der Datensatz gibt keine Trennung vor. Im Gate stand ein Testmuster für Probanden 05, 06, 10 | Das Muster traf auch Bewegungs- und Episodennummern (5 652 von 8 760 Dateien). Korrigiert auf die Probandennummer (`_s05_`, `_s06_`, `_s10_`), Herkunft bleibt unklar |

Alle Datensätze stehen im Gate auf **gesperrt**. Die Freigabe von Entwicklung und Kalibrierung für M, N und P ist eine offene Entscheidung.
Die Prüffälle `N und P sind bis zur dokumentierten Personenliste gesperrt` und `M-Rest ist gesperrt` schreiben das heute noch vor. Sie wurden nicht angepasst.

## 3. Personenlisten

### A · Multi-View Fitness (26 Personen, 975 Videos nach Ausschluss)

Ausgeschlossen: 33 Gruppen mit gleichem SHA-256 unter widersprüchlichen Labels (67 Videos), laut Manifest `ausschluss`.

| Kennung | Kategorie | Videos (Manifest) | Herkunft und Zugriff |
|---|---|---|---|
| PRJ-A-03, A-07, A-15, A-22, A-26 | **VORZEITIG AUSGEWERTET** (Testgruppe) | 42, 40, 42, 39, 41 | Manifest-Test. Dateien vor Einführung der Sperre gelesen (atime 11:57–12:33). Nicht in den Erkennungsprotokollen |
| PRJ-A-14, A-19, A-21 | **VORZEITIG AUSGEWERTET** (Testgruppe, mit Ausgabe) | 36, 40, 42 | Erkennungslauf «erkennen test», 59 Videos aus diesen 3 Personen, 17:34–17:50 am 20.12. Ergebnisdateien 17:50 geschrieben. Zwei Ergebnisdateien vom Bearbeiter nur auf Schlüsselnamen geprüft (`vorfall-testgruppe-a.md`) |
| PRJ-A-01, A-02, A-13, A-16, A-25 | Kalibrierung (Manifest), Herkunft nicht reproduzierbar → **Unklarer Zugriffsstatus** | 42, 42, 42, 40, 4 | Die Erkennungsläufe (`erkennen-2`) enthalten eine Kalibrierperson |
| PRJ-A-04, A-05, A-06, A-08, A-09, A-10, A-11, A-12, A-17, A-18, A-20, A-23, A-24 | Entwicklung (Manifest), Herkunft nicht reproduzierbar → **Unklarer Zugriffsstatus** | je 19–42 | Erkennungsläufe Entwicklung und `erkennen-2` |

Summe: 8 Testpersonen (322 Videos), 5 Kalibrierung (170), 13 Entwicklung (483). Testgruppe A ist **vorzeitig ausgewertet**. Sie ist keine unabhängige Endprüfung mehr.

### F · UI-PRMD (10 Probanden, 8 756 Textdateien nach Entpacken)

| Kennung | Kategorie | Herkunft |
|---|---|---|
| PRJ-F-05, F-06, F-10 | Unklarer Zugriffsstatus (Testkandidaten, nicht dokumentiert) | Früheres Testmuster, nicht belegt |
| PRJ-F-01, F-02, F-03, F-04, F-07, F-08, F-09 | Unbekannt oder gesperrt | Keine Trennung dokumentiert |

Alle Dateien wurden am 20.12. ab 11:40 entpackt (`protokoll.log`). Es gab keine Auswertung.

### M · Fatigue Squat 2026 (11 Personen, Sätze 99, Wiederholungen 1 492)

Trennung reproduziert aus `split-m.json`. Die Testgruppe wurde nach dem Einfrieren einmal ausgewertet (`ermuedung-kniebeuge.md` §2.4).

| Kennung | Kategorie | Herkunft |
|---|---|---|
| PRJ-M-01, M-06, M-08 | **BEREITS AUSGEWERTET** (Testgruppe) | Testlauf einmal (`--test-freigabe`). PRJ-M-01 vorab für eine Formatprüfung geöffnet (Spalten, Blickrichtung, Masse, ohne Zählung) |
| PRJ-M-02, M-03, M-04, M-05, M-09, M-11 | Entwicklung (split-m, reproduziert) | Gate: gesperrt (Entscheidung offen) |
| PRJ-M-07, M-10 | Kalibrierung (split-m, reproduziert) | Gate: gesperrt (Entscheidung offen) |

### N · ARKit vs. Vicon (10 Personen, 8 Übungen)

Trennung reproduziert aus `split-n.json`.

| Kennung | Kategorie | Herkunft |
|---|---|---|
| PRJ-N-05, N-06, N-10 | **BEREITS AUSGEWERTET** (Testgruppe) | Test lief einmal (`arkit-vicon.md` §4). Vorab nur Spaltenprüfung |
| PRJ-N-01, N-03, N-04, N-08, N-09 | Entwicklung (split-n, reproduziert). Vorab: PRJ-N-04 Kniebeuge seitlich | Gate: gesperrt (Entscheidung offen) |
| PRJ-N-02, N-07 | Kalibrierung (split-n, reproduziert). Vorab: PRJ-N-02 Kniebeuge und einbeiniges Kreuzheben für Sync-Test | Gate: gesperrt (Entscheidung offen) |

### P · FreeMoCap-Validierung (6 Personen, 24 Versuche)

Trennung reproduziert aus `split-p.json`.

| Kennung | Kategorie | Herkunft |
|---|---|---|
| PRJ-P-01, P-03 | **BEREITS AUSGEWERTET** (Testgruppe) | Test lief einmal (`freemocap-qualisys.md` §3). PRJ-P-01 vorab: Schema und Metadaten eines Versuchs |
| PRJ-P-02, P-05, P-06 | Entwicklung (split-p, reproduziert). Vorab nur Schlüsselnamen von PRJ-P-02 | Gate: gesperrt (Entscheidung offen) |
| PRJ-P-04 | Kalibrierung (split-p, reproduziert) | Gate: gesperrt (Entscheidung offen) |

## 4. Zugriffshistorie und Unangetastetheit (Auftrag 3)

Dateizeiten sind `stat`-Werte. Die Mount-Option ist `relatime`. Eine spätere Leseoperation ändert `atime` in der Regel nicht. Die Spalte atime zeigt deshalb nur, dass die Dateien mindestens einmal gelesen wurden, nicht wann zuletzt.

| Testgruppe | Protokollierte Zugriffe | Dateizeiten | Status |
|---|---|---|---|
| **A-Test** (8 Personen, 322 Videos) | Erkennung 59 Videos aus 3 Personen (17:34–17:50, 20.12.); Ergebnisdateien geschrieben; zwei Ergebnisdateien nur auf Schlüsselnamen geprüft | atime 11:57:49–12:33:03 bei allen 322; ctime max 11:36:49 | **VORZEITIG AUSGEWERTET** |
| **M-Test** (3 Personen, 78 Dateien) | Testlauf einmal; Formatprüfung an 1 Satzdatei vor der Ziehung | atime 11:53:45–12:34:30 (wie alle Gruppen); ctime max 11:53:01 | **BEREITS AUSGEWERTET** |
| **N-Test** (3 Personen, 54 Dateien) | Test einmal; Spaltenprüfung | atime 12:07:14–12:34:54; ctime max 12:04:24 | **BEREITS AUSGEWERTET** |
| **P-Test** (2 Personen, 32 Dateien) | Test einmal; Schema und Metadaten eines Versuchs | atime 12:35:17–12:35:21; ctime max 12:26:01 | **BEREITS AUSGEWERTET** |
| **B-Test** (2 Personen, 60 Videos, Referenz für H-Läufe) | Keine Einträge im Freigabeprotokoll für Testvideos. Die H-Läufe enthalten keine Testvideos (siehe `zugriffsstatus-h-laeufe.md`) | atime 11:27:49–11:27:50 (Download); ctime max 11:26:35 | Ohne Befund zur Nutzung. Protokoll vor 18:39 lückenhaft. **Zugriffsstatus nicht vollständig nachweisbar** |

Die atime-Werte der Entwicklungs- und Kalibriergruppen liegen im selben Zeitfenster. Das zeigt Massenlesevorgänge bei Download,
Prüfsummen und Entpacken, nicht Auswertungen. Ein Zugriff auf Inhalte ist daraus nicht ableitbar.

## 5. Lücken und offene Punkte

1. **A:** Trennung nicht reproduzierbar. Die 33 Duplikatgruppen (67 Videos) sind nicht als Gate-Regel ausgeschlossen. Dev/Kal von A bleiben daher gesperrt.
2. **A:** Die 5 weiteren Testpersonen (PRJ-A-03, A-07, A-15, A-22, A-26) wurden nicht ausgewertet. Sie sind trotzdem nicht unabhängig.
3. **M, N, P:** Entwicklung und Kalibrierung sind reproduzierbar zugeordnet, aber im Gate gesperrt. Die Freigabe ist eine Entscheidung. Dafür sind zwei Prüffälle anzupassen.
4. **F:** Keine Trennung. Die Testkandidaten sind nicht belegt.
5. **Zugriffsprotokoll:** Die Protokollierung startet um 18:39 am 20.12. Ältere Zugriffe sind nur über Logs und Dateizeiten belegbar.
6. **Personen-Pseudonyme in Repo-Dateien:** `aufteilung.json` und Datensatzdoku führen noch Originalkennungen wie `S04` oder `sub-001`. Das ist ein Teil von Abschnitt 6, nicht dieses Auftrags.
