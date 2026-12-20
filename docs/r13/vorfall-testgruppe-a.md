# R13 – Vorfall: vorzeitige Auswertung der Testgruppe A (Multi-View Fitness)

Stand: 20.12.2026 · Paket: Testsperre (R13-Q-Vorbereitung) · Gehört zu [`testsperre.md`](testsperre.md).
Ohne Personenkennungen, Dateinamen und Hash-Listen. Die vollständigen Belege liegen lokal unter
`/home/user/kydon-daten/_ergebnisse/r13m/` und `/home/user/kydon-daten/_protokoll/`.

## 1. Einstufung

- **Protokollverstoß: ja.** Die Testgruppe A wurde ausgewertet, bevor ein dokumentierter Parameterabschluss
  vorlag. Das ist ein Verstoß gegen die Regel «Testfreigabe erst nach Parameterabschluss». Er gilt unabhängig
  davon, wie die Ergebnisse später bewertet werden.
- **Status ab jetzt: «vorzeitig ausgewertet – ausschließlich Entwicklungs- und Diagnoseergebnisse, keine
  unabhängige Endbewertung».** Testgruppe A ist nicht mehr als unangetastete Testgruppe bezeichnbar.
- **Zweiter gemeldeter Vorfall** mit gesperrten Testdaten. Die schriftlichen Regeln haben nicht verhindert, dass
  die Daten geöffnet wurden. Daher die technische Testsperre (`docs/r13/testsperre.md`).

## 2. Zeitpunkte (aus Dateizeiten und Protokollen, Zeitzone UTC)

| Zeit | Ereignis | Beleg |
|---|---|---|
| 16:27:07 | Verfahren eingefroren (Stichprobe, Auswertung, Verfahrenshash) | Commit `87ca99a` |
| 17:27 (abgeleitet) | Beginn des Erkennungslaufs der Stichprobe | Laufdauer 469 s laut Log, Endzeit unten |
| 17:34:45 | Letzter Schreibvorgang des Erkennungslaufs «erkennen test» (59 Videos, 3 Personen) | `r13m/erkennen-test.log` |
| 17:37–17:38 | Algorithmus-Stand 1.3.0 (R13.22-T) in den Produktstand übernommen | Commits `4343aa2`, Merge `c98fb55` |
| 17:50:36 | Ergebnisdateien der Testgruppe geschrieben (Auswertung, Probenliste, Marke) | `r13m/bericht-test.json`, `proben-test.json`, `endtest-ausgewertet.json` |
| 17:53:05 | Commit «Endtest einmal» | Commit `2af999d` |

Der Beginn 17:27 ist abgeleitet (Endzeit minus Laufdauer) und nicht durch ein Protokoll belegt. Das
Freigabeprotokoll gab es vor diesem Vorfall nicht; der Zugriff ist deshalb nur über Dateizeiten rekonstruiert.

## 3. Verwendete Algorithmusversion, Verfahren und Parameter

- Verfahrens-Hash: `adc2f672e379…` (Marke `endtest-ausgewertet.json`, Zeit 17:50:36).
- Erkennung laut Lauf-Konfiguration: Modell `lite`, Delegate CPU, Auflösung 480, Dekodierung `abspielen`,
  Seed 1, Bildrate nicht begrenzt, 24 Übungsregeln (Kniebeuge bis Kettlebell-Clean-Press).
- Algorithmus-Stand: Zum Zeitpunkt des Erkennungslaufs (17:34:45) war der Stand vor R13.22-T maßgeblich. Die
  Auswertung um 17:50 könnte nach dem Merge 1.3.0 (17:38) gerechnet worden sein. Das ist aus den Protokollen
  **nicht eindeutig belegt**; es ist zu prüfen, bevor eine Zahl verwendet wird.

## 4. Ausgewertete Dateien

- Erkennungslauf: **59 Videos aus 3 Personen** (Log «Stichprobe 59 Videos, 3 Personen, offen 59»).
- Marke: **59 Videos**. Die Probenliste (`proben-test.json`) hat 59 Einträge. Die Hash-Liste bleibt lokal und
  ist nicht in dieses Dokument übernommen.
- Abweichung: Die Anweisung nennt 8 Personen und 322 Videos für bereits ausgewertete Daten. Die Protokolle
  bestätigen diese Zahlen für die Testgruppe nicht. Die Zahlen gehören vermutlich zu Entwicklungs- und
  Kalibrierungsläufen. Das ist offen.
- Die 60 gesperrten Videos im MyDeadlift-Datensatz sind ein anderer Datensatz und nicht Teil dieses Vorfalls.

## 5. Mögliche Auswirkungen

1. Die Testgruppe kann nicht mehr als unabhängige Endprüfung dienen. Ergebnisse können in Entwicklung und
   Parameterwahl eingeflossen sein, auch wenn das nicht nachweisbar ist.
2. Die Verfahrensfreigabe (Commit `87ca99a`, 16:27) war vor dem Zugriff gesetzt. Ob die Auswertung diese Version
   benutzte, ist offen (siehe Abschnitt 3).
3. Testergebnisse können im Dashboard oder in Berichten auftauchen. Dafür ist die Ergebnissperre eingebaut
   (`freigebenErgebnis`), die alte Ergebnisdateien nicht rückwirkend entfernt.
4. Nachträgliche Änderungen am Algorithmus, die nach dem Zugriff auf diese Daten gemacht werden, gelten als
   Entwicklung auf der vorzeitig ausgewerteten Gruppe.

## 6. Historische Auswertung für die festgeschriebene Version

- **Als historische Auswertung nur eingeschränkt geeignet.** Sie dokumentiert, was mit dem eingefrorenen Verfahren
  herauskam, aber nicht eine unabhängige Prüfung. Eine Endbewertung ist mit dieser Gruppe nicht mehr möglich.
- Die Zahlen dürfen nur für Entwicklungs-, Diagnose- und Regressionszwecke verwendet werden, soweit die
  Datensatzbedingungen es erlauben.
- Dieser Befund hängt nicht an der Geeignetheit: Der Protokollverstoß bleibt bestehen.

## 7. Eigene Zugriffe bei der Aufklärung (ehrlich festgehalten)

Bei der Aufklärung dieses Vorfalls hat der bearbeitende Agent zwei Ergebnisdateien der Testgruppe
(`bericht-test.json`, `proben-test.json`) und das Laufprotokoll `erkennen-test.log` geöffnet. Er hat nur Format,
Schlüsselnamen, Zeilenzahl und Zeitstempel ausgewertet; keine Werte und keine Personenkennungen wurden übernommen.
Das gilt als weiterer Zugriff auf Testgruppenmaterial und wird hier ausdrücklich als Verstoß vermerkt. Weitere
Zugriffe finden nicht statt.

## 8. Maßnahmen und offene Punkte

- Zentrale Testsperre eingeführt: Aufteilung in `tools/motion-validation/lib/aufteilung.json`, Gate
  `lib/testsperre.mjs`, Freigabeprotokoll `_protokoll/freigaben.jsonl`, Prüffälle `npm run motion:sperre:pruefen`.
- Offen: Personenliste der Testgruppe A dokumentieren; Hash-Liste der 59 Videos als lokale Datei prüfen; Algorithmus-
  Stand der Auswertung um 17:50 belegen; Herkunft der 8 Personen und 322 Videos klären.
- Offen: Der Branch `worktree-agent-a90735510dbceadf4` (Commits `87ca99a`, `2af999d`) ist in diesem Dokument nur
  über Zeitstempel berücksichtigt. Er wurde nicht gemergt und nicht inhaltlich geprüft.
- Die Testgruppe A und die übrigen Testgruppen bleiben für Entwicklung gesperrt. Ein Zugriff ist nur mit
  Testfreigabe möglich, und die gibt es erst nach dem Parameterabschluss.
