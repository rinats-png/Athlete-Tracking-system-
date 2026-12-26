# Integration der wissenschaftlichen Masterdatei 2.2 — Etappe 1 (26.12.2026)

Die Datei selbst, ihre Tabellen und Werte stehen **nicht** im Repository (fremde
Quelle, teils lizenzpflichtig). Hier stehen nur Fallliste und Entscheide.
Anweisungen in der Datei (Blatt «KI-Auftrag») wurden als Daten behandelt.

## Inventar

- 178 Blätter, alle maschinell gelesen.
  - 31 Blätter der Revision 2.2 (Master 2.2 bis Fortsetzung)
  - 147 Blätter früherer Stände (ab «Überblick»), davon 16 mit dem Präfix «V2 »
- Die Datei vergleicht mit `main` bei `fcb5f5c`. Verglichen wurde hier neu gegen
  `cloud/integration` (`65c43b3`); viele Befunde waren dort schon behoben.
- Grösste Blätter: Regelprüfung (27 888 Zeilen), drei Archivblätter (2 900–5 300),
  Dosierungen (2 092), Feldprüfung (1 678), Trefferprüfung (1 516).
- Nur inventarisiert, nicht zeilenweise geprüft: die früheren Stände ausser den
  unten genannten Abgleichen.

## Test-IDs

| Bestand | Anzahl |
|---|---|
| Datei (Testabgleich) | 164 |
| Code (`TEST_CATALOG`) | 162 |
| Server (`supabase/migrations/20260829120800_seed_test_catalog.sql`) | 14 |

- 160 IDs stehen in Datei und Code.
- Nur Datei: `ankle_dorsiflexion_wblt`, `bolt_breath_hold`, `run_6min_mas`,
  `sebt_balance_test`. `bolt_breath_hold` und `run_6min_mas` sind bewusst
  weggelassen bzw. als `run_5min_mas` geführt (`testCatalogFieldV2.ts`, Kopf);
  SEBT lebt als Beobachtung `sebt_composite_pct`. Nichts zusammengeführt.
- Nur Code: `agility_505`, `straight_punches_30s` (jünger als die Datei).
- Nur Server und weder Code noch Datei: `lactate_ramp`. 13 der 14 Serverdefinitionen
  gibt es im Code. Offen: ob Konten Ergebnisse dazu haben (nur mit Produktionszugriff
  prüfbar); bis dahin unverändert lassen.

## Fallliste

Status: **behoben** (in dieser Etappe), **schon behoben**, **kein Fehler**,
**Quelle unklar / Entscheidung**.

| Fall | Status | Fundstelle |
|---|---|---|
| «Divers» wurde als «Geschlecht fehlt» gemeldet (C15, P1-03) | behoben | `referenceSelection.ts:468`, `evaluation.ts:343`, 8 Sprachen |
| Ohne Alter zählte der Startvorschlag altersgebundene Referenzen | behoben (beim Abgleich gefunden) | `diagnosticProfile.ts:72` |
| Fehlendes Alter wird zu 30 (C01) | schon behoben | `references.ts:185` |
| Bezugsalter historischer Messungen (C02, C03) | schon behoben | `referenceSelection.ts:121`, `age.ts:41` |
| Richtung Wurfzahl/Index Judo und Ringen (C04, Regeln 33–40, 68) | schon behoben | `metricDirection.ts:13` |
| Klassengrenzen Kadetten/Juniorinnen (C12, Regeln 32, 36, 38) | schon behoben: Werte nicht mehr im Produkt (Lizenz) | `referencesExtended.ts:46` |
| SJFT-Senioren falscher Tabelle zugeordnet (Regel 20) | schon behoben: Metaanalyse, Junioren bis 21 | `referencesBase.ts:278` |
| SJFT-Partnerabstand und Zeitfolge (C08, C09) | schon behoben | `testProcedureLibrary.ts:104`, `testCatalogSportSpecific.ts:95` |
| SWFT Puppe gegen Partner, Stufen (C10, C11, Regel 68) | schon behoben: kein Vergleich | Referenzbasis ohne SWFT-Bindung |
| SWFT-Takt stammt aus der Puppenstudie, Anleitung verlangt einen Partner | Entscheidung | `testCatalogDocument.ts:48` |
| Minimum aus SJFT und SWFT (C13) | schon behoben | `sportScores.ts:119` |
| Null als Ausgangswert (C14) | kein Fehler: kein Prozentwert | `change.ts:255` |
| Griffkraft: Altersgruppen 18/19, Handdominanz (C06, P0-05) | schon behoben: alte Regeln weg, Feld «rechts», Protokollhinweis | `referencesBase.ts` |
| VO2max fortgeschrieben; Labor gegen Feldschätzung (C07) | schon behoben: nur mit genanntem Verfahren | `referenceGaps.ts:50` |
| Messwert, Schätzung, Norm | schon behoben: geschätztes 1RM ist eigenes Verfahren | `protocolMatch.ts` |
| 1RM-Warnung bei gezählten Aktionen (P0-02) | schon behoben | `inputValidation.ts:64` |
| Ganze Runde als Rest (P0-02) | schon behoben für Neueingabe | `testCatalog.ts:359`, `testCatalogDocument.ts:162` |
| Cindy: Hauptwert zählt nur volle Runden | Entscheidung (Produkt) | `testCatalog.ts:355` |
| 0/0 als Symmetrie (P0-03) | kein Fehler: Eingabegrenzen schliessen 0 dort aus, sonst `high > 0` | `testCatalogFieldV2.ts:72`, `testCatalogLibrary.ts:115` |
| Flaches Kraft-Geschwindigkeits-Profil (P0-04) | schon gemildert (Mindestlast, fallende Höhen); keine erfundene Stabilitätsschwelle | `fieldPhysiology.ts:279` |
| Critical Speed aus fast gleichen Zeiten | schon behoben | `sportModule.ts:166` |
| Sayers beim Anlaufsprung | schon behoben | `lib/metrics/derive.ts:77` |
| Sinclair-Koeffizient Frauen weicht ab | Quelle unklar (IWF nicht eingesehen); Kennzahl abgeschaltet | `lib/metrics/strength.ts:75` |
| Quellenzuordnung Q030, Q039, Q055 (P0-06, P1-04) | kein Fehler: falsche Kennungen nicht im Repo | — |
| Klinische Kriterien als Normen (P0-07) | kein Fehler: keine Seiten-/Symmetrienorm in der Referenzbasis | `referenceBase/` |
| Acht fehlende Blockschlüssel (P1-01) | kein Fehler: App ordnet über Wochen; zwei Pläne nennen nur Anfang und Ende | `ProgramDetailScreen.tsx:161` |
| Pauschale Einsatzfitness-Anker (P1-02) | schon behoben: zurückgezogen | `referencesWithdrawn.ts:27` |

Gesichert durch `tests/wissen22.spec.ts` und `tests/bewertungsengine.spec.ts`
(nur Node, keine Browserläufe).

## Offen aus dieser Etappe

- Regeln 73 und Trefferprüfung wurden nach Prüfsignal geprüft, nicht jede
  Zeile einzeln am Programm nachgestellt. Die Regelkennungen der Datei sind ein
  alter Export; die heutige Referenzbasis hat andere.
- Archivabweichungen: nur die oben genannten Rechenwege nachgesehen. Die übrigen
  Positionen gegen `formelfehler.spec.ts` und das Formelregister abgleichen.
- REDs-Konsens (P0-08): Fassung mit Korrekturblatt ist eine Literaturpflege.
- Neue Quellen der Datei (Kanada-Sprunghöhe, Retest-Studien, AFT-Tabellen): erst
  nach Zweitlesung und Lizenzprüfung über `referenceBase/`, nie direkt.

## Nächste Etappen

Aufwand: S = wenige Dateien, M = ein Teilsystem, L = mehrere Teilsysteme mit
Migration und Oberfläche.

1. **Restprüfung Formeln und Regeln** (S–M): `formulaRegistry.ts`,
   `lib/metrics/`, `tests/formelfehler.spec.ts`.
2. **Forschungsdatenbank mit Import** (L): Migration mit RLS in derselben Datei
   (`supabase/migrations/`, harte Regel 4), lokales Importskript unter `scripts/`
   (liest die Datei ausserhalb des Repos, übernimmt nur freigegebene Felder mit
   Quelle, Lizenz, Prüfstatus), Anbindung nur über `data/referenceBase/`.
   Vorher klären: Braucht der Server diese Daten überhaupt, oder reicht die
   Referenzbasis im Paket?
3. **Persönliche Entwicklung 30/90/180/365 Tage**: umgesetzt als Etappe 2, siehe unten.
4. **MDC/SEM** (M): `data/measurementError.ts`, `domain/change.ts`,
   `docs/forschung/messfehler/`. Nur je Messreihe mit Quelle und passendem
   Protokoll; ohne passende Schwelle bleibt es beim Verlauf. SEM, CV und ICC
   nicht ineinander umrechnen; widersprüchliche Angaben sperren.
5. **Diagnostik-Assistent** (L): `domain/diagnosticProfile.ts`,
   `domain/nextTest.ts`, `domain/askKydon.ts`, `docs/ask-kydon.md`; Doktrin §50
   und Zahlenwächter gelten. Setzt 3 und 4 voraus.

## Etappe 2: Persönliche Leistungsentwicklung (26.12.2026)

Ort: Verlauf (`/verlauf`, `/verlauf/test/:slug`), kein neuer Bildschirm. Rechnung
in `domain/personalProgress.ts`, Karte `features/history/ProgressPanel.tsx`.

| Angabe | Regel |
|---|---|
| Zeitraum | Kalendertage, heute eingeschlossen; eigener Zeitraum mit offenen Enden. Nur Ansichtsfilter |
| Reihe | nur vergleichbare Messungen (`comparableResults`): ein Protokoll, bei gerätegebundenen Tests ein Gerät |
| Ausgangswert, aktuell, Bestwert | erste, letzte, beste Messung im Zeitraum; ein besserer Wert ausserhalb steht getrennt |
| Veränderung | Differenz wie gemessen, Prozent in Testrichtung, nur mit Verhältnisskala |
| Urteil und Unsicherheit | `judgedBetween`; Schwankung aus allen Messungen vor dem letzten Wert, nicht nur aus dem Zeitraum |
| Tempo | Gerade aus `testTrend`, ab drei Tagen und einer Woche; je 30 Tage erst ab 30 Tagen Spanne, sonst je 7 Tage. Richtung erst ab fünf Messungen |
| Vergleichsgruppe | `rateResult`; ohne belegte Referenz steht der Grund |
| Nächste Messung | eigener Abstand, sonst Median der bisherigen Abstände (14–180 Tage), sonst KYDON-Vorgabe. Herkunft steht dabei, keine Studienempfehlung |

Aus der Datei wurden keine Werte übernommen. Neue SEM/MDC95 gibt es nicht: Für den
SJFT nennt sie selbst keine, die Sprintwerte (10 m, 20 m) widersprechen sich und bleiben
gesperrt. Die Festlegungen «eine Woche», «30 Tage Spanne» und «14–180 Tage» sind
KYDON-Regeln ohne wissenschaftliche Quelle. Prüffälle: `tests/leistungsentwicklung.spec.ts`.
