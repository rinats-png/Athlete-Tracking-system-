# Korrekturvorschlag zum Abgleich

Stand: 23.12.2026. Grundlage: [ARCHITEKTURPRUEFUNG.md](ARCHITEKTURPRUEFUNG.md) (Ursachen U1 bis U7) und
[DATENREGELN.md](DATENREGELN.md) (R1 bis R10). Bezugsstand für neue Arbeit ist `cb9d3087`
(`cloud/p0-nachtrag`). Nichts aus diesem Vorschlag ist im Produktcode oder eingespielt.

## Kurz

**Kein Neubau.** Das Modell (drei Stände, Revision je Bestand, Frage bei Konkurrenz) trägt.

- **A, nur App:** kleine Schritte an vorhandenen Stellen. A3 ist noch nicht erprobt, für A7 liegt ein [gemessener Entwurf](ENTWURF-ABBRUCH.md) vor.
- **Nachtrag `ac5393c4`:** A1 und A2 hat der Bearbeiter inzwischen selbst gelöst. Neu sind A5 bis A7, darunter eine dauerhafte Blockade. Drei rote Saaten sind weiter ungeklärt.
- **B, eine Migration:** Person unteilbar löschen, späte Zeilen abfangen, Löschschutz fürs Konto. Entworfen und an allen 52 echten Migrationen gemessen.
- **C, bewusst später:** alte Fassungen abweisen, Dokument-Revision erzwingen. Eine frühere Fassung aufzubewahren, empfehle ich nicht.

«Heute ausgelieferte App» heisst hier: der Stand `origin/main` (Schema 42). Ob genau er ausgeliefert
ist, habe ich nicht geprüft, Zugriffe auf die Produktion sind untersagt.

## Was auf `cb9d3087` schon behoben ist

Mit meinen Fällen nachgemessen: Personenlöschung während einer Eingabe (U4), derselbe Tag auf drei
Geräten (U7), Y6 bis Y8 und die drei Saaten 7000439, 7000497, 7000749. **Noch rot:** älterer Gerätespeicher
(U2, zwei Fälle), Löschen gegen Rückgängig (U5), Gesundheitseinträge (U1, zwei Fälle), alte App (U3).

## A. Nur App

| Schritt | Ursache | Wird grün | Aufwand | Risiko |
|---|---|---|---|---|
| **A1** Die Gerätekennung gilt nicht mehr als Beleg | U2 | `datenregeln`: älterer Gerätespeicher, Zeitreihe und Dokument | 5 Zeilen | gering |
| **A2** Löschmarken gegen den gemeinsamen Stand werten | U5 | `datenregeln`: Löschen gegen Rückgängig | 9 Zeilen | gering, ändert eine Regel |
| **A3** Gesundheitseinträge: beide geändert erkennen | U1 | `datenregeln`: beide Gesundheitsfälle; P10 ohne das enge Fenster | mittel | mittel, **nicht erprobt** |

**A1.** `cb9d3087` hält das Gesendete schon fest (`sent`, `learned`). Daneben gilt aber weiter
«`device_id` ist meine, also kenne ich es», und das überstimmt die neue Notiz. Der
[Entwurf](entwurf-geraet.patch) entfernt diese Abkürzungen. Steht der Gerätespeicher auf einem älteren
Stand, wird dann gewöhnlich verglichen. Zwei Stellen mit der Gerätekennung bleiben: der Blick vor dem
Grabstein (ersetzt B1) und das Räumen nach dem Widerruf (dort richtig).

**A2.** Stand der Eintrag im gemeinsamen Stand, ist eine Löschung seither die jüngere Aussage.
**Folge:** Ein «Rückgängig», das kein anderes Gerät kannte, hält dessen Löschung nicht mehr auf. Hat jemand den Inhalt geändert, wird weiter gefragt.

**A3.** `healthSync.ts` merkt sich je Zeile die gemeinsame Fassung (`last[id].mine`, `last[id].at`).
Ist die hiesige ungleich `mine` **und** die dortige ungleich `at`, haben beide geändert. Heute entscheidet dann die Uhr.

1. Zuerst: Die unterlegene Fassung geht in die vorhandene Ablage des Ungesendeten, mit Meldung.
2. `bury` prüft immer `updated_at`; passt es nicht, liest der Lauf neu.
3. Vor dem Löschen einer Person: unbekannte Zeilen führen zur Frage. Verglichen werden nur Kennung und Zeitpunkt, also ohne Phrase.
4. Widerrufenes kommt in keine Ablage (R2 geht vor R1).

Die Gegenüberstellung nach N8 wäre der vollständige Weg und kostet mehr Oberfläche.

**Nicht empfohlen: Kennung aus dem Datum (U7).** Auf `1295f6b8` machte sie Y6, Y7 und drei Saaten grün. Seit `cb9d3087`
legt die App mehrere Kennungen selbst zusammen, und im Vergleich über dieselben 1000 Saaten bleibt kein klarer Gewinn: 13 rote Saaten ohne,
11 mit der festen Kennung, davon 7 neue. Körperwerte haben die Tageskennung schon heute und sind ebenfalls betroffen.

### Nachtrag zum Stand `ac5393c4`

A1 und A2 sind dort auf eigenem Weg erledigt; `entwurf-geraet.patch` gilt nur für `cb9d3087`. Begründung der neuen Schritte: Nachtrag in
[ARCHITEKTURPRUEFUNG.md](ARCHITEKTURPRUEFUNG.md).

| Schritt | Wird grün | Risiko |
|---|---|---|
| **A5** Blockade nach dem Widerruf: Eine schon verglichene Zeile darf bei `reread` nicht für immer als ungelesen gelten | `widerruf-tag`, 8000427, 8000604 | mittel. Im Entwurf ist die Bedingung nur entfernt; ob sie einen Fall schützt, muss der Bearbeiter sagen |
| **A6** Gesendetes offen und dort wieder der alte Stand: fragen | `inhaltsbeleg`, alle 12 Fälle | gering. Nach einer verlorenen Antwort gibt es manchmal eine Frage mehr |
| **A7** Abbruch zwischen Daten und gemeinsamem Stand erkennen | 8000428, wohl auch 8000326 und 8000854 | klein, [Entwurf](ENTWURF-ABBRUCH.md) gemessen |

**Überholt:** Der Bearbeiter hat A5 und A6 auf `4af5f4c2` selbst gelöst, an einer Stelle besser als dieser Entwurf ([Urteil](RANDLAGEN.md)). Nicht mehr verwenden.

A5 und A6: [entwurf-inhaltsbeleg.patch](entwurf-inhaltsbeleg.patch) gegen `ac5393c4`, 19 Zeilen dazu, 10 weg.

**Warnung zu A7:** Der naheliegende Weg, das Geholte vor dem Speichern zu vermerken, ist gefährlich. In meiner ersten Fassung wurden damit
56 von 1000 Saaten rot, weil der Vermerk etwas behauptet, das bei einem Abbruch noch nicht im Gerät steht. Eine zweite Fassung, die nur bei gleichem
Inhalt gilt, behob die drei Saaten, machte aber eine andere rot (9000054). Beides liegt deshalb nicht bei. Der dritte Weg, vormerken und erst durch den gespeicherten Bestand gültig, hält: [ENTWURF-ABBRUCH.md](ENTWURF-ABBRUCH.md).

**Gemessen, dieselben 1000 frischen Saaten ab 9000001 auf `ac5393c4`** (nachgebauter Server, ohne Bildschirm, keine Abnahme):

| | Rote Saaten |
|---|---|
| unverändert | 13: 9000028, 9000042, 9000054, 9000217, 9000255, 9000256, 9000340, 9000477, 9000483, 9000488, 9000642, 9000701, 9000834 |
| mit A5 und A6 | 8, **keine neu**. Behoben: 9000054, 9000255, 9000340, 9000483, 9000701 |

Dazu 13 Prüfdateien des Abgleichs mit A5 und A6: 270 grün. Fünf weitere halten jetzt und sind nur noch als erwartet rot markiert.
Die acht übrigen Saaten sind nicht einzeln untersucht; meist kommt Geleertes zurück, was zu A7 passt. Bildschirmfälle liefen mit A5 und A6 nicht.

**Nachgesehen auf `8c392e6a`:** `widerruf-tag` und `inhaltsbeleg` sind weiter rot, der Entwurf passt dort unverändert und macht beide grün. Von den
acht übrigen Saaten sind dort 9000042 und 9000642 grün. 8000087, 8000427, 8000428, 8000454 und 8000520 sind weiter rot.

**Einwilligung am Server erzwingen:** jetzt nicht nötig. Der Vergleich im Gerät schreibt nur gegen genau den gelesenen Widerruf, und `origin/main`
schreibt `sensitive_consents` gar nicht. Erst wenn eine App ausgeliefert ist, die ohne diesen Vergleich schreibt, bräuchte es den Zwang.

**Restfenster beim Löschen einer Person:** Am Gerät ist es nicht zu schliessen. Der Vorschlag des Bearbeiters, den Lesestand mitzuschicken, ist B1.

**Alte App neben A:** unverändert. `sent` und die Marken liegen im eigenen Speicher oder werden wie bisher gelesen.
**Rückweg:** App zurücknehmen; ein älterer Bau übergeht das zusätzliche Feld.

## B. Eine gemeinsame Migration

Entwurf: [entwurf-migration.sql](entwurf-migration.sql), zweimal ausführbar. Die drei Teile sind unabhängig, ändern
keine vorhandenen Daten und brauchen eine Freigabe des Betreibers.

| Teil | Ursache | Wirkung | Aufwand | Risiko |
|---|---|---|---|---|
| **B1** `delete_person` | U4 | prüft Dokument, Training und Gesundheitszeilen und löscht in einem Zug. Schliesst Y8 und P10 am Server | Funktion und App-Aufruf | gering |
| **B2** zwei Auslöser | U3, U4 | Was nach der Löschung für diese Person ankommt, wird als gelöscht abgelegt | klein | gering |
| **B3** Löschschutz | U4 | Nach der Kontolöschung schreibt kein Gerät zurück | Tabelle, 5 Auslöser, 3 Funktionen für die App und den Dienst, Edge Function | mittel: läuft bei jedem Schreiben |

**RLS:** `account_deletions` hat RLS ohne Regel und ohne Rechte, der Zugriff geht nur über Funktionen fürs eigene Konto.
`delete_person` läuft mit den Rechten des Aufrufers. `anon` darf nichts davon.

### Unterschiede zu den Entwürfen der anderen Sitzungen

- **`delete_person` (`cloud/s-supabase`):** übernommen, auch die Sperrfolge Dokument vor Zähler. Geändert: keine
  Ausnahme für Zeilen mit eigener Gerätekennung, denn das wäre U2 auf dem Server; Gesundheitszeilen kommen dazu; Serverzeit statt Gerätezeit.
- **Löschschutz (`cloud/b-zahlung-konto`):** Vermerk und Auslöser statt RLS-Regel übernommen. **Nicht tragfähig ist die Sperre über den Zähler in einer
  Transaktion.** Ein `UPDATE` hält seine Zeile schon, bevor der Auslöser wartet, und genau diese Zeile will die Löschung entfernen.
  Der Entwurf hier trennt darum zwei Anfragen: `begin_account_deletion` setzt den Vermerk und wartet laufende Schreiber ab, danach löscht
  `delete_account_data` unverändert. Folge: **Die Edge Function braucht einen Aufruf mehr**, anders als dort angenommen.
- **Preis der zwei Schritte:** Bricht es dazwischen ab, sind die Daten noch da, aber das Konto nimmt nichts an. Die App muss dann
  «erneut löschen» oder «Konto weiter nutzen» anbieten (`my_account_deletion`, `resume_account`).

### Gemessen

Lokales Postgres 16 mit **allen 52 Migrationen**; `auth`, `storage` und `cron` sind nachgebaut, PostgREST und Edge Functions fehlen.
Lastläufe mit acht Verbindungen auf einem Konto, also weit über dem Alltag.

| Messung | Ergebnis |
|---|---|
| Einzelfälle zu Prüfung, Rechten, fremdem Konto, unangemeldet | wie gewollt |
| Wettlauf Löschen gegen Gesundheitszeile, Einfügen und Ändern, beide Reihenfolgen | nie eine lebende Zeile bei gelöschter Person, nie ein verlorener Eintrag |
| Personen löschen unter Last, 15 s | rund 32 700 Vorgänge, 0 Verklemmungen |
| Konto löschen unter Last, zwei Schritte | 128 und 105 Läufe, 0 gescheitert, 0 mit Resten |
| Konto löschen unter Last, Zählersperre in einer Transaktion | 9 Läufe gelungen, **36 gescheitert** |
| Ohne B: Zeile der alten App nach der Personenlöschung | lebt weiter, Training und Gesundheit |
| Rückweg nach den Zeilen im Entwurf | Schema danach gleich wie zuvor |

**Bedingung:** Niemand schreibt `athlete_documents` per `upsert`. Das sperrte den Zähler vor dem Dokument und verklemmte
sich im Test. Heute tut es keine der beiden Apps; das gehört als Prüfung in die Regeln.

### Alte und neue App, alter und neuer Server

| | Server ohne B | Server mit B |
|---|---|---|
| **Heutige App** | wie heute | arbeitet weiter. Späte Zeilen einer gelöschten Person werden still zum Löschvermerk, statt das Paket scheitern zu lassen. Nach einer Kontolöschung scheitert ihr Abgleich, die Daten bleiben auf dem Gerät. Sie löscht selbst keine Personen am Server |
| **Neue App** | `delete_person` fehlt: Löschung vorgemerkt lassen, **nicht** auf den alten Weg ausweichen. `my_account_deletion` fehlt: «kein Vermerk» | voller Schutz |

Das Verhalten der heutigen App ist aus ihrem Code und den nachgestellten Anfragen abgeleitet, nicht mit ihr selbst gemessen.

**Rückweg:** steht im Entwurf. Zuerst eine App ausliefern, die `delete_person` nicht mehr ruft.

**Grenzen von B1:** Im Team gehören Dokument und Gesundheitszeilen verschiedenen Konten. Die Funktion sieht nur die Zeilen des
Bestandsinhabers, wie der vorhandene Auslöser auch. Ein Gerät ohne Phrase kennt keine Zeilen und wird immer gefragt.

## C. Bewusst später

| Was | Warum nicht jetzt |
|---|---|
| **Dokument-Revision am Server erzwingen** | Die neue App vergleicht schon unteilbar (`update … where revision =`). Es träfe nur die alte App, und die kennt keine Revision: Erzwingen hiesse, sie beim Schreiben abzuweisen. Nur das Schreiben abzuweisen, verlor in den Messungen von `cloud/s-supabase` einen Widerruf (V3) |
| **Alte Fassungen abweisen** (U3) | bleibt der richtige Weg, nach der Auslieferung und Variante B des dortigen Konzepts. Erst das schliesst den Fall «alte App überschreibt». Wie lange alte Fassungen leben und die kleinste Sperre: [ALTE-FASSUNGEN.md](ALTE-FASSUNGEN.md) |
| **Frühere Fassung aufbewahren** | nicht empfohlen: Sie enthielte auch Widerrufenes und Gelöschtes (R2) und bräuchte eigene Fristen und Regeln. Nach A und B gibt es keinen belegten Fall, den nur sie rettet, ausser der alten App |
| **Ein gemeinsames Verfahren für Gesundheit und Training** | Neubau. A3 schliesst den belegten Verlust |
| **U6, gemeinsame Klammer für den Gerätezustand** | Einzelbehebungen genügen: Laufzustand der Gesundheitsschicht über die Speicherreserve schreiben, Fehler beim Räumen melden |
| **Abmelden verschlüsselt** (`ENTWURF-ABMELDEN-VERSCHLUESSELT.md`) | eigene Aufgabe mit eigener Tabelle; behebt keine der Ursachen hier. Nur gelesen: Das Siegel muss auch `sent` enthalten |

## Reihenfolge

1. Zuerst A5 (Blockade) und A6, dann A7 und die drei ungeklärten Saaten, dann A3.
2. B nach Freigabe: Migration, dann Edge Function, dann App. Umgekehrt bliebe jede Personenlöschung liegen.
3. Zufallsläufe, echter lokaler Stack, Fremdprüfung auf dem Endstand. Frühere Läufe zählen nicht mit.
4. Auslieferung, zählen, C «alte Fassungen».

## Abnahmekriterien

- `tests/datenregeln.spec.ts` ohne `test.fail` grün, ausgenommen die alte App bis C.
- Alle vorhandenen Abgleichsfälle grün, keiner abgeschwächt. Zu jeder Korrektur eine Gegenprobe, die ohne sie rot wird.
- Mindestens 2000 neue Zufallsläufe auf dem Endstand ohne Fund, mit den Zutaten «älterer Gerätespeicher» und «drei Geräte gleichzeitig».
- B am echten lokalen Stack: Y8, P10, halbe Kontolöschung mit alter und neuer App, Rechteprüfung samt Teammitglied, Rückweg, Dauerlauf.
- Abnahme durch eine Sitzung, die nicht mitgebaut hat.

## Was an A gemessen ist

Grundlage `cb9d3087` mit dem beiliegenden Entwurf (A1 und A2), nachgebauter Server, Chromium in Telefongrösse. **Keine Abnahme.**

| Lauf | Ergebnis |
|---|---|
| `datenregeln` | älterer Gerätespeicher (zwei Fälle) und Löschen gegen Rückgängig halten jetzt |
| Acht Abgleichsdateien und die Fremdprüfung, ohne Bildschirm | 210 grün, 3 rot. **Alle drei auch ohne den Entwurf rot**, siehe unten |
| `sync-konflikte`, `sync-bestand`, `sync`, `abnahme-p0-sync` gegen einen Platzhalter-Bau | 86 von 86 grün |
| 1000 frische Zufallsläufe, Saat ab 8000001 | 13 rote Saaten. **Alle 13 sind auch ohne den Entwurf rot**, einzeln nachgestellt; die übrigen 987 liefen ohne ihn nicht |

- **Zwei rote Fälle** in `sync-zufall` («gesendet, Antwort verloren, gelöscht: eine Rückfrage …»): Der Zwischenstand löscht jetzt ohne
  Rückfrage, weil er das Gesendete wiedererkennt. Ob das Verhalten oder die Erwartung stimmt, muss der Bearbeiter entscheiden. Der dritte ist «zwei laufende Pläne» mit ungültigen Prüfdaten.
- **Die 13 Saaten:** 8000037, 8000087, 8000152, 8000326, 8000427, 8000428, 8000454, 8000520, 8000604, 8000717, 8000854, 8000866, 8000993. Meist verschwindet
  ein Tageswert oder ein geleertes Feld kommt zurück; 8000520 meldet zu Unrecht «abgeglichen». Einzeln nachstellen: `KYDON_SAAT=8000152 KYDON_LAEUFE=1`.
  Was davon inzwischen erklärt ist, steht im Nachtrag. Eine kurze systematische Suche mit zwei Geräten (rund 100 bis 340 Abläufe je Art) fand keinen kleineren Ablauf. Die Prüfung wurde mit `cb9d3087` zugleich strenger;
  einzelne Funde können an ihr liegen.

Nicht gelaufen: `sync-abmelden`, `sync-besitz`, `sync-eingabe`, `sync-push`, `sync-zuordnung`, Tablet und Desktop, echter Stack, grosser Bestand, echtes Gerät.

## Zu entscheiden (Betreiber)

1. Migration B: ja oder nein? B1 und B2 gehen auch ohne B3.
2. A3: genügt zuerst die Ablage mit Meldung, oder gleich die Gegenüberstellung nach N8?
