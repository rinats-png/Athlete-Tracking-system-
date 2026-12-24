# Fremdprüfung der Sofortkorrektur, achte Prüfung (`ed208b39`)

Der Prüfer hat den Code nicht gebaut und nichts daran geändert. Frühere Prüfungen: `docs/sprint/FREMDPRUEFUNG-SOFORTKORREKTUR.md`.

**Urteil: noch nicht ausliefern.** S3 bis S6 sind behoben, S1 und S2 nur zum Teil. Beide Lücken sind an der gebauten App und am echten
lokalen Stapel mit der Migration nachgewiesen.

## Zwingend vor der Auslieferung

| Nr. | Schwere | Befund | Nachweis |
|---|---|---|---|
| A1 | hoch | **S1 kehrt zurück, sobald der Mensch dem Hinweis folgt.** Führt der Server unter `athlete-1` jemand anderen, hält der Widerruf an, und die App rät: «Gleiche im Profil ab und beantworte dort die Rückfrage.» Der einzige Knopf dort heisst «Diesen Bestand hochladen»; der Text spricht von einem geänderten Athleten, weder von einer anderen Person noch von Gesundheitsangaben. Danach trägt das Serverdokument den Anlagezeitpunkt von B, `samePerson` antwortet «dieselbe», und der wartende Widerruf löscht die Zeilen von A. Beantwortet A auf dem eigenen Gerät dieselbe Rückfrage, fallen auch dort Einwilligung und Einträge. Ohne Widerruf bekommt B die Gesundheitseinträge von A in den eigenen Bestand. Kleinste Abhilfe: Auch wenn das Dokument passt, den Einwilligungsstand prüfen (`who`, sonst Gerätekennung). Nennt er jemand anderen, bleibt es angehalten. | Stapel, Abschnitt 20: Server 3 Zeilen → 1, As Gerät 2 Einträge → 0. Prüffälle: `achtpruefung…`, zwei `test.fail` |
| A2 | hoch | **S2 gilt nicht für Widerrufe aus der ausgelieferten App.** Dort erreicht ein Widerruf den Server nie; er steht nur im Bestand. Der neue Vermerk entsteht erst bei einem Widerruf in der neuen App. Wer nach der Aktualisierung «Alle Daten löschen» wählt, bevor der Gesundheitsbereich entsperrt gelaufen ist, wird nicht gewarnt, und der nächste Abgleich holt Einwilligung und Einträge zurück. Das trifft genau die heutigen Nutzer. Einlesen einer Datei ersetzt den Bestand ebenso (gelesen). Kleinste Abhilfe: Beim Laden, spätestens vor dem Leeren und Einlesen, für jede widerrufene, noch nicht vollzogene Kategorie den Vermerk anlegen. | Stapel, Abschnitt 21: Einwilligung wieder erteilt, 2 Einträge zurück, keine Warnung. Prüffall: ein `test.fail` |
| A3 | mittel, nur Text | **Datenschutzerklärung, Aufbewahrung:** «Widerrufst du, bleiben nur die Kennungen früher einzeln gelöschter Einträge» stimmt nur für «Zweitschrift löschen». Beim Widerruf einer Kategorie bleibt für **jeden** ihrer Einträge ein Löschvermerk, dazu der verschlüsselte Einwilligungsstand (neu mit Name und Anlagezeitpunkt). Deutsch und Englisch anpassen. Solange A2 offen ist, stimmt auch «wird auf dem Server nachgeholt» nicht immer. | `eraseRows` → `delete_health_entries` mit Grund «withdrawn» |

## Stand der früheren Befunde

| Nr. | Stand |
|---|---|
| S1 | Solange die Rückfrage offen ist, bleibt alles stehen, auch über mehrere Abgleiche, ohne Dokumente und nach dem Leeren. Danach nicht: A1. |
| S2 | In der neuen App ausgesprochene Widerrufe überstehen «Alle Daten löschen», werden gezählt, wirken nie in einem anderen Konto und werden auch vollzogen, wenn der Name neu eingetragen und die Rückfrage beantwortet wird (Abschnitte 19, 22). Aus der alten App nicht: A2. |
| S3 bis S6 | Behoben; die Gegenfälle der siebten Prüfung sind ohne `test.fail` grün. |

## Migration `20261224130000`

- Allein auf dem Stand von `main` eingespielt, zweimal hintereinander ohne Fehler. Vorhandene lebende Zeilen bleiben unverändert, alte
  Löschvermerke verlieren ihren Inhalt.
- Verträglich mit der ausgelieferten App auf Ebene der Datenbank: Hochladen, Grabstein und direktes Löschen gehen ohne Fehler; Gelöschtes belebt sie nicht wieder.
- Rückbau wie im Kopf beschrieben und erneutes Einspielen gehen ohne Fehler.
- Ein anderes Konto sieht und trifft nichts. Kontolöschung und `purge_expired` laufen. Ohne Anmeldung sind die Funktionen gesperrt.
- Rest, niedrig: Nach «Zweitschrift löschen» überspringt der Server still, was eine noch nicht aktualisierte App hochlädt; diese meldet es als
  übertragen. Auf dem Gerät geht nichts verloren.

## Übrige Fragen

- **«Abgleich aus» und «Serverstand löschen»** sind zwei Knöpfe mit eigenem Text. Ausschalten löscht nichts und sagt es.
- **Prüffälle:** nicht abgeschwächt. Die geänderten Fälle in `abnahme…` und `nachpruefung…` erlauben nur das Lesen des Dokuments und setzen
  die Person voraus; geprüft wird weiter, dass nichts geschrieben wird.
- **Vor der Auslieferung nachsehen:** «Serverstand löschen» beginnt mit `shared_checkins`. Fehlt diese Tabelle auf dem Server (die Doku nennt sie teils
  «nicht ausgerollt»), scheitert der Knopf immer und löscht nichts (gelesen).
- **Niedrig:** `docs/sicherheit.md` sagt noch, nach einem Widerruf blieben die Zeilen auf dem Server liegen.
- Datenschutztext: sonst mit Code und Migrationen vereinbar. Rechtlich nicht geprüft.

## Lauf

Eigener Bau mit `scripts/cloud/bau.sh` (nicht eingecheckt), Stapel ohne Netz nach aussen und ohne Zeitpläne mit Produktionsadresse.
39 Prüffälle (`achtpruefung`, `siebtpruefung`, `loeschung-widerruf`) erfüllt, darin 3 `test.fail`. Echter Stapel mit Migration: Abschnitte 17, 19
bis 22. Migration, Rückbau und erneutes Einspielen unmittelbar in der Datenbank geprüft. `checkLocale` für 7 Sprachen ohne Befund.

**Nicht gelaufen**, weil die gemeinsame Sperre für Browserläufe über Stunden belegt war: die Abschnitte 5, 6, 12, 13, 15, 16 und 18 am Stapel, die übrigen
Dateien `*sofortkorrektur*`, `health*`, `sync*`, `legal*`, die ganze Telefonreihe und `npm run lint`. Darum ist Folgendes nur gelesen oder
auf Ebene der Datenbank geprüft: die ausgelieferte App im Browser gegen die Migration, die getrennten Knöpfe, S3, S4 und S6 am Stapel.
Vor der Auslieferung nachholen, zusammen mit der Prüfung der Abhilfen zu A1 und A2.
