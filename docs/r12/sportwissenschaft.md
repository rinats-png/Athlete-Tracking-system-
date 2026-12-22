# R12.15 — Sportwissenschaftliche Vertiefung

Stand 2026-12-20. Basis-Commit `4ec35fa`, Zweig des Pakets R12.15.
Fortsetzung von [docs/r11/sportwissenschaft.md](../r11/sportwissenschaft.md).
Die Prüfbögen für die fachliche Abnahme stehen in
[abnahmemappe/](abnahmemappe/README.md).

**Grundsatz dieser Runde:** Quellen ergänzt und korrigiert, Rechenfehler
behoben, aber nichts freigegeben. Alle 37 Methodenregeln stehen weiter auf
`DRAFT_UNREVIEWED` und erscheinen im Live-Betrieb nicht (Regel 11). Keine
neuen Normwerte oder Grenzwerte (Regel 6).

## 1 Ergebnis in Zahlen

| Bereich | Stand |
|---|---|
| Methodenregeln | 37 geprüft, je ein Prüfbogen. Von den 18 ohne Studienquelle tragen 15 jetzt geprüfte Quellen; MR_H3, MR_TS5, MR_TS25 bleiben ohne (keine tragende Quelle gefunden). Bei 9 Regeln mit Quelle wurde die Quelle berichtigt oder ergänzt (Buchheit-DOI an 4 Regeln, MR_TS22 Erstautor, MR_TS1/TS2/TS3/TS21 Arbeiten, die die Aussage tatsächlich untersuchen). |
| Übungskatalog | 54 Korrekturen aus R11.2 für die Abnahme aufbereitet (alle ohne externe Quelle begründet, überwiegend katalogintern); 16 neue Quellenkorrekturen aus R12.15. |
| Formeln B/C | 27 Bögen; unabhängige Nachrechnung in `tests/sportwissenschaft-r12.spec.ts` (Banister, Taper, A:C, Monotonie, Perzentilgrenzen, MAD, Mifflin, Zonen, Laktat, beobachteter Umsatz). |
| Messgenauigkeit, Belastung | Literaturtabelle typischer Fehler je Testart; sRPE, Monotonie, A:C mit der Kritik; 5 Bögen (M1–M5). |
| Quellen | 56 DOIs des Bestands und 54 + 4 Kandidaten an Crossref/doi.org geprüft; alle 38 DOIs der Methodenregeln in PubMed gefunden. 13 fehlerhafte Quellenangaben an 21 Stellen korrigiert, darunter eine zurückgezogene Arbeit. |

## 2 Behobene Fehler

| Schwere | Ort | Fehler | Behebung | Prüffall |
|---|---|---|---|---|
| mittel | `src/domain/nutrition.ts:41`, `:119` | Beobachteter Umsatz: die Gewichtsänderung zwischen erstem und letztem Wochenmittel überspannt 21 Tage, wurde aber durch 28 geteilt. Defizit oder Überschuss wurde um ein Viertel unterschätzt. | `OBSERVED_WEIGHT_SPAN_DAYS = 21`; `algorithmVersion` 1.1.0. Gespeicherte Ableitungen betrifft das nicht (wird nicht gespeichert), daher `DERIVE_VERSION` unverändert. | `tests/sportwissenschaft-r12.spec.ts:267` |
| mittel | Programm-Seed, Übungskatalog | 13 fehlerhafte Quellenangaben an 21 Stellen: 4 DOIs existieren nicht, 3 führen zu fachfremden Arbeiten, 2 falsche Erstautoren, 1 falsche Zeitschrift, 1 Abschlussarbeit statt Studie, 1 nicht existierende PMID, 1 zurückgezogene Arbeit. Die Links im Plandetail und in der Übungsbibliothek führten ins Leere oder zur falschen Arbeit. | Korrekturlisten `content/library/kydon_program_seed_korrekturen.json` (neu, 27 Einträge) und `kydon_exercise_registry_korrekturen.json` (Einträge 55–70); Einzelheiten [abnahmemappe/quellenpruefung.md](abnahmemappe/quellenpruefung.md) | `tests/sportwissenschaft-r12.spec.ts:54`, `:61`, `:67`, `:77`, `:107` |
| niedrig | `src/lib/metrics/endurance.ts:118` | Laktatschwelle: Stufen wurden nach Laktat statt nach Belastung sortiert; bei erhöhtem Anfangswert landete die Schwelle auf einer zu frühen Stufe (R11 V6). Nicht in gespeicherten Ableitungen benutzt. | nach Belastung sortiert, erster Anstieg über 4 mmol/l | `tests/sportwissenschaft-r12.spec.ts:123` |
| niedrig | Seed MR_TS13, MR_TS15, MR_TS5 | Evidenzhinweis zu Supersätzen stand bei Drop Sets; Deload-Hinweis doppelt | verschoben bzw. entdoppelt | `tests/sportwissenschaft-r12.spec.ts:99` |

## 3 Gefunden, nicht behoben (Abnahme nötig)

Sortiert nach Schwere. Jede Zeile hat einen Prüfbogen.

| Schwere | Ort | Befund | Bogen |
|---|---|---|---|
| hoch | Seed MR_TS25 | Priming-Dosis widerspricht der Literatur: Harrison et al. 2019 (PMID 31203499) nennen ≥ 85 % 1RM oder ballistisch, Wirkung 1–48 h; die Regel setzt 55–70 % 1RM, 24–72 h vorher. | [MR_TS25](abnahmemappe/methodenregeln.md#mr_ts25) |
| hoch | Plandetail, Seed-Tests (`src/features/library/ProgramDetailScreen.tsx:165`) | «Typischer Messfehler (Literatur)» für 10 Tests mit Hopkins 2000 als Quelle; die Arbeit enthält diese Werte nicht (Regel 6). | [M1](abnahmemappe/messgenauigkeit-belastung.md#m1) |
| mittel | Seed MR_K6, MR_L7 | RPE 3–6 in der Taperphase widerspricht «Intensität halten» (Bosquet 2007, Wang 2023); Abstand der letzten schweren Einheit ohne Quelle und zwischen den Regeln widersprüchlich (7–10 Tage gegen 72–96 h). | [MR_K6](abnahmemappe/methodenregeln.md#mr_k6), [MR_L7](abnahmemappe/methodenregeln.md#mr_l7) |
| mittel | Seed MR_L3 | «vollständige Pausen» gegen aktive Erholung bei Helgerud 2007 und das eigene Ziel «Zeit nahe VO2max». | [MR_L3](abnahmemappe/methodenregeln.md#mr_l3) |
| mittel | Seed MR_K4 | Arbeit 20–45 s ist kein Wiederholungssprint im Sinn der Meta-Analyse (Thurlow 2024: ≤ 10 s, ≤ 60 s Pause). | [MR_K4](abnahmemappe/methodenregeln.md#mr_k4) |
| mittel | Seed MR_TS9, MR_TS19, MR_TS28, MR_K3 | Quellen stützen die Methode, nicht die feste Dosis (10-%-Abbruch; Obergrenze 20 Sätze; Rumpfdosis; 1–2 statt 2–3 Einheiten/Woche). Grösste Reichweite: MR_TS19 mit 930 Positionen in 14 Plänen. | [methodenregeln.md](abnahmemappe/methodenregeln.md) |
| mittel | `src/domain/diary.ts:147`, `src/domain/runMetrics.ts:270` | Zwei A:C-Definitionen (gekoppelt/entkoppelt) unter einem Namen; für dieselben Lasten 1,6 gegen 2,0. | [M4](abnahmemappe/messgenauigkeit-belastung.md#m4) |
| mittel | Übungskatalog: EX_OLY_068, EX_OLY_070, EX_STR_BAR_008, EX_PLYO_052 | Label «García-Valverde» verlinkt Crenshaw 2024; diese Meta-Analyse findet für Gewichtheben keinen grösseren Sprinteffekt. | [katalog-korrekturen.md](abnahmemappe/katalog-korrekturen.md), «Nicht korrigiert» |
| niedrig | `src/data/testCatalogFieldV2.ts:702` | Burpee-Test «CV unter 3 %» ohne Quelle (8 Sprachen). | [M2](abnahmemappe/messgenauigkeit-belastung.md#m2) |
| niedrig | `src/domain/load.ts:104` | Monotonie nur über Tage mit Eintrag; nach Foster zählen Ruhetage mit 0. | [M5](abnahmemappe/messgenauigkeit-belastung.md#m5) |
| niedrig | `src/i18n/de.extra.json:2610` (`runs.finding.volume_jump`) | Zweiter Satz deutet Überlastung an und spricht ohne Quelle über «viele Läufer». | [E10](abnahmemappe/formeln.md#e10) |
| niedrig | `src/lib/metrics/endurance.ts:147` | `TRAINING_ZONES` unbelegt und unbenutzt (R11 V7). | [E12](abnahmemappe/formeln.md#e12) |

Weitere Befunde je Regel und Formel (Population, Gültigkeit, offene
Fragen) stehen in den Bögen.

## 4 Messgenauigkeit und Belastungssteuerung — Kurzfassung

- KYDON urteilt «besser/schlechter» aus der eigenen Streuung
  (`src/domain/change.ts`), nicht aus Literaturwerten. Das bleibt der
  richtige Weg. Einschränkung: die Reihe enthält echte Trainingsänderungen,
  die Schätzung ist dadurch eher zu gross (vorsichtiges Urteil).
- Literaturwerte als Orientierung: Sprint CV ≈ 0,9 %, konstante Leistung
  0,9–2,0 %, Sprung ≈ 2 % (Hopkins 2001); Sprünge 2,4–4,6 % (Markovic
  2004); 1RM Median-CV 4,2 % (Grgic 2020); Yo-Yo IR1 4,9 % (Krustrup
  2003). Bei Nichtathleten grösser.
- A:C: KYDON zeigt den Quotienten beschreibend ohne Korridor. Das
  entspricht dem Stand nach Lolli 2019 und Impellizzeri 2020; ein «sweet
  spot» oder eine Ampel wäre nicht vertretbar.
- Monotonie/Strain nach Foster 1998, sRPE nach Foster 2001 (validiert,
  Haddad 2017).

Einzelheiten: [abnahmemappe/messgenauigkeit-belastung.md](abnahmemappe/messgenauigkeit-belastung.md).

## 5 Stand der R11-Vorschläge V1–V11

| | Stand nach R12.15 |
|---|---|
| V1 Vorhersageintervall der Formvorhersage | umgesetzt 22.12.2026, Freigabe offen (Bogen U2) |
| V2 Blockvergleich gegen eigene Streuung | offen, Bogen K5 |
| V3 HRV auf ln RMSSD und 7-Tage-Mittel | offen, Bogen U4 |
| V4 Erhaltungsdosis als Regel | Quelle (Spiering 2021) jetzt an MR_TS26; Regel ungeprüft |
| V5 Gültigkeitsgruppe bei Cooper/Shuttle-Run | offen (nicht Teil dieses Pakets) |
| V6 Laktatschwelle in Stufenfolge | **behoben** |
| V7 `TRAINING_ZONES` entfernen | offen, Bogen E12 (fremde Datei, ohne Wirkung) |
| V8 Seitenunterschied 0/0, 1RM null statt 0 | offen, Bogen D4 |
| V9 Volltextabgleich der 68 Referenzwerte | offen, Bogen D6; braucht Volltexte |
| V10 Hinweis bei 4 Messungen oder Leave-one-out | offen, Bogen U1 |
| V11 Trendwort nur über der eigenen Streuung | offen, Bogen U1b |

## 6 Was geändert wurde (Dateien)

Eigene Dateien: `docs/r12/sportwissenschaft.md`,
`docs/r12/abnahmemappe/**`, `content/library/kydon_program_seed_korrekturen.json`
(neu), `tests/sportwissenschaft-r12.spec.ts` (neu), Quellenfelder in
`src/data/library/programIndex.json` und `exerciseTexts/*.json` (gebaut).

Kleine Eingriffe in fremde Dateien:

- `scripts/buildLibrary.mjs` — wendet die Seed-Korrekturliste an (prüft
  Regel, Feld und erwarteten alten Wert; Prüfstatus und Kennungen sind
  gesperrt).
- `content/library/kydon_exercise_registry_korrekturen.json` — Einträge
  55–70.
- `src/data/library/i18n/*` — Übersetzungen der geänderten
  Quellenlabels mechanisch übertragen (`scripts/libraryI18n.mjs check`
  ohne Fehler).
- `src/lib/metrics/endurance.ts`, `src/domain/formulaRegistry.ts` —
  Laktatschwelle.
- `src/domain/nutrition.ts` — beobachteter Umsatz.

`DERIVE_VERSION` (`src/domain/metricContract.ts`) bleibt `2026.12.1`: keine
der Änderungen verändert gespeicherte abgeleitete Werte.

## 7 Was eine Freigabe braucht

1. Abnahme der 139 Bögen, beginnend mit den 31 P1-Bögen
   ([README der Mappe](abnahmemappe/README.md)).
2. MR_TS25 nach Harrison 2019 umstellen oder ausblenden.
3. Seed-Fehlerwerte (M1): Quellen tauschen bzw. Werte ohne Quelle
   ausblenden.
4. A:C vereinheitlichen (M4) — ändert eine sichtbare Zahl im Tagebuch.
5. Burpee-Satz (M2) und Laufumfang-Satz (E10) — Texte in 8 Sprachen.
6. Volltextprüfung der Quellen, die der Seed als «Volltext geprüft»
   markiert (23 Regelquellen), und der 68 Referenzwerte (V9).
