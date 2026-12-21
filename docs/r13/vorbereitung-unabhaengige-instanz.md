# R13 · Vorbereitungsauftrag für die unabhängige Instanz (Duplikatprüfung)

Stand 2026-12-21 · Gehört zu [`duplikatpruefung.md`](duplikatpruefung.md) · Entscheidungsbedarf: Betreiber (§6)

## 1. Ziel

Die unabhängige Instanz erstellt die **Sperrliste** der gesperrten Testvideos (SHA-256 je Datei) und beantwortet
Anfragen der Entwicklungsseite je Hash mit **«ja»** oder **«nein»**. Sie gibt keine Dateinamen, Inhalte, Personen,
Videos und keine Ergebnisse der Testgruppen heraus.

## 2. Was die Instanz erhält

Aus dem Repository (Commit des Branches, der hier nachgewiesen wird, ist in der Bestätigung anzugeben):

- `unabhaengig/duplikat/gegenstelle.mjs`
- `tools/motion-validation/lib/duplikat.mjs` (nur Formate, keine Daten)
- `unabhaengig/duplikat/gegenstelle.test.mjs` und `tools/motion-validation/lib/duplikat.test.mjs`

Die Instanz braucht keinen Rest des Repositorys und keinen Zugriff auf die Entwicklungsdaten.

## 3. Aufgaben der Instanz

1. **Umgebung trennen.** Die gesperrten Testvideos liegen auf einem Konto oder Rechner, dessen Lese- und Schreibrechte
   nur die Instanz hat. Das Entwicklungskonto erhält keinen Lesezugriff. Die Trennung dokumentieren (wer, wo, welche Rechte).
2. **Prüfsummen der Instanz prüfen.** Die Dateien aus §2 gegen den genannten Commit abgleichen, bevor sie genutzt werden.
3. **Sperrliste erstellen.** Einmal aus dem Testordner:
   `node unabhaengig/duplikat/gegenstelle.mjs sperrliste --ordner <Testordner> --ausgabe sperr.json`
   Die Ausgabe nennt `anzahlDateien` und `anzahl` (eindeutige Hashes). `anzahlDateien` wird mit der Zahl der
   Testvideos laut Aufteilung (`docs/r13/personenlisten.md`, je Testgruppe) verglichen. Abweichungen werden nicht
   stillschweigend hingenommen, sondern gemeldet (§6).
4. **Sperrliste schützen.** Rechte 600, nur für die Instanz lesbar. Die Datei verlässt die Instanz nicht.
5. **Anfragen beantworten.** Die Entwicklungsseite schickt `anfrage.json`:
   `KYDON_SPERRLISTE=<sperr.json> node unabhaengig/duplikat/gegenstelle.mjs antworten --anfrage anfrage.json --ausgabe antwort.json`
   Das Werkzeug prüft jede Anfrage vorab per Formatprüfung (`pruefeAnfrage`). Ungültige Anfragen werden nicht
   beantwortet (Abbruch mit Fehler, keine Teilantwort).
6. **Protokollieren.** Je Anfrage: Zeitpunkt, Anzahl der Hashes, Anzahl «ja», Anfrage-ID. **Keine Hashwerte** im Protokoll.
   Das Protokoll ist nur für die Instanz lesbar.
7. **Testlauf ohne Daten.** Vor dem ersten Einsatz die Prüffälle laufen lassen:
   `node --test unabhaengig/duplikat/gegenstelle.test.mjs tools/motion-validation/lib/duplikat.test.mjs`.
   Erwartet: 19 Fälle grün. Ein Fehlschlag wird als Fehlschlag gemeldet, nicht übergangen.
8. **Bestätigung zurückgeben.** Nur diese Angaben, keine Liste:
   - Commit des Repositorys, aus dem die Dateien stammen,
   - `anzahlDateien`, `anzahl`, `erstelltAm` der Sperrliste,
   - SHA-256 der Sperrliste-Datei (nicht die Liste selbst),
   - Ergebnis des Testlaufs aus Schritt 7.

## 4. Was die Instanz nicht tut

- Keine Videos, Keypoints, Winkel, Bilder oder Ergebnisse der Testgruppen versenden oder kopieren.
- Keine Modelle, Bewertungen oder Zählungen auf den Testdaten ausführen. Die Instanz hasht nur.
- Keine Dateinamen oder Personenzuordnungen aus den Testdaten in Antworten oder Bestätigungen aufnehmen.
- Keine Anfrage beantworten, die nicht dem Formatgesetz entspricht.
- Keine Änderung an `gegenstelle.mjs` ohne Freigabe des Betreibers. Eine geänderte Fassung ist eine neue Version
  und braucht eine neue Bestätigung nach §3.8.

## 5. Abnahme durch die Entwicklungsseite

Die Entwicklungsseite prüft nach Erhalt der Bestätigung:

- Commit und Prüfsummen stimmen mit dem Repository überein.
- `anzahl` ist plausibel gegenüber der Aufteilung (kein Wert ohne Herkunft).
- Testlauf grün.

Ohne vollständige Bestätigung gilt die Duplikatprüfung der Testgruppen als **nicht ausgeführt**. Eine Anfrage darf dann
nicht als bestanden dokumentiert werden.

## 6. Betreiberentscheidungen (gebündelt)

1. Wer betreibt die Instanz? (Person oder Dienst, eigenes Konto oder eigener Rechner)
2. Wo liegen die Testvideos und die Sperrliste? Welche Rechte gelten?
3. Freigabe der Anfrageform: Entwicklungsseite sendet nur Hashes eigener, freigegebener Dateien (Vorschlag: ja).
4. Soll ein Ähnlichkeitsvergleich (nicht nur Byte-Gleichheit) zusätzlich geprüft werden? Das ist eine neue Entscheidung
   und nicht Teil dieses Auftrags.
5. Verhalten bei Abweichung der Anzahl (§3.3): sofort melden und Prüfung aussetzen (Vorschlag).
6. Frist: vor der Testfreigabe der betroffenen Testgruppe (`docs/r13/testsperre.md` §5).

## 7. Beleg für diesen Auftrag

Dieser Auftrag gehört zur Auswertung vom 21.12.2026 (Branch `r13-sperre-hashpruefung`). Er ist nicht ausgeführt. Der
Abgleich gegen die gesperrten Testdaten steht aus, bis die Instanz die Bestätigung nach §3.8 liefert.
