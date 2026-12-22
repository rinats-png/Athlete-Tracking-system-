> Lokaler Prüfbericht vom 22.12.2026, bereinigt (Pfade, Modellbezeichnungen). Belege sind Quelltextstellen im Produktcode; Befunde ohne Nachweis sind als solche gekennzeichnet.

# Unabhängige Abnahme P0 (umbau/integration d2f66ec1)

Belegart: **App** = im Browserlauf gesehen (Server gefälscht), **Logik** = Funktion direkt aufgerufen, **Code** = nur gelesen.
Pfade relativ zu `umbau/wt/abnahme-p0`. Es wurde nichts repariert.

| Punkt | Urteil |
|---|---|
| 1 Datenverlust/Abgleich | **keine Abnahme** (Entscheidung 22.12.), nur Befunde |
| 2 Einordnung mit Alter zum Messdatum | **bestanden** |
| 2a Datenqualität ohne gespeichertes Alter | **nicht bestanden** |
| 3 Protokolltexte SJFT/SWFT-Pause/Anzuggriff, Richtungen, Trennung alt/neu | **bestanden** |
| 3a Uhr, SWFT-Partnerangabe, Bild Anzuggriff, Quellenstufen im Text | **nicht bestanden** |
| 3b Kennzeichnung alter Werte an allen Stellen | **nicht bestanden** |

Läufe: ausgewählte vorhandene Prüffälle (offline, alter, altprotokoll, protokoll, w3-vorbereitung, sync, autoSync) 83 grün. Diese Prüffälle decken die roten Fälle unten nicht ab.
Eigene Fälle: `tests/abnahme-p0-sync.spec.ts` (G1–G15) und `tests/abnahme-p0-logik.spec.ts`, beide nicht committet. Letztere gibt überwiegend Beobachtungen aus; „grün“ heisst dort nicht „bestanden“.
Nicht gelaufen: volle Suite, tsc.

## 1 Abgleich: Befunde, keine Abnahme

Verlust oder falscher Stand (App, Mock):
- **G1** Training auf A gelöscht, danach auf B geändert: Änderung still weg. `src/lib/supabase/series.ts:175-182`
- **G2** Auf A gelöscht (noch nicht hochgeladen), B ändert später und lädt hoch: A löscht die neuere Fassung überall. `src/lib/supabase/sync.ts:551-564` (kein Zeitvergleich)
- **G3** Gleicher Tag auf zwei Geräten neu angelegt: zwei Einträge; die nächste Eingabe auf A löscht den von B samt Einheit und Notiz überall. `src/lib/store/AppDataProvider.tsx:918-948`
- **G4** Ohne Einwilligung bleiben Schlaf/Stress nur auf A. Ändert B denselben Eintrag, werden sie auf A gelöscht; sie waren nie auf dem Server. `series.ts:191-197`
- **G5** Zwei Ergänzungen am selben Tageseintrag: Gewicht verloren. Der Kommentar `sync.ts:35-39` verspricht das Gegenteil.
- **G6** Training mit Tagebuch-Einheit gelöscht: Einheit bleibt auf B und Server, Belastung falsch. `AppDataProvider.tsx:1249-1263` (kein neues `updatedAt`)
- **G7** Athlet auf A gelöscht, auf B danach gemessen: Athlet und Messung ohne Hinweis weg. `src/lib/supabase/deletions.ts` (dort so gewollt)
- **G12** Serverdokument teilweise unlesbar: neues Gerät zeigt leeren Bestand und meldet Erfolg. `sync.ts:156-168`
- **G13** Uhr von B geht 1 h nach: spätere Änderung verliert still (Gerätezeit entscheidet).
- **G14** Alte Sicherung zurückspielen: gelöschtes Training kommt ohne Vorschau auf B und Server zurück. `AppDataProvider.tsx:1671-1683`, `src/features/profile/ProfileScreen.tsx:73-86`
- **G15** Dieselbe Messung beidseitig geändert: Konflikt gemeldet, Werte nicht gezeigt, nach der Wahl ist die andere Fassung weg. `src/features/profile/SyncPanel.tsx:148-173`

Konfliktknöpfe (**G8**, Logik, `src/domain/documentMerge.ts:86-127`): Je nach Gewinner kommt ein gelöschtes Ergebnis zurück; Einwilligungsnachweis der anderen Seite geht verloren; von zwei Gewichten am selben Tag wird eines still verworfen.

Ohne Verlust (App, Mock): **G9** beide Knöpfe behalten ergänzte Messungen und Trainings beider Geräte; **G10** Zurückspielen, während B weiterarbeitet; **G11** Zurückspielen und sofort löschen.

Weitere Abweichungen von der Entscheidung (Code):
- Laufender Plan der unterlegenen Seite wird automatisch abgeschlossen: `documentMerge.ts:114`. `tests/umbau-offline.spec.ts:687-694` schreibt das fest und muss mitgeändert werden. Status „pausiert“ fehlt: `src/lib/store/schema.ts:1105`.
- Kein „Beide behalten“, keine Gegenüberstellung: `SyncPanel.tsx:148-173`.
- Zurückspielen ohne Vorschau, automatische Vorsicherung und Rückgängig.
- Serverzeilen der Zeitreihen werden ohne Schemaprüfung übernommen: `series.ts:183`.

Nicht geprüft: echtes Supabase, RLS, Benutzerwechsel, mehrtägiges Offline.

## 2 Alter zum Messdatum

**Bestanden:**
- App (29 beim Messen, 30 heute, Cooper): Ergebnis, Bericht, Terminbericht, Einseiter und Analyse nehmen „Männer 20–29“, nie 30–39.
- Vorhandene Prüffälle für CSV-Ausgabe, Vorschau und Speichern grün.
- Kiosk, Gruppentest, CSV-Import: nur Code (`AppDataProvider.tsx:1349,1412,1430`).

**Mangel:** `src/domain/dataQuality.ts:47` prüft das gespeicherte Alter. Bei nachgetragener Geburtsangabe steht „Alter fehlt — kein Perzentilvergleich möglich“ neben dem Vergleich mit 20–29 (App + Logik).

Kleiner:
- Gespeicherte altersabhängige Kennzahlen (VO2max aus Beep-Test und 30-15 IFT) werden nach Korrektur der Geburtsangabe nicht neu gerechnet: `AppDataProvider.tsx:1489-1494` (Code).
- `src/domain/communityCohort.ts:101-103` nutzt das gespeicherte Alter (Code).
- Messung in Berlin, gelesen in Auckland: am Tag vor dem Jahrestag 18 statt 17: `src/domain/age.ts:30-34` (Logik).

## 3 Protokolle

**Bestanden:**
- SJFT 6 m / 3 m, 15/30/30 s mit 10 s Pause (PMC5931161, PMC6723689); SWFT 3×30 s mit 20 s Pause (PMC9465761); Anzuggriff mit gebeugten Ellenbogen (PMC5931161). Quellen selbst abgerufen.
- Richtungen `css_speed_m_s` und `swim_technique_score` richtig; übrige Kennzahlen durchgesehen, nichts Verdrehtes aufgefallen.
- Trennung alt/neu und 8 Sprachen: vorhandene Prüffälle grün. In der App kein Referenzvergleich eines alten Werts gesehen.

**Nicht bestanden:**
- Uhr ohne Pausen (App): SWFT 1:30 statt 130 s, `src/data/testCatalogDocument.ts` (~Z. 46); SJFT 1:15 statt 95 s, `src/data/testCatalogSportSpecific.ts` (~Z. 89).
- SWFT widerspricht sich: „an einem Partner“ (`testCatalogDocument.ts`) gegen „zwei Wurfpartner“ (`src/data/testProcedureLibrary.ts:121-137`).
- `public/testbilder/S_gi_grip_hang.webp`: fast gestreckte Arme, Füsse am Boden, entgegen der Anleitung (Bild angesehen, Anzeige in der App nicht geprüft).
- Quellenstufen stehen weiter als Text in der Durchführung (App): `testProcedureLibrary.ts:119` SJFT, `:136` SWFT, `:187` Judogi-Halten. Ein Hinweis „Kohortenwerte“ steht dabei; ob die Sperre auch für diesen Text gilt, ist zu entscheiden.

Offen: `grip_hang_time` (Reck) weiter gegen Gi-Haltezeit, mit Vorbehaltshinweis (`src/data/references.ts:180-200`); Pausen bei `grip_strength` uneinheitlich (`src/data/testProcedure.ts:912` ≥30 s, Library 30–60 s).

### 3b Kennzeichnung alter Werte (alter SJFT-Wert)

- Vorhanden (App): Ergebnis, Bericht, Einseiter. Vorhanden (Code): `HistoryScreen.tsx:148`, `RecentTests.tsx:52`, Terminvergleich.
- **Fehlt** (App): `/`, `/uebersicht`, `/verlauf`, `/diagnostik/t1`, `/diagnostik/t1/abschluss`, `/sport/judo`.
- Fehlt (Code, nicht einzeln gesehen): PersonalBests, TestCard, StationResults, LatestTrend, CalendarScreen, BatteryScreen, TargetAndShare, `src/features/tests/TestDetailScreen.tsx:216-228`. CSV zeigt nur `protocol_version` „unknown“.
