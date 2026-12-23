# Gesamtlauf Telefon auf den Übernahmeständen (23.12.2026)

Reiner Prüfbericht, kein App-Code geändert. Die Stände werden getrennt geführt und nicht addiert.
Lokal: Prüfbau aus `scripts/cloud/bau.sh` (Platzhalter-Server, Vorschauschalter), Chrome 159,
2 bis 4 Arbeiter. Die Abgleichsfälle laufen gegen einen nachgebildeten Server; das ist kein
Nachweis der Synchronisation gegen den echten Dienst.

## Übersicht

| Stand | Umfang | grün | rot im Teillauf | bleibend rot | ausgelassen |
|---|---|---|---|---|---|
| `b68d0562` lokal | vollständig, 6294 Fälle, 479 Dateien | 6268 | 6 | 1 | 20 |
| `edd8001b` lokal | 2 von 31 Teilen (Abgleich, Fremdprüfung) | 528 | 11 | 0 | 0 |
| `df2e758e` lokal | Teile 00 bis 19 von 30, Rest nicht gelaufen | siehe unten | 14 | 1, dazu 1 nicht wiederholt | – |
| `b68d0562` in Actions (`e33ab9a0`) | 9 von 10 Teilen, Teil 4 vom Läufer abgebrochen | – | siehe unten | – | – |

## `b68d0562` lokal

Bleibend rot: `tests/r12BandWorker.spec.ts:96` (R12.19e). Die Sicherheitsregel der Auslieferung
meldet die Anfrage an den Platzhalter-Server des Prüfbaus. Auf der Integration `0f9b1212` mit
derselben Meldung rot. Keine Produktlücke; auf `cloud/b-actions-bau` angepasst, mit Gegenfall.

Nur im Teillauf rot, einzeln im ersten Versuch grün:

| Fall | Meldung |
|---|---|
| `fremdpruefung-gemischt:187` (Läufe 41 bis 60) | Zeitgrenze 170 s überschritten |
| `fremdpruefung-kuerzen:137` | Zeitgrenze 170 s überschritten |
| `sync-abmelden:883` | Abgleich nicht in 20 s fertig |
| `sync-konflikte:141` | Abgleich nicht in 20 s fertig |
| `sync-push:219` | Meldung «Push … eingeschaltet» fehlte |

## `b68d0562` in GitHub Actions (Lauf 51296941320, Chrome 151)

| Teil | Ergebnis |
|---|---|
| 2, 3, 5, 6, 8, 9 | grün; in Teil 9 `sync-konflikte:194` erst in der Wiederholung |
| 1 | 11 rot: zehn Videofälle, weil `ffmpeg` auf dem Läufer fehlte, und `abnahme-ladezeit:164` |
| 4 | abgebrochen, nicht vollständig gelaufen; bis dahin rot: `freigabe-entzug:185` |
| 7 | 1 rot: R12.19e |
| 10 | 1 rot: `widerrufKopien:91` |

**Offen, wahrscheinlich Produktlücke: `freigabe-entzug:185` und `abnahme-ladezeit:164`.** Beide
brechen das Nachladen eines Bausteins einmal ab und erwarten, dass der nächste Versuch gelingt. Unter
Chrome 151 zweimal rot, unter 159 grün. Ältere Chrome-Fassungen behalten einen gescheiterten
`import()` bis zum Neuladen; geändert wurde das nach Webquellen um Fassung 155/156, amtlich nicht
bestätigt. Folge auf solchen Geräten: Scheitert das Laden in `useShareRetraction.ts` einmal, bleibt
eine widerrufene Freigabe bis zum nächsten vollen Start beim Trainer stehen; scheitert die
Sprachdatei, bleibt die App englisch. Der Zusammenhang ist aus dem Muster geschlossen, auf Chrome
151 nicht gesondert nachgestellt.

**`widerrufKopien:91`: vermutlich Wettlauf im Prüffall.** Er legt Kopien an und prüft, dass sie noch
vollständig sind; das Aufräumen beim Start kann schneller sein. Auch lokal nachgestellt (2 von 3
Wiederholungen rot, unter Last 3 von 8). Gelöscht wird das Widerrufene, nur früher als erwartet.

## `edd8001b` lokal

Elf rote Fälle in Abgleich und Fremdprüfung, alle einzeln grün: 6 Zeitüberschreitungen, 5 nicht
rechtzeitig erschienene Elemente. Abgebrochen, weil `b68d0562` den Stand ersetzt hat.

Der erste Actions-Lauf (51270900982) ist nicht verwertbar: Der Bau kannte weder Serveradresse noch
Vorschauschalter. Gegenprobe mit vier Dateien: mit diesem Bau dieselben 19 Stellen rot wie in
Actions, mit dem Prüfbau alle 48 Fälle grün.

## `df2e758e` lokal

- Teil 00: 12 rot, alle einzeln grün. Damals 40 Dateien und 4 Arbeiter, der Speicher lief voll.
- Bleibend rot: `loading:231`, Hauptpaket 1556 KB statt höchstens 1500 KB. Behoben mit `c65d0ede`.
- R12.19e im Teillauf rot, dort nicht einzeln wiederholt; Ursache wie oben.
- Teile 20 bis 29 sind nicht gelaufen.

## Offen

- Entscheidung zu den beiden Nachladefällen; weitere `import()`-Stellen in `src` sind ungeprüft.
- Voller Lauf auf dem endgültigen Übernahmecommit in Actions, mit dem Workflow aus `cloud/b-actions-bau`.
