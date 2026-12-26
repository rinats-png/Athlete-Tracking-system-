# MASTERSTATUS (Übergabe, Stand 22.12.2026 gegen 12:30 Europe/Berlin)

Quelle: lokaler Arbeitsstand, zusammengefasst und bereinigt. Alle Zahlen sind die zuletzt **gemessenen**; nichts wurde
geschätzt, um besser auszusehen. Wo ein Wert veraltet sein kann, steht der Zeitpunkt dabei.

## Nachtrag 26.12.2026: Produktion

Datenbankkorrekturen eingespielt, App `e189058c8` live, nicht fachlich abgenommen. Siehe [Bericht](docs/sprint/berichte/2026-12-26_PRODUKTION.md).

## 0. Aktueller Stand (22.12.2026, 18:00) – geht allem Folgenden vor

Die Abschnitte 1 bis 8 beschreiben den Stand der **Übergabe** vom Mittag und bleiben als Vergleich stehen. Laufende Zahlen stehen in den
Berichten unter [docs/sprint/berichte/](docs/sprint/berichte/), die Arbeitsteilung in [docs/sprint/SITZUNGEN.md](docs/sprint/SITZUNGEN.md).

| Punkt | Stand |
|---|---|
| Integrationszweig | `cloud/integration`; die drei bei der Übergabe offenen Zweige sind eingearbeitet |
| Letzter vollständiger Prüflauf (Chromium) | auf `87e91cd`: Telefon 3650 grün, 7 rot, 19 ausgelassen; Desktop 3630 grün, 6 rot, 40 ausgelassen. Ein neuer Lauf auf `5b2f604` ist unterwegs; spätere Stände nur mit betroffenen Fällen geprüft |
| Tests mit nutzbarem Fremdvergleich | **9 von 160 (5,6 %)**: 5 mit Einstufung, 4 nur als Orientierung oder Gruppenmittel. Zahlen mehrfach durch KI gelesen, keine menschliche Fachprüfung |
| Zweite Recherchewelle | Gruppen A, C, D: 50 von 50 entschieden (dazu 3 Schwimmtests); Gruppe B: 96 von 96 entschieden. Titel zweier Zusammenführungen nennen ältere Zwischenstände (40/50 und 80/96); massgeblich sind die Dateien in `docs/forschung/welle2/` |
| Abgleich (P0) | 15 Fehler behoben auf `cloud/p0-gesamt`, weitere aus zwei Gegenprüfungen in Arbeit; nur am nachgestellten Server geprüft, noch **nicht** in der Integration |
| Unabhängig abgenommen | **0 Pakete**. Ein Paket (Prüfung der Bewertungsengine) gilt mit Einschränkung als abnahmefähig |
| Zweitrecherche und Referenzdatenbank | begonnen 22.12., 17:50 ([Auftrag 5](docs/masterauftraege/05-ZWEITRECHERCHE-UND-REFERENZDATENBANK.md)) |

## 1. Code- und Zweigstand

| Punkt | Wert |
|---|---|
| Historische Basis (unverändert) | `d785cd0a` |
| Integrationsstand | Zweig `umbau/integration`, Spitze `bf4d863f` (104 Commits seit der Basis) |
| Übergabezweig | `cloud/uebergabe` (Integrationsstand plus diese Dokumente; am Produktcode in `src/` nichts geändert) |
| Nicht in der Integration enthalten | Drei Arbeitszweige sind **nicht** in `umbau/integration` gemergt, liegen aber als eigene Zweige im selben Repository (Stand der Übergabe, gleiche Spitzen wie lokal): `umbau/sp-maengel` (22 Commits, Behebung der Abnahmemängel, Spitze `5ab1e578`), `umbau/sp-a11y` (6 Commits, Barrierefreiheit, `af5220f8`), `umbau/sp-p0sync` (3 Commits, Sync-Umbau, `32c2d27e`). Sie sind **nicht** im Übergabezweig und müssen geprüft und integriert werden. Ungesicherte (nicht committete) Änderungen in lokalen Arbeitsbäumen (a11y, abnahme-p0, d5, f7, p0sync) sind **nur lokal** gesichert und fehlen in der Cloud. Alle übrigen Arbeitszweige (`sp-*`, `w1-*`, `w2-*`, `w3-*`) sind bereits in der Integration enthalten. |
| Push-/Merge-Regeln | kein Merge in `main`, kein Deployment, kein Force-Push |

## 2. Fortschrittswerte (drei getrennt halten)

| Wert | Stand | Zeitpunkt | Definition |
|---|---|---|---|
| Technischer Entwicklungsfortschritt | **24,5 %** gemeldet; Neuberechnung aus der Paketliste 25,0 % | 07:00 bzw. 08:03 | 42 gewichtete Arbeitspakete; Stufen: implementiert 40 %, integriert 60 %, getestet 85 %, abgenommen 100 %, offen/in Arbeit 0 %. Späterer Zuwachs (Sync-Umbau, Design, Referenzsperrung, Abnahmen) ist in der Paketliste **noch nicht nachgeführt**. |
| Wissenschaftlicher Abdeckungsgrad | **5,6 %** (9 von 160 Tests) | Stand `58f5dc5`, 22.12. 16:55; keine menschliche Fachprüfung | Tests mit mindestens einer in der App ausgewählten und zahlengleich zweitgelesenen Referenz, geteilt durch alle Leistungstests |
| Geprüft und abgenommen | **0 %** | aktuell | «abgenommen» erst nach den Prüfungen aus Abschnitt G des Masterauftrags |

Ausgangswerte des Masterauftrags (vor dem Umbau): 160 Tests, 17 Fremdvergleiche, 143 nur persönlich, 2 teilweise gegengeprüft,
0 vollständig abgedeckt, rund 23,9 % technisch, 0 % abgenommen. Die damaligen Zahlen sind **keine Quoten**.

Wissenschaft im Detail (Stand `3fe1a9c1`; Tests mit Merkmal): Referenz irgendeiner Art in der App nutzbar 17 (10,6 %), davon
zahlengleich zweitgelesen 2 (1,3 %, Stand am Mittag; aktuell siehe Abschnitt 0); nur persönlicher Vergleich 143 (89,4 %). Altersabhängig 6, geschlechtsspezifisch 12,
sportartspezifisch 17, leistungsniveauspezifisch 17, echter Perzentilvergleich 1 (jeweils «in der App nutzbar»).
«Vollständig funktionsfähig je Test» wurde **nicht geprüft**. Überlappende Kategorien nicht addieren.
Neuere Befunde (10:05): von 15 gezeigten Fremdvergleichen wurde **keiner unverändert bestätigt** (7 korrigieren, 8 sperren,
31 Einträge betroffen); die Sperrung war in Arbeit.

## 3. Testlage (zuletzt gemessen)

- Volle Chromium-Suite auf `1526434f`: 3438 grün, 4 rot, 15 ausgelassen (11:36). Davon bekannte Rotfälle: pixelAblauf, r12BandWorker (Basis/Umgebung), ein Leck-Trend-Fall der Videoanalyse (nicht gegen die Basis verglichen).
- Auf dem späteren Stand `bf4d863f` lief die Suite beim Einfrieren noch; **kein Ergebnis vorhanden**. Typ-, Lint- und Referenzbasisprüfung waren zuletzt grün.
- Firefox und WebKit, Breiten 320 bis 1920 px, axe, Lighthouse, Tastatur/Zoom: **nicht ausgeführt** (a11y teilweise integriert).
- `npm audit`: 2 kritisch, 1 hoch, 7 mittel; laut Audit vorbestehend, nicht durch den Umbau eingeführt.
- Zwölf KI-Pilotrollen und Abschlussbericht: **offen**.

## 4. Offene Punkte nach Priorität

**P0 (kein Abschluss ohne Nachweis):**
1. **Synchronisation/Datenverlust** (Entscheidung des Nutzers, ENTSCHEIDUNGEN.md, Abschnitt Synchronisation). Unabhängige Abnahme: **nicht abgenommen**, 11 rote Gegenfälle (Serien-Löschungen, Wiederherstellung alter Sicherungen überschreibt Stand, Gerätezeit entscheidet still, Konfliktanzeige ohne Werte, Merge schließt laufenden Plan automatisch ab). Echter lokaler Supabase-Stack (46 Migrationen laufen durch): RLS 59/60, Abgleich **6 von 16** Szenarien grün, **nicht abnahmefähig**. Neue Befunde: Anmelde-Schleife bei Uhr drei Tage vor; neue Konten ohne `profiles`-Zeile (Produktions-Auswirkung nur durch den Nutzer zu prüfen, nicht von der Sitzung). Sync-Umbau lief (Zweig `sp-p0sync`); Ergebnis nicht integriert.
2. **Alter am Messzeitpunkt** in allen Auswertungen: Einordnung mit Alter zum Messdatum bestanden; offen: Datenqualität ohne gespeichertes Alter.
3. **Protokollfehler**: SJFT (Abstand 12 m statt 6 m), SWFT-Pause und Partnerangabe (Protokolluhr), `gi_grip_hang` gegen `judogi_chin_up_hold`, Richtungen `css_speed_m_s`, `swim_technique_score`. Bestanden: Protokolltexte und Trennung alt/neu; nicht bestanden: Protokolluhr, Altwert-Kennzeichnung an allen Stellen.
4. **Unabhängige Abnahme je Paket**: 4 Pakete nicht bestanden, Behebung lief (`sp-maengel`, `sp-d5`).

**Weitere offene Arbeitspakete** (Reihenfolge nach [SPRINTPLAN.md](SPRINTPLAN.md)):
Profil und Gesamtwert ohne Gruppenmischung, historische Ansicht und Neuberechnung (D5/D6, teilweise integriert) · Regelauswahl mit plausiblen Rohwerten und gespeicherten Ergebnissen (27.885 Fälle erweitern) · Referenzen Priorität 1 Rest und Priorität 2 (Zweitlesung, Cooper, Jugend, Senioren, CMJ, Lauf, Sprint, Rudern, Triathlon, HYROX, Mannschaft, Kampfsport) · Tactical nach Organisation · acht Sportprofile und fünf Wurfregeln (Judo, Ringen) · Matrix je Test neu · Kamera (Eignung, Unsicherheit, manuelle Alternative) · Vereine, Multisport, Gruppentests 1 bis 250, Mehrfachaufnahme, Import mit Vorschau · Empfehlungen und Trainingsprogramme · Diagramme und Vergleiche · Designsystem, Marke 17B, Produktvorschauen · Rolle «beides» serverseitig · Backup und Wiederherstellung (Vorschau, automatische Sicherung vor Restore) · Sicherheit und Rollen-/Teamtrennung · Sprachen-Gegenlesung (8 Sprachen) · Performance und Bundle · Architektur- und Diff-Review · Gesamtsuite in 3 Browsern · KI-Pilotrollen · Abschlussbericht.
Nachlauf aus W3: Reiternamen in `docs/produktdoktrin.md` §6 und `docs/offen.md` nachführen (Behördenausschluss laut Entscheidung 2 anpassen); Wiederholungskarte: selbst geplanter Retest ohne Vorrang; Scrollbereiche in features/coach; Push in WebKit ungeprüft.

## 5. Offene Entscheidungen des Nutzers

- Nutzungserlaubnis Agostinho 2018 (SJFT Kadetten/Frauen) und Kaminsky 2015 (VO2max): Anfragen vorbereitet, **kein Versand ohne Freigabe**; bis dahin kein Fremdvergleich daraus.
- Lizenz/Abruf von `bundeswehr.de` (automatisches Auslesen laut Impressum untersagt; Domain gesperrt).
- `planFit` für Kampfsport; `gi_grip_hang` gleich `judogi_chin_up_hold`?
- Einwilligungstext bei Rolle «beides» rechtlich prüfen.
- Kostenfreigabe für einen neu einzurichtenden Cloud-Zeitplan (Monatslauf, Statusberichte).

## 6. Werkzeuge und Modelle (Nachweisstand)

Genutzt: Graphify (lokal, Importgraph; Gegenprüfung offen), Playwright, tsc, esbuild, Pydantic, Standardbibliothek-Recherche gegen
Europe PMC, PubMed, Crossref (OpenAlex optional). Als Anleitung ausgewertet: Ponytail, Modern Web Guidance, Context7. RTK ohne
belastbares Ergebnis. Ausgelassen/zurückgestellt: BioMCP, ASReview, BibDedupe, Docling, GROBID, Zotero, metafor, robvis, PaperQA2 (Gründe: Größe, kein
kostenfreier Modellzugang, Bedarf nicht gezeigt). Modellrouting: Stufe A (anspruchsvoll) für Architektur, Statistik, unabhängige Gegenprüfung;
Stufe B für Entwicklung und Recherche; Stufe C für Inventur und Wiederholungsprüfungen. Die tatsächlich bediente Stufe war lokal nur
teilweise nachweisbar; in der Cloud selbst nachprüfen und nicht annehmen.

## 7. Prognose (zuletzt 07:00, Sicherheit niedrig)

Gesamtauftrag mit Abschlussbericht: optimistisch 23.12. 10:00, realistisch 24.12. 00:00, pessimistisch 25.12. oder später.
Seit dem Doppelumfang (Wissenschaft, Sync-Realprüfung) und der Verlagerung ist die Prognose **veraltet**; neu schätzen, sobald
die Cloud-Sitzung Durchsatz gemessen hat. Getrennte Prognosen (technische Fertigstellung, wissenschaftliche Aufarbeitung, vollständige
technische Abnahme, Marktreife Kernfunktionen) gemäß Entscheidung 7 im nächsten Bericht nennen.

## 8. Sprint und Ressourcen

Maximum-Sprint bis 25.12. (Nutzerauftrag), bis zu 16 bis 17 gleichzeitige Agenten, mindestens die Hälfte der Kapazität für Wissenschaft.
Lokal war CPU der Engpass (Last bis 38 auf 14 Kernen, 2 bis 3 Test-/Build-Plätze). In der Cloud Durchsatz messen und die
Parallelität danach wählen. Kontingentinformationen waren nur als Statuswort («allowed_warning»), nicht als Prozentwert abrufbar;
75-/90-/95-%-Meldungen ließen sich daher nicht erzeugen. Keine kostenpflichtige Zusatznutzung ohne Freigabe.
