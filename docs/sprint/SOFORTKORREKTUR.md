# Sofortkorrektur der ausgelieferten Fassung

Zweig `cloud/sofortkorrektur`, abgezweigt von `main` (`fcb5f5c8`). Vorbereitet, **nicht ausgeliefert, nicht
eingemischt, nicht abgenommen**. Kein Schemawechsel, keine neue Bibliothek, keine Migration. Nur mit
erfundenen Angaben und nachgestelltem Server geprüft.

## 1. Gesundheitsabgleich im Team (TW-a)

Die Zeilen auf dem Server hängen an eigenem Konto und Personenkennung. Im Team heisst die erste Person auch
`athlete-1`; ihr Einwilligungsstand überschrieb beim Abgleich den eigenen.

**Korrektur:** `syncHealthOnce` liest und schreibt nichts, wenn `my_pool_owner` ein fremdes Konto nennt oder
auf dem Gerät noch ein fremder Bestand liegt (Stand des Dokumentenabgleichs). Meldung `health.key.team`.

**Folgen:**
- Teammitglieder haben, solange sie im Team sind, **keine** Zweitschrift ihrer Gesundheitsdaten, auch wer
  seinen Bestand mitgenommen hat. Teaminhaber sind nicht betroffen.
- Nach dem Austritt geht der Abgleich erst wieder, wenn die Dokumente einmal abgeglichen sind.
- Schon Überschriebenes wird nicht zurückgeholt.
- **Restlücke:** Wer abgemeldet war (der Stand ist dann gelöscht), inzwischen das Team verlassen hat und vor
  dem ersten Dokumentenabgleich auf «Gesundheit abgleichen» drückt, hat noch den Team-Bestand auf dem Gerät.
  Das erkennt die Sperre nicht.

## 2. Kommazahlen

- Alle `type="number"` sind durch `NumberInput` ersetzt: Komma und Punkt gelten, Unlesbares bleibt stehen und
  wird gemeldet. Bei ganzen Zahlen wird 7,5 gemeldet statt gespeichert. Felder, die sofort speichern, geben
  nichts ausserhalb der Grenzen weiter.
- Anders als auf `cloud/b-ganzzahlfelder` ist es **ein** schlankes Feld; der Zweig liegt 1935 Commits vor
  `main` und liess sich nicht übernehmen.
- **Rettung beim Laden:** Unmögliche Zahlen an Stellen, die leer sein dürfen, werden geleert; der Rest des
  Bestands bleibt. Ein Hinweis nennt Eintrag, Feld und Wert. Gespeichert wird erst mit der nächsten Änderung.

**Der Mangel ist grösser als gemeldet.** Auf `main` kostet eine einzige Zahl ausserhalb der Grenzen nicht nur
den Testtag: Die Rettung in `parseStoredData` behält je Person nur Profil, Gewichte, Termine und Ergebnisse.
Alle Testtage, Tagebuch, Training, Pläne, Gesundheitsangaben und Notizen fallen weg (nachgestellt mit 215 °C).

**Nicht rettbar:** Wer nach dem Verlust noch etwas gespeichert hat, hat Bestand und Zweitschrift in IndexedDB
überschrieben.

**Offen (nicht Teil dieser Korrektur):**
- Ist ein Wert falsch, wo leer **nicht** erlaubt ist (etwa Wiederholungen im Krafttraining, Minuten eines
  Testtags), wirkt weiter die alte, grobe Rettung. Sie sollte den Rest behalten; eigener Auftrag.
- Schon falsch gespeicherte Werte innerhalb der Grenzen (7,5 als 75) sind nicht erkennbar.
- In freiwilligen Feldern gilt Unlesbares als leer; es ist am Feld gemeldet, hält das Speichern aber nicht auf.

## 3. Löschung und Widerruf erreichen den Server nie (nur gemeldet)

Bestätigt durch Lesen des Codes: Geholt wird nur, was **jünger** ist als der letzte Abgleich
(`healthSync.ts`), als gelöscht gilt nur, was **älter** ist (`planHealthPush`). Die Menge der Grabsteine ist
immer leer. Nach Löschen oder Widerruf bleiben die verschlüsselten Zeilen (Art. 9) auf dem Server und kommen
auf ein neues Gerät zurück. Von Hand hilft nur «Zweitschrift löschen» (entfernt alles).

- **Aufwand:** Die naheliegende Behebung ist klein (zweite Abfrage aller Kennungen ohne Inhalt, Prüffälle).
- **Risiko: hoch.** Sobald Grabsteine wirken, löscht «fehlt hier» auf dem Server. Jeder unvollständige Bestand
  (grobe Rettung aus Abschnitt 2, Team-Restlücke, geleerter Speicher mit erhaltenem Abgleichstand) löschte dann
  echte Daten auf allen Geräten. Sicher ist nur eine ausdrückliche Löschmarke je Eintrag, wie im Umbau auf den
  `cloud/p0-*`-Zweigen; das ist kein kleiner Eingriff.

## Prüfungen

Keine Selbstabnahme.

- Telefonprofil gegen den Produktionsbau: **1625 grün, 0 rot, 7 übersprungen**, darunter
  `tests/sofortkorrektur.spec.ts` (6). Bauschalter wie in `.env.example`, als Server eine Platzhalter-Adresse.
  Ohne Schalter sind 70 Fälle rot, auf `main` dieselben.
- `npm run lint`, `checkLocale` (7 Sprachen), Regel- und Geheimnisprüfung: ohne Befund.
- `npm run security` ist **rot**: `npm audit` meldet Funde in Abhängigkeiten, die dieser Zweig nicht ändert.
- Nicht geprüft: Tablet, Quer- und Desktopprofil, Safari, Firefox, Handy-Tastaturen, echter Supabase-Stapel.
  Die neuen Texte hat niemand muttersprachlich gelesen. Nicht jedes umgestellte Feld hat einen eigenen
  Komma-Prüffall.
