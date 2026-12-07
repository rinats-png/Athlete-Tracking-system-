# R22 · Abnahme von Testprotokollen

Das Inventar entsteht aus dem aktiven [Testkatalog](../../src/data/testCatalog.ts) und der tatsächlich aufgelösten [Anleitung](../../src/data/testProcedure.ts). Die Prüfung in `tests/testLibrary.spec.ts` hängt es als `protokollinventar.json` an den Playwright-Bericht. Es enthält keine Personen- oder Messdaten. Für die Bearbeitung lassen sich die Zeilen nach `procedureSource`, Kategorie und Testmodus filtern. Neue Katalogeinträge erscheinen beim nächsten Lauf automatisch.

| Feld | Bedeutung für den Review |
| --- | --- |
| `procedureSource` | `generic` verwendet den Ablaufrahmen des Modus und vorhandene Katalogtexte. `specific` ist für den Test geschrieben. Die fachliche Prüfung wird separat dokumentiert. |
| `hasNumberedSteps`, `origin` | Vorhandene Schrittfolge und dokumentierte Herkunft. Beide Werte dürfen fehlen. Eine leere Herkunft braucht vor fachlicher Freigabe eine geklärte Quelle. |
| `missingSections` | Abschnitte ohne separaten Text. Der Review klärt, ob die Angabe in den nummerierten Schritten steht oder noch ergänzt werden muss. |
| `captureVersion`, `captureMethods` | Erfassungsvertrag hinter den 13 dokumentierten v1.0-Tests. Diese Version ergibt sich aus der Erfassung. Sie gilt unabhängig davon, ob die App zusätzlich eine eigene Anleitung anzeigt. |
| `setting`, `deviceBound` | Abgrenzung Feld/Labor und Geräteabhängigkeit aus dem Katalog. Sie bestimmen, welche Geräte und Bedingungen der Review für einen Retest vergleichen muss. |
| `primaryMetric`, `referenceGroups` | Tatsächlich ausgewertete Kennzahl und Anzahl gepflegter Referenzgruppen. Belege für Protokoll und Referenzpopulation werden getrennt geprüft. |

## Reihenfolge und Abnahme je Test

1. Für jede Gruppe die allgemeine Fassung und fehlende Quellen sichten. Feldtests mit vorhandener Ausrüstung und häufigen Retest-Pfaden zuerst prüfen. Labortests und gerätekritische Varianten als eigene Gruppe behandeln. Zeitgesteuerte Tests, Versuchs- und Stufenprotokolle sowie Wiederholungsformate jeweils mit ihrem zuständigen Fachreview bündeln.
2. Katalogkennung, autorisierte Quelle, Wortlaut- und Nutzungsrechte, Version, Testaufbau, benötigte Geräte, Durchführung, gültigen Versuch, Abbruch, Auswahl des Ergebnisses und Retest-Merkmale prüfen. Entscheidende Feld- und Methodendetails mit dem Erfassungsformular abgleichen. Messunsicherheit und fehlende Referenzpopulation im Review gesondert kennzeichnen.
3. Fachlich bestätigte Fassung und Reviewdatum anhand derselben Katalogkennung erfassen. Veränderungen der Messmethode oder Vergleichbarkeit vor der Umsetzung mit der Ergebnisversionierung abstimmen. Altwerte behalten die gespeicherten Angaben. Ein Wechsel der Protokollversion braucht Fälle für bekannte und unbekannte Altfassungen.
4. Pro Gruppe mit synthetischen Ergebnissen Vorbereitung, gültigen und ungültigen Versuch, Eingabekorrektur, Ergebniswert, Export und vergleichbaren sowie unklaren Retest prüfen. Für Labortests und geräteabhängige Messungen auch die abweichende Methode und den Gerätewechsel prüfen. Protokoll und Referenzen in den acht Sprachen kontrollieren. Technische Medien werden erst nach dem gesonderten R21-Review eingebunden.

## Konkreter Prüflauf

```bash
npx playwright test tests/testLibrary.spec.ts tests/protocol-v1.spec.ts tests/protocols.spec.ts --project=phone --reporter=html
```

Die Inventarprüfung erfasst vorhandene und leere Grundabschnitte für Vorbereitung, Gültigkeit, Abbruch und Wiederholbarkeit. Sie kontrolliert vorhandenen Text in den beiden Quellsprachen sowie die Methoden der versionierten Erfassung. Beim Special Judo Fitness Test liegen die Hinweise als nummerierter Ablauf vor. Ein eigener Vorbereitungsabschnitt fehlt. Bereits vorhandene Browserfälle decken die Speicherung eines gültigen und eines ungültigen Versuchs, Methodenwahl, Version und Altwerte ab. Die Prüfung pro Protokollgruppe und die fachliche Freigabe der ausstehenden Fassungen bleiben offen.

Im geprüften Inventar stehen 160 Tests, davon 88 mit eigener Anleitung und 72 mit allgemeinem Rahmen. 13 haben eine versionierte Erfassung. Bei 53 fehlen separate Abschnitte für Vorbereitung und Gültigkeit. 11 haben keine nummerierten Schritte. Das strukturierte Feld `origin` ist bei 158 Einträgen leer. Der Fachreview prüft daher auch die Bibliotheksquelle, vorhandene Angaben in anderen Abschnitten und die produktiv gepflegten Referenzen.
