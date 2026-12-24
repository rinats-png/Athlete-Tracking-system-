# Sofortkorrektur der ausgelieferten Fassung

Zweig `cloud/sofortkorrektur`, abgezweigt von `main` (`fcb5f5c8`). Vorbereitet, **nicht ausgeliefert, nicht
eingemischt, nicht abgenommen**. Kein Schemawechsel, keine neue Bibliothek, keine Migration. Nur mit
erfundenen Angaben und nachgestelltem Server geprüft.

## 0. Nachbesserung nach der Fremdprüfung

Grundlage: `FREMDPRUEFUNG-SOFORTKORREKTUR.md` auf `cloud/abnahme-sofortkorrektur`. Alle Befunde 1 bis 9 zuerst
nachgestellt. Die Prüffälle stehen in `tests/abnahme-sofortkorrektur.spec.ts` ohne `test.fail`. Geändert wurde an
ihnen zweierlei: Der Fall zu Befund 6 vermerkt vorab, dass der Bestand dem Konto gehört (ohne Beleg geht
nichts mehr hinaus), und der Fall zu Befund 1 prüft zusätzlich die Dokumente. Der Rest der Datei ist neu.

| Nr. | Stand | Was jetzt gilt |
|---|---|---|
| 1 | behoben | Abschnitt 1. Kein Weg überträgt ohne belegte Zugehörigkeit. |
| 2 | behoben | Gekürzt wird nur beschreibender Freitext. Zu grosse Bilder und anderes: Feld leer, wo erlaubt, sonst Eintrag beiseite. Der Trainersatz im Schwerpunkt geht als Ganzes beiseite, wie auf `main`. |
| 3 | behoben | Eine Einwilligung gilt ganz oder gar nicht. Auch eine Zahl in `withdrawnAt` machte sie zu «erteilt», in beiden Arten von Einwilligung. |
| 4 | behoben | Einträge ohne gültige Einwilligung bleiben hier und werden gezählt. Ein beiseitegelegter Einwilligungsstand ersetzt den heilen auf dem Server nicht. |
| 5 | behoben | Widerruf löscht auch das Beiseitegelegte der Kategorie, Austritt das des Teams. Eigenes wird beim Beitritt zurückgestellt. |
| 6 | behoben, mit Rest | Stellen, die hier beiseiteliegen, behält der Server, solange hier nichts Neues eingetragen ist. Rest: Listeneinträge ohne Kennung. |
| 7 | behoben | «Neue Phrase» prüft vor dem Löschen, ob dieser Bestand überhaupt hinaus darf. |
| 8 | behoben, mit Rest | Der gerettete Bestand macht zuerst Platz. Reicht der Speicher auch dann nicht, gilt die Eingabe weiter nur für die Sitzung. |
| 9 | behoben | `NumberField` gibt nichts ausserhalb der Grenzen weiter. Ausnahme: die Testeingabe, die selbst prüft und sperrt. |
| 10 | behoben | «10.000» wird in Feldern ohne Nachkommastellen als nicht eindeutig gemeldet. In Feldern mit Nachkommastellen bleibt es 10. |

**Beim Beheben zusätzlich gefunden (gleiche Ursache wie Befund 1):** Check-ins gingen nach dem Kontowechsel **von
selbst** im Namen von B hinaus, weil der Schalter im Bestand steht. Ebenso liess sich eine Trainerfreigabe von
As Gesundheitsangaben in Bs Namen erteilen. Beide Wege prüfen jetzt die Zugehörigkeit. `report_plan_completion`
weist fremde Zuweisungen auf dem Server ab (gelesen, nicht nachgestellt).

## 0a. Zweite Nachbesserung (Nachprüfung von `3a9e8cb7`)

Alle neun Gegenbeispiele zuerst nachgestellt (alle rot). `tests/nachpruefung-sofortkorrektur.spec.ts` ist unverändert
übernommen, nur `test.fail` ist entfernt und neue Fälle sind angehängt. In der Datei der ersten Prüfung sind zwei
**eigene** Fälle geändert, weil sie die beanstandete Regel festhielten: A gilt dort jetzt als belegt, und der
Ablauf in der App geht über Export und Import.

| Nr. | Stand | Was jetzt gilt |
|---|---|---|
| N1 | behoben | Einwilligungen werden je Kategorie nach der jüngeren Handlung zusammengeführt, bei Gleichstand gilt der Widerruf (`mergeConsents`). Der Zeitstand rückt immer vor, Zurückgehaltenes wird getrennt gemerkt. Der Einwilligungsstand wird bei jedem Abgleich ganz gelesen; trägt der Server den älteren, wird er berichtigt. |
| N2 | vorsichtigste Variante, **Entscheidung offen** | Abschnitt 1a. |
| N3 | behoben | War inzwischen ein anderes Konto angemeldet, wird A einmal gefragt, bevor wieder etwas hinausgeht. Einzelne Einträge kann KYDON niemandem zuordnen; das sagt der Hinweis. |
| N4 | behoben für das Gerät des Inhabers | Der Bestand des Inhabers bleibt liegen, der Trainer bekommt «fremd». Stand wie `main`: Meldet sich ein Trainer **im Team** ab und wieder an, ersetzt der Abgleich den Team-Bestand; nicht Abgeglichenes ist dann weg. |
| N5 | behoben | `isProvenOwn` schliesst Team-Bestände aus, für Check-ins und Trainerfreigaben. |
| N6 | behoben | Ein Import wird immer gefragt, auch nach einem früheren Abgleich. |
| N7 | behoben | Ein abgelehnter Import stellt die Ablage auf den Stand davor zurück. |
| N8 | behoben | Bei einem Bestand aus neuerer Fassung ändert das Anmelden keinen Vermerk. |

## 0b. Nach der dritten Prüfung (`1b7743fb`)

- **R3 behoben:** Eine neue Einwilligung liegt nie vor der letzten bekannten Handlung (`grantConsent`). Sie gilt damit
  auch nach einem Widerruf mit vorgehender Uhr. Nur dann steht am Vermerk eine Zeit in der Zukunft.
- **R2 weitgehend behoben:** Eine Erteilung, die über eine Minute in der Zukunft liegt, schlägt einen Widerruf nur, wenn sie
  erkennbar auf ihn antwortet. Sonst gilt der Widerruf, und zwar dauerhaft und auf allen Geräten.
- **Rest von R2:** Das Gerät mit der falschen Uhr gleicht erst ab, wenn die Zeit seine Uhr eingeholt hat. Dann sieht die
  Erteilung echt aus und gilt. Sicher wäre nur ein Vermerk, welchen Widerruf eine Erteilung kannte; das verlangt ein neues Feld
  im Schema.
- **R1, Text behoben, Löschung offen:** Die App sagt beim Widerruf in allen 8 Sprachen, dass nur auf diesem Gerät gelöscht wird
  und die Zweitschrift auf dem Server bleibt, bis man sie löscht. Die **Rechtstexte** sind nicht geändert: Die
  Datenschutzerklärung nennt das Löschen der Angaben als Weg des Widerrufs. Das braucht eine Entscheidung und rechtliche Prüfung.
- **Weiter offen:** R4, R5 und die Frage zu N2 stehen in `tests/drittpruefung-sofortkorrektur.spec.ts` als `test.fail`; R6 siehe N4.

## 0c. Nach dem Durchgang am echten Stapel (`15ac2204`)

Beide Fehler stammen aus `main` und wurden zuerst am echten Stapel nachgestellt (`tests/real/sofortkorrektur/echte-app.mjs`, Abschnitt 8).

- **W1, frisches Gerät holt den ersten Athleten nicht.** Der leere Platzhalter heisst wie der erste Athlet jedes Kontos. Er gilt
  beim Holen nicht mehr als vorhanden (`src/lib/store/adopt.ts`). Ersetzt wird er nur, wenn er nichts Abweichendes trägt (Abschnitt 0d). Hiesige Gesundheitsangaben und Peak Weeks bleiben stehen. Steht dort mehr, bleibt es liegen.
- **W2, Gesundheitsangaben kommen ohne Dokumentenabgleich nicht an.** Der Gesundheitsabgleich legt die Gerätekennung jetzt selbst
  an (`device.ts`). Zeilen ohne Kennung aus der früheren Fassung werden einmal nachgeholt, aber nur in Kategorien, in die hier nie
  eingewilligt wurde: Sonst käme eine eigene Löschung zurück. In widerrufene Kategorien kommt vom Server nichts zurück.
- **«Alle Daten löschen» setzt auch den Abgleichstand und die Gerätekennung zurück.** Sonst käme beim nächsten Abgleich nicht
  alles wieder. Folge: Was auf dem Server liegt, kommt mit dem nächsten Abgleich zurück, auch einzeln Gelöschtes (Abschnitt 3).
- **Hinweis «fremd»:** rät zuerst zu einem anderen Gerät und nennt das Leeren erst, wenn die andere Person hier exportiert hat.

## 0d. Nach der fünften Prüfung (`a2808b60`)

- **Z1, Löschen ohne Abmelden sperrte den Abgleich.** `clearData` behält, gegen welches Konto abgeglichen wurde; dazu vermerkt
  `noteCleared` das angemeldete Konto, auch wenn nie abgeglichen wurde. Ohne Anmeldung wird nichts vermerkt.
- **Z2, Selbst Eingetragenes im Profil wurde still ersetzt.** Weicht hier etwas ab (auch Notizen, Pläne, Aktivitäten), wird gefragt.
  Bis zur Antwort bleibt beides stehen, auch die Zeitreihen mischen sich nicht. «Athleten vom Server holen» ersetzt den namenlosen
  Athleten auf Wunsch; Hochladen wird dort nicht angeboten, es ersetzte einen ganzen Athleten durch fast nichts. Gleiche Angaben,
  Einstiegsstand, Sprache und Masseinheit lösen keine Frage aus.
- **Z3, unter der früheren Fassung geleert:** Ein leerer Platzhalter gilt nie als «gesehen»; Zeitreihen kommen dann ganz, auch
  eigene Zeilen. Gesundheitsangaben werden einmal nachgeholt, wo hier nie eingewilligt wurde.
- **Z4, Gesundheit vor den Dokumenten:** Der Abgleich merkt sich Athleten, die es hier noch nicht gibt, und holt ihre Angaben nach.
- **Text beim Löschen** (8 Sprachen): Was auf dem Server liegt, kommt mit «Jetzt abgleichen» zurück, auch einzeln gelöschte Gesundheitseinträge.

**Rest:** Einzeln gelöschte Gesundheitseinträge kommen nach dem Leeren zurück (R1, ein `test.fail`). Früher verpasste Peak Weeks und
Einträge in Kategorien mit eigener Einwilligung holt nur ein frisch geleertes Gerät. Hat der Server nur Athleten mit anderer Kennung,
bleibt ein namenloser mit eigenen Profilangaben daneben stehen. W3 bleibt.

## 0e. Nach der sechsten Prüfung (`1c11c7fd`)

- **Y1, der letzte Eintrag eines namenlosen Athleten kam zurück:** Schon geholt und gleicher Anlagezeitpunkt wie auf dem Server heisst
  jetzt: derselbe Athlet, kein Platzhalter. Wie auf `main` bleibt er hier geleert, das Serverdokument bleibt stehen.
- **Y2, alter Abgleichstand nach verschwundener Sitzung:** Nach dem Löschen fällt er weg, wenn seither ein anderes Konto angemeldet
  war oder niemand angemeldet ist.

## 1. Wem der Bestand gehört

Die Regel steht in `src/domain/storeOwner.ts`, der Vermerk unter `kydon.store.owner`. Er übersteht das Abmelden.
Geprüft wird vor dem ersten Zugriff auf eine Tabelle.

- **Belegt:** auf unberührtem Gerät angemeldet, mit diesem Konto abgeglichen, oder ausdrücklich bestätigt.
- **Zu bestätigen:** Der Bestand war belegt der eigene, aber ein anderes Konto war seither hier; oder dieses Konto hat ihn
  eben eingelesen. Nichts geht hinaus, bis der Mensch bestätigt. Das ist eine Selbstauskunft, kein Nachweis.
- **Unbekannt:** kein Vermerk. Nichts geht hinaus, kein Knopf; der Hinweis nennt die Namen und den Weg (1a).
- **Fremd:** Nichts geht hinaus, nichts wird ersetzt, kein Knopf. Export und Einlesen umgehen es mit Absicht (R4).
- **Team-Rest:** wie fremd. Damit ist auch die früher gemeldete Lücke zu, dass der Dokumentenabgleich nach Abmelden
  und Austritt den Team-Bestand ins eigene Konto lud.

**Die Pflicht zum Dokumentenabgleich vor der verschlüsselten Zweitschrift ist entfernt.** Es genügt die Zugehörigkeit;
der Gesundheitsabgleich greift nur auf `health_entries` zu.

**Folgen:**
- Wer sich vor der Umstellung abgemeldet hat, oder angemeldet ist und nie abgeglichen hat, muss einmal exportieren,
  einlesen und bestätigen. Wer angemeldet ist und abgeglichen hat, merkt nichts.
- Teammitglieder haben, solange sie im Team sind, keine Zweitschrift ihrer Gesundheitsdaten. Inhaber sind nicht betroffen.
- Was schon mit der alten Fassung in ein falsches Konto gelangt ist, lässt sich hier weder erkennen noch zurückholen.

## 1a. Offene Frage an den Betreiber (N2): Bestand ohne Vermerk

Auf dem Gerät liegen Daten, und KYDON weiss nicht, wem sie gehören. Wie wird daraus ein belegter Bestand?

- **Variante A, umgesetzt: Export, Einlesen, Bestätigen.** Es gibt keinen Knopf. Wer der Eigentümer ist, exportiert im
  Profil, liest die Datei wieder ein und bestätigt dann. Bestätigen kann nur, wer eingelesen hat; ein Kontowechsel dazwischen
  nimmt anderen den Knopf. Blosses Anmelden macht niemanden zum Eigentümer und sperrt niemanden aus.
  *Nachteil:* drei Schritte für alle Betroffenen. *Grenze:* Wer das entsperrte Gerät in der Hand hat, kann den Weg
  auch mit fremden Daten gehen; er sieht und exportiert sie dort ohnehin. Verhindert ist die Übertragung aus Versehen.
- **Variante B, vorher (`3a9e8cb7`): Bestätigung mit einem Klick**, unter Anzeige der Namen. *Vorteil:* ein Schritt.
  *Nachteil:* Auf einem geteilten Gerät überträgt ein unbedachter Klick Gesundheitsangaben einer anderen Person in
  ein falsches Konto; das lässt sich nicht zurückholen.

Umstellen auf B heisst: in `mayClaim` jeden unbekannten Bestand zulassen, den Text `storeOwner.unknown` anpassen und den
Fall «B kann ihn nicht mit einem Klick …» bewusst ändern.

## 2. Kommazahlen

- Alle `type="number"` sind durch `NumberInput` ersetzt: Komma und Punkt gelten, Unlesbares bleibt stehen und
  wird gemeldet. Bei ganzen Zahlen wird 7,5 gemeldet statt gespeichert. Felder, die sofort speichern, geben
  nichts ausserhalb der Grenzen weiter.
- Anders als auf `cloud/b-ganzzahlfelder` ist es **ein** schlankes Feld; der Zweig liegt 1935 Commits vor
  `main` und liess sich nicht übernehmen.
- **Rettung beim Laden** (`salvage.ts`, ersetzt die grobe Rettung): Angefasst wird nur die beanstandete Stelle.
  Unmögliche Zahl → leer, zu langer Freitext → gekürzt, zu grosses Bild → leer oder Eintrag beiseite, sonst geht der kleinste betroffene Eintrag beiseite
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
  nichts verloren).
- Schon falsch gespeicherte Werte innerhalb der Grenzen (7,5 als 75) sind nicht erkennbar.
- Die Peak Week hat keine eigene Einwilligungskategorie und geht verschlüsselt ins eigene Konto. Der
  Dokumentenabgleich prüft den Einwilligungsstand je Person nicht (wie auf `main`).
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

Keine Selbstabnahme; eine erneute unabhängige Prüfung steht aus.

- Ganze Telefonreihe gegen den Produktionsbau, `--trace off`: Exitcode 0, **1737 bestanden, 0 rot,
  7 übersprungen**; vier der bestandenen Fälle sind als `test.fail` markierte offene Reste (R1, R4, R5, N2). Darin `health-photos.spec.ts:68` und `trainingFocus.spec.ts:171`, beide unverändert.
- `scripts/cloud/bau.sh` fehlt hier und wurde nur benutzt, nicht eingecheckt. Server: Platzhalter-Adresse, nachgestellt.
- `npm run lint`, `checkLocale` (7 Sprachen gegen Deutsch): ohne Befund.
- `npm run security` ist **rot**: `npm audit` meldet Funde in Abhängigkeiten, die dieser Zweig nicht ändert.
- Durchgang am echten lokalen Stapel (nur Migrationen von `main`, Netz ohne Ausgang): 52 von 52, danach für Y1 noch einmal 17 von 17 (Abschnitte 1, 6, 8 bis 11), W1, W2, Z1, Z2 und Y1 behoben (Z3 und Z4 nur nachgestellt), W3 offen;
  die Gegenprobe mit der Fassung von `main` zeigt W1 und W2 weiterhin.
- Das Startpaket misst 1099,8 KB bei einer Grenze von 1100 KB: Es ist praktisch voll.
- Nicht geprüft: Tablet, Quer- und Desktopprofil, Safari, Firefox, Handy-Tastaturen, Edge Functions, Dateiablage.
  Die neuen Texte hat niemand muttersprachlich gelesen.
