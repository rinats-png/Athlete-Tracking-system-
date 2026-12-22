# Audit Qualität: Abgleich, Messalter, Protokolle, Speicher, Barrierefreiheit, Performance

Stand: 22.12.2026. Grundlage: `cloud/integration` `51bebd5` **plus nicht committete Arbeit am Abgleich** im
selben Arbeitsbaum (AP-01, während des Audits in Bewegung; Zeilennummern können wandern).
**Keine Playwright-Läufe in diesem Audit.** «Abgedeckt» heisst: es gibt einen Prüffall, nicht: er ist grün.

## 1. Befehle (auf diesem Arbeitsstand ausgeführt)

| Befehl | Ergebnis |
|---|---|
| `npm run lint` | grün |
| `npm run security` | **rot (Exit 1)**, allein wegen `npm audit`: 10 Befunde (2 kritisch `vite`, `cross-spawn`; 1 hoch `react-router`; 7 mittel). Typen, RLS-Regelprüfung, Geheimnissuche grün (`dist` fehlte, nur Quelltext) |
| `npm audit --omit=dev` | 3 Befunde: 1 hoch (`react-router`), 2 mittel (u. a. `i18next`) |
| `npm run check:refbase` | ohne Befund (76 Einträge, 17 Fundstellen, 31 zurückgezogen) |
| `checkLocale` en fr es nl da nb sv | stimmig |
| `vite build` (Ausgabe ausserhalb des Repos) | gebaut |

Die Anhebung von `vite`, `react-router`, `cross-spawn` liegt in `umbau/sp-a11y` (`af5220f`), **nicht integriert**.

## 2. Die elf roten Gegenfälle der Abnahme (G1–G7, G12–G15)

Befunde: [abnahme_p0.md](../audit/abnahme_p0.md). Die ursprünglichen Fälle (`tests/abnahme-p0-sync.spec.ts`) liegen nur
auf `origin/cloud/wip-abnahme-p0`. Alle Stellen unten laufen **nur gegen den nachgestellten Server**
(`tests/syncServer.ts`, kein RLS, keine Sperren, keine Trigger).

| Fall | Inhalt | Prüffall heute | Zusätzlich reine Logik |
|---|---|---|---|
| G1 | gelöscht auf A, danach auf B geändert | `tests/sync-konflikte.spec.ts:38` (beide Antworten) | `tests/sync-merge.spec.ts:53`, `:203` |
| G2 | Löschung noch nicht oben, B ändert später | `sync-konflikte.spec.ts:60` | `sync-merge.spec.ts:53` |
| G3 | derselbe Tag auf zwei Geräten | `sync-konflikte.spec.ts:141` | `sync-merge.spec.ts:195` |
| G4 | ohne Einwilligung bleiben Schlaf/Stress lokal | `sync-konflikte.spec.ts:164` | – |
| G5 | zwei Ergänzungen am selben Eintrag | `sync-konflikte.spec.ts:175` | `sync-merge.spec.ts:186` |
| G6 | Training mit Tagebuch-Einheit gelöscht | `sync-konflikte.spec.ts:83` | – |
| G7 | Athlet gelöscht, auf B danach gemessen | `sync-konflikte.spec.ts:99` (beide), `:129` | `sync-merge.spec.ts:237` |
| G12 | Serverdokument teilweise unlesbar | `sync-konflikte.spec.ts:274` | – |
| G13 | falsch gehende Uhr | `sync-konflikte.spec.ts:217` | `sync-merge.spec.ts:178` |
| G14 | alte Sicherung bringt Gelöschtes zurück | `sync-konflikte.spec.ts:333` | `sync-merge.spec.ts:287` |
| G15 | dieselbe Messung beidseitig geändert | `sync-konflikte.spec.ts:230`, «Beide behalten» `:247`, `:261` | `sync-merge.spec.ts:43` |

Weitere Befunde derselben Abnahme: G8 Konfliktknöpfe (`sync-merge.spec.ts:53`, `:105`, `:112`, `:140`–`:163`), G9 `sync-konflikte.spec.ts:193`,
G10 `:316`, G11 `:358`, laufender Plan wird nicht mehr abgeschlossen (`:287`; `sync-merge.spec.ts:81`, `:91`, `:308`).

## 3. Die 16 Szenarien der Realprüfung

Echter lokaler Stack zuletzt auf `d2f66ec1`, **vor** dem Abgleich-Umbau: 6 von 16 grün, RLS 59/60
([supabase-lokal.md](../audit/supabase-lokal.md)). Seither **kein Lauf gegen eine echte Datenbank**; die Szenarienskripte
sind nicht im Repository. Alles in der Spalte «heute» ist nachgestellt oder reine Logik.

| Nr | Szenario | real (alt) | Prüffall heute | Lücke |
|---|---|---|---|---|
| 01 | unabhängige Messungen gleichzeitig | rot | `sync-merge.spec.ts:34`; `tests/umbau-offline.spec.ts:291`, `:304` | kein Gerätefall «zwei neue Messungen ohne Rückfrage» |
| 02 | gleicher Messwert konkurrierend | rot | `sync-konflikte.spec.ts:230`, `:247` | – |
| 03 | nur anderswo geändert | grün | `umbau-offline.spec.ts:253` | – |
| 04 | mehrtägig offline | rot | `sync-konflikte.spec.ts:408`; `umbau-offline.spec.ts:361`; Uhr `tests/autoSync.spec.ts:184` | mehrere Tage nicht simuliert |
| 05 | Abbruch beim Schreiben | grün | `sync-konflikte.spec.ts:432`; `umbau-offline.spec.ts:342`; `tests/r11-integritaet.spec.ts:557` | – |
| 06 | fünffache Wiederholung | grün | `sync-konflikte.spec.ts:425` | – |
| 07 | Löschung, B offline unverändert | grün | `sync-merge.spec.ts:203`; `umbau-offline.spec.ts:15`; `sync-konflikte.spec.ts:129` | – |
| 08 | Löschung, B offline mit neuer Messung | rot | `sync-merge.spec.ts:68` (nur Logik); Training `sync-konflikte.spec.ts:60` | **kein Gerätefall für eine gelöschte Messung** |
| 09 | alte Sicherung zurückspielen | rot | `sync-konflikte.spec.ts:316`–`:406`; `umbau-offline.spec.ts:192`; `sync-merge.spec.ts:265`–`:316` | – |
| 10 | zwei aktive Pläne | rot | `sync-konflikte.spec.ts:287`; `sync-merge.spec.ts:81` | Plan nicht über die Oberfläche angelegt |
| 11 | verstellte Gerätezeiten | rot | `sync-konflikte.spec.ts:217`; `sync-merge.spec.ts:178`; `autoSync.spec.ts:184` | echter Anmeldedienst offen |
| 12 | gleicher Tagebucheintrag | rot | `sync-konflikte.spec.ts:141`; `sync-merge.spec.ts:105` | – |
| 13 | Benutzerwechsel | grün | `autoSync.spec.ts:129` | – |
| 14 | widerrufene Sitzung | rot | `autoSync.spec.ts:209` (**nicht committet**) | schon einmal nachgestellt grün, echt rot: nur real beweisbar |
| 15 | aus Team entfernt, Messung ungesendet | rot | `sync-konflikte.spec.ts:470` (**nicht committet**) | real offen |
| 16 | zwei Konten parallel | grün | **keiner** (nachgestellter Server kennt ein Konto); nur SQL-Textprüfung `tests/upgrade.spec.ts:161` | RLS nur real prüfbar |

**Nur real prüfbar und auf aktuellem Stand ungeprüft:** RLS, Migration `20261222100000_sync_revisions.sql` mit der
neuen App, `20261222110000_new_user_identity.sql` (nicht committet; `profiles`/`athletes`-Zeilen), Widerruf und
Auffrischung beim echten Dienst, Kontentrennung. Weiter offen laut `docs/offen.md`: `health_entries` gleicht nach
Gerätezeit ab; Migration muss vor der App eingespielt werden.

## 4. Messalter und Protokollkorrekturen

| Punkt | Prüffall | Rest |
|---|---|---|
| Alter am Messdatum (Regel, CSV, Vorschau, Bericht) | `tests/umbau-alter.spec.ts:25`–`:114`; `ReportScreen.tsx:126` | – |
| Datenqualität mit nachgetragenem Geburtsdatum | `tests/umbau-maengel.spec.ts:340` | – |
| Community-Gruppe nimmt gespeichertes Alter | – | `src/domain/communityCohort.ts:101`–`103` (ohne Alter: kein Vergleich) |
| Korrigiertes Geburtsdatum rechnet VO2max nicht neu | – | `AppDataProvider.tsx:1472`–`1481`: Absicht laut Kommentar; Entscheidung: Ansicht oder ausdrückliche Neuberechnung |
| Tagesgrenze über Zeitzonen | – | `src/domain/age.ts:29`–`31` nimmt die Zeitzone des Lesenden |
| SWFT 130 s / SJFT 95 s, Serie und Pause | `umbau-maengel.spec.ts:295`, `:307` | – |
| SWFT ein Partner | `umbau-maengel.spec.ts:324` (Texte) | – |
| Bild Anzuggriff | `umbau-maengel.spec.ts:335` | prüft nur gleiche Bilddatei wie `judogi_chin_up_hold`, nicht den Bildinhalt; fachliche Gleichsetzung offen |
| Kennzeichnung alter Werte | `umbau-maengel.spec.ts:354` (10 Routen); `tests/umbau-altprotokoll.spec.ts:45`–`:71` | Kalender, Batterie, Stationen und CSV nicht in der Routenliste |
| Gesperrte Fremdvergleiche (31) | `tests/umbau-sperren.spec.ts:36`–`:147`; `check:refbase` | Zahlen in Durchführungs-/Bewertungstexten weiter ungelesen, z. B. `testProcedureLibrary.ts:307`, `:422`, `:442`, `:457`, `:507`, `:1016` |
| Quellenstufen bei SJFT/SWFT/Judogi | – | an den damals genannten Stellen (`:119`, `:136`, `:187`) stehen heute keine Stufenzahlen; `docs/offen.md` führt den Punkt noch: nachprüfen und nachführen |

## 5. Speicherwachstum der Videoanalyse

Messwerte aus `docs/r12/performance.md` (§4, §12.2; 20.12.), hier **nicht neu gemessen**.

- `tests/r12PerformanceLecks.spec.ts:177` ff., `tests/r12KameraLecks.spec.ts:215` ff., `tests/r12Belastung.spec.ts:517` ff. (20 Zyklen, Leckregel `tests/belastungTrend.ts`).
- Videoanalyse: +13,5 KB JS-Objekte je Analyse (Tabellen der Erkennungsbibliothek, rund 24 Byte je Bild); Leckregel schlägt nicht an, Steigung liegt über der Schwelle.
- GPU-Ausfall: +2,6 MB Prozessspeicher je Ausfall. Erkennung wird beim Verlassen nicht geschlossen (V3); Renderer 860–1040 MB nach Videomodell. Hantelweg hält nach Verlassen begrenzt 1 Video und 1 Bild.
- Auf `1526434f` meldet `MASTERSTATUS.md` einen **roten Leck-Trend-Fall der Videoanalyse, nicht gegen die Basis verglichen**: weiter offen.
- Telefonmessung fehlt.

## 6. Barrierefreiheit

- Vorhanden: Tastatur und Namen auf 6 Routen (`tests/a11y.spec.ts`), Struktur (`a11yStruktur.spec.ts`), Kontraste an Tokens hell/dunkel (`contrast.spec.ts`), Trefferflächen (`touch-targets.spec.ts`), Überlauf am Telefonprofil (`horizontal-overflow.spec.ts`).
- axe nur auf den drei Bewegungsbildschirmen (`r12PerformanceA11y.spec.ts:72`–`:92`, ohne Farbkontrast).
- **Fehlt:** axe über alle Routen, 200 % Zoom, 320–1920 px durchgängig, Lighthouse (nicht eingerichtet), Firefox/WebKit, Bildschirmleser am Gerät.
- **Nicht integriert:** `umbau/sp-a11y` (7 Commits vor HEAD, Spitze `6d301e8`): 320-px-Überlauf, Fokus in Blättern, benannte Fortschrittsbalken, CSV-Formelschutz, `tests/a11y-reflow.spec.ts`, `sheet-fokus.spec.ts`, `csv-felder.spec.ts`. Berührt `sync.ts`/`syncState.ts`: erst nach AP-01.

## 7. Performance

- Hauptpaket heute **1 486 615 Byte = 1452 KB von 1500 KB** Grenze (`tests/loading.spec.ts:189`), gzip 421 kB; CSS 137 kB; Vorabspeicher 458 Einträge, 12,3 MB. Gegenüber R12 (1265 KB) **+187 KB, noch 48 KB Luft**. Gemessen mit nicht committeter Arbeit.
- Fachlogik bei grossen Beständen: `tests/r11Performance.spec.ts:46` ff.; Bewegungsanalyse nicht im Startpaket: `r12Performance.spec.ts:96` ff.
- Nicht neu gemessen: Startzeit (R12-Stand), Telefon, Lighthouse, 250er-Gruppen über die Oberfläche.

## 8. Nächste Schritte

1. AP-01 committen, dann `sync-konflikte`, `autoSync`, `sync-merge`, `r11-integritaet` auf diesem Commit laufen lassen.
2. Realprüfung der 16 Szenarien und RLS; vorher Gerätefälle für 01, 08 und 16 ergänzen.
3. `sp-a11y` integrieren (hebt auch die kritischen/hohen `npm audit`-Befunde an; danach nachmessen).
4. Hauptpaket verschlanken oder Grenze entscheiden, bevor weitere Funktionen dazukommen.
5. Leck-Trend-Fall gegen die Basis vergleichen.
