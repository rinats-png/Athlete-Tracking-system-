# Übergabe P0-A2: Tagesregel und die vier Befunde

Stand: 23. Dezember 2026. Für die nächste Sitzung, die als einzige am Abgleichkern schreibt (`src/domain/sync*.ts`, `src/domain/trackDays.ts`, `src/lib/supabase/sync.ts`). **Keine Abnahme.** Alles hier ist gegen den nachgestellten Server geprüft, die Migration zusätzlich gegen ein lokales Postgres und den lokalen Stapel.

| Zweig | Inhalt | Zustand |
|---|---|---|
| `cloud/p0-a2` (`34e9f059`) | Migration ohne den Fund TR1 | von der Fremdprüfung am lokalen Stapel nachgeprüft: TR1 behoben, kein bekannter Mangel der Migration mehr |
| `cloud/p0-a2-einbau` | darüber die Tagesregel in der App, Schema 54 | eingebaut und geprüft, siehe unten; Fremdprüfung steht aus; **nicht ausliefern** |

## Stand 24.12., früh: zweite Zusammenführung (`cloud/p0-a2-integration-2`)

Geht dem nächsten Abschnitt vor. **Keine Abnahme, nicht in `cloud/integration` übertragen.** Enthalten: `cloud/integration` (`e4392c29`), Abgleichkern, Kasse `97fee6d5` (INT-1), Kontolöschung KL-1 `4fb61e28` (INT-2). INT-3 ist damit behoben: `account_deleted` entsteht erst nach der zweiten Teamprüfung.

**Nicht enthalten:** `ce5b3a10` (Abosuche über die Konto-Kennung), weil es nicht nachgeprüft ist. Keine Migration wurde eingespielt, auch nicht die neue zu den getrennten Freigaben.

| Prüfung | Ergebnis |
|---|---|
| Typen, Sprachdateien, `npm run security` | sauber; 4 mässige Hinweise von npm |
| `kasse-echt.mjs` am lokalen Stapel | 0 nicht erfüllt |
| `scripts/cloud/loeschen-echt.mjs` am lokalen Stapel (Team, Zahlungsdienst gestört, halber Abbruch, zwei Fenster) | 0 nicht erfüllt; Fälle von derselben Hand wie der Einbau |
| Abgleich, Löschen, Kasse ohne Browser | 929 von 929 wie erwartet, davon zwei bekannte Reste der ausgelieferten App |
| Abgleich, Löschen, Freigaben mit Browser | 492 von 492 |
| Zufallsläufe ab 970000 | 899 von 900, **970043 ist ein echter stiller Verlust**, siehe unten |
| Restkette an `a617c6f8` (gemeldet von P0-A4) | 6573 wie erwartet, 94 übersprungen, 3 rot, davon 2 nur unter Last; der dritte war das Startpaket mit 1519 KB |

**Offener stiller Verlust (970043): Körperwerte, und ebenso das Profil (Fall mit der Körpergrösse).** Körperfett 14 % steht im Konto. Gerät A leert ihn, Gerät B trägt 14 neu ein, Gerät C hat ohne Netz 14 auf 15 geändert. C überschreibt die neue 14 ohne Frage: Bei Körperwerten werden nur Werte verglichen, und das Konto sieht für C unverändert aus. Im Tagebuch hat jeder Eintrag eine Kennung, dort wird gefragt. Fester Fall mit Gegenprobe: `bekannte-reste` («gleich wieder eingetragen»), als erwarteter Fehler. Behebung: Tagesregel auch für Körperwerte, Auftrag dazu: [AUFTRAG-KOERPERWERTE.md](AUFTRAG-KOERPERWERTE.md). Nicht begonnen; die Verdichtungen dieser Sitzung reichten dafür nicht. **Bis dahin kein Abschluss von P0-A2.**

Die Zahlen oben stammen vom Stand mit `cc842b33`. Danach kam nur `e4392c29` dazu (Stärken-Analyse, Messungen am Kalendertag), ohne Konflikt und ohne Änderung am Kern. Die beiden dort roten Fälle `profile-context:252` und `r12-ablauf-messen-auswerten:98` sind damit behoben.

**Der frühere Stand `5de3852d` war nicht so sauber, wie der Abschnitt unten sagt.** Seine Restkette hatte 17 rote Fälle (6582 grün), darunter `sync-besitz`, `abnahme-abgleich` und `r11-integritaet`, die in der Liste «401 von 401» fehlten. Ursache waren die Prüffälle, nicht der Kern: Die Testhilfe las die Listen je Tag gepackt aus dem Gerätespeicher und gab sie so an `trackDays`; die App packt sie beim Laden aus. Der Kern blieb unverändert. Angepasst sind auch Erwartungen, die der neue Stand bewusst ändert: Platzhalter `kydon.reserve`, Löschfrage an den eigenen Dienst, Widerruf mit Listen, Rückfrage vor «Konto besteht noch», Einheit von B über dem Bestand von A.

**Nicht unabhängig geprüft:** halb gelöschtes Konto auf den Nebenwegen (`halfDeleted` in `deletionNote.ts`, `outgoing.ts`, `healthSync.ts`), die Meldung zum schon beendeten Abo, `setAllShares` in `planAssign.ts` und die angepassten Prüffälle. Die App selbst lief mit diesem Stand nicht am echten Stapel, nur die Serverfunktionen.

**Rest ohne Migration B:** Wer nach halber Löschung weitermacht, muss den Abgleich auf jedem neuen Gerät von Hand einschalten (`fremdpruefung-konto`, B3b). Verloren geht nichts.

## Stand 24.12.: Übergabe an die nächste Sitzung

**Keine Abnahme.** Bekannte offene Fälle mit stillem Verlust im neuen Stand: bis dahin keiner, seither 970043 (Abschnitt darüber). Die ausgelieferte App neben der neuen verliert weiter (Startwerte 43, 59, 109), das ist nur dort zu beheben.

| Zweig | Inhalt |
|---|---|
| `cloud/p0-a2-einbau` | Abgleichkern mit Tagesregel, L1d und H2 |
| `cloud/p0-a2-integration` | derselbe Stand, zusammengeführt mit `cloud/integration` (`b0883ca1`). Vorschlag für die Integration, nicht dorthin übertragen |
| `cloud/p0-a2-stapelfaelle` | angepasste Fälle für den echten Stapel, von `cloud/s-supabase` aus. `tag-abbruch` verlangt beide Werte in der Liste des Tages (10 von 10 ohne Migration B) |

### Geprüft auf `cloud/p0-a2-integration` (Stand `5de3852d`)

| Prüfung | Ergebnis |
|---|---|
| Typen, `npm run security`, Sprachdateien | sauber; 4 mässige Hinweise von npm |
| Prüfdateien des Abgleichs ohne Browser | 850 von 850 wie erwartet (am Merge `5c5aa7d5`; die Nachbesserung danach betrifft nur Rohdaten und Entwürfe) |
| Prüfdateien des Abgleichs mit Browser | 401 von 401 |
| Zufallsläufe ab 960000 | 900 von 900 |
| Zufallsläufe ab 940000 (Kern vor L1d) | 898 von 900; 940616 und 940619 sind Fehlalarme der Prüfung, berichtigt |
| Alle übrigen Bereiche | 6582 grün, 17 rot, siehe Abschnitt darüber |

### Darin nicht unabhängig geprüft

- **Kasse und Kontolöschung** aus `cloud/b-laufmarke-p0`: `create-checkout`, `change-plan`, `stripe-webhook`, `delete-account`, `_shared/stripe.ts`, Löschschutz in der App, KL-1 (abgebrochene Löschung). Die Serverfunktionen liefen am Stapel nicht.
- **L1d, H2** und die Änderung am Prüfer (`getippt.ts`, `sync-zufall.spec.ts`).
- **Von Hand gelöste Konflikte**, zuerst ansehen: vergessene Einheit (`saveForgotten.ts`, `useForgottenWorkout.ts`, `SaveUnitButton.tsx`, `activeWorkout.ts`), `AppDataProvider.tsx` (Beschwerden, Löschen, Zurückspielen), Abgewiesenes (`quarantine.ts`, `reviveQuarantine.ts`), Kontoprüfung vor dem Senden in `billingCheckout.ts` und `teamActions.ts`.
- **Angepasste Stapelfälle** (12, 20c, 20d, Y6, `tag-abbruch`). Der zusammengeführte Stand selbst lief nie am echten Stapel.

Beim Zusammenführen entstanden und behoben: «Eigenen Bestand beginnen» löschte die abgewiesenen Rohdaten und angefangenen Gruppentests des anderen Kontos (`sync-abmelden`). Bewusst entschieden: Eine Einheit ohne Anlagezeitpunkt, deren Person es nicht gibt, wird eine Sicherung statt ein Eintrag beim gewählten Athleten; in der Integration war es umgekehrt (`langzeit-ui`, `pruefung-beschwerden-31-32`).

## Stand 23.12., nachts: Aufträge 2 bis 5 behoben

Dieser Abschnitt geht den älteren unten vor. **Keine Abnahme.** Jeder Fall war zuerst rot.

| Fall | Zustand | Prüffall |
|---|---|---|
| S1a, Person anderswo gelöscht, Körperwert mit offener Frage | behoben, nur im Nachbau | `fremdpruefung-person-frage` |
| H1, H1b, Gesundheitseintrag nach verlorener Antwort | behoben, nur im Nachbau | `fremdpruefung-gesundheit-zugleich` |
| L1c, halbe Kontolöschung während eines Laufs | behoben. Nachbau: Löschung vor jeder einzelnen Anfrage, mit und ohne Migration B, auch mit Gesundheitsschicht. Echter Stapel **ohne** B: E1, E6, E8, E9, E11 grün (13 von 13) | `sync-konto-geleert`, `fremdpruefung-loeschen-echt` |
| «Aus dem Team entfernt» 15, 20b, 21, 21b, 22 | am echten Stapel grün (6 von 6) | `tests/real/abgleich.real.ts` (Zweig `cloud/s-supabase`) |
| `tag-abbruch` | am echten Stapel grün (10 von 10). Die Zwischenerwartung musste nachgeführt werden: Solange gefragt wird, gelten beide Werte in den Listen einer Zeile | `cloud/p0-a2-stapelfaelle` |
| TD, TE (Fremdprüfung): Der Inhaber hat widerrufen, ein Gerät im Team bekommt danach die neue App und schickt den geräumten Schlaf still zurück | behoben: bleibt am Gerät, es wird gefragt | `fremdpruefung-tagesregel-team`, `sync-geraeumt-unklar` |
| TA, TB-b: geleerter Tag stand in der alten App weiter da | behoben: Die Zeile bekommt beim Leeren eine neue Zeit | `fremdpruefung-tagesregel-voll` |
| TB-a: ein volles Jahr brauchte 471 000 statt 140 000 Zeichen, bei zwölf Personen war der Speicher voll | behoben: 160 000. Im Gerätespeicher stehen die Listen kurz (`src/domain/dayPack.ts`), überall sonst ausgeschrieben | `tage-kurz`, `fremdpruefung-tagesregel-voll` |
| H2: Stand die Uhr oder wurde sie zurückgestellt, ging die zweite Änderung an einem Gesundheitseintrag still verloren | behoben: Eine geänderte Fassung trägt immer eine spätere Zeit als ihre Vorgängerin. Nur im Nachbau | `gesundheit-stehende-uhr`, `fremdpruefung-gesundheit-zugleich` mit `KYDON_GLEICH=1` |
| L1d: Nach langer Abwesenheit und halb gelöschtem Konto leerte sich ein Gerät still (nur ohne Migration B) | behoben (`7336d554`): Ist das eigene Konto ganz leer, fragt das Gerät je Person. Nur im Nachbau | `sync-konto-geleert`, `fremdpruefung-nachfolge` |
| Startwerte 940616, 940619 | Fehlalarme der Prüfung, Hergang nachverfolgt: Seite schloss zwischen Löschvermerk und Bestand, die Person war nie weg; «Person behalten» hebt die Löschung der ganzen Person auf. Das Buch hat dafür zwei feste Fälle, ein einzeln geleerter Wert wird weiter gemeldet | `sync-zufall` («Buch») |
| TB-d: leere Rückfrage | kein Mangel: Eine Eingabe während des Laufs hat sie schon entschieden, der nächste Abgleich nimmt sie weg | `sync-zufall` |
| 426 (SRV-1, Nr. 10): vorgemerkte Löschung einer Person | behoben: Sie geht hinaus, wenn der lesbare Zähler belegt, dass seit dem letzten Lesen niemand sonst geschrieben hat. Sonst wartet sie bis zum Aktualisieren. Nur im Nachbau | `abweisung-loeschen` |
| Fehlende Prüffälle J, A, F | vorhanden, je mit Gegenprobe | J, A: `gegenproben-waechter`; F: `sync-halb-gespeichert` |
| Startwerte 900169, 8000717, 920377, 920492, 920960, 921104, 7300640, 7300115, 23, 910626, 911499, 911563 | alle grün am Stand mit allen Behebungen; 910626 und 911499 heilten vorher nicht von selbst | `sync-zufall` |

### Geprüft am Stand `70e0ec8d` (danach kein Produktcode geändert)

| Prüfung | Ergebnis |
|---|---|
| Prüfdateien des Abgleichs ohne Browser | 807 grün, keine unerwarteten roten |
| Prüfdateien des Abgleichs mit Browser | 401 von 401 grün |
| Zufallsläufe ab 930000 | 900 von 900 grün (davor 1200 ab 920000 am Stand vor TD und TB-a) |
| Echter Stapel ohne Migration B, sieben Dateien | 60 von 68 grün im ersten Lauf. Die acht roten (12 vierfach, 20c, 20d, Y6 zweifach) waren Prüffälle mit alter Erwartung; angepasst und einzeln wiederholt grün. Kein zweiter Gesamtlauf |

Die angepassten Stapelfälle liegen auf `cloud/p0-a2-stapelfaelle` (von `cloud/s-supabase` aus). Bei drei Werten für denselben Tag wird zweimal gefragt, je einmal für jeden anderen Wert.

### Noch offen

- **Wartet die 426-Löschung zu Recht?** Hat ein anderes Gerät seither irgendetwas im Konto geschrieben, auch an einer anderen Person, bleibt die Löschung bis zum Aktualisieren liegen. Ebenso eine zweite Löschung nach einer ersten auf diesem Weg. Ein stiller Verlust fremder Einträge wäre die Alternative. Entscheidung des Betreibers.
- **L1c mit Migration B** am echten Stapel: nicht gelaufen, der Entwurf ist nicht eingespielt. Auch nicht gelaufen: die Löschfälle über die Oberfläche (E3, E7, E12 bis E14); die Serverfunktion lief nicht, ihre Datenbankschritte wurden direkt aufgerufen.
- **KL-d:** Ein hängendes Schreiben landet nach halber Löschung noch am Server. Kein Datenverlust; der zweite Anlauf räumt.
- **H3:** Die Sicherung eines Gesundheitseintrags nennt nur den Tag.
- **Ausgelieferte App neben der neuen:** Ersetzt jemand in der alten App einen Wert und holt sie vor dem Senden eine jüngere Zeile, überschreibt sie ihr eigenes Ungesendetes (`fremdpruefung-tagesregel-alt`, Startwerte 43, 59, 109; am Stand davor genauso). Von hier nicht zu beheben.
- **Migration B** kann sich mit `delete_person` verklemmen; nachrangig.
- Zusammenführen mit `cloud/b-kontosicht` und `cloud/p0-kontowechsel`: nicht begonnen.

## Erledigt: Auftrag 1, Tagesregel

- **TR1 behoben** (`cloud/p0-a2`): fünf Prüffälle an Postgres, TR1 bis TR3 am lokalen Stapel grün. Regeln: [TAGESREGEL.md](TAGESREGEL.md).
- **Eingebaut:** Eingaben (`trackDays.ts`, in `commitStore`), Vergleich, Fragen, Antworten, Zählen (`syncDays.ts`), Senden und Räumen (`sync.ts`). Der Tagebuchweg in `syncSeries.ts` ist entfernt. Die Listen reisen nie im Dokument (`tests/sync-tage.spec.ts`).
- **Dabei gefunden und behoben:** Nach einem Widerruf schickte das Gerät einer Trainerin den geräumten Schlaf aus seinen Listen wieder ins Konto (`wasCleared`, `sync-bestand` Nr. 4). Ein altes Dokument mit Tagebuch bekam beim Aufteilen zufällige Tageskennungen (`sync-besitz`).

### Was geprüft ist

| Prüfung | Ergebnis |
|---|---|
| Suche der Fremdprüfung bis drei Handlungen, mit sofortigem Abgleich nach jeder Antwort | 6408 Abfolgen, 0 rot; davon am gemeinsamen Tag 1515 (davor 91 rot von 903, «setzt zurück») |
| Alle 72 Prüfdateien des Abgleichs | 1423 von 1431 grün. Die acht roten waren Prüffälle mit alter Erwartung oder an `trackDays` vorbei; nachgeführt, ihre fünf Dateien danach 122 von 122 grün. Kein zweiter Gesamtlauf |
| Zufallsläufe auf diesem Code, Startwerte 920000 bis 921999 | 2000 Durchgänge: sechs Meldungen, **keine im Tagebuch**. Drei Körperwerte, eine Entscheidung, zwei am Profil (Fehlalarm, unten) |
| Neue App am lokalen Stapel, TR1 bis TR3 | 3 von 3 grün |
| `npm run lint`, `npm run security` | sauber; 4 mässige Hinweise von npm |

### Was sich im Verhalten ändert

- Ein gelöschter oder ganz geleerter Tag bleibt im Konto als **leere Zeile** stehen, nicht als gelöschte. Zählen in Prüffällen: `server.days()`.
- Bei einem strittigen Wert steht die Frage auf **beiden** Geräten. Im Klartext der Zeile steht einer der Werte, in `felder` stehen alle.
- Wer antwortet, ohne danach abzugleichen, erzeugt einen neuen Eintrag, den das andere Gerät noch nicht kennt. Die App gleicht nach jeder Antwort sofort ab (`SyncPanel.resolve`). Prüffälle müssen das auch tun.
- Prüfhilfen, die den Bestand direkt schreiben, müssen durch `trackDays` gehen (`changeHere` tut es).

### Kleine offene Punkte daran

- `sync-zufall`, Startwerte 910626 und 911499: Person gelöscht und zurückgeholt; eine vorher von Hand gelöschte Einheit bleibt einen Lauf lang auf einem Gerät stehen, obwohl es «abgeglichen» meldet. Der nächste Lauf gleicht es aus. Betrifft Trainings.
- Startwert 911563: Wird ein Tag gelöscht, während der Lauf gerade danach fragt, steht die Frage bis zum nächsten Lauf leer da.
- Startwerte 900169, 8000717, 920377, 920492, 920960: ein **Körperwert** (`biometrics`) geht still verloren oder ein geleerter steht wieder da. 920492 und 920960 sind auch vor dem Einbau (`60b13f3a`) rot. **920377 war davor grün**; ob der Einbau es auslöst oder nur der Zufall anders verläuft, ist nicht untersucht: zuerst ansehen. Die Tagesregel deckt Körperwerte nicht ab; das ist ein eigener Schritt.
- Startwert 921104, auch vor dem Einbau rot: Bei einer strittigen **Entscheidung** gilt nach einer Antwort die Fassung von Gerät 0; die neuere von Gerät 1 (D108), die es laut Prüfer nicht gesehen hatte, ist weg. Nicht untersucht.
- Startwert 920856 ist ein Fehlalarm des Prüfers (nachverfolgt; 921629 zeigt dasselbe Muster, nicht einzeln nachverfolgt): Wer eine gelöschte Person behält, gilt dort als Urheber aller ihrer Angaben.
- Trägt eine Trainerin nach einem Widerruf neu etwas ein, bleibt es im Konto. Ob das so sein soll, entscheidet der Betreiber.

## Auftrag 2 bis 5, wie übernommen (Stand siehe oben)

Quelle: `docs/sprint/FREMDPRUEFUNG-P0.md` auf `cloud/abnahme-abgleich`. Die ersten drei verlieren heute Daten. Jeden Fall erst rot nachstellen.

| Nr. | Befund | Wo ansetzen (nicht erprobt) |
|---|---|---|
| 2. S1a | Person anderswo gelöscht, während zu ihrem Körperwert eine Frage offen ist: alles still weg. `fremdpruefung-person-frage`, Startwert 23 | `goneThere` in `sync.ts`: `changedInDocument` zählt Felder mit offener Frage (`OPEN`) vermutlich nicht als geändert |
| 3. H1, H1b | Zweig `cloud/p0-gesundheit`: Gesundheitseintrag gesendet, Antwort verloren, hier geändert, dort gelöscht: Wert weg, ohne Sicherung. `fremdpruefung-gesundheit-zugleich` «H1 lost», Startwerte 700016, 700019 | dazu H2 (`KYDON_GLEICH=1`) und H3 |
| 4. L1c | Stand `cloud/b-laufmarke-p0` (`a1a482ff`): Konto während eines Laufs halb gelöscht, Gerät 2 leert sich ohne Kopie. `fremdpruefung-loeschen-echt`, E8 und E11 | Ausgangsstand aus derselben Antwort wie `heedServerDeletion` nehmen und an den Lauf weitergeben |
| 5. | Echter Stapel: «aus dem Team entfernt» (20b, 21), Knopf im Profil nicht gefunden (`docs/sprint/ABGLEICH-REAL.md`, `cloud/s-supabase`) | klären, ob App oder Prüffall |
| dazu | Echter Stapel, ein Lauf: `tag-abbruch` «Abbruch nach dem Ankommen, erst geantwortet, local»: Antwort ohne Wirkung | mit dem Einbau wiederholen |

Danach: der Einbau am echten Stapel mit zwei Geräten, und das Zusammenführen mit `cloud/b-kontosicht` (Textkonflikte in `sync.ts` und `AppDataProvider.tsx`).

### Von der Koordination nachgereicht

Reihenfolge der Koordination: L1c, S1a, H1/H1b, danach `tag-abbruch` und Team 20b/21.

- **L1c:** Gerät 2 leert sich auch ohne Migration B still (E8, 2 von 2). Dazu KL-d: Ein hängendes Schreiben landet nach halber Löschung noch am Server.
- **`tag-abbruch`** («nach dem Ankommen, erst geantwortet, local, Kennung A»): auf `e850eea8` 5 von 5 rot, also kein Zufall.
- **Drei fehlende Prüffälle** (eingebaute Fehler, die keiner bemerkt): J, alte Gesundheitsangaben aus einer offenen Frage dürfen nach einem Widerruf wieder ins Konto (am wichtigsten); A, ein Eintrag ohne Löschmarke wird im Konto gelöscht; F, die Behandlung halb gesendeter Läufe entfällt.
- **426 beim Lesen** (SRV-1, Nr. 10): Eine vorgemerkte Löschung muss trotzdem gesendet werden.
- **Migration B** (`990d8d98`): Ein PATCH über mehrere Gesundheitseinträge kann sich mit `delete_person` verklemmen. Nachrangig.
- **`stapel.sh`:** zusätzlich eine Firewall-Regel, die das Stapelnetz nach aussen sperrt (ein `--internal`-Netz veröffentlicht keine Ports).
- **`cloud/p0-kontowechsel` (`8298126d`):** `this.check()` nach dem zweiten gescheiterten `put()` passt zu diesem Stand; nur gelesen, nicht zusammen gelaufen.
- Startwerte 9400115 und 9400290 (Tagebuchtag verschwindet) sind mit dem Einbau grün.

## Einspielen

Die Migration `20261223100000_series_day_lists.sql` kommt **vor** der App-Fassung, die sie braucht, erst nach der Nachprüfung des Einbaus und nur nach Freigabe des Betreibers. Von der Fremdprüfung noch verlangt: ein echter Teambestand mit Widerruf und die ausgelieferte Fassung am Stapel.

## Vorsicht am lokalen Stapel

Die Migrationen legen Zeitplan-Aufgaben an, die **die Produktionsadresse** aufrufen. Beim ersten Start lief `push-training` einmal los (23.12., 19:43 UTC). Der Aufruf scheiterte an der Verschlüsselung, laut Protokoll ohne Antwort des Servers. `scripts/cloud/stapel.sh` benutzen und nach dem Start prüfen, dass `cron.job` keine aktive Aufgabe mit fremder Adresse enthält.

## Befehle

```bash
npm run lint && npm run security
KYDON_NO_SERVER=1 npx playwright test tests/sync-zufall.spec.ts --project=phone --trace off   # KYDON_LAEUFE, KYDON_SAAT
bash scripts/cloud/bau.sh <Ordner>          # dann KYDON_DIST=<Ordner> für Fälle mit Oberfläche
```

Die Suche der Fremdprüfung (`fremdpruefung-tag-zugleich.spec.ts`) liegt auf `cloud/abnahme-abgleich` und gehört nicht in diesen Zweig. Ihre Hilfsfunktion antwortet auf beiden Geräten, ohne dazwischen abzugleichen. Für diesen Stand braucht sie nach `g.decide(c, 'mine')` ein `await g.sync()`; das muss die Fremdprüfung selbst beurteilen.
