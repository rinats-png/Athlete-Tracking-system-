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
- Unlesbares und Neueres bleibt unberührt liegen; ein unvollständiger Lauf meldet sich nicht als abgeglichen (Stufe 2 schränkt das ein: siehe U7, zwei Saaten).
- Das Einwilligungsgedächtnis wächst nur; ein Widerruf überlebt alte Geräte.

Ausgeführt und eingehalten: fünf Geräte gleichzeitig, Abbruch nach jedem
Speicherschritt, jede Anfrage einmal verloren, ohne Netz, mit Fehler 500 oder mit
geschlossener Seite, zweites Konto am selben Gerät, Widerruf gegen ein Gerät ohne Netz.

---

# Stufe 2: Abgleich mit den bekannten Fällen

**Nachtrag zum Stand `cb9d3087`:** Der Bearbeiter hat inzwischen U4 am Gerät (Y8) und U7 (Y6, Y7) behoben, mit meinen
Fällen nachgemessen; auch die drei Saaten unten sind dort grün. U1, U2, U3 und U5 bestehen weiter. Die Tabellen
unten beschreiben `1295f6b8`.

Gelesen nach dem Commit der Stufe 1: `docs/offen.md`, die Berichte zu Gegenprüfung,
Browserprüfung und Realprüfung, die Fremdprüfung (`cloud/abnahme-abgleich`), die
Vorschläge von `cloud/s-supabase` und die Commit-Texte zum Abgleich.

## Was mir in Stufe 1 gefehlt hat

### U7. Dieselbe Sache bekommt auf jedem Gerät eine andere Kennung

Einen Tagebuchtag gibt es je Person genau einmal. Trotzdem vergibt jedes Gerät dafür eine
zufällige Kennung. Aus **einem** Tag werden zwei oder drei Zeilen, und ein eigener Weg in
`reconcileSeries` legt sie wieder zusammen: zwei Zeilen schreiben, eine Kennung löschen,
die offene Frage umhängen. Dieser Weg ist nicht atomar, und die Prüfung `expected` greift
nicht, weil es für den Server verschiedene Zeilen sind.

- Drei Geräte tragen denselben Tag ein, zwei gleichzeitig: Ein Wert steht danach nirgends mehr. *Ausgeführt, verletzt.*
- Gegenprobe: Derselbe Ablauf mit **einer Kennung aus dem Datum** hält. Auch Y6 (beide Antworten)
  und Y7 der Fremdprüfung werden damit grün, ohne eine Zeile Produktcode. *Ausgeführt.*

- Drei **neue** Funde aus 1000 frischen Zufallsläufen auf `1295f6b8` (Saat ab 7000001) betreffen alle einen
  Tag unter zwei Kennungen: 7000497 verliert ein Gewicht, 7000439 und 7000749 melden «abgeglichen», obwohl
  der Tag verschieden ist. Mit der Datumskennung sind alle drei weg. *Ausgeführt.*

**Einschränkung:** Auf dem späteren Stand `cb9d3087` half die Datumskennung im Vergleich über 1000 Saaten nicht mehr
erkennbar (13 rote ohne, 11 mit, davon 7 neue). U7 erklärt die Fälle hier, aber nicht alle Verluste an Tageswerten.

## Zuordnung

«Behoben» gibt den Stand der Berichte wieder; selbst nachgestellt habe ich nur Y2 bis Y8.

| Bekannter Fall | Stand | Ursache |
|---|---|---|
| Y2 bis Y5: Kopf und Inhalt aus zwei Anfragen, fremde Fassung für die eigene gehalten | behoben (`1295f6b8`) | **U2** mit U4 |
| Gesendet, Antwort verloren, gelöscht: kam zurück (`505c37fa`) | behoben | **U2**: Es fehlt die Notiz, was gesendet wurde |
| Y6, Y7: derselbe Tag auf drei Geräten | offen | **U7** |
| Szenario 12, G3, `874f54c7`: Tag unter zwei Kennungen, Abbruch, falsche Fassung der Frage | behoben | **U7** |
| Y8 «während die Löschung hochgeht» | offen | **U4** |
| Y8 «nacheinander» | behoben (`1295f6b8`), von mir mit ein bis vier Läufen nachgestellt | **U4**: Frage und Lesestand getrennt |
| Gegenprüfung 7: zwei Löschungen, kommt nie zur Ruhe | behoben | **U5** |
| Szenario 22, FP5: Löschung vergessen beim Abmelden oder Neubeginn | behoben | **U6**: Löschvormerkung ausserhalb des Bestands |
| Gegenprüfung 11, M5, M6, M9: voller Speicher | behoben oder in Nachprüfung | **U6** |
| Gegenprüfung 1 und 6: Räumen während eines Laufs | behoben | **U6**, jetzt durch die Epoche gebunden |
| 20d: «Alles abgeglichen» trotz gescheitertem Räumen | behoben | **U6** |
| W3, E1, E7, E8, U2, N1, N10 der Fremdprüfung: Uhr entscheidet über Einwilligung | behoben, zwei Reste nur neben der alten App | **U1**: zweites Verfahren mit Gerätezeit |
| C2, C8: «Endgültig löschen» und Zeitstempel | behoben | **U1** |
| W4: alter Schlüssel nach neuer Phrase | behoben | **U1** mit U4 |
| P10: Person gelöscht, deren Befund das Gerät nicht kennt (gemessen von `cloud/s-supabase`) | offen | **U4** mit U1 |
| Nach halber Kontolöschung lädt ein Gerät wieder hoch | offen, Entwurf liegt vor | **U4**: Löschung und Anmeldung in getrennten Schritten |
| E6, E8, S7, M3: alte App verliert Widerruf oder Löschung | offen, Konzept liegt vor | **U3** |

## Was meine Ursachen nicht erklären

Diese Fälle haben andere Gründe und brauchen Einzelbehebungen. Fast alle sind behoben.

- **Eingabe bei der falschen Person** (FP6, FP9, FP12 bis FP15, Z1 bis Z13, B1 bis B12): Oberfläche und Rückfall auf «den Ersten», nicht der Abgleich.
- **Nebenwege ohne Kontoprüfung** (FP1 bis FP4, FP11, T1, T3 bis T5): Kalender, Push, KI-Text, Export. Eigene Ursache «Bestand kennt sein Konto, Nebenwege fragen nicht», inzwischen durch das Tor geschlossen.
- **Freigaben an Trainer** (W7, E2, E3, E6 bei `healthShare`, S1, S6): Abschrift ohne Bindung an die Zusage.
- **Fassungswechsel im offenen Fenster** (V1, V4, L1, L2, H2, H3): Service Worker.
- **Lesbarkeit** (AB-1 bis AB-3): Leerwerte beim Zusammenführen.
- **Adresslänge** (20c): technische Grenze.

## Neu gegenüber den bekannten Fällen

In den gelesenen Unterlagen habe ich dazu nichts gefunden:

1. **U2 am älteren Gerätespeicher.** Behoben ist bisher nur der Weg Y2, nicht die Annahme dahinter.
2. **U1 bei den Einträgen selbst.** Bekannt waren Uhrfehler bei Einwilligungen, nicht der stille
   Verlust, wenn zwei Geräte denselben Eintrag ändern. Das widerspricht der Entscheidung N8
   (Konkurrierendes zeigen, Server-Revision statt Gerätezeit).
3. **U5 im Dokument:** Löschen gegen Rückgängig.
4. **Drei Saaten in `sync-zufall`** (7000439, 7000497, 7000749), siehe U7. Zwei davon widerlegen das Versprechen «abgeglichen».

## Antwort auf die Frage

Ja, es gibt gemeinsame Ursachen. Fast alle stillen Verluste im Abgleich selbst gehen auf
**eine** Schwäche zurück: Die App ersetzt den Beleg «diese Fassung habe ich gesehen» an
mehreren Stellen durch einen **Stellvertreter**: die Gerätekennung (U2), die Uhr (U1), einen
Zähler (U5), eine eben erst gestellte Anfrage (U4) oder eine zufällige Kennung (U7). Wo sie
Fingerabdruck und Revision wirklich vergleicht, hielt sie in allen meinen Fällen. Ein Neubau ist
deshalb nicht nötig; die Stellvertreter sind zu ersetzen
([KORREKTURVORSCHLAG.md](KORREKTURVORSCHLAG.md)).

**Vorbehalt:** Einige rote Saaten sind noch ungeklärt (siehe Nachtrag). Bis dahin ist nicht belegt, dass diese Liste der Ursachen vollständig ist.

# Nachtrag: die Regel «Beleg ist der Inhalt» (`ac5393c4`)

Der Bearbeiter hat die Stellvertreter durch **eine** Regel ersetzt: Ersetzt oder gelöscht wird nur, was die ersetzende Seite
nachweislich kannte, und Beleg ist der Inhalt. Die Richtung ist richtig. U2 und U5 sind damit behoben (nachgemessen),
U1 und U3 bleiben rot.

## Wo der Inhaltsbeleg trägt und wo nicht

| Lage | Trägt er? |
|---|---|
| Gleicher Inhalt, andere Herkunft: zwei Geräte tragen dasselbe ein, eines ändert danach | ja, der Inhalt war bekannt |
| Dort geändert und wieder zurückgestellt, hier geändert, alle Antworten angekommen | ja, ersetzt wird ein bekannter Wert. Dass dort jemand ausdrücklich zurückgestellt hat, erfährt niemand |
| Löschen hier, dort gelöscht und unverändert zurückgeholt | ja, dieselbe Folge wie bei A2 |
| **Gesendet, Antwort verloren, dort gesehen und bewusst zurückgestellt** | **nein** |

Im letzten Fall liest A wieder den alten Stand und hält das Gesendete für nie angekommen. Es schreibt ohne Frage darüber. Gemessen in
`tests/inhaltsbeleg.spec.ts`: 6 von 6 Fällen verloren (Tagebuch und Profil; geändert, neu eingetragen, geleert). Kommt die Antwort an,
sind alle 6 richtig.

**Folgerung:** Der Inhalt belegt, dass etwas bekannt **war**, nicht dass es seither unberührt ist. Ist Gesendetes offen, die Revision weiter und
dort steht wieder der alte Stand, ist beides möglich. Dann muss gefragt werden.

## Was die roten Saaten erklärt

| Saat | Ursache | Stand auf `ac5393c4` |
|---|---|---|
| 8000427, 8000604 | **Dauerhafte Blockade.** Ein Tag unter zwei Kennungen, danach Widerruf: `unread` in `syncSeries.ts` ist bei `reread` immer wahr, die zweite Zeile wartet endlos. Jeder Lauf auf jedem Gerät endet mit «unknown». Kleiner Fall: `tests/widerruf-tag.spec.ts` | rot |
| 8000428, sehr wahrscheinlich 8000326 und 8000854 | **U6.** Die Seite schliesst zwischen dem Speichern der Daten und des gemeinsamen Stands. Geholtes gilt danach als hier entstanden, anderswo Geleertes kommt zurück | rot |
| 8000037 | kein Verlust: Das Gerät hatte den Wert selbst ersetzt, die Prüfung ist zu streng | rot |
| 8000717 | Person gelöscht, während ihr Wert in einer offenen Frage stand. Vermutlich ebenfalls die Prüfung | rot |
| 8000152, 8000866, 8000993 | nicht untersucht | grün |
| 8000087, 8000454, 8000520 | **ungeklärt** | rot |

U6 wiegt also schwerer als oben eingestuft: Es führt zu Verlusten, nicht nur zu falschen Meldungen.
