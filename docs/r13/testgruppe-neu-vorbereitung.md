# R13 · Protokoll für eine neue unabhängige Testgruppe (D15)

Stand: 21.12.2026 · Auftrag D15 · Basis `kydon-redesign` (30ded73)
Gehört zu: [testsperre.md](testsperre.md) · [vorfall-testgruppe-a.md](vorfall-testgruppe-a.md) · [vorbereitung-unabhaengige-instanz.md](vorbereitung-unabhaengige-instanz.md)

> **Nichts wurde geöffnet.** Diese Vorbereitung liest keine Testgruppe, keine Ergebnisse und keine Personenlisten.
> Es wurden keine Personen gewonnen, keine Dateien angelegt und keine Sperre umgangen.

## 0. Status der Testgruppe A (gilt in allen Dokumenten)

**Testgruppe A ist dauerhaft als „vorzeitig ausgewertet – keine unabhängige Endbewertung“ gekennzeichnet.**
Grund: Auswertung ohne dokumentierten Parameterabschluss (Protokollverstoß, `vorfall-testgruppe-a.md` §1). Die Gruppe
darf für Entwicklung, Diagnose und Regression genutzt werden, nicht als unabhängige Prüfung.

Stellen mit dieser Kennzeichnung (geprüft am 21.12.2026):

| Dokument | Stand |
|---|---|
| `docs/r13/vorfall-testgruppe-a.md` | Status in §1 |
| `docs/offen.md` (Zeilen 15 und 92) | Status genannt |
| `docs/r13/testsperre.md` | verweist auf den Vorfall (kein eigener Statustext) |
| `docs/r13/personenlisten.md` | **nicht geöffnet**, Kennzeichnung offen (siehe §7) |
| `docs/r13/verwechslungsmatrix-real.md` | **nicht geöffnet**, Kennzeichnung offen (siehe §7) |

## 1. Voraussetzungen vor dem ersten Zugriff

Alle Punkte müssen erfüllt sein. Fehlt einer, gilt die Gruppe als nicht freigegeben (Regel 1 der Testsperre: „Ein Datensatz ohne Eintrag ist gesperrt“).

1. **Aufteilung** in `tools/motion-validation/lib/aufteilung.json` für jede Person und jede Datei: Entwicklung, Kalibrierung, Test, gemischt oder unbekannt.
2. **Parameterabschluss** als Datei `lib/parameterabschluss.json`: Commit, Modellversion, Prüfsummen, Parameter, Bewertungsregeln. Die Datei fehlt heute (`testsperre.md` §1). Ohne sie gibt es keine Testfreigabe.
3. **Commit** mit Parametern existiert, und die Prüfsummen im Parameterabschluss stimmen mit dem Commit überein.
4. **Duplikatprüfung** durch die unabhängige Instanz mit Bestätigung nach `vorbereitung-unabhaengige-instanz.md` §3.8. Ohne Bestätigung gilt die Prüfung als nicht ausgeführt.
5. **Betreiberentscheidung** über Personen, Einwilligungen und Speicherort (`testsperre.md` §4, `vorbereitung-unabhaengige-instanz.md` §6).
6. **Freigabeprotokoll** `<KYDON_DATEN>/_protokoll/freigaben.jsonl` ist angelegt (Kettenprüfung mit `npm run motion:sperre`).

## 2. Ablauf

| Schritt | Aktion | Werkzeug | Wer |
|---|---|---|---|
| 1 | Neue Kennung für die Gruppe vergeben (nicht A, B, C…; keine Verwechslung mit der Testgruppe A) | Betreiber | B |
| 2 | Aufteilung je Datei eintragen; unbekannt bleibt gesperrt | `aufteilung.json` | B, T |
| 3 | Parameter, Bewertungsregeln, Modellversion festschreiben und committen | Git | T |
| 4 | Prüfsummen ermitteln, Parameterabschluss schreiben | `lib/parameterabschluss.json` | T |
| 5 | Status prüfen | `npm run motion:sperre` (zeigt Zählwerte und Kettenprüfung, öffnet keine Datendatei) | T |
| 6 | Duplikatprüfung über die Instanz | `unabhaengig/duplikat/gegenstelle.mjs` | Instanz |
| 7 | Erst jetzt Testfreigabe (`--endtest`) | Gate `lib/testsperre.mjs` | T, Protokoll |
| 8 | Auswertung und Ergebnis mit Verweis auf Commit und Modellversion | Dashboard (sperrt Testergebnisse) | T |

**Regel:** Jede Freigabe wird vor der Datei protokolliert. Scheitert das Schreiben, wird nicht freigegeben (fail closed).

## 3. Was für diese Gruppe nicht zulässig ist

- Auswertung vor Schritt 7, auch zur „Kontrolle“ der Pipeline.
- Testlauf auf Dateien der Gruppe, bevor der Parameterabschluss steht.
- Änderung des Verfahrens nach dem Zugriff; sie gilt dann als Entwicklung auf der Gruppe (`vorfall-testgruppe-a.md` §5.4).
- Anzeige von Ergebnissen im Dashboard vor Schritt 7.

## 4. Bekannte Lücken der Sperre (`testsperre.md` §3, §6)

| Lücke | Folge für die neue Gruppe | Vor dem Einsatz |
|---|---|---|
| Matrix-, Video- und Python-Werkzeuge sind nicht an das Gate angeschlossen (Liste in `testsperre.md` §3) | Ein Werkzeug kann die Gruppe ohne Freigabe lesen | Anschluss oder Ausschluss jedes Werkzeugs prüfen; Verdrahtungsprüfung `npm run motion:sperre:pruefen` |
| Root-Rechte umgehen das Gate | Die Sperre ist kein Schutz gegen bewusstes Umgehen | getrennter Benutzer oder Speicherort (Betreiber, P1) |
| `sucheDateien` mit Alias sperrt alle Dateien (zu streng, „fail closed“) | Die Suche liefert zu wenige Dateien; Zählung falsch | Korrektur vor dem Einsatz |
| Protokoll ist anhängend, aber nicht unveränderlich | Änderungen sind nur über die Kette erkennbar | Kettenprüfung nach jeder Freigabe |
| Keine Prüfung der Aufteilung durch den Datenverantwortlichen | Aufteilung ist so gut wie die Regeln | zweite Person prüft die Aufteilung |

## 5. Abnahme vor der Freigabe

- [ ] Aufteilung vollständig (keine Datei ohne Eintrag).
- [ ] Parameterabschluss vorhanden, Prüfsummen stimmen mit dem Commit überein.
- [ ] Duplikatprüfung bestätigt (Anzahl plausibel, Testlauf grün).
- [ ] Freigabeprotokoll und Kettenprüfung grün.
- [ ] Verdrahtungsprüfung grün.
- [ ] Betreiber hat die Freigabe schriftlich im Protokoll vermerkt.

## 6. Ergebnisse

- Ergebnisse tragen Commit, Modellversion, Parameterabschluss und Datum.
- Ergebnisse bleiben bis zur Testfreigabe unsichtbar (`freigebenErgebnis`).
- Eine Endbewertung darf nur aus der neuen Gruppe erfolgen, und nur einmal. Nachläufe mit gleicher Gruppe sind Entwicklung.

## 7. Offen (nicht in dieser Runde erledigt)

1. **Kennzeichnung in `docs/r13/personenlisten.md` und `docs/r13/verwechslungsmatrix-real.md`:** Beide enthalten Bezüge zur Testgruppe A bzw. zu Testgruppen, sind aber nicht geöffnet worden, weil sie Testgruppen-Material enthalten können. Der Betreiber (oder die Stelle mit Zugriff nach Protokoll) setzt dort die Kennzeichnung nach §0. Sie wurde nicht auf Verdacht geschrieben.
2. Personenliste der neuen Gruppe: Betreiber entscheidet (Personen, Einwilligung, Einverständnis).
3. Herkunft der Zahlen „8 Personen und 322 Videos“ (`vorfall-testgruppe-a.md` §4) ist offen.
4. Der Branch `worktree-agent-a90735510dbceadf4` mit Vorfallscommits ist nicht geprüft (`vorfall-testgruppe-a.md` §8).
