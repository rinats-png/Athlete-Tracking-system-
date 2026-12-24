# Fremdprüfung: Serverschutz vor alten Apps

**Neuester Stand: Nachprüfung von `152d0c98`, gleich hier. Die erste Prüfung von `4e57a368` steht unverändert darunter.**

## Nachprüfung vom 24.12.2026, Stand `152d0c98`

Nur geprüft, nichts behoben. Gleicher Aufbau: lokaler Stapel ohne Netz nach aussen, echte alte App (`fcb5f5c8`) und neue
App aus `cloud/p0-a5-koerperwerte` (`52fe778a`, Schema 56).

| Frage | Urteil |
|---|---|
| Gesamtpaket abnahmereif? | **Nein** |
| F2: Löschen im Team (`…210000`) | **Ja**, behoben |
| F3: Schutz der Trainingszeilen (`…200000`, A3) | **Nein.** Schützt den neueren Wert, verliert aber in einem Ablauf still die Eingabe des alten Geräts (N1) |
| F4: Merker nach 90 Tagen (`…230000`) | **Nein**, so nicht einspielen (N2 bis N4) |
| Betreiberentscheidung 4 | Am Server bis zum Räumen **ja**, jetzt auch im Team. Danach **nein** (N2) |
| F1: Messung 4 | weiter **offen**: mit `52fe778a` erneut 80 statt 77, ohne Frage |
| Testausfall | wahrscheinliche Ursache gefunden, siehe unten |

### N1 · A3 lässt eine Eingabe des alten Geräts still verschwinden (hoch, neu durch A3)

Die neue App legt Training «A», 30 Minuten, an. Das alte Gerät ändert den Titel und gleicht ab. Danach ändert die neue App
nur die Dauer auf 45, und das alte Gerät gleicht wieder ab.

| | Server am Ende | Altes Gerät am Ende | Frage |
|---|---|---|---|
| mit A3 | «A», 45 | «A», 45 | keine |
| ohne A3 (Gegenprobe) | «ALT-Eingabe», 45 | «ALT-Eingabe», 45 | keine |

**Ursache:** Der Server überspringt die Änderung, die neue App erfährt nichts davon. Ihre spätere Fassung ist jünger, und
das alte Gerät übernimmt sie über die eigene Eingabe. Der Prüffall 6 deckt nur die Reihenfolge ab, in der das alte Gerät
zuletzt ändert. Verschwindet A3 wieder, gilt F3: Dann überschreibt die alte App. Welcher Verlust schwerer wiegt, ist zu
entscheiden; ohne Verlust geht es nur, wenn der Server die übersprungene Fassung aufhebt oder die Zeile zusammenführt.

Nebenbefund: Hat die alte App eine gelöschte Zeile wiederbelebt, bleibt deren Fassungsnummer stehen. Ihre nächste eigene
Änderung daran wird deshalb übersprungen.

### N2 · Nach der Aktualisierung entsteht die gelöschte Person doch neu, ohne Frage (hoch)

Person gelöscht, nach 91 Tagen geräumt, Merker vorhanden. Die alte App legt sie nicht neu an (richtig). Wird dasselbe
Gerät aktualisiert, legt die neue App sie samt Training lebend an, löscht den Merker und stellt **keine** Frage.
**Ursache:** Für den Server ist jede Fassung über 42 ein bewusstes Zurückholen. Die neue App weiss vom Merker nichts und
hält die Person für neu. Der Wiederaufbau ist nur verschoben.

### N3 · Der Merker trifft eine andere Person mit derselben Kennung (hoch)

Jeder frische Bestand beginnt mit `athlete-1`. Wurde diese Kennung früher gelöscht und geräumt, legt ein frisch
eingerichtetes altes Gerät eine **neue** Person darunter an. Der Server speichert weder Dokument noch Tag. Die alte App
meldet «1 hochgeladen, 1 Einträge abgeglichen» und keinen Konflikt. Die Daten liegen nur auf dem Gerät, die gemeldete
Zweitschrift gibt es nicht.
**Damit stimmt der Grundsatz im Entwurf nicht:** «Keine Zeile» gilt der alten App nur beim Ändern als Konflikt, beim
Einfügen als Erfolg.

### N4 · `push_series` meldet Erfolg für nicht Gespeichertes (mittel)

Mit Merker und ohne Dokument antwortet `push_series` `ok` mit Revision `null`, gespeichert ist nichts. Vorgesehen wäre
`gone`. Die neue App zählt `ok` als gesendet. Ob sie in diese Lage kommt, ist nicht belegt; sie schreibt sonst das
Dokument zuerst.

### Der einmalige Testausfall

**Wahrscheinliche Ursache:** `stapel.sh` startet PostgREST als letzten Schritt und wartet nicht, bis er antwortet. Gleich
beim ersten Lauf direkt nach dem Aufbau scheiterten die ersten zwei Fälle (A1, A2) mit `fetch failed`, alle übrigen
bestanden. Ein zweiter sofortiger Start lief durch, ebenso sechs Läufe auf warmem Stapel und einer mit Warten.
Der Ausfall hängt also vom Startzeitpunkt ab, nicht vom SQL. Dass der frühere Ausfall derselbe war, lässt sich ohne seine
Ausgabe nicht beweisen. **Abhilfe:** am Ende von `stapel.sh` warten, bis PostgREST antwortet, und Ausgaben aufheben.

### Was hielt

- **F2:** Der Trainer erhält `conflict`, `health`, solange der Inhaber eine lebende Zeile hat; ohne sie `ok`. Gleichzeitiges
  Schreiben des Inhabers in beiden Reihenfolgen: kein Verlust. `person_health_unseen`: `anon` 401, Fremde und
  ausgeschiedene Trainer 403, der Trainer sieht weiter keine Zeile, nur ja oder nein.
- **A3:** Training, Entscheidung und Mahlzeit der neuen App bleiben gegen die alte stehen.
- Stapelprüfung ohne SRV-1 14 bestanden, 1 übersprungen; echte Apps 29 von 29 (in zwei Teilen). Rückbau ohne Rest, danach zweimal eingespielt.

### Empfehlung

`…210000` kann bleiben. `…230000` zurückstellen: Der Merker braucht eine Rückfrage in der neuen App und eine
Unterscheidung verschiedener Personen gleicher Kennung. Bis dahin ist der kleinere Weg der aus der Architekturprüfung:
leere Personen-Grabsteine erst nach der Fassungsgrenze räumen; ob dieser Weg N2 schliesst, ist nicht geprüft.

### Nicht geprüft

Nachprüfung mit SRV-1; `request.path` am gehosteten Dienst, von dem A3 abhängt; Gesundheitsschicht mit Passphrase in den
Apps; Team-Abläufe in der App; `delete_person` aus der App; WebKit und Firefox; `npm run security`. N1 bis N3 je ein
Lauf mit den echten Apps.

---

# Erste Prüfung, Stand `4e57a368`

Geprüft: `cloud/serverschutz-alte-apps`, Stand `4e57a368`, am 24.12.2026. Nur geprüft, nichts behoben, nichts produktiv.
Lokaler Stapel aus `stapel.sh` ohne Netz nach aussen, dazu die echte alte App (`fcb5f5c8`, Schema 42) und die neue App
(`cloud/integration`, Schema 52; ein Lauf mit `cloud/p0-a5-koerperwerte`, Schema 56). Alle Konten sind erfunden.

## Urteil

| Frage | Urteil |
|---|---|
| Gesamtpaket abnahmereif? | **Nein** |
| 1. Messung 4: stiller Verlust? | **Ja.** Er entsteht in der neuen App, nicht im SQL, und muss vor ihrer Auslieferung behoben sein |
| 2. Stufe A und B: weisen nicht ab und verlieren nichts still? | **Ja** für die geprüften Dokumentwege, mit einem Randfall. **Nein** für einzelne Trainingszeilen: Die sind nicht geschützt |
| 3. Rechte und Zeilenregeln | **Ja** gegen Fremde. **Lücke im Team** bei `delete_person` |
| 4. Betreiberentscheidung 4 | **Ja** im eigenen Bestand am Server. **Nein** im Team und nach 90 Tagen; die App ruft die Funktion noch nicht |

**Vor der Abnahme nötig:** F1 und F2 beheben, F3 entscheiden, dann den Aufruf von `delete_person` in der App prüfen.

## F1 · Messung 4: der neuere Wert geht ohne Rückfrage verloren (hoch)

**Ablauf:** Altes und neues Gerät haben denselben Bestand. Das neue ändert Gewicht 80 → 77 und Grösse 180 → 182. Auf dem
alten wird nur ein Test gemessen, abgeglichen und «Diesen Bestand hochladen» gedrückt. Danach wird das alte Gerät aktualisiert.

| Lauf | Server danach | Offene Frage | Neues Gerät danach |
|---|---|---|---|
| ohne Knopfdruck | 77, 182 | Gewicht und Grösse | 77, 182 |
| mit Knopfdruck (3 Läufe) | **80, 180** | **keine** | **80, 180** |
| mit Knopfdruck, neue App aus `p0-a5` | **80, 180** | **keine** | **80, 180** |
| Knopfdruck, danach schreibt das neue Gerät noch einmal | neuer Stand | Gewicht und Grösse | neuer Stand |
| mit Knopfdruck, ohne Stufe A | sofort 80, 180; ein neu eingetragener Körperwert fehlt auch | keine | ebenso |

Die ungesendete Messung kam in allen Läufen an.

**Ursache, belegt:** Der Knopf merkt in der alten App den Zeitstempel des Servers als «gesehen» (`resolveWithLocal`).
Stufe A überspringt das Schreiben danach, der Vermerk bleibt. Die neue App liest ihn in `src/lib/supabase/sync.ts`
(`legacy.seen[id] === head.updated_at`, auf `cloud/integration` Zeile 712) als «dieses Gerät kennt den Serverstand» und
hält jeden Unterschied für eine eigene, neuere Änderung.

**Gegenprobe:** Ein Wegwerf-Bau, der den Vermerk nicht gelten lässt, solange die alte App für diese Person noch einen
Konflikt führt, behielt 77 und 182 und stellte beide Fragen. Ein Lauf, nicht als Korrektur eingecheckt.

**Einordnung:** Die alte App sagt beim Knopf: «Der Serverstand wird dabei ersetzt.» Mit Stufe A geschieht das aber nicht,
und der Hinweis erscheint wieder. Der Ersatz kommt erst bei der Aktualisierung, ohne neue Frage. Betroffen sind auch
Werte, die auf dem alten Gerät niemand angefasst hat. Stufe A verschlechtert nichts: Ohne sie ist der Verlust grösser.

## F2 · Team: `delete_person` übersieht Gesundheitszeilen des Inhabers (hoch)

Der Inhaber hat eine lebende Gesundheitszeile, `p_health` ist leer.

| Wer löscht | Antwort |
|---|---|
| Inhaber | `conflict`, `health` (richtig) |
| Trainer im selben Bestand | **`ok`**: Person gelöscht, Gesundheitszeile lebt weiter |

**Ursache:** Die Funktion läuft mit den Rechten des Aufrufers, und `health_select_own` zeigt Gesundheitszeilen nur dem
Inhaber. Die Prüfung sieht nichts und meldet nichts. Die Löschung müsste offen bleiben.
**Kleinster Weg:** eine Hilfsfunktion mit erhöhten Rechten, die nach `can_use_pool` nur ja oder nein liefert, ohne Inhalt.
Was die App des Inhabers mit der übrig gebliebenen Zeile macht, ist nicht geprüft.

## F3 · Einzelne Trainingszeilen sind nicht geschützt (mittel, zu entscheiden)

Eine alte App ersetzte eine neuere Trainingszeile (Fassung 56) samt neuem Feld, ohne Konflikt. Nachgestellt über
PostgREST. Stufe A gilt nur für Dokumente, `series_day_lists` nur für das Tagebuch. Die Architekturprüfung lässt das
Wiederaufleben gelöschter Einträge bewusst zu; das Überschreiben nennt `SERVERSCHUTZ.md` nicht als Grenze.

## Weitere Funde

- **F4 (mittel) · Nach 90 Tagen baut sich eine gelöschte Person wieder auf.** Nach dem Räumen legte die alte App Dokument,
  Training und Gesundheitszeile lebend neu an. Der Bericht nennt das für die Person, nicht für die Zeilen.
- **F5 (mittel) · Der alte Löschweg bleibt offen.** Ein PATCH auf `deleted_at` löschte trotz neuer Trainingszeile, wo
  `delete_person` `conflict` meldete. Beide geprüften Zweige nutzen ihn noch; `p0-a5` sieht vorher nach, aber nicht im selben Zug.
- **F6 (mittel) · Ohne SRV-1 schützt Stufe B die Gesundheitsschicht nicht.** Die Reihenfolge im Bericht stellt SRV-1 hinter
  Stufe B. Bis dahin gehen Gesundheitszeilen alter Apps auch nach einem Widerruf durch. Die Tabelle dort sagt es anders.
- **F7 (gering) · Nie eingewilligt zählt nicht als Widerruf.** Ohne Nachweis schreibt die alte App Ruhepuls und Körperfett
  weiter ins Konto. Das folgt der Architekturprüfung; ob es für Betreiberentscheidung 3 reicht, ist zu entscheiden.
- **F8 (gering) · Ein Randfall weist ab.** Steht in `trainingBlocks` etwas anderes als ein Objekt, scheitert das Schreiben
  («cannot set path in scalar»). Fehlt `completions`, kommt eine leere Liste dazu. Dass eine App so etwas schickt, ist nicht belegt.
- **F9 · Bericht überholt:** `cloud/p0-a5-koerperwerte` sendet den Kopf `kydon-schema/<n>` bereits. `cloud/integration` nicht.

## Was hielt

- **Stapelprüfung wiederholt:** 11 bestanden, 0 Fehler, 1 übersprungen, je ohne und mit SRV-1. Echte Apps: 18 von 18.
  Diese 18 Punkte prüfen das Gewicht nach der Aktualisierung nicht; F1 steht dort nur in einer Ausgabezeile.
- **Rechte:** `anon` erhält 401. Ein fremdes Konto erhält 403, gleich ob es die Person gibt. Die acht geprüften
  Hilfsfunktionen sind nicht aufrufbar. Das SQL ändert keine Zeilenregel und kein Tabellenrecht.
- **Feldliste:** Die Listen in Stufe B stimmen mit `sensitiveData.ts` und `travelling.ts` auf `p0-a5` überein.
- **Spätes Training zu einer gelöschten Person** (echte Apps, 2 Läufe, mit und ohne Knopfdruck): Am Server Grabstein, auf dem Gerät erhalten, nach
  der Aktualisierung fragt die App.
- Die drei Dateien liessen sich über SRV-1 zweimal ausführen.

### Vorgemerkte Löschung, eigener Bestand

| Bedingung | Ergebnis |
|---|---|
| Bleibt bei zwischenzeitlicher Änderung offen | Ja: `conflict` bei Dokument, Training und Gesundheitszeile; nichts verändert |
| Wird zuverlässig erneut geprüft | Am Server ja: gleicher Lesestand wieder `conflict`, neuer Lesestand `ok`, Wiederholung `same`. Das erneute Auslösen ist Sache der App und nicht geprüft |
| Kein stiller Verlust, kein unbemerkter Wiederaufbau | Am Server ja, bis der Grabstein geräumt wird (F4); im Team nein (F2) |

Gleichzeitigkeit: vier Schreibwege (Training, Gesundheitszeile einfügen und ändern, Dokument) gegen `delete_person`, je
beide Reihenfolgen. Schrieb das Gerät zuerst, kam `conflict`; löschte jemand zuerst, blieb nichts Lebendes. Keine
Verklemmung, je ein Durchgang ohne und mit SRV-1.

## Nicht geprüft

- Produktion und gehosteter Dienst, WebKit und Firefox, Last.
- `delete_person` aus einer App heraus; kein Zweig ruft sie auf.
- Echte Apps zusammen mit SRV-1 und mit dem Kopf unter einem Widerruf; Widerruf und Einwilligung über die Oberfläche.
- Gesundheitsschicht mit Passphrase; Team-Abläufe in der App.
- Rückbau der Migrationen und `npm run security`: nicht wiederholt, es gilt die Angabe des Berichts.

## Nachstellen

F1: `echte-app.mjs`, Abschnitt 1a. Auf dem alten Gerät nur messen, `meinStand` einmal mit und einmal ohne aufrufen, nach
der Aktualisierung Gewicht und Grösse am Server und die Liste `conflicts` in `kydon.sync.base.v1` vergleichen.
F2: Inhaber mit Teamprodukt, zweites Konto als `coach` in `team_members`, eine Zeile in `health_entries`, dann
`rpc/delete_person` mit `p_health: null` als Trainer.
