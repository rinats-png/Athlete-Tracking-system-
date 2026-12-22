# Anforderungsabgleich Sprintauftrag (§5, §9, §10, §12, §13, §14, §16, §20)

Stand: 22.12.2026. Grundlage: [02-SPRINTAUFTRAG.md](../masterauftraege/02-SPRINTAUFTRAG.md), Code auf `cloud/integration`
(HEAD `51bebd5`) **einschliesslich laufender, noch nicht committeter Änderungen anderer Bearbeiter** am Abgleich
(Zeilennummern können sich dadurch verschieben). **Nichts ist abgenommen.**

## Statuswerte

| Status | Bedeutung hier |
|---|---|
| offen | nicht gebaut oder kein Nachweis einer Umsetzung |
| teilweise | ein Teil ist gebaut; die genannte Lücke bleibt |
| implementiert | im Code belegt, kein eigener Prüffall gefunden |
| getestet | eigener Prüffall im Repository. **Vorhanden heisst nicht «in diesem Abgleich grün gelaufen»** (siehe unten) |

In diesem Abgleich ausgeführt: `check:refbase` (76 Einträge, ohne Befund), `checkLocale` für en, fr, es, nl, da, sv, nb
(stimmig), Fachlogik aus `referenceBase`, `referenceLicense`, `change`, `sync-merge`, `vorzeichen`
(53 grün; 2 Seitenfälle in `change.spec.ts` liefen ohne Server nicht). **Keine** Browserläufe, kein Bau, kein Lint.

## 1. Arbeitspakete nach Priorität

P0 = Datenverlust, falsche Einordnung, Abnahmeblocker. P1 = verlangte Kernfunktion fehlt. P2 = Vollständigkeit und Qualität. P3 = Nachlauf.

| AP | Prio | Paket | Betroffene Dateien | Abnahmekriterium |
|---|---|---|---|---|
| AP-01 | P0 | Abgleich-Rest abschliessen (**in Arbeit, nicht committet**): ungesendete Messungen beim Verlassen eines Teams, Hinweis bei widerrufener Sitzung, Anmeldeschleife bei vorgehender Uhr, fehlende `profiles`/`athletes`-Zeilen | `src/lib/supabase/{sync,session,auth,client}.ts`, `src/domain/{unsent,restore}.ts`, `src/lib/store/unsent.ts`, `supabase/migrations/20261222110000_new_user_identity.sql` | committet; `npm run lint`, `npm run security`; `sync-konflikte`, `autoSync`, `sync-merge`, `r11-integritaet` grün auf demselben Commit; je Befund ein Fall, der vorher rot war |
| AP-02 | P0 | Realprüfung Abgleich: lokaler Supabase-Stack, 16 Szenarien und RLS auf aktuellem Stand. Ein Container-Daemon antwortet in dieser Umgebung (29.10.1); Supabase-CLI fehlt, Abruf der Abbilder ungeprüft | neu `tests/real/` (ohne Schlüssel im Repo), `supabase/migrations/`, [supabase-lokal.md](../audit/supabase-lokal.md) | 16/16 nach Entscheidung N8 (Gerätestände **und** DB-Zeilen nachgesehen), RLS vollständig grün; sonst als «extern blockiert» mit Grund geführt |
| AP-03 | P0 | Abgleich-Restrisiken prüfen: Antwortgrenze 1000 Zeilen, übergebene/importierte Athleten, alte Serverdokumente ohne Migration, verschlüsselte Gesundheitseinträge (Gerätezeit) | `src/lib/supabase/{series,sync,healthSync}.ts`, `src/lib/store/handover.ts` | je Punkt Fall mit > 1000 Zeilen / Import / Altdokument / zwei Geräten; kein Datensatz geht verloren. Schemaänderung nur mit Migration und Version +1 |
| AP-04 | P0 | Alter am Messdatum restlos: Vergleichsgruppe der Community nutzt gespeichertes Alter; nachgetragene/korrigierte Geburtsangabe rechnet altersabhängige Kennzahlen (VO2max) nicht neu; Tagesgrenze über Zeitzonen. Gespeicherte Werte nie still umschreiben (Ansicht oder ausdrückliche Neuberechnung) | `src/domain/{communityCohort,age}.ts`, `src/lib/store/AppDataProvider.tsx` | Fälle: Nachtrag, Korrektur, Berlin/Auckland; alle Ansichten nennen dasselbe Alter; Alt-Ergebnis bleibt erhalten |
| AP-05 | P0 | `umbau/sp-a11y` (6 Commits, Merge-Spitze `6d301e8`) integrieren: 320-px-Überlauf, Fokus in Blättern, CSV-Formelschutz, Zeitreihen nach Schemawechsel. **Erst nach AP-01** (Konflikte in `sync.ts`, `syncState.ts`) | 23 Dateien, u. a. `src/features/{performance,training,search,tests}`, `src/lib/export/csv.ts` | `a11y-reflow`, `sheet-fokus`, `csv-felder`, `autoSync`, `horizontal-overflow` grün |
| AP-06 | P1 | Referenzdatensatz vervollständigen: Felder Protokollversion, Disziplin, Median, Messunsicherheit, Reliabilität, Zeile/Spalte, Untergruppengrösse, Versionshistorie, Prüfstatus mit mehr als einem Wert; Kategorien R0–R6 und T | `src/data/referenceBase/{schema,check}.ts`, `scripts/buildReferenceBase.mjs`, `wissenschaft/REFERENZSCHEMA.json` | jedes Feld Pflicht (`null` = unbekannt); jeder Eintrag trägt Kategorien; `check:refbase` bricht bei Fehlen ab |
| AP-07 | P1 | Altbestand ausserhalb der Basis prüfen: aktive Einträge in `references.ts`/`referencesExtended.ts` ohne doppelte Lesung überführen oder deaktivieren; Retraktionsprüfung auf die Basis anwenden | `src/data/{references,referencesExtended,referencesWithdrawn}.ts` | jede aktive Norm hat zwei getrennte Lesungen (KI gekennzeichnet) und Retraktionsstand mit Datum; sonst gesperrt |
| AP-08 | P1 | Bewertungsengine: Leistungsniveau, Position/Gewichtsklasse, Messverfahren als Auswahlmerkmale; kein Vergleich, wenn die Quelle ein Merkmal verlangt, das fehlt | `src/domain/{referenceSelection,protocolMatch}.ts`, `src/data/referenceModel.ts`, `src/lib/store/schema.ts` (Niveau fehlt) | Fälle je Merkmal: passend → Vergleich, unbekannt/abweichend → benannter Grund, nie Rückfall |
| AP-09 | P1 | Reproduzierbare historische Bewertung: Stempel enthält nur Regel-ID und Stand; alte Fassungen werden nicht aufbewahrt | `src/domain/referenceSelection.ts`, `src/lib/store/schema.ts`, `src/data/referenceBase/` | nach Änderung oder Rückzug einer Regel ist die damalige Einordnung (Perzentil, Gruppe, Stand) unverändert anzeigbar |
| AP-10 | P1 | Coach: sichtbare Schaltfläche «Athlet hinzufügen» auf `/trainer`; Tipp auf den Namen öffnet das Profil (heute nur Umschalten) | `src/features/coach/{CoachScreen,CoachDashboard}.tsx`, `src/i18n/*` | Anlage in ≤ 2 Tipps von `/trainer`; Namenstipp landet im Profil; 320 px; 8 Sprachen |
| AP-11 | P1 | Rolle «beides» serverseitig, getrennte Bereiche, Wechsel jederzeit (heute nur lokales Feld `tests`; Server kennt `athlete`/`coach`) | neue Migration mit RLS, `src/lib/supabase/auth.ts`, `src/features/auth/`, `OnboardingFlow.tsx`, `src/lib/store/schema.ts` | zweites Gerät erhält die Rolle; Eigenprofil nie in Teamzahlen; keine automatische Freigabe (RLS-Fall). Nur lokal, Einwilligungstext: Entscheidung des Nutzers |
| AP-12 | P1 | Vereine und gemischte Trainergruppen: Gruppen (1–250) mit Sportart, Filter in Testtag, Gruppentest, Bericht (es gibt nur ein Team ohne Untergruppen) | `src/lib/store/schema.ts`, `src/features/coach/*`, Teams-Migration | Migration + Version +1; Gruppen mit 1 und 250; Trainer mit zwei Sportarten; Bericht je Gruppe |
| AP-13 | P1 | Tactical: öffentlich dokumentierte Anforderungen je Organisation als eigene Kategorie T (Land, Version, Gültigkeit, Protokoll, Zielgruppe), getrennt von Normen. Recherche zuerst; `bundeswehr.de` nicht automatisiert abrufen | neu `src/data/requirements/`, `src/domain/`, `src/features/diagnostics/` | jeder Eintrag mit Quelle und Gültigkeit; Anzeige nie als Perzentil; abgelaufene Fassung gekennzeichnet; ohne Quelle kein Eintrag |
| AP-14 | P1 | Leistungsprofil beantwortet Alters-, Geschlechts-, Sport- und Niveaufrage sichtbar getrennt, mit Begründung, wo nichts vorliegt (abhängig von AP-06 bis AP-08 und der Wissenschaft) | `src/features/performance/PerformanceScreen.tsx`, `src/domain/performanceView.ts`, `ResultScreen.tsx` | je Frage Wert mit Gruppe **oder** Grund; keine Gruppenmischung |
| AP-15 | P2 | Browser und Breiten: Firefox, WebKit (nicht installiert); 320–1920 px hoch/quer über alle Routen; 200 % Zoom | `playwright.config.ts`, neu `tests/breiten.spec.ts` | Läufe protokolliert (grün/rot/ausgelassen); sonst je Browser «extern blockiert» |
| AP-16 | P2 | axe über alle Routen hell/dunkel, Tastatur und Fokus, Lighthouse, Speicher der Videoanalyse (ein Leck-Trend-Fall war laut MASTERSTATUS rot) | `tests/r12PerformanceA11y.spec.ts`, `tests/r12PerformanceLecks.spec.ts`, `src/features/motion/` | 0 schwere axe-Befunde; Lighthouse-Werte abgelegt; Leckfälle grün gegen die Basis verglichen |
| AP-17 | P2 | Volle Suite Chromium auf aktuellem Stand, Plan `off`/`on`/`preview` (letztes bekanntes Ergebnis: ältere Spitze) | `tests/` | Zahlen grün/rot/ausgelassen mit Commit; jeder Rotfall erklärt |
| AP-18 | P2 | Zwölf Wochen Nutzung und 250er-Gruppen durchgängig (Oberfläche, nicht nur Speicherformat); Offline-Kaltstart, Wiederanmeldung | `tests/r11-langzeit.spec.ts`, neu `tests/langzeit-ui.spec.ts` | simulierte 12 Wochen ohne Verlust; 250er-Testtag bedienbar, Zeiten gemessen |
| AP-19 | P2 | Gezielte KI-Pilotrollen zu bekannten Bedienproblemen; 120-Persona-Kampagne nur vorbereiten | neu `docs/sprint/pilot/` (Drehbücher) | Befunde mit Route und Schweregrad; Kampagne startbereit, nicht gestartet |
| AP-20 | P2 | Marke 17B und Gestaltung: Gleichheit der Originale mit `c99a8fb` belegen; alle Ansichten hell/dunkel durchsehen. Produktvorschauen: extern blockiert (nicht im Repository) | `src/assets/brand/`, `public/*.png`, `src/styles/theme.css` | Prüfsummenvergleich; Aufnahmen je Route hell/dunkel mit Befundliste |
| AP-21 | P2 | Sportsuche in allen 8 Sprachen: Zweitnamen nur an rund 10 Disziplinen; Synonyme je Sprache ergänzen | `src/data/sportProfiles*.ts`, `src/domain/search.ts`, `src/i18n/content/*.json` | je Sprache Trefferliste (Synonym, Oberbegriff, Disziplin, Schreibvariante) als Prüffall |
| AP-22 | P2 | Berichte: erste Berichtsdatei ablegen; Inhaltscheckliste §20 je Bericht; Zustellung der Benachrichtigung bestätigen lassen | `docs/sprint/berichte/` | Datei je Termin mit allen Punkten aus §20; Nutzer bestätigt den Empfang |
| AP-23 | P3 | Doku nachführen (ABNAHMEMATRIX, MASTERSTATUS, `docs/offen.md`: Tactical-Ausschluss; `docs/produktdoktrin.md` §6 Reiternamen) | die genannten Dateien | Stände stimmen mit diesem Abgleich überein; `npm run security` unberührt |

## 2. Anforderungen

### §5 Produktidentität

| ID | Anforderung | Status | Beleg | AP |
|---|---|---|---|---|
| P5-01 | Wie leistungsfähig bin ich? | teilweise | Werte und Profil: `src/lib/scoring.ts:118`; Fremdvergleich nur, wo eine freigegebene Referenz vorliegt (Basis: Griffkraft, SJFT; SWFT gesperrt) | AP-07, AP-14 |
| P5-02 | Persönliche Entwicklung | getestet | `tests/umbau-w3-diagnostikpfad.spec.ts:66`, `tests/umbau-d5.spec.ts` | – |
| P5-03 | Vergleich Altersgruppe | teilweise | `src/domain/referenceSelection.ts:222`, `tests/umbau-alter.spec.ts`; Abdeckung klein | AP-04, AP-14 |
| P5-04 | Vergleich nach Geschlecht gemäss Quelle | teilweise | `referenceSelection.ts:222`; Abdeckung klein | AP-14 |
| P5-05 | Vergleich in der Sportart | teilweise | `entry.disciplineIds` in `referenceSelection.ts:222`; fast ohne freigegebene Einträge | AP-07, AP-14 |
| P5-06 | Vergleich auf dem Leistungsniveau | offen | Profil hat kein Niveaufeld, Auswahl kennt keines | AP-08 |
| P5-07 | Stärken und Entwicklungsfelder | teilweise | `src/domain/requirementGap.ts:82`, `tests/umbau-d5.spec.ts:78`; ohne Referenz keine Lücke | AP-14 |
| P5-08 | Was kann ich konkret verbessern? | teilweise | Rangfolge `requirementGap.ts`; Trainingsableitung hinter Vorschauschalter (Regel 11) | AP-14 |
| P5-09 | Hat sich die Leistung wirklich verbessert? | getestet | `src/domain/change.ts:90`, `tests/change.spec.ts` | – |
| P5-10 | Diagnostik ohne KYDON-Training vollständig nutzbar | getestet | `tests/umbau-w3-diagnostikpfad.spec.ts:66` | – |

### §9 Referenzdatenbank

| ID | Anforderung | Status | Beleg | AP |
|---|---|---|---|---|
| P9-01 | Versionierte, prüfbare Datenbank | getestet | `src/data/referenceBase/schema.ts:63`, `tests/referenceBase.spec.ts`, `check:refbase` | – |
| P9-02 | Pflichtfelder: ID, Test, Variante/Verfahren, Kennzahl, Einheit, Richtung, Alter, Geschlecht, Sport, Position, Niveau, Land, n, Bedingungen, Mittel/SD/Perzentile, DOI, Tabelle, Nutzung, Prüfstatus | getestet | `schema.ts:63-135` | – |
| P9-03 | Protokollversion, Disziplin, Median, Messunsicherheit, Reliabilität, Zeile/Spalte, Untergruppengrösse, Versionshistorie | getestet | Commit `955c793`; Prüffall `tests/referenzmodell.spec.ts` («Pflichtfelder»); Felder in `src/data/referenceBase/schema.ts` | AP-06 |
| P9-04 | Kategorien R0–R6 und T, parallel | getestet | Commit `955c793`; Prüffall `tests/referenzmodell.spec.ts` («jeder Eintrag trägt Kategorien»); `src/data/referenceBase/kategorien.ts` | AP-06, AP-13 |
| P9-05 | Qualität unabhängig von Breite | implementiert | `qualitaet` A–D, `schema.ts` | – |
| P9-06 | Keine erfundenen Werte, Perzentile, Extrapolationen | getestet | Interpolation nur im belegten Bereich `src/data/references.ts` (`interpolate`), `tests/referenceBase.spec.ts`, `referenceLicense.spec.ts`. `mean_sd`-Modellwerte sind als «≈» gekennzeichnet | AP-07 |
| P9-07 | Zwei unabhängige Lesungen je Tabelle, sonst dritte | teilweise | Basis: `pruefung.status = zweitgelesen_mit_auflage`, Teil nur in Stichproben; Altbestand ohne Zweitlesung | AP-07 |
| P9-08 | KI-Prüfungen korrekt gekennzeichnet | teilweise | Regel in `WISSENSCHAFT.md` §4; kein Feld im Datensatz | AP-06 |
| P9-09 | Korrekturen und Retraktionen | teilweise | `wissenschaft/lauf/kydon_lauf/quellen.py`, `pruefung.py`; kein Stand an den Basiseinträgen | AP-07 |
| P9-10 | Ungeprüftes archivieren und deaktivieren | getestet | 31 Einträge in `src/data/referencesWithdrawn.ts`; Rest offen (`docs/offen.md`) | AP-07 |

### §10 Bewertungsengine

| ID | Anforderung | Status | Beleg | AP |
|---|---|---|---|---|
| P10-01 | Zentrale deterministische Auswahl | getestet | `src/domain/referenceSelection.ts:237`, `tests/umbau-d5.spec.ts:236` | – |
| P10-02 | Alter am Messdatum | getestet | Commit `1f9a914`; Prüffall `tests/messalter.spec.ts` (Nachtrag, Korrektur, Berlin/Auckland) | AP-04 |
| P10-03 | Passendes Testprotokoll | getestet | `src/domain/protocolMatch.ts:67`, `protocolRevision.ts:13`, `tests/umbau-altprotokoll.spec.ts`; Kiosk/Gruppentest speichern keine Protokollversion (`docs/offen.md`) | AP-08 |
| P10-04 | Population, Geschlecht, Sportart, Richtung, Einheit | getestet | `exclusionOf` `referenceSelection.ts:222`, `src/data/metricDirection.ts`, `tests/referenceBase.spec.ts` | – |
| P10-05 | Disziplin, Position, Niveau, Messverfahren | getestet | Commits `7e3329e`, `955c793`; Prüffälle `tests/messverfahren.spec.ts`, `tests/referenzmodell.spec.ts` («Auswahl nur, wenn alle verlangten Merkmale bekannt sind») | AP-08 |
| P10-06 | Verlauf, Bevölkerung, Sport, Organisation getrennt | teilweise | `tests/umbau-d5.spec.ts:50-78`; Organisationsvorgaben gibt es noch nicht | AP-13 |
| P10-07 | Kein Rückfall auf unpassende Normen | getestet | `tests/umbau-maengel.spec.ts:268`, `umbau-d5.spec.ts:258` | – |
| P10-08 | beobachtet / belastbar / nicht sicher | getestet | `change.ts:90` (`within_noise`, `better`/`worse`, `unknown_error`), `tests/change.spec.ts` | – |
| P10-09 | Literaturkennzahlen zu Messunsicherheit/Sensitivität | offen | nur eigene Streuung (`change.ts`); keine ICC/MDC-Daten | AP-06 |
| P10-10 | Historische Bewertungen reproduzierbar | getestet | Commit `955c793`; Prüffall `tests/referenzmodell.spec.ts` («Nachrechnen mit der damaligen Fassung»); Stempel `referenceSelection.ts:355` | AP-09 |

### §12 Produktumbau

| ID | Anforderung | Status | Beleg | AP |
|---|---|---|---|---|
| P12-01 | Navigation Übersicht/Messen/Leistungsprofil/Entwickeln (+ Mehr) | getestet | `src/features/dashboard/BottomNav.tsx:50`, `tests/umbau-w3-nav.spec.ts:72` | – |
| P12-02 | Einfache Registrierung, kurze Einrichtung, Sportart und Ziel | getestet | `OnboardingFlow.tsx:60-62`, `tests/onboarding.spec.ts`, `umbau-athlet-einstieg.spec.ts` | AP-19 |
| P12-03 | Tests finden, Vorbereitung, geführte Durchführung, Timer, Erfassung | getestet | `tests/umbau-w3-vorbereitung.spec.ts`, `procedure.spec.ts`, `timer.spec.ts`, `umbau-maengel.spec.ts:294` | – |
| P12-04 | Verständliche Auswertung, Vergleich, Entwicklung, Wiederholung | getestet | `tests/umbau-w3-ergebnis.spec.ts`, `umbau-w3-diagnostikpfad.spec.ts:66`; Vergleich begrenzt durch Referenzen | AP-14 |
| P12-05 | Trainingsableitung, Programme, freies Training, Sätze/Wdh/Gewicht/Pause | getestet | `tests/umbau-f7.spec.ts`, `umbau-training.spec.ts`, `training*.spec.ts`; Regeln hinter Vorschauschalter | AP-17 |
| P12-06 | Coach: einfache Anlage und sichtbare Schaltfläche | getestet | Commit `09b1410`; Prüffall `tests/coach-mobil.spec.ts` («ohne Athleten: Athlet hinzufügen, ein Tipp führt ins neue Profil») | AP-10 |
| P12-07 | Coach: Profil direkt öffnen | getestet | Commit `09b1410`; Prüffall `tests/coach-mobil.spec.ts` («Tipp auf den Namen öffnet das Profil») | AP-10 |
| P12-08 | Sportart je Athlet | implementiert | `disciplineId` je Athletenprofil, `schema.ts` | – |
| P12-09 | Sportartspezifische Vereinsverwaltung, gemischte Trainergruppen | offen | kein Gruppen-/Vereinsmodell (nur Team, `20260925110000_teams.sql`) | AP-12 |
| P12-10 | 1 bis 250 Athleten | getestet | `src/domain/testDay.ts:24`, `coach.ts:154`, `tests/umbau-coach.spec.ts:48,119` | AP-18 |
| P12-11 | Testtage, Stationen, schnelle Erfassung, Anwesenheit | getestet | `TestDayDetailScreen.tsx`, `KioskScreen.tsx`, `tests/testDay.spec.ts`, `umbau-coach-reste.spec.ts:67,86` | – |
| P12-12 | Einzel- und Gruppenberichte | getestet | `ReportScreen.tsx`, `GroupReportScreen.tsx`, `tests/report.spec.ts`, `trainerGruppe.spec.ts:162,196` | – |
| P12-13 | Rolle «beides» serverseitig, getrennte Bereiche | getestet | Commits `ea81354`, `1b6412c`; Prüffall `tests/rolle-beides.spec.ts` (Serverrolle, zweites Gerät, Bereichswechsel); Migration `supabase/migrations/20261222120000_account_both.sql` | AP-11 |
| P12-14 | Eigenprofil nicht mitzählen | getestet | `tests/umbau-coach.spec.ts:30`, `umbau-d5.spec.ts:287` | – |
| P12-15 | Keine automatische Freigabe persönlicher Daten | getestet | Commit `ea81354`; Prüffall `tests/rolle-beides.spec.ts` («keine automatische Freigabe»); RLS in der Migration | AP-02, AP-11 |
| P12-16 | Sportsuche: Synonyme, Oberbegriffe, Disziplinen, Schreibvarianten, alle Sprachen | getestet | Commit `6b31276`; Prüffall `tests/searchLanguages.spec.ts` (je Sprache aus allen 8); `src/data/searchSynonyms.ts` | AP-21 |

### §13 Design und Marke

| ID | Anforderung | Status | Beleg | AP |
|---|---|---|---|---|
| P13-01 | Originaldateien 17B, keine Nachzeichnung | implementiert | `src/assets/brand/`, `src/components/kydon/BrandMark.tsx`; Gleichheit mit `c99a8fb` hier nicht geprüft | AP-20 |
| P13-02 | Produktvorschauen berücksichtigen | offen (extern blockiert) | nicht im Repository (`CLOUD-START.md` §4) | AP-20 |
| P13-03 | Helle und dunkle Darstellung | getestet | `src/styles/theme.css`, `tests/contrast.spec.ts`, `design-system.spec.ts` | AP-20 |
| P13-04 | Kein dominantes Lila/Pink | implementiert | Akzent grün (`theme.css:59`), Textsuche ohne Treffer | AP-20 |
| P13-05 | Einheitliches Icon-System | implementiert | `lucide-react`; App-Symbole `scripts/appIcons.mjs` | AP-20 |
| P13-06 | Richtung (ruhig, Typografie, Glas, Bilder, Diagramme) und Konsistenz aller Ansichten | teilweise | Design-Stand `640e982`; keine Durchsicht aller Routen belegt | AP-20 |

### §14 Datenintegrität und Synchronisation

Die elf Fälle entsprechen G1–G7 und G12–G15 aus [abnahme_p0.md](../audit/abnahme_p0.md). Belege sind Prüffälle gegen einen
**nachgebildeten** Server; nach Auftrag genügt das **nicht** zur Abnahme (AP-02).

| ID | Fall | Status | Beleg (`tests/sync-konflikte.spec.ts`) | AP |
|---|---|---|---|---|
| P14-G1 | gelöscht gegen geändert | getestet (Mock) | Z. 38 | AP-02 |
| P14-G2 | Löschung noch nicht oben | getestet (Mock) | «G2 …» | AP-02 |
| P14-G3 | gleicher Tag auf zwei Geräten | getestet (Mock) | «G3 …» | AP-02 |
| P14-G4 | lokale Schlaf-/Stressdaten | getestet (Mock) | «G4 …» | AP-02 |
| P14-G5 | zwei Ergänzungen am selben Tag | getestet (Mock) | «G5 …» | AP-02 |
| P14-G6 | Training mit Tagebucheinheit | getestet (Mock) | «G6 …» | AP-02 |
| P14-G7 | Athlet gelöscht gegen gemessen | getestet (Mock) | «G7 …» | AP-02 |
| P14-G12 | unlesbares Serverdokument | getestet (Mock) | «G12 …» | AP-02, AP-03 |
| P14-G13 | falsche Gerätezeit | getestet (Mock) | «G13 …»; `sync-merge.spec.ts:178` | AP-02 |
| P14-G14 | alte Sicherung holt Gelöschtes zurück | getestet (Mock) | «G14 …»; `sync-merge.spec.ts:287` | AP-02 |
| P14-G15 | Konflikt ohne Werte | getestet (Mock) | «G15 …» | AP-02 |
| P14-01 | Beide Versionen, verständliche Entscheidung | getestet (Mock) | «Beide behalten», `ConflictList.tsx` | AP-02 |
| P14-02 | Kein automatischer Planabschluss | getestet (Mock) | «Zwei laufende Pläne», `sync-merge.spec.ts:157` | AP-02 |
| P14-03 | Wiederherstellung: Vorschau, Auswahl, Vorsicherung, rückgängig | getestet (Mock) | G10, G11, G14, Z. 375; `RestoreSheet.tsx` | AP-02 |
| P14-04 | Offline-Warteschlange, Wiederholung | getestet (Mock) | «Warteschlange und Wiederholung» | AP-02 |
| P14-05 | Benutzerwechsel, Besitzertrennung | teilweise | Mock-Fälle und laufende Änderungen; RLS zuletzt 59/60 (älterer Stand) | AP-01, AP-02 |
| P14-06 | Prüfung mit echtem isoliertem Supabase | offen | zuletzt 6/16 auf `d2f66ec1`, seither nicht wiederholt | AP-02 |
| P14-07 | Falscher Hinweis «Alter fehlt» | getestet | `src/domain/dataQuality.ts:60`, `tests/umbau-maengel.spec.ts:340` | – |
| P14-08 | Pausenuhren SWFT/SJFT | getestet | `tests/umbau-maengel.spec.ts:294-307` | – |
| P14-09 | Kennzeichnung historischer Werte | getestet | `OutdatedMark.tsx`, `tests/umbau-maengel.spec.ts:354` | – |
| P14-10 | Messalter auf allen Seiten | teilweise | `ReportScreen.tsx:126`; Rest siehe AP-04 | AP-04 |
| P14-11 | Speicherwachstum Videoanalyse | teilweise | `tests/r12PerformanceLecks.spec.ts`, `r12KameraLecks.spec.ts`; ein Trendfall zuletzt rot gemeldet | AP-16 |
| P14-12 | Mobile Überläufe | getestet | Commit `853efc6`; Prüffall `tests/a11y-reflow.spec.ts` (320 px, Athleten- und Trainerseiten) | AP-05 |
| P14-13 | Fokusverlust | getestet | Commit `1301554`; Prüffall `tests/sheet-fokus.spec.ts` (Tab im Blatt, Escape gibt Fokus zurück) | AP-05 |
| P14-14 | Ausstehende Trainingsfehler | getestet | `tests/umbau-f7.spec.ts:88,138`, `umbau-training.spec.ts`, `umbau-coach-reste.spec.ts:172` | AP-17 |

### §16 Qualitätssicherung

| ID | Anforderung | Status | Beleg | AP |
|---|---|---|---|---|
| P16-01 | Abnahme je Paket mit Kennung, Nachweisen, unabhängiger Prüfung | teilweise | Paketliste hier; `ABNAHMEMATRIX.md` noch ohne Verantwortliche und teils überholt | AP-23 |
| P16-02 | Chromium | teilweise | zuletzt 3438 grün / 4 rot / 15 aus auf `1526434f` (MASTERSTATUS), nicht auf HEAD | AP-17 |
| P16-03 | Firefox, WebKit | offen | keine Projekte in `playwright.config.ts`, nicht installiert | AP-15 |
| P16-04 | 11 Breiten, hoch und quer | teilweise | Projekte phone/quer/tablet/desktop; `umbau-w3-nav.spec.ts:179` (320–1280) | AP-15 |
| P16-05 | Tastatur, Fokus, Zoom | teilweise | `tests/a11y.spec.ts`, `a11yStruktur.spec.ts`; Zoom ohne Fall | AP-05, AP-15 |
| P16-06 | Kontrast, Touch-Ziele | getestet | `tests/contrast.spec.ts`, `touch-targets.spec.ts` | AP-17 |
| P16-07 | axe-core, Lighthouse | teilweise | axe nur `r12PerformanceA11y.spec.ts`; Lighthouse fehlt | AP-16 |
| P16-08 | Performance, Speicher | teilweise | `r11Performance.spec.ts`, `r12Performance*.spec.ts`, nicht erneut gelaufen | AP-16 |
| P16-09 | Sprachen | getestet | `checkLocale` 7/7 stimmig (hier gelaufen), `tests/i18n.spec.ts`; fachliche Gegenlesung offen | AP-19 |
| P16-10 | Offline, Synchronisation, Wiederanmeldung | teilweise | `tests/umbau-offline.spec.ts`, `netz-messbetrieb.spec.ts`; Kaltstart/Wiederanmeldung nicht belegt | AP-02, AP-18 |
| P16-11 | Zwölf Wochen simulierte Nutzung | teilweise | `tests/r11-langzeit.spec.ts` (Fachlogik, 6/12 Monate) | AP-18 |
| P16-12 | Trainergruppen bis 250 | getestet | `tests/umbau-coach.spec.ts:119` | AP-18 |
| P16-13 | KI-Pilotpersonen; 120er-Kampagne vorbereiten | offen | kein Drehbuch im Repository | AP-19 |

### §20 Statusberichte

| ID | Anforderung | Status | Beleg | AP |
|---|---|---|---|---|
| P20-01 | 07:00, 13:00, 19:00 täglich | implementiert | Cloud-Zeitplan aktiv (06:52/12:52/18:52 Europe/Berlin), Anleitung `docs/sprint/BERICHT-ANLEITUNG.md`; noch kein Lauf belegt | AP-22 |
| P20-02 | Sondertermine 14:01 und 16:00 | implementiert | zwei einmalige Zeitpläne aktiv | AP-22 |
| P20-03 | Pflichtinhalt und vier Prognosen mit Datum | offen | noch keine Berichtsdatei | AP-22 |
| P20-04 | Chronologisch und bereinigt speichern | offen | `docs/sprint/berichte/` leer | AP-22 |
| P20-05 | Smartphone-Benachrichtigung | offen | Zustellung nicht belegt | AP-22 |
| P20-06 | Keine Arbeitsunterbrechung | implementiert | Vorgabe im Zeitplan-Auftrag | – |
