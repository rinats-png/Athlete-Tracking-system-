# R16 · Tagebuch bei mehr als sechs Einheiten

## Reproduktion und Korrektur

Der vor der Korrektur hinzugefügte Regressionstest scheiterte auf Basis `e39d95e3fd6545c10f3eb1f301b60f641f7ef866`. Im synthetischen Rohbestand lagen alle sieben Einheiten vor. Der gemeinsame Parser legte den ganzen Tag samt Kennung, Gewicht, Notiz und Einheiten unter `sessions: Too big: expected array to have <=6 items` in Quarantäne. Die drei Trainingsschreibwege hatten Einheiten über diese Grenze hinaus angehängt.

- `logFreeSession`, `completePlannedSession` und `saveWorkout` verwenden dieselbe Validierung für den ergänzten Tagebuchstag wie Laden und Import. Die Begrenzung auf sechs gilt nicht mehr für den persistierten Tagescontainer. Die Feldgrenzen für jede Einheit bleiben bestehen, etwa 1–600 Minuten und RPE 1–10. Auch ein ungültiges Feld in der achten Einheit führt weiterhin zu einer Quarantänemeldung mit vollständigem Rohwert. Das manuelle Hinzufügen auf der Tagebuchseite behält seine bestehende UI-Grenze.
- Jeder Trainingsabschluss speichert die Tagebuchzeile zusammen mit den zugehörigen Sätzen, dem freien Routinenabschluss oder dem Planabschluss in einem lokalen Schreibvorgang. Bei einem Schreibfehler bleibt der letzte Bestand erhalten. Player und Trainingslog behalten die Eingaben für einen erneuten Versuch. Eine vergessene Einheit wird erst nach erfolgreichem Schreiben als gesichert gemeldet.
- Das lokale Schema 51 übernimmt gültige Rohwerte aus Version 50 mit unveränderten Kennungen und derselben Datenform. Die Belastung verwendet weiterhin die Summe aus Dauer × RPE der Tagebucheinheiten. Die ergänzenden Verweise in Plan, Routinenhistorie und Trainingslog sind keine weiteren Belastungseinträge.

## Bereits quarantänisierte Altdaten

| Ausgangslage | Ergebnis |
| --- | --- |
| Die vollständige Tageszeile steht noch im Hauptbestand der Version 50. | Die neue Fassung lädt sie vollständig. Geprüft mit acht Einheiten, Gewicht und Notiz. Ein erneut zugestellter v48-Chronikeintrag desselben Tags verdoppelt im aktuellen Leser weder die Zeile noch die Last. |
| Die Zeile steht nur noch in der Quarantäne. Kennung, Datum, Athlet und erhaltene Verknüpfungen sind eindeutig. | Die synthetische Probe übernahm den Rohwert in eine Kopie des aktuellen Bestands, validierte den vollständigen Entwurf und importierte ihn über das Profil. Nach Neuladen waren acht Einheiten und 360 AU sichtbar. Die ursprüngliche Quarantäne, die neuere Bestandsnotiz und der Trainingslog-Verweis waren erhalten. |
| Tageszeile oder Einheitenkennungen sind bereits vorhanden, Zuordnung oder Version sind mehrdeutig, ein Feld ist ungültig oder eine spätere Löschung ist möglich. | Eine automatische Wiederherstellung ist hier fachlich nicht eindeutig. Der alte Rohwert kann eine Korrektur oder Löschung rückgängig machen. Eine gesicherte Kopie, Kollisionsprüfung und ausdrückliche Entscheidung wären für eine Wiederherstellung nötig. |

Der Profilimport ersetzt den Gesamtbestand. Der geprüfte Wiederherstellungsweg setzt deshalb eine konfliktfreie Kopie eines aktuellen Bestands voraus. Die Anwendung fügt Quarantäneeinträge beim Start weiterhin nicht selbsttätig hinzu. Die Prüfung verwendete ausschließlich synthetische Daten.

## Prüfnachweis

| Prüfung | Beobachtung |
| --- | --- |
| Schema, Chronik und Belastung in `tests/diary.spec.ts` | 5 von 5 bestanden. Der neue Fall für sieben und acht Einheiten war auf dem Ausgangsstand rot. Rohwerte aus Version 50, wiederholte Chronikzeile und weiterhin abgewiesenes RPE 11 sind separat abgedeckt. |
| Drei reale Speicherwege in `tests/diary-training-writes.spec.ts` | Phone und Desktop bestanden. Siebte Einheit aus einer gemischten freien Routine, achte aus dem Planplayer, neunte aus dem Trainingslog. Vor jedem erfolgreichen Versuch löste der Test einen Schreibfehler für den Hauptbestand aus und verglich den Bestand unverändert. Die Routinen-, Satz- und Planverknüpfungen, Tagesnotiz und das Gewicht blieben erhalten. Tagebuch und Sieben-Tage-Ansicht zeigten die erwartete Last. |
| Wiederherstellung in `tests/recovery.spec.ts` | Phone und Desktop bestanden. Der quarantänisierte Tag erschien erst nach dem Import des separat geprüften Sicherungsentwurfs. Keiner der Versuche verwendete Produktionsdaten oder ein Backend. |

## Reichweite

Die v48-Nutzlast bleibt gleich aufgebaut. Der aktuelle Leser wurde mit der vorhandenen Chronikfunktion und synthetischen Zeilen geprüft. Ältere Clients mit der Sechs-Einheiten-Grenze können einen solchen Tag beim Chronikabruf weiterhin abweisen. Gleichzeitige Änderungen durch alte und neue Clients sowie ein echter Mehrgeräteabgleich bleiben Teil von R01/R02.

R16 bleibt teilweise umgesetzt. Gemessene Ist-Pausen, die Wiederöffnung sowie der vollständige Plan-Ist-Vergleich mit abgeglichenem Status stehen weiterhin in der [Arbeitsliste](offene-arbeit.md).
