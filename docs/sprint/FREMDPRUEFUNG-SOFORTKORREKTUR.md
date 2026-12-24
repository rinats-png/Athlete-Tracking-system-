# Fremdprüfung der Sofortkorrektur

## Siebte Prüfung: `52cc0896` (Y1, geführter Erstabgleich, Löschung und Widerruf auf dem Server, Datenschutzerklärung)

**Urteil: noch nicht ausliefern.** S1 und S2 verletzen die Entscheidungen 1 bis 3; offene Fehler bei Löschung und Widerruf gelten dort als P0.
Fremde Daten kamen in keinem Fall automatisch in ein anderes Konto. Die bekannten Fehler des Serverteils `b6c4185a` sind hier nicht wiederholt.

| Nr. | Schwere | Befund | Nachweis |
|---|---|---|---|
| S1 | hoch, vor der Auslieferung | **Ein Widerruf löscht die Angaben einer anderen Person.** Zwei Geräte desselben Kontos haben je eine erste Person `athlete-1` (A und B). Der Dokumentabgleich erkennt das und fragt; der Gesundheitsbereich prüft es nicht. Widerruft B eine Kategorie, löscht die App auf dem Server alle Zeilen von A in dieser Kategorie, und danach verliert auch As Gerät Einwilligung und Einträge. Einzelne Löschungen treffen niemand anderen (eindeutige Kennungen). Abhilfe: Gesundheit einer Person weder abgleichen noch löschen, solange ihr Anlagezeitpunkt vom Serverdokument abweicht. | echter Stapel mit Serverteil: 3 Zeilen → 1; As Gerät 2 Einträge → 0. Ohne Serverteil fällt As Einwilligung, die Zeilen bleiben |
| S2 | hoch, vor der Auslieferung | **Ein noch offener Widerruf geht mit «Alle Daten löschen» verloren.** Er steht nur im Bestand, nicht in den Vermerken. Der nächste Abgleich holt die alte Einwilligung und die Einträge anderer Geräte zurück. Liegt hier kein Eintrag der Kategorie, fehlt auch die Warnung: `countDeletions` zählt Widerrufe nicht. Abhilfe: offene Widerrufe wie Löschungen vermerken und mitzählen. | echter Stapel, mit und ohne Serverteil |
| S3 | mittel, neu durch Y1 | **Rückfrage ohne Ausweg:** Ein namenloser Athlet wurde hier geleert und anderswo geändert. Der einzige Knopf («Athleten vom Server holen») tut nichts, die Rückfrage bleibt. Die neue Bedingung für «hier geleert» steht vor der Wahl des Menschen (`take`). | echter Stapel |
| S4 | mittel, schon vor diesem Stand, nicht in `main` | **Abgebrochener Teambeitritt sperrt den Abgleich.** Endet der erste Abgleich nach dem Beitritt, nachdem die Personen des Teams da sind (Seite zu, Netz weg), gilt der Bestand dauerhaft als «Team»: Arbeit im Team geht nicht hinaus, nach dem Verlassen kommt das Eigene nicht zurück. Es wird angezeigt; auf dem Server geht nichts verloren. | echter Stapel (dreimal unter Last), nachgestellt |
| S5 | mittel ohne Serverteil, sonst keine Folge | Auf einem Server ohne die Funktionen bleibt beim Widerruf auch die Abschrift für den Trainer stehen, obwohl das Konto sie dort selbst löschen darf. Die App sagt ehrlich, dass nichts gelöscht ist. Entfällt, wenn die Migration zuerst eingespielt wird. | nachgestellt |
| S6 | niedrig | Die Karte zum Erstabgleich sagt «Beide Seiten werden zusammengeführt». Nach einem Teambeitritt mit «In meinem eigenen Konto lassen» wird der hiesige Bestand ersetzt; war er nie abgeglichen, liegt er auch nicht im Konto. Der Ersatz selbst ist älter. | nachgestellt |

**Datenschutzerklärung (de/en).** Löschung und Widerruf sind getrennt beschrieben. Nicht gedeckt:

- «Ihre Einträge werden … danach in der Zweitschrift [gelöscht]»: stimmt wegen S2 nicht immer.
- Die Sätze zu Nachweis, Sperre und erneuter Erlaubnis gelten erst mit dem Serverteil. Text und Migration gehören zusammen.
- «90 Tage, danach automatisch gelöscht» (Nutzungsstatistik, älterer Satz): In den Migrationen ruft kein Zeitplan `purge_expired()` auf.
- Geteilte Check-ins kommen nicht vor. Gelöschte Tage und «Serverstand löschen» nehmen sie nicht mit. Mit eingeschaltetem Bau-Schalter
  `VITE_CHECKIN_SHARE` wäre der Text unvollständig.

**Gehalten haben:** Kontowechsel (Vermerke und vorgemerktes «Zweitschrift löschen» von A wirken nie bei B), ohne Netz und Wiederholung,
Abbruch mitten in der Personenlöschung, ein zweites Gerät mit altem Stand auch nach Abmelden, «Alle Daten löschen» nach einer Löschung,
nicht zuordenbarer Bestand (keine Karte, kein Knopf), Server ohne die Funktionen (nichts als gelöscht gemeldet, nichts kommt zurück).

**Geänderte Prüffälle:** keine Abschwächung. Der umgedrehte Fall in `drittpruefung` folgt Entscheidung 1.

**Lauf.** 229 Prüffälle erfüllt (alle `*sofortkorrektur*`, `loeschung-widerruf`, `health*`, `sync*`); neu `tests/siebtpruefung-sofortkorrektur.spec.ts`, dort
7 `test.fail` für die Mängel, jeder einzeln auf seinen Grund geprüft. Echter lokaler Stapel, selbst gebaut: ohne Serverteil Abschnitte 1, 4 bis 11, 14, 16 bis 19; mit
Serverteil 12, 13, 15, 17, 19. Alle Sollwerte erfüllt; Abschnitt 6 zuerst zweimal nur 4 von 7 (S4), mit längerem Warten 7 von 7. Neu sind die Abschnitte 17 bis 19.
Meldet Abschnitt 17 ohne Serverteil «BEHOBEN», heisst das nur, dass dort nichts gelöscht werden kann. `npm run lint` ohne Befund.
Abschnitte 2 und 3 und die ganze Telefonreihe nicht gelaufen. Rechtlich ist der Text nicht geprüft.

## Sechste Prüfung: `1c11c7fd` (Z1 bis Z4 und das neu Hinzugekommene)

**Urteil: technisch kein Hindernis mehr für die Auslieferung.** Z1 bis Z4 sind behoben. Offen bleibt die Entscheidung zu N2.

- **Gemeinsames Gerät:** Löscht A und meldet sich ab, holt B nichts von A, und Bs Einträge gehen in Bs Konto. Was A nach dem Löschen neu einträgt, bekommt B nicht.
- **«Athleten vom Server holen»:** ersetzt nie einen Athleten mit Namen oder Messwerten und holt bei fremdem Bestand nichts. Vorher mischt sich nichts.
- **Nachholen:** nur aus dem eigenen Konto. Ein Widerruf auf dem anderen Gerät sperrt es, es geschieht einmal, und kein Eintrag wird dabei neu hinausgeschrieben.

**Rest, kein Hindernis.**

| Nr. | Schwere | Befund | Gegenüber `main` |
|---|---|---|---|
| Y1 | mittel | Löscht jemand ohne Athletennamen (allein trägt man nur den Vornamen im Profil ein) den **letzten** Eintrag, kommt er mit «Jetzt abgleichen» zurück: Der geleerte Athlet gilt als leerer Platzhalter. Auch am echten Stapel. Abhilfe: Ist der Athlet «gesehen» und stimmt `createdAt` mit dem Serverdokument überein, ist es derselbe und kein Platzhalter. Sollte bald folgen. | neu |
| Y2 | niedrig | Verschwindet As Sitzung ohne Abmelden, bleibt der Stand gegen A nach dem Löschen stehen. Meldet sich B an, löscht und trägt neu ein, ersetzt der erste Abgleich Bs Einträge durch einen leeren Bestand. Ohne Anmeldung Eingetragenes gälte als As. Abhilfe: Beim Vermerken nach dem Löschen den alten Stand mit verwerfen, wenn er zu einem anderen Konto gehört. | aus dem Code gleich |
| R1, W3 | bekannt | Einzeln gelöschte Gesundheitseinträge kommen nach dem Leeren zurück; der Text beim Löschen sagt es jetzt. Neu einwilligen am Gerät mit vorgehender Uhr. | wie zuvor |

**Lauf.** Prüffälle: 152 in neun Dateien erfüllt, darin 8 `test.fail` (`tests/sechstpruefung-sofortkorrektur.spec.ts` neu, dort Y1 und Y2). Echter
lokaler Stapel, selbst gebaut: Abschnitte 1, 5, 6, 8, 9, 10 mit 23 von 23, W1, W2, Z1, Z2 behoben; neuer Abschnitt 11 zeigt Y1, die ausgelieferte App
besteht ihn. `npm run lint` ohne Befund. Z3, Z4 und Y2 nur nachgestellt. Abschnitte 2, 3, 4, 7 und die ganze Telefonreihe nicht wiederholt.


## Fünfte Prüfung: `a2808b60` (W1, W2, Hinweis «fremd»)

**Urteil: noch nicht ausliefern.** W1 und W2 sind behoben, auch am echten lokalen Stapel. Das neue Zurücksetzen bei «Alle Daten
löschen» bringt aber einen Rückschritt gegenüber `main` und `15ac2204` (Z1). Offen bleibt ausserdem die Entscheidung zu N2.

| Nr. | Schwere | Befund | Gegenüber `main` |
|---|---|---|---|
| Z1 | hoch, vor der Auslieferung zu beheben | **Wer «Alle Daten löschen» wählt und angemeldet bleibt, kann danach nicht mehr abgleichen.** `clearData` entfernt den Vermerk und jetzt auch `kydon.sync.v1`; damit belegt nichts mehr das Konto. Sobald der Einstieg ein Profil anlegt, gilt der Bestand als «unbekannt»: Dokumente und Gesundheitsangaben gehen nicht hinaus und kommen nicht herein. Einen Bestätigungsknopf gibt es nicht, neu Anmelden vermerkt bei belegtem Bestand auch nichts; es hilft nur Export und Einlesen. Nichts geht verloren, aber die Zusage «kommt mit dem nächsten Abgleich zurück» trifft so nicht zu. Kleinste Abhilfe: nach dem Löschen das angemeldete Konto neu vermerken (der Bestand ist dann leer). | neu |
| Z2 | mittel | **Selbst Eingetragenes im Profil wird beim Holen stumm ersetzt**: Vorname, Ziel, Einschränkungen, Wettkampf, Zielwerte. `isReplaceable` sieht nur `name`, nicht `profile`. Der Bericht der Korrektur nennt das als Absicht; eine Rückfrage fehlt. Messwerte, Listen, Notizen, Einwilligung und Gesundheitsangaben bleiben stehen (13 Listen geprüft). | neu bei genau einem Athleten; kamen weitere, wich der Platzhalter schon dort |
| Z3 | mittel | Wurde ein Gerät schon unter der früheren Fassung geleert, blieb der alte Abgleichstand stehen. W1 greift dort nicht, und ein neu getippter Name überschreibt den Serverstand ohne Rückfrage. Abhilfe: ein leerer Platzhalter gilt nie als «gesehen». | aus dem Code gleich |
| Z4 | mittel | Bei mehreren Athleten: Wird auf einem frischen Gerät die Gesundheit vor den Dokumenten abgeglichen, gehen die Angaben aller Athleten ausser dem ersten dort nicht mehr ein; der Zeitstand rückt trotzdem vor. Auf dem Server bleiben sie. | aus dem Code gleich |

**Zu den Fragen.**

- **Fremdes holen:** nein. Bei fremdem oder unbekanntem Bestand gibt es keine Abfrage an Dokumente, Zeitreihen oder Gesundheit.
- **W2 ohne Erlaubnis:** Nichts ging hinaus. Widerrufenes kommt weder hier noch bei einem Widerruf nur auf dem Server zurück; nachgeholt wird einmal.
- **Gelöschtes kommt nach dem Leeren zurück:** Ja, auch einzeln gelöschte Gesundheitseinträge, aber erst auf Antippen von «Jetzt abgleichen»,
  und Widerrufenes nicht, wenn der Widerruf abgeglichen war. Ursache ist R1, die Zeile bleibt wie auf `main` auf dem Server.
  Am selben Gerät kam sie dort nicht zurück. Vertretbarer Rest, wenn der Text beim Löschen es sagt; heute steht dort nur «Wirklich alles löschen?».
- **`tests/sync.spec.ts`:** nicht schwächer. Der neue Fall prüft Verhalten statt Quelltext. Er sieht aber den Provider nicht mehr an; das ergänzt ein Fall hier.
- **Hinweis «fremd»:** Die Reihenfolge stimmt jetzt (anderes Gerät, dann Export der anderen Person, erst dann leeren).

**Lauf.** Echter lokaler Stapel (nur Migrationen von `main`, Netz ohne Ausgang), selbst gebaut und durchgespielt: Abschnitte 1 bis 8
47 von 47, W3 bleibt; neuer Abschnitt 9 zeigt Z1 und Z2 an der neuen App, die ausgelieferte besteht ihn. Prüffälle: 138 in acht
Dateien grün, darin Z1 bis Z4 und das Zurückkommen einzeln gelöschter Einträge als `test.fail`
(`tests/fuenftpruefung-sofortkorrektur.spec.ts`). `npm run lint` ohne Befund. Z3 und Z4 sind nur nachgestellt, nicht am echten Stapel
und nicht an der ausgelieferten App gelaufen. Die ganze Telefonreihe wurde nicht wiederholt.


## Vierte Prüfung: Durchgang am echten Stapel (`15ac2204`)

**Urteil: Bedingung 2 ist erfüllt.** Am echten lokalen Stapel wurde kein Rückschritt gegenüber `main` gefunden, und die
Zusagen der Korrektur halten. Der Durchgang hat aber zwei schwere **alte** Fehler gezeigt (W1, W2): Die Zweitschrift lässt sich auf
einem frischen Gerät nicht verlässlich zurückholen. Offen bleibt Bedingung 1 (Entscheidung zu N2).

**Aufbau.** Datenbank, Anmeldedienst und PostgREST aus den Supabase-Abbildern, Docker-Netz ohne Ausgang, nur die Migrationen von
`main`, Zeitpläne nach aussen entfernt. Gebaute App im Browser, echte Anmeldung, echte Zugriffsregeln. Stapelskript:
`tests/real/serverschutz/stapel.sh` von `cloud/serverschutz-alte-apps`, mit eigenem Präfix, nicht eingecheckt.
Durchgang: `tests/real/sofortkorrektur/echte-app.mjs`.

**Lauf.** In zwei Läufen über acht Abschnitte 47 von 47 Punkten erfüllt, dazu 3 Befunde an der neuen App (W1, W2, W3). Gegenprobe mit der ausgelieferten
App: Der Widerruf wird nicht zurückgemeldet, und B teilt Check-ins und Gesundheitsangaben von A im eigenen Namen; der
Durchgang erkennt die Mängel also. Zusätzlich 82 Prüffälle (drei Prüfdateien und `health.spec.ts`) grün, `npm run lint` ohne Befund. Die
ganze Telefonreihe wurde nicht wiederholt.

| Weg | Ergebnis |
|---|---|
| Abgleich | Zwei Geräte, Ab- und Anmelden: in Ordnung. Abweichende Dokumente führen zur Rückfrage, beide Stände bleiben. |
| Gesundheits-Zweitschrift | Nur Chiffrat auf dem Server, kein Dokumentenabgleich nebenbei, «Zweitschrift löschen» leert sie. Einschränkung: W2. |
| Widerruf | Kommt auf dem anderen Gerät an, wird nicht aufgehoben, Neues wird zurückgehalten und genannt. Der Text sagt jetzt, dass die Zeilen auf dem Server bleiben. |
| Uhr | Mit einer Uhr ein Jahr vor: Widerruf kommt an, neu einwilligen und wieder widerrufen geht (R3 behoben), eine unbekannte Erteilung hebt den Widerruf nicht auf (R2 behoben). Rest: W3. |
| Gemeinsames Gerät | B überträgt nichts, auch nicht über «Neue Phrase», Check-ins oder Trainerfreigabe. A wird danach gefragt und gleicht ab. |
| Aktualisierung | Bestand aus der ausgelieferten App: Wer abgeglichen hat, merkt nichts. Ohne Vermerk führt Export, Einlesen, Bestätigen zum Ziel. |
| Team, Trainer | Beitreten, arbeiten, verlassen, Trainer am Gerät des Inhabers: nichts gemischt, nichts verloren. Freigabe an einen Trainer kommt lesbar an. |
| Fremdes Konto | Liest, schreibt und löscht unmittelbar am Dienst nichts von A. |

### Befunde

| Nr. | Schwere | Befund | Gegenüber `main` |
|---|---|---|---|
| W1 | hoch | **Ein frisches Gerät holt den ersten Athleten nicht vom Server.** Der leere Platzhalter und der erste Athlet jedes Kontos heissen beide `athlete-1`; `syncOnce` überspringt vorhandene Kennungen (`local.has(id)`), `mergeAthletes` ebenso. Die App meldet keinen Fehler. Gibt der Mensch dort etwas ein, kommt die Konfliktfrage, und ihr Knopf ersetzt den guten Serverstand. | gleich, dort nachgestellt |
| W2 | hoch | **Gesundheitsangaben kommen auf dem zweiten Gerät nicht an, wenn nie Dokumente abgeglichen wurden.** Die Gerätekennung legt nur der Dokumentenabgleich an. Fehlt sie auf beiden, gelten fremde Zeilen als eigene. Der Zeitstand rückt trotzdem vor, sodass sie auch später nicht kommen. | gleich, dort nachgestellt |
| W3 | niedrig | Nach einem Widerruf am richtig gehenden Gerät lässt sich am Gerät mit vorgehender Uhr (über eine Minute) nicht neu einwilligen; am anderen Gerät geht es. Sichere Richtung. | neu, bekannter Rest |

**Einordnung.** W1 und W2 halten die Sofortkorrektur nicht auf: Sie macht beides nicht schlechter. Sie sollten aber mit ihr oder
unmittelbar danach behoben werden, denn der neue Hinweis bei einem fremden Bestand nennt das Leeren des Geräts als Ausweg, und wer
sich dabei auf den Server verlässt, bekommt seinen ersten Athleten nicht zurück. Kleinste Abhilfe: W1 einen leeren Platzhalter beim Holen nicht als vorhanden
zählen; W2 die Gerätekennung auch im Gesundheitsabgleich anlegen und Zeilen ohne Kennung nie als eigene behandeln.

**Nicht geprüft:** Edge Functions (Kontolöschung, Zahlung, Push), Dateiablage, Realtime, Bestätigungsmail (im Stapel aus), andere Browser. Freischaltungen und
die Verknüpfung Trainer und Athlet wurden unmittelbar in der Datenbank angelegt. Einige Eingaben wurden in den Gerätespeicher geschrieben, nicht getippt.

---

# Frühere Prüfungen

## Dritte Prüfung (`1b7743fb`)

**Urteil: ja, mit zwei Bedingungen (unten).** Es gibt keinen Codefehler mehr, der die Auslieferung aufhalten muss. N1 bis N7
sind behoben, N8 nur zum Teil. Dies ist keine Abnahme der Synchronisation: Alles lief gegen einen nachgestellten Server.

**Lauf.** Meine neun Gegenbeispiele der zweiten Prüfung in meiner Fassung, ohne Markierung: alle grün. Meine Fälle der
ersten Prüfung: 11 von 12 grün, der zwölfte scheitert wie zuvor nur an der Rückfrage. Neue Fälle in
`tests/drittpruefung-sofortkorrektur.spec.ts`: 14, davon 5 als `test.fail` (ohne Markierung alle fünf rot). Zusammen mit
den Dateien des Erbauers und den zwei früher roten: 83 bestanden, 0 rot. `npm run lint` ohne Befund. Die ganze Reihe
wurde nicht wiederholt; 1672/0/7 ist die Angabe des Erbauers.

### Zwingend vor der Auslieferung

1. **Entscheidung des Betreibers zu N2 (Variante A oder B).** Der Abgleich ist ab Werk aus. Wer angemeldet ist und nie
   abgeglichen hat, ist deshalb kein Randfall. Für alle diese Menschen sind Abgleich, Zweitschrift der Gesundheitsangaben und
   Trainerfreigabe gesperrt, bis sie exportieren, einlesen und bestätigen, auch ohne jeden Kontowechsel. Das ist sicher und
   verliert nichts, trifft aber bestehende Nutzer und muss gewollt und angekündigt sein.
2. **Ein Durchgang am echten, nicht produktiven Supabase-Stapel:** anmelden, abgleichen, Konto wechseln, Team betreten und
   verlassen, Widerruf über zwei Geräte. Diese Wege sind bisher nur nachgestellt.

### Bekannter Rest, darf bleiben

| Nr. | Schwere | Rest | Gegenüber `main` |
|---|---|---|---|
| R1 | mittel | **Widerruf und Löschen erreichen den Server nicht.** Die verschlüsselten Zeilen bleiben und kommen auf ein neues Gerät zurück; die App sagt «Widerrufen, die Einträge wurden gelöscht». Als Nächstes zu beheben, mindestens der Text. | gleich |
| R2 | mittel | **Vorgehende Uhr, Erteilung noch unbekannt:** Sie übertrifft einen späteren Widerruf auf einem anderen Gerät. Der Erbauer nennt den Rest. | in dieser Reihenfolge schlechter |
| R3 | mittel | **Vorgehende Uhr beim Widerruf:** Eine neue Einwilligung wird bei jedem Abgleich wieder aufgehoben, bis die wirkliche Zeit die falsche erreicht; bei falschem Jahr dauerhaft. Sichere Richtung, aber eine Aussperrung. Der Erbauer nennt sie nicht. | neu |
| R4 | niedrig | **Umgehung von «fremd»:** B kann den belegten Bestand von A exportieren, einlesen und bestätigen; der Vermerk von A ist dann weg. Das geht nur mit Absicht. Der Satz «kein Knopf umgeht es» im Bericht des Erbauers stimmt so nicht. | milder |
| R5 | niedrig | **N8 zum Teil offen:** Die Anmeldung lässt den Vermerk stehen, der Abgleich von B überschreibt ihn. Nötig sind ein Bestand aus neuerer Fassung und ein Kontowechsel. | gleich selten |
| R6 | mittel | Ein Trainer im Team, der sich ab- und wieder anmeldet, verliert nicht Abgeglichenes (nennt der Erbauer, gelesen). | gleich |

R2 (teilweise) und R3 hätten eine kleine Abhilfe: Jede Handlung bekommt mindestens den Zeitpunkt der letzten bekannten
Handlung derselben Kategorie plus eine Millisekunde. R2 bleibt für unbekannte Erteilungen; dort hülfe, Zeiten aus der Zukunft zu begrenzen.

### Zu den Fragen

- **N1, Uhr und Gleichzeitigkeit.** Der Widerruf einer *bekannten* Erteilung hält bei Uhren, die auf einer der beiden Seiten eine
  Stunde vor- oder nachgehen. Ein Widerruf während eines laufenden Abgleichs und zwei Geräte, die sich gegenseitig überschreiben,
  laufen auf den richtigen Stand zusammen, danach wird nichts mehr geschrieben. Vier dieser Fälle scheitern auf `main`.
- **N2, Weg.** Export, Einlesen und Bestätigen erhalten den Demobestand unverändert. Der Knopf steht nur dem Konto offen, das eingelesen hat.
  Wer vor dem Anmelden einliest, muss es danach wiederholen.
- **Die zwei geänderten Fälle** geben nur die beanstandete Regel auf. Fall 1: A wird als abgeglichen statt bloss angemeldet
  vorausgesetzt; alle Schutzaussagen stehen noch, die Bestätigung läuft jetzt sogar über `claimStore`. Der bisherige Ablauf (A nie
  abgeglichen) ist im neuen Fall geprüft: B kann nichts übertragen, A ist nicht ausgesperrt. Fall 2: `geschrieben.length = 0` ist
  überflüssig und verdeckt, ob das Bestätigen selbst etwas überträgt. Mit einer Prüfung auf leer an dieser Stelle bleibt der Fall
  grün; sie sollte dort stehen.
- **Neue Sperren:** Bedingung 1 und R3. Ein dauerhaft ausgesperrter Eigentümer wurde sonst nicht gefunden.

**Nicht geprüft:** echter Stapel, andere Browser und Geräteprofile, `npm run security` (laut Erbauer rot durch `npm audit`).

---

# Zweite Prüfung

## Nachprüfung (`3a9e8cb7`)

**Urteil: nein, noch nicht ausliefern.** Die Befunde 1 bis 10 unten sind behoben. Neu ist ein Fehler, der einen
Widerruf aufhebt (N1), und die Zugehörigkeitsregel hat Lücken auf dem gemeinsamen Gerät (N2 bis N5).

**Lauf.** Meine ursprünglichen Fälle ohne `test.fail`: 11 von 12 grün. Der zwölfte scheitert nur an der neuen
Rückfrage und ist mit Zugehörigkeitsvermerk grün. Befund 10 deckt der Fall des Erbauers ab. Die beiden früher roten
Dateien, die Fälle des Erbauers und meine ersten acht neuen: 58 bestanden, 0 rot. `npm run lint` ohne Befund. Die
ganze Telefonreihe wurde **nicht** wiederholt; 1653/0/7 ist die Angabe des Erbauers.

Neue Fälle: `tests/nachpruefung-sofortkorrektur.spec.ts`, damals neun als `test.fail` (ohne Markierung alle neun rot, an der
erwarteten Stelle) und eine Kontrolle. Sie rufen die echten Module gegen einen nachgestellten Server auf, nicht die Oberfläche.

| Nr. | Schwere | Befund | Gegenüber `main` |
|---|---|---|---|
| N1 | hoch | **Ein Widerruf wird vom Abgleich aufgehoben.** Sobald ein Eintrag ohne Einwilligung zurückgehalten wird (`withheld > 0`), rückt der Zeitstand nicht vor. Der nächste Abgleich holt den alten Einwilligungsstand des anderen Geräts erneut, und `mergeHealth` übernimmt ihn ohne Zeitvergleich. Ablauf: Gerät 2 widerruft «Symptome», Gerät 1 hat dort einen neuen Eintrag und gleicht ab, dann widerruft Gerät 1 «Labor» und gleicht ab: «Labor» gilt wieder als erteilt. | neu, derselbe Ablauf ist auf `main` grün |
| N2 | hoch | **Die Selbstbestätigung trifft die falsche Person.** Bestand von A ohne Vermerk (vor dem Update abgemeldet), B meldet sich an: B bekommt «Ja, das sind meine Daten», ein Klick überträgt den Bestand in das Konto von B. Meldet sich B ohne Klick ab, gilt A danach als fremd und kann nicht bestätigen. Der Schutz sind allein die angezeigten Namen. | die Übertragung selbst ist alt, dort ohne Rückfrage; die Aussperrung von A ist neu |
| N3 | mittel | **Was B in den belegten Bestand von A einträgt, geht ungefragt in das Konto von A.** Der Vermerk gilt dem Bestand, nicht dem Eintrag. B wird gesperrt, kann aber weiter eintragen. | nicht verglichen |
| N4 | mittel | **Trainer am Gerät des Teaminhabers:** Der Bestand gilt als belegt, der Abgleich ersetzt ihn trotzdem (`replacePool`). Noch nicht Abgeglichenes und nicht gesicherte Gesundheitsangaben des Inhabers sind dann auf diesem Gerät weg. | nach dem Code gleich, nicht nachgestellt |
| N5 | mittel | **Check-ins im Team:** Beim Trainer mit eigenem Vermerk gibt `publishCheckins` Werte aus dem Team-Bestand unter seinem Konto frei, weil `isProvenOwn` das Team nicht ausschliesst. `shareCategory` nutzt dieselbe Prüfung (gelesen). Das Teilen der Check-ins ist in der Auslieferung ausgeschaltet. | nicht verglichen |
| N6 | mittel | **Import nach einem Abgleich** geht ohne Rückfrage hinaus: `forgetOwner` löscht den Vermerk, der Stand (`pool`) belegt aber weiter. Der Erbauer nennt die Rückfrage nur für Importe ohne bisherigen Abgleich. | nicht verglichen |
| N7 | mittel | **Ein an vollem Speicher gescheiterter Import sperrt danach jedes Speichern** bis zum Neuladen: Das Beiseitegelegte der abgelehnten Datei bleibt vorgemerkt. Eingaben gelten dann nur für die Sitzung. | neu, die Ablage gibt es dort nicht |
| N8 | niedrig | Ein Bestand aus neuerer Fassung gilt als leer, wenn auch keine lesbare Zweitschrift da ist: Der Vermerk von A geht an B über. | neu |

**Kleinste Abhilfe.** N1: den Einwilligungsstand mit Zeitstempel vergleichen oder den Zeitstand trotz Zurückgehaltenem
vorrücken und dieses getrennt merken. N2: ohne Beleg keine blosse Bestätigung mit einem Klick; das ist eine Produktentscheidung.
N7: Vorgemerktes bei abgelehntem Import verwerfen.

**Nicht geprüft:** echter Supabase-Stapel, die neuen Fälle in der Oberfläche, `withdrawCheckins` nach einem Kontowechsel,
das Wiederauftauchen bewusst gelöschter Einträge durch `keepSetAside`.

---

# Erste Prüfung (`7f73d255`)

Die Fälle 1 bis 9 stehen inzwischen in der Fassung des Erbauers in `tests/abnahme-sofortkorrektur.spec.ts`, ohne `test.fail`.

Geprüft: `cloud/sofortkorrektur` (`7f73d255`) gegen `main` (`fcb5f5c8`). Prüfer hat nicht mitgebaut und keinen
Produktcode geändert. Nur erfundene Angaben, nachgestellter Server, Bau mit Platzhalter-Adresse.

**Urteil: nein, so nicht ausliefern.** Zwei Prüffälle, die auf `main` grün sind, sind rot. Fremde
Gesundheitsangaben gelangen nach einem Kontowechsel weiter ins falsche Konto, und die Rettung kann einen Widerruf aufheben.

## Lauf

Ganze Telefonreihe, einmal, `npx playwright test --project=phone --trace off`: Exitcode 1, 1626 bestanden, **2 rot**,
7 übersprungen. Beide roten Fälle einzeln wiederholt: hier rot, auf `main` grün. `npm run lint` ohne Befund.
`scripts/cloud/bau.sh` fehlt auf dem Zweig; benutzt wurde die Fassung von `cloud/abnahme-abgleich`, nicht eingecheckt.
Während der Reihe liefen zeitweise eigene Prüffälle mit.

## Befunde

Die Fälle 1 bis 9 stehen in `tests/abnahme-sofortkorrektur.spec.ts` als `test.fail`: Sie beschreiben das Soll und
melden sich, sobald der Mangel behoben ist. Ohne die Markierung sind alle neun rot.

| Nr. | Schwere | Befund | Gegenüber `main` |
|---|---|---|---|
| 1 | hoch | **Kontowechsel auf gemeinsamem Gerät.** A meldet sich gewöhnlich ab (Bestand bleibt, Stand weg, kein Team-Vermerk). B meldet sich an, die Meldung schickt B zur Synchronisierung. Danach steht `pool` auf B, und der Gesundheitsabgleich schreibt die Angaben und den Einwilligungsstand von A in das Konto von B. Schon der Dokumentenabgleich davor lädt den Bestand von A im Klartext dorthin. Die Meldung «Erst dann ist klar, wessen Daten …» stimmt nicht: Der Abgleich prüft den Eigner nicht. | Schaden bestand schon, die Sperre verhindert ihn nicht |
| 2 | hoch | **Zu langer Text wird gekürzt, auch wo das den Inhalt zerstört.** Ein Foto über 160 000 Zeichen bleibt mit mitten abgeschnittenen Bilddaten im Bestand. Rot: `health-photos.spec.ts:68`, `trainingFocus.spec.ts:171` (dort ist Kürzen vertretbar, der Fall wäre dann bewusst zu ändern). | neu |
| 3 | hoch | **Ein unlesbarer Widerruf wird zur gültigen Einwilligung.** `athlete.consent.withdrawnAt` fällt auf die Vorgabe `null`, `grantedAt` bleibt: Status «erteilt», auch bei bekannt Minderjährigen. Auslöser ist ein beschädigter Bestand oder eine Importdatei. | neu, `main` setzte auf «fehlt» |
| 4 | mittel | **Gesundheitsangaben ohne lesbare Einwilligung werden übertragen.** Nach der Rettung fehlt die Einwilligungszeile, die Einträge bleiben, und `syncHealthOnce` prüft keine Einwilligung. Übertragen wird verschlüsselt, ins eigene Konto. | Weg neu (vorher waren die Einträge weg), fehlende Prüfung alt |
| 5 | mittel | **Der Widerruf löscht Beiseitegelegtes nicht.** Einträge der Kategorie bleiben im Klartext unter `kydon.quarantine.v1`, in der App nicht sichtbar. Ebenso bleibt beim Verlassen eines Teams Beiseitegelegtes aus dem Team liegen (`replacePool` räumt es nicht; gelesen, nicht nachgestellt). | neu |
| 6 | mittel | **Abgleich nach der Rettung kostet den heilen Eintrag auf dem Server.** Ist nur die Fassung auf dem Gerät beschädigt, schreibt der nächste Abgleich das Dokument ohne den Eintrag über die heile Fassung. Nachgestellt mit einem Körperwert; Pläne, Ergebnisse und Termine liegen im selben Dokument. Der Bericht des Erbauers nennt es als offen. | besser als `main`, Vorgabe (c) nicht erfüllt |
| 7 | mittel | **«Neue Phrase» löscht die Zweitschrift ohne Ersatz**, wenn der Bestand unbekannt oder ein Team-Bestand ist: `resetHealthKey` räumt den Server, das erneute Hochladen ist danach gesperrt. Der Text verspricht das Gegenteil. Nachgestellt ohne Stand. | ohne Stand neu |
| 8 | niedrig | **Beiseitelegen bei fast vollem Speicher sperrt jedes Speichern**, auch wenn der gerettete Bestand Platz hätte. Eingaben gelten dann nur für die Sitzung. | neu |
| 9 | niedrig | **Grenzen gelten nicht in allen Feldern, die sofort speichern.** `NumberField` übergibt kein `strict`: Tagebuchgewicht 824 steht im Bestand und wird beim nächsten Laden geleert. Betroffen nach dem Code auch Schlaf, Grösse, Puls, Erinnerungen. Der Bericht des Erbauers behauptet das Gegenteil. | milder als `main`, dort kostete es den Bestand |
| 10 | niedrig | «10.000» wird als 10 gelesen, auch bei Schritten; der Kommentar verspricht «nichts wird umgedeutet». Gelesen, nicht im Bildschirm nachgestellt. | nicht verglichen |

## Zu den einzelnen Fragen

- **(a) Team-Sperre:** Ohne Stand geht keine einzige Abfrage an Tabellen hinaus. Im Team, nach Austritt und nach
  Abmelden mit Vermerk sperrt sie (Fälle des Erbauers, nachgelesen und grün). Lücke: Befund 1.
- **(b) Kommazahlen:** Komma und Punkt werden gelesen, kein `type="number"` ist übrig. Offen: 9 und 10.
- **(c) Rettung:** Über 300 Stellen des Demobestands mit je elf falschen Werten: Nie fehlte mehr als der betroffene
  Eintrag. Das örtliche Laden ist damit deutlich besser als auf `main`. Offen: 2, 3, 6 und 8. Zeitreihen auf dem
  Server werden durch das Beiseitelegen nicht gelöscht (gelesen).
- **(d) Übertragung ohne Erlaubnis:** Der Gesundheitsabgleich löst **keinen** Dokumentenabgleich aus; mit bekanntem
  Stand greift er nur auf `health_entries` zu, auch bei abgeschalteter Synchronisierung. Messwerte gehen erst
  hinaus, wenn der Mensch die Synchronisierung selbst einschaltet und startet. Aber: Wer nur die verschlüsselte
  Zweitschrift wollte, muss nun einmal Messwerte, Tagebuch und Notizen unverschlüsselt hochladen, und die Meldung
  sagt das nicht. Eine Einwilligung prüft der Gesundheitsabgleich nirgends (Befund 4); auch der Dokumentenabgleich
  prüft den Status je Person nicht (wie auf `main`).
- **(e) Regressionen:** Befunde 2, 3, 5, 7 und 8.

## Nicht geprüft

Echter Supabase-Stapel, andere Geräteprofile, Safari, Firefox, Handy-Tastaturen, Übersetzungen auf Sprachgüte.
