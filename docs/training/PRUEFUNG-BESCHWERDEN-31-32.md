# Prüfung: Beschwerden, Betreiberentscheidungen 31 und 32, Behebungen P3 bis P5

Stand 23.12.2026. Geprüft: `cloud/b-beschwerden` @ `4b647ad6`, verglichen mit `fc1f7cb1`. Unabhängige technische Prüfung
mit eigenen Fällen, am Produktcode nichts geändert. Keine fachliche Freigabe: Die gibt nur ein Mensch.

## Urteil

- **Übernahme: nein, noch nicht.** B1 ist neu in diesem Stand und verliert Trainingsdaten. Dazu ist ein Prüffall rot (`langzeit-ui:433`, veraltet).
- **Auslieferung: nein.** Zusätzlich zu B1 sollten B2 und B3 behoben oder vom Betreiber hingenommen sein.
- Entscheidung 31 ist im Kern erfüllt. Entscheidung 32 ist bei der Zuordnung erfüllt, aber «nur angesehen» ist zu weit gefasst (B1, B4), und auf einem Weg geht die Meldung verloren (B2).
- P3, P4 und P5 sind behoben. «Beide umbenannt» ist grün.

## Befunde nach Schwere

| Nr. | Schwere | Befund | Auf `fc1f7cb1` |
|---|---|---|---|
| B1 | **hoch** | Echte Einheit gilt als «nur angesehen», ihre Dauer geht verloren | nein, neu |
| B2 | mittel | Haken einer gewechselten Einheit verschwindet beim automatischen Sichern | ebenso |
| B3 | mittel | Fremde Sicherung bei leerer eigener Person: die Meldung geht auf die fremde Person über | gleiche Wirkung |
| B4 | mittel | «Nur angesehen» steht auch bei Einheiten mit Anstrengung und Dauer | nein, neuer Satz |
| B5 | niedrig | Vorgestellte Uhr löscht Meldungen ohne Nachfrage endgültig | aus dem Code: ebenso |
| B6 | niedrig | Nach bestätigtem Hinweis und richtiggestellter Uhr kommt die Nachfrage nicht wieder | neu |
| B7 | niedrig | «Freier Lauf» aus der Einheit verwirft den Haken still | ebenso |
| B8 | niedrig | Der Hinweis nach dem Sichern erscheint gelegentlich erst beim nächsten Öffnen | nicht verglichen |
| B9 | niedrig | Zwei Tabs gleichzeitig: selten zwei gleiche Meldungen | nicht beobachtet |

**B1.** Planeinheit «locker» öffnen, «Training starten», 45 Minuten im Zeit-Vollbild, anhalten, im Abschluss nur die Beschwerden
ankreuzen, Handy weglegen. Nach drei Stunden steht im Trainingslog **nichts**; der Hinweis nennt die Einheit «nur angesehen».
Ohne Haken werden dieselben 45 Minuten gesichert, auf `fc1f7cb1` auch mit Haken. Ebenso eine Krafteinheit über 50 Minuten ohne abgehakten Satz.
Ursache: `viewedOnly` (`src/domain/forgottenWorkout.ts`) kennt weder Laufzeit noch Pause noch Vollbild, und
`saveForgotten.ts` lässt mit `loose` den ganzen Eintrag weg. Kleinste Lösung: `loose` entscheidet nur, wohin die Beschwerden gehen;
der Eintrag entsteht wie ohne Haken.

**B2.** Bei Einheit A Beschwerden ankreuzen, zu Einheit B wechseln, App schliessen. Nach drei Stunden sind Haken, Sperre und Hinweis weg.
`saveForgotten` liest `data.units` nicht. Ohne Wechsel wird dieselbe Angabe festgehalten. Wer B von Hand speichert, verliert den Haken
auch, wurde aber vorher am Bildschirm darauf hingewiesen.

**B3.** Eigene Person noch ohne Daten, gemerkte Beschwerden, dann die Datei eines anderen Kontos zurückspielen (Hinweis bestätigt).
Die fremde Person bekommt `athlete-1`, und `followRenamedAthletes(…, true)` in `AppDataProvider.tsx` schreibt die Meldung auf sie um;
ihr Plan ist gesperrt. `separatePersons` überspringt leere eigene Personen. Hat die eigene Person Daten, bleibt alles richtig.
Lösung: bei einer fremden Datei nicht mitziehen.

**B4.** Bei A 50 Minuten, Anstrengung 8 und Beschwerden eintragen, zu B wechseln: «Diese Einheit hast du nur angesehen».
`viewedPain` prüft nur den Haken. Speichert man B, sind auch Anstrengung und Dauer von A weg (schon vorher so); der Satz sagt das nicht.

**B5.** Uhr 40 Tage vor, irgendeine Meldung wird geschrieben (z. B. «Verstanden»), Uhr zurück: Eine zwei Tage alte, ohne Einheit
festgehaltene Meldung ist gelöscht, die Sperre offen. `readPendingReports` filtert, `writePendingReports` schreibt das Gefilterte zurück.
Meldungen mit Nachfrage überstehen das.

**B6.** `noticed` bleibt gesetzt, und `AppShell` lädt den Hinweis dann nicht. Die Sperre ist wieder da, nur die Frage fehlt.

**B8.** In 3 von 19 Durchgängen, wenn gleichzeitig ein Hinweis «nicht beantwortet» dastand. Wahrscheinliche Ursache (nur gelesen):
`onAutoSavedChange` liest beim Anmelden nicht nach, `onPendingReportsChange` seit P4 schon. **B9.** 1 von 5 Durchgängen; sperrt dasselbe.

**Kleines am Text (nur gelesen).** «Die Sperre … ist abgelaufen» gilt für diese eine Meldung. Sperrt daneben eine jüngere, liest es sich
falsch. Bei abwesender Person führt «Weitermachen» wieder zum selben Hinweis.

## Was hält

- **31, Grenze:** Tag 14 offen und gesperrt, Tag 15 geschlossen; Schliessen und Sperrende fallen zusammen. Zwei Minuten vor und nach
  Mitternacht in Berlin (beide Umstellungen), Auckland und Los Angeles. Zurückgestellte Uhr: sperrt und fragt.
- **31, Bedeutung:** Der Hinweis bleibt bis zur Bestätigung; keine Erledigung, kein Eintrag. Ohne Antwort endet die Sperre allein durch
  Zeitablauf. Auf elf Bildschirmen (Heute, Plan, Verlauf, Training, Fragen, Bericht …) steht weder «beschwerdefrei» noch «wieder belastbar».
  Bericht, Export und Fragen lesen gemerkte Meldungen gar nicht, behaupten also nichts, zeigen sie aber auch nicht.
- **32:** Kurz angesehen: nichts gebucht, die Meldung sperrt. Satz, Anstrengung, Dauer, Rückmeldung, Uhr, Puls oder Tausch zählen als begonnen.
  Ausdrückliches Sichern bucht weiter. «Trotzdem festhalten» geht ohne Netz.
- **P3 bis P5:** Teambeitritt und Rückkehr, gleiche Kennung, einer und beide umbenannt, verdrängte Meldung.
  Meldungen ohne `athleteCreatedAt` gelten weiter nach der Kennung und treffen im Team die andere Person. Diese Ablage gibt es in `main` noch nicht,
  ausgeliefert ist also kein solcher Bestand.
- **Sicherung:** Die eigene Person zieht beim Zurückspielen und Zurücknehmen mit. «Verwerfen» nennt Sätze, Angaben und Beschwerden.
- **Altbestand, Tabs, Konto:** Einheiten ohne `athleteCreatedAt` werden wie bisher gesichert. Bestätigen wirkt im zweiten Tab. Abmelden und Kontowechsel: Fälle in `beschwerdenKonto`.
- **Texte:** acht Sprachen bei 320 px ohne Überlauf, Knöpfe mindestens 44 px, keine fehlenden Schlüssel, keine Diagnose und keine Rückkehr-Freigabe.

## `langzeit-ui:433`

**Veralteter Prüffall, kein Fehler durch P3.** Auf `fc1f7cb1` grün, hier rot. Der Fall tauscht nur `athleteId` aus und lässt das neue
`athleteCreatedAt` stehen. Das ist jetzt «eine Person, die hier nicht vorliegt», und die wird mit Absicht nicht beim gewählten Athleten gesichert.
Nachgestellt: Ohne Anlagezeitpunkt (echter Altbestand) wird gesichert wie bisher; mit ihm bleiben die Sätze erhalten, und der Konflikthinweis nennt die Lage.
Nimmt man `personAbsent` in `saveForgotten` heraus, ist der alte Fall wieder grün. Vorschlag: im Prüffall auch `athleteCreatedAt` entfernen.

## Gegenproben (Regel entfernt, neu gebaut)

| Regel | Ergebnis |
|---|---|
| Schliessen nach 14 Tagen (`askState`) | rot: beide geprüften Ortstage, Uhr, «Nach 14 Tagen» |
| Nur angesehen (`viewedOnly` in `saveForgotten`) | rot: «keiner Einheit zugeordnet»; die beiden B1-Fälle bestehen dann |
| Gleiche Person (`samePerson` nur nach Kennung) | rot: P3 Beitritt, «Gleiche Kennung, andere Person» |
| Meldung zieht nach dem Zurückspielen mit | rot: «Eigene Sicherung»; der B3-Fall besteht dann |
| Abwesende Person bleibt liegen (`personAbsent`) | rot: «nicht gesichert, aber auch nicht gelöscht» |

## Läufe

Ein Arbeiter, `phone`, `VITE_PLAN_ADVICE=off`. «Bestanden» schliesst Fälle mit `test.fail` ein (offene Befunde).

| Dateien | preview | off |
|---|---|---|
| Acht vorhandene Dateien (118 Fälle) | 104 bestanden, 1 rot (`langzeit-ui:433`), 13 übersprungen | 99 bestanden, 19 übersprungen |
| `pruefung-beschwerden-31-32` (39, davon 8 offene Befunde) | 39 bestanden | 39 bestanden |
| `abnahme-p1p2` (7, davon 1 Rest zu P3), neue Fassung | 7 bestanden | 7 bestanden |

Acht Dateien: `schutz-beschwerden`, `beschwerdenLoeschen`, `beschwerdenKonto`, `schutz-schmerz`, `abnahme-p1p2`, `abnahme-personenwechsel`,
`abnahmeBehebung`, `langzeit-ui`. Typprüfung und `checkLocale` (sieben Sprachen) ohne Befund.

## Nicht geprüft

- Echter Abgleich: nur der nachgebaute Server. Echte Geräte, iOS und andere Browser.
- Volle Prüfreihe, Bau mit Empfehlungen, Sprachgefühl durch Muttersprachler.
- Fragen an KYDON nur als geöffneter Bildschirm und im Code, nicht mit gestellten Fragen; Export nur im Code.
- Grenze von 20 Meldungen je Konto nur über die vorhandenen Fälle.
- «Nicht gefragt» und «keine Beschwerden» sind in einer Erledigung nicht unterscheidbar (`pain: false`); in `docs/offen.md` geführt.

---

# Nachprüfung: `71e030e8`, `d8b5363f`, `3d3ff24c`

Stand 23.12.2026. Unabhängige technische Prüfung, am Produktcode nichts geändert, keine fachliche Freigabe.
Gemessen auf `71e030e8` (Vorschau) und `d8b5363f` (Vorschau und aus); auf dem Endstand `3d3ff24c` die eigenen Fälle in beiden Bauten.

## Urteil

- **Übernahme: nein, noch nicht.** B10 ist mit `d8b5363f` neu: Beim Zurücknehmen einer Sicherung landen Beschwerden und laufende
  Einheit eines Athleten beim Trainer, und der Athlet kann danach still entsperrt sein. Ohne B10 spräche nichts gegen die Übernahme.
- **Auslieferung: nein.** Neben B10 fehlen B11 oder eine Entscheidung dazu, der Nachweis mit echtem Abgleich und die Durchsicht durch Menschen.

## B1 bis B9

| Nr. | Behoben | Nachweis |
|---|---|---|
| B1 | ja | 45 min im Zeit-Vollbild mit Haken und Kraft 50 min ohne Satz stehen im Trainingslog |
| B2 | ja | Haken bei A, Wechsel, vergessen oder B gespeichert: gemerkt, sperrt |
| B3 | ja, nach der neuen Regel | Sperre geht auf die neue eigene Person über und beim Zurücknehmen zurück; dabei neu B10 |
| B4 | ja | «nur angesehen» steht nicht mehr da |
| B5, B6 | ja | Uhr einen Monat vor und zurück: Sperre und Nachfrage sind wieder da |
| B7 | ja | «Freier Lauf» behält den Haken |
| B8 | ja | 0 von 15 Durchgängen ohne Hinweis (vorher 3 von 19) |
| B9 | nur gemindert | 0 von 12 doppelt (vorher 1 von 5); aus dem Code weiter möglich, wenn beide Tabs denselben Stand lesen |

## Neue Befunde

| Nr. | Schwere | Befund | Neu durch |
|---|---|---|---|
| B10 | **hoch** | Zurücknehmen ordnet Meldung und laufende Einheit eines fremden Athleten der eigenen Person zu | `d8b5363f` |
| B11 | mittel | Über drei Stunden geplante Einheit gilt nie als «nur angesehen» | `95a60ad9` (Zuordnung) |
| B12 | niedrig | Hinweistexte nach einem Wechsel widersprechen dem, was gesichert wurde | `95a60ad9` |
| B13 | niedrig | Nach dem Speichern von B sagt nichts, dass die Beschwerden von A jetzt sperren | `95a60ad9` |
| B14 | niedrig, nur gelesen | Der Lasthinweis übersieht Beschwerden mit Datum in der Zukunft (Uhr zurückgestellt, Reise nach Westen) | alt |

**B10.** Trainer mit eigenen Daten spielt eine Sicherung mit Athlet X und Y ein. X meldet Beschwerden, der Trainer nimmt das Zurückspielen
zurück. Danach gehört die Meldung dem Trainer, sein Plan ist gesperrt. Spielt er die Sicherung erneut ein, ist **X ohne Sperre**.
Eine laufende Einheit von X samt Sätzen wechselt ebenso zum Trainer. Dieselben drei Fälle bestehen auf `71e030e8`.
Ursache: `followRestore` (`src/lib/pendingReports.ts`) bildet jede Person, die danach fehlt, auf die eigene ab. Das widerspricht Entscheidung 32
im Sinn und der Regel «nie still entsperren».
Kleinste Lösung: nur abbilden, wenn die eigene Person in diesem Schritt selbst neu entstanden ist (`before` kennt sie nicht); das behebt den
Trainerfall. Sauber: im Wiederherstellungspunkt merken, welche Person die eigene ersetzt hat, und nur diese zurück abbilden. Sonst gehen
auch zwei in eine leere eigene Person eingespielte Athleten beide auf die eigene über.
Verwandt: Hat die Datei kein eigenes Profil (oder ist es abgewählt), geht die Meldung der leeren eigenen Person auf den gerade gewählten
Athleten über. Das folgt der Regel «im Zweifel sperren», trifft aber jemand anderen.

**B11.** Einheit mit 240 geplanten Minuten 20 Sekunden geöffnet, Haken gesetzt, vergessen: Im Trainingslog stehen 240 min, die Beschwerden
gehören zu dieser Einheit, und es wird nachgefragt. `forgottenElapsedS` nimmt über drei Stunden die Plandauer an, darum gibt es immer einen
Eintrag. Die angenommene Dauer ist älter und wird genannt; die Zuordnung der Beschwerden widerspricht der Angabe «unter 1 Minute» und Entscheidung 32.

**B12.** (a) 45 min bei «Radtag», Haken, Wechsel, vergessen: Der Hinweis sagt «Krafttag … mit 45 min gesichert» und direkt darunter
«keine gespeicherte Einheit». (b) «Radtag» mit Dauer 50, Wechsel, vergessen: Überschrift «Vergessene Einheit gesichert: Krafttag», gesichert wurde
aber keine; gemerkt ist «Radtag».

**B13.** Der Satz im Player sagt vor dem Speichern nur «noch nicht gespeichert» und «nicht in die gezeigte Einheit». Dass sie beim Speichern gemerkt
werden und 14 Tage sperren, steht weder dort noch in der Zusammenfassung.

## Gefragte Punkte

- **«Nur angesehen» = nichts eingetragen und unter 1 Minute:** stimmt bis drei geplante Stunden. 59 s ohne Einheit, 60 s mit 1 min im Log und Nachfrage.
  Pausen zählen nicht: 30 s gelaufen, dann 44 min Pause, bleibt ohne Einheit. Darüber falsch (B11).
  **Für den Betreiber:** Wer eine Einheit nur zwei Minuten liest und den Haken setzt, bekommt einen Eintrag von 2 min und die Beschwerden dieser
  Einheit zugeordnet. Der Player startet beim Öffnen; ob «Training starten» gedrückt wurde, wird nicht unterschieden.
- **45 min Uhr bei A, dann Wechsel zu B:** Kein Training geht verloren, das vorher gesichert worden wäre. Die Uhr läuft weiter, und die 45 min
  werden **B** zugeschrieben, im Trainingslog oder als vorgeschlagene Dauer von B. Auf `fc1f7cb1` genauso. Die App sagt nicht, dass die Zeit bei A entstand.
- **Eingetragene Dauer bei A, dann Wechsel:** Mit Haken bleiben Beschwerden und Dauer in der Nachfrage, die Anstrengung (RPE 8) geht verloren und wird
  neu erfragt; im Trainingslog steht nichts, ohne Antwort innert 14 Tagen auch später nicht. Ohne Haken gehen Dauer und Anstrengung still verloren, wie auf
  `fc1f7cb1`; ebenso beim «Freien Lauf» aus der Einheit.
- **Mehrfacher Wechsel (fünfmal), beide mit Haken:** je Einheit genau eine Meldung.
- **Eingespielte Person geändert, dann zurückgenommen:** Die ersetzte eigene Person war leer und kommt nicht zurück. Es gibt also niemanden, der still
  entsperrt wäre; die Meldung sperrt die gebliebene. Wurden zwei eingespielt und nur die andere geändert, geht die Meldung auf diese über.
- **Meldungen beider vor dem Zurücknehmen:** beide danach bei der eigenen Person, keine verloren. **Zweimal einspielen und zurücknehmen:** Meldung kommt zurück.
  **Laufende Einheit der eigenen Person:** zieht hin und zurück mit. **Kein Platz:** nichts eingespielt, Meldung unverändert, die App sagt es.

## Schwerpunkte der Koordination

- **(a) Beginn der Sperre:** mit dem Speichern, dem automatischen Sichern oder «Trotzdem festhalten»; sie gilt vom Tag der letzten Eingabe an bis Tag 14.
  Alle Sperren in Anpassung, Player und freiem Training lesen gemerkte Meldungen mit (`useLockBlocks`). Der Haken im laufenden Entwurf wird hier nicht geprüft.
- **(b) Schliessen heisst nirgends beschwerdefrei:** Kein Oberflächentext in acht Sprachen behauptet Beschwerdefreiheit (Textsuche); das Wort
  kommt nur verneint vor, so im Hinweis «zählt nicht als beschwerdefrei». Gemerkte Meldungen erreichen Trainersicht und Export nicht: Dort fehlt die Angabe, statt
  falsch dazustehen. Bekannter Rest: Eine Erledigung trägt `pain: false` auch dann, wenn nicht gefragt wurde (Export der Rohdaten).
- **(c) Nur angesehene Einheiten bekommen keine Beschwerde:** erfüllt, ausser B11 und der Minutengrenze oben.

## Zusammenführung

- `efb24707` und `71e030e8`: Fachcode, Beschwerden und Prüffälle beider Seiten vollständig, keine Datei verloren. Sprachdateien Schlüssel für Schlüssel
  verglichen: einziger Handentscheid `runs.finding.volume_jump` (fr), passend zum Deutschen.
- `clockFormats.ts` und `methodClass.ts` sind auf dem Endstand gleich wie auf `818e8c7d`: Klassen und Prüfstatus unverändert.
  Methoden 17, 20 und 63 sind in beiden Bauten nicht wählbar, auch nicht über Suche und Adresse.
- `langzeit-ui:433` ist grün; der Fall entfernt jetzt auch `athleteCreatedAt`, wie vorgeschlagen und sinnvoll.
- Texte: acht Sprachen vollständig, 320 px ohne Überlauf, keine medizinische Aussage. Das Ankreuzfeld heisst weiter «Schmerzen», die Hinweise sagen «Beschwerden».

## Läufe

Ein Arbeiter, `phone`, `VITE_PLAN_ADVICE=off`. «Bestanden» schliesst Fälle mit `test.fail` ein.

| Dateien | Stand | preview | off |
|---|---|---|---|
| `pruefung-beschwerden-31-32`, 50 Fälle (davon 4 `test.fail`) | `3d3ff24c` | 50 bestanden | 50 bestanden |
| `pruefung-beschwerden-31-32` und `abnahme-p1p2` | `71e030e8` / `d8b5363f` | 46 bestanden | 57 bestanden |
| `schutz-beschwerden`, `beschwerdenLoeschen`, `beschwerdenKonto`, `schutz-schmerz`, `langzeit-ui` | `71e030e8` / `d8b5363f` | 53 bestanden, 1 rot, 2 übersprungen | 39 bestanden, 17 übersprungen |
| `abnahmeBehebung`, `abnahme-schutzregeln`, `methodenKlassen`, `methodenTeilweise`, `regel11Schalter`, `empfehlungenAus` | `71e030e8` / `d8b5363f` | 102 bestanden, 11 übersprungen | 99 bestanden, 14 übersprungen |
| `abnahme-methodenklassen`, `-dritte`, `methodenDurchfuehrung`, `uhrFormate` | `71e030e8` / `d8b5363f` | 128 bestanden (55 und 73, siehe unten) | 134 bestanden, 10 übersprungen |
| `schutz-beschwerden`, `beschwerdenKonto`, `beschwerdenLoeschen` | `d8b5363f` | 28 bestanden | – |
| Abgleich, nur Fälle zu Zurückspielen und Kontowechsel (`sync-merge`, `sync-besitz`, `sync-konflikte`) | `d8b5363f` | 15 bestanden | – |

Der erste Vorschaulauf der Methodendateien brach nach 55 Fällen an der Zeitgrenze ab; der Rest (Abschnitte 7 bis 20, `methodenDurchfuehrung`,
`uhrFormate`) lief danach auf `3d3ff24c`: 73 bestanden, 36 übersprungen, einzelne Fälle doppelt gezählt.

Der rote Fall war `langzeit-ui:165` (Seitenaufruf abgebrochen, `ERR_ABORTED`, hohe Last); dreimal wiederholt auf `d8b5363f`: dreimal bestanden.

Neu in `pruefung-beschwerden-31-32`: neun Fälle, vier davon `test.fail` (dreimal B10, einmal B11). Ohne die Markierung sind alle vier aus dem
genannten Grund rot. Typprüfung und `checkLocale` (sieben Sprachen) ohne Befund auf `71e030e8` und `3d3ff24c`.

## Nicht geprüft

- Echter Abgleich, echte Geräte, andere Browser, volle Prüfreihe, Bau mit Empfehlungen, muttersprachliche Durchsicht.
- Abgleichteil (`sync.ts`, `activeWorkout.ts`) und Haken im laufenden Entwurf gegenüber der Rundenuhr: andere Prüfer.
- Trainersicht und Export nur im Code.
- Voller Speicher genau beim Umschreiben der Meldungen; neue Gegenproben am Produktcode; B14 nicht nachgestellt.
