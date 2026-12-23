# Korrekturvorschlag zum Abgleich

Stand: 23.12.2026. Grundlage: [ARCHITEKTURPRUEFUNG.md](ARCHITEKTURPRUEFUNG.md) (U1 bis U7) und
[DATENREGELN.md](DATENREGELN.md) (R1 bis R10). Nichts davon ist im Produktcode; die Schritte 1
bis 4 sind in einem Wegwerf-Arbeitsbaum oder an einer lokalen Datenbank erprobt.

## Empfehlung

**Variante A: gezielte Korrektur, kein Neubau.** Das heutige Modell (drei Stände, Revision je
Bestand, Frage bei Konkurrenz) trägt. Zu ersetzen sind die Stellen, an denen ein Stellvertreter
statt des Vergleichs entscheidet. Fünf der sieben Ursachen brauchen eine kleine gemeinsame
Änderung, eine ist schon entschieden (alte Fassungen), und für U6 genügen Einzelbehebungen.

## Variante A

| Schritt | Ursache | Änderung | Grösse | Migration | Erprobt |
|---|---|---|---|---|---|
| 1 | U2 | Vor dem Senden den Fingerabdruck festhalten; «von mir» gilt nur, wenn der Inhalt dazu passt | rund 30 Zeilen in `sync.ts`, `syncBase.ts` | nein | ja, beide Fälle halten |
| 2 | U5 | Löschmarken im Dokument nach dem gemeinsamen Stand werten, wie es `tombstone()` bei den Zeitreihen tut | 9 Zeilen in `syncMerge.ts` | nein | ja, Fall hält |
| 3 | U7 | Neue Tagebuchtage bekommen eine Kennung aus dem Datum | 4 Stellen in `AppDataProvider.tsx`, eine Hilfsfunktion | nein | ja, an den Kennungen der Prüffälle |
| 4 | U4 | Person löschen über eine Serverfunktion unter derselben Sperre wie `push_series` | eine Funktion, ein Aufruf in `push` | **ja**, nur Funktion | Funktion ja, App-Aufruf nein |
| 5 | U1 | Haben beide Seiten denselben Gesundheitseintrag geändert, bleiben beide Fassungen erhalten | mittel, `healthSync.ts`, `health/sync.ts`, Oberfläche | nein | **nein** |
| 6 | U3 | Alte Fassungen abweisen, wie im Konzept der Sitzung Supabase (Variante B dort) | dort beschrieben | ja, dort | dort gemessen |
| 7 | U6 | Laufzustand der Gesundheitsschicht und Räumvermerk über die vorhandene Speicherreserve schreiben und Fehler melden | klein | nein | nein |

Die Probe zu 1 und 2 liegt als [entwurf-geraet.patch](entwurf-geraet.patch) bei, die Funktion zu 4
als [entwurf-delete-person.sql](entwurf-delete-person.sql).

### Schritt 1: Notiz des Gesendeten

`SyncBase` bekommt ein Feld `sent`: je Datensatz höchstens vier Fingerabdrücke dessen, was
ohne Antwort hinausging. Es wird im selben Schreibvorgang wie der gemeinsame Stand gespeichert,
**bevor** die Anfrage startet, und mit der Antwort gelöscht. Alle sechs Stellen mit
`device_id === this.device`, die «kenne ich» meinen, fragen danach.

- **Älterer Gerätespeicher:** Die Notiz fehlt, also gilt der gewöhnliche Vergleich: übernehmen oder fragen.
- **Verlorene Antwort:** Die Notiz passt, also keine Frage an sich selbst.
- **Risiko:** War beim Wechsel auf die neue Fassung gerade eine Antwort verloren und derselbe Eintrag
  danach geändert, wird einmal zu viel gefragt. Verloren geht nichts.
- **Kosten:** ein Schreibvorgang mehr je Paket. Vor der Übernahme mit einem grossen Bestand messen.
- **Noch zu tun:** Notizen auch dann löschen, wenn ein Lesen sie bestätigt; der Entwurf tut das nur nach der Antwort.

### Schritt 2: Löschen gegen Rückgängig

Stand der Eintrag im gemeinsamen Stand, ist eine Löschung seither die jüngere Aussage, gleich wie
oft die andere Seite gelöscht und zurückgenommen hat. Hat dort jemand den Inhalt geändert, wird
weiter gefragt. **Folge:** Ein «Rückgängig», das niemand sonst kannte, hält die Löschung eines anderen Geräts nicht mehr auf.

### Schritt 3: Kennung aus dem Datum

- Nur **neue** Tage; bestehende behalten ihre Kennung. Eine Umbenennung des Bestands ist nicht nötig und wäre das grössere Risiko.
- Das Zusammenlegen zweier Kennungen bleibt für Altbestand und alte Fassungen.
- **Form:** Beim Zusammenlegen bleibt die kleinere Kennung. Die neue sollte darum vor allen zufälligen
  sortieren, etwa `0000-2026-12-05`. Dann endet auch ein Tag der alten App unter der Datumskennung.
  Beide Formen sind erprobt, das Nebeneinander mit der alten App nicht.
- Geprüft: Tag löschen und neu eintragen, mit und ohne Netz, und gegen eine gleichzeitige Löschung.
- **Nicht geprüft:** Ob Zyklus- und Symptomtage der Gesundheitsschicht dasselbe brauchen.

### Schritt 4: `delete_person`

Die Sitzung Supabase hat unabhängig fast dieselbe Funktion vorgeschlagen
(`VORSCHLAG-PERSON-LOESCHEN.md`). Ich empfehle sie mit **einer Änderung**: Zeilen mit der eigenen
Gerätekennung nicht ausnehmen. Die Ausnahme wäre U2 noch einmal auf dem Server. Sie ist auch
unnötig, weil Löschungen vor dem Senden der Zeilen laufen und der Lesestand alles Eigene enthält.

- **RLS:** `security invoker`, die bestehenden Regeln gelten. Kein Zugriff für `anon`. Keine Tabelle, keine Daten.
- **Antwort `conflict`:** Die Löschung bleibt vorgemerkt, die vorhandene Frage zur Person erscheint.
- **Fehlt die Funktion:** Löschung vorgemerkt lassen, nicht auf den alten Weg ausweichen.
- **Rückweg:** erst eine App ohne den Aufruf ausliefern, dann `drop function`. Daten sind nicht betroffen.
- **Gemessen** an lokalem Postgres 16 mit der echten Revisions-Migration und **nachgebauten** Tabellen
  und Rechten: zweimal einspielbar, neun Fälle und ein Wettlauf zweier Verbindungen wie erwartet.
  Nicht am vollständigen lokalen Stack.
- **Freigabe nötig:** Die Migration an der Produktion entscheidet der Betreiber.

### Schritt 5: Gesundheitseinträge

`healthSync.ts` merkt sich schon je Zeile die gemeinsame Fassung (`last[id].mine`, `last[id].at`).
«Beide geändert» ist damit erkennbar: hiesige Fassung ungleich `mine` **und** Zeile dort ungleich `at`.
Heute entscheidet dann die Uhr. Zwei Stufen:

1. **Zuerst:** Die unterlegene Fassung geht in die vorhandene Ablage des Ungesendeten, mit der
   vorhandenen Meldung. `bury` bekommt immer die Bedingung auf `updated_at`; trifft sie nicht, liest der Lauf neu.
2. **Danach**, wenn der Betreiber es will: Gegenüberstellung wie bei den übrigen Einträgen (Entscheidung N8).

Der Widerruf hat Vorrang: Eine Fassung unter widerrufener Zusage kommt in keine Ablage (R2).
Stufe 1 widerspricht N8 noch in der Darstellung, verliert aber nichts mehr.

## Variante B: der Server erzwingt alles

Wie A, zusätzlich: Dokumente nur noch über eine Funktion `push_document` mit erwarteter Revision,
Gesundheitszeilen mit eigener Revision, direkte Schreibrechte auf die drei Tabellen entzogen.

| | A | B |
|---|---|---|
| Aufwand | klein bis mittel | gross: drei Funktionen, neue Rechte, alle Schreibwege der App |
| Risiko | gering, je Schritt rücknehmbar | hoch: sperrt jede alte App sofort beim Schreiben. Genau das verlor in den Messungen der Sitzung Supabase einen Widerruf |
| Gewinn | schliesst die belegten Verluste | schützt zusätzlich vor künftigen Fehlern der App |

B ist erst sinnvoll, wenn alte Fassungen abgewiesen sind. **Jetzt nicht empfohlen.** Schritt 4 ist
bereits der Teil von B, den man heute braucht.

## Was gemessen ist

Alles gegen den nachgebauten Server, Chromium in Telefongrösse. **Keine Abnahme.**

| Lauf mit der Probe (Schritte 1 und 2) | Ergebnis |
|---|---|
| `datenregeln`: älterer Gerätespeicher (zwei Fälle), Löschen gegen Rückgängig | halten jetzt, vorher rot |
| `sync-konflikte`, `sync-bestand`, `sync`, `abnahme-p0-sync` gegen den Prüfbau | 86 von 86 grün |
| Acht weitere Abgleichsdateien ohne Bildschirm | grün bis auf `sync-merge` «zwei laufende Pläne»; der Fall ist auch ohne die Probe rot (Prüfdaten ungültig) |
| Zufallsläufe ZUFALL_PLATZ |  |

Nicht gelaufen: `sync-abmelden`, `sync-besitz`, `sync-eingabe`, `sync-push`, `sync-zuordnung`,
Tablet und Desktop, echter Stack, grosser Bestand, echtes Gerät.

## Alte App-Fassungen

| Schritt | Verhalten der alten App daneben |
|---|---|
| 1, 2, 7 | unverändert; das neue Feld liegt nur auf dem eigenen Gerät |
| 3 | liest die neue Kennung wie jede andere, vergibt selbst weiter zufällige; das alte Zusammenlegen greift |
| 4 | löscht weiter auf dem alten Weg, die kleine Lücke bleibt dort |
| 5 | überschreibt weiter nach Uhrzeit |
| 6 | schliesst das alles, sobald die Abweisung gilt |

Die alte App überschreibt ein Dokument weiterhin ohne Vergleich (U3). Kein Schritt vor 6 verhindert das.

## Reihenfolge

1. Schritte 1, 2 und 3 zusammen, da sie dieselben Zufallsläufe brauchen.
2. Schritt 5, Stufe 1, und Schritt 7.
3. Schritt 4 nach Freigabe: Migration **vor** der App.
4. Danach die Zufallsläufe auf dem Endstand, echter lokaler Stack, Fremdprüfung, Auslieferung.
5. Schritt 6 nach der Auslieferung, wie im Konzept.

Die Zufallsläufe erst nach 1 bis 5 zählen: Jeder Schritt ändert, was sie prüfen.

## Abnahmekriterien

- `tests/datenregeln.spec.ts`: Markierungen `test.fail` entfernt, alle Fälle grün. Ausnahme ist der Fall der alten App bis Schritt 6.
- Y6, Y7 und Y8 der Fremdprüfung grün. Y6 und Y7 vergeben ihre Kennungen selbst und müssen dafür die Kennung der App verwenden, sonst bleiben sie trotz Korrektur rot.
- Alle vorhandenen Abgleichsfälle grün, kein Fall abgeschwächt.
- Mindestens 2000 neue Zufallsdurchläufe auf dem Endstand ohne Fund, mit R1, R4, R5 und R7 nach jedem Lauf und den Zutaten «älterer Gerätespeicher» und «drei Geräte gleichzeitig».
- Für jede Korrektur eine Gegenprobe: Ohne sie wird der Fall rot.
- Y6 bis Y8 und `delete_person` am echten lokalen Stack, dazu die Rechteprüfung für fremdes Konto, Teammitglied und unangemeldet.
- Abnahme durch eine Sitzung, die nicht mitgebaut hat.

## Zu entscheiden (Betreiber)

1. Migration `delete_person` in Schritt 4: ja oder nein?
2. Schritt 5: genügt zuerst die Ablage mit Meldung, oder soll die Gegenüberstellung gleich kommen?
