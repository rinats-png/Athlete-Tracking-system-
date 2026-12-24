# Fremdprüfung: Serverschutz vor alten Apps

**Neuester Stand: sechste Prüfung von `e5a03944`, gleich hier. Die früheren Prüfungen stehen unverändert darunter.**

## Sechste Prüfung vom 24.12.2026, Stand `e5a03944`

Nur geprüft, nichts behoben. Lokaler Stapel ohne Netz nach aussen, ohne und mit SRV-1, dazu `…125000` allein und `…125000` mit `…130000` auf dem Schema von `main`.
Fälle: `fremdpruefung/sechste-pruefung.mjs` (S = Befund, L = gehalten). Abläufe der ausgelieferten App sind mit ihren Aufrufen nachgestellt und am Quelltext
gelesen, die App selbst lief **nicht**.

**Urteil: F1 bis F6 und F8 sind behoben, wie gemeldet, auch F2. Zwingend vor dem Einspielen bleibt eine Kleinigkeit mit grosser Wirkung (S1).** Das ist keine Abnahme.

### Zwingend vor dem Einspielen von `20261224125000`

- **S1 · hoch · neu: Die Namensregel bricht den Abgleich der ausgelieferten App.** Das Namensfeld in der Trainerverwaltung (`CoachSettings.tsx`) speichert jeden
  Tastendruck und erlaubt ein leeres Feld. Leert ein Trainer im Team den Namen, bekommt er 403 `owner_only`. `sync.ts` hört beim ersten Fehler eines Dokuments ganz auf:
  Solange der Name leer ist, gleicht dieses Gerät weitere Dokumente und **alle** Trainingszeilen nicht mehr ab, auch die anderer Personen.
  Kleinster Weg: die Bedingung zum Namen weglassen. Sie schützt ohnehin nicht, siehe S2.

### Trainer ändert Inhalte und vermerkt alle Trainingszeilen: Funktion oder Lücke?

- **Einzelnes Ändern und Löschen ist gewollt.** Der gemeinsame Bestand ist dafür da, die ausgelieferte App arbeitet so.
- **Dass es endgültig ist, ist eine Lücke gegen Entscheidung 6 (S3 · mittel bis hoch).** Mit `…150000` ist der Inhalt im selben Augenblick weg (0 von 3 Zeilen), vorher blieb er
  90 Tage. Setzt der Trainer ein altes `deleted_at`, entfernt schon das nächste Räumen die Zeilen ganz; das geht auch auf `main`. Der Inhaber erfährt davon nichts.
- **S2 · mittel.** Dasselbe beim Dokument: `{"name":"x","y":1}` geht durch (200). Die Sperre gegen Ausleeren hält nur ein Versehen auf, keine Absicht.
- **Vorschlag:** `deleted_at` setzt der Server. Löscht oder überschreibt ein Trainer, bleibt der alte Inhalt befristet und nur für den Inhaber wiederherstellbar, getrennt vom
  Vermerk (Entscheidung 4). Ob und wie lange, **entscheidet der Betreiber**. Bis dahin nicht schreiben, endgültig löschen könne nur der Inhaber.
  Für das Einspielen von `…125000` ist das kein Hindernis; vor `…150000` sollte es entschieden sein.

### Gehalten

- `…125000` allein auf `main`: läuft, zweimal, Rückbau sauber. Anlegen, Vergleichen und Setzen, Einfügen, Ersetzen und Vermerken gehen für Inhaber und Trainer weiter (L1).
- Kein Umhängen über Ersetzen, Dokumentform oder Personenkennung; Löschen durch den Trainer trifft nichts (L2).
- Löschstatus: in acht Tabellen, mit alter und neuer App, dieselbe Antwort wie bei jedem Konto (L3).
- Geleerte Gesundheitsvermerke stören die ausgelieferte App im Alltag nicht: Laut Quelltext setzt sie selbst nie einen, weil die Bedingung dafür nie zutrifft.

| Lauf | `main` + …125000 + …130000 | ohne SRV-1 | mit SRV-1 |
|---|---|---|---|
| fünfte Prüfung, unverändert | 7 von 7 | 17 von 17 | 18 von 18 |
| `entscheidungen.mjs` | 8 von 8 | 19 von 19 | 20 von 20 |
| `pruefung.mjs`, `konto-funktion.mjs` | – | 25 und 6, alle grün | nicht gelaufen |
| sechste Prüfung, rot | S1, S2, S3 | S1, S2, S3 | S1, S2, S3 |

Rückbau und Wiedereinspielen: gleicher Fingerabdruck. L2 war zuerst rot, weil der Fall die erste Vergabe der Personenkennung für eine Änderung hielt; berichtigt und ohne SRV-1
wiederholt, mit SRV-1 nicht. Die zweite bis vierte Prüfung liefen auf diesem Stand nicht erneut.

## Fünfte Prüfung vom 24.12.2026, Stand `b6c4185a`

Nur geprüft, nichts behoben. Lokaler Stapel ohne Netz nach aussen: ohne SRV-1, mit SRV-1, und `20261224130000` allein auf dem Schema von `main`.
Fälle: `fremdpruefung/fuenfte-pruefung.mjs` (F = Befund, K = Gegenprobe). Echte Apps, der echte Zahlungsanbieter und die gehostete Datenbank liefen **nicht**.

**Urteil: So noch nicht einspielen. Drei der Betreiberentscheidungen vom 24.12., 13:00 sind am Server noch nicht ganz durchgesetzt (F1, F3, F4).
Der Korrekturweg selbst, die Rechte der neuen Funktionen und die Gleichzeitigkeit hielten.** Das ist keine Abnahme.

### Zwingend vor dem Einspielen

- **F1 · hoch · Regel bestand schon vorher, verletzt aber Entscheidungen 2 und 6.** «Nur der Inhaber löscht» lässt sich von jedem Trainer im Team mit einem
  Aufruf umgehen; gesperrt ist nur `deleted_at` und das Dokument `{}`.
  - `PATCH athlete_documents` mit `owner_id` = eigenes Konto: 200. Die Person ist beim Inhaber weg und liegt beim Trainer, ohne Code, ohne Protokoll.
  - `athlete_id` ändern oder das Dokument auf `{"id":…}` leeren: 200, die Person ist für den Inhaber verschwunden.
  - Dasselbe bei `athlete_series`: 3 von 3 Zeilen in das eigene Konto gezogen. An `main` ebenso gemessen.
  - Kleinster Weg: `owner_id` und `athlete_id` bei Dokumenten und Reihen für angemeldete Nutzer unveränderlich.
    Das Ausleeren und das Vermerken aller Trainingszeilen bleibt, solange Trainer schreiben dürfen; das muss der Betreiber wissen.
- **F3 · hoch · neu, Entscheidung 3.** `h1` ausdrücklich gelöscht, später `withdraw_health` und nach neuer Einwilligung `allow_health`: Ein altes Gerät lädt `h1`
  wieder hoch, er lebt. Der Widerruf wirft auch die Löschvermerke weg. Genau diesen Weg empfiehlt `SERVERSCHUTZ.md` für früher Gelöschtes.
  Kleinster Weg: Löschvermerke beim Widerruf stehen lassen (geleert), und nach `allow_health` nur Apps mit Fassungskopf annehmen; sonst die Empfehlung streichen.
- **F4 und F5 · mittel · Entscheidung 4.** Gesundheitsvermerke tragen weiter verschlüsselten Inhalt, bis 4096 Byte und bis 90 Tage: beim Vermerk der alten App und bei
  einer gelöschten Person ohne `keep`. F5: Ein Schreiben mit gesetztem `deleted_at` legt sogar in einen schon geleerten Vermerk neuen Inhalt ab.
  Kleinster Weg: jeden Vermerk leeren, ausser der von `delete_health_entries` geschriebenen Kennung und der Zeile `meta`. Soll das Chiffrat bleiben,
  braucht es eine ausdrückliche Zustimmung des Betreibers.

### Zwingend, bevor die Einwilligungsregel aus SRV-1 eingeschaltet wird

- **F6 · mittel · neu.** Zielkonto ohne jede Zusage, Regel eingeschaltet: Direktes Schreiben einer Schlafangabe ergibt 403 `consent_required`, `accept_person` trägt
  dieselbe Angabe mit `ok` ein. Geprüft wird dort nur ein Widerruf, nicht die fehlende Zusage. Auch ohne die Regel sagt die Vorschau nichts dazu (F6b).

### Bekannter Rest

- **F8 · niedrig.** `delete_account_data` löscht `plan_assignments`, bevor es die Kontosperre nimmt. Mit erzwungenem Zeitpunkt scheitert die Löschung mit `40P01`; ohne Eingriff
  in 40 Durchgängen nie die Löschung, aber 20-mal der Aufruf des Trainers. Die Function wiederholt die Löschung. Kleinster Weg: Kontosperre zuerst.
- **F2 · niedrig · neu.** Wer die Kennung eines fremden Kontos kennt, erfährt über einen Schreibversuch, ob es gerade gelöscht wird («Dieses Konto wird gelöscht»
  statt der üblichen Ablehnung). Nur wenn das Konto selbst oder sein Team fragt, sollte dieser Text kommen.
- **Erfolg ohne Wirkung.** Nach einem Widerruf bekommt die alte App 201 mit leerer Antwort und zählt die Einträge als abgeglichen. Beschrieben, an dieser App nicht zu ändern.
- **Nach 90 Tagen** bringt ein altes Gerät Gelöschtes zurück (gemessen). Folge der Frist; auf `main` allein räumt zudem niemand die Nachweise nach 90 Tagen.
- **F7.** Löscht das Zielkonto sich nach dem Annehmen, gibt es die Person nirgends mehr. Folgerichtig, gehört aber in den Text vor dem Annehmen.
- **Rückbau** nur rückwärts. `20261224130000` allein zurückgebaut, während die späteren stehen, meldet keinen Fehler, danach scheitert `purge_expired` mit `42P01`.
- Aus der vierten Prüfung bleiben E1, E2, E3, E6, E7 und B6 rot. E6 lässt sich jetzt mit `withdraw_health` räumen. **E4 und E5 sind behoben.**

### Gehalten

- Interne Funktionen und neue Tabellen: angemeldet und anonym weder aufrufbar noch beschreibbar. Trainer und Fremde erreichen keine Gesundheitszeile des Inhabers.
- Korrekturweg: ohne, mit falschem und mit verbrauchtem Code nichts; Trainer kann Personen des Inhabers nicht anbieten und nicht annehmen; Rückweg geht, Kennung bleibt;
  alte Geräte des Quellkontos beleben nichts, auch nicht nach 90 Tagen.
- Annehmen gegen gekreuztes Annehmen, Widerruf, Räumen, Hochladen und Kontolöschung, 25 Durchgänge: nie doppelt, nie verloren, keine Verklemmung.
- Kontolöschung unter voller Schreiblast, 30 Durchgänge: nie gescheitert, kein Rest.
- `20261224130000` allein auf `main`, erneut, danach alle übrigen samt dieser Datei ein weiteres Mal: gleiche Funktionen und Auslöser wie der direkte Weg. Rückbau und Wiedereinspielen: gleicher Fingerabdruck.

### Zahlen

| Lauf | ohne SRV-1 | mit SRV-1 | nur `main` + …130000 |
|---|---|---|---|
| `entscheidungen.mjs` des Erbauers | 16 von 16 | 17 von 17 | 6 von 6 |
| `pruefung.mjs` | 25, 1 übersprungen | 25, 1 übersprungen | – |
| `konto-funktion.mjs` | 6 von 6 | – | – |
| zweite Nachprüfung | 13, rot B6 | 14, rot B6 | – |
| dritte Nachprüfung | 9, 2 übersprungen | 11 | – |
| vierte Prüfung | rot E1, E2, E3, E6, E7 | – | – |
| fünfte Prüfung, rot | F1a, F1b, F2, F3, F4, F5, F6b, F8, F8b | dazu F6; F8b nicht gelaufen | F3, F4, F5 |

Nicht geprüft: die Änderungen an `create-checkout`, `stripe-webhook` und `change-plan`; sie habe ich nur überflogen. Die Maschine war stark belastet, Zeiten sind darum nicht angegeben.

## Vierte Prüfung vom 24.12.2026, Stand `3653db6f`

Nur geprüft, nichts behoben. Lokaler Stapel ohne Netz nach aussen, ohne und mit SRV-1. Echte Apps und die gehostete Datenbank liefen **nicht**.
Fälle: `fremdpruefung/vierte-pruefung.mjs`. Vergleich mit der **Basis**: dieselben Migrationen ohne die vier Dateien dieses Pakets.

**Urteil: D1 bis D6 sind behoben. Im SQL fand sich nichts mehr, das vor dem Einspielen geändert werden muss.** Zwingend bleiben zwei
Voraussetzungen ausserhalb der vier Dateien. Das ist keine Abnahme.

### Zwingend vor dem Einspielen

1. **Eine App, die Aufgehobenes zeigt.** Die alte App bekommt für aufgehobene Zeilen 201 und zählt sie als abgeglichen. Verloren ist nichts,
   aber solange keine App `athlete_series_held` liest, erfährt es niemand, und andere Geräte sehen die Einträge nicht. Mit Stufe C trifft das
   auch neue Zeilen von `athlete-1`. Der Entwurf nennt die Aufgabe; gebaut ist sie nicht.
2. **Reihenfolge und Nummern** wie im Entwurf: B und C erst nach der App mit Kopf. `20261223100000` ist über alle Zweige weiter doppelt
   vergeben; vor dem Zusammenführen umnummerieren.

### D1 bis D6

| Fund | Stand |
|---|---|
| D1 «Behalten» gegen «Übernehmen» | behoben, erzwungen und in 15 Durchgängen |
| D2 Widerruf und Tagebuch in Aufgehobenem | behoben; Trainer im Team siehe E3 |
| D3, D4 Trainings mit Erfolgsmeldung entfallen | behoben: geschrieben oder aufgehoben |
| D5 eine Person hält andere auf | behoben; Preis siehe E6 und E7 |
| D6 Widerruf verklemmt | behoben, mit SRV-1 und eingeschalteter Regel |

### Gehalten

- **`athlete-1`:** Ältere und undatierte Zeilen werden aufgehoben, jüngere geschrieben, Wiederholungen verdoppeln nichts. Fremde sehen und löschen nichts.
- **Aufgehobenes ohne Zeile und Prüfwerte** enden mit Person (neuer und alter Löschweg), Räumung, `delete_account_data` und Auth-Löschung.
- **Löschen einer Person gegen Aufheben**, 25 Durchgänge: entweder `ok` und nichts bleibt, oder `conflict`, `held` und alles bleibt.
- **`purge_expired`** gegen alte App, neue App, Löschen, Gesundheitszeilen und Widerruf, 20 Durchgänge mit je drei Beständen: keine Verklemmung.
  Gegenprobe mit abgeschaltetem `a0_lock_pool`: viele Verklemmungen. Der Fall misst also, was er soll.
- **Kontolöschung:** Nach der Auth-Löschung war nie etwas übrig, auch nicht bei gleichzeitigem Schreiben.
- **Einwilligungsregel aus SRV-1:** Mit angeschlossener Fassungsgrenze bekommt die alte App 426, aufgehoben wird nichts. Ohne die Grenze käme
  eine Schlafangabe ohne Zusage ins Aufgehobene; `set_consent_rule` lässt diesen Zustand nicht zu.

### Bekannter Rest (kein Hindernis, aber zu beschreiben oder später zu beheben)

- **E1 · mittel · Beschreibung zu eng.** Führt das alte Gerät die geräumte Person `athlete-1` weiter, landet jedes dort **nach** Anlage der neuen
  Person erfasste Training bei der neuen Person, mit 201. Dafür muss keine Uhr vorgehen, wie der Entwurf schreibt. Laut Quelltext meldet die
  alte App für die Person einen Dokumentkonflikt, die Zeilen nennt sie nicht. Das Paket verschlechtert hier nichts.
- **E4 · mittel · bestand schon vorher.** Schreibt ein Gerät gleichzeitig viele Zeilen, scheitert die Kontolöschung fast immer mit `40P01`: 33 bis 39 von 40,
  **an der Basis 31 von 40**. Der zweite Anlauf gelang immer. `delete-account` beendet das Abo aber **vorher**; der Mensch steht
  dann ohne Abo und mit Konto da, bis er es wiederholt. Kleinster Weg: `delete_account_data` nimmt zuerst den Zähler.
- **E5 · niedrig · neu.** Der Zweig für das Räumen in `a0_lock_pool` greift bei jedem Löschen ohne angemeldeten Nutzer, also auch bei der Kontolöschung.
  Sie sperrt dann alle Bestände mit abgelaufenen Grabsteinen und wartet auf fremde (gemessen 2,2 s, solange der fremde Bestand gesperrt war).
- **Räumen hält auf · niedrig.** `purge_expired` hält alle betroffenen Zähler bis zum Ende. Ein langsamer Bestand liess einen unbeteiligten rund 3 s warten.
- **E2 · niedrig.** Zwanzig Änderungen derselben Zeile ergeben zwanzig offene Fragen, ohne Obergrenze. Die App sollte sie je Zeile bündeln.
- **E3 · niedrig · beschrieben.** Der Widerruf eines Trainers räumt seine aufgehobenen Schlafangaben im Bestand des Inhabers nicht.
- B6 bleibt eine Grenze der alten App.

### Entscheidung des Betreibers

- **E6 · Gesundheitszeilen ohne Person haben keine Frist.** Sie kommen verschlüsselt wieder an; nur der Inhaber sieht sie.

  | Weg | räumt sie? |
  |---|---|
  | Räumen nach 90 Tagen | nein |
  | `delete_person` | nein, antwortet `gone` |
  | allgemeiner Widerruf (`sensitive_consents`) | nein |
  | Widerruf der Gesundheitsschicht für diese Person (nur SRV-1) | ja, und sie kommen von alten Apps nicht wieder |
  | Zweitschrift ausschalten, Kontolöschung | ja |

  Der gezielte Widerruf braucht die Kennung einer Person, die es nicht mehr gibt.
- **E7 · Gesundheitszeilen der geräumten Person liegen unter der neuen**, wenn beide `athlete-1` heissen. Die neue App kann sie dann der falschen Person
  zuordnen (aus dem Quelltext gelesen, nicht in der App gemessen). An der Basis ebenso.
- Beides löst ein länger behaltener leerer Grabstein. Für künftige Bestände löst E1 und E7 auch eine zufällige Kennung statt `athlete-1`.

### Grober Lasttest

200 Zeilen je Paket, zwei Pakete je Schreiber, vier Wiederholungen, frischer Stapel, PostgREST mit zehn Verbindungen. Mitte / 95 %, in ms.

| Schreiber, Bestände, Zeilen | Basis | Paket ohne Sperre | Paket mit Sperre |
|---|---|---|---|
| 1, 1, 200 | 27 / 38 | 129 / 207 | 161 / 222 |
| 8, 1, 200 | 139 / 292 | 620 / 1343 | 958 / 2090 |
| 8, 8, 200 | 58 / 97 | 377 / 661 | 500 / 835 |
| 40, 1, 200 | 785 / 2355 | 3055 / 8160 | 4232 / 11068, **17 von 320 mit 504** |
| 40, 1, 1 | 63 / 182 | 142 / 348 | 158 / 408 |

- **Die Sperre ist nicht der Hauptpreis.** Ein Paket dauert rund fünf- bis sechsmal so lang wie an der Basis, auch ohne sie. Am meisten kosten
  `z_after_person` und `z_settle_held`, je rund 0,2 ms pro Zeile.
- Für einzelne Menschen und kleine Teams unkritisch. Vierzig grosse Pakete zugleich in einen Bestand scheitern teils sichtbar mit 504 (in einem
  früheren Lauf auch 500 wegen Zeitlimit).
- Andere Last auf dem Rechner war nicht ausgeschlossen. Die Zahlen taugen zum Vergleich, nicht als Zusage für den gehosteten Dienst.

### Zahlen

| Lauf | ohne SRV-1 | mit SRV-1 |
|---|---|---|
| `pruefung.mjs` des Erbauers | 25 bestanden, 0 rot, 1 übersprungen | 25, 0, 1 |
| `zweite-nachpruefung.mjs` | 13, 1 (B6), 1 | 14, 1 (B6), 0 |
| `dritte-nachpruefung.mjs` | 9, 0, 2 | 11, 0, 0 |
| `vierte-pruefung.mjs` | 7, 7 (E1 bis E7), 2 | 7, 8, 1; davon K5 ein Testfehler, berichtigt und einzeln grün |
| `migrationen.sh` | Rückbau 91, 36, 45, 100; falsche Folge bricht ab | falsche Folge bricht ab |

- **Eigene Messfehler:** Ein abgebrochener Lasttest liess `a0_lock_pool` ausgeschaltet; K4 und K6 waren dadurch einmal zu Unrecht rot. Wiederholt: grün.
  K5 schaltete zuerst die Regel ohne die Fassungsgrenze ein. Der Lasttest läuft jetzt nur mit `SSZ_LAST=1`.
- Ein letzter Wiederholungslauf der vierten Datei mit SRV-1 erreichte das Zeitlimit nach E4; bis dahin gleiches Ergebnis.
- **Fall «C» des Erbauers ist erneut geändert:** Gesundheitszeilen einer geräumten Person kommen jetzt an, statt abgewiesen zu werden. Das folgt aus D5, nimmt
  aber einen früheren Schutz zurück (E6, E7).

## Dritte Nachprüfung vom 24.12.2026, Stand `4414968d`

Nur geprüft, nichts behoben. Lokaler Stapel ohne Netz nach aussen, ohne und mit SRV-1. Echte Apps liefen **nicht**.
Fälle: `fremdpruefung/dritte-nachpruefung.mjs`, Gegenprobe jeweils am Stand `a86dfa0d`.

**Gesamtpaket abnahmereif? Nein.** Die Funde B1 bis B5 und B7 bis B12 sind in ihren Fällen behoben. Drei Behebungen bringen aber neue
Fehler, die es an `a86dfa0d` nicht gab: D1, D3 (samt D4) und D6. D5 ist als Preis genannt, wiegt aber schwerer als beschrieben.

### B1 bis B12

| Fund | Stand |
|---|---|
| B1, B2 Rückschlüsse Fremder | behoben: überall 403, auch für Trainer an Gesundheitszeilen |
| B3 Löschen während einer Eingabe | behoben: `conflict`, `held`, Vermerk bleibt |
| B4, B11 Widerruf und Aufgehobenes | behoben, auch ohne Stufe B |
| B5 «Behalten» hält | behoben; Rest siehe D2 |
| B6 | unverändert, Grenze der alten App, jetzt richtig beschrieben |
| B7 Eingaben des Trainers | behoben |
| B8 fremdes Training unter neuer Person | behoben für Training; Preis siehe D3 |
| B9 Erfolg für nicht Gespeichertes | behoben für Gesundheitszeilen; Preis siehe D5 |
| B10 | behoben |
| B12 Rückbau | behoben: Falsche Folge bricht ab und lässt alles stehen. Vollständiger Rückbau ergibt 91, 36, 45, 100 |

### Wurden Prüffälle abgeschwächt?

- Meine Dateien der zweiten Nachprüfung sind **unverändert** übernommen.
- **Fall «C» des Erbauers ist geändert, nicht abgeschwächt.** Vorher hiess es: Im gemischten Gesundheitspaket kommt die Zeile der anderen
  Person an. Jetzt: Das ganze Paket scheitert mit 409. Das prüft das neue Verhalten streng, gibt aber eine frühere Zusage auf.
  Die alte App schickt je Person ein eigenes Paket; der Schaden liegt nicht im Paket, sondern im Abbruch danach (D5). **Den prüft
  kein Fall des Erbauers.**
- Derselbe Fall gibt der Zeile `w9` jetzt ein Anlagedatum. Nötig, weil Zeilen ohne Datum bei jungen Personen entfallen.

### Hoch

**D3 · Echte Trainings entfallen mit Erfolgsmeldung (neu durch die Behebung von B8).** Dieselbe Person, zwei Geräte: Das neue Telefon
meldet sich zuerst an, seine Person `athlete-1` ist «ab gestern» angelegt. Das alte Gerät hat dreissig ältere Trainings und Tagebuchtage
und schickt sie erstmals. Im Bestand wurde irgendwann ein einzelnes Training gelöscht und geräumt.

| Stand | Antwort | gespeichert | aufgehoben |
|---|---|---|---|
| `a86dfa0d` | 201 | 30 von 30 | – |
| `4414968d` | 201 | **0 von 30** | **0** |

Die alte App zählt sie als abgeglichen. Beim Dokument meldet sie einen Konflikt, von den Trainings sagt sie nichts. Die Daten bleiben auf
dem Gerät. Der Entwurf nennt den Fall als Grenze; ein stiller Verlust widerspricht aber dem Grundsatz des Pakets.
**D4, dieselbe Ursache:** Geht die Uhr des alten Geräts nach, entfällt auch ein heute eingegebenes Training zu einer dort bekannten Person,
dann ohne jeden Konflikt. **Kleinster Weg:** aufheben oder abweisen statt überspringen. `athlete_series_held` geht so nicht, es verlangt
eine vorhandene Zeile.

**D6 · Der Widerruf selbst kann an einer Verklemmung scheitern (neu durch die gemeinsame Sperre, nur mit SRV-1 und eingeschalteter Regel
`sensitive`).** Der Widerruf hält den Nachweis und wartet auf den Zähler; ein Tagebuch-Paket hält den Zähler und wartet auf den Nachweis.
Erzwungen: Widerruf **500, `40P01`**, das Paket mit Schlafwerten wird gespeichert. Ohne Zwang einmal in 30 Durchgängen. An `a86dfa0d`
nie. Ob die App den Widerruf dann wiederholt, ist nicht geprüft. **Möglicher Weg:** im Widerruf den Zähler sperren, bevor die Zeile
des Nachweises gesperrt wird (Auslöser je Anweisung, wie `lock_health_consents` in SRV-1).

### Mittel

- **D1 · «Behalten» gegen «Übernehmen» derselben Zeile verklemmt (neu durch `athlete_series_settled`).** Das Löschen des Vermerks hält ihn und
  wartet über den Fremdschlüssel auf die Trainingszeile; `push_series` hält die Zeile und wartet auf den Vermerk. Erzwungen immer, ohne
  Zwang 1 bis 3 von 15 Durchgängen mit 100 Zeilen. An `a86dfa0d` nie. Kein Verlust: Das Übernehmen ging durch, «Behalten»
  bekam 500, `40P01`. **Möglicher Weg:** vor dem Löschen eines Vermerks den Zähler sperren, je Anweisung.
- **D5 · Ja, das 409 blockiert andere Personen.** Die alte App bricht den Gesundheitsabgleich beim ersten Fehler ab. Steht eine Person ohne
  Dokument vorn, kommt von allen folgenden nichts mehr an, bis zur Aktualisierung. Es braucht dafür **keine** Gesundheitsangabe: Die alte
  App schickt für jede Person eine Zeile `meta`. An `a86dfa0d` kam die zweite Person an. Sichtbar ist nur ein allgemeiner Fehler. Nach
  dem Quelltext laufen auch Löschungen auf dem Gerät für die folgenden Personen dann nicht mehr ins Konto.
  Abwägung für den Betreiber: B9 traf eine Person still, D5 trifft alle folgenden sichtbar.

### Gering

- **D2 · Eine Frage zu viel nach einem Widerruf.** Bereinigt der Widerruf einen Vermerk und wird dann «Behalten» gewählt, fragt die
  Wiederholung des alten Geräts noch einmal: Beim Widerruf wird der Anlass zu `other`, beim erneuten Senden zum Anlass der Zeile.
  Bestand schon an `a86dfa0d`.

### Was hielt

- **`athlete_series_settled`:** Lesen, Schreiben, Ändern, Löschen: 403 für Inhaber und Fremde, 401 für `anon`; eingebettet kein Inhalt.
  Der Prüfwert unterdrückt nur dieselbe Sendung; anderer Tag, Inhalt oder Zeitstempel fragt wieder. Er geht mit Zeile, Räumung und Konto.
- **Gemeinsame Sperre:** Altes Gerät, `push_series`, `delete_person` und Widerruf gleichzeitig, 20 Durchgänge mit 60 Zeilen: keine
  Verklemmung, keine Eingabe verloren, nach dem Widerruf kein Schlafanlass in Aufgehobenem.
- Prüfung des Erbauers: 22 bestanden, 0 Fehler, 1 übersprungen, ohne und mit SRV-1. Zweite Nachprüfung: 13 von 14 und 14 von 15, rot nur
  B6. Neue Fälle: ohne SRV-1 3 gehalten, 6 rot, 2 übersprungen; mit SRV-1 3 gehalten, 8 rot (D6b nicht in jedem Lauf).

### Nicht geprüft

Echte Apps an diesem Stand; Verhalten der neuen App nach `40P01`; ob sie nach der Aktualisierung die in D3 entfallenen Trainings nachreicht;
gehosteter Dienst; Last; `npm run lint` und `npm run security`.

---

## Zweite Nachprüfung vom 24.12.2026, Stand `a86dfa0d`

Nur geprüft, nichts behoben. Lokaler Stapel aus `stapel.sh` dieses Standes, Netz nach aussen gesperrt, Zeitpläne nach aussen: 0.
Alles über PostgREST und SQL. Die echten Apps liefen **nicht**; für B5 und B6 lief die echte Abgleichsregel der alten App
(`series.ts`, `fcb5f5c8`), der Rahmen um sie herum ist nachgebaut.

| Frage | Urteil |
|---|---|
| Gesamtpaket abnahmereif? | **Nein** |
| `athlete_series_held`: Leserechte | **Ja.** Inhaber und Coach im Team lesen und löschen; verbundene, entfernte und fremde Konten sehen nichts, `anon` 401; schreiben kann niemand |
| Kein Schluss aus Rückgaben | **Nein** (B1, B2). Der Weg führt über die Auslöser von Stufe C und B3, nicht über die neue Tabelle |
| Entscheidung, Wiederholung, zwei Geräte | Zwei Geräte **ja**. Wiederholtes Senden nach «Behalten» **nein** (B5) |
| Gemischte 200er-Pakete | **Ja**, auch wiederholt |
| Kontolöschung räumt Aufgehobenes | **Ja**, nur das eigene |
| Widerruf räumt Aufgehobenes | **Nur teilweise** (B4, B7, B11) |
| Stufe C trifft die richtigen Personen | Grenze am Anlagedatum **ja**; daneben zwei Lücken (B8, B9) |
| Migrationen | Doppelt ausführbar und in umgekehrter Folge vollständig rückbaubar; einzeln zurückgebaut brechen sie anderes (B12) |

**Vor der Abnahme nötig:** B1, B2, B3 und B11. B5 vor dem Bau der Konfliktfrage in der App. B8 und B9 beheben oder als
Grenze entscheiden.

### Hoch

**B1 · Ein fremdes Konto erkennt Zustände eines fremden Bestands (neu durch Stufe C).** Wer die Kennung des Kontos kennt,
schickt ein Einfügen ohne Kopf mit fremder `owner_id`:

| Bestand des anderen | Dokument (Anlagedatum alt) | Training | Gesundheitszeile |
|---|---|---|---|
| nie etwas geräumt | 403 | 403 | 403 |
| geräumt, Person hat **kein** Dokument | **409** | **201, leer** | **201, leer** |
| geräumt, Person hat ein Dokument | 403 | 403 | 403 |

Erkennbar ist damit, ob dort schon etwas geräumt wurde und welche Personenkennungen es gibt. Geschrieben wird nichts.
**Ursache:** Auslöser vor dem Einfügen laufen vor der Zeilenregel und haben hier erhöhte Rechte. Ohne die Auslöser von Stufe C
kommt überall 403. **Kleinster Weg:** in `stale_without_document` zuerst `can_use_pool(p_owner)` verlangen.

**B2 · Derselbe Weg verrät einen Widerruf zur Gesundheitsschicht (nur mit SRV-1).** Fremde Gesundheitszeile: Person mit
Widerruf **201**, Person ohne **403**. Ursache in `stale_health_skip` (Stufe B), gleicher Weg.

**B3 · `delete_person` löscht, obwohl gerade eine Eingabe des alten Geräts ankommt (neu durch A3).** Das alte Gerät hat eine
geschützte Zeile geschrieben, die Anfrage ist noch nicht festgeschrieben. `delete_person` wartet und antwortet dann **`ok`**; der
Vermerk ist mitgelöscht. Ohne A3 antwortet dieselbe Folge `conflict`, `series`. Das verletzt Betreiberentscheidung 4.
**Ursache:** Der übersprungene Schreibvorgang nimmt den Zähler nicht mehr. `delete_person` sieht den Vermerk beim Nachsehen noch
nicht, wartet erst beim Löschen, und `z_drop_held` räumt ihn dann weg.
Das Fenster ist die Dauer einer Anfrage (im Prüffall auf zwei Sekunden gedehnt). **Möglicher Weg, nicht geprüft:** beim Aufheben
dieselbe Zählersperre nehmen, dabei die Sperrfolge beachten.

### Mittel

- **B11 · Widerruf vor Stufe B bleibt in Aufgehobenem ohne Wirkung.** Die vorgesehene Reihenfolge hat eine Zeit mit Stufe A und ohne
  Stufe B. Widerruft dort jemand, bleibt `sleep_below_baseline` stehen; das spätere Einspielen von Stufe B räumt nicht nach.
- **B4 · Widerruf während des Schreibens.** Das alte Gerät schreibt eine Entscheidung mit Schlafanlass, der Widerruf wird vorher
  fertig: Der Anlass steht danach dauerhaft in `athlete_series_held`. Gleiches Fenster wie bei B3.
- **B5 · «Behalten» hält nicht.** Das alte Gerät sendet dieselbe Eingabe bei jedem Abgleich wieder, solange keine Zeile am Server
  jünger ist als sie. Drei Abgleiche, dreimal entschieden, dreimal dieselbe Frage. Kein Verlust, aber die Frage endet erst mit der
  nächsten anderen Änderung, und so lange antwortet auch `delete_person` mit `held`.
- **B8 · Training einer geräumten Person taucht bei einer anderen Person auf.** `athlete-1` ist gelöscht und geräumt, darunter gibt es
  eine neue Person. Ein altes Gerät mit der alten Person meldet beim Dokument einen Konflikt, schickt die Trainingszeilen aber
  trotzdem: Sie stehen danach lebend bei der neuen Person. Stufe C prüft nur, ob es ein Dokument gibt. Kein Rückschritt, aber
  nicht als Grenze genannt.
- **B9 · Gesundheitszeilen entfallen mit Erfolgsmeldung.** Die alte App lädt eine Person ohne Namen, Training und Messwerte nicht
  hoch (`placeholder.ts` sieht nicht auf die Gesundheitsschicht), ihre Gesundheitszeilen aber schon. In einem Bestand mit
  Geräumtem antwortet der Server **201** und speichert **nichts**; ohne Stufe C speichert er. Der Entwurf sagt, die Person sei
  gemeldet: Hier meldet sie niemand. Auf dem Gerät bleiben die Daten.
- **B12 · Rückbau einzelner Dateien bricht anderes.** Nur Stufe A zurückgebaut: **Der Widerruf der Einwilligung scheitert**, ebenso
  `delete_person` (Tabelle fehlt). Nur Stufe B zurückgebaut: Jedes neue Dokument und jede neue Trainingszeile scheitert. Der Rückbau
  meldet dabei keinen Fehler. Die Folge C, B, Löschen, A steht nirgends; sie gehört in jede Datei oder als Abbruch an ihren Anfang.

### Gering

- **B7 · Eingaben eines Trainers werden mitbereinigt.** Der Auslöser am Widerruf läuft bei jeder späteren Änderung der Zeile erneut, auch
  wenn die App nur `cleared_withdrawal` setzt. Eine danach aufgehobene Entscheidung eines Trainers mit eigener Einwilligung
  verliert dann Anlass und Metrik. `20261222130000` wollte genau das vermeiden.
- **B10 · N4 besteht ohne Kopf weiter.** `push_series` antwortet `ok`, Revision `null`, gespeichert ist nichts. Betrifft nur eine App
  mit `push_series` und ohne Kopf, heute `cloud/integration`.
- **B6 · Grenze der alten App, nicht des Servers.** Ändert die neue App eine Zeile, bevor das alte Gerät seine ältere Eingabe sendet,
  ersetzt die alte App sie beim Holen auf dem Gerät. Der Server sieht sie nie. Der Satz im Entwurf, sie liege «dann nur noch im
  Konto», stimmt für diese Folge nicht.

### Migrationsnummern

- Gegenüber `cloud/integration` (`e47f0f66`): **keine** doppelte Nummer.
- Über alle Zweige: `20261223100000` gibt es **zweimal**, `series_day_lists` (Voraussetzung für Stufe B) und `personal_profile` auf
  `cloud/s-supabase-rolle`. Vor dem Zusammenführen umnummerieren.
- Der Zweig allein lässt sich nicht durchgehend einspielen: `…220000` bricht ab, weil `series_day_lists` dort fehlt. Vermerkt und gewollt.
- `…190000` liegt schon auf `cloud/integration`; die vier Dateien aus `p0-a5` tragen kleinere Nummern und kämen danach.

### Was hielt

- Mitgelieferte Prüfung: 19 bestanden, 0 Fehler, 1 übersprungen, je einmal ohne und mit SRV-1.
- Eigene Fälle ohne SRV-1: 5 gehalten, 9 rot, 1 übersprungen, zweimal gleich. Mit SRV-1: 5 gehalten, 10 rot.
  B11 und B12 stehen in `migrationen.sh`.
- Zehn Durchgänge mit zwei Geräten: Übernehmen verschiedener Fassungen ergibt einmal `ok`, einmal `conflict`, der andere Vermerk bleibt;
  wiederholtes Übernehmen ergibt `same`; Übernehmen gegen Behalten ergibt das Übernommene.
- Gemischtes Paket: 200 Zeilen mit geschützter, unveränderter, wiederbelebter, geräumter und gelöschter Sorte, zweimal gesendet.
- Anlagedatum: 88,9 Tage angenommen, 89,1 Tage abgewiesen; fehlend, leer oder Zahl abgewiesen; reines Datum und Zeitzone richtig.
- Rückbau C, B, Löschen, A: danach gleich viele Funktionen, Auslöser, Tabellen und Regeln wie ohne die vier Dateien (91, 36, 45, 100).

### Nicht geprüft

Echte Apps an diesem Stand (die 38 von 39 sind Angabe des Entwurfs); Punkt 2 aus «Was die App tun muss»; gehosteter Dienst;
Last; Gesundheitsschicht mit Passphrase; `npm run lint` und `npm run security`; WebKit und Firefox. B3 und B4 mit gedehnter,
nicht mit echter Anfragedauer.

---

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
