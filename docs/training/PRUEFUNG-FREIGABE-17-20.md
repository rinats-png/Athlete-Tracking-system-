# Prüfung vor der Freigabe: Uhrvorlagen 17 und 20

23. Dezember 2026. Unabhängige technische Prüfung, ohne Änderung am Code.
Geprüft: `0a16d658` (geöffnet), `5a889a2c` (dasselbe geschlossen) und die Nachbesserung `d7e063b9`. `39fec7d6` ändert danach nur `docs/offen.md`.
Massstab: `docs/training/SICHERHEITSPRUEFUNG-17-20.md` (Zweig `cloud/s-sicherheit-17-20`, 517e6034), Abschnitte 3 und 5.

## Ergebnis auf d7e063b9

| Vorlage | Technisch | Grund |
|---|---|---|
| 17 (`steady_60_60`) | **nein** | B2: angekreuzte Beschwerden sperren in zwei Abläufen nicht |
| 20 (`sprints_30m`) | **nein** | B2 wie bei 17; dazu C3 im niedrigen Querformat |

Die fachliche Freigabe ist offen. Sie entscheidet der Betreiber; diese Prüfung nimmt dazu nichts vorweg.
63 (`kick_bursts`) blieb in allen geprüften Wegen zu.

## Die zwei Lücken bei B2

### Lücke 1: Haken, während eine Uhr läuft

Voraussetzung: Alter ab 18 belegt, Einwilligung erteilt, eigene Plan-Einheit für heute, noch keine Sätze und keine Rückmeldung erfasst.

1. In der Plan-Einheit «Rundenuhr» → «Weitere Formate» → 17 oder 20, bestätigen, starten.
2. Uhr minimieren (✕), die Plan-Einheit öffnen, «Schmerzen während der Einheit» ankreuzen. Der Haken ist sichtbar.
3. «Dort weitermachen», Uhr beenden, verwerfen. Man landet in der Plan-Einheit, der Haken ist weg.
4. «Rundenuhr» → 17 oder 20.

Erwartet: «Gesperrt». Tatsächlich: «Bestätige zuerst, dann kannst du starten.» Nach dem Häkchen läuft die Uhr.

Zweiter Tab: Schritt 2 in einem zweiten Tab, Schritt 3 und 4 im ersten. Der Haken bleibt im zweiten Tab sichtbar, die Uhr startet im ersten trotzdem.

Belegt für 17 und 20, je im selben und im zweiten Tab (4 von 4). Im Gerät steht der Haken in beiden Fällen nicht: Der Player schreibt seinen Stand nur, wenn die Plan-Einheit läuft oder unter der Uhr ruht. Ohne Sätze und Rückmeldung gibt sie beim Uhrstart den Platz frei (`leave()` in `SessionPlayerScreen.tsx`). `useLockBlocks` kann den Haken dann nicht lesen.

### Lücke 2: Trainer mit zwei Athleten

1. Athlet A: Plan-Einheit öffnen, «Schmerzen» ankreuzen, «Rundenuhr» → «Runden» starten. Die Einheit ruht mit Haken unter der Uhr.
2. Zu Athlet B wechseln, 17 oder 20 öffnen, bestätigen, «Verwerfen und hier starten». Die Uhr gehört nun B, darunter ruht weiter die Einheit von A mit Haken.
3. Zurück zu A, 17 oder 20 öffnen.

Erwartet: «Gesperrt». Tatsächlich: «Bestätige zuerst». Nach dem Häkchen und «Verwerfen und hier starten» läuft die Uhr für A, ohne Hinweis auf die Beschwerden (17 und 20, 2 von 2).

Ursache nach dem Code: `useLockBlocks` prüft mit `continuedBy` nur, wem die obere Einheit gehört, nicht die ruhende.
Daraus folgt umgekehrt, dass B wegen des Hakens von A gesperrt sein müsste, solange die Uhr von B läuft. Das ist nur gelesen, nicht am Bildschirm gezeigt.

## Nachprüfung der früheren Beispiele (d7e063b9)

| Fall | Ergebnis |
|---|---|
| Haken in laufender Plan-Einheit, dann «Rundenuhr» → 17 / 20 | gesperrt, auch nach Neuladen, über `go=1` und «Verwerfen und hier starten» |
| Haken wieder weg | Bestätigung, dann Start möglich |
| Offene Meldung im zweiten Tab, erste Uhr schon bestätigt | gesperrt |
| Einheit ohne Personenkennung | sperrt |
| Einheit eines anderen Kontos oder einer anderen Person | sperrt nicht |
| Plan-Einheit mit Haken unter einem Lauf | sperrt |
| Einheit vom Vortag | sperrt; nach 24 Stunden als offene Meldung |
| Zwei Ebenen darunter | nicht erreichbar, beim Lesen bleibt höchstens eine ruhende Plan-Einheit |
| Freies Training, Lauf, Uhr | haben kein Beschwerdefeld, nichts zu sperren |
| Laufende Uhr, während im zweiten Tab in der ruhenden Einheit angekreuzt wird | läuft ohne Unterbruch weiter |
| Fünfmal an- und abhaken | Sätze, Dauer und Anstrengung unverändert, Speichern geht |
| Speicherung des Kreuzes | keine offene Meldung, keine Änderung an Plan oder Erledigungen; es steht nur im Zwischenstand der eigenen Einheit |

## Punkt für Punkt

Stand 1 = `0a16d658`, Stand 2 = `d7e063b9`. Wo Stand 2 nicht neu am Bildschirm geprüft ist, steht «übernommen»: Die Dateien von Hinweis, Sperrkasten und Vorlagen sind dort unverändert.

| Punkt | Stand 1 | Stand 2 | Beleg |
|---|---|---|---|
| A1 | ja | ja | Hinweis vor Sperrkasten und Start, ohne Aufklappen, auch nach geänderten Werten; 320 px, 8 Sprachen |
| A2 | ja | ja (übernommen) | alle fünf Angaben in 8 Sprachen |
| A3 | ja | ja | Vorlauf, Pause, angehalten: hochkant und quer ganz sichtbar; quer in der Arbeit absichtlich ausgeblendet |
| A4 | ja | ja (übernommen) | keine Wirk- oder Heilaussage |
| A5 | ja | ja (übernommen) | Kriteriumstext in 8 Sprachen angepasst |
| B1 | ja | ja | 17 Jahre, 18 minus 1 Tag, ohne Datum, unsinniges Datum: zu; genau 18: nach Bestätigung offen |
| B2 | **nein** | **nein** | Stand 1: Haken und zweiter Tab; Stand 2: Lücken 1 und 2. Gespeicherte und offene Meldungen sperren an Tag 0 und 14, nicht an Tag 15 |
| B3 | ja | ja | ohne Einwilligung Frage Pflicht, «Ja» sperrt, Antwort nirgends gespeichert |
| B4 | ja | ja | nie vorausgefüllt, nach Vorlagen- oder Personenwechsel leer |
| B5 | ja | ja | `go=1`, Ersetzen, Neuladen, Zurück und Vor, Suche |
| B6 | ja | ja | laufende Uhr überlebt neue Beschwerden, gelöschtes Datum, entzogene Einwilligung |
| B7 | ja | ja (übernommen) | Hinweis nennt die trainierende Person |
| C1 | ja | ja (übernommen) | keine Puls- oder Wattvorgabe |
| C2 | ja | ja (übernommen) | es werden keine Studienwerte zum Empfinden gezeigt |
| C3 (nur 20) | **teilweise** | **teilweise** (übernommen) | hochkant ja; im niedrigen Querformat gibt es keine Taste für Pause oder Beenden |
| C4 | ja | ja (übernommen) | 17 nennt weniger Runden, 20 hat keine Einsteigerfassung |
| D1 | ja | ja (übernommen) | 24 Bildschirme und alle 7 Fragen an KYDON ohne Nennung |
| D2 | ja | ja (übernommen) | nichts gefunden |
| D3 | ja | ja | `experimental`, `unreviewed`, `NONE` unverändert |
| T1 | ja | ja | eigenes Merkmal `released` |
| T2 | ja | ja | fehlt das Merkmal, bleibt die Vorlage zu; der Fall nennt genau zwei |
| T3 | ja | ja (übernommen) | `VITE_PLAN_ADVICE = off` in `netlify.toml` und CI |
| T4 | ja | nur Auslieferung geprüft | vier Bauten auf Stand 1 |
| T5 | ja | ja | Gegenproben unten |
| T6 | ja | ja | 63 steht in den Fällen weiter als verborgen |
| T7 | ja | ja | `checkLocale` in 8 Sprachen auf Stand 1; Startknopf nennt den Sperrgrund |
| T8 | ja | ja | gespeicherte Einheiten mit 17, 20, 63 unverändert, keine Schemaänderung |
| T9 | ja, eingeschränkt | ja, eingeschränkt | offene App ohne Netz: Sperre wirkt; Neuladen ohne Netz war im Prüfserver nicht möglich |
| T10 | **nein** | ja, mit Rest | `METHODENSTAND.md` stimmt jetzt; Rest siehe unten |

## Kleinere Befunde

1. **Grund fehlt:** Wird die Einwilligung in einem anderen Tab zurückgezogen, verweigert die Uhr den Start richtig, zeigt aber weder Frage noch Grund. Auf beiden Ständen.
2. **Zeitzone:** Auf Stand 1 fiel in `America/Los_Angeles` eine offene Meldung ohne Nachfrage schon an Tag 14 abends weg. Auf Stand 2 nicht nachgeprüft.
3. **Verwerfen:** Wer eine eigene Einheit mit Haken ausdrücklich verwirft und eine neutrale Uhr startet, ist danach für 17 und 20 nicht mehr gesperrt.
4. **Uhrzeit des Geräts:** Eine um zwei Jahre vorgestellte Uhr öffnet Alter und Beschwerden. Das kann die App ohne Netz nicht erkennen.
5. **Rest T10:** Der Kopfkommentar in `src/data/clockFormats.ts` sagt noch, Experimentelles gebe es «neu allein in der Vorschau». `EINZELBEWERTUNG-17-20-63.md` beschreibt als Weg noch das Umsetzen der Klasse auf `studied`; gebaut ist das Merkmal `released`.
6. **Nebenbefund:** `max_60_60` ist ohne Hinweis und Sperre startbar, wie schon in der Sicherheitsprüfung vermerkt.
7. **Sprache:** Dänisch «til at løbe af efter målet» klingt ungewöhnlich und sollte von einer sprachkundigen Person angesehen werden.

## Läufe

| Bau (`VITE_TRAINING_PLAN` / `VITE_PLAN_ADVICE`) | Stand | Bestanden | Übersprungen | Rot |
|---|---|---|---|---|
| preview/off, Methodenklassen und Startsperre | 1 | 58 | 33 | 0 |
| off/off, Uhr- und Methodenfälle | 1 | 208 | 20 | 0 |
| on/off, Uhr- und Methodenfälle | 1 | 185 | 42 | 1 (Neuladen, siehe unten) |
| preview/preview, Uhr- und Methodenfälle | 1 | 189 | 39 | 0 |
| preview/off, betroffene Dateien und eigene Fälle | 2 | 146 | 34 | 8, alle in eigenen Prüffällen |
| on/off, `abnahme-training` und `trainingAudit` | 2 | 53 | 0 | 5 |

Die 8 roten eigenen Fälle: sechs stammen aus der Prüfung von Stand 1 und tragen falsche oder überholte Erwartungen (Wartezeit nach dem Schliessen, «+10 s» bei Sprints, Eingabefeld auf der Fragenseite, Überlauf bei 200 % auch ohne Vorlage, der früher mögliche Start mit Haken). Einer ist der kleinere Befund 1, einer das Neuladen unten.
Die Angaben des Bauenden zu seinen Läufen (588, 587 und 557 bestanden) sind nicht wiederholt.

**Fünf rote Fälle bei «Plan an»:** Die Begründung stimmt. Die App lehnt ungeprüfte Bibliotheks- und Regelpläne mit einer Erklärung ab, wie Regel 11 es verlangt; die Fälle erwarten Vorschauinhalte. Kein verdeckter Fehler gefunden. Den Fällen fehlt die Bedingung auf den Vorschaubau (`abnahme-training` 527, zweimal 588, 620; `trainingAudit` 227).

## Gegenproben

| Entfernt | Rote Fälle in `uhrStartsperre` |
|---|---|
| Alter (Stand 1) | 2 |
| Beschwerden und Rückfrage (Stand 1) | 4 |
| Bestätigung (Stand 1) | 3 |
| Haken der laufenden Einheit (Stand 2) | 5, dazu 1 durch das Neuladen unten |

Lücke in den Fällen: Ohne die Bestätigung bleibt der Fall zu `go=1` grün, weil dort schon die Rückfrage sperrt.

## Vier frühere rote Fälle und das Neuladen

`abnahme-methodenklassen` 298, 427, 477 und 492 waren auf Stand 1 und auf dem geschlossenen Stand je einmal in der ganzen Datei und je fünfmal wiederholt grün. Ein Unterschied durch die Öffnung zeigt sich nicht. `30ddf2c3` selbst ist nicht gebaut.

Verwandt, aber nicht geklärt: Dreimal war nach einem Neuladen die laufende Uhr nach 5 Sekunden nicht da (Stand 1 bei on/off, Stand 2 zweimal, davon einmal ohne weiteren Lauf auf der Maschine). Last allein erklärt das nicht sicher.
Der Vergleichslauf mit je 10 Neuladungen auf Stand 2 und auf dem geschlossenen Stand traf den Fall nicht: 20 von 20 Mal war die Uhr innert 5 Sekunden da. Zuvor waren auf Stand 2 weitere 20 Neuladungen der Uhr mit und ohne gedrosselten Prozessor höchstens 1,8 Sekunden lang. Ob die Uhr in den drei Fällen später noch gekommen oder ganz ausgeblieben wäre, ist darum nicht belegt. Im Gerät geht der Stand nach dem Code nicht verloren.

## Nicht geprüft

- Ganze Sammlung im Auslieferungsbau; gestrichen zugunsten der betroffenen Dateien.
- Stand 2 in den Bauten off/off und preview/preview; on/off nur mit den zwei genannten Dateien.
- Neuladen ohne Netz, echte Telefone und echte Vorleseprogramme.
- Die Quellen der Studienzahlen sind nicht erneut im Volltext gelesen.
- Der Beschwerden-Zweig selbst; ihn prüft jemand anderes.
