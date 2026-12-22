# ABNAHMEMATRIX (Stand 22.12.2026, gegen 12:30)

Statuswerte, getrennt gehalten: **erledigt** (integriert und nachgewiesen), **teilweise**, **blockiert** (externe Voraussetzung fehlt), **ungeprüft**, **offen**.
**Abgenommen ist bisher nichts.** Die Spalte «Abnahme» wird erst «ja», wenn die unabhängige Prüfung nach Abschnitt G des Masterauftrags vorliegt
([docs/masterauftraege/01-UMSETZUNGSAUFTRAG.md](docs/masterauftraege/01-UMSETZUNGSAUFTRAG.md), [MASTERORDER.md](docs/masterauftraege/MASTERORDER.md)).
Belege: Quelltext und Prüffälle in diesem Repository, Prüfberichte in [docs/audit/](docs/audit/).

## 1. Fachliche Integrität (Auftrag D)

| ID | Anforderung | Status | Nachweis / Lücke | Abnahme |
|---|---|---|---|---|
| D1 | Alter Zustand reproduziert, neun Regressionsproben, 27.885 Fälle um plausible Werte erweitern | teilweise | Proben auf Basis 9/9 rot (erwartet) und in die Suite übernommen; Erweiterung der 27.885 Fälle offen | nein |
| D2 | Richtung je Kennzahl, 36 Würfe nie schlechter als 18; 22 Bandtabellen je Grenze | teilweise | Richtung je Kennzahl integriert (`src/data/metricDirection.ts`); `css_speed_m_s`, `swim_technique_score` laut Inventur noch zu prüfen; Grenzinklusion nicht vollständig je Tabelle | nein |
| D3 | Kein Altersersatz, Alter am Messdatum | teilweise | Einordnung mit Alter zum Messdatum **bestanden** (unabhängige Prüfung, [docs/audit/abnahme_p0.md](docs/audit/abnahme_p0.md)); Datenqualität ohne gespeichertes Alter **nicht bestanden**; zwei Ansichten rechneten mit heutigem Alter | nein |
| D4 | Gemeinsame Referenzauswahl für alle Ausgaben | teilweise | `src/domain/referenceSelection.ts` integriert; Einordnung in `features/tests` auf `selectForResult` umstellen (Nachlauf) | nein |
| D5 | Perzentile nur im belegten Bereich, kein Gesamtwert mit Gruppenmischung | teilweise | Radar, Verlauf, Stempel, Eigenvergleich integriert (D5/D6, `6c4d0030`); Abnahme: 4 Pakete nicht bestanden, Behebung nicht integriert | nein |
| D6 | Rohdaten, Referenzversion, Regel-ID; historische Ansicht von Neuberechnung trennen; Altdaten erhalten | teilweise | Stempel integriert; Altwert-Kennzeichnung an allen Stellen **nicht bestanden** | nein |

## 2. Referenzen und Wissenschaft (Auftrag E, Wissenschaftsaufträge)

| ID | Anforderung | Status | Nachweis / Lücke | Abnahme |
|---|---|---|---|---|
| E1 | Versionierte Referenzbasis mit Build-Prüfung | erledigt (Integration) | `src/data/referenceBase/`, `npm run check:refbase`, `tests/referenceBase.spec.ts` | nein |
| E2 | Geprüfte Referenzen anbinden, Ungeklärtes sperren | teilweise | Anbindung integriert (`refint`); 15 gezeigte Fremdvergleiche: 0 unverändert bestätigt, Sperrung/Korrektur (31 Einträge) in Arbeit | nein |
| E3 | Entscheidung je Masterzeile mit Beleg | offen | Matrix nur heuristisch (624 Zeilen, 270 ungeprüft) | nein |
| E4 | Priorität 1 (FRIEND, Cooper, Griffkraft, Jugend bis Senioren, CMJ, SJFT, Judogi) | teilweise | Risikofälle doppelt gelesen; Rest offen ([WISSENSCHAFT.md](WISSENSCHAFT.md) §6) | nein |
| E5 | Priorität 2 (elf Bereiche) | teilweise | Erstlesung 643 Einträge; Zweitlesung unvollständig | nein |
| E6 | Acht Sportprofile, Batterien, Endpunkte trennen | offen | – | nein |
| E7 | Fünf Wurfregeln (Judo, Ringen) | teilweise | Grenzen bestätigt; Abschluss je Regel im Code offen | nein |
| E8 | Vorher/Nachher nach Geschlecht, Alter, Sport, Belegqualität | offen | – | nein |
| E9 | Quellenmatrix mit Prüfergebnis | offen | Altinventar nicht mit Zweitlesung abgeglichen | nein |
| W-T | Tactical nach Organisation, nur öffentlich | offen | Entscheidung N2; keine Erhebung begonnen; `bundeswehr.de` gesperrt | nein |
| W-M | Monatlicher Wissenschaftslauf | teilweise | lokal eingerichtet und getestet (Probelauf, [WISSENSCHAFT.md](WISSENSCHAFT.md) §5); in der Cloud neu einzurichten; Push-Zustellung nicht belegt | nein |
| W-R | Nutzungsanfragen Agostinho/Kaminsky | blockiert | Versand nur mit Freigabe des Nutzers | nein |

## 3. Bedienung (Auftrag F)

| ID | Anforderung | Status | Nachweis / Lücke | Abnahme |
|---|---|---|---|---|
| F1 | Einstieg, Rollen, Login-Rückweg, Zeit/Material | teilweise | integriert (nur Chromium geprüft); Rolle «beides» nur lokal, Einwilligungstext offen | nein |
| F2 | Navigation Übersicht/Messen/Leistungsprofil/Entwickeln, Sportsuche | teilweise | W3-N integriert, Suche integriert; Doku nachführen (`docs/produktdoktrin.md` §6) | nein |
| F3 | Testvorbereitung (Zweck, Material, Dauer, Abbruch, Einordnung) | teilweise | W3-V integriert; Kamera nur bei belegter Eignung: offen | nein |
| F4 | Ergebnis in Alltagssprache, 4:45 min/km, Eigenvergleich | teilweise | W3-E integriert; Textgegenlesung und Nachlauf offen | nein |
| F5 | Reiner Diagnostikpfad mit Wiederholung und Bericht | teilweise | W3-D integriert (`planRetest`); Wiederholungskarte (selbst geplanter Retest) offen | nein |
| F6 | Coach: Kennung, Namen, Testtag, Korrektur, Teams 1 bis 250, Verein/Multisport | teilweise | Coach integriert; Mehrfachaufnahme, Import mit Zielathlet offen | nein |
| F7 | Trainingsdaten: 100/101/300 Wiederholungen, Dauer, Timer | teilweise | F7 integriert, Prüfungen je Modus `bf4d863f`; Uhr/Puls im Player überstehen kein Neuladen (offen) | nein |
| F0 | Marke 17B, Designsystem, Produktvorschauen | teilweise | Originale und Design-Zweig integriert (`1526434f`); Vorschauabgleich offen | nein |

## 4. Abgleich und Datenintegrität (Entscheidungen N5, N8, N9)

| ID | Anforderung | Status | Nachweis / Lücke | Abnahme |
|---|---|---|---|---|
| S1 | Datenverlustfälle beim Abgleich beheben | teilweise | 3 Fälle behoben (`3fdb4036`); unabhängige Prüfung: **11 rote Gegenfälle** ([docs/audit/abnahme_p0.md](docs/audit/abnahme_p0.md)) | nein |
| S2 | Konflikte beide Versionen erhalten, Gegenüberstellung, drei Optionen | offen | Sync-Umbau lokal begonnen, nicht integriert | nein |
| S3 | Wiederherstellung mit Vorschau und Auto-Sicherung | offen | – | nein |
| S4 | Realprüfung mit echtem lokalem Supabase-Stack | blockiert (Cloud: Container-Daemon?) | lokal: RLS 59/60, Abgleich 6 von 16 Szenarien grün ([docs/audit/supabase-lokal.md](docs/audit/supabase-lokal.md)) | nein |
| S5 | Neue Konten ohne `profiles`-Zeile; Anmelde-Schleife bei Uhr 3 Tage vor | offen | neu gefunden, Ursache in Migrationen/Auth-Pfad zu prüfen | nein |
| S6 | Rollen- und Teamtrennung, RLS | teilweise | RLS 59 von 60 grün lokal; Rechteprüfung der Rollen nicht abgeschlossen | nein |

## 5. Querschnitt (Auftrag G)

| ID | Anforderung | Status | Nachweis / Lücke | Abnahme |
|---|---|---|---|---|
| G1 | Typ, Lint, Build, Sprachprüfung | erledigt (zuletzt grün) | `npm run lint`, `check:refbase`, `checkLocale`; in der Cloud erneut ausführen | nein |
| G2 | Volle Suite Chromium; Plan off/on/preview | teilweise | 3438 grün / 4 rot / 15 aus (auf `1526434f`); Lauf auf `bf4d863f` ohne Ergebnis | nein |
| G3 | Firefox, WebKit | ungeprüft | – | nein |
| G4 | Breiten 320 bis 1920, Tastatur, 200 % Zoom, axe, Lighthouse | ungeprüft | a11y-Teil in nicht integriertem Zweig | nein |
| G5 | Offline-Kaltstart, Wiederanmeldung, Netzabbruch, zwölf Wochen Verlauf | teilweise | Offline-Fixes integriert; zwölf Wochen und Zwei-Client-Szenarien offen | nein |
| G6 | Sicherheit, Datenschutz, Abhängigkeiten (`npm audit` 2 kritisch, 1 hoch) | offen | Audit lokal erstellt, nicht übertragen; Zahlen siehe [MASTERSTATUS.md](MASTERSTATUS.md) | nein |
| G7 | Zwölf KI-Pilotrollen (8 Athleten, 4 Coaches), getrennt vom Aufbau | offen | – | nein |
| G8 | Abschlussbericht (HTML, CSV, ZIP) mit Basis-/Ziel-SHA, Vorher/Nachher, Testzahlen | offen | – | nein |
| G9 | Fertig-Kriterium: keine inversen Bewertungen, falsche Altersgruppen, Datenverluste, doppelte Messungen | offen | hängt an S1 bis S5 und G2 bis G4 | nein |

## 6. Wie Zeilen geändert werden

Eine Zeile wird nur mit Belegpfad (Commit, Prüfdatei, Berichtstelle) umgestellt. «Abnahme: ja» braucht die Prüfung durch eine Instanz,
die den Code nicht selbst geschrieben hat; KI-Prüfungen werden als solche gekennzeichnet, eine menschliche Fachabnahme wird nicht behauptet.
