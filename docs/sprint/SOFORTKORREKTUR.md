# Sofortkorrektur der ausgelieferten Fassung

> **Auf dem gemeinsamen Kandidaten eingemischt (25.12.2026), nicht abgenommen.** Hier gilt der Kern des neuen Abgleichs. Was die
> Sofortkorrektur darüber hinaus schützte, ist übertragen; Abschnitt 00 sagt, was wo steht. Die Abschnitte ab 0 beschreiben den
> Zweig `cloud/sofortkorrektur` für sich (Bestandsfassung 42), nicht diesen Stand.

## 00. Einmischung in den gemeinsamen Kandidaten

**Übertragen**

| Schutzwirkung | Jetzt |
|---|---|
| Vermerke, Zugehörigkeit, Team-Bestand, «schon im Konto gesehen», offene Löschung der Zweitschrift, Ablage des Unlesbaren auf einem Gerät der Sofortkorrektur | `src/lib/store/legacySofort.ts` übernimmt sie beim ersten Start. Ohne Platz bleiben die alten Vermerke liegen, der nächste Start holt es nach |
| Eine Person bekommt nicht, was einer anderen gleicher Kennung gehört | Dokumente: verschiedene Namen ohne gemeinsamen Anlagezeitpunkt werden getrennt (`domain/birth.ts`, `sync.ts`). Gesundheit: Der verschlüsselte Einwilligungsstand nennt die Person; passt sie nicht, hält der Lauf an und sagt es |
| Einwilligung gilt ganz oder gar nicht | Unlesbar heisst «unklar»: Nichts geht hinaus, nichts wird gelöscht, bis der Mensch antwortet |
| «Serverstand löschen», «Zweitschrift löschen» ohne Netz vorgemerkt | `serverCopy.ts`; `healthSync.ts` holt die Löschung nach, ehe wieder etwas hinaufgeht |
| Widerruf aus der ausgelieferten Fassung vor «Alle Daten löschen» | `rememberWithdrawals` in `healthMemory.ts` |
| Zu grosses Belegfoto kostet das Bild, nicht das Ergebnis | `SIDE_VALUES` in `schema.ts`, mit Meldung und Rohwert |
| «10.000» in Feldern ohne Nachkommastellen | `readInputNumber(…, whole)`; Schritte im Tagebuch |
| Weist der Server eine Person ab, gehen die übrigen hinauf | `sync.ts`; die abgewiesene bleibt offen |
| Eigene Profilangaben auf einem frischen Gerät weichen nicht still | `sync.ts`: Was im Konto fehlt, geht mit; steht dort etwas anderes, wird gefragt |
| Datenschutzerklärung: geteilte Check-ins, Löschvermerke, Serverstand löschen | `legal/texts.ts`. Die 90 Tage der Statistik bleiben genannt: `purge_expired` ist hier täglich eingeplant (`20261011100000`) |

**Nicht übertragen, weil der neue Abgleich es anders löst:** Zeitvergleich der Einwilligungen (`mergeConsents`), jetzt über Kennungen
der Zusage und des Widerrufs; Export, Einlesen und Bestätigen bei unbelegter Herkunft, jetzt die Frage «Sind das deine Daten?»; Karte zum
Erstabgleich, jetzt derselbe Weg wie jeder Abgleich mit Rückfrage bei Widerspruch; Halt beim Teambeitritt, jetzt die Wahl, wer mitgeht.

**Anders als in der Sofortkorrektur, zur Kenntnis:** Widerruft ein Gerät eine Kategorie und trägt ein anderes, das davon noch nichts
weiss, dort noch etwas ein, entfernt der Widerruf beim nächsten Abgleich auch diesen Eintrag. Die Sofortkorrektur behielt ihn auf dem
Gerät und nannte ihn. Am echten Stapel gemessen; die Regel stammt aus dem neuen Abgleich und ist hier nicht geändert.

**Beim Zusammenführen verloren und am echten Stapel gefunden, behoben:** Wer im Bestand seines Teams arbeitet, teilte dort Eingetragenes
als eigenen Check-in. Fall in `tests/ausgehend.spec.ts`.

**Prüffälle.** Die neun Dateien der Sofortkorrektur bauten auf Bausteine, die es hier nicht mehr gibt (`adopt`, `storeOwner`, `deletions`,
`healthErase`, `healthPerson`, `syncOnce`, `syncHealthOnce`). Keiner entfiel ohne Gegenstück: Übertragenes steht in `tests/sofort-uebernahme.spec.ts`
(U) und `tests/sofort-rettung.spec.ts` (R), der Rest war hier schon abgedeckt.

| Früherer Fall | Heute geprüft in |
|---|---|
| **abnahme:** ohne Stand keine Abfrage; Kontowechsel, nichts von A zu B; «nur Belegtes»; A ab, B an, A wieder; frisches Gerät ohne Rückfrage | U «unbelegt», «belegt fremder Bestand»; `ausgehend`, `kontobindung`, `besitzer-rueckfrage` |
| mit Stand nur Gesundheitszeilen, auch ohne Abgleich | `sync-gesundheit` «zwei Geräte ohne eigenen Abgleich des Dokuments»; das Dokument wird gelesen, nie geschrieben (so schon nach der siebten Prüfung) |
| neue Phrase löscht die Zweitschrift nicht ersatzlos | `ausgehend` «Phrase ersetzen» |
| Einwilligung unlesbar (vier Fälle); jede Stelle mit elf falschen Werten; Bilder; Widerruf und Beiseitegelegtes; Gewicht; «10.000» (zwei Fälle) | R |
| Unlesbares nimmt dem Server nichts weg; danach neu Eingetragenes gilt; volle Ablage | `sync-fangnetz`, `sync-konflikte` G12, `rettung-gegenpruefung`, `testtag-rettung` |
| Check-ins und Trainerfreigaben nach dem Kontowechsel | `ausgehend` («Check-ins teilen», «Gesundheit freigeben») |
| Import: Zugehörigkeit offen; Team verlassen und Beiseitegelegtes | U «aus einer Datei eingelesen»; `sync-konflikte` «Datei aus einem anderen Konto», `rettung-gegenpruefung`, `sync-besitz` |
| Zurückgehaltenes geht nach neuer Einwilligung hinaus | `sync-gesundheit`, `sync-besitz` |
| geteiltes Gerät in der App | `besitzer-rueckfrage`, `kontobindung`, `sync-abmelden` |
| **nachpruefung:** Kontrolle A/B, B trägt bei A ein, Trainer am Gerät des Inhabers, Wechsel vor dem Update, ohne Vermerk, Bestätigen (zwei Fälle) | `besitzer-rueckfrage`, `fremdpruefung-besitzer`, `kontobindung`, `sync-abmelden` |
| neuere Fassung gilt nicht als leer (N8, R5) | U «R5» (zwei Fälle), `r11-integritaet` |
| Team: Check-ins, Trainerfreigabe | U «Bestand eines Teams», `health-team`, `ausgehend` |
| Einwilligung über zwei Geräte, jüngere Handlung, falsche Uhr, verpasster Widerruf, älterer Bestand, unlesbarer Widerruf | `sync-gesundheit`, `alteAppAktualisiert`, `sync-einwilligung`, U «unlesbarer Widerruf» |
| gescheiterter Import | `rettung-gegenpruefung`, `sync-merge` (rückgängig) |
| **dritte:** falsch gehende Uhr (vier), gleichzeitig (zwei) | `sync-gesundheit` («vorgehende Uhr», «an irgendeiner Stelle seines Laufs»), `gesundheit-stehende-uhr` |
| R4: Export und Einlesen macht As Bestand nicht zu Bs | bleibt angenommener Rest, siehe unten |
| Weg Export, Einlesen, Bestätigen; nie abgeglichen, B dazwischen; geschützter Weg; Kontrolle | `besitzer-rueckfrage`, `sync-abmelden` («noch nie abgeglichen») |
| **fünfte:** Platzhalter (vier); alter Platzhalter überschreibt nicht | U «zwei Menschen unter einem Konto», `sync-eingabe` («leere Platzhalter»), `sync-konflikte` G9 |
| Nachholen ohne Erlaubnis, Widerruf nur am Server, genau einmal, zweiter Athlet zuerst Gesundheit | `sync-gesundheit`, `gesundheit-person`, `alteAppAktualisiert` |
| «Alle Daten löschen» ohne Abmelden (fünf) | U «übersteht Alle Daten löschen», `sync-abmelden`, `kontobindung`, `sync-konto-geleert` |
| Speicher reicht Abgelehntes weiter | `testtag-rettung`, `rettung-gegenpruefung` |
| **sechste:** Löschen auf gemeinsamem Gerät (vier), letzter Eintrag eines Namenlosen, Rückfrage und Holen (zwei), Nachholen (zwei) | `kontobindung`, `sync-abmelden`, `sync-merge`, `sync-konflikte`, `sync-gesundheit` |
| **siebte:** Widerruf trifft nie eine andere Person (drei Fälle ohne Dokumente) | U «zwei Menschen gleicher Kennung», `health-mitgenommen`, `personenkennung` |
| Einwilligungsstand der ausgelieferten Fassung ohne Person: angehalten | **anders:** siehe Rest 1 |
| Widerruf ohne Netz, dann alles löschen; Kontowechsel und Vermerke; gelöscht hier, älter dort; Abbruch beim Löschen einer Person | U, `sync-gesundheit`, `platzReserve`, `person-loeschen-server` |
| Server ohne die Funktion; Abschrift des Trainers | entfällt am Server (Migration zuerst); `alteAppAktualisiert`, `ausgehend` «Freigabe nach einem Widerruf» |
| Erstabgleich (zwei), Teambeitritt | `besitzer-rueckfrage`, `sync-abmelden`, `sync-merge` |
| «Serverstand löschen» mit Check-ins; abgewiesene Person | U, `ausgehend` «Serverstand löschen», echter Stapel |
| **achte:** offene Rückfrage hält Person A heil (fünf), frisches Gerät bleibt dieselbe Person | U «zwei Menschen», `gesundheit-person`, `sync-person-frage` |
| Widerruf aus der ausgelieferten Fassung (vier) | U, `alteAppAktualisiert` |
| **frisches Gerät** (acht), Gesundheit ohne Dokumente (drei) | `sync-konflikte`, `sync-merge`, `sync-besitz`, `sync-gesundheit`, U |
| **sofortkorrektur:** Kommazahlen (drei) | `ganzzahlfelder`, `zeitfeld`, R |
| Rettung beim Laden (fünf) | `testtag-rettung`, `rettung-gegenpruefung`, R |
| Team-Bestand im Gesundheitsabgleich | U «Bestand eines Teams», `health-team` |
| **loeschung-widerruf:** Eintrag, Person, nur Fehlendes, «Alle Daten löschen», fremdes Konto (acht) | U, `sync-gesundheit`, `sync-merge`, `gesundheit-person` |
| Widerruf, Serverstand, ohne Netz, neu erfasst, vorgemerkte Löschung der Zweitschrift (zehn) | U, `sync-gesundheit`, `gesundheit-seiten`, echter Stapel |

**Reste**

1. Gesundheitszeilen, die nur die ausgelieferte App schrieb, nennen niemanden. Gibt es dazu auch kein Dokument im Konto, lässt sich eine andere
   Person gleicher Kennung nicht erkennen; dann gilt sie als dieselbe. Der erste Abgleich mit dieser Fassung trägt den Namen nach.
2. Steht unter der Kennung einer gelöschten Person inzwischen jemand anderes, verfällt der alte Vermerk: Gelöscht wird dann niemand.
3. War vor dem Aktualisieren abgemeldet worden, fragt der Abgleich bei einzeln Gelöschtem nach, statt still zu löschen.
4. R4: Wer das entsperrte Gerät in der Hand hat, kann eine Datei exportieren und einlesen und die Frage mit «Ja» beantworten. Angenommen.
5. Die Migration muss vor der App auf den Server.
6. **Gesundheitsangaben von Teamathleten.** Die Sofortkorrektur schickte im Team nichts in die verschlüsselte Zweitschrift. Hier führt sie der
   Trainer in seinem eigenen Konto, verschlüsselt mit seiner Phrase und je Person des Teams; beim Inhaber und bei der eigenen Person des
   Trainers liegt davon nichts. Ob sie dort nach dem Austritt bleiben dürfen, entscheidet der Betreiber.
7. Der Löschvermerk eines Trainings- oder Tagebucheintrags behält hier dessen Tag: Der Abgleich ordnet ihn darüber zu. Die Sofortkorrektur
   schrieb einen Ersatztag. Beim Lesen der Datenschutzerklärung mitprüfen.

**Echter Stapel** (`tests/real/sofortkorrektur/echte-app.mjs`, gegen die ausgelieferte App `d951eec9`, Schema 48). Die Abschnitte 13 bis 18, 20 und 23
entfielen, weil sie Bedienteile der Sofortkorrektur prüften, die es hier nicht gibt (Löschstand, Karte zum Erstabgleich, «Diesen Bestand
hochladen», Bestätigen nach dem Einlesen, Server ohne Löschfunktion). Dieselben Lagen prüfen am Stapel `abgleich-abschluss.mjs` (Personen gleicher
Kennung, Widerruf, Aktualisierung), `abgleich-gegenfaelle.mjs` und `serverschutz/konto-funktion.mjs`. Geändert sind 1 (die Notiz kommt ohne
Rückfrage an), 4 und 5 (Frage zur Herkunft statt Export und Einlesen), 6 (Rest 6), 10 und 11 (Löschung mit Vermerk, wie die App sie schreibt), 12 (Rest 7).

Zweig `cloud/sofortkorrektur`, abgezweigt von `main` (`fcb5f5c8`). Vorbereitet, **nicht ausgeliefert, nicht
eingemischt, nicht abgenommen**. Kein Wechsel des lokalen Schemas, keine neue Bibliothek. **Braucht
die Server-Migration `20261224130000_health_delete_withdraw.sql` (unverändert aus `e5a03944`).
Sie liegt bei, ist nirgends eingespielt und muss vor der App auf den Server.** Nur mit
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

## 0f. Betreiberentscheidungen vom 24.12., 13:00 Uhr (Punkte 1 und 3)

**Löschung** nimmt einzelne Einträge oder eine Person weg, die Einwilligung gilt weiter. **Widerruf** beendet die Verarbeitung
(einer Gesundheitskategorie, oder mit dem Ausschalten der Synchronisierung die Übertragung). Beide wirken jetzt auf dem Server.

**Stand der Serverseite:** `b6c4185a` fiel durch die Fremdprüfung und wird nicht benutzt. Es gilt die korrigierte Fassung `e5a03944` (0g).

**Gesundheitsangaben** über die Funktionen aus `20261224130000_health_delete_withdraw.sql` (auf
`cloud/serverschutz-alte-apps`), alles Übrige mit den Rechten und Tabellen von `main`.

- **Gelöscht heisst bestätigt:** Nur bei `status: 'ok'` meldet die App «Auf dem Server gelöscht». Der Server führt Buch, Löschung und
  Widerruf getrennt (`health_deletions`, `health_withdrawals`).
- **Ohne Netz** bleibt es vorgemerkt, sichtbar, und wird wiederholt, auch «Zweitschrift löschen».
- **Server ohne die Funktion:** Die App sagt, dass nichts davon gelöscht ist, und holt es nach. Das Entfernte kommt auf dem Gerät nicht
  zurück. Nur «Zweitschrift löschen» und eine ganze Person gehen auch dort: unmittelbar, danach nachgesehen.
- **«Zweitschrift löschen» ist jetzt auch ihr Widerruf:** Der Server nimmt von keinem Gerät mehr etwas an, bis der Mensch einen neuen
  Schlüssel anlegt. Der Abgleich fragt vorher `my_health_state` und zählt nur, was der Server bestätigt.
- **Gelöscht und neu erfasst** (Kennungen nach dem Tag): `reopen_health_entries` hebt den Vermerk vorher auf.

- **Vermerk statt Vergleich:** Jede Löschung in der App hinterlässt einen Vermerk aus Kennungen (`src/lib/store/deletions.ts`,
  `kydon.deletions.v1`). Nur er löscht auf dem Server; was bloss fehlt, löscht nichts. Er übersteht «Alle Daten löschen».
- **Einzelne Einträge:** Die Zeile bleibt als Löschvermerk ohne Inhalt: Zeitreihen `{}` und Tag 1970-01-01, Gesundheit nur die
  verschlüsselte Kennung. Andere Geräte entfernen den Eintrag daran.
- **Person:** Dokument, Zeitreihen, Gesundheit und Abschriften werden gelöscht, nur im eigenen Bestand und nur bei gleichem
  Anlagezeitpunkt; ihre Gesundheitszeilen werden ganz geleert (ohne die Funktion entfernt). Andere Geräte laden sie nicht wieder hoch, sie fragen: auch hier löschen, oder behalten.
- **Widerruf einer Kategorie:** löscht alle ihre Zeilen, auch solche, die dieses Gerät nie sah. Abschriften für Trainer fallen
  sofort, auch ohne Phrase. Fehlt Netz oder Phrase, steht es offen da und wird nachgeholt.
- **Ganzer Serverstand:** «Serverstand löschen» im Profil, ohne Kontolöschung, auch wenn die Stufe den Abgleich nicht mehr
  enthält. Ausschalten allein löscht nichts und sagt das. «Zweitschrift löschen» nimmt neu auch die Abschriften für Trainer mit.
- **Erstabgleich:** Belegt eigener Bestand bekommt eine Karte (wer liegt hier, wer auf dem Server) und einen Knopf. Unzuordenbares
  behält den Weg über Export, Einlesen, Bestätigen; Fremdes bekommt keinen.
- **Datenschutzerklärung** (führt nur Deutsch und Englisch; die anderen Sprachen zeigen Englisch): Widerruf und Löschung getrennt,
  Löschvermerke, Gesundheitsbereich. Der Satz, Laborwerte würden nicht angenommen, war überholt. **Vor der Auslieferung rechtlich lesen.**
- **Startpaket:** Der Beispielsatz wird beim ersten Öffnen nachgeladen, danach steht er sofort; 1119,0 KB (Bytes/1000) bei einer Grenze von 1126,4.

**Reste:**
- **F3 löst jetzt der Server:** Die Kennungen ausdrücklich gelöschter Einträge überstehen einen Widerruf und eine neue Erlaubnis (Abschnitt 15 am echten Stapel).
- **Reihenfolge:** zuerst die Migration, dann die App. Umgekehrt bleiben einzelne Löschungen und Widerrufe offen stehen.
- `health_withdrawals` hat keine Frist, `health_deletions` fällt nach 90 Tagen erst beim nächsten solchen Vorgang weg. So steht es in der
  Erklärung; die Fristen gehören zur rechtlichen Prüfung.
- `purge_expired()` ist im Repository nirgends eingeplant. Ohne Zeitplan bleiben Löschvermerke bis zur Kontolöschung; so steht es
  in der Erklärung. Dieselbe Funktion trug die «90 Tage» der Nutzungsstatistik. Ohne belegten Zeitplan ist diese Zusage gestrichen (0g).
- Eine alte Fassung auf einem zweiten Gerät kennt die Vermerke nicht und kann Gelöschtes wieder hochladen, bis sie aktualisiert ist.
- Zeilen, die mit einer verlorenen Phrase verschlüsselt sind, erreicht nur «Zweitschrift löschen».
- Was vor dieser Fassung gelöscht wurde, trägt keinen Vermerk und liegt noch auf dem Server. Alte Widerrufe werden nachgeholt.
- Wird die Bezahlstufe scharf geschaltet, liegt `/gesundheit` samt Widerruf hinter der Stufe. Das ist vorher zu ändern.
- Eingelesene Athleten mit älteren Tagebucheinträgen: Nach dem ersten Abgleich gehen nur jüngere Einträge hinauf (auch auf `main` so).

## 0g. Nach der siebten Prüfung (`52cc0896a`) und mit der korrigierten Migration

Alle Fälle aus `tests/siebtpruefung-sofortkorrektur.spec.ts` waren zuerst rot; `test.fail` ist entfernt.

- **S1, Widerruf traf eine andere Person gleicher Kennung:** Nur `athlete-1` kommt in mehreren Beständen vor. Vor jedem Holen, Schreiben,
  Löschen und Widerrufen muss belegt sein, dass Gerät und Server dieselbe Person meinen (`src/lib/supabase/healthPerson.ts`): am
  Anlagezeitpunkt im Dokument, sonst am verschlüsselten Einwilligungsstand, der neu Anlagezeitpunkt und Name trägt. Ohne Beleg hält
  der Gesundheitsbereich für diese Person an, sagt es und schickt zur Rückfrage im Profil. Der Vermerk bleibt offen.
- **S2, offener Widerruf und «Alle Daten löschen»:** Ein Widerruf hinterlässt jetzt wie eine Löschung einen Vermerk und wird mitgezählt. Die
  Warnung steht auch vor «Alle Daten löschen» im Profil. Bis zum Vollzug kommt aus dieser Kategorie nichts zurück.
- **S3:** «Athleten vom Server holen» wirkt auch bei einem hier geleerten Athleten. Dabei gefunden: Derselbe Abgleich hätte danach das
  Geleerte über den eben gewählten Serverstand geschrieben. Auch das ist behoben.
- **S4:** Der Wechsel in ein Team wird sofort festgehalten; ein abgebrochener erster Abgleich sperrt nicht mehr.
- **S5, Server ohne die Funktionen:** Die Abschrift für den Trainer fällt sofort, das Übrige bleibt als offen gemeldet.
- **S6:** Ein nie abgeglichener eigener Bestand wird beim Teambeitritt nicht mehr ersetzt. KYDON hält an und nennt die Auswege.
- **«Serverstand löschen»** nimmt auch die geteilten Check-ins mit.
- **Datenschutzerklärung:** geteilte Check-ins ergänzt (ihre 90 Tage setzt `shared_checkins_purge` täglich durch). «90 Tage, automatisch» für
  die Nutzungsstatistik gestrichen, auch in der Einwilligung aller 8 Sprachen. **Rechtlich zu lesen; eine Frist fehlt dort jetzt.**

**Weist der Server eine einzelne Person ab,** gleicht die App die übrigen trotzdem ab, nennt die Person und behält die Änderung auf dem Gerät.

**Entscheidungen von 19:00 Uhr:** «Synchronisierung ausschalten» und «Serverstand löschen» sind getrennte Knöpfe mit eigener Erklärung;
Ausschalten löscht nichts und sagt das. Die Datenschutzerklärung ist vorbereitet und wartet auf die rechtliche Endprüfung.

**Reste:**
- Wer nur die Zweitschrift nutzt (Synchronisierung aus) und auf zwei Geräten verschiedene oder keine Namen führt, wird angehalten, ebenso
  solange der Einwilligungsstand von einem Gerät mit der alten Fassung stammt. Ausweg: im Profil abgleichen.
- Gleicher Name auf zwei Geräten ohne Dokumentenabgleich gilt als dieselbe Person.

## 0h. Nach der achten Prüfung (`ed208b39`)

Alles zuerst rot nachgestellt (`tests/achtpruefung-sofortkorrektur.spec.ts`), auch die Fälle, die über die Prüfung hinausgehen.

- **A1, nach «Diesen Bestand hochladen» traf der Widerruf doch die andere Person:** Das Profil auf dem Server ist kein Beleg mehr dafür, wem die
  Gesundheitszeilen gehören. Zuerst zählt, wen der Einwilligungsstand nennt. Nennt er niemanden (ausgelieferte Fassung), merkt sich das Gerät, dass
  es das Profil ersetzt hat, und hält an.
  - Dieselbe Lücke hatte «Person löschen»: Auch das trifft die fremden Gesundheitszeilen nicht mehr.
  - Solange die Rückfrage offen ist, wandern auch Tagebuch, Einheiten, Entscheidungen und Mahlzeiten nicht mehr zwischen zwei `athlete-1`. Nach der
    Antwort kommen beide Seiten einmal ganz zusammen.
  - Die Rückfrage sagt jetzt, dass auf dem Server vielleicht jemand anderes liegt, und nennt beide Auswege: gleicher Name, oder neuer Athlet.
- **A2, Widerrufe aus der ausgelieferten Fassung:** Beim Laden, vor dem Leeren und vor dem Einlesen bekommt jeder noch nicht vollzogene Widerruf im
  Bestand seinen Vermerk. Er wird mitgezählt, es wird gewarnt, und nichts kommt zurück.
- **A3:** Die Erklärung sagt, was nach dem Widerruf einer Kategorie bleibt und was nach «Zweitschrift löschen».
- **Zusätzlich gefunden:** Ein frisches Gerät ohne Dokumentenabgleich hielt beim zweiten Mal an, weil es sich nicht merkte, wen es übernommen hatte.
- «Serverstand löschen» scheitert nicht mehr, wenn der Server keine geteilten Check-ins kennt. `docs/sicherheit.md` nachgeführt.

**Reste:**
- Ein **drittes** Gerät, das das ersetzte Profil nur geholt hat, erkennt die andere Person nicht, solange deren Einwilligungsstand noch von der
  ausgelieferten Fassung stammt. Beim ersten Gesundheitsabgleich ihres Geräts mit der neuen Fassung wird er benannt.
- Wer ein Team verlässt und die App schliesst, bevor der eigene Bestand geholt ist, sieht zuerst die Einführung. Der eigene Bestand liegt
  unversehrt auf dem Server und kommt mit dem nächsten Abgleich. Beim Lauf am echten Stapel aufgefallen, nicht geändert.
- Wer die Rückfrage mit «Hochladen» beantwortet, ersetzt weiter das Profil auf dem Server. Das ist seine ausdrückliche Wahl, jetzt mit Warnung.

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

## 1a. Bestand ohne Vermerk (N2): entschieden am 24.12.

Export, Einlesen und Bestätigen bleibt, nur für nie abgeglichene, nicht zuordenbare Bestände. Alle anderen bekommen den geführten
Erstabgleich ohne Dateien (0f). Bestätigen kann nur, wer eingelesen hat; ein Kontowechsel dazwischen nimmt anderen den Knopf.
*Grenze:* Wer das entsperrte Gerät in der Hand hat, kann den Weg auch mit fremden Daten gehen; er sieht und exportiert sie dort ohnehin.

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

## 3. Löschung und Widerruf erreichten den Server nie: behoben (0f)

Ursache auf `main`: Geholt wird nur, was **jünger** ist als der letzte Abgleich, als gelöscht gilt nur, was **älter** ist. Die Menge der
Grabsteine war immer leer. Die naheliegende kleine Behebung hätte aus jedem unvollständigen Bestand echte Löschungen gemacht;
darum ausdrückliche Vermerke.

## Prüfungen

Keine Selbstabnahme; eine erneute unabhängige Prüfung steht aus.

- Ganze Telefonreihe auf dem endgültigen Stand, `--trace off`: **Exitcode 0, 1783 bestanden, 0 rot, 7 übersprungen.** Zwei der bestandenen Fälle
  sind offene Reste als `test.fail` (R4, R5).
- **Geänderte Prüffälle der achten Prüfung:** Die drei `test.fail` sind normale Fälle. Der Fall zu A2 speichert den Bestand vor dem Leeren, wie es die
  App tut; ohne gespeicherten Bestand wüsste niemand vom Widerruf. Am Stapel zählen die Abschnitte 20 bis 22 jetzt als Prüfung, 23 ist neu.
  Abschnitt 6 wartet nach dem Verlassen des Teams, bis der eigene Bestand geholt ist.
- **Geänderte Prüffälle nach der siebten Prüfung:** `abnahme…`: zwei Fälle erlauben jetzt das Lesen des Dokuments (geschrieben wird weiter nichts), einer
  vermerkt den eigenen Bestand als abgeglichen (S6). `nachpruefung…`: der nachgestellte Einwilligungsstand nennt die Person (S1). Abschnitt 19 am echten
  Stapel: ohne die Löschfunktion bleiben die Zeilen auf dem Server liegen.
- **Geänderte Prüffälle früherer Prüfungen:** N2 (Entscheidung 1: unbelegt, nicht bestätigbar statt offener Rest); R1 (Löschung mit Vermerk, kein
  `test.fail` mehr); ein Zeitstempel in der Nachprüfung wird früher gelesen; Knopf- und Hinweistexte zum Widerruf in `abnahme…` und
  `health.spec.ts`; `sofortkorrektur.spec.ts` und die nachgestellten Server beantworten neu `my_health_state` und die Löschfunktionen
  (`tests/gesundheitsserver.ts`).
- `scripts/cloud/bau.sh` fehlt hier und wurde nur benutzt, nicht eingecheckt. Server: Platzhalter-Adresse, nachgestellt.
- `npm run lint`, `checkLocale` (7 Sprachen gegen Deutsch): ohne Befund.
- `npm run security` ist **rot**: `npm audit` meldet Funde in Abhängigkeiten, die dieser Zweig nicht ändert.
- Echter lokaler Stapel (Netz ohne Ausgang), Endstand, mit der Migration: Abschnitte 1 bis 15 und 17 bis 23 gelaufen und erfüllt; 8, 9 und 11 zeigen für
  den neuen Stand nur Behobenes. W3 bleibt offen. Zwei Abschnitte waren beim ersten Mal rot und nach einer Änderung am Prüfskript grün: 6 (verliess die
  Seite mitten im Holen; siehe Reste in 0h) und 23 (las die Rückfrage, bevor sie erschien). Ohne die Migration: 5, 6, 16, 20, 21 und 23 erfüllt.
  Die Gegenprobe mit der Fassung von `main` zeigt fünf Mängel bei Löschung und Widerruf.
- Startpaket: 1 120 172 Bytes, Grenze 1 126 400.
- Nicht geprüft: Tablet, Quer- und Desktopprofil, Safari, Firefox, Handy-Tastaturen, Edge Functions, Dateiablage.
  Die neuen Texte hat niemand muttersprachlich gelesen.
