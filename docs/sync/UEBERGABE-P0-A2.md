# Übergabe P0-A2: Tagesregel eingebaut, vier Befunde offen

Stand: 23. Dezember 2026. Für die nächste Sitzung, die als einzige am Abgleichkern schreibt (`src/domain/sync*.ts`, `src/domain/trackDays.ts`, `src/lib/supabase/sync.ts`). **Keine Abnahme.** Alles hier ist gegen den nachgestellten Server geprüft, die Migration zusätzlich gegen ein lokales Postgres und den lokalen Stapel.

| Zweig | Inhalt | Zustand |
|---|---|---|
| `cloud/p0-a2` (`34e9f059`) | Migration ohne den Fund TR1 | von der Fremdprüfung am lokalen Stapel nachgeprüft: TR1 behoben, kein bekannter Mangel der Migration mehr |
| `cloud/p0-a2-einbau` | darüber die Tagesregel in der App, Schema 54 | eingebaut und geprüft, siehe unten; Fremdprüfung steht aus; **nicht ausliefern** |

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

## Offen: Auftrag 2 bis 5, nichts davon begonnen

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
