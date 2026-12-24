# Sofortkorrektur der ausgelieferten Fassung

Zweig `cloud/sofortkorrektur`, abgezweigt von `main` (`fcb5f5c8`). Vorbereitet, **nicht ausgeliefert, nicht
eingemischt, nicht abgenommen**. Kein Schemawechsel, keine neue Bibliothek, keine Migration. Nur mit
erfundenen Angaben und nachgestelltem Server geprüft.

## 0. Nachbesserung nach der Fremdprüfung

Grundlage: `FREMDPRUEFUNG-SOFORTKORREKTUR.md` auf `cloud/abnahme-sofortkorrektur`. Alle Befunde 1 bis 9 zuerst
nachgestellt. Die Prüffälle stehen in `tests/abnahme-sofortkorrektur.spec.ts` ohne `test.fail`. Geändert wurde an
ihnen zweierlei: Der Fall zu Befund 6 vermerkt vorab, dass der Bestand dem Konto gehört (ohne Beleg geht
nichts mehr hinaus), und der Fall zu Befund 1 prüft zusätzlich die Dokumente. Der Rest der Datei ist neu.

| Nr. | Stand | Was jetzt gilt |
|---|---|---|
| 1 | behoben | Abschnitt 1. Kein Weg überträgt ohne belegte Zugehörigkeit. |
| 2 | behoben | Gekürzt wird nur beschreibender Freitext. Zu grosse Bilder und anderes: Feld leer, wo erlaubt, sonst Eintrag beiseite. Der Trainersatz im Schwerpunkt geht als Ganzes beiseite, wie auf `main`. |
| 3 | behoben | Eine Einwilligung gilt ganz oder gar nicht. Auch eine Zahl in `withdrawnAt` machte sie zu «erteilt», in beiden Arten von Einwilligung. |
| 4 | behoben | Einträge ohne gültige Einwilligung bleiben hier und werden gezählt. Ein beiseitegelegter Einwilligungsstand ersetzt den heilen auf dem Server nicht. |
| 5 | behoben | Widerruf löscht auch das Beiseitegelegte der Kategorie, Austritt das des Teams. Eigenes wird beim Beitritt zurückgestellt. |
| 6 | behoben, mit Rest | Stellen, die hier beiseiteliegen, behält der Server, solange hier nichts Neues eingetragen ist. Rest: Listeneinträge ohne Kennung. |
| 7 | behoben | «Neue Phrase» prüft vor dem Löschen, ob dieser Bestand überhaupt hinaus darf. |
| 8 | behoben, mit Rest | Der gerettete Bestand macht zuerst Platz. Reicht der Speicher auch dann nicht, gilt die Eingabe weiter nur für die Sitzung. |
| 9 | behoben | `NumberField` gibt nichts ausserhalb der Grenzen weiter. Ausnahme: die Testeingabe, die selbst prüft und sperrt. |
| 10 | behoben | «10.000» wird in Feldern ohne Nachkommastellen als nicht eindeutig gemeldet. In Feldern mit Nachkommastellen bleibt es 10. |

**Beim Beheben zusätzlich gefunden (gleiche Ursache wie Befund 1):** Check-ins gingen nach dem Kontowechsel **von
selbst** im Namen von B hinaus, weil der Schalter im Bestand steht. Ebenso liess sich eine Trainerfreigabe von
As Gesundheitsangaben in Bs Namen erteilen. Beide Wege prüfen jetzt die Zugehörigkeit. `report_plan_completion`
weist fremde Zuweisungen auf dem Server ab (gelesen, nicht nachgestellt).

## 1. Wem der Bestand gehört

Die Regel steht in `src/domain/storeOwner.ts`, der Vermerk unter `kydon.store.owner`. Er übersteht das Abmelden.
Geprüft wird vor dem ersten Zugriff auf eine Tabelle.

- **Belegt:** auf unberührtem Gerät angemeldet, mit diesem Konto abgeglichen, oder ausdrücklich bestätigt.
- **Unbekannt:** Nichts geht hinaus. Der Hinweis nennt die Namen im Bestand und bietet die Bestätigung an. Das ist
  eine Selbstauskunft, kein Nachweis.
- **Fremd:** Nichts geht hinaus, nichts wird ersetzt, kein Knopf umgeht es.
- **Team-Rest:** wie fremd. Damit ist auch die früher gemeldete Lücke zu, dass der Dokumentenabgleich nach Abmelden
  und Austritt den Team-Bestand ins eigene Konto lud.

**Die Pflicht zum Dokumentenabgleich vor der verschlüsselten Zweitschrift ist entfernt.** Es genügt die Zugehörigkeit;
der Gesundheitsabgleich greift nur auf `health_entries` zu.

**Folgen:**
- Wer angemeldet ist, aber nie abgeglichen hat, muss einmal bestätigen; ebenso, wer sich mit der alten Fassung
  abgemeldet hat, und nach einem Import ohne bisherigen Abgleich.
- Meldet sich nach der Umstellung **zuerst B** auf einem Gerät mit As altem Bestand an, gilt er danach auch für A
  als fremd. Ausweg: Export, Gerät leeren, einlesen, bestätigen.
- Teammitglieder haben, solange sie im Team sind, keine Zweitschrift ihrer Gesundheitsdaten. Inhaber sind nicht betroffen.
- Was schon mit der alten Fassung in ein falsches Konto gelangt ist, lässt sich hier weder erkennen noch zurückholen.

## 2. Kommazahlen

- Alle `type="number"` sind durch `NumberInput` ersetzt: Komma und Punkt gelten, Unlesbares bleibt stehen und
  wird gemeldet. Bei ganzen Zahlen wird 7,5 gemeldet statt gespeichert. Felder, die sofort speichern, geben
  nichts ausserhalb der Grenzen weiter.
- Anders als auf `cloud/b-ganzzahlfelder` ist es **ein** schlankes Feld; der Zweig liegt 1935 Commits vor
  `main` und liess sich nicht übernehmen.
- **Rettung beim Laden** (`salvage.ts`, ersetzt die grobe Rettung): Angefasst wird nur die beanstandete Stelle.
  Unmögliche Zahl → leer, zu langer Freitext → gekürzt, zu grosses Bild → leer oder Eintrag beiseite, sonst geht der kleinste betroffene Eintrag beiseite
  (ausserhalb von Listen: das Feld auf Vorgabe). Personen werden nie entfernt.
- **Nichts wird gelöscht:** Die Ursprungswerte stehen unter `kydon.quarantine.v1`. Gelingt das Ablegen nicht,
  wird der Bestand nicht überschrieben. Der Dokumentenabgleich wertet ihr Fehlen nicht als Löschung.
  «Alles löschen» und das Löschen einer Person entfernen sie mit.

**Der Mangel war grösser als gemeldet.** Auf `main` kostet eine einzige unzulässige Angabe alle Testtage,
Tagebuch, Training, Pläne, Gesundheitsangaben und Notizen (nachgestellt mit 215 °C).

**Nicht rettbar:** Wer nach dem Verlust noch etwas gespeichert hat, hat Bestand und Zweitschrift in IndexedDB
überschrieben.

**Offen:**
- Beiseitegelegtes lässt sich in der App **nicht ansehen oder zurückholen** und steht nicht im Export. Der
  Hinweis erscheint nur beim Laden, bis zum ersten Speichern.
- Ein Serverdokument mit einem unzulässigen Wert weist `parseAthlete` weiter als Ganzes ab (lokal geht dabei
  nichts verloren).
- Schon falsch gespeicherte Werte innerhalb der Grenzen (7,5 als 75) sind nicht erkennbar.
- Die Peak Week hat keine eigene Einwilligungskategorie und geht verschlüsselt ins eigene Konto. Der
  Dokumentenabgleich prüft den Einwilligungsstand je Person nicht (wie auf `main`).
- In freiwilligen Feldern gilt Unlesbares als leer; es ist am Feld gemeldet, hält das Speichern aber nicht auf.

## 3. Löschung und Widerruf erreichen den Server nie (nur gemeldet)

Bestätigt durch Lesen des Codes: Geholt wird nur, was **jünger** ist als der letzte Abgleich
(`healthSync.ts`), als gelöscht gilt nur, was **älter** ist (`planHealthPush`). Die Menge der Grabsteine ist
immer leer. Nach Löschen oder Widerruf bleiben die verschlüsselten Zeilen (Art. 9) auf dem Server und kommen
auf ein neues Gerät zurück. Von Hand hilft nur «Zweitschrift löschen» (entfernt alles).

- **Aufwand:** Die naheliegende Behebung ist klein (zweite Abfrage aller Kennungen ohne Inhalt, Prüffälle).
- **Risiko: hoch.** Sobald Grabsteine wirken, löscht «fehlt hier» auf dem Server. Jeder unvollständige Bestand
  (beiseitegelegte Einträge, Team-Rest, geleerter Speicher mit erhaltenem Abgleichstand) löschte dann
  echte Daten auf allen Geräten. Sicher ist nur eine ausdrückliche Löschmarke je Eintrag, wie im Umbau auf den
  `cloud/p0-*`-Zweigen; das ist kein kleiner Eingriff.

## Prüfungen

Keine Selbstabnahme; eine erneute unabhängige Prüfung steht aus.

- Ganze Telefonreihe, einmal, gegen den Produktionsbau, `--trace off`: Exitcode 0, **1653 bestanden, 0 rot,
  7 übersprungen**. Darin `health-photos.spec.ts:68` und `trainingFocus.spec.ts:171`, beide unverändert.
- `scripts/cloud/bau.sh` fehlt hier und wurde nur benutzt, nicht eingecheckt. Server: Platzhalter-Adresse, nachgestellt.
- `npm run lint`, `checkLocale` (7 Sprachen gegen Deutsch): ohne Befund.
- `npm run security` ist **rot**: `npm audit` meldet Funde in Abhängigkeiten, die dieser Zweig nicht ändert.
- Das Startpaket misst 1098 KB bei einer Grenze von 1100 KB: Es ist kaum noch Platz.
- Nicht geprüft: Tablet, Quer- und Desktopprofil, Safari, Firefox, Handy-Tastaturen, echter Supabase-Stapel.
  Die neuen Texte hat niemand muttersprachlich gelesen.
