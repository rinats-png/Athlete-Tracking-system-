# Architekturprüfung des Abgleichs

Stand: 23.12.2026, geprüft am Commit `1295f6b8` (Zweig `cloud/p0-nachtrag`).
Dieser Stand enthält drei Abgleich-Migrationen, die `cloud/integration` beim
Prüfbeginn noch nicht hatte; umgekehrt fehlen ihm einige Commits von dort.

**Stufe 1** ist die eigene Liste, geschrieben nur aus Code und Migrationen, vor dem
Blick in `docs/offen.md`, Sprintberichte, Prüffälle mit Fundkommentaren und
Commit-Texte. Einschränkung: Kommentare im Produktcode («DER FEHLER, DEN DAS
BEHEBT …») nennen frühere Fehler; sie liessen sich beim Lesen nicht vermeiden.

**Belegarten:** *ausgeführt* = Fall in `tests/datenregeln.spec.ts` gegen den
nachgebauten Server; *nur gelesen* = aus dem Code geschlossen, nicht ausgeführt.
Der Nachbau belegt Entscheidungen der App, nicht das Verhalten der Datenbank.

## Das heutige Modell

| Teil | Ort | Aufgabe |
|---|---|---|
| Bestand | `kydon.data.v1` | alle Daten, dazu Löschmarken mit Zähler `n` |
| Gemeinsamer Stand | `kydon.sync.base.v1` | je Datensatz Fingerabdruck und Revision, Lesestand, offene Fragen |
| Laufzustand | `kydon.sync.v1` | letzter Abgleich, vorgemerkte Personenlöschungen, `halfway` |
| Gesundheitsstand | `kydon.health.sync.v1` | je verschlüsselter Zeile die gesehene Fassung |
| Zweitschrift | IndexedDB | gedrosselte Kopie des Bestands |
| Server | `athlete_documents`, `athlete_series`, `health_entries` | Dokument je Person, Zeile je Eintrag, verschlüsselte Zeilen |

Ein Lauf liest zuerst den Zähler des Bestands, dann Köpfe, Dokumente und Zeilen
seit dem Lesestand. Er vergleicht je Datensatz **drei Stände** (gemeinsam, hier,
dort). Hat nur eine Seite geändert, gilt sie; haben beide geändert, fragt die App.
Geschrieben wird mit erwarteter Revision (Dokument: Bedingung in der Abfrage,
Zeilen: `push_series`). Eine Warteschlange gibt es nicht: Offen ist, was vom
gemeinsamen Stand abweicht.

Die Gesundheitsschicht hat ein **zweites Verfahren**: Zeitstempel der Einträge
statt gemeinsamer Fingerabdrücke, `updated_at` der Zeile statt Revision, keine Fragen.

## Strukturelle Ursachen nach Schwere

### U1. Zwei Verfahren für dieselbe Aufgabe: Gesundheitsangaben kennen keinen Konflikt

`src/lib/health/sync.ts`, `newer()` und `mergeHealth()`: Haben zwei Geräte denselben
Eintrag geändert, gewinnt der spätere Zeitstempel des **Geräts**. Es entsteht keine
Frage und keine Sicherung. Beim Löschen setzt `bury` in `healthSync.ts` den Vermerk
für nicht erfragte Zeilen ohne Bedingung auf deren Fassung.

- A und B ändern denselben Symptomtag, die Uhr von B geht vor: Die Fassung von A
  steht danach auf keinem Gerät mehr. *Ausgeführt, verletzt.*
- A löscht, B hat inzwischen geändert: Die Änderung von B verschwindet. *Ausgeführt, verletzt.*

### U2. «Von diesem Gerät geschrieben» gilt als Beweis für «kenne ich»

`sync.ts` im Vergleich der Dokumente (`head.device_id === this.device`),
`syncSeries.ts` (`row.own && before`), dieselbe Annahme bei Personenlöschungen
(`documentSeen`, `rowsSeen`). Gedacht ist sie für verlorene Antworten. Geprüft wird
nur der **Urheber**, nicht der **Inhalt**. Steht der Gerätespeicher auf einem älteren
Stand, hält das Gerät seinen alten Wert für die neuere Änderung und überschreibt.

- Speicherstand merken, ändern, abgleichen, Stand zurückspielen, abgleichen: Der
  Server trägt wieder den alten Wert, ohne Frage. Zeitreihe und Dokument *ausgeführt, verletzt.*
- Gegenprobe: Hatte ein anderes Gerät geschrieben, bleibt der neue Wert. *Ausgeführt, eingehalten.*
  Der Unterschied ist allein die Gerätekennung.

Unsicher: wie oft das vorkommt. Denkbar sind zurückgespielte Gerätesicherungen,
kopierte Browserprofile und ein Absturz, bevor der Browser den Speicher auf die
Platte schrieb. Keiner dieser Wege wurde an einem echten Gerät nachgestellt.

### U3. Der Server erzwingt die Regeln nicht

Die Revision prüft beim Dokument nur die Abfrage der App. Die RLS-Regeln
(`20260925110000_teams.sql`) erlauben weiter jedes `update` ohne Bedingung, und
frühere Fassungen bleiben nirgends erhalten.

- Eine alte App schreibt ihr ganzes Dokument: Die Änderung von B verschwindet auch
  auf B, denn B hält sie für abgeglichen und den alten Stand für neu. *Ausgeführt, verletzt.*
- Die Abweisung alter Fassungen (426) gibt es nur im Client. *Nur gelesen.*

### U4. Eine Aussage über mehrere Tabellen, geprüft in getrennten Anfragen

Personenlöschung (`sync.ts`, `push`): Erst werden neue Zeilen gesucht, dann wird der
Grabstein gesetzt. Seine Bedingung nennt nur die Revision des Dokuments; der Auslöser
leert aber auch alle Zeilen.

- B speichert zwischen beiden Anfragen eine Einheit: Sie ist danach auf dem Server und
  auf B weg, ohne Frage und ohne Sicherung. *Ausgeführt, verletzt.* Das Zeitfenster ist
  eine Anfrage lang, also selten.

### U5. Löschen und Zurückholen: drei verschiedene Regeln

Dokumentbereiche vergleichen Zähler (`decide`, `tm.n > mm.n`), Zeitreihen den
gemeinsamen Stand (`tombstone`), die Gesundheitsschicht Vermerke und Zeitpunkte. Ein
Zähler, den jedes Gerät für sich hochzählt, sagt nicht, wer was gesehen hat.

- A löscht eine Messung und macht es rückgängig (n = 2), B löscht sie wirklich
  (n = 1): Die Messung kommt auf B zurück, ohne Frage. *Ausgeführt, verletzt.*

### U6. Der Gerätezustand hat keine gemeinsame Klammer

Bestand, gemeinsamer Stand, Laufzustand und Gesundheitsstand sind getrennte
Schreibvorgänge. Dafür gibt es Hilfszeichen (`halfway`, `unsure`, `legacy`, `recalled`),
jedes für einen bestimmten Abbruch. `writeSyncState` und `write` in `healthRun.ts`
übergehen Speicherfehler still. Mehrere Reiter schreiben den ganzen Bestand; ohne
`navigator.locks` läuft auch der Abgleich ungesperrt.

- Seite nach jedem einzelnen Speicherschritt geschlossen: Dokument, Zeitreihe und
  Löschung bleiben richtig. *Ausgeführt, eingehalten.*
- Voller Speicher genau beim Laufzustand, zwei Reiter ohne Sperre: *nur gelesen, offen.*

Hier ist die Bauweise empfindlich, aber im geprüften Ablauf nicht falsch.

### Kleinere Punkte (nur gelesen)

- Fehlt der gemeinsame Stand und ist ein Feld auf einer Seite leer, gilt der
  vorhandene Wert: Ein bewusst geleertes Feld kann zurückkommen.
- Testtage und Einstellungen des Geräts gehen nicht in den Abgleich.
- Löschmarken sind auf 2000 begrenzt, Grabsteine verfallen nach 90 Tagen. Zeitreihen
  sichert `purged_through` ab, die Gesundheitsschicht fragt nach.

## Was gut ist und bleiben soll

- Vergabe der Revision auf dem Server unter Sperre; Uhren spielen bei Dokument und Zeitreihe keine Rolle.
- Offen ist der **Unterschied**, keine Warteschlange, die verloren gehen könnte.
- `push_series`: Bedingung je Zeile, Wiederholung liefert `same`, keine Doppel.
- Frage statt Überschreiben bei Dokument und Zeitreihe.
- Jeder Lauf ist an Konto, Bestand und Epoche gebunden.
- Unlesbares und Neueres bleibt unberührt liegen; ein unvollständiger Lauf meldet sich nicht als abgeglichen.
- Das Einwilligungsgedächtnis wächst nur; ein Widerruf überlebt alte Geräte.

Ausgeführt und eingehalten: fünf Geräte gleichzeitig, Abbruch nach jedem
Speicherschritt, jede Anfrage einmal verloren, ohne Netz, mit Fehler 500 oder mit
geschlossener Seite, zweites Konto am selben Gerät, Widerruf gegen ein Gerät ohne Netz.
