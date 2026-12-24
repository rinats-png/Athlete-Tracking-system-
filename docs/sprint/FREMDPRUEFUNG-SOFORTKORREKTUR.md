# Fremdprüfung der Sofortkorrektur

Geprüft: `cloud/sofortkorrektur` (`7f73d255`) gegen `main` (`fcb5f5c8`). Prüfer hat nicht mitgebaut und keinen
Produktcode geändert. Nur erfundene Angaben, nachgestellter Server, Bau mit Platzhalter-Adresse.

**Urteil: nein, so nicht ausliefern.** Zwei Prüffälle, die auf `main` grün sind, sind rot. Fremde
Gesundheitsangaben gelangen nach einem Kontowechsel weiter ins falsche Konto, und die Rettung kann einen Widerruf aufheben.

## Lauf

Ganze Telefonreihe, einmal, `npx playwright test --project=phone --trace off`: Exitcode 1, 1626 bestanden, **2 rot**,
7 übersprungen. Beide roten Fälle einzeln wiederholt: hier rot, auf `main` grün. `npm run lint` ohne Befund.
`scripts/cloud/bau.sh` fehlt auf dem Zweig; benutzt wurde die Fassung von `cloud/abnahme-abgleich`, nicht eingecheckt.
Während der Reihe liefen zeitweise eigene Prüffälle mit.

## Befunde

Die Fälle 1 bis 9 stehen in `tests/abnahme-sofortkorrektur.spec.ts` als `test.fail`: Sie beschreiben das Soll und
melden sich, sobald der Mangel behoben ist. Ohne die Markierung sind alle neun rot.

| Nr. | Schwere | Befund | Gegenüber `main` |
|---|---|---|---|
| 1 | hoch | **Kontowechsel auf gemeinsamem Gerät.** A meldet sich gewöhnlich ab (Bestand bleibt, Stand weg, kein Team-Vermerk). B meldet sich an, die Meldung schickt B zur Synchronisierung. Danach steht `pool` auf B, und der Gesundheitsabgleich schreibt die Angaben und den Einwilligungsstand von A in das Konto von B. Schon der Dokumentenabgleich davor lädt den Bestand von A im Klartext dorthin. Die Meldung «Erst dann ist klar, wessen Daten …» stimmt nicht: Der Abgleich prüft den Eigner nicht. | Schaden bestand schon, die Sperre verhindert ihn nicht |
| 2 | hoch | **Zu langer Text wird gekürzt, auch wo das den Inhalt zerstört.** Ein Foto über 160 000 Zeichen bleibt mit mitten abgeschnittenen Bilddaten im Bestand. Rot: `health-photos.spec.ts:68`, `trainingFocus.spec.ts:171` (dort ist Kürzen vertretbar, der Fall wäre dann bewusst zu ändern). | neu |
| 3 | hoch | **Ein unlesbarer Widerruf wird zur gültigen Einwilligung.** `athlete.consent.withdrawnAt` fällt auf die Vorgabe `null`, `grantedAt` bleibt: Status «erteilt», auch bei bekannt Minderjährigen. Auslöser ist ein beschädigter Bestand oder eine Importdatei. | neu, `main` setzte auf «fehlt» |
| 4 | mittel | **Gesundheitsangaben ohne lesbare Einwilligung werden übertragen.** Nach der Rettung fehlt die Einwilligungszeile, die Einträge bleiben, und `syncHealthOnce` prüft keine Einwilligung. Übertragen wird verschlüsselt, ins eigene Konto. | Weg neu (vorher waren die Einträge weg), fehlende Prüfung alt |
| 5 | mittel | **Der Widerruf löscht Beiseitegelegtes nicht.** Einträge der Kategorie bleiben im Klartext unter `kydon.quarantine.v1`, in der App nicht sichtbar. Ebenso bleibt beim Verlassen eines Teams Beiseitegelegtes aus dem Team liegen (`replacePool` räumt es nicht; gelesen, nicht nachgestellt). | neu |
| 6 | mittel | **Abgleich nach der Rettung kostet den heilen Eintrag auf dem Server.** Ist nur die Fassung auf dem Gerät beschädigt, schreibt der nächste Abgleich das Dokument ohne den Eintrag über die heile Fassung. Nachgestellt mit einem Körperwert; Pläne, Ergebnisse und Termine liegen im selben Dokument. Der Bericht des Erbauers nennt es als offen. | besser als `main`, Vorgabe (c) nicht erfüllt |
| 7 | mittel | **«Neue Phrase» löscht die Zweitschrift ohne Ersatz**, wenn der Bestand unbekannt oder ein Team-Bestand ist: `resetHealthKey` räumt den Server, das erneute Hochladen ist danach gesperrt. Der Text verspricht das Gegenteil. Nachgestellt ohne Stand. | ohne Stand neu |
| 8 | niedrig | **Beiseitelegen bei fast vollem Speicher sperrt jedes Speichern**, auch wenn der gerettete Bestand Platz hätte. Eingaben gelten dann nur für die Sitzung. | neu |
| 9 | niedrig | **Grenzen gelten nicht in allen Feldern, die sofort speichern.** `NumberField` übergibt kein `strict`: Tagebuchgewicht 824 steht im Bestand und wird beim nächsten Laden geleert. Betroffen nach dem Code auch Schlaf, Grösse, Puls, Erinnerungen. Der Bericht des Erbauers behauptet das Gegenteil. | milder als `main`, dort kostete es den Bestand |
| 10 | niedrig | «10.000» wird als 10 gelesen, auch bei Schritten; der Kommentar verspricht «nichts wird umgedeutet». Gelesen, nicht im Bildschirm nachgestellt. | nicht verglichen |

## Zu den einzelnen Fragen

- **(a) Team-Sperre:** Ohne Stand geht keine einzige Abfrage an Tabellen hinaus. Im Team, nach Austritt und nach
  Abmelden mit Vermerk sperrt sie (Fälle des Erbauers, nachgelesen und grün). Lücke: Befund 1.
- **(b) Kommazahlen:** Komma und Punkt werden gelesen, kein `type="number"` ist übrig. Offen: 9 und 10.
- **(c) Rettung:** Über 300 Stellen des Demobestands mit je elf falschen Werten: Nie fehlte mehr als der betroffene
  Eintrag. Das örtliche Laden ist damit deutlich besser als auf `main`. Offen: 2, 3, 6 und 8. Zeitreihen auf dem
  Server werden durch das Beiseitelegen nicht gelöscht (gelesen).
- **(d) Übertragung ohne Erlaubnis:** Der Gesundheitsabgleich löst **keinen** Dokumentenabgleich aus; mit bekanntem
  Stand greift er nur auf `health_entries` zu, auch bei abgeschalteter Synchronisierung. Messwerte gehen erst
  hinaus, wenn der Mensch die Synchronisierung selbst einschaltet und startet. Aber: Wer nur die verschlüsselte
  Zweitschrift wollte, muss nun einmal Messwerte, Tagebuch und Notizen unverschlüsselt hochladen, und die Meldung
  sagt das nicht. Eine Einwilligung prüft der Gesundheitsabgleich nirgends (Befund 4); auch der Dokumentenabgleich
  prüft den Status je Person nicht (wie auf `main`).
- **(e) Regressionen:** Befunde 2, 3, 5, 7 und 8.

## Nicht geprüft

Echter Supabase-Stapel, andere Geräteprofile, Safari, Firefox, Handy-Tastaturen, Übersetzungen auf Sprachgüte.
