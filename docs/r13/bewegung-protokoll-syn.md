# Bewegungsanalyse · Protokoll synthetischer Testfälle (SIM/SYN)

Stand: 21.12.2026 · Gehört zu [`f1-sensitivitaet.md`](f1-sensitivitaet.md) und [`f3-verwerfung-pruefung.md`](f3-verwerfung-pruefung.md)

**Kennung:** Alle Fälle sind **synthetisch** (Kennung `SYN-`) bzw. Simulation (`SIM-`). Sie sind **keine Messung** und belegen nichts über reale Personen oder Geräte. Ein Erfolg eines SYN-Falls ist nur ein Test der Zählerlogik.

## Fallgruppen

| Gruppe | Kennung | Fall | Erwartung | Status |
|---|---|---|---|---|
| Mehrfachwiederholung | SYN-MW-01 | 3 Wiederholungen mit gleichmäßigem Umfang | 3 | protokolliert, nicht ausgeführt |
| Mehrfachwiederholung | SYN-MW-02 | 5 Wiederholungen, 2 davon knapp (Umfang unter 2× Mindestumfang) | nach Zyklus-Ruhe-Regel, Erwartung offen | protokolliert |
| Negativbeispiel | SIM-NEG-01 | Stillstand 60 s mit Seitenflackern | 0 | Verweis: `tools/motion-validation/scheinwdh/negativsatz.ts` (Fälle `still60`, `seitenwechsel_ruhe`) |
| Negativbeispiel | SIM-NEG-02 | Seitentausch der Beine bei stehender Person | 0 | Verweis: `seitentausch_ruhe` |
| Teilausführung | SYN-TEIL-01 | Halbe Bewegung (Umfang unter Mindestumfang) | 0 | protokolliert |
| Teilausführung | SYN-TEIL-02 | Abbruch nach der Umkehr | 0 oder 1 (Regel offen) | protokolliert |
| Bewegungserkennung | SYN-ERK-01 | Gleiche Bewegung, Bildzeitstempel ungleichmäßig (5 ms Abstand) | wie SYN-MW-01 | protokolliert (Bezug F2) |
| Unsicherheit | SYN-UNS-01 | Sichtbarkeit der Knie 0,2 über das Zyklusfenster | Zyklus als nicht bewertbar, nicht gezählt | protokolliert |

## Hinweise

- Die Negativfälle `SIM-NEG-*` sind im bestehenden Generator (`negativsatz.ts`) angelegt; sie wurden in dieser Runde nicht erneut ausgeführt.
- Erwartungen mit „offen“ sind bewusst nicht festgelegt; sie hängen an F1 und an der Betreiberentscheidung zur Schwelle.
- Keine Angaben zu realer Genauigkeit. Ohne reale Messung bleibt jede Aussage zur Erkennungsqualität ungeprüft.
