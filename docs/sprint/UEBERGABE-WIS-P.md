# Übergabe WIS-P (Wissenschaft 1), 23.12.2026

KI-Prüfungen, keine fachliche Freigabe. Alle Prüfungen von WIS-P sind abgeschlossen; Prüfer laufen keine mehr.

| Paket | Stand | Übernahme | Auslieferung | Bericht (Zweig, Commit) |
|---|---|---|---|---|
| Testvarianten | fc4fae67 | ja | erst mit N1 | s-varianten-pruefung 18090d74 |
| Quellenwortlaut | beb33a74 | ja | keine eigene Sperre | s-wortlaut-pruefung 1749e395 |
| Ruhetag | 0d355134, 6f1551cc | ja | nein: Schema 53/54, «−1» im Montagsbrief | s-ruhetag-pruefung 56222f0e |
| Athletenvergleich (R4) | 994dcdb1 | ja, R5-7 seit ca8a27ab angepasst | nein: R5-1, R5-2 | s-k3-pruefung d574510a |
| Beschwerden | 3d3ff24c | nein: B10 | nein: B10, B11, echter Abgleich | s-pruefung-beschwerden 50dc8259 |
| Uhrvorlagen 17, 20 | d7e063b9 | nein | nein: zwei Lücken B2 | s-freigabe-17-20 e51591e9 |

## Nächste Schritte

1. B10: `followRestore` in `src/lib/pendingReports.ts` bildet jede fehlende Person auf die eigene ab. Nachstellbar mit den Fällen in `tests/pruefung-beschwerden-31-32.spec.ts` (`test.fail`). Nachprüfen am Unterschied.
2. MET-1 (17, 20): rote Fälle zuerst, danach neue Prüfung durch Unbeteiligte.
3. R5-1 bis R5-6 nachprüfen (P0-C). Zuwachs f6857811: Körpergewicht im Vergleich vor und nach dem Bearbeiten (RF-3).
4. Fachlich offen: RPE 3–6 in MR_L7, 85–95 % in MR_TS8, Taperwoche im Peaking-Plan. Zuerst `s-volltexte` 1cfa7adf und die zweite Lesung vergleichen; Dosis nie ohne Beleg ändern.
5. Uhr fehlt nach dem Neuladen gelegentlich länger als 5 s: Ursache offen.

## Verworfen

Altersgruppen A (Mittel ± 2 SD trägt nicht); «Urheber» bei MR_TS2; Verdacht Athletenwechsel beim Ruhetag.

## Betreiber

KI- oder Fachprüfung für 17 und 20; kurze gelesene Einheit mit Haken (ab 60 s Logeintrag); Altersgrenze im Gruppenrang.
