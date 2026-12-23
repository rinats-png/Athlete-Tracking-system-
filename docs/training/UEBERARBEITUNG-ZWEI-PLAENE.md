# Zwei zurückgehaltene Pläne: überarbeitete Fassung 2.1 (PLN-2)

KI-Arbeit, **keine Fachfreigabe**. Beide Pläne bleiben zurückgehalten (`src/domain/withheldPlans.ts`). Begonnene Pläne behalten die Einheiten der Fassung 2.0.

Einheiten: `content/library/kydon_program_seed_korrekturen.json` (jede Stelle mit altem und neuem Wert). Rechnung: `src/domain/planLoad.ts`. Prüffall: `tests/planUeberarbeitung.spec.ts`.

## Powerlifting Peaking

Massstab ist die vorhandene Regel `MR_K6` (Bosquet 2007, Wang 2023: beide nicht am Kraftdreikampf untersucht).

| | Regel | 2.0 | 2.1 |
|---|---|---|---|
| Letzte Last ab 85 % 1RM, Tage vor dem Wettkampf (Kniebeuge / Bank / Kreuzheben) | 7–10 | 14 / 14 / 16 | 7 / 7 / 9 |
| Woche 7, Wiederholungen der Wettkampfübungen gegen Mittel Wochen 4–6 | −41 bis −60 % | −71 % | −47 % |
| dasselbe gegen Mittel Wochen 3–5 / 1–6 | | −80 / −82 % | −62 / −68 % |
| Höchstes RPE Woche 7 | ≤ 6 | 6 | 6 |

Änderung: Samstag Woche 7 Kniebeuge und Bank 1×1 bei 85 % (vorher 65–70 %), Donnerstag Woche 7 Kreuzheben 1×1 bei 85 % (vorher 1×2 bei 65–70 %), je RPE 6; Montag und Dienstag Woche 7 2×2 statt 1×1 bei 65–70 %. Die Eröffnungsversuche (etwa 92 %) bleiben in Woche 6: näher am Wettkampf hätten sie den RPE-Deckel der Regel verletzt.

Für die Fachprüfung:
- Die Last nahe am Wettkampf ist **höher** als in 2.0.
- Die Bezugsgrösse der Umfangssenkung legt die Regel nicht fest. Nur gegen die Wochen 4–6 liegt 2.1 im Band.
- Woche 8 bleibt bei 29 % der üblichen Sätze (die Versuche zählen nicht als Sätze).
- «7–10 Tage» ist Praxis aus Befragungen (nur als Kurzfassung gelesen, Bankdrücken dort unter 7 Tagen), kein Wirknachweis.
- Kein Sicherheitshinweis an der Maximaltest-Einheit.

### Nachtrag: Urteil WIS-3 (`cloud/s-wissenschaft-3`, 9bd50dcb, KI-Prüfung)

Urteil: Peaking bleibt zurückgehalten. Wiederholungen der Wettkampfübungen gegen das Mittel der Wochen 3–5, Richtwert nach Travis 2020 (Übersicht) etwa −30 bis −70 %:

| Woche | 2.0 | 2.1 |
|---|---|---|
| 6 | −76 % | −76 % |
| 7 | −80 % | −62 % |
| 8 | −73 % | −73 % |

Die Wochen 6 und 8 liegen weiter ausserhalb; ihre Dosis entscheidet eine Fachperson. Ausserdem belegt nach WIS-3 keine Quelle den Deckel «RPE 3–6» aus `MR_K6`. Er war der Grund, die Eröffnungsversuche nicht in Woche 7 zu verlegen, und ist als KYDON-Festlegung zu lesen. `MR_TS8` (85–95 %) ist in dieser Form ebenfalls nicht belegt. Travis 2020 ist noch nicht als Quelle an `MR_K6` eingetragen.

Ausserhalb dieser zwei Pläne: `PLN_RUN5K_PERF_8W` setzt in der Taperwoche Intervalle mit RPE 9. `auditDeload` liest RPE nur an Kraftübungen; `maxRpeInWeek` (`src/domain/planLoad.ts`) liest auch den Text. Nicht geändert.

### Nachtrag: Gegenprüfung von 34f58300 (`cloud/s-wissenschaft-3`, 5cef2ff5, KI-Prüfung)

Urteil: Fassung 2.1 übernehmen, solange die Sperre bleibt; Sperre nicht aufheben (beide Pläne).

- Die Summe verdeckt das Kreuzheben. Woche 7 gegen das Mittel der Wochen 3–5: Kniebeuge und Bank je −53 %, **Kreuzheben −88 %**, Summe −62 %.
- Der Bezug «Wochen 4–6» ist zu günstig, weil Woche 6 selbst um 76 % gesenkt ist. Massgeblicher sind die Wochen 3–5.
- Berichtigt: Montag Woche 7 ohne «Singles»; Block 1 nennt 82,5 % statt 85 %; Titel der Wochen 4 und 8 ohne «Schwelle»; Kennzeichen am Plan nicht mehr stärker als an der Regel (Peaking TS2, TS25 → RELATED, TS5 → GENERAL; HYROX H1, H2 → RELATED).
- **Nicht geändert, Fachperson:** «sonst zweite Taperwoche» in der Entscheidungsregel der Woche 8 ist dort nicht mehr möglich; was stattdessen gilt, braucht eine Quelle. `MR_TS25` verlangt Priming nur nach individueller Erprobung; keiner der Pläne sieht sie vor.

## HYROX Performance

Massstab ist das Versprechen des Plans (−40 %, keine Intervalle über RPE 6) und `MR_TS5` (50–70 % Umfang, RPE ≤ 6). `MR_TS5` hat nur das interne Gesamtdokument als Quelle, **keine Studie**.

| Woche | Sätze 2.0 → 2.1 | Laufintervalle | Ergometer | Höchstes RPE |
|---|---|---|---|---|
| üblich | 32 | 4800 / 6000 m | 18 min | 8–9 |
| 4 | 30 → 19 | 4800 → 2800 m | 18 → 10 min | 8 → 6 |
| 8 | 30 → 19 | 6000 → 3600 m | 18 → 10 min | 8 → 6 |
| 12 | 27 → 17 | 800 m, unverändert | 18 → 0 min | 8 → 6 |

Woche 12: Donnerstag (48 h vor dem Test) Priming 2×2 bei 60 % statt Ergometer-Schwelle. `MR_TS25` hat ebenfalls **keine Studie**. `TS22` («polarisiert») ist an diesem Plan gestrichen: Die Einheit ist Schwellenarbeit.

Offen für die Fachprüfung:
- Wochen 9–11: Montag bis Donnerstag sind vier harte Tage in Folge (RPE 8, 8–9, bis 8, 7–8), Samstag wieder 8; in den Wochen 5–7 Montag bis Mittwoch ab RPE 8. Der Plan führt den Deckel «höchstens 2 harte Einheiten je 72 h».
- Wochen 9–11: Intervalle bei RPE 8–9, die Planregel nennt «RPE-Deckel 8 ausser Taper» (bei der Kniebeuge).
- Die Höhe der Senkung je Übung ist eine Festlegung von KYDON innerhalb der Spanne.
