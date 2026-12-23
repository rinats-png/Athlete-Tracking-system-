# Zweite Nachprüfung Beschwerden: B10 bis B14

Stand 23.12.2026. Geprüft: `cloud/b-beschwerden` @ `9a782573`, verglichen mit `3d3ff24c`. Unabhängige technische Prüfung mit
eigenen Fällen (`tests/pruefung-beschwerden-b10-b14.spec.ts`), am Produktcode nichts geändert. Keine fachliche Freigabe.

## Urteil

- **B10 (Meldungen und Einheit eines fremden Athleten) behoben: ja.** **B11 behoben: ja.**
- **Übernahme: nein, noch nicht.** B15 ist mit `9a782573` neu: Erfasste Sätze bleiben nach dem Zurücknehmen liegen. Sonst spräche nichts dagegen.
- **Auslieferung: nein.** Es fehlen B15, der Nachweis mit echtem Abgleich und die Durchsicht durch Menschen.

## Befunde

| Nr. | Schwere | Befund | Auf `3d3ff24c` |
|---|---|---|---|
| B15 | mittel | Laufende Einheit der eigenen Person kehrt beim Zurücknehmen nicht zurück | kehrte zurück |
| B16 | niedrig, Entscheidung | Über drei Stunden geplant, Haken in der ersten Minute, dann gefahren ohne Antippen: kein Eintrag | 240 min gesichert |

**B15.** Eigene Person leer, laufende Planeinheit mit Satz, Sicherung ohne eigenes Profil (nur Athlet X) einspielen, zurücknehmen. Die Einheit
wechselt beim Einspielen zu X und bleibt dort; X gibt es danach nicht mehr. «Training läuft» steht weiter da, nach vier Stunden ist nichts im
Trainingslog. Die Sätze sind nicht gelöscht, aber keiner vorhandenen Person zugeordnet.
Ursache: `followUndo` (`src/lib/pendingReports.ts`) bringt Einheiten nur bei `own` zurück; für Meldungen merkt der Punkt die Kennungen, für die
Einheit nichts. Kleinste Lösung: im Paar auch `startedAt` der mitgezogenen Einheit merken und genau diese zurückführen.

**B16.** Ohne Haken werden dieselben vier Stunden mit angenommener Dauer gesichert. Mit Haken ist die Fahrt von «nur angesehen» nicht zu
unterscheiden; Entscheidung 32 und B11 verlangen dann keinen Eintrag. Der Hinweis sagt es, die Sperre gilt. Für den Betreiber: so lassen oder nachfragen.

## Gefragte Randfälle

- **Sicherung ohne eigenes Profil:** Die Meldung geht auf den gewählten Athleten, sperrt ihn und kehrt beim Zurücknehmen heim. Neue Meldungen
  von X und Y bleiben bei X und Y. Bis dahin sperrt sie aber jemand anderen, wie in `docs/offen.md` geführt.
- **Alter Punkt ohne Paar:** kein Fehler, Meldungen bleiben, wo sie sind. Folge: Meldet die eingespielte eigene Person danach Beschwerden und wird
  zurückgenommen, ist die alte, leere eigene Person ohne Sperre. Betrifft nur Punkte von vor dieser Fassung; vertretbar.
- **Leeres eigenes Profil neben vorhandenem Athleten X, Y eingespielt und zurückgenommen:** Die leere Person kommt nicht wieder (wie vorher).
  Ihre Meldung bleibt bei X, wenn X gewählt war, sonst beim verschwundenen Y.

## B12 bis B14

Je ein Prüffall des Umbaus vorhanden und grün, Texte in acht Sprachen vollständig. B14 sperrt jetzt auch bei Datum in der Zukunft.
In `tests/pruefung-beschwerden-31-32.spec.ts` sind gegenüber der Prüferfassung nur die vier `test.fail` entfernt; keine Erwartung wurde gelockert.

## Läufe

`phone`, `VITE_PLAN_ADVICE=off`. «Bestanden» schliesst Fälle mit `test.fail` ein.

| Dateien | preview | off |
|---|---|---|
| `pruefung-beschwerden-31-32`, `schutz-beschwerden` | bestanden (siehe nächste Zeile) | 68 bestanden |
| dieselben und `beschwerdenLoeschen`, `beschwerdenKonto`, `schutz-schmerz` | 95 bestanden, 1 übersprungen | – |
| `beschwerdenLoeschen`, `beschwerdenKonto`, `schutz-schmerz`, `langzeit-ui` | – | 24 bestanden, 17 übersprungen |
| `sync-merge`, `sync`, `autoSync`, `backup` | 67 bestanden | – |
| `sync-besitz`, `sync-konflikte` (48) | alle bestanden, in mehreren Läufen, siehe unten | – |
| `langeEinheit`, `langzeit-ui`, `ownAdaptation` | 26 bestanden, 1 übersprungen | – |
| `abnahmeBehebung`, `abnahme-p1p2`, `abnahme-personenwechsel`, `trainingStartFlow` | 70 bestanden, 11 übersprungen | – |
| eigene Fälle (7, davon 1 `test.fail`: B15) | 7 bestanden | – |

`sync-besitz`/`sync-konflikte`: Der erste Lauf brach nach 45 bestandenen Fällen an der Zeitgrenze ab. Im Nachlauf unter hoher Last waren
`sync-konflikte:427`, `:465` und `:489` rot (Zeitgrenzen); ohne Nebenlast je zweimal bestanden. `:451` bestand im Nachlauf.
Die eigenen Fälle liefen auch auf `3d3ff24c`: B10 dort rot, Einheit aus B15 dort richtig. Typprüfung und `checkLocale` (sieben Sprachen) ohne Befund.

## Nicht geprüft

Echter Abgleich (nur nachgebauter Server), echte Geräte, andere Browser, volle Prüfreihe, Bau mit Empfehlungen, `npm run security`,
eigene Fälle im Bau ohne Vorschau, muttersprachliche Durchsicht.

---

# Nachprüfung B15: `59dd37a1`

- **B15 behoben: ja.** Der Punkt merkt die Startzeit mitgezogener Einheiten; genau diese kehren zurück. Der Fall E5 war vorher rot und ist ohne `test.fail` grün.
- **Gegenfälle (neu):** Eine Einheit, die X erst nach dem Einspielen begonnen hat, bleibt bei X (E7). Eine ruhende Einheit darunter kehrt mit zurück (E8).
- **Übernahme: ja, technisch.** Keine fachliche Freigabe und keine Abnahme.
- **Auslieferung: nein.** Es fehlen der Nachweis mit echtem Abgleich und die Durchsicht durch Menschen; B16 ist beim Betreiber.
- **Läufe** (`phone`, Vorschaubau, `VITE_PLAN_ADVICE=off`): `pruefung-beschwerden-b10-b14`, `beschwerdenLoeschen`, `beschwerdenKonto`, `schutz-beschwerden` 40 bestanden;
  `pruefung-beschwerden-31-32` 50 bestanden; «Eine Sicherung zurückspielen» aus `sync-konflikte` 5 bestanden. Typprüfung ohne Befund.
  Die übrigen Sync-Dateien und der Bau ohne Vorschau liefen nur auf `9a782573`; die Änderung betrifft allein das Zurückspielen und Zurücknehmen.
