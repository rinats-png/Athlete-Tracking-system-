# Übergabe Stufe 2 des Abgleichs

Grundlage: Prüfcommit Stufe 1 auf `cloud/p0-nachtrag` (Kopf dieses Zweigs). Was in Stufe 1 bewusst offen ist: [RESTE-STUFE1.md](RESTE-STUFE1.md).
Aufträge: P0-D (Punkte 1 und 2), P0-F (Punkt 3). Punkt 1 und 3 berühren `sync.ts` nicht, Punkt 2 nur `withSyncLock`; sie lassen sich getrennt bauen.

## Regeln, die gelten

- **Beleg ist der Inhalt.** Ein Wert wird nur ersetzt, wenn die ersetzende Seite ihn nachweislich kannte. Gerätekennung, Uhr und Zähler belegen nichts. Die eine Stelle: `learned` in `src/domain/syncMerge.ts`.
- Lieber einmal zu viel fragen als still verlieren. Ändert nur **ein** Gerät etwas, wird nie gefragt.
- Widerrufenes kommt nirgends zurück und liegt in keiner Sicherung.
- Kein Schema, keine Migration, keine Rechtstexte, keine Einwilligungstexte ohne Rückfrage. Oberflächentexte in allen 8 Sprachen.

## 1. Gesundheitseinträge: beide Fassungen behalten

**Entschieden:** Zwei verschiedene Fassungen desselben Eintrags entscheidet nicht mehr die Geräteuhr. Eine bleibt sichtbar, die andere liegt als Sicherung auf dem Gerät, dazu eine Meldung mit dem Tag. Solange das ungeklärt ist: kein «abgeglichen». Ein Widerruf räumt auch diese Sicherung. Die Gegenüberstellung am Bildschirm kommt später.

- **Dateien:** `src/lib/supabase/healthSync.ts` (`exchange`, dort wo `incoming.push({ …, wins })` steht), `src/lib/health/sync.ts` (`mergeHealth`, `newer`), `src/lib/store/unsent.ts` (Sicherungen), `src/lib/store/withdrawnCopies.ts` (Räumen beim Widerruf), Hinweis im Gesundheitsprofil.
- **Woran man es erkennt:** `last[id]` merkt je Zeile die eigene Fassung (`mine`) und die des Kontos (`at`). Weicht hier `mine` ab **und** dort `at`, haben beide geändert. Gleicher Inhalt ist kein Fall.
- **Löschen:** «Hier gelöscht, dort geändert» gehört dazu. Beim Vergraben immer mit `updated_at` vergleichen.
- **Rote Fälle:** `tests/datenregeln.spec.ts`, «Gesundheitsschicht: gleichzeitige Änderungen», zwei Fälle mit `test.fail`. Danach Markierung weg.
- **Verworfen:** Nach Uhr mit Abstand entscheiden (falsche Uhren sind ein eigener Prüffall). Eine Frage wie bei den Zeitreihen (braucht den Bildschirm, der erst später kommt).
- **Achtung:** `healthSync.ts`, `store/*` und `session.ts` gehören derzeit auch der Kontobindung (`cloud/b-kontosicht`). Vorher absprechen.

## 2. Die Sperre bekommt eine Frist

**Festgelegt:** `navigator.locks.request('kydon-sync')` wartet nicht mehr ohne Ende. Läuft die Frist ab, wird **nicht** an der Sperre vorbei abgeglichen. Der Status sagt, dass ein anderes Fenster den Abgleich hält und nichts übertragen wurde; später neu versuchen.

- **Dateien:** `src/lib/supabase/sync.ts` (`withSyncLock`; `SyncReport.reason` bekommt einen Wert), `src/features/shared/useAutoSync.ts` (`running`, `again`, erneuter Versuch), `src/features/profile/SyncPanel.tsx` (Text), `src/features/coach/TeamPanel.tsx` und `resolveConflict` (beide nutzen dieselbe Sperre: Beitritt und Antwort dürfen nicht still ausfallen).
- **Mittel:** `AbortSignal` an `request`. Es bricht nur das Warten ab, nicht einen Lauf, der die Sperre schon hat.
- **Lage:** Eine eingefrorene Seite (Zurück-Speicher des Browsers) hält die Sperre. Gelesen, nicht am Gerät belegt. Die Frist muss länger sein als ein langer erster Lauf in einem zweiten Fenster, sonst meldet sie Fehlalarm.
- **Gebaut am 24.12.** auf `cloud/p0-a5-koerperwerte` (`SyncHeld` in `sync.ts`, zwei Minuten, auch für Entscheidungen und den Beitritt zu einem Team), nicht abgenommen.
- **Fall:** `tests/sync-sperre.spec.ts`, vorher rot. Er stellt die Uhr mit `page.clock`: Die Frist muss über `setTimeout` laufen, `AbortSignal.timeout` sähe er nicht. Er erwartet den Hinweis unter `data-testid="sync-held"`.
- **Dieselbe Stelle ändert schon:** `cloud/b-loeschschutz-app` (`9f93a9ad`, `90ed4b3d`, etwa 18 Zeilen in `sync.ts`): `syncOnce` prüft in der Sperre `syncEnabled` und `heedServerDeletion`; `withSyncLock(run, waitMs)`. Roter Fall dazu: `tests/loeschen-haengt.spec.ts` auf `cloud/b-laufmarke` (`38b6ce46`). Zuerst zusammenführen, dann hier weiterbauen. Achtung: Dort läuft `run` nach Ablauf der Frist **ohne** Sperre. Fürs Löschen des Kontos ist das gewollt, für den Abgleich ausgeschlossen; die Frist braucht also zwei Ausgänge.
- **Kein** Vermerk «läuft» im Speicher: Er bliebe nach einem Absturz stehen. `halfway` in `kydon.sync.v1` ist keine Sperre.

## 3. Der Wächter muss alle zwölf Gegenproben finden

- **Dateien:** nur Prüfgerüst: `tests/sync-zufall.spec.ts`, `tests/getippt.ts`, `tests/syncKern.ts`.
- **Gegenproben:** `tests/gegenproben/*.patch` auf `cloud/abnahme-abgleich` (11c10c9b, Grundstand `505c37fa`). Nur im eigenen Arbeitsordner anwenden, **nie einmischen**; auf dem heutigen Stand sind sie von Hand nachzuziehen.
- **Unbemerkt waren:** A (leere Fassung gilt als gelöscht), D (fremde Zeile still übernommen), I (unlesbares Dokument: Zeilen nicht abgeglichen), J (Widerruf bei offener Frage), K (Person ohne Rückfrage gelöscht).
- **Zu erweitern:** Gesundheitseinträge; Personenlöschung mit Einträgen, die das Gerät nicht kennt; Widerruf bei offener Frage; unlesbares Dokument; Sicherungen als erlaubter Ort; «Rückgängig»; zwei bis fünf Geräte; verspätete Antworten; Kontowechsel; Wiederherstellung aus einer Sicherung.
- **Zusicherungen:** Jeder getippte Wert ist aktuell, in Kenntnis davon ersetzt, Teil einer offenen Frage oder in einer Sicherung. Eine Zeile wird nur gelöscht, wenn ihr Inhalt unter der bleibenden Kennung steht oder ein Mensch es auslöste. Kein «abgeglichen» bei Abweichung ohne offene Frage. Ein Gerät ändert: null Fragen.
- **2000 neue Startwerte** zählen erst danach, mit neuem Zahlenbereich. Benutzt sind: bis 54000, 100000 bis 101000, 7000000 bis 7001000, 8000000 bis 8001000, 9000000 bis 9001000, 9100000 bis 9100500, 9200000 bis 9200400. Saaten sind nur innerhalb einer Fassung des Prüffalls vergleichbar.
- Solange die Tagesregel fehlt, bleiben Startwerte rot (RESTE-STUFE1, Zeile 3). Der Wächter darf dafür nicht weicher werden.

## 4. «Nicht mehr in deinem Bestand»

Mit U1 in Stufe 1 erledigt (`renamed` in `src/domain/goneAthletes.ts`, `tests/neue-kennung.spec.ts`). Offen beim Zusammenführen: `followRenamedAthletes` (`src/lib/pendingReports.ts` auf `cloud/integration`) erkennt dieselbe Lage nur an `createdAt`. Im Team haben gemeinsam eingelesene Personen dieselbe Zeit; dort `renamed` verwenden.
Ebenfalls offen: `cccafe77` (`cloud/p-fassungswechsel-sperre`) in `tests/fassungswechsel.spec.ts` übernehmen.

## Prüfen

| Was | Befehl |
|---|---|
| Fälle ohne Browser | `KYDON_NO_SERVER=1 npx playwright test tests/<datei>.spec.ts --project=phone --workers=1` |
| Bau | `bash scripts/cloud/bau.sh <zielordner>` |
| Fälle mit Browser | `KYDON_DIST=<zielordner> KYDON_PORT=<frei> npx playwright test tests/<datei>.spec.ts --project=phone --workers=1` |
| Ein Startwert | `KYDON_LAEUFE=1 KYDON_SAAT=<n> …` mit `tests/sync-zufall.spec.ts` |
| Vor dem Einchecken | `npx tsc -b --noEmit`, `node scripts/checkLocale.mjs <sprache>`, `npm run security` |

## Fallen

- `ERR_UNSAFE_PORT 127.0.0.1:9` heisst: Fall mit Browser im Lauf ohne Browser. Kein Fund.
- Höchstens zwei Arbeiter. Unter Last werden Fälle mit Zeitgrenze rot: erst einzeln wiederholen.
- Nie Dateien ändern, während dort ein Lauf geht: Nach einem roten Fall lädt Playwright sie neu.
- Immer beide Zeilen lesen, «failed» und «passed».
- Alte Fassungen nur über `scripts/cloud/bau.sh` und mit Netzsperre starten.
- `tests/loading.spec.ts` hält 1500 kB fürs Hauptpaket; frei sind rund 30 kB.
- `cloud/p0-tagesregel` ist geparkt und bleibt rot: nicht einmischen. `versuch-tagesregel.patch` und `entwurf-inhaltsbeleg.patch` nicht anwenden.
