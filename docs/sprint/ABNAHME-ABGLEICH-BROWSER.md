# Unabhängige Browserprüfung des zusammengeführten Abgleichs

Stand: 22. Dezember 2026. Geprüfter Commit: `c53d72e` (`cloud/integration`).
Bis `93a05d3` kamen auf `cloud/integration` nur Unterlagen und ein Prüffall
der Bewertungsengine dazu; `src/` und `supabase/` sind gleich.

**Nicht abgenommen.** Geprüft wurde gegen einen nachgestellten Server
(`tests/syncServer.ts`). Das belegt, wie die App entscheidet, nicht wie die
echte Datenbank antwortet. Dazu kommen vier offene Produktfehler, zwei davon schwer.

## Ergebnis

| Lauf | Fälle | Bestanden | Rot | Ausgelassen |
|---|---|---|---|---|
| Bestand A: Abgleich, Konto, Sicherheit, Schema, Team, Einwilligung, Sicherung | 416 | 414 | 2 | 0 |
| Bestand B: `umbau-*`, Langzeit, Zuweisung, Coach, Kiosk, Testtag, Tagebuch | 409 | 405 | 0 | 4 |
| Übernommene Fälle aus `cloud/wip-abnahme-p0-2` | 22 | 22 | 0 | 0 |
| Eigene Gegenfälle | 25 | 20 | 5 | 0 |
| **Zusammen** | **872** | **861** | **7** | **4** |

- Die 2 roten Bestandsfälle (`sync-konflikte.spec.ts:427` und `:444`) liefen in
  Wartezeiten, während die Maschine überlastet war. Dreimal einzeln
  wiederholt: 6 von 6 bestanden. Einstufung: Last, kein Befund.
- Die 5 roten eigenen Fälle blieben in jeder von drei Wiederholungen rot
  (15 von 15) und auch im Abschlusslauf. Sie zeigen die Fehler F1 bis F4.
- Ausgelassen: vier Fälle in `umbau-w3-diagnostikpfad.spec.ts` für WebKit und Firefox.
- Nicht gelaufen: die übrigen 2932 Fälle des Projekts `phone`, alle anderen
  Browserprojekte, `tests/real/*` (echter lokaler Dienst), `auslieferung*`
  (eigene Konfiguration) und `authz-live` (braucht einen echten Dienst).

Bau: `npm ci`, `npx tsc -b` ohne Fehler, Prüfbau mit Platzhalteradresse und
Platzhalterschlüssel, Bezahlung aus, Trainingsplan als Vorschau. Kein Aufruf an
einen echten Dienst. Alle Läufe mit `--project=phone --trace off`.

## Offene Produktfehler

### F1 (schwer): Abmelden und Anmelden kopiert den Teambestand ins eigene Konto

Ein Trainer im Team tippt im Profil auf «Abmelden» (Daten bleiben auf dem
Gerät) und meldet sich mit demselben Konto wieder an. Beim nächsten Abgleich
liegen Athlet, Dokument und Trainings des Teams **im eigenen Konto des
Trainers**. Es geschieht in beiden geprüften Lagen:

- weiter im Team: Kopie im eigenen Konto;
- inzwischen aus dem Team entfernt: Kopie im eigenen Konto, und die
  Teamdaten bleiben auf dem Gerät. Der Entzug des Zugangs wirkt nicht.

Ursache: `AccountPanel.tsx:101` ruft `clearSyncState()`. Damit ist vergessen,
aus welchem Bestand die Daten stammen, die Daten selbst bleiben.
`sync.ts:243` setzt dann `previous = state.pool ?? me` und hält sie für eigene.
Bei bestehendem Team läuft deshalb `sync.ts:251-253` ins eigene Konto; ohne
Team entfällt `leavePool` ganz.

Richtung: Die Herkunft des Bestands muss das Abmelden überleben, solange die Daten bleiben.

### F2 (schwer): gelöschter Athlet kommt nach Ab- und Anmelden still zurück

Athlet löschen, vor dem nächsten Abgleich (12 s) oder ohne Netz abmelden,
wieder anmelden: Der Athlet ist wieder da, ohne Rückfrage.

Ursache: dieselbe Stelle. `clearSyncState()` verwirft die Vormerkung
`deleted`. Die Löschmarke im Bestand (Bereich `person`) bleibt zwar, sie allein
hält den ankommenden Athleten aber nicht auf.

### F3 (mittel): volle Liste der Löschmarken, Uhr geht nach

Hat ein Athlet schon 2000 Löschmarken und geht die Geräteuhr nach, fällt die
frische Marke sofort heraus. Der gelöschte Eintrag kommt auf Gerät und Server zurück.

Ursache: `packMarks` (`src/domain/syncRecords.ts:219-222`) sortiert nach der
Geräteuhr (`at`) und behält die jüngsten 2000, auch wenn eine Marke noch nicht
übertragen ist.

### F4 (mittel): mehr als 2000 Löschungen vor einem Abgleich

2250 von 2300 Tagebucheinträgen gelöscht: Nach dem Abgleich sind 300 statt 50
da. Genau die 250 Löschungen über der Grenze sind verloren. Dieselbe Ursache
wie F3. Der Fall ist selten; die Löschung wurde mit `markDeletions` erzeugt,
nicht über einzelne Handlungen in der Oberfläche.

Die fünf roten Fälle stehen ohne Ausnahme in `tests/abnahme-abgleich.spec.ts`
und machen einen Gesamtlauf rot, bis die Fehler behoben sind. Das ist Absicht.

## Eigene Gegenfälle (`tests/abnahme-abgleich.spec.ts`)

| Thema | Bestanden | Rot |
|---|---|---|
| Falsches Konto | Räumen im zweiten Reiter mitten im Lauf; Kontowechsel mitten im Lauf | F1 (2 Fälle), F2 |
| Gesundheitsangaben | nie gefragt, alte Fassung, anderswo widerrufen: in keiner Anfrage ein Wert; Widerruf, während das zweite Gerät ohne Netz einträgt; Widerruf mitten im Lauf | – |
| Teamwechsel | direkt von Team zu Team; entfernt mit offenem Widerspruch; Beitritt mit gleicher Kennung; Gerät geht beim Sichern aus | – |
| Zwei Reiter | beide tragen während eines Laufs ein; veralteter Entscheidungsknopf | – |
| Abbruch | Seite an jeder einzelnen Anfrage geschlossen, vor und nach dem Schreiben auf dem Server | – |
| Falsche Uhr | 400 Tage vor und nach; gelöschter Athlet bei nachgehender Uhr | – |
| Über 1000 Einträge | 2300 Einträge mit Ausfall und 1100 Löschungen; 1100 Athleten | F3, F4 |

Datenverlust ist in allen Themen die Schlussbedingung: Beide Geräte und der
Server tragen am Ende denselben erwarteten Bestand.

## Übernommene Fälle aus `cloud/wip-abnahme-p0-2`

| Datei | Angepasst |
|---|---|
| `abnahme-p0-sync.spec.ts` (G1 bis G15, 16 Fälle) | Gemeinsamer nachgestellter Server mit Revisionen. G8 prüft `mergeDocuments` statt des entfernten `mergeConflict`; frühere Protokollausgaben sind Bedingungen. G9 nutzt zwei Messungen mit verschiedenem Zeitpunkt, weil gleiche heute absichtlich als Doppel gelten. G10 erwartet nach dem Zurückspielen sofort alle Einträge statt eines Konflikts (strenger). G14 prüft zusätzlich die Vorschau. |
| `abnahme-p0-logik.spec.ts` (6 Fälle) | Enthielt keine Bedingungen, nur Ausgaben; jetzt mit Bedingungen. Alter und Gruppe werden an der Griffkraft geprüft, weil der Cooper-Vergleichswert zurückgezogen ist. |

Nicht übernommen: die Ausgabe der Quellenstufen auf den Seiten zu SWFT, SJFT,
Gi-Griff und Klimmzughalten. Sie hatte keine Erwartung. Beobachtet: Die Seiten
von SWFT und SJFT nennen keine Quelle.

## Grenzen

- Zugriffsregeln, Sperren, Auslöser und Laufzeiten der echten Datenbank sind
  hier nicht geprüft. Dafür gibt es `docs/sprint/ABGLEICH-REAL.md`.
- F1 bis F4 sind nicht gegen den echten Dienst nachgestellt.
- Ein Browser (Chromium, Telefonformat), keine echten Geräte.
- Der Kontowechsel mitten im Lauf und die Änderungen «ohne Netz» wurden zum
  Teil direkt im Gerätespeicher gesetzt, nicht über jede Handlung der Oberfläche.
- `src/` wurde nicht geändert.
