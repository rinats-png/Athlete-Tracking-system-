# R13 – Zentrale Testsperre

Stand: 20.12.2026 · Gehört zu [`vorfall-testgruppe-a.md`](vorfall-testgruppe-a.md) · Werkzeug: `tools/motion-validation/lib/`

Schriftliche Regeln haben zwei Vorfälle nicht verhindert. Diese Sperre macht die Regeln technisch wirksam, soweit
das im Repository möglich ist. Die harte Grenze steht in Abschnitt 4.

## 1. Bausteine

| Baustein | Datei | Aufgabe |
|---|---|---|
| Aufteilung | `tools/motion-validation/lib/aufteilung.json` | einzige Quelle: Entwicklung, Kalibrierung, Test, gemischt, unbekannt; auf Personen- und Dateiebene; Ergebnisse |
| Gate | `lib/testsperre.mjs` | entscheidet, öffnet nichts ohne Entscheidung; `freigeben`, `entscheide`, `sucheDateien`, `freigebenErgebnis` |
| Testfreigabe | `lib/parameterabschluss.json` (noch nicht vorhanden) | Commit, Modellversion, Prüfsummen, Parameter, Bewertungsregeln; ohne diese Datei keine Testfreigabe |
| Protokoll | `<KYDON_DATEN>/_protokoll/freigaben.jsonl` | nur anhängend, jede Zeile mit Prüfsumme der Vorgängerzeile; auch Ablehnungen |
| Statusanzeige | `npm run motion:sperre` | zeigt Zählwerte, Kettenprüfung, Stand des Parameterabschlusses (öffnet keine Datendatei) |
| Prüffälle | `npm run motion:sperre:pruefen` | 18 Fälle der Sperre in temporären Ordnern, dazu die Verdrahtungsprüfung |

## 2. Regeln

1. **Keine Entscheidung ohne Aufteilung.** Ein Datensatz ohne Eintrag ist gesperrt.
2. **Der restriktivste Treffer gewinnt.** Trifft eine Testregel und eine Entwicklungsregel dieselbe Datei, gilt Test.
3. **Ein Manifestvermerk kann nur einschränken.** Eine Entwicklungsangabe aus einem Importer öffnet nichts.
4. **Gemischte Dateien** (z. B. eine Tabelle mit Zeilen beider Gruppen) sind nie freigegeben, auch nicht mit `--endtest`.
5. **Testfreigabe** (`--endtest`) braucht eine gültige Parameterabschluss-Datei. Die Prüfung verlangt, dass der
   Commit existiert und die genannten Dateien im Commit genau die vermerkten Prüfsummen haben.
6. **Protokoll vor Wirkung.** Ein Eintrag wird geschrieben, bevor die Datei freigegeben wird. Scheitert das
   Schreiben, wird nicht freigegeben (fail closed).
7. **Rekursive Suche** schließt gesperrte Pfade aus. Nur Namen werden gelesen, keine Inhalte.
8. **Ergebnisse** der Testgruppe (Name mit `test`/`endtest`) sind nur mit Testfreigabe lesbar; das Dashboard
   überspringt sie.

## 3. Angeschlossene Werkzeuge

Diese Werkzeuge gehen über das Gate:

- `inventory.mjs` (Bestandsaufnahme: Videos werden nur nach Freigabe geöffnet)
- `inference/laufzeit.mjs` (extract und benchmark: jede Datei wird vor der Erkennung freigegeben)
- `importers/mydeadlift.mjs` (Manifest: die gemischte Tabelle wird nur mit Freigabe gelesen)
- `statistics/mydeadlift.mjs` (Auswertung: dieselbe Tabelle)
- `dashboard/serve.mjs` (Ergebnisse der Testgruppe erscheinen nicht)

Die übrigen Werkzeuge mit Datenzugriff stehen in `lib/verdrahtung-basis.json`. Diese Liste darf nur kürzer werden.
Jede neue Datei mit Datenzugriff muss die Sperre nutzen; die Verdrahtungsprüfung schlägt sonst fehl.

Offene Lücken (nicht vollständig, Stand der Liste): Matrix-Werkzeuge (`mehrfach/`, `varianten/`, `scheinwdh/`,
`referenz/`, `konfidenz/`, `zweistufig/`), Videowerkzeuge (`video/`), Python-Werkzeuge (`fusion/`, `modelle/`,
`neural/`, `dtw/`, `altpose/`, `optflow/`, `abstrakt/`, `infra/`) und Download-Werkzeuge (`download/`, `infra/`).
Für Python fehlt noch ein Gegenstück zum Gate.

## 4. Ehrliche Grenze

- Die Umgebung läuft als **root**. Eine Rechteisolation auf Betriebssystemebene ist damit nicht durchsetzbar: Ein
  Benutzer mit Root-Rechten kann Dateien direkt lesen, ohne das Gate zu benutzen.
- Das Gate sperrt alle Werkzeuge des Repositorys und macht jeden Zugriff sichtbar. Es ist keine Sicherung gegen
  bewusstes Umgehen durch Root. Der Schutz gegen Umgehen durch Werkzeuge ist die Verdrahtungsprüfung.
- Echte Trennung braucht getrennte Benutzer oder Speicherorte mit eigenen Rechten für Testdaten (P1, Betreiber).
- Das Protokoll ist anhängend und kettengesichert, aber nicht unveränderlich: Root kann es neu schreiben. Die
  Kettenprüfung macht eine Änderung aber erkennbar, sofern nicht die ganze Kette neu gebaut wird.

## 5. Ablauf einer Testfreigabe

1. Parameter, Modellversion, Bewertungsregeln festschreiben und committen.
2. Prüfsummen der beteiligten Dateien im Commit ermitteln und in `lib/parameterabschluss.json` eintragen.
3. `npm run motion:sperre` zeigt, ob der Parameterabschluss gilt.
4. Erst danach `--endtest`. Jede Freigabe wird mit Modellversion und Commit protokolliert.

## 5a. Verwandtes Verfahren

Die Duplikatprüfung (Hash-Abgleich gegen gesperrte Testdateien, nur Ja/Nein als Antwort) läuft über dieses Gate
und eine unabhängige Instanz: [`duplikatpruefung.md`](duplikatpruefung.md). Die Entwicklungsseite hasht nur freigegebene Dateien.

Befund zum Gate (nicht geändert): `sucheDateien` berechnet relative Pfade über den unaufgelösten Kennungsnamen. Mit einem
Alias sperrt es alle Dateien (fail closed, zu streng). Synthetisch geprüft; Korrektur steht aus.

## 6. Was diese Sperre nicht leistet

- Sie ersetzt keine Prüfung der Aufteilung durch den Datenverantwortlichen. Die Aufteilung ist so gut wie die Regeln.
- Sie prüft keine Testergebnisse nachträglich.
- Die Zählung der Personenmuster für Datensätze mit Vornamen oder anderen Schreibweisen ist vorläufig. Ein Datensatz
  ohne sicheres Muster bleibt gesperrt, daher ist das die sichere Seite.
