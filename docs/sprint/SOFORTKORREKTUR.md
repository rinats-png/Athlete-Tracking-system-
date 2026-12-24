# Sofortkorrektur der ausgelieferten Fassung

Zweig `cloud/sofortkorrektur`, abgezweigt von `main` (`fcb5f5c8`). Vorbereitet, **nicht ausgeliefert, nicht
eingemischt, nicht abgenommen**. Kein Schemawechsel, keine neue Bibliothek, keine Migration. Nur mit
erfundenen Angaben und nachgestelltem Server geprüft.

## 1. Gesundheitsabgleich im Team (TW-a)

Die Zeilen auf dem Server hängen an eigenem Konto und Personenkennung. Im Team heisst die erste Person auch
`athlete-1`; ihr Einwilligungsstand überschrieb beim Abgleich den eigenen.

**Korrektur:** `syncHealthOnce` sendet nur, wenn der Bestand erkennbar der eigene ist. Nichts wird gelesen
oder geschrieben, wenn `my_pool_owner` ein fremdes Konto nennt oder nicht antwortet, wenn der Stand des
Dokumentenabgleichs oder der Team-Vermerk (`kydon.team.store`, übersteht das Abmelden) ein fremdes Konto
nennt, oder wenn es **keinen Stand** gibt (Meldung `health.key.unknownStore`).

**Folgen:**
- Teammitglieder haben, solange sie im Team sind, **keine** Zweitschrift ihrer Gesundheitsdaten, auch wer
  seinen Bestand mitgenommen hat. Teaminhaber sind nicht betroffen.
- **Wer die Synchronisierung nie eingeschaltet hat oder abgemeldet war, muss sie erst einmal ausführen.**
  Das lädt auch die Messwerte hoch. Betreiberfrage, ob das so bleiben soll.
- Wer sich im Team abgemeldet, das Team verlassen und den Bestand behalten hat, bleibt für den
  Gesundheitsabgleich gesperrt, bis der Bestand ersetzt oder «alles löschen» gewählt wird.
- Schon Überschriebenes wird nicht zurückgeholt.
- **Rest:** Wer sich noch mit der alten Fassung im Team abgemeldet und das Team verlassen hat, hat keinen
  Vermerk. Nach dem nächsten Dokumentenabgleich sieht der Bestand wie der eigene aus.
- **Nicht behoben, neu gesehen:** In derselben Lage lädt der **Dokumentenabgleich** den Team-Bestand ins eigene
  Konto (nach dem Abmelden fehlt ihm der Stand, er ersetzt nichts). Eigener Auftrag.

## 2. Kommazahlen

- Alle `type="number"` sind durch `NumberInput` ersetzt: Komma und Punkt gelten, Unlesbares bleibt stehen und
  wird gemeldet. Bei ganzen Zahlen wird 7,5 gemeldet statt gespeichert. Felder, die sofort speichern, geben
  nichts ausserhalb der Grenzen weiter.
- Anders als auf `cloud/b-ganzzahlfelder` ist es **ein** schlankes Feld; der Zweig liegt 1935 Commits vor
  `main` und liess sich nicht übernehmen.
- **Rettung beim Laden** (`salvage.ts`, ersetzt die grobe Rettung): Angefasst wird nur die beanstandete Stelle.
  Unmögliche Zahl → leer, zu langer Text → gekürzt, sonst geht der kleinste betroffene Eintrag beiseite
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
  nichts verloren). Der nächste Abgleich kann ein Dokument ohne den beiseitegelegten Eintrag hochschreiben.
- Schon falsch gespeicherte Werte innerhalb der Grenzen (7,5 als 75) sind nicht erkennbar.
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

Keine Selbstabnahme.

- Betroffene Fälle (`sofortkorrektur`, `persistence`), Telefonprofil gegen den Produktionsbau: 21 grün.
- **Offen:** Die ganze Telefonreihe ist nach den Nachbesserungen nicht durchgelaufen (auf Anweisung abgebrochen).
  Vor den Nachbesserungen: 1625 grün, 0 rot, 7 übersprungen.
- Bauschalter wie in `.env.example`, als Server eine Platzhalter-Adresse. Ohne Schalter sind 70 Fälle rot, auf
  `main` dieselben.
- `npm run lint`, `checkLocale` (7 Sprachen), Regel- und Geheimnisprüfung: ohne Befund.
- `npm run security` ist **rot**: `npm audit` meldet Funde in Abhängigkeiten, die dieser Zweig nicht ändert.
- Nicht geprüft: Tablet, Quer- und Desktopprofil, Safari, Firefox, Handy-Tastaturen, echter Supabase-Stapel.
  Die neuen Texte hat niemand muttersprachlich gelesen. Nicht jedes umgestellte Feld hat einen eigenen
  Komma-Prüffall.
