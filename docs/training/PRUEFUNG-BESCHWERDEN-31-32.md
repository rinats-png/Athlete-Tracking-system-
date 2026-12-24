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
