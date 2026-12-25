# Fremdprüfung der Sofortkorrektur

Der Prüfer hat den Code nicht gebaut und nichts daran geändert. Frühere Prüfungen: `docs/sprint/FREMDPRUEFUNG-SOFORTKORREKTUR.md`.

# Elfte Prüfung (`bcfc4078`)

**Urteil: auslieferbar, die Migration zuerst.** B1 und B2 sind behoben, auch in der Gesundheits-Zweitschrift. Aus der Behebung ist kein neuer Fehler
gefunden. Geprüft ist nur der Unterschied zu `a1664c47`; Server und Migrationen sind darin unverändert.

| Frage | Ergebnis | Nachweis |
|---|---|---|
| B1, Löschen während eines Laufs | Behoben. Dieselbe Bedienung an der gebauten App: vorher lag die gelöschte Einheit auf dem Server, jetzt nicht. | Stapel 50 gegen beide Fassungen, nachgestellter Server |
| B2, Erfassen während eines Laufs | Behoben, auch für Änderungen. Vorher fehlte der Check-in auf dem Server, jetzt ist er da. Nebenbei behoben: Bei nachgehender Geräteuhr blieben Einträge liegen. | ebenso |
| Gesundheits-Zweitschrift | Löschen und Erfassen zu jedem Zeitpunkt eines Laufs gehalten; auch ein Widerruf und das Löschen der ganzen Person (eigene Fälle; die beiden hielten schon vorher). | nur nachgestellter Server |
| Doppeltes Hochladen | Keines: Ruhige Läufe schreiben nichts neu. Ein Eintrag mit vorgehender Uhr geht bei jedem Lauf erneut hinauf, bis die Zeit erreicht ist; das war schon vorher so und verdoppelt nichts. | Stapel 50, nachgestellter Server |
| Wiederbelebung | Auf dem Server keine, auch nicht, wenn ein anderes Gerät während des Laufs löscht, und auch nicht durch ein Gerät mit der alten App. | Stapel 41, nachgestellter Server |
| Rückfall und wieder vorwärts | Unverändert in Ordnung; das neue Feld im Abgleichstand stört die alte App nicht. | Stapel 42 |

## Restrisiken

- **B4, neu gefunden, vorbestehend, blockiert nicht:** Löscht oder erfasst ein **anderes** Gerät etwas, nachdem dieser Lauf geholt hat und bevor er endet, bekommt dieses
  Gerät es nicht mehr mit, auch nach drei weiteren Läufen. Der Server ist richtig; dieses Gerät zeigt den gelöschten Eintrag weiter, der neue fehlt ihm. Ändert
  jemand den gelöschten Eintrag hier, ginge er wieder hinauf (aus dem Code gelesen). Ursache: Der Lauf merkt sich am Ende die jüngste Serverzeit statt der jüngsten geholten.
  Belegt am nachgestellten Server, gleich in `a1664c47`; in `d951eec9` und in der Gesundheits-Zweitschrift steht dieselbe Zeile, dort nur gelesen. Bald beheben.
- Was die ausgelieferte App oder `a1664c47` nach B2 schon ausgelassen hat, wird nicht nachgeholt. Es geht erst hinauf, wenn es geändert wird. Vom Erbauer genannt, stimmt mit dem Code überein.
- Unverändert offen: B3 und die Reste der zehnten Prüfung, darunter der Blick auf die in der Produktion eingespielten Migrationen.

## Lauf

- Stapel mit den 46 Migrationen von `d951eec9` und `20261224130000`: Abschnitte 5 (zweimal), 12, 13, 21, 40, 41, 42 und 50 ohne Fehler. Abschnitt 5 ist jetzt fest
  eingestellt und weist «nie abgeglichen» wirklich nach. **Die übrigen Abschnitte habe ich nicht gefahren; «106 von 106» ist die Angabe des Erbauers.**
- Abschnitt 50 war zuerst wirkungslos: Er bestand auch gegen `a1664c47`, weil nichts mehr offen war. Berichtigt; danach dort 3 von 8 rot, hier 8 von 8 erfüllt.
- Telefonprofil, gezielt (`*sofortkorrektur*`, `loeschung-widerruf`, `autoSync`, `sync*`): 216 bestanden, 0 rot.
- Nicht gelaufen: volle Telefonreihe, `npm run lint`, `npm run security`, Tablet, Desktop, Safari und Firefox.

Skripte: `tests/real/sofortkorrektur/elfte-abschnitt.txt`, `elfte-faelle.txt`.

# Zehnte Prüfung (`a1664c47`)

**Urteil: auslieferbar gegenüber dem ausgelieferten Stand `d951eec9`, die Migration zuerst.** Kein zwingender Befund: Nichts, was ich gefunden
habe, ist schlechter als heute in Betrieb. Eine behauptete Behebung ist nur zum Teil erreicht (B1). Rechtlich ist nichts geprüft.

| Frage | Ergebnis | Nachweis |
|---|---|---|
| Migration `20261224130000` zuerst, alte App läuft weiter | Ja. Auf die 46 Migrationen von `d951eec9` eingespielt, dazu zweimal hintereinander, zurückgebaut und erneut. Zwei Geräte nur mit der alten App: Abgleich, Gesundheitsabgleich, Person löschen, «Zweitschrift löschen» und neu anlegen gehen. `purge_expired` läuft. Die Migration ist seit `ca0cc579` unverändert. | Stapel 40, Datenbank |
| Alte und neue App nebeneinander | Löschungen der neuen App (Person, Eintrag) kommen beim alten Gerät an und werden von ihm nicht wiederbelebt. Neues vom alten Gerät kommt an. | Stapel 41 |
| Aktualisierung | Keine Rückfrage, alles oben. Eine Person, die in der alten App ohne Netz gelöscht wurde, bleibt gelöscht. | Stapel 5, 42, 43 |
| Rückfall auf `d951eec9` | Die alte App liest den Bestand, gleicht ab und überträgt nichts in ein fremdes Konto. Danach wieder vorwärts ohne Verlust; nach einem Kontowechsel dazwischen stellt die App die übliche Rückfrage je Person. | Stapel 42 |
| Schemaweg 48 | Die Fassung bleibt 48. 1200 zufällig beschädigte Bestände der Fassung 48, alt gegen neu: nie weniger Einträge als bisher, 333-mal mehr. Einzige Abweichung: Steht als Fassung `true` statt einer Zahl, liest die neue App den Bestand nicht mehr; die App schreibt das nie. Der Weg von älteren Fassungen lief nur über den Stapel (42 auf 48) und die Prüffälle. | Vergleichslauf, `storeSchema48` |
| Datenverlust beim Abgleich | Auf dem Gerät keiner. Auf dem Server siehe B1 und B2. | nachgestellter Server, Stapel |

## Befunde: keiner blockiert

- **B1. Löschen während eines Laufs, Lücke bleibt.** Behoben ist das Löschen, nachdem die Löschvermerke gelesen sind, auch für Gesundheit und ganze
  Personen. Fällt die Löschung eines **Eintrags** aber zwischen Start des Laufs und das Lesen der Vermerke, wird der Vermerk als erledigt gestrichen, und
  derselbe Lauf lädt den Eintrag aus dem alten Stand hoch. Er bleibt auf dem Server und käme auf andere Geräte, auch nach drei weiteren
  Läufen. Betroffen sind seit dem letzten Abgleich neue oder geänderte Einträge, beim ersten Abgleich alle. Am nachgestellten Server belegt, nicht an
  der gebauten App. Kein Rückschritt: In der ausgelieferten App erreicht keine Eintragslöschung den Server.
  Kleinste Behebung in `sync.ts`: die Einträge der gelesenen `marks` in Schritt 4 nicht hochladen.
- **B2. Eintrag, der während eines Laufs entsteht, geht nicht hinauf.** Der Lauf merkt sich danach eine Serverzeit, die jünger ist als der Eintrag. Er
  bleibt auf dem Gerät, fehlt aber auf dem Server, bis er geändert wird oder alles neu hochgeht. Geht das Gerät vorher verloren oder wird es geleert, ist er weg.
  Am nachgestellten Server belegt. **Vorbestehend:** `planSeriesPush` ist in `d951eec9` wortgleich und benutzt denselben Zeitstempel; dort nur gelesen. Bald beheben.
- **B3. Person in der alten App gelöscht:** Nach der Aktualisierung bleiben ihre verschlüsselten Gesundheitszeilen auf dem Server (2 von 2), weil die alte
  App dafür keinen Vermerk schreibt. Vorbestehend, für den Betreiber nicht lesbar. In der neuen App gelöscht, sind sie weg (Stapel 13).

## Reste

- Offen aus der neunten Prüfung, hier nicht erneut geprüft: Reste 1 und 1b (zwei Menschen in einem Konto), W3, R4.
- Vom Erbauer genannt: «Serverstand löschen» hinterlässt keinen Grabstein; ein Gerät mit der alten App lädt danach wieder hoch.
- Nicht prüfbar: ob in der Produktion wirklich genau die 46 Migrationen von `d951eec9` eingespielt sind. **Vor dem Einspielen nachsehen.**
- Der Rückbau der Migration ist erst sinnvoll, wenn keine neue App mehr läuft; er löscht die Nachweise über Löschung und Widerruf.

## Lauf

Eigene Bauten beider Fassungen, mit den hier installierten Paketen; deren Sperrdatei weicht von der in `d951eec9` ab, der Auslieferungsbau kann
sich also in Paketständen unterscheiden. Stapel ohne Netz nach aussen und ohne Zeitpläne nach aussen.

- Stapel mit Migration: 12, 13, 19, 20, 21, 23 sowie eigene 40 bis 43 erfüllt. In 40, 41 und 43 wählte mein Skript zuerst die falsche oder keine Person; berichtigt und wiederholt.
- **Abschnitt 5 des Erbauers ist hier in drei von drei Läufen an einer Stelle rot** (5 von 6). Ursache ist die Annahme im Skript, die alte App habe Person C nie
  abgeglichen: Sie gleicht von selbst ab, der Bestand liegt schon im Konto von C. Dann fragt die neue App C zu Recht mit Knopf. Kein Fehler der App, aber
  der angegebene Nachweis «102 von 102» hängt hier vom Zeitablauf ab. Der Fall «nie abgeglichen» ist damit in diesem Lauf nicht nachgewiesen.
- Telefonprofil, gezielt (`*sofortkorrektur*`, `loeschung-widerruf`, `autoSync`, `sync*`, `sensitiveConsent`, `storeSchema48`, `legal`): 231 bestanden, 0 rot. `npm run lint` ohne Befund.
- **Nicht wiederholt:** die Telefonreihe des Erbauers, die übrigen Stapelabschnitte (darunter Team, 6), der Stapel ohne Migration, `checkLocale`, `npm run security`, Tablet, Desktop, Safari und Firefox.

Skripte: `tests/real/sofortkorrektur/zehnte-abschnitte.txt`, `zehnte-rennen.txt`.

# Neunte Prüfung (`ca0cc579`)

**Urteil: auslieferbar, die Migration zuerst.** A1 bis A3 sind behoben, kein zwingender Befund. Rechtlich ist nichts geprüft.

| Nr. | Stand | Nachweis |
|---|---|---|
| A1 | Behoben. Nach «Diesen Bestand hochladen» trifft der Widerruf von Person B die Angaben von Person A nicht, auch wenn B das Gerät danach leert und das Profil neu holt oder ein drittes Gerät benutzt. Ausnahme: Rest 1. Dieselbe Person auf zwei Geräten wird nicht dauerhaft angehalten. | Stapel 20, 23, eigene 24 bis 26 und 30 |
| A2 | Behoben. Ein Widerruf aus der ausgelieferten App übersteht Leeren und Einlesen, mit Warnung, und wird vollzogen. Wer seither auf einem anderen Gerät neu eingewilligt hat, verliert nichts; es bleibt kein offener Vermerk zurück. | Stapel 21, eigene 28 und 29 |
| A3 | Behoben, deutsch und englisch; stimmt mit dem Code überein. | gelesen |

## Geänderte Prüfungen: nicht abgeschwächt

- **Abschnitt 6** wartet jetzt, bis der eigene Bestand nach dem Verlassen des Teams geholt ist. Das hätte einen Verlust verdecken können, darum eigens
  geprüft (31 ausgelieferte, 32 neue App): Seite sofort verlassen, in der Einführung etwas anderes eingegeben, abgeglichen. Der eigene Bestand
  liegt unversehrt im Konto, und die App fragt, statt zu überschreiben. Die leere Einführung zeigt sich im Lauf mit der ausgelieferten App; im Lauf
  mit der neuen war der Bestand schon da. Kein Rückschritt.
- **Abschnitt 23** ist neu. Das Warten auf den Knopf fängt Zeitüberschreitungen ab, die Prüfung danach zählt trotzdem streng.
- **A2-Fall:** `saveData` vor dem Leeren entspricht der App. Derselbe Ablauf ist an der gebauten App ohne diesen Eingriff erfüllt (21).
- Die drei `test.fail` sind normale Fälle, die Abschnitte 20 bis 22 zählen als Prüfung: strenger als vorher.

## Reste: keiner blockiert

| Rest | Urteil |
|---|---|
| 1. Drittes Gerät, Person A noch in der ausgelieferten App (27) | Bestätigt: Das Gerät zeigt Person B die Angaben von A, und ihr Widerruf leert sie auf dem Server (3 Zeilen → 1). Person A behält Einwilligung und Einträge auf dem eigenen Gerät. Nötig sind zwei Menschen in einem Konto mit gemeinsamer Phrase und ein Hochladen trotz Warnung. Endet mit dem ersten Gesundheitsabgleich von A in der neuen App. |
| 1b. **Neu gefunden**, gleiche Ursache (33) | Hat B die Rückfrage noch in der **ausgelieferten** App mit «Hochladen» beantwortet, fehlt der Vermerk darüber. Dann genügt schon das zweite Gerät, und eine Warnung gab es nicht. Gleiche Folge, A behält ihr Gerät. Das Gerät kann es nicht erkennen. In die Liste der Reste aufnehmen. |
| W3, neue Einwilligung am Gerät mit vorgehender Uhr gilt nicht | Sichere Richtung: Es wird zu wenig übertragen, nichts gelöscht. |
| R4, Person B führt den Bestand von A über Export und Einlesen selbst ins eigene Konto | Verlangt drei bewusste Schritte und eine Bestätigung am fremden Gerät. |
| R5, Bestand aus neuerer Fassung, dann Kontowechsel | Tritt nur nach einem Rückschritt der App auf. **Vor jedem Zurücksetzen auf eine ältere Fassung und vor der nächsten Schemaänderung beheben.** |

Nicht geprüft: ob die Zweitschrift von A nach Rest 1 oder 1b von selbst wieder vollständig wird.

## Lauf

Eigener Bau mit `scripts/cloud/bau.sh` (nicht eingecheckt), Stapel ohne Netz nach aussen und ohne Zeitpläne mit Produktionsadresse.

- Stapel mit Migration: Abschnitte 1 bis 15 und 17 bis 32 erfüllt, 27 und 33 mit den genannten Befunden, W3 offen. Die eigenen Abschnitte 24 und 25 brachen
  zuerst ab, weil mein Skript nach dem Leeren die Einführung nicht übersprang; berichtigt und wiederholt, erfüllt.
- Nach dem Rückbau der Migration: 5, 6, 16, 20, 21 und 23 erfüllt.
- Telefonprofil, `*sofortkorrektur*`, `loeschung-widerruf`, `health*`, `sync*`, `legal*`: 258 bestanden, 0 rot, darin R4 und R5 als `test.fail`.
- `npm run lint` und `checkLocale` (7 Sprachen) ohne Befund. Die Migration ist seit der achten Prüfung unverändert.
- **Nicht wiederholt:** die ganze Telefonreihe (Angabe des Erbauers: 1783 bestanden, 0 rot), Tablet, Querformat, Desktop, Safari und Firefox.

# Achte Prüfung (`ed208b39`)

**Urteil: noch nicht ausliefern.** S3 bis S6 sind behoben, S1 und S2 nur zum Teil. Beide Lücken sind an der gebauten App und am echten
lokalen Stapel mit der Migration nachgewiesen.

## Zwingend vor der Auslieferung

| Nr. | Schwere | Befund | Nachweis |
|---|---|---|---|
| A1 | hoch | **S1 kehrt zurück, sobald der Mensch dem Hinweis folgt.** Führt der Server unter `athlete-1` jemand anderen, hält der Widerruf an, und die App rät: «Gleiche im Profil ab und beantworte dort die Rückfrage.» Der einzige Knopf dort heisst «Diesen Bestand hochladen»; der Text spricht von einem geänderten Athleten, weder von einer anderen Person noch von Gesundheitsangaben. Danach trägt das Serverdokument den Anlagezeitpunkt von B, `samePerson` antwortet «dieselbe», und der wartende Widerruf löscht die Zeilen von A. Beantwortet A auf dem eigenen Gerät dieselbe Rückfrage, fallen auch dort Einwilligung und Einträge. Ohne Widerruf bekommt B die Gesundheitseinträge von A in den eigenen Bestand. Kleinste Abhilfe: Auch wenn das Dokument passt, den Einwilligungsstand prüfen (`who`, sonst Gerätekennung). Nennt er jemand anderen, bleibt es angehalten. | Stapel, Abschnitt 20: Server 3 Zeilen → 1, As Gerät 2 Einträge → 0. Prüffälle: `achtpruefung…`, zwei `test.fail` |
| A2 | hoch | **S2 gilt nicht für Widerrufe aus der ausgelieferten App.** Dort erreicht ein Widerruf den Server nie; er steht nur im Bestand. Der neue Vermerk entsteht erst bei einem Widerruf in der neuen App. Wer nach der Aktualisierung «Alle Daten löschen» wählt, bevor der Gesundheitsbereich entsperrt gelaufen ist, wird nicht gewarnt, und der nächste Abgleich holt Einwilligung und Einträge zurück. Das trifft genau die heutigen Nutzer. Einlesen einer Datei ersetzt den Bestand ebenso (gelesen). Kleinste Abhilfe: Beim Laden, spätestens vor dem Leeren und Einlesen, für jede widerrufene, noch nicht vollzogene Kategorie den Vermerk anlegen. | Stapel, Abschnitt 21: Einwilligung wieder erteilt, 2 Einträge zurück, keine Warnung. Prüffall: ein `test.fail` |
| A3 | mittel, nur Text | **Datenschutzerklärung, Aufbewahrung:** «Widerrufst du, bleiben nur die Kennungen früher einzeln gelöschter Einträge» stimmt nur für «Zweitschrift löschen». Beim Widerruf einer Kategorie bleibt für **jeden** ihrer Einträge ein Löschvermerk, dazu der verschlüsselte Einwilligungsstand (neu mit Name und Anlagezeitpunkt). Deutsch und Englisch anpassen. Solange A2 offen ist, stimmt auch «wird auf dem Server nachgeholt» nicht immer. | `eraseRows` → `delete_health_entries` mit Grund «withdrawn» |

## Stand der früheren Befunde

| Nr. | Stand |
|---|---|
| S1 | Solange die Rückfrage offen ist, bleibt alles stehen, auch über mehrere Abgleiche, ohne Dokumente und nach dem Leeren. Danach nicht: A1. |
| S2 | In der neuen App ausgesprochene Widerrufe überstehen «Alle Daten löschen», werden gezählt, wirken nie in einem anderen Konto und werden auch vollzogen, wenn der Name neu eingetragen und die Rückfrage beantwortet wird (Abschnitte 19, 22). Aus der alten App nicht: A2. |
| S3 bis S6 | Behoben; die Gegenfälle der siebten Prüfung sind ohne `test.fail` grün. |

## Migration `20261224130000`

- Allein auf dem Stand von `main` eingespielt, zweimal hintereinander ohne Fehler. Vorhandene lebende Zeilen bleiben unverändert, alte
  Löschvermerke verlieren ihren Inhalt.
- Verträglich mit der ausgelieferten App auf Ebene der Datenbank: Hochladen, Grabstein und direktes Löschen gehen ohne Fehler; Gelöschtes belebt sie nicht wieder.
- Rückbau wie im Kopf beschrieben und erneutes Einspielen gehen ohne Fehler.
- Ein anderes Konto sieht und trifft nichts. Kontolöschung und `purge_expired` laufen. Ohne Anmeldung sind die Funktionen gesperrt.
- Rest, niedrig: Nach «Zweitschrift löschen» überspringt der Server still, was eine noch nicht aktualisierte App hochlädt; diese meldet es als
  übertragen. Auf dem Gerät geht nichts verloren.

## Übrige Fragen

- **«Abgleich aus» und «Serverstand löschen»** sind zwei Knöpfe mit eigenem Text. Ausschalten löscht nichts und sagt es.
- **Prüffälle:** nicht abgeschwächt. Die geänderten Fälle in `abnahme…` und `nachpruefung…` erlauben nur das Lesen des Dokuments und setzen
  die Person voraus; geprüft wird weiter, dass nichts geschrieben wird.
- **Vor der Auslieferung nachsehen:** «Serverstand löschen» beginnt mit `shared_checkins`. Fehlt diese Tabelle auf dem Server (die Doku nennt sie teils
  «nicht ausgerollt»), scheitert der Knopf immer und löscht nichts (gelesen).
- **Niedrig:** `docs/sicherheit.md` sagt noch, nach einem Widerruf blieben die Zeilen auf dem Server liegen.
- Datenschutztext: sonst mit Code und Migrationen vereinbar. Rechtlich nicht geprüft.

## Lauf

Eigener Bau mit `scripts/cloud/bau.sh` (nicht eingecheckt), Stapel ohne Netz nach aussen und ohne Zeitpläne mit Produktionsadresse.
39 Prüffälle (`achtpruefung`, `siebtpruefung`, `loeschung-widerruf`) erfüllt, darin 3 `test.fail`. Echter Stapel mit Migration: Abschnitte 17, 19
bis 22. Migration, Rückbau und erneutes Einspielen unmittelbar in der Datenbank geprüft. `checkLocale` für 7 Sprachen ohne Befund.

**Nicht gelaufen**, weil die gemeinsame Sperre für Browserläufe über Stunden belegt war: die Abschnitte 5, 6, 12, 13, 15, 16 und 18 am Stapel, die übrigen
Dateien `*sofortkorrektur*`, `health*`, `sync*`, `legal*`, die ganze Telefonreihe und `npm run lint`. Darum ist Folgendes nur gelesen oder
auf Ebene der Datenbank geprüft: die ausgelieferte App im Browser gegen die Migration, die getrennten Knöpfe, S3, S4 und S6 am Stapel.
Vor der Auslieferung nachholen, zusammen mit der Prüfung der Abhilfen zu A1 und A2.
