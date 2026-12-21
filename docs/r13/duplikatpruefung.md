# R13 · Duplikatprüfung gegen gesperrte Testdaten

Stand 2026-12-21 · Gehört zu [`testsperre.md`](testsperre.md) und [`zugriffsstatus-h-laeufe.md`](zugriffsstatus-h-laeufe.md) · Vorbereitungsauftrag: [`vorbereitung-unabhaengige-instanz.md`](vorbereitung-unabhaengige-instanz.md)

Werkzeuge: `tools/motion-validation/lib/duplikat.mjs` (Formate), `lib/duplikat-anfrage.mjs` (Entwicklungsseite),
`unabhaengig/duplikat/gegenstelle.mjs` (nur unabhängige Instanz). Prüffälle: `npm run motion:duplikat:pruefen` (19 Fälle, synthetisch).

**Status: Verfahren umgesetzt und mit synthetischen Daten geprüft. Nicht ausgeführt gegen echte Daten.** Die Prüfung
der Testgruppen ist ohne die unabhängige Instanz nicht möglich (§7).

## 1. Zweck

Eine Datei der Entwicklungs- oder Kalibrierungsgruppe könnte byte-identisch zu einem gesperrten Testvideo sein, etwa
durch eine Kopie unter anderem Namen oder eine Falscheinstufung. Die Prüfung erkennt solche Duplikate über den
SHA-256 der Datei. Sie prüft nicht die Aufteilung selbst.

## 2. Grundsatz

- Die Hashliste der gesperrten Testvideos liegt nur bei der **unabhängigen Instanz**.
- Die Entwicklungsseite schickt **nur Hashes eigener Dateien**, die das Gate für Entwicklung oder Kalibrierung freigibt.
- Die Antwort lautet je Hash **«ja»** oder **«nein»**. Sie enthält keine Dateinamen, Inhalte, Personen oder Ergebnisse.
- Die Zuordnung Hash → Dateipfad bleibt lokal (`zuordnung-lokal.json`, Rechte 600). Sie geht nie an die Instanz.
- Gesperrte Ordner werden nicht geöffnet, auch nicht zum Hashen. Die Entwicklungsseite läuft nie mit `--endtest`.

## 3. Ablauf

| Schritt | Ort | Befehl | Ergebnis |
|---|---|---|---|
| 1 | Entwicklung | `npm run motion:duplikat -- anfrage --datensatz <Kennung> --ausgabe <dir>` | `anfrage.json` (nur Hashes) und `zuordnung-lokal.json` (bleibt hier) |
| 2 | Übergabe | nur `anfrage.json` | an die unabhängige Instanz |
| 3 | Instanz | `KYDON_SPERRLISTE=<sperr.json> node unabhaengig/duplikat/gegenstelle.mjs antworten --anfrage anfrage.json --ausgabe antwort.json` | `antwort.json` |
| 4 | Übergabe | nur `antwort.json` | zurück an die Entwicklung |
| 5 | Entwicklung | `npm run motion:duplikat -- auswerten --anfrage anfrage.json --antwort antwort.json --zuordnung zuordnung-lokal.json` | Status und lokale Liste der auszuschließenden Dateien |

Die Sperrliste erstellt die Instanz einmalig aus ihrem Testordner:
`node unabhaengig/duplikat/gegenstelle.mjs sperrliste --ordner <Testordner> --ausgabe sperr.json`.

Die Entwicklungsseite hasht über `Testsperre.freigeben` (Werkzeug `duplikat-anfrage`). Jede gehashte Datei steht damit
im Freigabeprotokoll. Gesperrte Dateien zählt sie nur.

## 4. Formate

Alle drei Dateien sind JSON mit Schema-Feld (`kydon.duplikat.anfrage.v1`, `kydon.duplikat.antwort.v1`,
`kydon.duplikat.sperrliste.v1`). Beispiel einer Anfrage (Hashes gekürzt):

```json
{ "schema": "kydon.duplikat.anfrage.v1", "anfrageId": "…", "erstelltAm": "…", "hashes": ["9f86…", "e3b0…"] }
```

Antwort: gleiche `anfrageId`, `ergebnisse` mit genau den angefragten Hashes, Werte `ja` oder `nein`.
Sperrliste: `algorithmus: "sha256"`, `anzahl`, `hashes` (eindeutig, ohne Dateinamen).
Anfragen über 20 000 Hashes werden abgelehnt.

## 5. Bewertung (fail closed)

| Status | Bedeutung | Konsequenz |
|---|---|---|
| `treffer` | mindestens ein Hash mit «ja» | betroffene Datei ausschließen |
| `kein_treffer` | kein Hash stimmt mit der Sperrliste zum Prüfzeitpunkt überein | **kein Beleg der Sauberkeit**, nur kein bekanntes Duplikat |
| `keine_dateien` | keine freigegebene Datei | nichts zu prüfen |
| `nicht_pruefbar` | Form der Antwort stimmt nicht (fehlender oder überzähliger Hash, Wert ungleich ja/nein, falsche `anfrageId`, zusätzliches Feld) | kein Ergebnis übernehmen, Prüfung wiederholen |

Fehlermeldungen nennen nur Anzahlen, keine Hash-Werte.

## 6. Grenzen

- **Nur Byte-Gleichheit.** Neu kodierte, geschnittene, gespiegelte oder neu exportierte Kopien haben andere Hashes und
  werden nicht erkannt. `kein_treffer` schließt solche Kopien nicht aus. Ein Ähnlichkeitsvergleich (etwa Wahrnehmungs-Hash)
  würde Testinhalte mit Entwicklungsdaten vergleichen. Das braucht eine eigene Entscheidung des Betreibers.
- **Falscheinstufung wird beim Hashen geöffnet.** Hashen heißt Lesen. Eine Testdatei, die fälschlich als Entwicklung
  eingestuft ist, wird von der Entwicklungsseite gelesen, bevor die Prüfung sie als Duplikat erkennt. Das Verfahren
  verhindert nur die weitere Verwendung. Die Verhinderung des Lesens setzt eine korrekte Aufteilung voraus
  (Datenverantwortlicher, `testsperre.md` §6).
- **Membership-Orakel.** Die Antwort zeigt, ob ein Hash in der Sperrliste steht. Die Entwicklungsseite kann nur Hashes
  von Dateien anfragen, die sie selbst besitzt. SHA-256 ist nicht erratbar, also kann sie damit keine unbekannten
  Testdateien ermitteln. Die Instanz sollte Anfragen zählen und protokollieren (§7).
- **Root-Umgebung.** Wie in `testsperre.md` §4 kann ein Benutzer mit Root-Rechten die Sperrliste lesen, sofern sie auf
  demselben Rechner liegt. Die Liste gehört deshalb auf einen anderen Rechner oder in ein Konto ohne Leserecht für die
  Entwicklung.
- **Sperrliste ist vertraulich.** Die Hashes erlauben, einzelne Dateien als gesperrt zu erkennen, ohne den Inhalt
  preiszugeben. Sie bleibt bei der Instanz.
- **Gate-Befund (nicht geändert).** `Testsperre.sucheDateien` berechnet relative Pfade über den unaufgelösten
  Kennungsnamen. Mit einem Alias (z. B. `mydeadlift` für `B-mydeadlift`) sperrt es alle Dateien. Die Sperre ist also
  zu streng, nicht zu lasch. Synthetisch geprüft. Die Duplikatprüfung nutzt den Ordnernamen direkt und ist nicht betroffen.

## 7. Abhängigkeit: unabhängige Instanz (nicht umsetzbar ohne sie)

Der Abgleich gegen die Testgruppen braucht eine Instanz mit eigenem Zugriff auf die gesperrten Testvideos und eigener
Sperrliste. Ohne sie bleibt die Duplikatprüfung der Testgruppen **extern abhängig** und gilt als **nicht ausgeführt**.
Ein Ergebnis wird nicht angenommen, nur weil das Werkzeug existiert.

Betreiberentscheidungen dafür (in `vorbereitung-unabhaengige-instanz.md` gebündelt):

1. Wer betreibt die Instanz (eigenes Konto, eigener Rechner)?
2. Wo liegen die Testvideos und die Sperrliste, mit welchen Rechten?
3. Darf die Entwicklungsseite die Anfrage-Hashes der Entwicklungsdaten an die Instanz senden? (Vorgesehen: ja, nur Hashes.)
4. Freigabe der Sperrliste-Bestätigung (Anzahl, Zeitpunkt, Prüfsumme der Datei), nicht der Liste selbst.

## 8. Prüffälle

`npm run motion:duplikat:pruefen` (19 Fälle) arbeitet nur mit synthetischen Dateien in temporären Ordnern und einer
synthetischen Aufteilung. Geprüft werden: Hash-Berechnung, Formate, alle Antwortfehler (fail closed), Sperrlisten,
Ende-zu-Ende-Lauf mit einem Duplikat, dass gesperrte Ordner nie gehasht werden, und die Verdrahtung (die
Entwicklungsseite kennt Sperrliste und Gegenstelle nicht). Die bestehende Testsperre und die Verdrahtungsprüfung
(`npm run motion:sperre:pruefen`, 23 Fälle) laufen unverändert grün.

Die Gegenstelle liegt bewusst außerhalb von `tools/motion-validation`. Sie läuft nie auf dem Entwicklungsrechner und
greift dort auf keine Daten zu. Die Verdrahtungsprüfung zählt sie daher nicht als Datenzugriff. Ihre eigenen Prüffälle
laufen über dieselbe Paketzeile.
